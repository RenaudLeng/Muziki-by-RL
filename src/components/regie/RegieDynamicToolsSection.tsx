import {
  Cake,
  Check,
  Clock,
  Copy,
  Crown,
  Flame,
  Megaphone,
  Palette,
  Plus,
  Sparkles,
  Tag,
  Ticket,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {TV_THEME_LIST} from '../../services/tvThemes';
import {
  clearBarDuel,
  clearBarSpotlight,
  createPriorityPass,
  DEFAULT_AMBIENT_SLOTS,
  deletePriorityPass,
  finishBarDuel,
  getActiveScheduleSlot,
  launchBarDuel,
  saveAmbientSchedule,
  saveBarPromos,
  SPOTLIGHT_META,
  triggerBarSpotlight,
} from '../../services/venueExtensionsService';
import {
  AmbientScheduleSlot,
  BarDocument,
  BarDuelExtension,
  BarMenuExtension,
  BarPromosExtension,
  BarQuizExtension,
  BarScheduleExtension,
  BarSocialExtension,
  BarSpotlightExtension,
  BarTvBackupExtension,
  LocalTrackMetaDocument,
  PriorityPassDocument,
  QueueItemDocument,
  SpotlightKind,
  TvThemeId,
} from '../../types/miziki';
import {RegieBarMenuCard} from './RegieBarMenuCard';
import {RegieQuizCard} from './RegieQuizCard';
import {RegieSocialCard, RegieTvBackupCard} from './RegieSocialBackupCards';

interface RegieDynamicToolsSectionProps {
  barId: string;
  bar: BarDocument;
  localLibrary: LocalTrackMetaDocument[];
  queue: QueueItemDocument[];
  promos: BarPromosExtension | null;
  duel: BarDuelExtension | null;
  schedule: BarScheduleExtension | null;
  spotlight: BarSpotlightExtension | null;
  tvTheme: TvThemeId;
  onChangeTvTheme: (theme: TvThemeId) => Promise<void> | void;
  priorityPasses: PriorityPassDocument[];
  menu: BarMenuExtension | null;
  onMenuUpdated: (menu: BarMenuExtension) => void;
  quiz: BarQuizExtension | null;
  onQuizUpdated: (quiz: BarQuizExtension | null) => void;
  social: BarSocialExtension | null;
  onSocialUpdated: (social: BarSocialExtension) => void;
  tvBackup: BarTvBackupExtension | null;
  onTvBackupUpdated: (tvBackup: BarTvBackupExtension) => void;
}

export const RegieDynamicToolsSection: React.FC<RegieDynamicToolsSectionProps> = ({
  barId,
  bar,
  localLibrary,
  queue,
  promos,
  duel,
  schedule,
  spotlight,
  tvTheme,
  onChangeTvTheme,
  priorityPasses,
  menu,
  onMenuUpdated,
  quiz,
  onQuizUpdated,
  social,
  onSocialUpdated,
  tvBackup,
  onTvBackupUpdated,
}) => {
  const availableTracks = useMemo(
    () => localLibrary.filter((t) => t.available),
    [localLibrary]
  );

  // 1. Musical Duel state
  const [duelQuestion, setDuelQuestion] = useState('Quel son passe juste après ?');
  const [duelTrackAId, setDuelTrackAId] = useState('');
  const [duelTrackBId, setDuelTrackBId] = useState('');
  const [duelCustomA, setDuelCustomA] = useState({title: '', artist: ''});
  const [duelCustomB, setDuelCustomB] = useState({title: '', artist: ''});
  const [duelDurationSec, setDuelDurationSec] = useState(90);
  const [duelBusy, setDuelBusy] = useState(false);

  useEffect(() => {
    if (availableTracks.length >= 2 && !duelTrackAId && !duelTrackBId) {
      setDuelTrackAId(availableTracks[0].id);
      setDuelTrackBId(availableTracks[1].id);
    }
  }, [availableTracks, duelTrackAId, duelTrackBId]);

  // 2. Promos state
  const [promosEnabled, setPromosEnabled] = useState(promos?.enabled ?? false);
  const [promosHeadline, setPromosHeadline] = useState(
    promos?.headline || 'Carte & Promos du soir'
  );
  const [promoItems, setPromoItems] = useState(
    promos?.items?.length
      ? promos.items
      : [
          {id: 'p1', title: 'Seau Régab (5 bouteilles)', price: '4 000 FCFA', note: 'Bien glacé'},
          {id: 'p2', title: 'Brochette bœuf + alloco', price: '2 500 FCFA', note: 'Au grill'},
        ]
  );
  const [promosSaving, setPromosSaving] = useState(false);
  const [promosSaved, setPromosSaved] = useState(false);

  useEffect(() => {
    if (promos) {
      setPromosEnabled(promos.enabled);
      setPromosHeadline(promos.headline);
      setPromoItems(promos.items);
    }
  }, [promos]);

  // 3. Priority Passes state
  const [passLabel, setPassLabel] = useState('Table VIP');
  const [passBusy, setPassBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // 4. Ambient Schedule state
  const [scheduleEnabled, setScheduleEnabled] = useState(schedule?.enabled ?? false);
  const [scheduleSlots, setScheduleSlots] = useState<AmbientScheduleSlot[]>(
    schedule?.slots?.length ? schedule.slots : DEFAULT_AMBIENT_SLOTS
  );
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [scheduleSaved, setScheduleSaved] = useState(false);

  useEffect(() => {
    if (schedule) {
      setScheduleEnabled(schedule.enabled);
      if (schedule.slots.length) {
        setScheduleSlots(schedule.slots);
      }
    }
  }, [schedule]);

  const [extError, setExtError] = useState<string | null>(null);

  // 5. Spotlight & TV Theme state
  const [spotlightKind, setSpotlightKind] = useState<SpotlightKind>('birthday');
  const [spotlightHeadline, setSpotlightHeadline] = useState(
    SPOTLIGHT_META.birthday.defaultHeadline
  );
  const [spotlightMessage, setSpotlightMessage] = useState(
    SPOTLIGHT_META.birthday.defaultMessage
  );
  const [spotlightTable, setSpotlightTable] = useState('');
  const [spotlightDurationSec, setSpotlightDurationSec] = useState(14);
  const [spotlightBusy, setSpotlightBusy] = useState(false);
  const [themeSaving, setThemeSaving] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  const activeSpotlight =
    spotlight && spotlight.active && spotlight.endsAtMs > nowMs ? spotlight : null;
  const spotlightRemainingSec = activeSpotlight
    ? Math.max(0, Math.ceil((activeSpotlight.endsAtMs - nowMs) / 1000))
    : 0;

  const activeSlotNow = useMemo(
    () =>
      getActiveScheduleSlot(
        {
          barId,
          ownerUid: bar.ownerUid,
          extType: 'schedule',
          enabled: scheduleEnabled,
          slots: scheduleSlots,
        },
        new Date()
      ),
    [barId, bar.ownerUid, scheduleEnabled, scheduleSlots]
  );

  const handleLaunchDuel = async (e: React.FormEvent) => {
    e.preventDefault();
    setExtError(null);
    const trackA = availableTracks.find((t) => t.id === duelTrackAId);
    const trackB = availableTracks.find((t) => t.id === duelTrackBId);

    const optA = trackA
      ? {
          title: trackA.title,
          artist: trackA.artist,
          source: 'local' as const,
          localTrackId: trackA.id,
          durationSec: trackA.durationSec,
        }
      : {
          title: duelCustomA.title.trim(),
          artist: duelCustomA.artist.trim() || 'Sélection DJ',
          source: 'local' as const,
          durationSec: 180,
        };

    const optB = trackB
      ? {
          title: trackB.title,
          artist: trackB.artist,
          source: 'local' as const,
          localTrackId: trackB.id,
          durationSec: trackB.durationSec,
        }
      : {
          title: duelCustomB.title.trim(),
          artist: duelCustomB.artist.trim() || 'Sélection DJ',
          source: 'local' as const,
          durationSec: 180,
        };

    if (!optA.title || !optB.title) {
      setExtError('Choisissez ou saisissez deux titres différents pour lancer un duel.');
      return;
    }

    setDuelBusy(true);
    try {
      await launchBarDuel({
        barId,
        ownerUid: bar.ownerUid,
        question: duelQuestion,
        optionA: optA,
        optionB: optB,
        durationSec: duelDurationSec,
      });
    } catch (err) {
      setExtError(err instanceof Error ? err.message : 'Impossible de lancer le duel.');
    } finally {
      setDuelBusy(false);
    }
  };

  const handleFinishDuel = async (queueWinner: boolean) => {
    if (!duel) return;
    setDuelBusy(true);
    setExtError(null);
    try {
      await finishBarDuel({
        barId,
        ownerUid: bar.ownerUid,
        duel,
        queueWinner,
        currentQueueLength: queue.length,
      });
    } catch (err) {
      setExtError(err instanceof Error ? err.message : 'Impossible de clôturer le duel.');
    } finally {
      setDuelBusy(false);
    }
  };

  const handleSavePromos = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromosSaving(true);
    setExtError(null);
    try {
      await saveBarPromos({
        barId,
        ownerUid: bar.ownerUid,
        enabled: promosEnabled,
        headline: promosHeadline,
        items: promoItems,
      });
      setPromosSaved(true);
      setTimeout(() => setPromosSaved(false), 2000);
    } catch (err) {
      setExtError(err instanceof Error ? err.message : 'Enregistrement promos impossible.');
    } finally {
      setPromosSaving(false);
    }
  };

  const handleCreatePass = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassBusy(true);
    setExtError(null);
    try {
      await createPriorityPass({
        barId,
        ownerUid: bar.ownerUid,
        label: passLabel,
      });
    } catch (err) {
      setExtError(err instanceof Error ? err.message : 'Création du pass impossible.');
    } finally {
      setPassBusy(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setScheduleSaving(true);
    setExtError(null);
    try {
      await saveAmbientSchedule({
        barId,
        ownerUid: bar.ownerUid,
        enabled: scheduleEnabled,
        slots: scheduleSlots,
      });
      setScheduleSaved(true);
      setTimeout(() => setScheduleSaved(false), 2000);
    } catch {
      // Already saved in localStorage for immediate DJ operation even if remote rules pending
      setScheduleSaved(true);
      setTimeout(() => setScheduleSaved(false), 2000);
    } finally {
      setScheduleSaving(false);
    }
  };

  const handleSelectSpotlightKind = (kind: SpotlightKind) => {
    setSpotlightKind(kind);
    const meta = SPOTLIGHT_META[kind];
    setSpotlightHeadline(meta.defaultHeadline);
    setSpotlightMessage(meta.defaultMessage);
  };

  const handleLaunchSpotlight = async (e: React.FormEvent) => {
    e.preventDefault();
    setSpotlightBusy(true);
    setExtError(null);
    try {
      await triggerBarSpotlight({
        barId,
        ownerUid: bar.ownerUid,
        kind: spotlightKind,
        headline: spotlightHeadline,
        message: spotlightMessage,
        tableLabel: spotlightTable,
        durationSec: spotlightDurationSec,
      });
    } catch (err) {
      setExtError(
        err instanceof Error ? err.message : 'Impossible de diffuser le coup de projecteur.'
      );
    } finally {
      setSpotlightBusy(false);
    }
  };

  const handleStopSpotlight = async () => {
    setSpotlightBusy(true);
    try {
      await clearBarSpotlight(barId);
    } finally {
      setSpotlightBusy(false);
    }
  };

  const handleSelectTvTheme = async (themeId: TvThemeId) => {
    setThemeSaving(true);
    try {
      await onChangeTvTheme(themeId);
    } finally {
      setThemeSaving(false);
    }
  };

  const totalDuelVotes = (duel?.votesA || 0) + (duel?.votesB || 0);
  const pctA =
    totalDuelVotes > 0 ? Math.round(((duel?.votesA || 0) / totalDuelVotes) * 100) : 50;
  const pctB = totalDuelVotes > 0 ? 100 - pctA : 50;

  return (
    <div className="space-y-6">
      {extError && (
        <div className="rounded-2xl border border-red-500/35 bg-red-950/30 px-4 py-3 text-xs text-red-200">
          {extError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 0A. Coup de projecteur & Annonces Flash TV */}
        <section className="rounded-2xl border border-amber-500/25 bg-[#0A0A0C] p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-5 w-5 text-amber-400" />
              <h3 className="font-display text-lg font-semibold text-white">
                Coup de projecteur TV
              </h3>
            </div>
            {activeSpotlight && (
              <span className="font-mono text-xs font-semibold text-amber-300 tabular-nums">
                En direct · {spotlightRemainingSec}s
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Affichez un moment spécial plein écran sur la TV avec jingle sonore et confettis.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                {kind: 'birthday', label: 'Anniversaire', Icon: Cake},
                {kind: 'vip', label: 'Table VIP', Icon: Crown},
                {kind: 'happy_hour', label: 'Happy Hour', Icon: Flame},
                {kind: 'shoutout', label: 'Message', Icon: Megaphone},
              ] as const
            ).map(({kind, label, Icon}) => (
              <button
                key={kind}
                type="button"
                onClick={() => handleSelectSpotlightKind(kind)}
                className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  spotlightKind === kind
                    ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                    : 'border-white/10 bg-black text-zinc-300 hover:border-white/25'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <form onSubmit={(e) => void handleLaunchSpotlight(e)} className="mt-3 space-y-2.5">
            <input
              type="text"
              maxLength={80}
              value={spotlightHeadline}
              onChange={(e) => setSpotlightHeadline(e.target.value)}
              placeholder="Titre principal sur l'écran TV..."
              className="min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs font-medium text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
            />
            <input
              type="text"
              maxLength={160}
              value={spotlightMessage}
              onChange={(e) => setSpotlightMessage(e.target.value)}
              placeholder="Message court affiché sous le titre..."
              className="min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                maxLength={24}
                value={spotlightTable}
                onChange={(e) => setSpotlightTable(e.target.value)}
                placeholder="Table / Prénom (optionnel)"
                className="min-h-[40px] flex-1 rounded-xl border border-white/15 bg-black px-3 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
              />
              <select
                value={spotlightDurationSec}
                onChange={(e) => setSpotlightDurationSec(Number(e.target.value))}
                className="min-h-[40px] rounded-xl border border-white/15 bg-black px-3 text-xs text-zinc-200"
              >
                <option value={10}>10 sec</option>
                <option value={14}>14 sec</option>
                <option value={20}>20 sec</option>
                <option value={30}>30 sec</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {activeSpotlight ? (
                <button
                  type="button"
                  disabled={spotlightBusy}
                  onClick={() => void handleStopSpotlight()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-950/30 px-3 text-xs font-medium text-red-200 hover:bg-red-950/50 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Arrêter l’annonce</span>
                </button>
              ) : (
                <span className="text-[11px] text-zinc-500">
                  Baisse doucement la musique pendant 4 s
                </span>
              )}
              <button
                type="submit"
                disabled={spotlightBusy}
                className="ml-auto inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-500 px-4 text-xs font-bold text-black hover:bg-amber-400 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{spotlightBusy ? 'Envoi...' : 'Diffuser sur TV'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* 0B. Thème visuel de l'Écran TV */}
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Palette className="h-5 w-5 text-red-400" />
              <h3 className="font-display text-lg font-semibold text-white">
                Ambiance visuelle Écran TV
              </h3>
            </div>
            <span className="text-[11px] text-zinc-400">
              {themeSaving ? 'Application...' : 'Synchronisé en direct'}
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Changez instantanément les couleurs du halo musical, de l’égaliseur et de l’habillage TV.
          </p>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {TV_THEME_LIST.map((theme) => {
              const selected = tvTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  disabled={themeSaving}
                  onClick={() => void handleSelectTvTheme(theme.id)}
                  className={`flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-white/50 bg-white/10'
                      : 'border-white/10 bg-black hover:border-white/25'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className={`h-3 w-12 rounded-full bg-gradient-to-r ${theme.swatchClass}`} />
                    {selected && <Check className="h-4 w-4 text-emerald-400" />}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{theme.label}</p>
                    <p className="text-[11px] text-zinc-400">{theme.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 1. Duel Musical */}
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Flame className="h-5 w-5 text-red-400" />
              <h3 className="font-display text-lg font-semibold text-white">
                Duel musical en salle
              </h3>
            </div>
            {duel && (
              <span
                className={`text-xs font-semibold ${
                  duel.active ? 'text-emerald-400' : 'text-zinc-400'
                }`}
              >
                {duel.active ? 'Vote en cours' : 'Terminé'}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Faites voter les clients sur deux titres : le gagnant monte directement en tête de file.
          </p>

          {duel ? (
            <div className="mt-4 space-y-4 rounded-xl border border-white/10 bg-black p-4">
              <p className="text-sm font-semibold text-white">{duel.question}</p>
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white">
                      A · {duel.optionA.title} — {duel.optionA.artist}
                    </span>
                    <span className="font-mono font-bold text-red-400 tabular-nums">
                      {duel.votesA} ({pctA}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-red-600 transition-all duration-300"
                      style={{width: `${pctA}%`}}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white">
                      B · {duel.optionB.title} — {duel.optionB.artist}
                    </span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      {duel.votesB} ({pctB}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-white transition-all duration-300"
                      style={{width: `${pctB}%`}}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                {duel.active ? (
                  <>
                    <button
                      type="button"
                      disabled={duelBusy}
                      onClick={() => void handleFinishDuel(true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
                    >
                      <Trophy className="h-3.5 w-3.5" />
                      <span>Valider et passer le gagnant</span>
                    </button>
                    <button
                      type="button"
                      disabled={duelBusy}
                      onClick={() => void handleFinishDuel(false)}
                      className="min-h-[40px] rounded-xl border border-white/15 px-3 text-xs text-zinc-300 hover:bg-white/5 cursor-pointer"
                    >
                      Clôturer sans file
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={duelBusy}
                    onClick={() => void clearBarDuel(barId)}
                    className="min-h-[40px] rounded-xl border border-white/15 px-3.5 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
                  >
                    Nouveau duel
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleLaunchDuel(e)} className="mt-4 space-y-3">
              <div>
                <label className="text-xs text-zinc-400">Question affichée</label>
                <input
                  type="text"
                  maxLength={80}
                  value={duelQuestion}
                  onChange={(e) => setDuelQuestion(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white focus:border-red-500 focus:outline-none"
                />
              </div>

              {availableTracks.length >= 2 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs text-zinc-400">Option A</label>
                    <select
                      value={duelTrackAId}
                      onChange={(e) => setDuelTrackAId(e.target.value)}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-black px-2.5 text-xs text-white focus:border-red-500 focus:outline-none"
                    >
                      {availableTracks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title} — {t.artist}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400">Option B</label>
                    <select
                      value={duelTrackBId}
                      onChange={(e) => setDuelTrackBId(e.target.value)}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-black px-2.5 text-xs text-white focus:border-red-500 focus:outline-none"
                    >
                      {availableTracks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title} — {t.artist}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs text-zinc-400">Titre A</label>
                    <input
                      type="text"
                      placeholder="Titre A"
                      value={duelCustomA.title}
                      onChange={(e) => setDuelCustomA({...duelCustomA, title: e.target.value})}
                      className="min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white"
                    />
                    <input
                      type="text"
                      placeholder="Artiste A"
                      value={duelCustomA.artist}
                      onChange={(e) => setDuelCustomA({...duelCustomA, artist: e.target.value})}
                      className="min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs text-zinc-400">Titre B</label>
                    <input
                      type="text"
                      placeholder="Titre B"
                      value={duelCustomB.title}
                      onChange={(e) => setDuelCustomB({...duelCustomB, title: e.target.value})}
                      className="min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white"
                    />
                    <input
                      type="text"
                      placeholder="Artiste B"
                      value={duelCustomB.artist}
                      onChange={(e) => setDuelCustomB({...duelCustomB, artist: e.target.value})}
                      className="min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <select
                  value={duelDurationSec}
                  onChange={(e) => setDuelDurationSec(Number(e.target.value))}
                  className="min-h-[40px] rounded-xl border border-white/15 bg-black px-3 text-xs text-zinc-200"
                >
                  <option value={60}>Durée : 1 min</option>
                  <option value={90}>Durée : 1 min 30</option>
                  <option value={120}>Durée : 2 min</option>
                  <option value={180}>Durée : 3 min</option>
                </select>
                <button
                  type="submit"
                  disabled={duelBusy}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>{duelBusy ? 'Lancement...' : 'Lancer le duel'}</span>
                </button>
              </div>
            </form>
          )}
        </section>

        {/* 2. Passes Coupe-file VIP Comptoir */}
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
          <div className="flex items-center gap-2.5">
            <Ticket className="h-5 w-5 text-amber-400" />
            <h3 className="font-display text-lg font-semibold text-white">
              Coupe-file « Priorité Comptoir »
            </h3>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Remettez un code à 4 caractères au comptoir ou en table VIP pour passer en tête de file.
          </p>

          <form onSubmit={(e) => void handleCreatePass(e)} className="mt-4 flex gap-2">
            <input
              type="text"
              maxLength={40}
              value={passLabel}
              onChange={(e) => setPassLabel(e.target.value)}
              placeholder="Ex : Table 4, Bouteille VIP..."
              className="min-h-[42px] flex-1 rounded-xl border border-white/15 bg-black px-3 text-xs text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={passBusy}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{passBusy ? 'Création...' : 'Créer code'}</span>
            </button>
          </form>

          <div className="mt-4 max-h-56 divide-y divide-white/10 overflow-y-auto rounded-xl border border-white/10 bg-black px-3">
            {priorityPasses.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">
                Aucun code VIP généré pour cette soirée.
              </p>
            ) : (
              priorityPasses.map((pass) => (
                <div
                  key={pass.id}
                  className="flex items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-sm font-bold tracking-widest ${
                          pass.used ? 'text-zinc-500 line-through' : 'text-amber-300'
                        }`}
                      >
                        {pass.code}
                      </span>
                      <span className="truncate text-zinc-300">{pass.label}</span>
                    </div>
                    <p className="text-[11px] text-zinc-500">
                      {pass.used
                        ? `Utilisé par ${pass.usedByName || 'un client'}`
                        : 'Disponible · 1 utilisation'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {!pass.used && (
                      <button
                        type="button"
                        onClick={() => void handleCopyCode(pass.code)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10 cursor-pointer"
                        title="Copier le code"
                      >
                        {copiedCode === pass.code ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void deletePriorityPass({barId, code: pass.code})}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                      title="Supprimer ce code"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

        </section>

        {/* 3. Carte & Promos du bar */}
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Tag className="h-5 w-5 text-red-400" />
              <h3 className="font-display text-lg font-semibold text-white">
                Carte & Promos du bar
              </h3>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={promosEnabled}
                onChange={(e) => setPromosEnabled(e.target.checked)}
                className="h-4 w-4 accent-red-600"
              />
              <span>Visible clients & TV</span>
            </label>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Mettez en avant vos seaux, grillades ou formules du soir en FCFA sur les téléphones et l’écran TV.
          </p>

          <form onSubmit={(e) => void handleSavePromos(e)} className="mt-4 space-y-3">
            <input
              type="text"
              maxLength={80}
              value={promosHeadline}
              onChange={(e) => setPromosHeadline(e.target.value)}
              placeholder="Titre de l’ardoise..."
              className="min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white focus:border-red-500 focus:outline-none"
            />
            <div className="space-y-2">
              {promoItems.map((item, idx) => (
                <div key={item.id} className="grid grid-cols-12 gap-2">
                  <input
                    type="text"
                    maxLength={48}
                    value={item.title}
                    onChange={(e) => {
                      const next = [...promoItems];
                      next[idx] = {...item, title: e.target.value};
                      setPromoItems(next);
                    }}
                    placeholder="Article / Formule"
                    className="col-span-6 min-h-[38px] rounded-lg border border-white/15 bg-black px-2.5 text-xs text-white"
                  />
                  <input
                    type="text"
                    maxLength={24}
                    value={item.price}
                    onChange={(e) => {
                      const next = [...promoItems];
                      next[idx] = {...item, price: e.target.value};
                      setPromoItems(next);
                    }}
                    placeholder="Prix FCFA"
                    className="col-span-4 min-h-[38px] rounded-lg border border-white/15 bg-black px-2.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setPromoItems(promoItems.filter((_, i) => i !== idx))}
                    className="col-span-2 inline-flex min-h-[38px] items-center justify-center rounded-lg border border-white/10 text-zinc-400 hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                    title="Retirer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {promoItems.length < 8 && (
                <button
                  type="button"
                  onClick={() =>
                    setPromoItems([
                      ...promoItems,
                      {id: `p_${Date.now()}`, title: '', price: '', note: ''},
                    ])
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 px-3 text-xs text-zinc-200 hover:bg-white/10 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Ajouter ligne</span>
                </button>
              )}
              <button
                type="submit"
                disabled={promosSaving}
                className="ml-auto min-h-[40px] rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
              >
                {promosSaved ? 'Enregistré' : promosSaving ? 'Envoi...' : 'Publier la carte'}
              </button>
            </div>
          </form>
        </section>

        {/* 4. Ambiance auto par créneaux horaires */}
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Clock className="h-5 w-5 text-red-400" />
              <h3 className="font-display text-lg font-semibold text-white">
                Ambiance par créneaux horaires
              </h3>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={scheduleEnabled}
                onChange={(e) => setScheduleEnabled(e.target.checked)}
                className="h-4 w-4 accent-red-600"
              />
              <span>Activer auto</span>
            </label>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Adapte automatiquement le style musical d’ambiance selon l’heure du service.
            {activeSlotNow && (
              <span className="ml-1 font-semibold text-emerald-400">
                Créneau actif : {activeSlotNow.label}
              </span>
            )}
          </p>

          <form onSubmit={(e) => void handleSaveSchedule(e)} className="mt-4 space-y-2.5">
            {scheduleSlots.map((slot, idx) => (
              <div
                key={slot.id}
                className="rounded-xl border border-white/10 bg-black p-3 text-xs space-y-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={slot.label}
                    onChange={(e) => {
                      const next = [...scheduleSlots];
                      next[idx] = {...slot, label: e.target.value};
                      setScheduleSlots(next);
                    }}
                    className="min-h-[36px] flex-1 rounded-lg border border-white/15 bg-[#0A0A0C] px-2.5 font-medium text-white"
                  />
                  <div className="flex items-center gap-1 font-mono text-zinc-300">
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={slot.startHour}
                      onChange={(e) => {
                        const next = [...scheduleSlots];
                        next[idx] = {...slot, startHour: Number(e.target.value)};
                        setScheduleSlots(next);
                      }}
                      className="min-h-[36px] w-14 rounded-lg border border-white/15 bg-[#0A0A0C] px-2 text-center text-white"
                    />
                    <span>h –</span>
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={slot.endHour}
                      onChange={(e) => {
                        const next = [...scheduleSlots];
                        next[idx] = {...slot, endHour: Number(e.target.value)};
                        setScheduleSlots(next);
                      }}
                      className="min-h-[36px] w-14 rounded-lg border border-white/15 bg-[#0A0A0C] px-2 text-center text-white"
                    />
                    <span>h</span>
                  </div>
                </div>
                <input
                  type="text"
                  value={slot.genres.join(', ')}
                  onChange={(e) => {
                    const next = [...scheduleSlots];
                    next[idx] = {
                      ...slot,
                      genres: e.target.value.split(',').map((g) => g.trim()),
                    };
                    setScheduleSlots(next);
                  }}
                  placeholder="Genres séparés par virgule (ex: Afrobeats, Rumba, Ndombolo)"
                  className="min-h-[36px] w-full rounded-lg border border-white/15 bg-[#0A0A0C] px-2.5 text-zinc-300"
                />
              </div>
            ))}
            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={scheduleSaving}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {scheduleSaved
                    ? 'Créneaux enregistrés'
                    : scheduleSaving
                    ? 'Sauvegarde...'
                    : 'Enregistrer les horaires'}
                </span>
              </button>
            </div>
          </form>
        </section>

        {/* 5. Jeux d'ambiance TV (Blind Test / Sondages) */}
        <RegieQuizCard
          barId={barId}
          ownerUid={bar.ownerUid}
          quiz={quiz}
          nowMs={nowMs}
          onQuizUpdated={onQuizUpdated}
          onError={(msg) => setExtError(msg)}
        />

        {/* 6. Fidélisation & Avis Google */}
        <RegieSocialCard
          barId={barId}
          ownerUid={bar.ownerUid}
          social={social}
          onSocialSaved={onSocialUpdated}
          onError={(msg) => setExtError(msg)}
        />

        {/* 7. Mini-carte du bar & Commande à table */}
        <RegieBarMenuCard
          barId={barId}
          ownerUid={bar.ownerUid}
          menu={menu}
          hasWhatsappPhone={Boolean(bar.configuration.whatsappOrderPhone?.trim())}
          onMenuSaved={onMenuUpdated}
          onError={(msg) => setExtError(msg)}
        />

        {/* 8. Mode Secours TV anti-coupure Régie */}
        <RegieTvBackupCard
          barId={barId}
          ownerUid={bar.ownerUid}
          tvBackup={tvBackup}
          onTvBackupSaved={onTvBackupUpdated}
          onError={(msg) => setExtError(msg)}
        />
      </div>
    </div>
  );
};
