import {getApp, getApps, initializeApp} from 'firebase/app';
import {Auth, getAuth, GoogleAuthProvider, sendPasswordResetEmail} from 'firebase/auth';
import {doc, getDocFromServer, getFirestore} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().some((a) => a.name === '[DEFAULT]')
  ? getApp()
  : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

/**
 * Secondary Firebase Auth instance used solely by SuperAdmin to create
 * manager/DJ accounts without signing out the active SuperAdmin session.
 */
export function getSecondaryAuth(): Auth {
  const existing = getApps().find((a) => a.name === 'staff-creator');
  const secondaryApp = existing || initializeApp(firebaseConfig, 'staff-creator');
  return getAuth(secondaryApp);
}

/**
 * Normalizes a human-friendly identifier (e.g. "gerant-mbolo") into an internal
 * email address for Firebase Email/Password auth, or preserves valid emails as-is.
 */
export function identifierToAuthEmail(rawIdentifier: string): string {
  const trimmed = rawIdentifier.trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.includes('@')) {
    return trimmed;
  }
  const cleanHandle = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleanHandle ? `${cleanHandle}@rl-miziki.app` : '';
}

export function isSyntheticAuthEmail(emailOrHandle: string | null | undefined): boolean {
  const normalized = (emailOrHandle || '').trim().toLowerCase();
  return normalized.endsWith('@rl-miziki.app') || (normalized.length > 0 && !normalized.includes('@'));
}

export function isValidRealEmail(raw: string): boolean {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed.endsWith('@rl-miziki.app')) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export interface PasswordResetResult {
  ok: boolean;
  kind: 'sent' | 'synthetic' | 'invalid' | 'error';
  message: string;
}

export async function sendPasswordResetForIdentifier(
  rawIdentifierOrEmail: string
): Promise<PasswordResetResult> {
  const trimmed = rawIdentifierOrEmail.trim().toLowerCase();
  if (!trimmed) {
    return {
      ok: false,
      kind: 'invalid',
      message: 'Saisissez votre adresse e-mail ou votre identifiant ci-dessus.',
    };
  }
  if (!trimmed.includes('@') || trimmed.endsWith('@rl-miziki.app')) {
    return {
      ok: false,
      kind: 'synthetic',
      message:
        'Cet identifiant court n’est pas relié à une boîte e-mail. Demandez au SuperAdmin de recréer un nouvel accès depuis sa console (vos données de salle sont conservées), ou utilisez « Continuer avec Google » si le bar est lié à votre compte Google.',
    };
  }
  if (!isValidRealEmail(trimmed)) {
    return {
      ok: false,
      kind: 'invalid',
      message: 'Adresse e-mail invalide. Vérifiez le format (ex : nom@domaine.com).',
    };
  }
  try {
    auth.languageCode = 'fr';
    await sendPasswordResetEmail(auth, trimmed);
    return {
      ok: true,
      kind: 'sent',
      message: `Si un compte existe pour ${trimmed}, un lien de réinitialisation vient d’être envoyé. Vérifiez aussi vos spams.`,
    };
  } catch (err: unknown) {
    const code = (err as {code?: string})?.code || '';
    if (code === 'auth/user-not-found') {
      return {
        ok: false,
        kind: 'error',
        message: `Aucun compte e-mail trouvé pour ${trimmed}. Essayez Google si vous vous êtes connecté avec Google.`,
      };
    }
    return {
      ok: false,
      kind: 'error',
      message: translateFirebaseAuthError(err),
    };
  }
}

export function formatAccountLabel(
  emailOrHandle: string | null | undefined,
  username?: string | null
): string {
  if (username && username.trim()) return username.trim();
  if (!emailOrHandle) return '';
  return emailOrHandle.endsWith('@rl-miziki.app')
    ? emailOrHandle.slice(0, -'@rl-miziki.app'.length)
    : emailOrHandle;
}

export function translateFirebaseAuthError(err: unknown): string {
  const code = (err as {code?: string})?.code || '';
  switch (code) {
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      return host
        ? `Domaine non autorisé pour la connexion Google (${host}). Utilisez la connexion par identifiant et mot de passe, ou ajoutez « ${host} » dans Firebase Console → Authentication → Paramètres → Domaines autorisés.`
        : 'Domaine non autorisé pour la connexion Google. Utilisez la connexion par identifiant et mot de passe, ou ajoutez ce domaine dans Firebase Console.';
    }
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'La connexion par identifiant/mot de passe n’est pas encore activée dans Firebase Console (Authentication → Sign-in method → Adresse e-mail/Mot de passe).';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Identifiant ou mot de passe incorrect.';
    case 'auth/invalid-email':
      return 'Identifiant invalide (utilisez des lettres, chiffres, tirets ou une adresse e-mail).';
    case 'auth/email-already-in-use':
      return 'Cet identifiant est déjà utilisé par un autre compte.';
    case 'auth/weak-password':
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives. Patientez quelques minutes avant de réessayer.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Connexion Google annulée.';
    case 'auth/popup-blocked':
      return 'La fenêtre de connexion Google a été bloquée par le navigateur (autorisez les pop-ups ou réessayez).';
    case 'auth/web-storage-unsupported':
      return 'Le stockage du navigateur est désactivé (désactivez la navigation privée ou autorisez les cookies pour vous connecter).';
    case 'auth/network-request-failed':
      return 'Erreur réseau lors de la connexion. Vérifiez votre connexion internet et réessayez.';
    case 'auth/requires-recent-login':
      return 'Par sécurité, vérifiez votre mot de passe actuel pour effectuer cette modification.';
    case 'auth/credential-already-in-use':
      return 'Ce compte Google possède déjà un Pass Habitué enregistré. Restauration en cours...';
    case 'auth/provider-already-linked':
      return 'Ce Pass est déjà relié à votre compte Google.';
    default:
      return err instanceof Error ? err.message : 'Erreur de connexion.';
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  errorCode?: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errCode = (error as {code?: string})?.code || '';
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    ...(errCode ? {errorCode: errCode} : {}),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let cachedConnectionTest: Promise<{ok: boolean; offline: boolean}> | null = null;

export function testFirestoreConnection(): Promise<{ok: boolean; offline: boolean}> {
  if (!cachedConnectionTest) {
    cachedConnectionTest = getDocFromServer(doc(db, 'test', 'connection'))
      .then(() => ({ok: true, offline: false}))
      .catch((error: unknown) => {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error('Please check your Firebase configuration.');
          return {ok: false, offline: true};
        }
        return {ok: true, offline: false};
      });
  }
  return cachedConnectionTest;
}

export async function getFirebaseAuthHeaders(
  extraHeaders: Record<string, string> = {}
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {...extraHeaders};
  const currentUser = auth.currentUser;
  if (!currentUser) return headers;
  try {
    const token = await currentUser.getIdToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Ignore token retrieval error; backend will reject unauthorized mutation cleanly
  }
  return headers;
}
