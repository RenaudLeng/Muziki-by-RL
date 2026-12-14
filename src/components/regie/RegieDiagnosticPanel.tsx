import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Globe,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {FIREBASE_PROJECT_ID, FIRESTORE_DATABASE_ID} from '../../lib/firebase';
import {
  DiagnosticCheckItem,
  DiagnosticCheckStatus,
  FirestoreDiagnosticReport,
  formatDiagnosticReportText,
  runNetworkAndFirestoreDiagnostic,
} from '../../services/firestoreDiagnosticService';

interface RegieDiagnosticPanelProps {
  barId: string;
  syncConnected: boolean;
  userEmail?: string | null;
  isPasswordUnverified?: boolean;
  autoRunToken?: number;
  onSignInGoogle?: () => Promise<void>;
}

const CHECK_ICONS: Record<DiagnosticCheckItem['id'], React.ReactNode> = {
  network: <Globe className="h-4 w-4 text-zinc-400" />,
  database: <Database className="h-4 w-4 text-zinc-400" />,
  auth: <UserCheck className="h-4 w-4 text-zinc-400" />,
  permissions: <ShieldCheck className="h-4 w-4 text-zinc-400" />,
};

function renderStatusMarker(status: DiagnosticCheckStatus) {
  if (status === 'ok') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 whitespace-nowrap shrink-0">
        <CheckCircle2 className="h-3.5 w-3.5" />
        <span>Valide</span>
      </span>
    );
  }
  if (status === 'warn') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0">
        <AlertTriangle className="h-3.5 w-3.5" />
        <span>Attention</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400 whitespace-nowrap shrink-0">
      <XCircle className="h-3.5 w-3.5" />
      <span>Échec</span>
    </span>
  );
}

export const RegieDiagnosticPanel: React.FC<RegieDiagnosticPanelProps> = ({
  barId,
  syncConnected,
  userEmail,
  isPasswordUnverified = false,
  autoRunToken = 0,
  onSignInGoogle,
}) => {
  const panelRef = useRef<HTMLElement | null>(null);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<FirestoreDiagnosticReport | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const lastHandledTokenRef = useRef(0);

  const dbShortId =
    FIRESTORE_DATABASE_ID && FIRESTORE_DATABASE_ID !== '(default)'
      ? FIRESTORE_DATABASE_ID.length > 8
        ? `...${FIRESTORE_DATABASE_ID.slice(-8)}`
        : FIRESTORE_DATABASE_ID
      : 'default';

  const handleRunDiagnostic = useCallback(async () => {
    if (running) return;
    setRunning(true);
    setRunError(null);
    try {
      const next = await runNetworkAndFirestoreDiagnostic({
        barId,
        syncConnected,
      });
      setReport(next);
    } catch (err) {
      setRunError(
        err instanceof Error
          ? err.message
          : 'Impossible d’exécuter le diagnostic pour le moment.'
      );
    } finally {
      setRunning(false);
    }
  }, [barId, running, syncConnected]);

  useEffect(() => {
    if (autoRunToken > 0 && autoRunToken !== lastHandledTokenRef.current) {
      lastHandledTokenRef.current = autoRunToken;
      panelRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
      void handleRunDiagnostic();
    }
  }, [autoRunToken, handleRunDiagnostic]);

  const handleCopyReport = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(formatDiagnosticReportText(report));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <section
      ref={panelRef}
      id="regie-firestore-diagnostic"
      className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 border-b border-white/10 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-red-400 shrink-0" />
            <h4 className="font-display text-base font-semibold text-white">
              Diagnostic Réseau & Firestore
            </h4>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-zinc-400">
            Vérifie en un clic la base Firestore active, l’authentification opérateur et une écriture réelle sur la salle.
          </p>
          <p className="mt-2 font-mono text-[11px] text-zinc-400 tabular-nums break-all">
            Projet {FIREBASE_PROJECT_ID} · Base {dbShortId} · Salle bars/{barId} · Sync{' '}
            {syncConnected ? 'active' : 'en attente'}
            {userEmail ? ` · Compte ${userEmail}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {report && (
            <button
              type="button"
              onClick={() => void handleCopyReport()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-black px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors duration-150 hover:border-white/30 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Rapport copié</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-zinc-400" />
                  <span>Copier le rapport</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleRunDiagnostic()}
            disabled={running}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-red-500 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${running ? 'animate-spin' : ''}`} />
            <span>{running ? 'Analyse en cours...' : 'Lancer le diagnostic'}</span>
          </button>
        </div>
      </div>

      {runError && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-950/30 px-4 py-3 text-xs text-red-200">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{runError}</span>
        </div>
      )}

      {!report && !running && !runError && (
        <div className="mt-4 flex flex-col gap-2 py-2 text-xs text-zinc-400 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Aucun test exécuté durant cette session. Cliquez sur « Lancer le diagnostic » pour contrôler la base{' '}
            <span className="font-mono text-zinc-200">{dbShortId}</span> et les droits d’écriture.
          </span>
        </div>
      )}

      {running && !report && (
        <div className="mt-4 space-y-3 py-2" aria-live="polite">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="flex items-center justify-between border-b border-white/5 pb-3 last:border-b-0 last:pb-0"
            >
              <div className="h-4 w-48 rounded bg-white/10" />
              <div className="h-4 w-20 rounded bg-white/10" />
            </div>
          ))}
        </div>
      )}

      {report && (
        <div className="mt-4">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs ${
              report.overallStatus === 'ok'
                ? 'border-emerald-500/30 bg-emerald-950/25 text-emerald-200'
                : report.overallStatus === 'warn'
                ? 'border-amber-500/35 bg-amber-950/25 text-amber-100'
                : 'border-red-500/35 bg-red-950/25 text-red-100'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              {report.overallStatus === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              ) : report.overallStatus === 'warn' ? (
                <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 text-red-400 shrink-0" />
              )}
              <span>
                {report.overallStatus === 'ok'
                  ? 'Système opérationnel : réseau, base Firestore et écriture validés.'
                  : report.overallStatus === 'warn'
                  ? 'Connexion partielle : un point nécessite votre attention ci-dessous.'
                  : 'Blocage détecté : consultez les actions correctives ci-dessous.'}
              </span>
            </div>
            <span className="font-mono text-[11px] opacity-85 tabular-nums whitespace-nowrap">
              Base {report.databaseShortId} · {report.totalDurationMs} ms ·{' '}
              {new Date(report.ranAtIso).toLocaleTimeString('fr-FR')}
            </span>
          </div>

          <div className="mt-3 divide-y divide-white/10">
            {report.checks.map((item) => (
              <div key={item.id} className="py-3.5 first:pt-2 last:pb-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {CHECK_ICONS[item.id]}
                    <span className="text-sm font-semibold text-white">{item.title}</span>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    {item.latencyMs !== null && (
                      <span className="font-mono text-xs text-zinc-400 tabular-nums">
                        {item.latencyMs} ms
                      </span>
                    )}
                    {renderStatusMarker(item.status)}
                  </div>
                </div>

                <p className="mt-1.5 text-xs text-zinc-200">{item.summary}</p>

                <p className="mt-1 font-mono text-[11px] leading-relaxed text-zinc-400 tabular-nums break-words">
                  {item.facts.join(' · ')}
                </p>

                {item.remediation && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs leading-relaxed text-amber-200">
                    <span>{item.remediation}</span>
                    {item.id === 'auth' && isPasswordUnverified && onSignInGoogle && (
                      <button
                        type="button"
                        onClick={() => void onSignInGoogle()}
                        className="min-h-[38px] rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-black hover:bg-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Continuer avec Google
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
