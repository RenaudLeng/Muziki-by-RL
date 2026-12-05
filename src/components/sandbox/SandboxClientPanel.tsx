import {Search, Send} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {formatDuration} from '../../services/mizikiEngine';
import {
  applyCancelRequest,
  applySubmitRequest,
  SANDBOX_TEST_CLIENTS,
  SandboxState,
} from '../../services/sandboxStore';
import {searchYouTubeTracks, YouTubeSearchError} from '../../services/youtubeSearch';
import {LocalTrackMetaDocument, YouTubeSearchResult} from '../../types/miziki';

interface SandboxClientPanelProps {
  state: SandboxState;
  nowMs: number;
  onCommit: (updater: (prev: SandboxState) => SandboxState) => void;
}

export const SandboxClientPanel: React.FC<SandboxClientPanelProps> = ({
  state,
  nowMs,
  onCommit,
}) => {
  const [activeClientUid, setActiveClientUid] = useState(SANDBOX_TEST_CLIENTS[0].uid);
  const [customNick, setCustomNick] = useState(SANDBOX_TEST_CLIENTS[0].nickname);
  const [clientTab, setClientTab] = useState<'local' | 'youtube' | 'queue'>('local');
  const [clientSearch, setClientSearch] = useState('');
  const [dedication, setDedication] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const [ytQuery, setYtQuery] = useState('');
  const [ytResults, setYtResults] = useState<YouTubeSearchResult[]>([]);
  const [ytLoading, setYtLoading] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);

  const activeClientUser = state.barUsers[activeClientUid] || null;
  const activeClientRequest = useMemo(
    () =>
      state.requests.find(
        (r) =>
          r.uid === activeClientUid &&
          (r.status === 'pending' || r.status === 'queued' || r.status === 'playing')
      ) || null,
    [state.requests, activeClientUid]
  );

  const activeClientQueuePos = useMemo(() => {
    if (!activeClientRequest) return -1;
    return state.queue.findIndex((q) => q.requestId === activeClientRequest.id);
  }, [state.queue, activeClientRequest]);

  const cooldownSec = useMemo(() => {
    if (!activeClientUser?.cooldownUntilMs) return 0;
    return Math.max(0, Math.ceil((activeClientUser.cooldownUntilMs - nowMs) / 1000));
  }, [activeClientUser?.cooldownUntilMs, nowMs]);

  const filteredLocalLibrary = useMemo(() => {
    const term = clientSearch.trim().toLowerCase();
    return state.localLibrary.filter((t) => {
      if (!t.available) return false;
      if (!term) return true;
      return (
        t.title.toLowerCase().includes(term) ||
        t.artist.toLowerCase().includes(term) ||
        t.genre.toLowerCase().includes(term)
      );
    });
  }, [state.localLibrary, clientSearch]);

  const handleRequestLocal = (track: LocalTrackMetaDocument) => {
    setFeedback(null);
    try {
      onCommit((prev) =>
        applySubmitRequest(prev, {
          uid: activeClientUid,
          nickname: customNick || 'Invité',
          title: track.title,
          artist: track.artist,
          source: 'local',
          localTrackId: track.id,
          dedication,
          durationSec: track.durationSec,
        })
      );
      setDedication('');
      setFeedback(`Demande envoyée : ${track.title}`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur lors de la demande.');
    }
  };

  const handleRequestYouTube = (item: YouTubeSearchResult) => {
    setFeedback(null);
    if (!item.embeddable) {
      setFeedback('Vidéo non intégrable.');
      return;
    }
    try {
      onCommit((prev) =>
        applySubmitRequest(prev, {
          uid: activeClientUid,
          nickname: customNick || 'Invité',
          title: item.title,
          artist: item.channelTitle,
          source: 'youtube',
          youtubeVideoId: item.videoId,
          thumbnailUrl: item.thumbnailUrl,
          dedication,
          durationSec: item.durationSec || state.bar.configuration.maxTrackDurationSec,
        })
      );
      setDedication('');
      setFeedback(`Demande envoyée : ${item.title}`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur lors de la demande.');
    }
  };

  const handleSearchYouTube = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ytQuery.trim().length < 2) return;
    setYtLoading(true);
    setYtError(null);
    try {
      const res = await searchYouTubeTracks(ytQuery);
      setYtResults(res.items);
    } catch (err) {
      setYtError(
        err instanceof YouTubeSearchError ? err.message : 'Recherche YouTube indisponible.'
      );
    } finally {
      setYtLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0A0A0C] p-3">
        <div className="flex flex-wrap gap-1.5">
          {SANDBOX_TEST_CLIENTS.map((c) => (
            <button
              key={c.uid}
              type="button"
              onClick={() => {
                setActiveClientUid(c.uid);
                setCustomNick(state.barUsers[c.uid]?.nickname || c.nickname);
                setFeedback(null);
              }}
              className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                activeClientUid === c.uid
                  ? 'bg-red-600 text-white'
                  : 'bg-black text-zinc-400 hover:text-white'
              }`}
            >
              {c.nickname}
            </button>
          ))}
        </div>
        {cooldownSec > 0 && (
          <span className="font-mono text-xs text-amber-400">Attente : {cooldownSec}s</span>
        )}
      </div>

      {activeClientRequest && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-3.5 text-xs">
          <div>
            <p className="font-semibold text-emerald-400">
              {activeClientRequest.status === 'playing'
                ? 'En lecture'
                : activeClientRequest.status === 'queued'
                ? `En file (#${activeClientQueuePos + 1})`
                : 'En attente de validation'}
            </p>
            <p className="mt-0.5 text-white">{activeClientRequest.title}</p>
          </div>
          {activeClientRequest.status === 'pending' && (
            <button
              type="button"
              onClick={() =>
                onCommit((prev) =>
                  applyCancelRequest(prev, activeClientUid, activeClientRequest.id)
                )
              }
              className="rounded-md border border-white/15 px-2.5 py-1 text-zinc-300 hover:text-white cursor-pointer"
            >
              Annuler
            </button>
          )}
        </div>
      )}

      <input
        type="text"
        maxLength={140}
        value={dedication}
        onChange={(e) => setDedication(e.target.value)}
        placeholder="Dédicace optionnelle..."
        className="w-full rounded-xl border border-white/10 bg-[#0A0A0C] px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
      />

      {feedback && <p className="text-xs text-zinc-200">{feedback}</p>}

      <div className="flex gap-2 border-b border-white/10 pb-2 text-xs">
        {(
          [
            {id: 'local', label: 'Catalogue'},
            {id: 'youtube', label: 'YouTube'},
            {id: 'queue', label: `File (${state.queue.length})`},
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setClientTab(t.id)}
            className={`rounded-md px-3 py-1.5 font-medium cursor-pointer ${
              clientTab === t.id ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {clientTab === 'local' && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
              placeholder="Rechercher..."
              className="w-full rounded-xl border border-white/10 bg-[#0A0A0C] py-2 pl-8 pr-3 text-xs text-white focus:border-red-500 focus:outline-none"
            />
          </div>
          {filteredLocalLibrary.map((track) => (
            <div
              key={track.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0A0A0C] p-3"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{track.title}</p>
                <p className="truncate text-[11px] text-zinc-400">
                  {track.artist} · {formatDuration(track.durationSec)}
                </p>
              </div>
              <button
                type="button"
                disabled={
                  Boolean(activeClientRequest) ||
                  cooldownSec > 0 ||
                  !state.bar.configuration.queueOpen
                }
                onClick={() => handleRequestLocal(track)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-3 w-3" />
                <span>Choisir</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {clientTab === 'youtube' && (
        <div className="space-y-3">
          <form onSubmit={(e) => void handleSearchYouTube(e)} className="flex gap-2">
            <input
              type="text"
              value={ytQuery}
              onChange={(e) => setYtQuery(e.target.value)}
              placeholder="Recherche YouTube..."
              className="w-full rounded-xl border border-white/10 bg-[#0A0A0C] px-3 py-2 text-xs text-white focus:border-red-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={ytLoading}
              className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-40 cursor-pointer"
            >
              {ytLoading ? '...' : 'Chercher'}
            </button>
          </form>
          {ytError && <p className="text-xs text-red-400">{ytError}</p>}
          {ytResults.map((item) => (
            <div
              key={item.videoId}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0A0A0C] p-3"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{item.title}</p>
                <p className="truncate text-[11px] text-zinc-400">{item.channelTitle}</p>
              </div>
              <button
                type="button"
                disabled={Boolean(activeClientRequest) || cooldownSec > 0}
                onClick={() => handleRequestYouTube(item)}
                className="shrink-0 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                Envoyer
              </button>
            </div>
          ))}
        </div>
      )}

      {clientTab === 'queue' && (
        <div className="space-y-2">
          {state.queue.length === 0 ? (
            <p className="py-4 text-xs text-zinc-500">File vide.</p>
          ) : (
            state.queue.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0A0A0C] p-3 text-xs"
              >
                <span className="truncate text-white">
                  <span className="mr-2 font-mono text-red-400">#{idx + 1}</span>
                  {item.title} · <span className="text-zinc-400">{item.clientName}</span>
                </span>
                <span className="font-mono text-zinc-400">
                  {formatDuration(item.durationSec)}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
