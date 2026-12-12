import {Award, CheckCircle2, Disc3, MapPin, MessageSquareQuote, QrCode, ShieldCheck, Ticket, Timer, User, Users} from 'lucide-react';
import React from 'react';
import {LinkGoogleResult} from '../../hooks/useAuthSession';
import {ClientLoyaltySummary} from '../../services/clientRequestService';
import {formatDuration} from '../../services/mizikiEngine';
import {REACTION_META} from '../../services/venueExtensionsService';
import {
  BarDocument,
  LiveReactionKind,
  TrackRequestDocument,
} from '../../types/miziki';
import {PWAInstallButton} from '../PWAInstallButton';
import {TrackArtwork} from '../TrackArtwork';

interface ClientStatusSidebarProps {
  bar: BarDocument;
  nickname: string;
  tableLabel?: string;
  dedication: string;
  priorityCode?: string;
  nickSavedToast: boolean;
  activeRequest: TrackRequestDocument | null;
  queueLength: number;
  queueIndex: number;
  estimatedWaitMin: number;
  cooldownRemainingSec: number;
  elapsedSec: number;
  maxDur: number;
  progressPct: number;
  hideNowPlayingOnMobile?: boolean;
  reactionCooldown?: boolean;
  loyalty?: ClientLoyaltySummary;
  useLoyaltyPriority?: boolean;
  isGoogleLinked?: boolean;
  linkedEmail?: string | null;
  googleBusy?: boolean;
  onLinkGoogle?: () => Promise<LinkGoogleResult>;
  onNicknameChange: (val: string) => void;
  onTableLabelChange?: (val: string) => void;
  onDedicationChange: (val: string) => void;
  onPriorityCodeChange?: (val: string) => void;
  onToggleUseLoyaltyPriority?: (next: boolean) => void;
  onOpenLoyaltyModal?: () => void;
  onSendReaction?: (kind: LiveReactionKind) => Promise<void>;
  onSaveNickname: (e: React.FormEvent) => Promise<void>;
  onCancelPending: () => Promise<void>;
  onOpenInviteQr?: () => void;
}

