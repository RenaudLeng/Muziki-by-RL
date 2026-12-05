import {Disc3, MessageSquareQuote, Timer, User, Users} from 'lucide-react';
import React from 'react';
import {formatDuration} from '../../services/mizikiEngine';
import {BarDocument, TrackRequestDocument} from '../../types/miziki';

interface ClientStatusSidebarProps {
  bar: BarDocument;
  nickname: string;
  dedication: string;
  nickSavedToast: boolean;
  activeRequest: TrackRequestDocument | null;
  queueLength: number;
  queueIndex: number;
  estimatedWaitMin: number;
  cooldownRemainingSec: number;
  elapsedSec: number;
  maxDur: number;
  progressPct: number;
  onNicknameChange: (val: string) => void;
  onDedicationChange: (val: string) => void;
  onSaveNickname: (e: React.FormEvent) => Promise<void>;
  onCancelPending: () => Promise<void>;
}

export const ClientStatusSidebar: React.FC<ClientStatusSidebarProps> = ({
  bar,
  nickname,
  dedication,
  nickSavedToast,
  activeRequest,
  queueLength,
  queueIndex,
  estimatedWaitMin,
  cooldownRemainingSec,
  elapsedSec,
  maxDur,
  progressPct,
  onNicknameChange,
  onDedicationChange,
  onSaveNickname,
  onCancelPending,
}) => {
  const currentTrack = bar.currentTrack || null;

  return (
    <div className="space-y-5 lg:col-span-5">
      {/* Now Playing */}
      <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span className="font-semibold text-red-400">
            {currentTrack?.status === 'paused' ? 'En pause' : 'À l’antenne'}
          </span>
          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
            <Users className="h-3.5 w-3.5 text-red-400" />
            {bar.publicState.connectedClientsCount}
          </span>
        </div>

        {currentTrack ? (
          <div className="mt-4">
            <div className="flex items-center gap-4">
              <img
                src={
                  currentTrack.thumbnailUrl ||
                  '/src/assets/images/vinyl_lounge_cover_1796374918858.jpg'
                }
                alt={currentTrack.title}
                referrerPolicy="no-referrer"
                className="h-16 w-16 shrink-0 rounded-xl border border-white/10 object-cover"
              />
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-lg font-bold text-white">
                  {currentTrack.title}
                </h2>
                <p className="truncate text-sm text-zinc-300">{currentTrack.artist}</p>
                <p className="mt-1 truncate text-xs text-zinc-400">
                  Main actuelle : <span className="text-red-300">{currentTrack.clientName}</span>
                  <span aria-hidden="true"> · </span>
                  {currentTrack.source === 'youtube'
                    ? 'YouTube'
                    : currentTrack.source === 'ambient'
                    ? 'Ambiance'
                    : 'Bibliothèque DJ'}
                </p>
              </div>
            </div>
            {currentTrack.dedication && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-500/25 bg-black px-3 py-2.5 text-xs text-zinc-200">
                <MessageSquareQuote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                <p className="leading-snug">« {currentTrack.dedication} »</p>
              </div>
            )}
            <div className="mt-4">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-red-600 transition-all duration-500"
                  style={{width: `${progressPct}%`}}
                />
              </div>
              <div className="mt-1.5 flex justify-between font-mono text-[11px] text-zinc-400 tabular-nums">
                <span>{formatDuration(elapsedSec)}</span>
                <span>{formatDuration(maxDur)}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex items-center gap-3 py-2 text-sm text-zinc-400">
            <Disc3 className="h-8 w-8 shrink-0 text-red-500/60" />
            <span>Aucun morceau en cours. Proposez le prochain titre.</span>
          </div>
        )}
      </section>

      {/* Nickname & Dedication Form */}
      <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
        <form onSubmit={(e) => void onSaveNickname(e)}>
          <label
            htmlFor="client-nickname"
            className="flex items-center gap-2 text-xs font-medium text-zinc-300"
          >
            <User className="h-3.5 w-3.5 text-red-400" />
            <span>Votre prénom ou pseudonyme (affiché à l’écran)</span>
          </label>
          <div className="mt-2.5 flex gap-2">
            <input
              id="client-nickname"
              type="text"
              maxLength={40}
              value={nickname}
              onChange={(e) => onNicknameChange(e.target.value)}
              placeholder="Ex : Marc, Nadia, Table 4..."
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
            >
              {nickSavedToast ? 'Enregistré' : 'Valider'}
            </button>
          </div>
        </form>

        <div className="mt-4 border-t border-white/10 pt-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-300">
            <label htmlFor="client-dedication" className="flex items-center gap-2">
              <MessageSquareQuote className="h-3.5 w-3.5 text-red-400" />
              <span>Message dédicace à l’écran (optionnel)</span>
            </label>
            <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
              {dedication.length}/140
            </span>
          </div>
          <input
            id="client-dedication"
            type="text"
            maxLength={140}
            value={dedication}
            onChange={(e) => onDedicationChange(e.target.value)}
            placeholder="Ex : Joyeux anniversaire Nadia ! Table 4..."
            className="mt-2 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
          />
        </div>
      </section>

      {/* Client Request Tracking & Fairness Rules */}
      <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-white">Mon suivi</h2>
          <span className="font-mono text-xs text-zinc-400 tabular-nums">
            {queueLength} / {bar.configuration.maxQueueLength} en file
          </span>
        </div>

        {activeRequest ? (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-[#000000] p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-red-400">
                  {activeRequest.status === 'pending' && 'En attente d’acceptation par le DJ'}
                  {activeRequest.status === 'queued' && 'Accepté · Dans la file officielle'}
                  {activeRequest.status === 'playing' && 'Votre morceau passe en ce moment'}
                </p>
                <p className="mt-1 truncate font-display text-base font-bold text-white">
                  {activeRequest.title}
                </p>
                <p className="truncate text-xs text-zinc-400">{activeRequest.artist}</p>
                {activeRequest.dedication && (
                  <p className="mt-1.5 text-xs italic text-red-200/90">
                    Dédicace : « {activeRequest.dedication} »
                  </p>
                )}
              </div>
              {activeRequest.status === 'pending' && (
                <button
                  type="button"
                  onClick={() => void onCancelPending()}
                  className="min-h-[40px] rounded-lg border border-white/15 px-3 text-xs text-zinc-300 hover:bg-white/10 cursor-pointer"
                >
                  Annuler
                </button>
              )}
            </div>

            {activeRequest.status === 'queued' && (
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center font-mono tabular-nums">
                <div>
                  <p className="text-lg font-bold text-red-400">
                    #{queueIndex >= 0 ? queueIndex + 1 : '-'}
                  </p>
                  <p className="text-[11px] text-zinc-400">Position</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-white">
                    {queueIndex >= 0 ? queueIndex : '-'}
                  </p>
                  <p className="text-[11px] text-zinc-400">Devant vous</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-white">~{estimatedWaitMin}m</p>
                  <p className="text-[11px] text-zinc-400">Attente</p>
                </div>
              </div>
            )}
          </div>
        ) : cooldownRemainingSec > 0 ? (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-red-500/25 bg-[#000000] p-4">
            <Timer className="h-5 w-5 shrink-0 text-red-400" />
            <div>
              <p className="text-sm font-medium text-white">
                Temps de récupération :{' '}
                <span className="font-mono text-red-400 tabular-nums">
                  {formatDuration(cooldownRemainingSec)}
                </span>
              </p>
              <p className="text-xs text-zinc-400">
                Laissez passer d’autres clients avant votre prochaine demande.
              </p>
            </div>
          </div>
        ) : !bar.configuration.queueOpen ? (
          <div className="mt-4 rounded-xl border border-white/10 bg-[#000000] p-4 text-sm text-red-300">
            La file d’attente est temporairement fermée par le DJ.
          </div>
        ) : queueLength >= bar.configuration.maxQueueLength ? (
          <div className="mt-4 rounded-xl border border-white/10 bg-[#000000] p-4 text-sm text-red-300">
            La file est actuellement complète ({bar.configuration.maxQueueLength} morceaux). Patientez quelques minutes.
          </div>
        ) : (
          <p className="mt-3 text-sm text-zinc-300">
            Vous pouvez proposer 1 morceau depuis le catalogue DJ ou YouTube.
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/10 pt-3 text-xs text-zinc-400">
          <span>1 passage actif max</span>
          <span aria-hidden="true">·</span>
          <span>Durée max {Math.round(bar.configuration.maxTrackDurationSec / 60)} min</span>
          <span aria-hidden="true">·</span>
          <span>Récupération {Math.round(bar.configuration.cooldownSec / 60)} min</span>
        </div>
      </section>
    </div>
  );
};
