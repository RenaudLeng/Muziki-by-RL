import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../lib/firebase';
import {
  AmbientTrackDocument,
  BarConfiguration,
  BarDocument,
  BarStatisticsDocument,
  CurrentTrackState,
  LocalTrackMetaDocument,
  PlatformConfig,
  QueueItemDocument,
  TopTrackStat,
} from '../types/miziki';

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



