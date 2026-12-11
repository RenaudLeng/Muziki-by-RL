import {doc, getDoc, serverTimestamp, writeBatch} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../lib/firebase';
import {QueueItemDocument, TrackRequestDocument} from '../types/miziki';

function isTrackRequestDocId(id: string | undefined): boolean {
  return Boolean(
    id &&
      !id.startsWith('duel_') &&
      !id.startsWith('trk_') &&
      !id.startsWith('amb_')
  );
}

export async function acceptRequestToQueue(params: {
  barId: string;
  ownerUid: string;
  request: TrackRequestDocument;
  nextOrder: number;
  newQueueCount: number;
  currentQueue?: QueueItemDocument[];
}): Promise<QueueItemDocument> {
  const reqRef = doc(db, 'bars', params.barId, 'requests', params.request.id);
  const queueId = `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const queueRef = doc(db, 'bars', params.barId, 'queue', queueId);
  const barRef = doc(db, 'bars', params.barId);
  const isPriority = Boolean(params.request.isPriority);

  try {
    const reqSnap = await getDoc(reqRef);
    const currentStatus = reqSnap.exists() ? reqSnap.data()?.status : null;
    if (!reqSnap.exists() || currentStatus !== 'pending') {
      throw new Error('Cette demande a déjà été traitée ou retirée.');
    }

    const batch = writeBatch(db);
    batch.update(reqRef, {
      status: 'queued',
      updatedAt: serverTimestamp(),
    });

    let effectiveOrder = Math.max(0, params.nextOrder);
    if (isPriority && params.currentQueue && params.currentQueue.length > 0 && effectiveOrder > 0) {
      const priorityCount = params.currentQueue.filter((q) => q.isPriority).length;
      effectiveOrder = priorityCount;
      params.currentQueue.forEach((existingItem, idx) => {
        if (idx >= priorityCount) {
          batch.update(doc(db, 'bars', params.barId, 'queue', existingItem.id), {
            order: idx + 1,
          });
        }
      });
    }

    const safeTitle = (params.request.title || '').trim().slice(0, 160) || 'Sans titre';
    const safeArtist = (params.request.artist || '').trim().slice(0, 120) || 'Artiste inconnu';
    const safeClientName = (params.request.nickname || '').trim().slice(0, 40) || 'Invité';
    const safeDuration = Math.max(0, Math.min(7200, Math.round(Number(params.request.durationSec) || 180)));

    const queueItem: QueueItemDocument = {
      id: queueId,
      barId: params.barId,
      ownerUid: params.ownerUid,
      requestId: params.request.id,
      clientUid: params.request.uid,
      clientName: safeClientName,
      title: safeTitle,
      artist: safeArtist,
      source: params.request.source,
      durationSec: safeDuration,
      order: effectiveOrder,
      likesCount: 0,
      ...(isPriority ? {isPriority: true} : {}),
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
      likesCount: 0,
      createdAt: queueItem.createdAt,
    };
    if (isPriority) {
      queuePayload.isPriority = true;
    }
    if (params.request.tableLabel) {
      const cleanTable = params.request.tableLabel.trim().slice(0, 24);
      if (cleanTable) {
        queuePayload.tableLabel = cleanTable;
        queueItem.tableLabel = cleanTable;
      }
    }
    if (params.request.youtubeVideoId) {
      const cleanYt = params.request.youtubeVideoId.trim().slice(0, 32);
      if (cleanYt) {
        queuePayload.youtubeVideoId = cleanYt;
        queueItem.youtubeVideoId = cleanYt;
      }
    }
    if (params.request.localTrackId) {
      const cleanLocal = params.request.localTrackId.trim().slice(0, 128);
      if (cleanLocal) {
        queuePayload.localTrackId = cleanLocal;
        queueItem.localTrackId = cleanLocal;
      }
    }
    if (params.request.thumbnailUrl && params.request.thumbnailUrl.trim().length <= 512) {
      const cleanThumb = params.request.thumbnailUrl.trim();
      queuePayload.thumbnailUrl = cleanThumb;
      queueItem.thumbnailUrl = cleanThumb;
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
      'publicState.queueCount': Math.min(50, Math.max(0, Math.round(params.newQueueCount))),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return queueItem;
  } catch (error) {
    if (error instanceof Error && error.message.includes('déjà été traitée')) {
      throw error;
    }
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
    const reqSnap = await getDoc(reqRef);
    const reqStatus = reqSnap.exists() ? reqSnap.data()?.status : null;
    if (reqStatus === 'pending' || reqStatus === 'queued') {
      batch.update(reqRef, {
        status: 'rejected',
        updatedAt: serverTimestamp(),
      });
    }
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

export async function sortQueueByLikes(params: {
  barId: string;
  queue: QueueItemDocument[];
}): Promise<boolean> {
  if (params.queue.length < 2) return false;
  const sorted = [...params.queue].sort((a, b) => {
    const diff = (b.likesCount || 0) - (a.likesCount || 0);
    if (diff !== 0) return diff;
    return a.order - b.order;
  });

  const changed = sorted.some((item, idx) => item.id !== params.queue[idx]?.id);
  if (!changed) return false;

  try {
    const batch = writeBatch(db);
    let hasWrites = false;
    sorted.forEach((item, idx) => {
      const nextOrder = idx + 1;
      if (item.order !== nextOrder) {
        hasWrites = true;
        batch.update(doc(db, 'bars', params.barId, 'queue', item.id), {
          order: nextOrder,
        });
      }
    });
    if (!hasWrites) return false;
    await batch.commit();
    return true;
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
  const barRef = doc(db, 'bars', params.barId);
  try {
    const batch = writeBatch(db);
    batch.delete(qRef);
    if (isTrackRequestDocId(params.item.requestId)) {
      try {
        const reqRef = doc(db, 'bars', params.barId, 'requests', params.item.requestId);
        const reqSnap = await getDoc(reqRef);
        const reqStatus = reqSnap.exists() ? reqSnap.data()?.status : null;
        if (reqStatus === 'pending' || reqStatus === 'queued') {
          batch.update(reqRef, {status: 'rejected', updatedAt: serverTimestamp()});
        } else if (reqStatus === 'playing') {
          batch.update(reqRef, {status: 'completed', updatedAt: serverTimestamp()});
        }
      } catch {
        // Non-blocking if request doc was deleted or virtual
      }
    }
    if (params.item.clientUid) {
      try {
        const userRef = doc(db, 'bars', params.barId, 'barUsers', params.item.clientUid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          batch.update(userRef, {activeRequestId: null, updatedAt: serverTimestamp()});
        }
      } catch {
        // Non-blocking if guest barUser profile was removed
      }
    }
    batch.update(barRef, {
      'publicState.queueCount': Math.min(50, Math.max(0, Math.round(params.remainingCount))),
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
      if (isTrackRequestDocId(item.requestId)) {
        try {
          const reqRef = doc(db, 'bars', params.barId, 'requests', item.requestId);
          const reqSnap = await getDoc(reqRef);
          const reqStatus = reqSnap.exists() ? reqSnap.data()?.status : null;
          if (reqStatus === 'pending' || reqStatus === 'queued') {
            batch.update(reqRef, {
              status: 'rejected',
              updatedAt: serverTimestamp(),
            });
          } else if (reqStatus === 'playing') {
            batch.update(reqRef, {
              status: 'completed',
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // Non-blocking if request doc was deleted or virtual
        }
      }
      if (item.clientUid) {
        try {
          const userRef = doc(db, 'bars', params.barId, 'barUsers', item.clientUid);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            batch.update(userRef, {
              activeRequestId: null,
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // Non-blocking if guest barUser profile was removed
        }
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

export async function acceptAllPendingRequests(params: {
  barId: string;
  ownerUid: string;
  pending: TrackRequestDocument[];
  currentQueue: QueueItemDocument[];
  maxQueueLength: number;
}): Promise<number> {
  const availableSlots = Math.max(0, params.maxQueueLength - params.currentQueue.length);
  const prioritized = [...params.pending].sort((a, b) => Number(Boolean(b.isPriority)) - Number(Boolean(a.isPriority)));
  const candidates = prioritized.slice(0, availableSlots);
  if (candidates.length === 0) return 0;

  let nextOrder = params.currentQueue.reduce((m, q) => Math.max(m, q.order), 0) + 1;
  const batch = writeBatch(db);
  let acceptedCount = 0;

  for (const req of candidates) {
    const reqRef = doc(db, 'bars', params.barId, 'requests', req.id);
    const reqSnap = await getDoc(reqRef);
    if (!reqSnap.exists() || reqSnap.data()?.status !== 'pending') {
      continue;
    }
    acceptedCount += 1;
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
      clientName: (req.nickname || '').trim().slice(0, 40) || 'Invité',
      title: (req.title || '').trim().slice(0, 160) || 'Sans titre',
      artist: (req.artist || '').trim().slice(0, 120) || 'Artiste inconnu',
      source: req.source,
      durationSec: Math.max(0, Math.min(7200, Math.round(Number(req.durationSec) || 180))),
      order: nextOrder++,
      likesCount: 0,
      createdAt: serverTimestamp(),
    };
    if (req.isPriority) queuePayload.isPriority = true;
    if (req.tableLabel) {
      const cleanTable = req.tableLabel.trim().slice(0, 24);
      if (cleanTable) queuePayload.tableLabel = cleanTable;
    }
    if (req.youtubeVideoId) {
      const cleanYt = req.youtubeVideoId.trim().slice(0, 32);
      if (cleanYt) queuePayload.youtubeVideoId = cleanYt;
    }
    if (req.localTrackId) {
      const cleanLocal = req.localTrackId.trim().slice(0, 128);
      if (cleanLocal) queuePayload.localTrackId = cleanLocal;
    }
    if (req.thumbnailUrl && req.thumbnailUrl.trim().length <= 512) {
      queuePayload.thumbnailUrl = req.thumbnailUrl.trim();
    }
    if (req.dedication) {
      const cleanDed = req.dedication.trim().slice(0, 140);
      if (cleanDed) queuePayload.dedication = cleanDed;
    }
    batch.set(queueRef, queuePayload);
  }

  if (acceptedCount === 0) return 0;

  batch.update(doc(db, 'bars', params.barId), {
    'publicState.queueCount': Math.min(50, params.currentQueue.length + acceptedCount),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return acceptedCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bars/${params.barId}/queue`);
  }
}
