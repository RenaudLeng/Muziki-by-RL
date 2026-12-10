import {doc, getDoc, runTransaction, serverTimestamp, setDoc, updateDoc, writeBatch} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../lib/firebase';
import {RequestTrackSource} from '../types/miziki';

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
  const barUserRef = doc(db, 'bars', params.barId, 'barUsers', params.uid);
  const requestRef = doc(db, 'bars', params.barId, 'requests', requestId);
  const passRef = cleanPriorityCode
    ? doc(db, 'bars', params.barId, 'priorityPasses', cleanPriorityCode)
    : null;

  try {
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(barUserRef);
      const nowMs = Date.now();
      let existingCooldown = 0;

      if (userSnap.exists()) {
        const userData = userSnap.data() as {
          activeRequestId?: string | null;
          cooldownUntilMs?: number;
        };
        if (userData.activeRequestId) {
          throw new Error('Vous avez déjà un passage actif dans la file.');
        }
        existingCooldown = userData.cooldownUntilMs || 0;
        if (existingCooldown > nowMs) {
          const remaining = Math.ceil((existingCooldown - nowMs) / 1000);
          throw new Error(`Délai de récupération en cours (${remaining}s restantes).`);
        }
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
      if (params.thumbnailUrl) {
        requestPayload.thumbnailUrl = params.thumbnailUrl.slice(0, 512);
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
      tx.set(barUserRef, {
        barId: params.barId,
        uid: params.uid,
        ownerUid: params.ownerUid,
        nickname: cleanNickname,
        activeRequestId: requestId,
        cooldownUntilMs: existingCooldown,
        updatedAt: serverTimestamp(),
      });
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
