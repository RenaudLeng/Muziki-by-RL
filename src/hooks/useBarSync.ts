import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {useEffect, useState} from 'react';
import {db, handleFirestoreError, OperationType} from '../lib/firebase';
import {
  fetchVenueLiveState,
  getLiveChannelName,
  loadLocalAmbientSchedule,
  loadLocalBarLogo,
  loadLocalSpotlight,
  loadLocalTvTheme,
  sanitizeBarLogoUrl,
} from '../services/venueExtensionsService';
import {
  AmbientTrackDocument,
  BarBrandingExtension,
  BarDocument,
  BarDuelExtension,
  BarPromosExtension,
  BarScheduleExtension,
  BarSpotlightExtension,
  BarStatisticsDocument,
  BarUserDocument,
  DuelVoteDocument,
  HistoryEntryDocument,
  LiveReactionDocument,
  LocalTrackMetaDocument,
  PriorityPassDocument,
  QueueItemDocument,
  QueueVoteDocument,
  TrackRequestDocument,
  TvThemeId,
} from '../types/miziki';

function timestampToMs(ts: unknown): number {
  if (
    ts &&
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as {toMillis: () => number}).toMillis === 'function'
  ) {
    return (ts as {toMillis: () => number}).toMillis();
  }
  return 0;
}

function useVenueLiveOverlay(barId: string, enabled: boolean) {
  const [tvTheme, setTvTheme] = useState<TvThemeId>(() =>
    barId ? loadLocalTvTheme(barId) : 'crimson'
  );
  const [relayBarLogoUrl, setRelayBarLogoUrl] = useState<string>(() =>
    barId ? loadLocalBarLogo(barId) : ''
  );
  const [relaySpotlight, setRelaySpotlight] = useState<BarSpotlightExtension | null>(() =>
    barId ? loadLocalSpotlight(barId) : null
  );

  useEffect(() => {
    if (!barId || !enabled) {
      setRelayBarLogoUrl('');
      return;
    }
    setTvTheme(loadLocalTvTheme(barId));
    setRelayBarLogoUrl(loadLocalBarLogo(barId));
    setRelaySpotlight(loadLocalSpotlight(barId));

    let active = true;
    const syncOnce = async () => {
      if (!active || document.hidden) return;
      const remote = await fetchVenueLiveState(barId);
      if (!active || !remote) return;
      if (remote.tvTheme) {
        const nextTheme = remote.tvTheme;
        setTvTheme((prev) => (prev === nextTheme ? prev : nextTheme));
      }
      if (typeof remote.barLogoUrl === 'string') {
        const cleanLogo = sanitizeBarLogoUrl(remote.barLogoUrl);
        setRelayBarLogoUrl((prev) => (prev === cleanLogo ? prev : cleanLogo));
      }
      if (remote.spotlight && remote.spotlight.active && remote.spotlight.endsAtMs > Date.now()) {
        const nextSpotlight = remote.spotlight;
        setRelaySpotlight((prev) =>
          prev?.spotlightId === nextSpotlight.spotlightId && prev?.endsAtMs === nextSpotlight.endsAtMs
            ? prev
            : nextSpotlight
        );
      } else if (remote.spotlight === null) {
        setRelaySpotlight((prev) => (prev === null ? prev : null));
      }
    };

    void syncOnce();
    const pollId = window.setInterval(() => {
      void syncOnce();
    }, 12000);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(getLiveChannelName(barId));
        channel.onmessage = (event) => {
          const msg = event.data as {
            type?: string;
            tvTheme?: TvThemeId;
            barLogoUrl?: string;
            spotlight?: BarSpotlightExtension | null;
          };
          if (msg?.type === 'tvTheme' && msg.tvTheme) {
            setTvTheme(msg.tvTheme);
          } else if (msg?.type === 'barLogo' && typeof msg.barLogoUrl === 'string') {
            setRelayBarLogoUrl(sanitizeBarLogoUrl(msg.barLogoUrl));
          } else if (msg?.type === 'spotlight') {
            if (msg.spotlight && msg.spotlight.active && msg.spotlight.endsAtMs > Date.now()) {
              setRelaySpotlight(msg.spotlight);
            } else {
              setRelaySpotlight(null);
            }
          }
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      active = false;
      window.clearInterval(pollId);
      channel?.close();
    };
  }, [barId, enabled]);

  return {tvTheme, setTvTheme, relayBarLogoUrl, setRelayBarLogoUrl, relaySpotlight, setRelaySpotlight};
}

