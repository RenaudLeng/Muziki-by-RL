import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BellOff,
  BellRing,
  Check,
  CheckCheck,
  HardDrive,
  Heart,
  ListMusic,
  Megaphone,
  MessageSquareQuote,
  Moon,
  Play,
  SlidersHorizontal,
  Ticket,
  Trash2,
  Users,
  X,
  Youtube,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {
  clearEntireQueue,
  rejectRequest,
  removeQueueItem,
  swapQueueOrder,
} from '../../services/regieQueueService';
import {EVENING_PROFILES, EveningProfilePreset} from '../../services/venueExtensionsService';
import {
  BarDocument,
  QueueItemDocument,
  TrackRequestDocument,
} from '../../types/miziki';

interface RegieConsoleSectionProps {
  barId: string;
  bar: BarDocument;
  pendingRequests: TrackRequestDocument[];
  queue: QueueItemDocument[];
  activePresenceCount: number;
  storedAudioIds?: Set<string>;
  closingEvening?: boolean;
  showTvDedications?: boolean;
  djBeepEnabled?: boolean;
  onToggleDjBeep?: () => void;
  onApplyEveningProfile?: (profile: EveningProfilePreset) => Promise<void>;
  onToggleTvDedications?: () => void;
  onAcceptRequest: (req: TrackRequestDocument, startImmediately?: boolean) => Promise<void>;
  onAcceptAllPending: () => Promise<void>;
  onCloseEvening?: () => Promise<void>;
  onQuickUpdateAnnouncement?: (msg: string) => Promise<void>;
  onSortByLikes?: () => Promise<void>;
  onActionError?: (err: unknown, fallback: string) => void;
}

