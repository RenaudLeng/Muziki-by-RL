import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
} from '../lib/firebase';
import {getPublicAppOrigin} from './mizikiEngine';
import {checkIsSuperAdmin, fetchStaffAccount} from './superAdminService';

export type DiagnosticCheckStatus = 'ok' | 'warn' | 'error';

export interface DiagnosticCheckItem {
  id: 'network' | 'database' | 'auth' | 'permissions';
  title: string;
  status: DiagnosticCheckStatus;
  latencyMs: number | null;
  summary: string;
  facts: string[];
  remediation?: string;
}

export interface FirestoreDiagnosticReport {
  ranAtIso: string;
  barId: string;
  origin: string;
  publicOrigin: string;
  projectId: string;
  databaseId: string;
  databaseShortId: string;
  overallStatus: DiagnosticCheckStatus;
  totalDurationMs: number;
  checks: DiagnosticCheckItem[];
}

function getShortDbId(dbId: string): string {
  const clean = (dbId || '').trim();
  if (!clean || clean === '(default)') return 'default';
  return clean.length > 8 ? `...${clean.slice(-8)}` : clean;
}

function getErrorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as {code?: unknown}).code || '')
    : '';
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err || 'Erreur inconnue');
}

export async function runNetworkAndFirestoreDiagnostic(params: {
  barId: string;
  syncConnected: boolean;
}): Promise<FirestoreDiagnosticReport> {
  const startedAt = performance.now();
  const {barId, syncConnected} = params;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const publicOrigin = getPublicAppOrigin();
  const databaseShortId = getShortDbId(FIRESTORE_DATABASE_ID);

  // 1. Network & API Health Check
  const netStart = performance.now();
  const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
  let apiReachable = false;
  let apiStatus = 0;
  let youtubeConfigured = false;
  let clockSkewSec: number | null = null;
  let netErrorMsg = '';

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);
    try {
      const resp = await fetch('/api/health', {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      apiStatus = resp.status;
      if (resp.ok) {
        const json = (await resp.json()) as {
          ok?: boolean;
          youtubeConfigured?: boolean;
          serverTimeMs?: number;
        };
        apiReachable = Boolean(json.ok);
        youtubeConfigured = Boolean(json.youtubeConfigured);
        if (typeof json.serverTimeMs === 'number' && Number.isFinite(json.serverTimeMs)) {
          clockSkewSec = Math.round(Math.abs(Date.now() - json.serverTimeMs) / 1000);
        }
      } else {
        netErrorMsg = `HTTP ${resp.status}`;
      }
    } finally {
      window.clearTimeout(timer);
    }
  } catch (err) {
    netErrorMsg = getErrorMessage(err);
  }
  const netLatencyMs = Math.round(performance.now() - netStart);

  let networkStatus: DiagnosticCheckStatus = 'ok';
  let networkSummary = 'Connexion internet active et serveur applicatif joignable.';
  let networkRemediation: string | undefined;

  if (!online) {
    networkStatus = 'error';
    networkSummary = 'Le navigateur signale une absence de connexion internet.';
    networkRemediation = 'Vérifiez le Wi-Fi ou la connexion 4G/5G de cet appareil puis relancez le diagnostic.';
  } else if (!apiReachable) {
    networkStatus = 'warn';
    networkSummary = `Navigateur en ligne, mais /api/health indisponible (${netErrorMsg || `HTTP ${apiStatus || 0}`}).`;
    networkRemediation = 'Firestore peut fonctionner directement, mais la recherche YouTube et le relais TV local nécessitent que la route /api/health réponde.';
  } else if (clockSkewSec !== null && clockSkewSec > 120) {
    networkStatus = 'warn';
    networkSummary = `Horloge système décalée de ${clockSkewSec}s par rapport au serveur.`;
    networkRemediation = 'Activez la mise à l’heure automatique sur cet ordinateur/tablette : un écart supérieur à 2 minutes peut faire rejeter les jetons Firebase.';
  }

  const networkCheck: DiagnosticCheckItem = {
    id: 'network',
    title: 'Réseau & Serveur API',
    status: networkStatus,
    latencyMs: netLatencyMs,
    summary: networkSummary,
    facts: [
      `Navigateur : ${online ? 'En ligne' : 'Hors ligne'}`,
      `API /api/health : ${apiReachable ? `OK (${apiStatus})` : netErrorMsg || 'Injoignable'}`,
      `YouTube serveur : ${youtubeConfigured ? 'Configuré' : 'Absent ici'}`,
      ...(clockSkewSec !== null ? [`Écart horloge : ${clockSkewSec} s`] : []),
      `Origine : ${origin || 'inconnue'}`,
    ],
    ...(networkRemediation ? {remediation: networkRemediation} : {}),
  };

  // 2. Active Firestore Database & Server Reachability
  const dbStart = performance.now();
  let dbPingOk = false;
  let dbPingCode = '';
  let dbPingError = '';
  let barDocExists = false;
  let serverBarOwnerUid = '';
  let serverBarName = '';
  let serverBarSuspended = false;
  let barReadErrorCode = '';
  let barReadError = '';

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    dbPingOk = true;
  } catch (err) {
    dbPingCode = getErrorCode(err);
    dbPingError = getErrorMessage(err);
  }

  if (barId) {
    try {
      const barSnap = await getDocFromServer(doc(db, 'bars', barId));
      barDocExists = barSnap.exists();
      if (barDocExists) {
        const data = barSnap.data() as {
          ownerUid?: string;
          name?: string;
          suspended?: boolean;
        };
        serverBarOwnerUid = typeof data.ownerUid === 'string' ? data.ownerUid : '';
        serverBarName = typeof data.name === 'string' ? data.name : '';
        serverBarSuspended = data.suspended === true;
      }
    } catch (err) {
      barReadErrorCode = getErrorCode(err);
      barReadError = getErrorMessage(err);
    }
  }
  const dbLatencyMs = Math.round(performance.now() - dbStart);

  let dbStatus: DiagnosticCheckStatus = 'ok';
  let dbSummary = `Base active ${databaseShortId} joignable et salle « ${serverBarName || barId} » trouvée.`;
  let dbRemediation: string | undefined;

  if (!dbPingOk) {
    dbStatus = 'error';
    dbSummary = `Serveur Firestore injoignable sur la base ${databaseShortId} (${dbPingCode || dbPingError}).`;
    dbRemediation =
      'Vérifiez votre pare-feu/réseau (accès à firestore.googleapis.com) et que la base de données est bien provisionnée dans Firebase.';
  } else if (barReadError) {
    dbStatus = 'error';
    dbSummary = `Lecture serveur de bars/${barId} refusée (${barReadErrorCode || barReadError}).`;
    dbRemediation =
      'Vérifiez que les règles Firestore à jour sont publiées sur cette base.';
  } else if (!barDocExists) {
    dbStatus = 'warn';
    dbSummary = `La base ${databaseShortId} répond, mais le document bars/${barId} n’y existe pas.`;
    dbRemediation =
      'Votre établissement a peut-être été créé sur une autre base de données ou doit être initialisé sur cette base.';
  } else if (serverBarSuspended) {
    dbStatus = 'warn';
    dbSummary = `La salle bars/${barId} est marquée comme suspendue sur la base ${databaseShortId}.`;
    dbRemediation = 'Contactez le SuperAdmin pour réactiver cet établissement.';
  }

  const databaseCheck: DiagnosticCheckItem = {
    id: 'database',
    title: 'Base Firestore active',
    status: dbStatus,
    latencyMs: dbLatencyMs,
    summary: dbSummary,
    facts: [
      `Projet : ${FIREBASE_PROJECT_ID}`,
      `Base : ${databaseShortId}`,
      `Sync temps réel : ${syncConnected ? 'Active' : 'En attente'}`,
      `Salle bars/${barId} : ${barDocExists ? 'Présente' : 'Absente'}`,
      ...(serverBarOwnerUid ? [`Owner UID : ${serverBarOwnerUid.slice(0, 10)}…`] : []),
    ],
    ...(dbRemediation ? {remediation: dbRemediation} : {}),
  };

  // 3. Auth & Operator Role Verification
  const authStart = performance.now();
  const currentUser = auth.currentUser;
  let tokenValid = false;
  let tokenProvider = 'none';
  let tokenEmailVerified = false;
  let tokenError = '';
  let staffActive = false;
  let staffAssignedSlug = '';
  let isSuperAdmin = false;

  if (currentUser && !currentUser.isAnonymous) {
    try {
      const tokenRes = await currentUser.getIdTokenResult(true);
      tokenValid = Boolean(tokenRes?.token);
      tokenProvider = tokenRes?.signInProvider || currentUser.providerData[0]?.providerId || 'unknown';
      tokenEmailVerified = currentUser.emailVerified || tokenRes?.claims?.email_verified === true;
    } catch (err) {
      tokenError = getErrorMessage(err);
    }

    try {
      const [staff, superAdminFlag] = await Promise.all([
        fetchStaffAccount(currentUser.uid),
        checkIsSuperAdmin(currentUser),
      ]);
      staffActive = Boolean(staff?.active);
      staffAssignedSlug = staff?.assignedBarSlug || '';
      isSuperAdmin = superAdminFlag;
    } catch {
      // Keep false defaults; permissions test will surface exact rule failure
    }
  }
  const authLatencyMs = Math.round(performance.now() - authStart);

  const isOwnerMatch = Boolean(
    currentUser && serverBarOwnerUid && currentUser.uid === serverBarOwnerUid
  );
  const isAssignedStaff = Boolean(staffActive && staffAssignedSlug === barId);
  const isAuthorizedOperator = Boolean(
    currentUser &&
      !currentUser.isAnonymous &&
      (tokenEmailVerified || staffActive || isSuperAdmin)
  );

  let authStatus: DiagnosticCheckStatus = 'ok';
  let authSummary = 'Session opérateur vérifiée et habilitée pour cette salle.';
  let authRemediation: string | undefined;

  if (!currentUser || currentUser.isAnonymous) {
    authStatus = 'error';
    authSummary = 'Aucun compte Gérant ou DJ non-anonyme connecté.';
    authRemediation = 'Connectez-vous avec votre compte Google Gérant ou vos identifiants DJ.';
  } else if (!tokenValid) {
    authStatus = 'error';
    authSummary = `Jeton d’authentification Firebase invalide ou expiré (${tokenError || 'erreur'}).`;
    authRemediation = 'Déconnectez-vous puis reconnectez-vous pour obtenir un nouveau jeton.';
  } else if (!isAuthorizedOperator) {
    authStatus = 'error';
    authSummary = `Compte ${currentUser.email || currentUser.uid} non vérifié et sans fiche Staff active.`;
    authRemediation =
      'Les règles Firestore bloquent les comptes mot de passe non vérifiés : cliquez sur « Continuer avec Google » ou activez le compte dans la console SuperAdmin.';
  } else if (barDocExists && !isOwnerMatch && !isAssignedStaff && !isSuperAdmin) {
    authStatus = 'error';
    authSummary = 'Ce compte est valide, mais n’est ni propriétaire ni DJ assigné pour cette salle.';
    authRemediation =
      'Connectez-vous avec le compte propriétaire de cet établissement ou assignez votre compte à ce bar depuis le SuperAdmin.';
  }

  const roleLabels: string[] = [];
  if (isOwnerMatch) roleLabels.push('Owner');
  if (isAssignedStaff) roleLabels.push('Staff assigné');
  if (isSuperAdmin) roleLabels.push('SuperAdmin');
  if (roleLabels.length === 0) roleLabels.push('Aucun rôle sur cette salle');

  const authCheck: DiagnosticCheckItem = {
    id: 'auth',
    title: 'Authentification & Rôle DJ',
    status: authStatus,
    latencyMs: authLatencyMs,
    summary: authSummary,
    facts: [
      `Compte : ${currentUser?.email || currentUser?.uid || 'Non connecté'}`,
      `Fournisseur : ${tokenProvider}`,
      `Email vérifié : ${tokenEmailVerified ? 'Oui' : 'Non'}`,
      `Rôle : ${roleLabels.join(' + ')}`,
    ],
    ...(authRemediation ? {remediation: authRemediation} : {}),
  };

  // 4. Real Read & Write Permission Verification
  const permStart = performance.now();
  let queueReadOk = false;
  let requestsReadOk = false;
  let readErrorCode = '';
  let writeTestOk = false;
  let writeSkippedReason = '';
  let writeErrorCode = '';
  let writeErrorMsg = '';

  if (!currentUser || currentUser.isAnonymous) {
    writeSkippedReason = 'Session opérateur requise pour tester l’écriture.';
  } else if (!barDocExists) {
    writeSkippedReason = `Document bars/${barId} absent de la base ${databaseShortId}.`;
  } else {
    try {
      await Promise.all([
        getDocsFromServer(
          query(collection(db, 'bars', barId, 'queue'), where('barId', '==', barId), limit(1))
        ).then(() => {
          queueReadOk = true;
        }),
        serverBarOwnerUid
          ? getDocsFromServer(
              query(
                collection(db, 'bars', barId, 'requests'),
                where('barId', '==', barId),
                where('ownerUid', '==', serverBarOwnerUid),
                limit(1)
              )
            ).then(() => {
              requestsReadOk = true;
            })
          : Promise.resolve(),
      ]);
    } catch (err) {
      readErrorCode = getErrorCode(err) || getErrorMessage(err);
    }

    try {
      await updateDoc(doc(db, 'bars', barId), {
        updatedAt: serverTimestamp(),
      });
      writeTestOk = true;
    } catch (err) {
      writeErrorCode = getErrorCode(err);
      writeErrorMsg = getErrorMessage(err);
    }
  }
  const permLatencyMs = Math.round(performance.now() - permStart);

  let permStatus: DiagnosticCheckStatus = 'ok';
  let permSummary = `Lecture des files et écriture réelle sur bars/${barId} confirmées.`;
  let permRemediation: string | undefined;

  if (writeSkippedReason) {
    permStatus = currentUser && !currentUser.isAnonymous ? 'warn' : 'error';
    permSummary = writeSkippedReason;
    permRemediation =
      !barDocExists && currentUser && !currentUser.isAnonymous
        ? 'Créez ou ouvrez la salle sur cette base, ou vérifiez que votre déploiement Vercel utilise la même base Firestore.'
        : undefined;
  } else if (!writeTestOk) {
    permStatus = 'error';
    permSummary = `Écriture refusée sur bars/${barId} (${writeErrorCode || writeErrorMsg || 'erreur'}).`;
    if (writeErrorCode === 'permission-denied') {
      if (!isAuthorizedOperator) {
        permRemediation =
          'Le compte connecté n’est pas vérifié par email et n’a pas de fiche Staff active. Utilisez « Continuer avec Google ».';
      } else if (!isOwnerMatch && !isAssignedStaff && !isSuperAdmin) {
        permRemediation =
          'Votre UID ne correspond pas au propriétaire de cette salle sur cette base.';
      } else {
        permRemediation = `Le compte et le rôle correspondent pourtant. Vérifiez que firestore.rules est bien déployé sur la base ${databaseShortId} (projet ${FIREBASE_PROJECT_ID}) : « npx firebase deploy --only firestore:rules --project ${FIREBASE_PROJECT_ID} ».`;
      }
    } else if (writeErrorCode === 'unavailable') {
      permRemediation = 'Firestore est momentanément hors ligne. Vérifiez votre connexion réseau.';
    } else {
      permRemediation = `Détail Firestore : ${writeErrorMsg}`;
    }
  } else if (!queueReadOk || (serverBarOwnerUid && !requestsReadOk)) {
    permStatus = 'warn';
    permSummary = `Écriture sur bars/${barId} OK, mais lecture d’une sous-collection limitée (${readErrorCode || 'partielle'}).`;
  }

  const permissionsCheck: DiagnosticCheckItem = {
    id: 'permissions',
    title: 'Permissions lecture & écriture',
    status: permStatus,
    latencyMs: permLatencyMs,
    summary: permSummary,
    facts: [
      `Lecture file : ${writeSkippedReason ? 'Ignorée' : queueReadOk ? 'OK' : readErrorCode || 'Refusée'}`,
      `Lecture demandes : ${writeSkippedReason || !serverBarOwnerUid ? 'Ignorée' : requestsReadOk ? 'OK' : readErrorCode || 'Refusée'}`,
      `Écriture bars/${barId} : ${
        writeSkippedReason
          ? 'Ignorée'
          : writeTestOk
          ? 'Autorisée ✓'
          : writeErrorCode || 'Refusée'
      }`,
    ],
    ...(permRemediation ? {remediation: permRemediation} : {}),
  };

  const checks = [networkCheck, databaseCheck, authCheck, permissionsCheck];
  const overallStatus: DiagnosticCheckStatus = checks.some((c) => c.status === 'error')
    ? 'error'
    : checks.some((c) => c.status === 'warn')
    ? 'warn'
    : 'ok';

  return {
    ranAtIso: new Date().toISOString(),
    barId,
    origin,
    publicOrigin,
    projectId: FIREBASE_PROJECT_ID,
    databaseId: FIRESTORE_DATABASE_ID || '(default)',
    databaseShortId,
    overallStatus,
    totalDurationMs: Math.round(performance.now() - startedAt),
    checks,
  };
}

export function formatDiagnosticReportText(report: FirestoreDiagnosticReport): string {
  const lines = [
    `RL-Miziki — Diagnostic Réseau & Firestore (${report.ranAtIso})`,
    `Salle : bars/${report.barId}`,
    `Origine : ${report.origin || 'N/A'}`,
    `Projet Firebase : ${report.projectId}`,
    `Base Firestore active : ${report.databaseId} (${report.databaseShortId})`,
    `État global : ${report.overallStatus.toUpperCase()} · Durée totale : ${report.totalDurationMs} ms`,
    '',
  ];
  for (const c of report.checks) {
    const label = c.status === 'ok' ? 'OK' : c.status === 'warn' ? 'ALERTE' : 'ERREUR';
    const ms = c.latencyMs !== null ? ` (${c.latencyMs} ms)` : '';
    lines.push(`[${label}] ${c.title}${ms} — ${c.summary}`);
    lines.push(`  ${c.facts.join(' · ')}`);
    if (c.remediation) {
      lines.push(`  Action : ${c.remediation}`);
    }
  }
  return lines.join('\n');
}