export const ClientStatusSidebar: React.FC<ClientStatusSidebarProps> = ({
  bar,
  nickname,
  tableLabel = '',
  dedication,
  priorityCode = '',
  nickSavedToast,
  activeRequest,
  queueLength,
  queueIndex,
  estimatedWaitMin,
  cooldownRemainingSec,
  elapsedSec,
  maxDur,
  progressPct,
  hideNowPlayingOnMobile = false,
  reactionCooldown = false,
  loyalty,
  useLoyaltyPriority = true,
  isGoogleLinked = false,
  linkedEmail = null,
  googleBusy = false,
  onLinkGoogle,
  onNicknameChange,
  onTableLabelChange,
  onDedicationChange,
  onPriorityCodeChange,
  onToggleUseLoyaltyPriority,
  onOpenLoyaltyModal,
  onSendReaction,
  onSaveNickname,
  onCancelPending,
  onOpenInviteQr,
}) => {
  const currentTrack = bar.currentTrack || null;

  return (
    <div className="flex flex-col gap-4 lg:col-span-5">
      {/* Now Playing (desktop sidebar; mobile already shows compact strip at top) */}
      <section
        className={`order-2 rounded-2xl border border-white/10 bg-[#0A0A0C] p-4 sm:p-5 lg:order-1 ${
          hideNowPlayingOnMobile ? 'hidden lg:block' : ''
        }`}
      >
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span className="font-semibold text-red-400">
            {currentTrack?.status === 'paused' ? 'En pause' : 'En ce moment'}
          </span>
          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
            <Users className="h-3.5 w-3.5 text-red-400" />
            {bar.publicState.connectedClientsCount}
          </span>
        </div>

        {currentTrack ? (
          <div className="mt-4">
            <div className="flex items-center gap-4">
              <TrackArtwork
                title={currentTrack.title}
                artist={currentTrack.artist}
                thumbnailUrl={currentTrack.thumbnailUrl}
                size="md"
                isPlaying={currentTrack.status === 'playing'}
              />
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-lg font-bold text-white">
                  {currentTrack.title}
                </h2>
                <p className="truncate text-sm text-zinc-300">{currentTrack.artist}</p>
                <p className="mt-1 truncate text-xs text-zinc-400">
                  Choisi par <span className="text-red-300">{currentTrack.clientName}</span>
                  {currentTrack.tableLabel ? ` · ${currentTrack.tableLabel}` : ''}
                  <span aria-hidden="true"> · </span>
                  {currentTrack.source === 'youtube'
                    ? 'YouTube'
                    : currentTrack.source === 'ambient'
                    ? 'Ambiance'
                    : 'DJ'}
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

            {onSendReaction && (
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                <span className="text-[11px] text-zinc-400">Réagir sur la TV :</span>
                <div className="flex items-center gap-1.5">
                  {(Object.keys(REACTION_META) as LiveReactionKind[]).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      disabled={reactionCooldown}
                      onClick={() => void onSendReaction(kind)}
                      title={REACTION_META[kind].label}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-black text-base hover:border-red-500/40 hover:bg-white/5 disabled:opacity-50 cursor-pointer"
                    >
                      {REACTION_META[kind].emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 flex items-center gap-3 py-2 text-sm text-zinc-400">
            <Disc3 className="h-8 w-8 shrink-0 text-red-500/60" />
            <span>Rien ne joue pour l’instant. Choisissez le premier titre.</span>
          </div>
        )}
      </section>

      {/* Nickname, Dedication & VIP Code Form */}
      <section className="order-2 rounded-2xl border border-white/10 bg-[#0A0A0C] p-4 sm:p-5 lg:order-2">
        <form onSubmit={(e) => void onSaveNickname(e)}>
          <label
            htmlFor="client-nickname"
            className="flex items-center gap-2 text-xs font-medium text-zinc-300"
          >
            <User className="h-3.5 w-3.5 text-red-400" />
            <span>Votre prénom (affiché sur l’écran TV)</span>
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
              className="min-h-[44px] min-w-[92px] shrink-0 whitespace-nowrap rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white transition-all hover:bg-white/10 active:scale-[0.98] cursor-pointer"
            >
              {nickSavedToast ? 'Enregistré' : 'Valider'}
            </button>
          </div>
          {onTableLabelChange && (
            <div className="mt-3">
              <label
                htmlFor="client-table-label"
                className="flex items-center gap-2 text-xs font-medium text-zinc-400"
              >
                <MapPin className="h-3.5 w-3.5 text-red-400" />
                <span>Table ou zone (facultatif)</span>
              </label>
              <input
                id="client-table-label"
                type="text"
                maxLength={24}
                value={tableLabel}
                onChange={(e) => onTableLabelChange(e.target.value)}
                placeholder="Ex : Table 4, Terrasse, VIP..."
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
              />
            </div>
          )}
        </form>

        <div className="mt-4 border-t border-white/10 pt-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-300">
            <label htmlFor="client-dedication" className="flex items-center gap-2">
              <MessageSquareQuote className="h-3.5 w-3.5 text-red-400" />
              <span>Petit mot dédicace (facultatif)</span>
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

        {loyalty?.enabled && (
          <div className="mt-4 border-t border-white/10 pt-4">
            <div className="rounded-xl border border-white/10 bg-black/80 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Award
                    className={`h-4 w-4 shrink-0 ${
                      loyalty.unlocked ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  />
                  <span>
                    {loyalty.unlocked ? 'Statut Habitué débloqué' : 'Fidélité · Pass Habitué'}
                  </span>
                </span>
                <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                  {loyalty.score}/{loyalty.threshold}
                </span>
              </div>

              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    loyalty.unlocked ? 'bg-emerald-500' : 'bg-amber-400'
                  }`}
                  style={{width: `${loyalty.progressPct}%`}}
                />
              </div>

              {loyalty.unlocked ? (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[11px] text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Passage prioritaire gratuit activé</span>
                  </span>
                  {onToggleUseLoyaltyPriority && (
                    <button
                      type="button"
                      onClick={() => onToggleUseLoyaltyPriority(!useLoyaltyPriority)}
                      className={`inline-flex min-h-[44px] min-w-[104px] shrink-0 items-center justify-center rounded-xl px-3 text-xs font-semibold transition-all active:scale-[0.97] cursor-pointer ${
                        useLoyaltyPriority
                          ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                          : 'border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10'
                      }`}
                    >
                      {useLoyaltyPriority ? 'Priorité ON' : 'Priorité OFF'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-[11px] text-zinc-400">
                    Encore {loyalty.remaining} participation{loyalty.remaining > 1 ? 's' : ''} pour débloquer la priorité.
                  </p>
                  {onOpenLoyaltyModal && (
                    <button
                      type="button"
                      onClick={onOpenLoyaltyModal}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                    >
                      Détails
                    </button>
                  )}
                </div>
              )}

              {onLinkGoogle && (
                <div className="mt-3 border-t border-white/10 pt-2.5">
                  {isGoogleLinked ? (
                    <p className="flex items-center gap-1.5 text-[11px] text-emerald-300">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        Pass protégé · {linkedEmail || 'Google'}
                      </span>
                    </p>
                  ) : (
                    <button
                      type="button"
                      disabled={googleBusy}
                      onClick={() => void onLinkGoogle()}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-zinc-200 hover:border-white/30 hover:bg-white/10 hover:text-white disabled:opacity-60 cursor-pointer"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span>
                        {googleBusy
                          ? 'Connexion Google...'
                          : 'Sauvegarder / Retrouver (Google)'}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {onPriorityCodeChange && (
          <div className="mt-4 border-t border-white/10 pt-4">
            <label
              htmlFor="client-priority-code"
              className="flex items-center gap-2 text-xs font-medium text-amber-300"
            >
              <Ticket className="h-3.5 w-3.5" />
              <span>Code VIP Comptoir (cadeau DJ, facultatif)</span>
            </label>
            <input
              id="client-priority-code"
              type="text"
              maxLength={12}
              value={priorityCode}
              onChange={(e) =>
                onPriorityCodeChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
              }
              placeholder="Ex : K7P2"
              className="mt-2 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2 font-mono text-sm uppercase tracking-widest text-amber-200 placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
        )}
      </section>

      {/* Client Request Tracking & Fairness Rules (shown first on mobile "Mon tour" tab) */}
      <section className="order-1 rounded-2xl border border-white/10 bg-[#0A0A0C] p-4 sm:p-5 lg:order-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-white">Mon tour</h2>
          <span className="font-mono text-xs text-zinc-400 tabular-nums">
            {queueLength} / {bar.configuration.maxQueueLength} en file
          </span>
        </div>

        {activeRequest ? (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-[#000000] p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-red-400">
                  {activeRequest.status === 'pending' && 'En attente de validation du DJ'}
                  {activeRequest.status === 'queued' && 'Validé · Dans la file'}
                  {activeRequest.status === 'playing' && 'Votre morceau passe en ce moment'}
                </p>
                <p className="mt-1 line-clamp-2 font-display text-base font-bold text-white sm:truncate">
                  {activeRequest.title}
                </p>
                <p className="truncate text-xs text-zinc-400">
                  {activeRequest.artist}
                  {activeRequest.tableLabel ? ` · ${activeRequest.tableLabel}` : ''}
                </p>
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
                  className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center rounded-xl border border-white/15 px-3.5 text-xs font-semibold text-zinc-200 transition-all hover:bg-white/10 active:scale-[0.98] sm:w-auto cursor-pointer"
                >
                  Annuler la demande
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
                  <p className="text-[11px] text-zinc-400">Avant vous</p>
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
                Pause avant votre prochain titre :{' '}
                <span className="font-mono text-red-400 tabular-nums">
                  {formatDuration(cooldownRemainingSec)}
                </span>
              </p>
              <p className="text-xs text-zinc-400">
                Chacun son tour : patientez quelques instants.
              </p>
            </div>
          </div>
        ) : !bar.configuration.queueOpen ? (
          <div className="mt-4 rounded-xl border border-white/10 bg-[#000000] p-4 text-sm text-red-300">
            Les demandes sont momentanément en pause.
          </div>
        ) : queueLength >= bar.configuration.maxQueueLength ? (
          <div className="mt-4 rounded-xl border border-white/10 bg-[#000000] p-4 text-sm text-red-300">
            La file est pleine ({bar.configuration.maxQueueLength} titres). Réessayez dans un instant.
          </div>
        ) : (
          <p className="mt-3 text-sm text-zinc-300">
            Choisissez 1 morceau dans les musiques du DJ ou sur YouTube.
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/10 pt-3 text-xs text-zinc-400">
          <span>1 titre à la fois</span>
          <span aria-hidden="true">·</span>
          <span>Max {Math.round(bar.configuration.maxTrackDurationSec / 60)} min / chanson</span>
          <span aria-hidden="true">·</span>
          <span>Pause {Math.round(bar.configuration.cooldownSec / 60)} min</span>
        </div>
      </section>

      {onOpenInviteQr && (
        <section className="order-3 rounded-2xl border border-white/10 bg-[#0A0A0C] p-4 sm:p-5 lg:order-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                <QrCode className="h-4 w-4 shrink-0 text-red-400" />
                <span>Inviter un voisin</span>
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                Affichez le QR Code de {bar.name} sur votre téléphone pour que votre voisin scanne et choisisse sa musique avec vous.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenInviteQr}
            className="mt-3.5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-600/15 px-4 py-2.5 text-xs font-semibold text-white transition-all hover:border-red-500 hover:bg-red-600 active:scale-[0.98] cursor-pointer"
          >
            <QrCode className="h-4 w-4" />
            <span>Afficher le QR Code à scanner</span>
          </button>
          <div className="mt-2.5 sm:hidden empty:hidden">
            <PWAInstallButton fullWidth />
          </div>
        </section>
      )}
    </div>
  );
};
