import {ArrowLeft, RotateCcw} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {SandboxClientPanel} from '../components/sandbox/SandboxClientPanel';
import {SandboxRegiePanel} from '../components/sandbox/SandboxRegiePanel';
import {SandboxTvPanel} from '../components/sandbox/SandboxTvPanel';
import {
  extractAudioDuration,
  getLocalAudioRecord,
  parseTrackFilename,
  saveLocalAudioRecord,
} from '../services/localAudioStore';
import {computeElapsedSec} from '../services/mizikiEngine';
import {
  applyAdvancePlayback,
  applyInjectBurstRequests,
  createInitialSandboxState,
  getDemoAudioObjectUrl,
  loadSandboxState,
  persistAndBroadcastSandboxState,
  SANDBOX_BAR_ID,
  SandboxState,
  subscribeSandboxSync,
} from '../services/sandboxStore';
import {AppMode, LocalTrackMetaDocument} from '../types/miziki';

export type SandboxPanelMode = 'regie' | 'client' | 'tv';

interface SandboxViewProps {
  initialPanel?: SandboxPanelMode;
  onNavigate: (mode: AppMode, barId: string) => void;
  onExit: () => void;
}

export const SandboxView: React.FC<SandboxViewProps> = ({
  initialPanel = 'regie',
  onNavigate,
  onExit,
}) => {
  const [panelMode, setPanelMode] = useState<SandboxPanelMode>(initialPanel);
  const [state, setState] = useState<SandboxState>(() => loadSandboxState());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [importingFiles, setImportingFiles] = useState(false);
  const [sandboxTvMuted, setSandboxTvMuted] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedTrackKeyRef = useRef<string | null>(null);
  const loadedObjectUrlRef = useRef<string | null>(null);
  const advancingRef = useRef(false);
  const elapsedSecRef = useRef(0);

  useEffect(() => {
    setPanelMode(initialPanel);
  }, [initialPanel]);

  useEffect(() => {
    return subscribeSandboxSync(setState);
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const commitState = useCallback((updater: (prev: SandboxState) => SandboxState) => {
    setState((prev) => persistAndBroadcastSandboxState(updater(prev)));
  }, []);

  const currentTrack = state.bar.currentTrack || null;
  const elapsedSec = computeElapsedSec(currentTrack, nowMs);
  elapsedSecRef.current = elapsedSec;
  const maxDurationSec =
    currentTrack?.maxDurationSec || state.bar.configuration.maxTrackDurationSec;
  const remainingSec = Math.max(0, maxDurationSec - elapsedSec);
  const progressPct =
    maxDurationSec > 0 ? Math.min(100, (elapsedSec / maxDurationSec) * 100) : 0;

  const handleAdvance = useCallback(
    (stopOnly = false) => {
      if (advancingRef.current) return;
      advancingRef.current = true;
      commitState((prev) => applyAdvancePlayback(prev, stopOnly));
      setTimeout(() => {
        advancingRef.current = false;
      }, 450);
    },
    [commitState]
  );

  useEffect(() => {
    if ((panelMode !== 'regie' && panelMode !== 'tv') || !currentTrack) return;
    if (currentTrack.status !== 'playing' || state.bar.configuration.globalPaused) return;
    if (elapsedSec >= maxDurationSec && !advancingRef.current) {
      handleAdvance(false);
    }
  }, [
    panelMode,
    currentTrack,
    state.bar.configuration.globalPaused,
    elapsedSec,
    maxDurationSec,
    handleAdvance,
  ]);

  useEffect(() => {
    if (panelMode !== 'regie' && panelMode !== 'tv') return;
    const audio = audioRef.current;
    if (!audio) return;

    const cleanup = () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      if (loadedObjectUrlRef.current) {
        URL.revokeObjectURL(loadedObjectUrlRef.current);
        loadedObjectUrlRef.current = null;
      }
      loadedTrackKeyRef.current = null;
    };

    if (!currentTrack || currentTrack.source === 'youtube') {
      cleanup();
      return;
    }

    const trackKey = `${currentTrack.id}:${currentTrack.localTrackId || ''}`;
    const isMutedInTv = panelMode === 'tv' && sandboxTvMuted;
    const shouldPlay =
      currentTrack.status === 'playing' && !state.bar.configuration.globalPaused && !isMutedInTv;

    audio.volume = Math.max(0, Math.min(1, state.bar.configuration.volume / 100));
    audio.muted = isMutedInTv;
    audio.loop = true;

    if (loadedTrackKeyRef.current !== trackKey && currentTrack.localTrackId) {
      loadedTrackKeyRef.current = trackKey;
      setAudioNotice(null);

      const demoUrl = getDemoAudioObjectUrl(currentTrack.localTrackId);
      if (demoUrl) {
        if (loadedObjectUrlRef.current) {
          URL.revokeObjectURL(loadedObjectUrlRef.current);
          loadedObjectUrlRef.current = null;
        }
        audio.src = demoUrl;
        audio.currentTime = 0;
        if (shouldPlay) {
          void audio.play().then(
            () => setNeedsAudioUnlock(false),
            () => setNeedsAudioUnlock(true)
          );
        }
      } else {
        void getLocalAudioRecord(currentTrack.localTrackId).then((rec) => {
          if (!rec) {
            setAudioNotice(`Fichier introuvable : ${currentTrack.title}`);
            return;
          }
          if (loadedObjectUrlRef.current) {
            URL.revokeObjectURL(loadedObjectUrlRef.current);
          }
          const url = URL.createObjectURL(rec.blob);
          loadedObjectUrlRef.current = url;
          audio.loop = false;
          audio.src = url;
          audio.currentTime = Math.max(0, elapsedSecRef.current);
          if (shouldPlay) {
            void audio.play().then(
              () => setNeedsAudioUnlock(false),
              () => setNeedsAudioUnlock(true)
            );
          }
        });
      }
    } else if (audio.src) {
      if (shouldPlay && audio.paused) {
        void audio.play().then(
          () => setNeedsAudioUnlock(false),
          () => setNeedsAudioUnlock(true)
        );
      } else if (!shouldPlay && !audio.paused) {
        audio.pause();
      }
    }
  }, [
    panelMode,
    sandboxTvMuted,
    currentTrack,
    state.bar.configuration.globalPaused,
    state.bar.configuration.volume,
  ]);

  useEffect(() => {
    return () => {
      if (loadedObjectUrlRef.current) {
        URL.revokeObjectURL(loadedObjectUrlRef.current);
      }
    };
  }, []);

  const handleImportAudioFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setImportingFiles(true);
    try {
      const added: LocalTrackMetaDocument[] = [];
      for (const file of files) {
        const parsed = parseTrackFilename(file.name);
        const durationSec = await extractAudioDuration(file);
        const id = `sb_local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        await saveLocalAudioRecord({
          id,
          barId: SANDBOX_BAR_ID,
          blob: file,
          mimeType: file.type || 'audio/mpeg',
          fileName: file.name,
          createdAtMs: Date.now(),
        });
        added.push({
          id,
          barId: SANDBOX_BAR_ID,
          ownerUid: state.bar.ownerUid,
          title: parsed.title,
          artist: parsed.artist,
          genre: 'Local',
          durationSec,
          available: true,
          inAmbient: false,
        });
      }
      commitState((prev) => ({
        ...prev,
        localLibrary: [...added, ...prev.localLibrary],
      }));
    } finally {
      setImportingFiles(false);
      e.target.value = '';
    }
  };

  const switchPanel = (next: SandboxPanelMode) => {
    setPanelMode(next);
    window.history.replaceState({}, '', `/?mode=sandbox&panel=${encodeURIComponent(next)}`);
  };

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      <audio
        ref={audioRef}
        onEnded={() => {
          if (currentTrack && !currentTrack.localTrackId?.startsWith('demo-')) {
            handleAdvance(false);
          }
        }}
      />

      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Accueil</span>
            </button>
            <span className="text-white/15">|</span>
            <span className="font-display text-sm font-bold text-white">Pré-production</span>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0A0A0C] p-1">
            {(
              [
                {id: 'regie', label: 'Régie DJ'},
                {id: 'client', label: 'Client'},
                {id: 'tv', label: 'Écran TV'},
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchPanel(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  panelMode === tab.id ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => commitState(applyInjectBurstRequests)}
              className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-zinc-200 hover:border-red-500/50 cursor-pointer"
            >
              +3 demandes
            </button>
            <button
              type="button"
              onClick={() => setState(persistAndBroadcastSandboxState(createInitialSandboxState()))}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-white/30 cursor-pointer"
              title="Réinitialiser les données de test"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workspace', '')}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15 cursor-pointer"
            >
              Production
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {panelMode === 'regie' && (
          <SandboxRegiePanel
            state={state}
            elapsedSec={elapsedSec}
            remainingSec={remainingSec}
            maxDurationSec={maxDurationSec}
            progressPct={progressPct}
            needsAudioUnlock={needsAudioUnlock}
            audioNotice={audioNotice}
            importingFiles={importingFiles}
            onUnlockAudio={() => {
              void audioRef.current?.play().then(() => setNeedsAudioUnlock(false));
            }}
            onAdvance={handleAdvance}
            onImportAudioFiles={(e) => void handleImportAudioFiles(e)}
            onCommit={commitState}
          />
        )}

        {panelMode === 'client' && (
          <SandboxClientPanel state={state} nowMs={nowMs} onCommit={commitState} />
        )}

        {panelMode === 'tv' && (
          <SandboxTvPanel
            state={state}
            elapsedSec={elapsedSec}
            remainingSec={remainingSec}
            maxDurationSec={maxDurationSec}
            progressPct={progressPct}
            tvMuted={sandboxTvMuted}
            onToggleTvMute={() => setSandboxTvMuted((m) => !m)}
          />
        )}
      </main>
    </div>
  );
};
