import {User} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../lib/firebase';
import {
  AdminAuditLog,
  AdminLogAction,
  AmbientTrackDocument,
  BarConfiguration,
  BarDocument,
  BarStatisticsDocument,
  CurrentTrackState,
  LocalTrackMetaDocument,
  PlatformConfig,
  QueueItemDocument,
  RequestTrackSource,
  SuperAdminBarOverview,
  SuperAdminRecord,
  TopTrackStat,
  TrackRequestDocument,
} from '../types/miziki';

export const PRIMARY_SUPERADMIN_EMAIL = 'devehnissy2024@gmail.com';

export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  maintenanceMode: false,
  maintenanceMessage: '',
  youtubeGloballyEnabled: true,
  defaultMaxTrackDurationSec: 180,
  defaultCooldownSec: 180,
  defaultMaxQueueLength: 15,
  updatedByUid: 'system',
};

export const DEFAULT_BAR_CONFIG: BarConfiguration = {
  maxTrackDurationSec: 180,
  cooldownSec: 180,
  maxQueueLength: 15,
  youtubeEnabled: true,
  queueOpen: true,
  globalPaused: false,
  ambientEnabled: true,
  volume: 80,
};

export function sanitizeBarSlug(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeElapsedSec(track: CurrentTrackState | null | undefined, nowMs: number): number {
  if (!track) return 0;
  if (track.status === 'playing') {
    return Math.max(0, (track.elapsedBeforePauseMs + (nowMs - track.startedAtMs)) / 1000);
  }
  return Math.max(0, track.elapsedBeforePauseMs / 1000);
}

export async function fetchPlatformConfig(): Promise<PlatformConfig> {
  try {
    const snap = await getDoc(doc(db, 'platformConfig', 'global'));
    if (snap.exists()) {
      return snap.data() as PlatformConfig;
    }
    return DEFAULT_PLATFORM_CONFIG;
  } catch {
    return DEFAULT_PLATFORM_CONFIG;
  }
}

export async function createOrOpenBar(params: {
  slug: string;
  name: string;
  ownerUid: string;
  ownerEmail: string;
}): Promise<BarDocument> {
  const barId = sanitizeBarSlug(params.slug);
  if (barId.length < 2) {
    throw new Error('Identifiant du bar invalide (minimum 2 caractères alphanumériques).');
  }
  const barPath = `bars/${barId}`;
  const barRef = doc(db, 'bars', barId);
  const privateRef = doc(db, 'bars', barId, 'private', 'owner');
  const statsRef = doc(db, 'bars', barId, 'statistics', 'summary');

  try {
    const existing = await getDoc(barRef);
    if (existing.exists()) {
      const data = existing.data() as BarDocument;
      if (data.ownerUid !== params.ownerUid) {
        throw new Error('Cet identifiant d’établissement appartient déjà à un autre gestionnaire.');
      }
      return data;
    }

    const platformCfg = await fetchPlatformConfig();
    const initialConfig: BarConfiguration = {
      ...DEFAULT_BAR_CONFIG,
      maxTrackDurationSec: platformCfg.defaultMaxTrackDurationSec,
      cooldownSec: platformCfg.defaultCooldownSec,
      maxQueueLength: platformCfg.defaultMaxQueueLength,
      youtubeEnabled: platformCfg.youtubeGloballyEnabled,
    };

    const batch = writeBatch(db);
    const barPayload: BarDocument = {
      slug: barId,
      name: params.name.trim().slice(0, 80) || barId,
      ownerUid: params.ownerUid,
      configuration: initialConfig,
      publicState: {
        connectedClientsCount: 0,
        queueCount: 0,
      },
      currentTrack: null,
      suspended: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(barRef, barPayload);
    batch.set(privateRef, {
      barId,
      ownerUid: params.ownerUid,
      ownerEmail: (params.ownerEmail || 'gérant@rl-miziki').slice(0, 160),
      updatedAt: serverTimestamp(),
    });
    batch.set(statsRef, {
      barId,
      ownerUid: params.ownerUid,
      totalPlays: 0,
      localPlays: 0,
      youtubePlays: 0,
      ambientPlays: 0,
      topTracks: [],
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return barPayload;
  } catch (error) {
    if (error instanceof Error && error.message.includes('appartient déjà')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, barPath);
  }
}

export async function listOwnerBars(ownerUid: string): Promise<BarDocument[]> {
  try {
    const q = query(collection(db, 'bars'), where('ownerUid', '==', ownerUid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BarDocument);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bars');
  }
}

export async function fetchBarBySlug(slug: string): Promise<BarDocument | null> {
  const barId = sanitizeBarSlug(slug);
  if (barId.length < 2) return null;
  try {
    const snap = await getDoc(doc(db, 'bars', barId));
    return snap.exists() ? (snap.data() as BarDocument) : null;
  } catch {
    return null;
  }
}

export async function submitClientRequest(params: {
  barId: string;
  ownerUid: string;
  uid: string;
  nickname: string;
  title: string;
  artist: string;
  source: RequestTrackSource;
  youtubeVideoId?: string;
  localTrackId?: string;
  thumbnailUrl?: string;
  dedication?: string;
  durationSec: number;
}): Promise<string> {
  const cleanNickname = params.nickname.trim().slice(0, 40);
  if (!cleanNickname) {
    throw new Error('Veuillez saisir votre prénom ou pseudonyme.');
  }
  const cleanDedication = params.dedication ? params.dedication.trim().slice(0, 140) : '';
  const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const barUserRef = doc(db, 'bars', params.barId, 'barUsers', params.uid);
  const requestRef = doc(db, 'bars', params.barId, 'requests', requestId);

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
      if (params.youtubeVideoId) {
        requestPayload.youtubeVideoId = params.youtubeVideoId.slice(0, 32);
      }
      if (params.localTrackId) {
        requestPayload.localTrackId = params.localTrackId.slice(0, 128);
      }
      if (params.thumbnailUrl) {
        requestPayload.thumbnailUrl = params.thumbnailUrl.slice(0, 512);
      }
      if (cleanDedication) {
        requestPayload.dedication = cleanDedication;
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
      (error.message.includes('passage actif') || error.message.includes('récupération'))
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

export async function acceptRequestToQueue(params: {
  barId: string;
  ownerUid: string;
  request: TrackRequestDocument;
  nextOrder: number;
  newQueueCount: number;
}): Promise<QueueItemDocument> {
  const reqRef = doc(db, 'bars', params.barId, 'requests', params.request.id);
  const queueId = `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const queueRef = doc(db, 'bars', params.barId, 'queue', queueId);
  const barRef = doc(db, 'bars', params.barId);

  try {
    const batch = writeBatch(db);
    batch.update(reqRef, {
      status: 'queued',
      updatedAt: serverTimestamp(),
    });
    const queueItem: QueueItemDocument = {
      id: queueId,
      barId: params.barId,
      ownerUid: params.ownerUid,
      requestId: params.request.id,
      clientUid: params.request.uid,
      clientName: params.request.nickname.slice(0, 40),
      title: params.request.title.slice(0, 160),
      artist: params.request.artist.slice(0, 120),
      source: params.request.source,
      durationSec: params.request.durationSec,
      order: params.nextOrder,
      createdAt: serverTimestamp(),
    };
    const queuePayload: Record<string, unknown> = {
      barId: queueItem.barId,
      ownerUid: queueItem.ownerUid,
      requestId: queueItem.requestId,
      clientUid: queueItem.clientUid,
      clientName: queueItem.clientName,
      title: queueItem.title,
      artist: queueItem.artist,
      source: queueItem.source,
      durationSec: queueItem.durationSec,
      order: queueItem.order,
      createdAt: queueItem.createdAt,
    };
    if (params.request.youtubeVideoId) {
      queuePayload.youtubeVideoId = params.request.youtubeVideoId;
      queueItem.youtubeVideoId = params.request.youtubeVideoId;
    }
    if (params.request.localTrackId) {
      queuePayload.localTrackId = params.request.localTrackId;
      queueItem.localTrackId = params.request.localTrackId;
    }
    if (params.request.thumbnailUrl) {
      queuePayload.thumbnailUrl = params.request.thumbnailUrl;
      queueItem.thumbnailUrl = params.request.thumbnailUrl;
    }
    if (params.request.dedication) {
      const cleanDed = params.request.dedication.trim().slice(0, 140);
      if (cleanDed) {
        queuePayload.dedication = cleanDed;
        queueItem.dedication = cleanDed;
      }
    }

    batch.set(queueRef, queuePayload);
    batch.update(barRef, {
      'publicState.queueCount': Math.min(50, Math.max(0, params.newQueueCount)),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return queueItem;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bars/${params.barId}/queue/${queueId}`);
  }
}

export async function rejectRequest(params: {
  barId: string;
  requestId: string;
  clientUid: string;
}): Promise<void> {
  const reqRef = doc(db, 'bars', params.barId, 'requests', params.requestId);
  const userRef = doc(db, 'bars', params.barId, 'barUsers', params.clientUid);
  try {
    const batch = writeBatch(db);
    batch.update(reqRef, {
      status: 'rejected',
      updatedAt: serverTimestamp(),
    });
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      batch.update(userRef, {
        activeRequestId: null,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bars/${params.barId}/requests/${params.requestId}`);
  }
}

export async function swapQueueOrder(params: {
  barId: string;
  first: QueueItemDocument;
  second: QueueItemDocument;
}): Promise<void> {
  const firstRef = doc(db, 'bars', params.barId, 'queue', params.first.id);
  const secondRef = doc(db, 'bars', params.barId, 'queue', params.second.id);
  try {
    const batch = writeBatch(db);
    batch.update(firstRef, {order: params.second.order});
    batch.update(secondRef, {order: params.first.order});
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bars/${params.barId}/queue`);
  }
}

export async function removeQueueItem(params: {
  barId: string;
  item: QueueItemDocument;
  remainingCount: number;
}): Promise<void> {
  const qRef = doc(db, 'bars', params.barId, 'queue', params.item.id);
  const reqRef = doc(db, 'bars', params.barId, 'requests', params.item.requestId);
  const userRef = doc(db, 'bars', params.barId, 'barUsers', params.item.clientUid);
  const barRef = doc(db, 'bars', params.barId);
  try {
    const batch = writeBatch(db);
    batch.delete(qRef);
    const reqSnap = await getDoc(reqRef);
    if (reqSnap.exists()) {
      batch.update(reqRef, {status: 'rejected', updatedAt: serverTimestamp()});
    }
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      batch.update(userRef, {activeRequestId: null, updatedAt: serverTimestamp()});
    }
    batch.update(barRef, {
      'publicState.queueCount': Math.max(0, params.remainingCount),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `bars/${params.barId}/queue/${params.item.id}`);
  }
}

export async function clearEntireQueue(params: {
  barId: string;
  items: QueueItemDocument[];
}): Promise<void> {
  const barRef = doc(db, 'bars', params.barId);
  try {
    const batch = writeBatch(db);
    for (const item of params.items) {
      batch.delete(doc(db, 'bars', params.barId, 'queue', item.id));
      const reqRef = doc(db, 'bars', params.barId, 'requests', item.requestId);
      const reqSnap = await getDoc(reqRef);
      if (reqSnap.exists() && ['pending', 'queued', 'playing'].includes(reqSnap.data()?.status)) {
        batch.update(reqRef, {
          status: 'rejected',
          updatedAt: serverTimestamp(),
        });
      }
      const userRef = doc(db, 'bars', params.barId, 'barUsers', item.clientUid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        batch.update(userRef, {
          activeRequestId: null,
          updatedAt: serverTimestamp(),
        });
      }
    }
    batch.update(barRef, {
      'publicState.queueCount': 0,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bars/${params.barId}/queue`);
  }
}

export async function advancePlayback(params: {
  barId: string;
  ownerUid: string;
  bar: BarDocument;
  queueItems: QueueItemDocument[];
  ambientTracks: AmbientTrackDocument[];
  stats: BarStatisticsDocument | null;
  stopOnly?: boolean;
}): Promise<void> {
  const barRef = doc(db, 'bars', params.barId);
  const statsRef = doc(db, 'bars', params.barId, 'statistics', 'summary');
  const prevTrack = params.bar.currentTrack;

  try {
    const batch = writeBatch(db);

    if (prevTrack) {
      // Log history
      const histId = `h_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      batch.set(doc(db, 'bars', params.barId, 'history', histId), {
        barId: params.barId,
        ownerUid: params.ownerUid,
        title: prevTrack.title.slice(0, 160),
        artist: prevTrack.artist.slice(0, 120),
        source: prevTrack.source,
        clientName: prevTrack.clientName.slice(0, 40),
        playedAt: serverTimestamp(),
      });

      // Update stats
      const prevStats = params.stats || {
        barId: params.barId,
        ownerUid: params.ownerUid,
        totalPlays: 0,
        localPlays: 0,
        youtubePlays: 0,
        ambientPlays: 0,
        topTracks: [],
      };
      const trackKey = `${prevTrack.artist}::${prevTrack.title}`.toLowerCase().slice(0, 120);
      const nextTop: TopTrackStat[] = [...(prevStats.topTracks || [])];
      const foundIdx = nextTop.findIndex((t) => t.key === trackKey);
      if (foundIdx >= 0) {
        nextTop[foundIdx] = {...nextTop[foundIdx], count: nextTop[foundIdx].count + 1};
      } else {
        nextTop.push({
          key: trackKey,
          title: prevTrack.title.slice(0, 100),
          artist: prevTrack.artist.slice(0, 80),
          count: 1,
        });
      }
      nextTop.sort((a, b) => b.count - a.count);

      batch.set(statsRef, {
        barId: params.barId,
        ownerUid: params.ownerUid,
        totalPlays: prevStats.totalPlays + 1,
        localPlays: prevStats.localPlays + (prevTrack.source === 'local' ? 1 : 0),
        youtubePlays: prevStats.youtubePlays + (prevTrack.source === 'youtube' ? 1 : 0),
        ambientPlays: prevStats.ambientPlays + (prevTrack.source === 'ambient' ? 1 : 0),
        topTracks: nextTop.slice(0, 20),
        updatedAt: serverTimestamp(),
      });

      // Complete client request & set cooldown
      if (prevTrack.source !== 'ambient' && prevTrack.clientUid) {
        const reqRef = doc(db, 'bars', params.barId, 'requests', prevTrack.id);
        const reqSnap = await getDoc(reqRef);
        if (reqSnap.exists() && reqSnap.data()?.status === 'playing') {
          batch.update(reqRef, {
            status: 'completed',
            updatedAt: serverTimestamp(),
          });
        }
        const userRef = doc(db, 'bars', params.barId, 'barUsers', prevTrack.clientUid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          batch.update(userRef, {
            activeRequestId: null,
            cooldownUntilMs: Date.now() + params.bar.configuration.cooldownSec * 1000,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    let nextCurrent: CurrentTrackState | null = null;
    let nextQueueCount = params.queueItems.length;

    if (!params.stopOnly && !params.bar.configuration.globalPaused) {
      if (params.queueItems.length > 0) {
        const nextItem = params.queueItems[0];
        nextQueueCount = Math.max(0, params.queueItems.length - 1);
        batch.delete(doc(db, 'bars', params.barId, 'queue', nextItem.id));

        const reqRef = doc(db, 'bars', params.barId, 'requests', nextItem.requestId);
        const reqSnap = await getDoc(reqRef);
        if (reqSnap.exists()) {
          batch.update(reqRef, {
            status: 'playing',
            updatedAt: serverTimestamp(),
          });
        }

        const effectiveDuration = nextItem.durationSec > 0 ? nextItem.durationSec : params.bar.configuration.maxTrackDurationSec;
        nextCurrent = {
          id: nextItem.requestId,
          title: nextItem.title,
          artist: nextItem.artist,
          source: nextItem.source,
          clientUid: nextItem.clientUid,
          clientName: nextItem.clientName,
          startedAtMs: Date.now(),
          durationSec: effectiveDuration,
          maxDurationSec: Math.min(effectiveDuration, params.bar.configuration.maxTrackDurationSec),
          status: 'playing',
          elapsedBeforePauseMs: 0,
        };
        if (nextItem.youtubeVideoId) nextCurrent.youtubeVideoId = nextItem.youtubeVideoId;
        if (nextItem.localTrackId) nextCurrent.localTrackId = nextItem.localTrackId;
        if (nextItem.thumbnailUrl) nextCurrent.thumbnailUrl = nextItem.thumbnailUrl;
        if (nextItem.dedication) nextCurrent.dedication = nextItem.dedication.trim().slice(0, 140);
      } else if (params.bar.configuration.ambientEnabled && params.ambientTracks.length > 0) {
        const currentAmbientIdx = prevTrack?.source === 'ambient'
          ? params.ambientTracks.findIndex((t) => t.localTrackId === prevTrack.localTrackId)
          : -1;
        const nextAmbient = params.ambientTracks[(currentAmbientIdx + 1) % params.ambientTracks.length];
        nextCurrent = {
          id: `amb_${Date.now()}`,
          title: nextAmbient.title,
          artist: nextAmbient.artist,
          source: 'ambient',
          localTrackId: nextAmbient.localTrackId,
          clientName: 'Ambiance Bar',
          startedAtMs: Date.now(),
          durationSec: nextAmbient.durationSec || 240,
          maxDurationSec: nextAmbient.durationSec || 240,
          status: 'playing',
          elapsedBeforePauseMs: 0,
        };
      }
    }

    batch.update(barRef, {
      currentTrack: nextCurrent,
      'publicState.queueCount': Math.min(50, nextQueueCount),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bars/${params.barId}`);
  }
}

export async function toggleTrackPlayPause(params: {
  barId: string;
  currentTrack: CurrentTrackState;
}): Promise<void> {
  const barRef = doc(db, 'bars', params.barId);
  const now = Date.now();
  const nextTrack: CurrentTrackState =
    params.currentTrack.status === 'playing'
      ? {
          ...params.currentTrack,
          status: 'paused',
          elapsedBeforePauseMs:
            params.currentTrack.elapsedBeforePauseMs + Math.max(0, now - params.currentTrack.startedAtMs),
          startedAtMs: now,
        }
      : {
          ...params.currentTrack,
          status: 'playing',
          startedAtMs: now,
        };

  try {
    await updateDoc(barRef, {
      currentTrack: nextTrack,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bars/${params.barId}`);
  }
}

export async function updateBarConfiguration(params: {
  barId: string;
  config: BarConfiguration;
  name?: string;
}): Promise<void> {
  const barRef = doc(db, 'bars', params.barId);
  try {
    const payload: Record<string, unknown> = {
      configuration: params.config,
      updatedAt: serverTimestamp(),
    };
    if (params.name && params.name.trim().length >= 2) {
      payload.name = params.name.trim().slice(0, 80);
    }
    await updateDoc(barRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bars/${params.barId}`);
  }
}

export async function syncLocalTrackMeta(params: {
  barId: string;
  ownerUid: string;
  track: Omit<LocalTrackMetaDocument, 'barId' | 'ownerUid' | 'createdAt' | 'updatedAt'>;
  ambientOrder: number;
  isNew?: boolean;
}): Promise<void> {
  const trackRef = doc(db, 'bars', params.barId, 'localLibrary', params.track.id);
  const ambientRef = doc(db, 'bars', params.barId, 'ambientPlaylist', params.track.id);
  try {
    const batch = writeBatch(db);
    if (params.isNew) {
      batch.set(trackRef, {
        barId: params.barId,
        ownerUid: params.ownerUid,
        title: params.track.title.slice(0, 160),
        artist: params.track.artist.slice(0, 120),
        genre: params.track.genre.slice(0, 50),
        durationSec: Math.max(1, Math.min(7200, Math.round(params.track.durationSec))),
        available: params.track.available,
        inAmbient: params.track.inAmbient,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(trackRef, {
        title: params.track.title.slice(0, 160),
        artist: params.track.artist.slice(0, 120),
        genre: params.track.genre.slice(0, 50),
        durationSec: Math.max(1, Math.min(7200, Math.round(params.track.durationSec))),
        available: params.track.available,
        inAmbient: params.track.inAmbient,
        updatedAt: serverTimestamp(),
      });
    }

    if (params.track.inAmbient) {
      batch.set(ambientRef, {
        barId: params.barId,
        ownerUid: params.ownerUid,
        localTrackId: params.track.id,
        title: params.track.title.slice(0, 160),
        artist: params.track.artist.slice(0, 120),
        durationSec: Math.max(1, Math.min(7200, Math.round(params.track.durationSec))),
        order: params.ambientOrder,
      });
    } else {
      batch.delete(ambientRef);
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bars/${params.barId}/localLibrary/${params.track.id}`);
  }
}

export async function removeLocalTrackMeta(params: {barId: string; trackId: string}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'bars', params.barId, 'localLibrary', params.trackId));
    batch.delete(doc(db, 'bars', params.barId, 'ambientPlaylist', params.trackId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `bars/${params.barId}/localLibrary/${params.trackId}`);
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

export async function updateConnectedClientsCount(params: {
  barId: string;
  count: number;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'bars', params.barId), {
      'publicState.connectedClientsCount': Math.max(0, Math.min(10000, params.count)),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal counter update
  }
}

export async function clearSingleHistory(params: {barId: string; historyId: string}): Promise<void> {
  try {
    await deleteDoc(doc(db, 'bars', params.barId, 'history', params.historyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `bars/${params.barId}/history/${params.historyId}`);
  }
}

export async function acceptAllPendingRequests(params: {
  barId: string;
  ownerUid: string;
  pending: TrackRequestDocument[];
  currentQueue: QueueItemDocument[];
  maxQueueLength: number;
}): Promise<number> {
  const availableSlots = Math.max(0, params.maxQueueLength - params.currentQueue.length);
  const toAccept = params.pending.slice(0, availableSlots);
  if (toAccept.length === 0) return 0;

  let nextOrder = params.currentQueue.reduce((m, q) => Math.max(m, q.order), 0) + 1;
  const batch = writeBatch(db);

  for (const req of toAccept) {
    const reqRef = doc(db, 'bars', params.barId, 'requests', req.id);
    const queueId = `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const queueRef = doc(db, 'bars', params.barId, 'queue', queueId);
    batch.update(reqRef, {
      status: 'queued',
      updatedAt: serverTimestamp(),
    });
    const queuePayload: Record<string, unknown> = {
      barId: params.barId,
      ownerUid: params.ownerUid,
      requestId: req.id,
      clientUid: req.uid,
      clientName: req.nickname.slice(0, 40),
      title: req.title.slice(0, 160),
      artist: req.artist.slice(0, 120),
      source: req.source,
      durationSec: req.durationSec,
      order: nextOrder++,
      createdAt: serverTimestamp(),
    };
    if (req.youtubeVideoId) queuePayload.youtubeVideoId = req.youtubeVideoId;
    if (req.localTrackId) queuePayload.localTrackId = req.localTrackId;
    if (req.thumbnailUrl) queuePayload.thumbnailUrl = req.thumbnailUrl;
    if (req.dedication) {
      const cleanDed = req.dedication.trim().slice(0, 140);
      if (cleanDed) queuePayload.dedication = cleanDed;
    }
    batch.set(queueRef, queuePayload);
  }

  batch.update(doc(db, 'bars', params.barId), {
    'publicState.queueCount': Math.min(50, params.currentQueue.length + toAccept.length),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return toAccept.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bars/${params.barId}/queue`);
  }
}

export async function checkIsSuperAdmin(user: User | null): Promise<boolean> {
  if (!user || user.isAnonymous || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === PRIMARY_SUPERADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'superadmins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

async function writeAdminLog(params: {
  actorUid: string;
  actorEmail: string;
  action: AdminLogAction;
  targetId: string;
  details: string;
}): Promise<void> {
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'adminLogs', logId), {
      actorUid: params.actorUid,
      actorEmail: (params.actorEmail || 'superadmin@rl-services.inc').slice(0, 160),
      action: params.action,
      targetId: params.targetId.slice(0, 128),
      details: params.details.slice(0, 280),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log fallback
  }
}

export async function listAllBarsForSuperAdmin(): Promise<SuperAdminBarOverview[]> {
  try {
    const snap = await getDocs(collection(db, 'bars'));
    const bars = snap.docs.map((d) => d.data() as BarDocument);
    const enriched = await Promise.all(
      bars.map(async (bar) => {
        let ownerEmail = 'Non renseigné';
        let totalPlays = 0;
        try {
          const privSnap = await getDoc(doc(db, 'bars', bar.slug, 'private', 'owner'));
          if (privSnap.exists()) {
            ownerEmail = (privSnap.data()?.ownerEmail as string) || ownerEmail;
          }
        } catch {
          // Ignore missing private doc
        }
        try {
          const statSnap = await getDoc(doc(db, 'bars', bar.slug, 'statistics', 'summary'));
          if (statSnap.exists()) {
            totalPlays = Number(statSnap.data()?.totalPlays || 0);
          }
        } catch {
          // Ignore missing stats doc
        }
        return {bar, ownerEmail, totalPlays};
      })
    );
    return enriched;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bars');
  }
}

export async function setBarSuspendedBySuperAdmin(params: {
  barId: string;
  suspended: boolean;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'bars', params.barId), {
      suspended: params.suspended,
      updatedAt: serverTimestamp(),
    });
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: params.suspended ? 'suspend_bar' : 'reactivate_bar',
      targetId: params.barId,
      details: params.suspended
        ? `Établissement ${params.barId} suspendu par SuperAdmin.`
        : `Établissement ${params.barId} réactivé par SuperAdmin.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bars/${params.barId}`);
  }
}

export async function toggleBarQueueBySuperAdmin(params: {
  bar: BarDocument;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const nextOpen = !params.bar.configuration.queueOpen;
  try {
    await updateDoc(doc(db, 'bars', params.bar.slug), {
      configuration: {
        ...params.bar.configuration,
        queueOpen: nextOpen,
      },
      updatedAt: serverTimestamp(),
    });
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'toggle_bar_queue',
      targetId: params.bar.slug,
      details: `File ${nextOpen ? 'ouverte' : 'fermée'} pour ${params.bar.slug}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bars/${params.bar.slug}`);
  }
}

export async function deleteBarBySuperAdmin(params: {
  barId: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const subcollections = [
    'queue',
    'requests',
    'barUsers',
    'localLibrary',
    'ambientPlaylist',
    'history',
    'statistics',
    'presence',
  ];
  try {
    for (const sub of subcollections) {
      const snap = await getDocs(
        query(collection(db, 'bars', params.barId, sub), where('barId', '==', params.barId))
      );
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
    try {
      await deleteDoc(doc(db, 'bars', params.barId, 'private', 'owner'));
    } catch {
      // Ignore if private doc does not exist
    }
    await deleteDoc(doc(db, 'bars', params.barId));
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'delete_bar',
      targetId: params.barId,
      details: `Établissement ${params.barId} et ses sous-collections supprimés.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `bars/${params.barId}`);
  }
}

export async function savePlatformConfigBySuperAdmin(params: {
  config: Omit<PlatformConfig, 'updatedAt' | 'updatedByUid'>;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    await setDoc(doc(db, 'platformConfig', 'global'), {
      maintenanceMode: params.config.maintenanceMode,
      maintenanceMessage: params.config.maintenanceMessage.trim().slice(0, 240),
      youtubeGloballyEnabled: params.config.youtubeGloballyEnabled,
      defaultMaxTrackDurationSec: Math.min(600, Math.max(30, Math.round(params.config.defaultMaxTrackDurationSec))),
      defaultCooldownSec: Math.min(3600, Math.max(0, Math.round(params.config.defaultCooldownSec))),
      defaultMaxQueueLength: Math.min(50, Math.max(1, Math.round(params.config.defaultMaxQueueLength))),
      updatedByUid: params.actorUid,
      updatedAt: serverTimestamp(),
    });
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'update_config',
      targetId: 'global',
      details: `Config plateforme mise à jour (maintenance=${params.config.maintenanceMode ? 'ON' : 'OFF'}, YouTube=${params.config.youtubeGloballyEnabled ? 'ON' : 'OFF'}).`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'platformConfig/global');
  }
}

export async function listSuperAdmins(): Promise<SuperAdminRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'superadmins'));
    return snap.docs.map((d) => d.data() as SuperAdminRecord);
  } catch {
    return [];
  }
}

export async function addSuperAdminRecord(params: {
  uid: string;
  email: string;
  label: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const cleanUid = params.uid.trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
    throw new Error('UID Firebase invalide.');
  }
  try {
    await setDoc(doc(db, 'superadmins', cleanUid), {
      uid: cleanUid,
      email: params.email.trim().slice(0, 160),
      label: params.label.trim().slice(0, 80) || 'Administrateur RL-Services Inc',
      addedByUid: params.actorUid,
      createdAt: serverTimestamp(),
    });
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'add_superadmin',
      targetId: cleanUid,
      details: `SuperAdmin délégué ajouté : ${params.email.trim()}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `superadmins/${cleanUid}`);
  }
}

export async function removeSuperAdminRecord(params: {
  uid: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  if (params.uid === params.actorUid) {
    throw new Error('Impossible de révoquer votre propre accès actif.');
  }
  try {
    await deleteDoc(doc(db, 'superadmins', params.uid));
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'remove_superadmin',
      targetId: params.uid,
      details: `SuperAdmin délégué révoqué : ${params.uid}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `superadmins/${params.uid}`);
  }
}

export async function listAdminLogs(): Promise<AdminAuditLog[]> {
  try {
    const snap = await getDocs(query(collection(db, 'adminLogs'), orderBy('createdAt', 'desc')));
    return snap.docs.slice(0, 50).map((d) => ({id: d.id, ...d.data()} as AdminAuditLog));
  } catch {
    return [];
  }
}

