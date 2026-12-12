import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  LayoutGrid,
  Printer,
  QrCode,
  X,
} from 'lucide-react';
import {QRCodeSVG} from 'qrcode.react';
import React, {useMemo, useState} from 'react';
import {
  getPublicAppOrigin,
  getPublicAppOriginOverride,
  getPublicClientUrl,
  isPrivateDevOrigin,
  setPublicAppOriginOverride,
} from '../services/mizikiEngine';
import {BrandMark} from './BrandMark';
import {ShareDropdown} from './SocialAndShare';

interface QRCodeModalProps {
  barId: string;
  barName: string;
  barLogoUrl?: string;
  onClose: () => void;
}

const BATCH_PRESETS = [
  {
    label: 'Tables 1–6',
    value: 'Table 1, Table 2, Table 3, Table 4, Table 5, Table 6',
  },
  {
    label: 'VIP + Terrasse',
    value: 'VIP 1, VIP 2, VIP 3, Terrasse 1, Terrasse 2, Comptoir',
  },
  {
    label: 'Tables 7–12',
    value: 'Table 7, Table 8, Table 9, Table 10, Table 11, Table 12',
  },
];

export const QRCodeModal: React.FC<QRCodeModalProps> = ({
  barId,
  barName,
  barLogoUrl,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'poster' | 'batch' | 'quick'>('poster');
  const [tableLabel, setTableLabel] = useState('Table 1');
  const [batchTablesDraft, setBatchTablesDraft] = useState(
    'Table 1, Table 2, Table 3, VIP 1, VIP 2, Terrasse'
  );
  const [customOriginDraft, setCustomOriginDraft] = useState(() => getPublicAppOriginOverride());
  const [showOriginEditor, setShowOriginEditor] = useState(false);
  const [originVersion, setOriginVersion] = useState(0);
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);

  const cleanTableLabel = tableLabel.trim().slice(0, 24);
  void originVersion;
  const activePublicOrigin = getPublicAppOrigin();
  const isPrivatePreview = isPrivateDevOrigin();
  const clientUrl = getPublicClientUrl(barId, cleanTableLabel);
  const activeBarLogo = !logoLoadFailed && barLogoUrl ? barLogoUrl : '';

  const batchTables = useMemo(() => {
    const rawItems = batchTablesDraft
      .split(/[,;\n]+/)
      .map((item) => item.trim().slice(0, 24))
      .filter(Boolean);
    const unique: string[] = [];
    const seen = new Set<string>();
    for (const label of rawItems) {
      const key = label.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(label);
      }
      if (unique.length >= 16) break;
    }
    return unique.length > 0 ? unique : ['Table 1'];
  }, [batchTablesDraft]);

  const handleSaveOrigin = () => {
    const saved = setPublicAppOriginOverride(customOriginDraft);
    setCustomOriginDraft(saved);
    setOriginVersion((v) => v + 1);
    setShowOriginEditor(false);
  };

  const handleResetOrigin = () => {
    setPublicAppOriginOverride('');
    setCustomOriginDraft('');
    setOriginVersion((v) => v + 1);
    setShowOriginEditor(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(clientUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const renderVenueLogo = (compact = false) => {
    if (activeBarLogo) {
      return (
        <img
          src={activeBarLogo}
          alt={barName}
          referrerPolicy="no-referrer"
          onError={() => setLogoLoadFailed(true)}
          className={`${
            compact ? 'h-10 w-10 rounded-lg' : 'h-12 w-12 rounded-xl'
          } shrink-0 border border-white/15 bg-black object-contain p-0.5 print:border-zinc-300 print:bg-white`}
        />
      );
    }
    return <BrandMark size="sm" className={compact ? '!h-10 !w-10 !rounded-lg' : ''} />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm print:static print:block print:bg-white print:p-0">
      <div
        className={`max-h-[92vh] w-full ${
          viewMode === 'batch' ? 'max-w-2xl' : 'max-w-md'
        } overflow-y-auto rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 shadow-2xl sm:p-6 print:max-h-none print:max-w-none print:overflow-visible print:border-none print:bg-white print:p-0 print:shadow-none`}
      >
        <div className="flex items-center justify-between gap-3 print:hidden">
          <div className="flex min-w-0 items-center gap-3">
            {renderVenueLogo(true)}
            <div className="min-w-0">
              <h3 className="font-display text-base font-semibold text-white">
                Chevalets & QR Codes par table
              </h3>
              <p className="truncate text-xs text-zinc-400">{barName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-white cursor-pointer"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isPrivatePreview && (
          <div className="mt-3 rounded-xl border border-amber-500/35 bg-amber-950/30 p-3 text-xs text-amber-100 print:hidden">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div className="min-w-0 space-y-1">
                <p className="font-semibold text-amber-200">
                  Lien public configuré pour éviter l’erreur 403
                </p>
                <p className="text-[11px] leading-relaxed text-amber-100/85">
                  L’adresse de prévisualisation (<span className="font-mono">ais-dev</span>) est privée et renvoie{' '}
                  <strong>403</strong> sur téléphone. Ce QR Code utilise automatiquement l’adresse publique (
                  <span className="font-mono break-all">{activePublicOrigin}</span>). Activez le partage public ou définissez votre domaine déployé.
                </p>
                <button
                  type="button"
                  onClick={() => setShowOriginEditor((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 underline-offset-2 hover:underline cursor-pointer"
                >
                  <Globe className="h-3 w-3" />
                  <span>{showOriginEditor ? 'Masquer le domaine' : 'Modifier le domaine du QR Code'}</span>
                </button>
              </div>
            </div>

            {showOriginEditor && (
              <div className="mt-2.5 space-y-2 border-t border-amber-500/20 pt-2.5">
                <input
                  type="url"
                  value={customOriginDraft}
                  onChange={(e) => setCustomOriginDraft(e.target.value)}
                  placeholder="https://votre-app.web.app"
                  className="min-h-[36px] w-full rounded-lg border border-white/15 bg-black px-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveOrigin}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-semibold text-black hover:bg-amber-400 cursor-pointer"
                  >
                    Appliquer
                  </button>
                  <button
                    type="button"
                    onClick={handleResetOrigin}
                    className="rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-zinc-200 hover:bg-white/10 cursor-pointer"
                  >
                    Automatique
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Mode Switch & Table Input */}
        <div className="mt-4 space-y-3 print:hidden">
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-black p-1">
            <button
              type="button"
              onClick={() => setViewMode('poster')}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'poster'
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Chevalet 1 table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('batch')}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'batch'
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Lot multi-tables</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('quick')}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'quick'
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <QrCode className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Aperçu simple</span>
            </button>
          </div>

          {viewMode === 'poster' && (
            <div>
              <label
                htmlFor="qr-table-label"
                className="block text-[11px] font-medium text-zinc-400"
              >
                Numéro de table ou zone à afficher (encodé dans le QR Code)
              </label>
              <input
                id="qr-table-label"
                type="text"
                maxLength={24}
                value={tableLabel}
                onChange={(e) => setTableLabel(e.target.value)}
                placeholder="Ex : Table 4, VIP 2, Terrasse..."
                className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {['Table 1', 'Table 2', 'VIP 1', 'VIP 2', 'Terrasse', 'Comptoir'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTableLabel(preset)}
                    className={`min-h-[32px] rounded-lg border px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      cleanTableLabel === preset
                        ? 'border-red-500 bg-red-600/20 text-red-200'
                        : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          )}

          {viewMode === 'batch' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="qr-batch-tables"
                  className="text-[11px] font-medium text-zinc-400"
                >
                  Liste des tables à imprimer (séparées par des virgules, max 16)
                </label>
                <span className="text-[11px] font-semibold text-zinc-300">
                  {batchTables.length} chevalet{batchTables.length > 1 ? 's' : ''}
                </span>
              </div>
              <textarea
                id="qr-batch-tables"
                rows={2}
                value={batchTablesDraft}
                onChange={(e) => setBatchTablesDraft(e.target.value)}
                placeholder="Table 1, Table 2, VIP 1, Terrasse..."
                className="w-full rounded-xl border border-white/15 bg-black px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5">
                {BATCH_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setBatchTablesDraft(preset.value)}
                    className="min-h-[32px] rounded-lg border border-white/10 bg-white/5 px-2.5 text-[11px] font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Printable Output */}
        {viewMode === 'batch' ? (
          <div
            id="rl-qr-print-poster"
            className="rl-qr-batch-sheet mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 print:mt-0 print:grid-cols-2 print:gap-4"
          >
            {batchTables.map((itemTable) => {
              const tableUrl = getPublicClientUrl(barId, itemTable);
              return (
                <div
                  key={itemTable}
                  className="rl-qr-batch-card overflow-hidden rounded-2xl border-2 border-zinc-200 bg-white text-black print:border-zinc-800"
                >
                  <div className="flex items-center justify-between gap-2.5 border-b-2 border-red-600 bg-black px-4 py-2.5 print:border-black print:bg-white">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {renderVenueLogo(true)}
                      <span className="truncate font-script text-xl leading-none text-sky-400 print:text-sky-700">
                        {barName}
                      </span>
                    </div>
                    <span className="shrink-0 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-white print:bg-black print:text-white">
                      {itemTable}
                    </span>
                  </div>
                  <div className="flex flex-col items-center px-4 py-4 text-center">
                    <p className="font-display text-sm font-extrabold text-black">
                      Musique & Carte du bar
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-600">
                      Scannez depuis {itemTable}
                    </p>
                    <div className="mt-2.5 rounded-xl border border-zinc-200 bg-white p-2.5">
                      <QRCodeSVG
                        value={tableUrl}
                        size={146}
                        bgColor="#FFFFFF"
                        fgColor="#000000"
                        level="M"
                      />
                    </div>
                    <p className="mt-2 text-[10px] font-medium text-zinc-500">
                      Proposez vos sons · Commandez à table · Sans appli
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            id="rl-qr-print-poster"
            className="mt-4 overflow-hidden rounded-2xl border border-red-600/35 bg-white text-black"
          >
            <div className="flex items-center justify-between gap-3 border-b-2 border-red-600 bg-black px-5 py-3 print:border-black print:bg-white">
              <div className="flex min-w-0 items-center gap-3">
                {renderVenueLogo(false)}
                <p className="truncate font-script text-2xl leading-none text-sky-400 print:text-sky-700">
                  {barName}
                </p>
              </div>
              {cleanTableLabel && (
                <span className="shrink-0 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-white print:bg-black print:text-white">
                  {cleanTableLabel}
                </span>
              )}
            </div>

            <div className="flex flex-col items-center px-5 py-5 text-center">
              <p
                className={
                  viewMode === 'poster'
                    ? 'font-display text-lg font-extrabold tracking-tight text-black'
                    : 'hidden print:block font-display text-lg font-extrabold tracking-tight text-black'
                }
              >
                Choisissez la musique & la carte !
              </p>
              <p
                className={
                  viewMode === 'poster'
                    ? 'mt-0.5 text-xs text-zinc-600'
                    : 'hidden print:block mt-0.5 text-xs text-zinc-600'
                }
              >
                Scannez ce code avec votre téléphone{cleanTableLabel ? ` · ${cleanTableLabel}` : ''}
              </p>

              <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-3">
                <QRCodeSVG
                  value={clientUrl}
                  size={196}
                  bgColor="#FFFFFF"
                  fgColor="#000000"
                  level="M"
                />
              </div>

              {viewMode === 'quick' && (
                <div className="mt-3 print:hidden">
                  <p className="font-display text-sm font-bold tracking-tight text-black">
                    Scannez pour proposer votre titre
                  </p>
                  <p className="text-[11px] text-zinc-600">Sans application à installer</p>
                </div>
              )}

              <div
                className={
                  viewMode === 'poster'
                    ? 'mt-4 w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-left'
                    : 'hidden print:block mt-4 w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-left'
                }
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-red-600">
                  Mode d’emploi
                </p>
                <ol className="mt-1.5 space-y-1 text-xs text-zinc-800">
                  <li>
                    <strong className="font-semibold text-black">1.</strong> Ouvrez l’appareil photo et
                    scannez ce QR Code.
                  </li>
                  <li>
                    <strong className="font-semibold text-black">2.</strong> Indiquez votre prénom
                    (votre table est déjà reconnue).
                  </li>
                  <li>
                    <strong className="font-semibold text-black">3.</strong> Proposez vos sons, votez
                    aux jeux TV ou commandez à table.
                  </li>
                </ol>
              </div>

              <p
                className={
                  viewMode === 'poster'
                    ? 'mt-3 max-w-full truncate font-mono text-[10px] text-zinc-500'
                    : 'hidden print:block mt-3 max-w-full truncate font-mono text-[10px] text-zinc-500'
                }
              >
                {clientUrl}
              </p>
            </div>
          </div>
        )}

        {viewMode !== 'batch' && (
          <div className="mt-4 rounded-xl border border-white/10 bg-black px-3 py-2.5 text-xs text-zinc-300 font-mono truncate print:hidden">
            {clientUrl}
          </div>
        )}

        <div
          className={`mt-4 grid ${
            viewMode === 'batch' ? 'grid-cols-1' : 'grid-cols-3'
          } gap-2 print:hidden`}
        >
          {viewMode !== 'batch' && (
            <>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? 'Copié' : 'Copier'}</span>
              </button>
              <a
                href={clientUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Ouvrir</span>
              </a>
            </>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>
              {viewMode === 'batch'
                ? `Imprimer la planche (${batchTables.length} tables)`
                : 'Imprimer le chevalet'}
            </span>
          </button>
        </div>

        <div className="mt-4 border-t border-white/10 pt-3.5 print:hidden">
          <ShareDropdown
            direction="up"
            align="left"
            fullWidth
            url={clientUrl}
            title={`Choisissez la musique en direct · ${barName}`}
            text={`Rejoignez la salle ${barName} sur RL-Miziki et proposez votre chanson depuis votre téléphone !`}
            buttonLabel="Partager le lien d’accès"
          />
        </div>
      </div>
    </div>
  );
};