export interface UseBarPublicSyncOptions {
  mode?: 'client' | 'tv';
  loadHistory?: boolean;
}

export function useBarPublicSync(
  barId: string,
  uid: string | null,
  authReady = true,
  options: UseBarPublicSyncOptions = {}
) {
  const mode = options.mode || 'client';
  const loadHistory = Boolean(options.loadHistory);
  const [bar, setBar] = useState<BarDocument | null>(null);
  const [barLoading, setBarLoading] = useState(true);
  const [barNotFound, setBarNotFound] = useState(false);
  const [queue, setQueue] = useState<QueueItemDocument[]>([]);
  const [localLibrary, setLocalLibrary] = useState<LocalTrackMetaDocument[]>([]);
  const [barUser, setBarUser] = useState<BarUserDocument | null>(null);
  const [myRequests, setMyRequests] = useState<TrackRequestDocument[]>([]);
  const [myVotedQueueIds, setMyVotedQueueIds] = useState<Set<string>>(new Set());
  const [recentHistory, setRecentHistory] = useState<HistoryEntryDocument[]>([]);
  const [promos, setPromos] = useState<BarPromosExtension | null>(null);
  const [duel, setDuel] = useState<BarDuelExtension | null>(null);
  const [firestoreSpotlight, setFirestoreSpotlight] = useState<BarSpotlightExtension | null>(null);
  const [firestoreBarLogoUrl, setFirestoreBarLogoUrl] = useState<string | undefined>(undefined);
  const [myDuelVote, setMyDuelVote] = useState<'A' | 'B' | null>(null);
  const [reactions, setReactions] = useState<LiveReactionDocument[]>([]);
  const [syncConnected, setSyncConnected] = useState(false);
  const {tvTheme, relayBarLogoUrl, relaySpotlight} = useVenueLiveOverlay(
    barId,
    Boolean(barId && !barLoading && !barNotFound && bar)
  );

  useEffect(() => {
    if (!authReady) {
      setBarLoading(true);
      return;
    }
    if (!barId || (!uid && mode !== 'tv')) {
      setBar(null);
      setBarNotFound(false);
      setSyncConnected(false);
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
  }, [barId, uid, authReady]);

  useEffect(() => {
    if (!barId || !uid || barLoading || barNotFound || !bar) {
      setQueue([]);
      setLocalLibrary([]);
      setBarUser(null);
      setMyRequests([]);
      setMyVotedQueueIds(new Set());
      setRecentHistory([]);
      setPromos(null);
      setDuel(null);
      setFirestoreBarLogoUrl(undefined);
      setReactions([]);
      return;
    }

    const unsubs: Array<() => void> = [];

    const qQueue = query(
      collection(db, 'bars', barId, 'queue'),
      where('barId', '==', barId),
      limit(50)
    );
    unsubs.push(
      onSnapshot(
        qQueue,
        (snap) => {
          const list = snap.docs.map((d) => ({id: d.id, ...d.data()} as QueueItemDocument));
          list.sort((a, b) => a.order - b.order);
          setQueue(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/queue`)
      )
    );

    // Non-blocking live listeners for shared venue modules (promos + duel)
    unsubs.push(
      onSnapshot(
        doc(db, 'bars', barId, 'extensions', 'promos'),
        (snap) => {
          setPromos(snap.exists() ? (snap.data() as BarPromosExtension) : null);
        },
        () => {
          // Non-blocking until extension rules are active
        }
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'bars', barId, 'extensions', 'duel'),
        (snap) => {
          setDuel(snap.exists() ? (snap.data() as BarDuelExtension) : null);
        },
        () => {
          // Non-blocking until extension rules are active
        }
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'bars', barId, 'extensions', 'spotlight'),
        (snap) => {
          setFirestoreSpotlight(snap.exists() ? (snap.data() as BarSpotlightExtension) : null);
        },
        () => {
          // Non-blocking fallback when rules are pending
        }
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'bars', barId, 'extensions', 'branding'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as BarBrandingExtension;
            setFirestoreBarLogoUrl(sanitizeBarLogoUrl(data.logoUrl));
          } else {
            setFirestoreBarLogoUrl(undefined);
          }
        },
        () => {
          // Non-blocking fallback when rules are pending
        }
      )
    );

    if (mode === 'client') {
      const qLib = query(
        collection(db, 'bars', barId, 'localLibrary'),
        where('barId', '==', barId),
        limit(250)
      );
      unsubs.push(
        onSnapshot(
          qLib,
          (snap) => {
            setLocalLibrary(
              snap.docs.map((d) => ({id: d.id, ...d.data()} as LocalTrackMetaDocument))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/localLibrary`)
        )
      );

      const userRef = doc(db, 'bars', barId, 'barUsers', uid);
      unsubs.push(
        onSnapshot(
          userRef,
          (snap) => {
            setBarUser(snap.exists() ? (snap.data() as BarUserDocument) : null);
          },
          (err) => handleFirestoreError(err, OperationType.GET, `bars/${barId}/barUsers/${uid}`)
        )
      );

      const qMyReqs = query(
        collection(db, 'bars', barId, 'requests'),
        where('barId', '==', barId),
        where('uid', '==', uid),
        limit(20)
      );
      unsubs.push(
        onSnapshot(
          qMyReqs,
          (snap) => {
            setMyRequests(
              snap.docs.map((d) => ({id: d.id, ...d.data()} as TrackRequestDocument))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/requests`)
        )
      );

      const qMyVotes = query(
        collection(db, 'bars', barId, 'queueVotes'),
        where('barId', '==', barId),
        where('uid', '==', uid),
        limit(50)
      );
      unsubs.push(
        onSnapshot(
          qMyVotes,
          (snap) => {
            const next = new Set<string>();
            snap.docs.forEach((d) => {
              const data = d.data() as QueueVoteDocument;
              if (data.queueItemId) next.add(data.queueItemId);
            });
            setMyVotedQueueIds(next);
          },
          () => {
            // Non-blocking fallback if vote rules aren't published yet
          }
        )
      );
    } else {
      setLocalLibrary([]);
      setBarUser(null);
      setMyRequests([]);
      setMyVotedQueueIds(new Set());
      setRecentHistory([]);
    }

    if (mode === 'tv') {
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'bars', barId, 'reactions'),
            where('barId', '==', barId),
            limit(20)
          ),
          (snap) => {
            const list = snap.docs.map((d) => ({id: d.id, ...d.data()} as LiveReactionDocument));
            list.sort((a, b) => timestampToMs(b.createdAt) - timestampToMs(a.createdAt));
            setReactions(list.slice(0, 20));
          },
          () => {
            // Non-blocking until reaction rules are active
          }
        )
      );
    } else {
      setReactions([]);
    }

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [barId, uid, barLoading, barNotFound, bar?.slug, mode]);

  // Fetch recent history on demand via bounded one-time read (for client history & TV evening leaderboard)
  useEffect(() => {
    if (!loadHistory || !barId || !uid || barLoading || barNotFound || !bar) {
      return;
    }
    let active = true;
    const qRecentHistory = query(
      collection(db, 'bars', barId, 'history'),
      where('barId', '==', barId),
      limit(20)
    );
    void getDocs(qRecentHistory)
      .then((snap) => {
        if (!active) return;
        const list = snap.docs.map((d) => ({id: d.id, ...d.data()} as HistoryEntryDocument));
        list.sort((a, b) => timestampToMs(b.playedAt) - timestampToMs(a.playedAt));
        setRecentHistory(list.slice(0, 12));
      })
      .catch(() => {
        // Non-blocking fallback for recent history
      });
    return () => {
      active = false;
    };
  }, [loadHistory, barId, uid, barLoading, barNotFound, bar?.slug, bar?.currentTrack?.id]);

  useEffect(() => {
    if (mode !== 'client' || !barId || !uid || !duel?.roundId) {
      setMyDuelVote(null);
      return;
    }
    const voteRef = doc(db, 'bars', barId, 'duelVotes', `${duel.roundId}_${uid}`);
    const unsub = onSnapshot(
      voteRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as DuelVoteDocument;
          setMyDuelVote(data.choice || null);
        } else {
          setMyDuelVote(null);
        }
      },
      () => {
        // Non-blocking fallback
      }
    );
    return () => unsub();
  }, [mode, barId, uid, duel?.roundId]);

  const spotlight =
    relaySpotlight && relaySpotlight.active && relaySpotlight.endsAtMs > Date.now()
      ? relaySpotlight
      : firestoreSpotlight && firestoreSpotlight.active && firestoreSpotlight.endsAtMs > Date.now()
      ? firestoreSpotlight
      : null;

  const barLogoUrl = firestoreBarLogoUrl !== undefined ? firestoreBarLogoUrl : relayBarLogoUrl;

  return {
    bar,
    barLoading,
    barNotFound,
    queue,
    localLibrary,
    barUser,
    myRequests,
    myVotedQueueIds,
    recentHistory,
    promos,
    duel,
    myDuelVote,
    reactions,
    tvTheme,
    barLogoUrl,
    spotlight,
    syncConnected,
  };
}

export function useBarRegieSync(
  barId: string,
  operatorUid: string | null,
  assignedBarSlug?: string | null,
  isSuperAdmin?: boolean
) {
  const [bar, setBar] = useState<BarDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<TrackRequestDocument[]>([]);
  const [queue, setQueue] = useState<QueueItemDocument[]>([]);
  const [localLibrary, setLocalLibrary] = useState<LocalTrackMetaDocument[]>([]);
  const [ambientTracks, setAmbientTracks] = useState<AmbientTrackDocument[]>([]);
  const [history, setHistory] = useState<HistoryEntryDocument[]>([]);
  const [stats, setStats] = useState<BarStatisticsDocument | null>(null);
  const [activePresenceCount, setActivePresenceCount] = useState(0);
  const [promos, setPromos] = useState<BarPromosExtension | null>(null);
  const [duel, setDuel] = useState<BarDuelExtension | null>(null);
  const [schedule, setSchedule] = useState<BarScheduleExtension | null>(() =>
    barId ? loadLocalAmbientSchedule(barId) : null
  );
  const [firestoreSpotlight, setFirestoreSpotlight] = useState<BarSpotlightExtension | null>(null);
  const [firestoreBarLogoUrl, setFirestoreBarLogoUrl] = useState<string | undefined>(undefined);
  const [priorityPasses, setPriorityPasses] = useState<PriorityPassDocument[]>([]);
  const [syncConnected, setSyncConnected] = useState(false);
  const {tvTheme, setTvTheme, relayBarLogoUrl, setRelayBarLogoUrl, relaySpotlight} = useVenueLiveOverlay(
    barId,
    Boolean(barId && operatorUid && bar)
  );

  useEffect(() => {
    if (!barId || !operatorUid) {
      setBar(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setSchedule(loadLocalAmbientSchedule(barId));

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
  }, [barId, operatorUid]);

  const barOwnerUid = bar?.ownerUid || null;
  const isOwnedBar = Boolean(
    bar &&
      operatorUid &&
      (bar.ownerUid === operatorUid ||
        (assignedBarSlug && assignedBarSlug === bar.slug) ||
        Boolean(isSuperAdmin))
  );

  useEffect(() => {
    if (!barId || !operatorUid || !barOwnerUid || !isOwnedBar) {
      setRequests([]);
      setQueue([]);
      setLocalLibrary([]);
      setAmbientTracks([]);
      setHistory([]);
      setStats(null);
      setActivePresenceCount(0);
      setPromos(null);
      setDuel(null);
      setPriorityPasses([]);
      return;
    }

    const unsubReqs = onSnapshot(
      query(
        collection(db, 'bars', barId, 'requests'),
        where('barId', '==', barId),
        where('ownerUid', '==', barOwnerUid),
        limit(100)
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({id: d.id, ...d.data()} as TrackRequestDocument));
        list.sort((a, b) => {
          const priDiff = Number(Boolean(b.isPriority)) - Number(Boolean(a.isPriority));
          if (priDiff !== 0) return priDiff;
          return timestampToMs(a.createdAt) - timestampToMs(b.createdAt);
        });
        setRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/requests`)
    );

    const unsubQueue = onSnapshot(
      query(collection(db, 'bars', barId, 'queue'), where('barId', '==', barId), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({id: d.id, ...d.data()} as QueueItemDocument));
        list.sort((a, b) => a.order - b.order);
        setQueue(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/queue`)
    );

    const unsubLib = onSnapshot(
      query(collection(db, 'bars', barId, 'localLibrary'), where('barId', '==', barId), limit(250)),
      (snap) => {
        setLocalLibrary(
          snap.docs.map((d) => ({id: d.id, ...d.data()} as LocalTrackMetaDocument))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/localLibrary`)
    );

    const unsubAmbient = onSnapshot(
      query(collection(db, 'bars', barId, 'ambientPlaylist'), where('barId', '==', barId), limit(150)),
      (snap) => {
        const list = snap.docs.map((d) => ({id: d.id, ...d.data()} as AmbientTrackDocument));
        list.sort((a, b) => a.order - b.order);
        setAmbientTracks(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `bars/${barId}/ambientPlaylist`)
    );

    const unsubHistory = onSnapshot(
      query(collection(db, 'bars', barId, 'history'), where('barId', '==', barId), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({id: d.id, ...d.data()} as HistoryEntryDocument));
        list.sort((a, b) => timestampToMs(b.playedAt) - timestampToMs(a.playedAt));
        setHistory(list.slice(0, 40));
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
        where('ownerUid', '==', barOwnerUid),
        limit(150)
      ),
      (snap) => {
        const cutoff = Date.now() - 420_000;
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

    // Non-blocking listeners for dynamic extensions & VIP passes
    const unsubPromos = onSnapshot(
      doc(db, 'bars', barId, 'extensions', 'promos'),
      (snap) => {
        setPromos(snap.exists() ? (snap.data() as BarPromosExtension) : null);
      },
      () => {
        // Non-blocking fallback
      }
    );

    const unsubDuel = onSnapshot(
      doc(db, 'bars', barId, 'extensions', 'duel'),
      (snap) => {
        setDuel(snap.exists() ? (snap.data() as BarDuelExtension) : null);
      },
      () => {
        // Non-blocking fallback
      }
    );

    const unsubSchedule = onSnapshot(
      doc(db, 'bars', barId, 'extensions', 'schedule'),
      (snap) => {
        if (snap.exists()) {
          setSchedule(snap.data() as BarScheduleExtension);
        }
      },
      () => {
        // Non-blocking fallback (localStorage already loaded)
      }
    );

    const unsubPasses = onSnapshot(
      query(
        collection(db, 'bars', barId, 'priorityPasses'),
        where('barId', '==', barId),
        limit(100)
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({id: d.id, ...d.data()} as PriorityPassDocument));
        list.sort((a, b) => {
          if (a.used !== b.used) return Number(a.used) - Number(b.used);
          return timestampToMs(b.createdAt) - timestampToMs(a.createdAt);
        });
        setPriorityPasses(list);
      },
      () => {
        // Non-blocking fallback
      }
    );

    const unsubSpotlight = onSnapshot(
      doc(db, 'bars', barId, 'extensions', 'spotlight'),
      (snap) => {
        setFirestoreSpotlight(snap.exists() ? (snap.data() as BarSpotlightExtension) : null);
      },
      () => {
        // Non-blocking fallback
      }
    );

    const unsubBranding = onSnapshot(
      doc(db, 'bars', barId, 'extensions', 'branding'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as BarBrandingExtension;
          setFirestoreBarLogoUrl(sanitizeBarLogoUrl(data.logoUrl));
        } else {
          setFirestoreBarLogoUrl(undefined);
        }
      },
      () => {
        // Non-blocking fallback
      }
    );

    return () => {
      unsubReqs();
      unsubQueue();
      unsubLib();
      unsubAmbient();
      unsubHistory();
      unsubStats();
      unsubPresence();
      unsubPromos();
      unsubDuel();
      unsubSchedule();
      unsubPasses();
      unsubSpotlight();
      unsubBranding();
    };
  }, [barId, operatorUid, barOwnerUid, isOwnedBar]);

  const spotlight =
    relaySpotlight && relaySpotlight.active && relaySpotlight.endsAtMs > Date.now()
      ? relaySpotlight
      : firestoreSpotlight && firestoreSpotlight.active && firestoreSpotlight.endsAtMs > Date.now()
      ? firestoreSpotlight
      : null;

  const barLogoUrl = firestoreBarLogoUrl !== undefined ? firestoreBarLogoUrl : relayBarLogoUrl;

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
    promos,
    duel,
    schedule,
    priorityPasses,
    tvTheme,
    setTvTheme,
    barLogoUrl,
    setBarLogoUrl: setRelayBarLogoUrl,
    spotlight,
    syncConnected,
  };
}
