import {doc, getDoc, runTransaction, serverTimestamp, setDoc, updateDoc, writeBatch} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../lib/firebase';
import {RequestTrackSource} from '../types/miziki';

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