export const RegieConsoleSection: React.FC<RegieConsoleSectionProps> = ({
  barId,
  bar,
  pendingRequests,
  queue,
  activePresenceCount,
  storedAudioIds,
  closingEvening = false,
  showTvDedications = true,
  djBeepEnabled = false,
  onToggleDjBeep,
  onApplyEveningProfile,
  onToggleTvDedications,
  onAcceptRequest,
  onAcceptAllPending,
  onCloseEvening,
  onQuickUpdateAnnouncement,
  onSortByLikes,
  onActionError,
}) => {
  const currentTrack = bar.currentTrack || null;
  const [confirmClose, setConfirmClose] = useState(false);
  const [tvDraft, setTvDraft] = useState(bar.configuration.tvAnnouncement || '');
  const [savingAnnouncement, setSavingAnnouncement] = useState(false);
  const [sortingByLikes, setSortingByLikes] = useState(false);
  const [busyProfileId, setBusyProfileId] = useState<string | null>(null);
  const [appliedProfileNotice, setAppliedProfileNotice] = useState<string | null>(null);

  useEffect(() => {
    setTvDraft(bar.configuration.tvAnnouncement || '');
  }, [bar.configuration.tvAnnouncement]);

  const runSafely = async (fn: () => Promise<unknown>, fallback: string) => {
    try {
      await fn();
    } catch (err) {
      onActionError?.(err, fallback);
    }
  };

  const handleProfileClick = async (profile: EveningProfilePreset) => {
    if (!onApplyEveningProfile || busyProfileId) return;
    setBusyProfileId(profile.id);
    try {
      await onApplyEveningProfile(profile);
      setAppliedProfileNotice(profile.label);
      window.setTimeout(() => setAppliedProfileNotice(null), 2200);
    } catch (err) {
      onActionError?.(err, 'Impossible d’appliquer ce profil.');
    } finally {
      setBusyProfileId(null);
    }
  };

  const handleSaveQuickAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onQuickUpdateAnnouncement) return;
    setSavingAnnouncement(true);
    try {
      await onQuickUpdateAnnouncement(tvDraft.trim().slice(0, 140));
    } catch (err) {
      onActionError?.(err, 'Impossible de publier l’annonce TV.');
    } finally {
      setSavingAnnouncement(false);
    }
  };

  const handleClearQuickAnnouncement = async () => {
    if (!onQuickUpdateAnnouncement) return;
    setTvDraft('');
    setSavingAnnouncement(true);
    try {
      await onQuickUpdateAnnouncement('');
    } catch (err) {
      onActionError?.(err, 'Impossible de retirer l’annonce TV.');
    } finally {
      setSavingAnnouncement(false);
    }
  };

  const handleSortLikesClick = async () => {
    if (!onSortByLikes || sortingByLikes) return;
    setSortingByLikes(true);
    try {
      await onSortByLikes();
    } catch (err) {
      onActionError?.(err, 'Impossible de trier la file par likes.');
    } finally {
      setSortingByLikes(false);
    }
  };

  const hasAnyLikes = queue.some((q) => (q.likesCount || 0) > 0);

  const isLocalMissing = (source: string, localTrackId?: string) =>
    Boolean(
      source === 'local' &&
        localTrackId &&
        storedAudioIds &&
        !storedAudioIds.has(localTrackId)
    );

  return (
    <div className="space-y-6">
      {(onQuickUpdateAnnouncement || onCloseEvening || onToggleTvDedications) && (
        <section className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#0A0A0C] p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          {onQuickUpdateAnnouncement && (
            <form
              onSubmit={(e) => void handleSaveQuickAnnouncement(e)}
              className="flex flex-1 flex-wrap items-center gap-2"
            >
              <div className="relative flex min-w-[220px] flex-1 items-center">
                <Megaphone className="pointer-events-none absolute left-3 h-4 w-4 text-red-400" />
                <input
                  type="text"
                  maxLength={140}
                  value={tvDraft}
                  onChange={(e) => setTvDraft(e.target.value)}
                  placeholder="Annonce en direct sur la TV (ex : Happy Hour -20%)..."
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-black py-2 pl-9 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingAnnouncement}
                className="min-h-[44px] rounded-xl bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {savingAnnouncement ? 'Envoi...' : 'Afficher sur TV'}
              </button>
              {Boolean(bar.configuration.tvAnnouncement) && (
                <button
                  type="button"
                  disabled={savingAnnouncement}
                  onClick={() => void handleClearQuickAnnouncement()}
                  className="min-h-[44px] rounded-xl border border-white/15 px-3 text-xs text-zinc-300 hover:bg-white/5 whitespace-nowrap cursor-pointer"
                >
                  Retirer
                </button>
              )}
            </form>
          )}

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onToggleDjBeep && (
              <button
                type="button"
                onClick={onToggleDjBeep}
                title="Bip discret sur cet appareil lorsqu’une nouvelle demande arrive"
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  djBeepEnabled
                    ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                    : 'border-white/15 bg-black text-zinc-300 hover:bg-white/10'
                }`}
              >
                {djBeepEnabled ? (
                  <BellRing className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <BellOff className="h-3.5 w-3.5 text-zinc-400" />
                )}
                <span>{djBeepEnabled ? 'Bip demande : ON' : 'Bip demande : OFF'}</span>
              </button>
            )}

            {onToggleTvDedications && (
              <button
                type="button"
                onClick={onToggleTvDedications}
                title="Afficher ou masquer les dédicaces sur l’écran TV"
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  showTvDedications
                    ? 'border-white/15 bg-black text-zinc-200 hover:bg-white/10'
                    : 'border-amber-500/40 bg-amber-950/30 text-amber-200'
                }`}
              >
                <MessageSquareQuote className="h-3.5 w-3.5 text-red-400" />
                <span>{showTvDedications ? 'Dédicaces TV : ON' : 'Dédicaces TV : Masquées'}</span>
              </button>
            )}

            {onCloseEvening && (
              <>
                {!confirmClose ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClose(true)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-red-500/35 bg-red-600/10 px-4 text-xs font-semibold text-red-300 hover:bg-red-600/20 whitespace-nowrap cursor-pointer"
                  >
                    <Moon className="h-3.5 w-3.5" />
                    <span>Clôturer la soirée</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={closingEvening}
                      onClick={() => {
                        void onCloseEvening().finally(() => setConfirmClose(false));
                      }}
                      className="min-h-[44px] rounded-xl bg-red-600 px-3.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      {closingEvening ? 'Clôture...' : 'Confirmer clôture'}
                    </button>
                    <button
                      type="button"
                      disabled={closingEvening}
                      onClick={() => setConfirmClose(false)}
                      className="min-h-[44px] rounded-xl border border-white/15 px-3 text-xs text-zinc-300 hover:bg-white/5 whitespace-nowrap cursor-pointer"
                    >
                      Annuler
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      )}

      {/* 1-Click Evening Profiles */}
      {onApplyEveningProfile && (
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <SlidersHorizontal className="h-4 w-4 text-red-400" />
              <span>Profils de soirée en 1 clic</span>
            </div>
            {appliedProfileNotice && (
              <span className="text-xs font-medium text-emerald-400">
                Profil « {appliedProfileNotice} » activé
              </span>
            )}
          </div>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
            {EVENING_PROFILES.map((profile) => {
              const isMatch =
                bar.configuration.maxTrackDurationSec === profile.patch.maxTrackDurationSec &&
                bar.configuration.cooldownSec === profile.patch.cooldownSec &&
                bar.configuration.volume === profile.patch.volume &&
                bar.configuration.queueOpen === profile.patch.queueOpen;
              return (
                <button
                  key={profile.id}
                  type="button"
                  disabled={Boolean(busyProfileId)}
                  onClick={() => void handleProfileClick(profile)}
                  className={`flex min-h-[54px] flex-col justify-center rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    isMatch
                      ? 'border-red-500/70 bg-red-950/30 text-white'
                      : 'border-white/10 bg-black text-zinc-200 hover:border-white/25'
                  }`}
                >
                  <span className="text-xs font-bold text-white">{profile.label}</span>
                  <span className="mt-0.5 font-mono text-[11px] text-zinc-400 tabular-nums">
                    {profile.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Pending Requests Moderation */}
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-white">
              Demandes en attente ({pendingRequests.length})
            </h3>
            <div className="flex items-center gap-3">
              {pendingRequests.length > 1 && queue.length < bar.configuration.maxQueueLength && (
                <button
                  type="button"
                  onClick={() => void onAcceptAllPending()}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 whitespace-nowrap cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Tout accepter</span>
                </button>
              )}
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-zinc-400 tabular-nums">
                <Users className="h-3.5 w-3.5 text-red-400" />
                {activePresenceCount} en salle
              </span>
            </div>
          </div>

          {pendingRequests.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-white/10 py-10 text-center text-sm text-zinc-400">
              Aucune demande pour le moment.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-white/10">
              {pendingRequests.map((req) => {
                const missingFile = isLocalMissing(req.source, req.localTrackId);
                return (
                  <div key={req.id} className="flex items-center justify-between gap-3 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      {req.source === 'youtube' ? (
                        <Youtube className="h-5 w-5 shrink-0 text-red-400" />
                      ) : (
                        <HardDrive className="h-5 w-5 shrink-0 text-zinc-300" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-white">{req.title}</p>
                          {req.isPriority && (
                            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-amber-300">
                              <Ticket className="h-3 w-3" />
                              VIP
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-zinc-400">
                          {req.artist} · <span className="text-red-300">{req.nickname}</span>
                          {req.tableLabel ? ` · ${req.tableLabel}` : ''} ·{' '}
                          {req.source === 'youtube' ? 'YouTube' : 'Appareil'}
                        </p>
                        {missingFile && (
                          <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-300">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            <span>Fichier absent de cet appareil</span>
                          </p>
                        )}
                        {req.dedication && (
                          <p className="mt-1 line-clamp-2 text-xs text-red-200/90">
                            « {req.dedication} »
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {(!currentTrack || currentTrack.source === 'ambient') &&
                        !bar.configuration.globalPaused && (
                          <button
                            type="button"
                            onClick={() => void onAcceptRequest(req, true)}
                            className="inline-flex h-11 items-center gap-1 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-500 whitespace-nowrap cursor-pointer"
                            title="Accepter et lire maintenant"
                          >
                            <Play className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Lire</span>
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => void onAcceptRequest(req, false)}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
                        title="Ajouter à la file"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void runSafely(
                            () =>
                              rejectRequest({
                                barId,
                                requestId: req.id,
                                clientUid: req.uid,
                              }),
                            'Impossible de refuser cette demande.'
                          )
                        }
                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-red-500/15 text-red-300 hover:bg-red-500/25 cursor-pointer"
                        title="Refuser"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Official Queue */}
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-white">
              File d’attente ({queue.length} / {bar.configuration.maxQueueLength})
            </h3>
            <div className="flex items-center gap-2">
              {onSortByLikes && queue.length > 1 && (
                <button
                  type="button"
                  disabled={!hasAnyLikes || sortingByLikes}
                  onClick={() => void handleSortLikesClick()}
                  title="Classer la file selon le nombre de ♥"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 bg-black px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-red-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap cursor-pointer"
                >
                  <Heart className="h-3.5 w-3.5 text-red-400" />
                  <span>{sortingByLikes ? 'Tri...' : 'Classer par ♥'}</span>
                </button>
              )}
              {queue.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    void runSafely(
                      () => clearEntireQueue({barId, items: queue}),
                      'Impossible de vider la file.'
                    )
                  }
                  className="min-h-[38px] px-1 text-xs font-medium text-red-300 hover:text-red-200 whitespace-nowrap cursor-pointer"
                >
                  Vider la file
                </button>
              )}
            </div>
          </div>

          {queue.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-white/10 py-10 text-center text-sm text-zinc-400">
              <ListMusic className="mx-auto h-7 w-7 text-zinc-500" />
              <p className="mt-2">
                Aucune musique en attente —{' '}
                {bar.configuration.ambientEnabled
                  ? 'l’ambiance automatique continue.'
                  : 'en attente des choix.'}
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-white/10">
              {queue.map((item, idx) => {
                const missingFile = isLocalMissing(item.source, item.localTrackId);
                return (
                  <div key={item.id} className="flex items-center justify-between gap-3 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-6 font-mono text-sm font-bold text-red-400 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-white">{item.title}</p>
                          {item.isPriority && (
                            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-amber-300">
                              <Ticket className="h-3 w-3" />
                              VIP
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-zinc-400">
                          {item.artist} · <span className="text-red-300">{item.clientName}</span>
                          {item.tableLabel ? ` · ${item.tableLabel}` : ''} ·{' '}
                          {item.source === 'youtube' ? 'YouTube' : 'Appareil'}
                          {(item.likesCount || 0) > 0 && (
                            <span className="ml-1.5 inline-flex items-center gap-1 font-mono text-red-300 tabular-nums">
                              · <Heart className="inline h-3 w-3 fill-red-400 text-red-400" />{' '}
                              {item.likesCount}
                            </span>
                          )}
                        </p>
                        {missingFile && (
                          <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-300">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            <span>Fichier absent de cet appareil</span>
                          </p>
                        )}
                        {item.dedication && (
                          <p className="mt-0.5 truncate text-xs text-red-200/85">
                            « {item.dedication} »
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          void runSafely(
                            () =>
                              swapQueueOrder({
                                barId,
                                first: item,
                                second: queue[idx - 1],
                              }),
                            'Impossible de réordonner la file.'
                          )
                        }
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30 cursor-pointer"
                        title="Monter"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === queue.length - 1}
                        onClick={() =>
                          void runSafely(
                            () =>
                              swapQueueOrder({
                                barId,
                                first: item,
                                second: queue[idx + 1],
                              }),
                            'Impossible de réordonner la file.'
                          )
                        }
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30 cursor-pointer"
                        title="Descendre"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void runSafely(
                            () =>
                              removeQueueItem({
                                barId,
                                item,
                                remainingCount: queue.length - 1,
                              }),
                            'Impossible de retirer ce morceau de la file.'
                          )
                        }
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-red-400 hover:bg-red-500/15 cursor-pointer"
                        title="Retirer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

