import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {useEffect, useState} from 'react';
import {db, handleFirestoreError, OperationType} from '../lib/firebase';
import {
  AmbientTrackDocument,
  BarDocument,
  BarStatisticsDocument,
  BarUserDocument,
  HistoryEntryDocument,
  LocalTrackMetaDocument,
  QueueItemDocument,
  TrackRequestDocument,
} from '../types/miziki';

function timestampToMs(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as {toMillis: () => number}).toMillis === 'function') {
    return (ts as {toMillis: () => number}).toMillis();
  }
  return 0;
}

export function useBarPublicSync(barId: string, uid: string | null) {
  const [bar, setBar] = useState<BarDocument | null>(null);
  const [barLoading, setBarLoading] = useState(true);
  const [barNotFound, setBarNotFound] = useState(false);
  const [queue, setQueue] = useState<QueueItemDocument[]>([]);
  const [localLibrary, setLocalLibrary] = useState<LocalTrackMetaDocument[]>([]);
  const [barUser, setBarUser] = useState<BarUserDocument | null>(null);
  const [myRequests, setMyRequests] = useState<TrackRequestDocument[]>([]);
  const [syncConnected, setSyncConnected] = useState(false);

  useEffect(() => {
    if (!barId) {
      setBarLoading(false);
      return;
    }
    setBarLoading(true);
    const barRef = doc(db, 'bars', barId);
    const unsub = onSnapshot(
      barRef,
      (snap) => {
        if (!snap.exists()) {
          setBar(null);
          setBarNotFound(true);
        } else {
          setBar(snap.data() as BarDocument);
          setBarNotFound(false);
          setSyncConnected(true);
        }
        setBarLoading(false);
      },
      (err) => {
        setBarLoading(false);
        setSyncConnected(false);
        handleFirestoreError(err, OperationType.GET, `bars/${barId}`);
      }
    );
    return () => unsub();
  }, [barId]);

  useEffect(() => {
    if (!barId || !uid || barLoading || barNotFound || !bar) {
      setQueue([]);
      setLocalLibrary([]);
      setBarUser(null);
      setMyRequests([]);
      return;
    }

    const qQueue = query(
      collection(db, 'bars', barId, 'queue'),
      where('barId', '==', barId)
    );
    const unsubQueue = onSnapshot(
      qQueue,
      (snap) => {
        const list = snap.docs.map((d) => ({id: d.id, ...d.data()} as QueueItemDocument));
        list.sort((a, b) => a.order - b.order);
        setQueue(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/queue`)
    );

    const qLib = query(
      collection(db, 'bars', barId, 'localLibrary'),
      where('barId', '==', barId)
    );
    const unsubLib = onSnapshot(
      qLib,
      (snap) => {
        setLocalLibrary(
          snap.docs.map((d) => ({id: d.id, ...d.data()} as LocalTrackMetaDocument))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/localLibrary`)
    );

    const userRef = doc(db, 'bars', barId, 'barUsers', uid);
    const unsubUser = onSnapshot(
      userRef,
      (snap) => {
        setBarUser(snap.exists() ? (snap.data() as BarUserDocument) : null);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `bars/${barId}/barUsers/${uid}`)
    );

    const qMyReqs = query(
      collection(db, 'bars', barId, 'requests'),
      where('barId', '==', barId),
      where('uid', '==', uid)
    );
    const unsubReqs = onSnapshot(
      qMyReqs,
      (snap) => {
        setMyRequests(
          snap.docs.map((d) => ({id: d.id, ...d.data()} as TrackRequestDocument))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/requests`)
    );

    return () => {
      unsubQueue();
      unsubLib();
      unsubUser();
      unsubReqs();
    };
  }, [barId, uid, barLoading, barNotFound, bar?.slug]);

  return {
    bar,
    barLoading,
    barNotFound,
    queue,
    localLibrary,
    barUser,
    myRequests,
    syncConnected,
  };
}

export function useBarRegieSync(barId: string, ownerUid: string | null) {
  const [bar, setBar] = useState<BarDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<TrackRequestDocument[]>([]);
  const [queue, setQueue] = useState<QueueItemDocument[]>([]);
  const [localLibrary, setLocalLibrary] = useState<LocalTrackMetaDocument[]>([]);
  const [ambientTracks, setAmbientTracks] = useState<AmbientTrackDocument[]>([]);
  const [history, setHistory] = useState<HistoryEntryDocument[]>([]);
  const [stats, setStats] = useState<BarStatisticsDocument | null>(null);
  const [activePresenceCount, setActivePresenceCount] = useState(0);
  const [syncConnected, setSyncConnected] = useState(false);

  useEffect(() => {
    if (!barId || !ownerUid) {
      setBar(null);
      setLoading(false);
      return;
    }
    setLoading(true);

    const unsubBar = onSnapshot(
      doc(db, 'bars', barId),
      (snap) => {
        setBar(snap.exists() ? (snap.data() as BarDocument) : null);
        setLoading(false);
        setSyncConnected(true);
      },
      (err) => {
        setLoading(false);
        setSyncConnected(false);
        handleFirestoreError(err, OperationType.GET, `bars/${barId}`);
      }
    );

    return () => {
      unsubBar();
    };
  }, [barId, ownerUid]);

  const isOwnedBar = Boolean(bar && ownerUid && bar.ownerUid === ownerUid);

  useEffect(() => {
    if (!barId || !ownerUid || !isOwnedBar) {
      setRequests([]);
      setQueue([]);
      setLocalLibrary([]);
      setAmbientTracks([]);
      setHistory([]);
      setStats(null);
      setActivePresenceCount(0);
      return;
    }

    const unsubReqs = onSnapshot(
      query(
        collection(db, 'bars', barId, 'requests'),
        where('barId', '==', barId),
        where('ownerUid', '==', ownerUid)
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({id: d.id, ...d.data()} as TrackRequestDocument));
        list.sort((a, b) => timestampToMs(a.createdAt) - timestampToMs(b.createdAt));
        setRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/requests`)
    );

    const unsubQueue = onSnapshot(
      query(collection(db, 'bars', barId, 'queue'), where('barId', '==', barId)),
      (snap) => {
        const list = snap.docs.map((d) => ({id: d.id, ...d.data()} as QueueItemDocument));
        list.sort((a, b) => a.order - b.order);
        setQueue(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/queue`)
    );

    const unsubLib = onSnapshot(
      query(collection(db, 'bars', barId, 'localLibrary'), where('barId', '==', barId)),
      (snap) => {
        setLocalLibrary(
          snap.docs.map((d) => ({id: d.id, ...d.data()} as LocalTrackMetaDocument))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/localLibrary`)
    );

    const unsubAmbient = onSnapshot(
      query(collection(db, 'bars', barId, 'ambientPlaylist'), where('barId', '==', barId)),
      (snap) => {
        const list = snap.docs.map((d) => ({id: d.id, ...d.data()} as AmbientTrackDocument));
        list.sort((a, b) => a.order - b.order);
        setAmbientTracks(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/ambientPlaylist`)
    );

    const unsubHistory = onSnapshot(
      query(collection(db, 'bars', barId, 'history'), where('barId', '==', barId)),
      (snap) => {
        const list = snap.docs.map((d) => ({id: d.id, ...d.data()} as HistoryEntryDocument));
        list.sort((a, b) => timestampToMs(b.playedAt) - timestampToMs(a.playedAt));
        setHistory(list.slice(0, 30));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/history`)
    );

    const unsubStats = onSnapshot(
      doc(db, 'bars', barId, 'statistics', 'summary'),
      (snap) => {
        setStats(snap.exists() ? (snap.data() as BarStatisticsDocument) : null);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `bars/${barId}/statistics/summary`)
    );

    const unsubPresence = onSnapshot(
      query(
        collection(db, 'bars', barId, 'presence'),
        where('barId', '==', barId),
        where('ownerUid', '==', ownerUid)
      ),
      (snap) => {
        const cutoff = Date.now() - 120_000;
        let count = 0;
        snap.docs.forEach((d) => {
          const ts = d.data()?.lastSeenAt as {toMillis?: () => number} | undefined;
          if (!ts?.toMillis || ts.toMillis() >= cutoff) {
            count += 1;
          }
        });
        setActivePresenceCount(count);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/presence`)
    );

    return () => {
      unsubReqs();
      unsubQueue();
      unsubLib();
      unsubAmbient();
      unsubHistory();
      unsubStats();
      unsubPresence();
    };
  }, [barId, ownerUid, isOwnedBar]);

  return {
    bar,
    loading,
    requests,
    queue,
    localLibrary,
    ambientTracks,
    history,
    stats,
    activePresenceCount,
    syncConnected,
  };
}
