import {doc, getDoc, runTransaction, serverTimestamp, setDoc, updateDoc, writeBatch} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../lib/firebase';
import {sanitizeThumbnailUrl} from './mizikiEngine';
import {
  BarDocument,
  BarUserDocument,
  RequestTrackSource,
  TrackRequestDocument,
} from '../types/miziki';

const CHECKIN_INTERVAL_MS = 12 * 3600 * 1000;

function readTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    return (ts as {toMillis: () => number}).toMillis();
  }
  return 0;
}

export interface ClientLoyaltySummary {
  enabled: boolean;
  threshold: number;
  visitDays: number;
  playedTracks: number;
  score: number;
  remaining: number;
  unlocked: boolean;
  progressPct: number;
}

export function computeClientLoyalty(params: {
  bar: BarDocument;
  barUser: BarUserDocument | null;
  myRequests: TrackRequestDocument[];
}): ClientLoyaltySummary {
  const enabled = params.bar.configuration.loyaltyVipEnabled !== false;
  const rawThreshold = Number(params.bar.configuration.loyaltyVipThreshold ?? 5);
  const threshold = Number.isFinite(rawThreshold)
    ? Math.max(2, Math.min(30, Math.round(rawThreshold)))
    : 5;

  const visitDays = Math.max(1, Math.round(Number(params.barUser?.visitDaysCount) || 1));
  const playedFromReqs = params.myRequests.filter(
    (r) => r.status === 'completed' || r.status === 'playing'
  ).length;
  const playedTracks = Math.max(
    Math.round(Number(params.barUser?.playedTracksCount) || 0),
    playedFromReqs
  );
  const score = visitDays + playedTracks;
  const remaining = Math.max(0, threshold - score);
  const unlocked = enabled && score >= threshold;
  const progressPct = Math.min(100, Math.round((score / threshold) * 100));

  return {
    enabled,
    threshold,
    visitDays,
    playedTracks,
    score,
    remaining,
    unlocked,
    progressPct,
  };
}

