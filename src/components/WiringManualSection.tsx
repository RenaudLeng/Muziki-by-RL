import {
  AlertTriangle,
  Cable,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  Wifi,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {
  WiringOptionHdmiScene,
  WiringOptionWifiScene,
  WiringOverviewScene,
} from './WiringManualScenes';

type SetupOption = 'hdmi' | 'wifi';

const OVERVIEW_STEPS = [
  {
    id: 0,
    label: '01. Téléphones clients',
    detail:
      'Scannent le QR Code, choisissent un titre et votent. Aucun son ne sort des téléphones.',
  },
  {
    id: 1,
    label: '02. Appareil Régie DJ',
    detail:
      'PC ou tablette du bar relié à l’enceinte. Lit vos MP3 locaux et le son YouTube.',
  },
  {
    id: 2,
    label: '03. Écran TV + Enceinte',
    detail:
      'L’enceinte reçoit le son de la Régie. La TV affiche la salle en direct avec son coupé.',
  },
];

interface WiringManualSectionProps {
  expanded?: boolean;
  onToggleExpanded?: () => void;
}

export const WiringManualSection: React.FC<WiringManualSectionProps> = ({
  expanded: controlledExpanded,
  onToggleExpanded,
}) => {
  const [internalExpanded, setInternalExpanded] = useState(false);
  const isExpanded = controlledExpanded ?? internalExpanded;
  const handleToggle = () => {
    if (onToggleExpanded) {
      onToggleExpanded();
    } else {
      setInternalExpanded((v) => !v);
    }
  };

  const [setupOption, setSetupOption] = useState<SetupOption>('hdmi');
  const [autoRotate, setAutoRotate] = useState(true);
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    if (!isExpanded || !autoRotate) return;
    const timer = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % OVERVIEW_STEPS.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [isExpanded, autoRotate]);

  return (
    <div id="manuel-branchements" className="mt-10 border-t border-white/10 pt-8 sm:mt-12 sm:pt-10">
      <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-red-500">
            Guide pratique · Brancher votre TV et enceinte Bluetooth
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-white sm:text-xl text-balance">
            Comment relier votre poste Régie, la télévision et la sono du bar
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            Seule la <strong className="text-zinc-200">Régie DJ</strong> envoie la musique vers l’enceinte ; l’Écran TV reste synchronisé avec le son coupé.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isExpanded && (
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-black px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/40 hover:text-white whitespace-nowrap cursor-pointer"
            >
              {autoRotate ? (
                <>
                  <Pause className="h-3.5 w-3.5 text-red-400" />
                  <span>Pause visite</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 text-red-400" />
                  <span>Relancer</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleToggle}
            aria-expanded={isExpanded}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-red-500/50 hover:bg-white/10 whitespace-nowrap cursor-pointer"
          >
            <span>{isExpanded ? 'Masquer le guide' : 'Voir le guide illustré'}</span>
            {isExpanded ? (
              <ChevronUp className="h-4 w-4 text-red-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-red-400" />
            )}
          </button>
        </div>
      </div>

      {isExpanded && (
        <>

      {/* 1. Big Picture Overview Diagram with Step Rotation */}
      <div className="mt-6">
        <WiringOverviewScene activeStep={activeStep} />
        <div className="mt-4 grid gap-3 border-t border-white/10 pt-4 text-xs sm:grid-cols-3">
          {OVERVIEW_STEPS.map((step) => {
            const isActive = activeStep === step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => {
                  setAutoRotate(false);
                  setActiveStep(step.id);
                }}
                className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'border-red-500/60 bg-red-950/20 text-white'
                    : 'border-white/10 bg-[#0A0A0C] text-zinc-300 hover:border-white/25'
                }`}
              >
                <p className={`font-semibold ${isActive ? 'text-red-400' : 'text-white'}`}>
                  {step.label}
                </p>
                <p className="mt-1 leading-relaxed text-zinc-400">{step.detail}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Interactive Option Selector: HDMI vs Wi-Fi Smart TV */}
      <div className="mt-8 rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="font-display text-lg font-bold text-white">
              Choisissez votre installation en salle
            </h4>
            <p className="mt-0.5 text-xs text-zinc-400">
              Sélectionnez le montage qui correspond à vos câbles et à votre télévision.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-1 rounded-xl border border-white/10 bg-black p-1 sm:inline-grid sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setSetupOption('hdmi')}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                setupOption === 'hdmi'
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Cable className="h-4 w-4 shrink-0" />
              <span>Option A · PC + HDMI (Recommandée)</span>
            </button>
            <button
              type="button"
              onClick={() => setSetupOption('wifi')}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                setupOption === 'wifi'
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Wifi className="h-4 w-4 shrink-0" />
              <span>Option B · Sans câble (Smart TV Wi-Fi)</span>
            </button>
          </div>
        </div>

        <div className="mt-5">
          {setupOption === 'hdmi' ? (
            <div className="space-y-5">
              <WiringOptionHdmiScene />
              <div className="grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-3">
                <div>
                  <p className="text-xs font-bold text-red-400 tabular-nums">Étape 01</p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    Reliez le PC à l’enceinte
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    Connectez votre PC portable du comptoir à l’enceinte en Bluetooth (ou câble Jack / RCA pour zéro coupure).
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-red-400 tabular-nums">Étape 02</p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    Branchez le câble HDMI à la TV
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    Choisissez « Étendre l’affichage » sur le PC : vous gardez la Régie sur le PC et la TV sert de 2e écran.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-red-400 tabular-nums">Étape 03</p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    Ouvrez l’Écran TV en grand
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    Cliquez sur « Écran TV », glissez la fenêtre sur la télé et passez en plein écran. Zéro décalage son et vidéo.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <WiringOptionWifiScene />
              <div className="grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-3">
                <div>
                  <p className="text-xs font-bold text-red-400 tabular-nums">Étape 01</p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    Enceinte sur la Régie DJ
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    Appairez l’enceinte Bluetooth à l’appareil qui ouvre la Régie DJ (PC, tablette ou téléphone du bar) et laissez son écran allumé.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-red-400 tabular-nums">Étape 02</p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    Ouvrez le lien TV sur la Smart TV
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    Dans le navigateur de la Smart TV, ouvrez le lien « Écran TV » copié depuis Technique & Réglages.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-red-400 tabular-nums">Étape 03</p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    Laissez le son TV coupé
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    Le son sort déjà de l’enceinte Bluetooth. Note : sur YouTube sans câble HDMI, l’image TV peut avoir 1 à 2 s d’écart avec le son.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Do's and Don'ts Checklist */}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-emerald-500/25 bg-[#0A0A0C] p-5">
          <div className="flex items-center gap-2 text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <h4 className="font-display text-sm font-bold text-white">
              Bonnes pratiques avant d’ouvrir
            </h4>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-300">
            <li>· Testez un morceau 2 minutes avant l’arrivée des clients pour vérifier le volume.</li>
            <li>· Posez l’affiche QR Code imprimée sur chaque table et au comptoir.</li>
            <li>· Utilisez de préférence un PC branché sur secteur pour la Régie DJ.</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-red-500/25 bg-[#0A0A0C] p-5">
          <div className="flex items-center gap-2 text-red-400">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <h4 className="font-display text-sm font-bold text-white">
              Erreurs à éviter
            </h4>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-300">
            <li>· Ne connectez pas l’enceinte Bluetooth à la TV si vous jouez vos propres MP3 : vos fichiers restent sur l’appareil Régie.</li>
            <li>· Ne mettez pas en veille le téléphone ou la tablette qui tient la Régie DJ, sinon le son se coupe.</li>
            <li>· N’activez pas le son sur la TV en même temps que l’enceinte pour éviter tout écho.</li>
          </ul>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
