import {
  Check,
  Copy,
  HardDrive,
  KeyRound,
  Megaphone,
  MonitorPlay,
  QrCode,
  RotateCcw,
  ShieldBan,
  Sliders,
  Volume2,
  Wifi,
  Youtube,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {getPublicClientUrl, getPublicTvUrl} from '../../services/mizikiEngine';
import {BarConfiguration} from '../../types/miziki';

interface RegieSettingsSectionProps {
  barId: string;
  barNameDraft: string;
  configDraft: BarConfiguration;
  savedNotice: boolean;
  storedAudioCount: number;
  localLibraryCount: number;
  firebaseOnline: boolean;
  syncConnected: boolean;
  isPasswordUser?: boolean;
  onBarNameChange: (name: string) => void;
  onConfigChange: (config: BarConfiguration) => void;
  onSaveSettings: (e: React.FormEvent) => Promise<void>;
  onResetDefaults: () => void;
  onOpenQR: () => void;
  onOpenTV: () => void;
  onOpenChangePassword?: () => void;
}

interface HealthSummary {
  youtubeConfigured?: boolean;
  quotaUsedToday?: number;
  quotaLimit?: number;
}

interface SwitchRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  dangerWhenActive?: boolean;
}

const SwitchRow: React.FC<SwitchRowProps> = ({
  label,
  description,
  checked,
  onChange,
  dangerWhenActive = false,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/10 bg-black/70 px-4 py-3 text-left transition-colors hover:border-white/20"
  >
    <div className="min-w-0">
      <p className="text-sm font-medium text-white">{label}</p>
      <p className="mt-0.5 text-xs text-zinc-400">{description}</p>
    </div>
    <span
      aria-hidden="true"
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
        checked
          ? dangerWhenActive
            ? 'border-red-500 bg-red-600'
            : 'border-emerald-500/60 bg-emerald-600'
          : 'border-white/15 bg-zinc-800'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </span>
  </button>
);

export const RegieSettingsSection: React.FC<RegieSettingsSectionProps> = ({
  barId,
  barNameDraft,
  configDraft,
  savedNotice,
  storedAudioCount,
  localLibraryCount,
  firebaseOnline,
  syncConnected,
  isPasswordUser = false,
  onBarNameChange,
  onConfigChange,
  onSaveSettings,
  onResetDefaults,
  onOpenQR,
  onOpenTV,
  onOpenChangePassword,
}) => {
  const [copiedTarget, setCopiedTarget] = useState<'client' | 'tv' | null>(null);
  const [health, setHealth] = useState<HealthSummary | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HealthSummary | null) => {
        if (active && data) {
          setHealth(data);
        }
      })
      .catch(() => {
        // Silent fallback when running without backend route
      });
    return () => {
      active = false;
    };
  }, []);

  const clientUrl = getPublicClientUrl(barId);
  const tvUrl = getPublicTvUrl(barId);

  const handleCopy = (target: 'client' | 'tv', text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedTarget(target);
    setTimeout(() => setCopiedTarget(null), 1800);
  };

  return (
    <form onSubmit={(e) => void onSaveSettings(e)} className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="font-display text-xl font-bold text-white">
            Partie technique & Réglages
          </h3>
          <p className="mt-1 text-xs text-zinc-400">
            Réglez le fonctionnement de votre salle, les liens d’accès et vérifiez l’état du système.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDefaults}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/10 hover:text-white cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Réglages par défaut</span>
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. Identité & Accès */}
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 sm:p-6">
          <h4 className="font-display text-base font-semibold text-white">
            1. Nom de la salle & Liens d’accès
          </h4>
          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300">
                Nom affiché aux clients et sur la TV
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={barNameDraft}
                onChange={(e) => onBarNameChange(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400">
                Identifiant technique de la salle
              </label>
              <div className="mt-1.5 flex min-h-[44px] items-center justify-between rounded-xl border border-white/10 bg-black/60 px-3.5 py-2 font-mono text-xs text-zinc-300">
                <span className="truncate">{barId}</span>
                <span className="shrink-0 text-[11px] text-zinc-500">Salle unique</span>
              </div>
            </div>

            <div>
              <label
                htmlFor="whatsapp-order-phone"
                className="block text-xs font-medium text-zinc-300"
              >
                Numéro WhatsApp serveur / commandes (optionnel)
              </label>
              <input
                id="whatsapp-order-phone"
                type="tel"
                maxLength={24}
                value={configDraft.whatsappOrderPhone || ''}
                onChange={(e) =>
                  onConfigChange({...configDraft, whatsappOrderPhone: e.target.value})
                }
                placeholder="Ex : +241 06 12 34 56"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-zinc-500">
                Permet aux clients d’appeler un serveur ou de commander depuis leur table en 1 clic.
              </p>
            </div>

            <div className="rounded-xl border border-emerald-500/25 bg-black/70 p-3.5 space-y-3">
              <SwitchRow
                label="Pass Habitué gratuit par fidélité"
                description="Débloque gratuitement la priorité en file dès qu’un client atteint le seuil de participations (soirées connectées + titres joués)."
                checked={configDraft.loyaltyVipEnabled !== false}
                onChange={(next) =>
                  onConfigChange({...configDraft, loyaltyVipEnabled: next})
                }
              />

              {configDraft.loyaltyVipEnabled !== false && (
                <div className="px-1 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="loyalty-threshold-input"
                      className="font-medium text-zinc-300"
                    >
                      Seuil pour débloquer le Pass Habitué (2 à 30)
                    </label>
                    <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                      {configDraft.loyaltyVipThreshold ?? 5} participations
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      id="loyalty-threshold-input"
                      type="number"
                      min={2}
                      max={30}
                      value={configDraft.loyaltyVipThreshold ?? 5}
                      onChange={(e) =>
                        onConfigChange({
                          ...configDraft,
                          loyaltyVipThreshold: Number(e.target.value),
                        })
                      }
                      className="min-h-[42px] w-24 rounded-xl border border-white/15 bg-black px-3 font-mono text-sm text-white tabular-nums focus:border-emerald-400 focus:outline-none"
                    />
                    {[3, 5, 8, 10].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          onConfigChange({...configDraft, loyaltyVipThreshold: val})
                        }
                        className={`min-h-[38px] rounded-lg px-2.5 text-xs font-medium cursor-pointer tabular-nums ${
                          (configDraft.loyaltyVipThreshold ?? 5) === val
                            ? 'bg-emerald-600 text-white'
                            : 'border border-white/10 bg-black text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        {val} fois
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-amber-400/45 bg-amber-950/20 p-3">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <span className="inline-flex items-center gap-1.5">
                  <MonitorPlay className="h-3.5 w-3.5" />
                  <span>Adresse complète Écran TV</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('tv', tvUrl)}
                  className="font-semibold normal-case text-amber-200 hover:text-white cursor-pointer"
                >
                  {copiedTarget === 'tv' ? 'Copié ✓' : 'Copier'}
                </button>
              </div>
              <p className="mt-1.5 select-all break-all rounded-lg border border-amber-400/20 bg-black/80 px-2.5 py-2 font-mono text-xs font-semibold text-amber-200">
                {tvUrl}
              </p>
            </div>

            <div className="grid gap-2.5 pt-1 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleCopy('client', clientUrl)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-black px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/40 hover:text-white cursor-pointer"
              >
                {copiedTarget === 'client' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Lien client copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-red-400" />
                    <span>Copier le lien Client</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleCopy('tv', tvUrl)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-black px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/40 hover:text-white cursor-pointer"
              >
                {copiedTarget === 'tv' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Lien TV copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-red-400" />
                    <span>Copier le lien TV</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onOpenQR}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-red-500/35 bg-red-600/10 px-3.5 py-2 text-xs font-semibold text-red-300 hover:bg-red-600/20 cursor-pointer"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Afficher le QR Code</span>
              </button>

              <button
                type="button"
                onClick={onOpenTV}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10 cursor-pointer"
              >
                <MonitorPlay className="h-3.5 w-3.5 text-red-400" />
                <span>Lancer l’Écran TV</span>
              </button>
            </div>
          </div>
        </section>

        {/* 2. Règles de passage */}
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-red-400" />
            <h4 className="font-display text-base font-semibold text-white">
              2. Règles de passage & File d’attente
            </h4>
          </div>

          <div className="mt-4 space-y-4">
            <SwitchRow
              label="File ouverte aux clients"
              description="Quand c’est activé, tout le monde peut proposer une musique."
              checked={configDraft.queueOpen}
              onChange={(next) => onConfigChange({...configDraft, queueOpen: next})}
            />

            <SwitchRow
              label="Validation automatique des demandes"
              description="Ajoute directement les titres autorisés en file d’attente dès que la Régie est ouverte."
              checked={Boolean(configDraft.autoAcceptRequests)}
              onChange={(next) => onConfigChange({...configDraft, autoAcceptRequests: next})}
            />

            <div>
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-zinc-300">
                  Temps max par musique (30 à 600 sec)
                </label>
                <span className="font-mono text-red-400 tabular-nums">
                  {configDraft.maxTrackDurationSec} s
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={30}
                  max={600}
                  value={configDraft.maxTrackDurationSec}
                  onChange={(e) =>
                    onConfigChange({
                      ...configDraft,
                      maxTrackDurationSec: Number(e.target.value),
                    })
                  }
                  className="min-h-[44px] w-28 rounded-xl border border-white/15 bg-black px-3 py-2 font-mono text-sm text-white"
                />
                {[60, 120, 180, 300].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() =>
                      onConfigChange({...configDraft, maxTrackDurationSec: sec})
                    }
                    className={`min-h-[38px] rounded-lg px-2.5 text-xs font-medium cursor-pointer ${
                      configDraft.maxTrackDurationSec === sec
                        ? 'bg-red-600 text-white'
                        : 'border border-white/10 bg-black text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {sec / 60} min
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-zinc-300">
                  Pause entre deux choix par client (0 à 3600 sec)
                </label>
                <span className="font-mono text-red-400 tabular-nums">
                  {configDraft.cooldownSec} s
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={3600}
                  value={configDraft.cooldownSec}
                  onChange={(e) =>
                    onConfigChange({...configDraft, cooldownSec: Number(e.target.value)})
                  }
                  className="min-h-[44px] w-28 rounded-xl border border-white/15 bg-black px-3 py-2 font-mono text-sm text-white"
                />
                {[
                  {val: 0, label: 'Aucune'},
                  {val: 60, label: '1 min'},
                  {val: 180, label: '3 min'},
                  {val: 300, label: '5 min'},
                ].map((preset) => (
                  <button
                    key={preset.val}
                    type="button"
                    onClick={() =>
                      onConfigChange({...configDraft, cooldownSec: preset.val})
                    }
                    className={`min-h-[38px] rounded-lg px-2.5 text-xs font-medium cursor-pointer ${
                      configDraft.cooldownSec === preset.val
                        ? 'bg-red-600 text-white'
                        : 'border border-white/10 bg-black text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-zinc-300">
                  Nombre max de titres en attente (1 à 50)
                </label>
                <span className="font-mono text-red-400 tabular-nums">
                  {configDraft.maxQueueLength}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={configDraft.maxQueueLength}
                  onChange={(e) =>
                    onConfigChange({...configDraft, maxQueueLength: Number(e.target.value)})
                  }
                  className="min-h-[44px] w-28 rounded-xl border border-white/15 bg-black px-3 py-2 font-mono text-sm text-white"
                />
                {[10, 15, 25, 50].map((len) => (
                  <button
                    key={len}
                    type="button"
                    onClick={() =>
                      onConfigChange({...configDraft, maxQueueLength: len})
                    }
                    className={`min-h-[38px] rounded-lg px-2.5 text-xs font-medium cursor-pointer ${
                      configDraft.maxQueueLength === len
                        ? 'bg-red-600 text-white'
                        : 'border border-white/10 bg-black text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {len}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="blocked-keywords-input"
                  className="inline-flex items-center gap-1.5 font-medium text-zinc-300"
                >
                  <ShieldBan className="h-3.5 w-3.5 text-red-400" />
                  <span>Mots ou artistes bloqués (séparés par des virgules)</span>
                </label>
                <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                  {(configDraft.blockedKeywordsText || '').length}/500
                </span>
              </div>
              <textarea
                id="blocked-keywords-input"
                rows={2}
                maxLength={500}
                value={configDraft.blockedKeywordsText || ''}
                onChange={(e) =>
                  onConfigChange({...configDraft, blockedKeywordsText: e.target.value})
                }
                placeholder="Ex : insulte, remix lent, artiste X..."
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* 3. Audio, Sources & Diffusion */}
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-red-400" />
            <h4 className="font-display text-base font-semibold text-white">
              3. Son, Sources & Diffusion
            </h4>
          </div>

          <div className="mt-4 space-y-3.5">
            <div className="rounded-xl border border-white/10 bg-black/70 px-4 py-3.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-white">Volume de la salle</span>
                <span className="font-mono font-semibold text-red-400 tabular-nums">
                  {configDraft.volume}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={configDraft.volume}
                onChange={(e) =>
                  onConfigChange({...configDraft, volume: Number(e.target.value)})
                }
                className="mt-3 w-full accent-red-600 cursor-pointer"
              />
            </div>

            <SwitchRow
              label="Autoriser YouTube"
              description="Les clients peuvent chercher et demander des clips YouTube."
              checked={configDraft.youtubeEnabled}
              onChange={(next) => onConfigChange({...configDraft, youtubeEnabled: next})}
            />

            <SwitchRow
              label="Musique d’ambiance automatique"
              description="Joue vos titres d’ambiance dès que la file d’attente est vide."
              checked={configDraft.ambientEnabled}
              onChange={(next) => onConfigChange({...configDraft, ambientEnabled: next})}
            />

            <SwitchRow
              label="Fondu enchaîné sur les musiques locales"
              description="Enchaîne en douceur le début et la fin des morceaux audio importés."
              checked={configDraft.crossfadeEnabled !== false}
              onChange={(next) => onConfigChange({...configDraft, crossfadeEnabled: next})}
            />

            <SwitchRow
              label="Pause générale de la salle"
              description="Met en pause la musique et fige le chrono partout."
              checked={configDraft.globalPaused}
              onChange={(next) => onConfigChange({...configDraft, globalPaused: next})}
              dangerWhenActive
            />

            <div className="rounded-xl border border-white/10 bg-black/70 px-4 py-3.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="tv-announcement-input"
                  className="inline-flex items-center gap-1.5 font-medium text-white"
                >
                  <Megaphone className="h-3.5 w-3.5 text-red-400" />
                  <span>Annonce en direct sur l’Écran TV</span>
                </label>
                <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                  {(configDraft.tvAnnouncement || '').length}/140
                </span>
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  id="tv-announcement-input"
                  type="text"
                  maxLength={140}
                  value={configDraft.tvAnnouncement || ''}
                  onChange={(e) =>
                    onConfigChange({...configDraft, tvAnnouncement: e.target.value})
                  }
                  placeholder="Ex : Happy Hour jusqu'à 22h ! -20% sur les cocktails"
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
                />
                {Boolean(configDraft.tvAnnouncement) && (
                  <button
                    type="button"
                    onClick={() => onConfigChange({...configDraft, tvAnnouncement: ''})}
                    className="min-h-[44px] shrink-0 rounded-xl border border-white/15 px-3 text-xs text-zinc-300 hover:bg-white/10 whitespace-nowrap cursor-pointer"
                  >
                    Effacer
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Diagnostic technique en direct */}
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 sm:p-6">
          <h4 className="font-display text-base font-semibold text-white">
            4. État technique de la salle
          </h4>
          <p className="mt-1 text-xs text-zinc-400">
            Vérification en direct des connexions et fichiers disponibles sur cet appareil.
          </p>

          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/70 px-4 py-3 text-sm">
              <span className="flex items-center gap-2.5 text-zinc-300">
                <Wifi className="h-4 w-4 text-red-400" />
                <span>Synchronisation temps réel</span>
              </span>
              <span
                className={`font-medium ${
                  firebaseOnline && syncConnected ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {firebaseOnline && syncConnected ? 'Connectée' : 'Hors ligne'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/70 px-4 py-3 text-sm">
              <span className="flex items-center gap-2.5 text-zinc-300">
                <HardDrive className="h-4 w-4 text-red-400" />
                <span>Musiques prêtes sur cet appareil</span>
              </span>
              <span className="font-mono font-semibold text-white tabular-nums">
                {storedAudioCount} / {localLibraryCount}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/70 px-4 py-3 text-sm">
              <span className="flex items-center gap-2.5 text-zinc-300">
                <Youtube className="h-4 w-4 text-red-400" />
                <span>Recherche YouTube</span>
              </span>
              <span className="font-mono text-xs text-zinc-300 tabular-nums">
                {health
                  ? health.youtubeConfigured
                    ? `Active (${health.quotaUsedToday ?? 0}/${health.quotaLimit ?? 100})`
                    : 'Non configurée'
                  : configDraft.youtubeEnabled
                  ? 'Activée'
                  : 'Désactivée'}
              </span>
            </div>

            {isPasswordUser && onOpenChangePassword && (
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/70 px-4 py-3 text-sm">
                <span className="flex items-center gap-2.5 text-zinc-300">
                  <KeyRound className="h-4 w-4 text-red-400" />
                  <span>Sécurité du compte</span>
                </span>
                <button
                  type="button"
                  onClick={onOpenChangePassword}
                  className="min-h-[40px] rounded-lg border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-white hover:bg-white/10 whitespace-nowrap cursor-pointer"
                >
                  Changer mon mot de passe
                </button>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="submit"
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-500 sm:w-auto cursor-pointer whitespace-nowrap"
            >
              Enregistrer les réglages
            </button>
            {savedNotice && (
              <span className="text-center text-xs font-medium text-emerald-400 sm:text-left">
                Réglages enregistrés et appliqués en direct.
              </span>
            )}
          </div>
        </section>
      </div>
    </form>
  );
};