export async function recordClientVisitCheckIn(params: {
  barId: string;
  ownerUid: string;
  uid: string;
  nickname?: string;
}): Promise<void> {
  const cacheKey = `rl_miziki_checkin_${params.barId}_${params.uid}`;
  try {
    const cachedMs = Number(localStorage.getItem(cacheKey) || '0');
    if (cachedMs > 0 && Date.now() - cachedMs < CHECKIN_INTERVAL_MS) {
      return;
    }
  } catch {
    // Ignore storage read restrictions
  }

  const userRef = doc(db, 'bars', params.barId, 'barUsers', params.uid);
  const cleanName = (params.nickname || '').trim().slice(0, 40) || 'Invité';

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        barId: params.barId,
        uid: params.uid,
        ownerUid: params.ownerUid,
        nickname: cleanName,
        activeRequestId: null,
        cooldownUntilMs: 0,
        visitDaysCount: 1,
        playedTracksCount: 0,
        lastVisitAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      try {
        localStorage.setItem(cacheKey, String(Date.now()));
      } catch {
        // Ignore storage write restrictions
      }
      return;
    }

    const data = snap.data() as Partial<BarUserDocument>;
    const lastVisitMs = readTimestampMs(data.lastVisitAt);
    if (!lastVisitMs) {
      await updateDoc(userRef, {
        visitDaysCount: Math.max(1, Number(data.visitDaysCount) || 1),
        lastVisitAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      try {
        localStorage.setItem(cacheKey, String(Date.now()));
      } catch {
        // Ignore storage write restrictions
      }
      return;
    }

    if (Date.now() - lastVisitMs >= CHECKIN_INTERVAL_MS) {
      await updateDoc(userRef, {
        visitDaysCount: Math.max(1, Number(data.visitDaysCount) || 1) + 1,
        lastVisitAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      localStorage.setItem(cacheKey, String(Date.now()));
    } catch {
      // Ignore storage write restrictions
    }
  } catch {
    // Non-blocking loyalty check-in so client playback UX stays responsive
  }
}

export async function submitClientRequest(params: {
  barId: string;
  ownerUid: string;
  uid: string;
  nickname: string;
  tableLabel?: string;
  title: string;
  artist: string;
  source: RequestTrackSource;
  youtubeVideoId?: string;
  localTrackId?: string;
  thumbnailUrl?: string;
  dedication?: string;
  durationSec: number;
  priorityCode?: string;
  useLoyaltyPriority?: boolean;
  verifiedPlayedCount?: number;
}): Promise<string> {
  const cleanNickname = params.nickname.trim().slice(0, 40);
  if (!cleanNickname) {
    throw new Error('Veuillez saisir votre prénom ou pseudonyme.');
  }
  const cleanTable = params.tableLabel ? params.tableLabel.trim().slice(0, 24) : '';
  const cleanDedication = params.dedication ? params.dedication.trim().slice(0, 140) : '';
  const cleanPriorityCode = params.priorityCode
    ? params.priorityCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)
    : '';
  const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const barRef = doc(db, 'bars', params.barId);
  const barUserRef = doc(db, 'bars', params.barId, 'barUsers', params.uid);
  const requestRef = doc(db, 'bars', params.barId, 'requests', requestId);
  const passRef = cleanPriorityCode
    ? doc(db, 'bars', params.barId, 'priorityPasses', cleanPriorityCode)
    : null;

  try {
    await runTransaction(db, async (tx) => {
      const [barSnap, userSnap] = await Promise.all([tx.get(barRef), tx.get(barUserRef)]);
      const nowMs = Date.now();
      let existingCooldown = 0;
      let visitDaysCount = 1;
      let playedTracksCount = 0;

      if (userSnap.exists()) {
        const userData = userSnap.data() as {
          activeRequestId?: string | null;
          cooldownUntilMs?: number;
          visitDaysCount?: number;
          playedTracksCount?: number;
        };
        if (userData.activeRequestId) {
          throw new Error('Vous avez déjà un passage actif dans la file.');
        }
        existingCooldown = userData.cooldownUntilMs || 0;
        if (existingCooldown > nowMs) {
          const remaining = Math.ceil((existingCooldown - nowMs) / 1000);
          throw new Error(`Délai de récupération en cours (${remaining}s restantes).`);
        }
        visitDaysCount = Math.max(1, Number(userData.visitDaysCount) || 1);
        playedTracksCount = Math.max(0, Number(userData.playedTracksCount) || 0);
      }

      let isPriority = false;
      if (passRef) {
        if (cleanPriorityCode.length < 4) {
          throw new Error('Code VIP invalide (4 caractères minimum).');
        }
        const passSnap = await tx.get(passRef);
        if (!passSnap.exists()) {
          throw new Error('Code VIP introuvable pour cet établissement.');
        }
        const passData = passSnap.data() as {used?: boolean};
        if (passData.used) {
          throw new Error('Ce code VIP a déjà été utilisé.');
        }
        isPriority = true;
      } else if (params.useLoyaltyPriority && barSnap.exists()) {
        const barCfg = (barSnap.data() as Partial<BarDocument>).configuration;
        const loyaltyEnabled = barCfg?.loyaltyVipEnabled !== false;
        const threshold = Math.max(
          2,
          Math.min(30, Math.round(Number(barCfg?.loyaltyVipThreshold ?? 5)))
        );
        const totalScore =
          visitDaysCount + Math.max(playedTracksCount, params.verifiedPlayedCount || 0);
        if (loyaltyEnabled && totalScore >= threshold) {
          isPriority = true;
        }
      }

      const requestPayload: Record<string, unknown> = {
        barId: params.barId,
        ownerUid: params.ownerUid,
        uid: params.uid,
        nickname: cleanNickname,
        title: params.title.trim().slice(0, 160) || 'Sans titre',
        artist: params.artist.trim().slice(0, 120) || 'Artiste inconnu',
        source: params.source,
        durationSec: Math.max(0, Math.min(Math.round(params.durationSec || 180), 7200)),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (isPriority) {
        requestPayload.isPriority = true;
      }
      if (params.youtubeVideoId) {
        requestPayload.youtubeVideoId = params.youtubeVideoId.slice(0, 32);
      }
      if (params.localTrackId) {
        requestPayload.localTrackId = params.localTrackId.slice(0, 128);
      }
      const cleanThumb = sanitizeThumbnailUrl(params.thumbnailUrl);
      if (cleanThumb) {
        requestPayload.thumbnailUrl = cleanThumb;
      }
      if (cleanTable) {
        requestPayload.tableLabel = cleanTable;
      }
      if (cleanDedication) {
        requestPayload.dedication = cleanDedication;
      }

      if (passRef && isPriority) {
        tx.update(passRef, {
          used: true,
          usedByUid: params.uid,
          usedByName: cleanNickname,
          updatedAt: serverTimestamp(),
        });
      }
      tx.set(requestRef, requestPayload);
      if (userSnap.exists()) {
        tx.update(barUserRef, {
          nickname: cleanNickname,
          activeRequestId: requestId,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(barUserRef, {
          barId: params.barId,
          uid: params.uid,
          ownerUid: params.ownerUid,
          nickname: cleanNickname,
          activeRequestId: requestId,
          cooldownUntilMs: 0,
          visitDaysCount: 1,
          playedTracksCount: 0,
          lastVisitAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
    return requestId;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('passage actif') ||
        error.message.includes('récupération') ||
        error.message.includes('Code VIP') ||
        error.message.includes('code VIP'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `bars/${params.barId}/requests/${requestId}`);
  }
}

export async function cancelClientRequest(params: {
  barId: string;
  uid: string;
  requestId: string;
}): Promise<void> {
  const reqRef = doc(db, 'bars', params.barId, 'requests', params.requestId);
  const userRef = doc(db, 'bars', params.barId, 'barUsers', params.uid);
  try {
    const batch = writeBatch(db);
    batch.update(reqRef, {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    batch.update(userRef, {
      activeRequestId: null,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bars/${params.barId}/requests/${params.requestId}`);
  }
}

export async function updateClientNickname(params: {
  barId: string;
  ownerUid: string;
  uid: string;
  nickname: string;
}): Promise<void> {
  const clean = params.nickname.trim().slice(0, 40);
  if (!clean) return;
  const userRef = doc(db, 'bars', params.barId, 'barUsers', params.uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        barId: params.barId,
        uid: params.uid,
        ownerUid: params.ownerUid,
        nickname: clean,
        activeRequestId: null,
        cooldownUntilMs: 0,
        visitDaysCount: 1,
        playedTracksCount: 0,
        lastVisitAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        nickname: clean,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bars/${params.barId}/barUsers/${params.uid}`);
  }
}

export async function upsertPresence(params: {
  barId: string;
  ownerUid: string;
  uid: string;
  nickname: string;
}): Promise<void> {
  const ref = doc(db, 'bars', params.barId, 'presence', params.uid);
  try {
    await setDoc(ref, {
      barId: params.barId,
      ownerUid: params.ownerUid,
      uid: params.uid,
      nickname: params.nickname.trim().slice(0, 40) || 'Invité',
      lastSeenAt: serverTimestamp(),
    });
  } catch {
    // Heartbeat failures shouldn't crash client UX
  }
}

export async function toggleQueueVote(params: {
  barId: string;
  queueItemId: string;
  uid: string;
  currentLikesCount: number;
  hasVoted: boolean;
}): Promise<void> {
  const voteId = `${params.queueItemId}_${params.uid}`;
  const voteRef = doc(db, 'bars', params.barId, 'queueVotes', voteId);
  const queueRef = doc(db, 'bars', params.barId, 'queue', params.queueItemId);
  try {
    const batch = writeBatch(db);
    if (params.hasVoted) {
      batch.delete(voteRef);
      batch.update(queueRef, {
        likesCount: Math.max(0, params.currentLikesCount - 1),
      });
    } else {
      batch.set(voteRef, {
        barId: params.barId,
        queueItemId: params.queueItemId,
        uid: params.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(queueRef, {
        likesCount: Math.min(500, Math.max(0, params.currentLikesCount) + 1),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bars/${params.barId}/queueVotes/${voteId}`);
  }
}
