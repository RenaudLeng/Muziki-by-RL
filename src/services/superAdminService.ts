import {createUserWithEmailAndPassword, signOut, User} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  getSecondaryAuth,
  handleFirestoreError,
  identifierToAuthEmail,
  OperationType,
  translateFirebaseAuthError,
} from '../lib/firebase';
import {
  DEFAULT_VENUE_SLUG,
  invalidatePlatformConfigCache,
  normalizeExternalUrl,
  sanitizeBarSlug,
} from './mizikiEngine';
import {
  AdminAuditLog,
  AdminLogAction,
  BarDocument,
  PlatformConfig,
  StaffAccountRecord,
  StaffRole,
  SuperAdminBarOverview,
  SuperAdminRecord,
} from '../types/miziki';

export const PRIMARY_SUPERADMIN_EMAIL = 'renaudngoyi@gmail.com';
export const PRIMARY_SUPERADMIN_EMAILS = [
  'renaudngoyi@gmail.com',
  'devehnissy2024@gmail.com',
  'ecolesure3@gmail.com',
];

export async function checkIsSuperAdmin(user: User | null): Promise<boolean> {
  if (!user || user.isAnonymous) return false;
  if (
    user.emailVerified &&
    user.email &&
    PRIMARY_SUPERADMIN_EMAILS.includes(user.email.toLowerCase())
  ) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'superadmins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function isSuperAdminBootstrapped(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'systemLock', 'superadminBootstrapped'));
    return snap.exists() && snap.data()?.bootstrapped === true;
  } catch {
    return false;
  }
}

export async function bootstrapFirstSuperAdmin(params: {
  uid: string;
  email: string;
  label: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'systemLock', 'superadminBootstrapped'), {
      bootstrapped: true,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'superadmins', params.uid), {
      uid: params.uid,
      email: params.email.trim().slice(0, 160),
      label: params.label.trim().slice(0, 80) || 'SuperAdmin Principal',
      addedByUid: params.uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `superadmins/${params.uid}`);
  }
}

export async function fetchStaffAccount(uid: string): Promise<StaffAccountRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'staffAccounts', uid));
    return snap.exists() ? (snap.data() as StaffAccountRecord) : null;
  } catch {
    return null;
  }
}

export async function listStaffAccounts(): Promise<StaffAccountRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'staffAccounts'), limit(100)));
    const list = snap.docs.map((d) => d.data() as StaffAccountRecord);
    return list.sort((a, b) => a.username.localeCompare(b.username));
  } catch {
    return [];
  }
}

export async function createStaffAccount(params: {
  username: string;
  password: string;
  displayName: string;
  role: StaffRole;
  assignedBarSlug?: string;
  actorUid: string;
  actorEmail: string;
}): Promise<StaffAccountRecord> {
  const cleanUsername = params.username
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .slice(0, 64);
  if (cleanUsername.length < 2) {
    throw new Error('L’identifiant doit contenir au moins 2 caractères.');
  }
  if (params.password.length < 6) {
    throw new Error('Le mot de passe doit contenir au moins 6 caractères.');
  }

  const authEmail = identifierToAuthEmail(cleanUsername);
  if (!authEmail) {
    throw new Error('Identifiant invalide.');
  }

  const barSlug = sanitizeBarSlug(params.assignedBarSlug || DEFAULT_VENUE_SLUG) || DEFAULT_VENUE_SLUG;
  const displayName = (params.displayName.trim() || cleanUsername).slice(0, 80);

  const secondaryAuth = getSecondaryAuth();
  let createdUid = '';
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, authEmail, params.password);
    createdUid = cred.user.uid;
  } catch (err) {
    throw new Error(translateFirebaseAuthError(err));
  } finally {
    await signOut(secondaryAuth).catch(() => {
      /* ignore signOut cleanup */
    });
  }

  const record: StaffAccountRecord = {
    uid: createdUid,
    username: cleanUsername,
    authEmail,
    displayName,
    role: params.role,
    assignedBarSlug: barSlug,
    active: true,
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'staffAccounts', createdUid), record);
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'create_staff_account',
      targetId: createdUid,
      details: `Compte ${params.role === 'dj' ? 'DJ' : 'Gérant'} créé : ${cleanUsername} (${barSlug}).`,
    });
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `staffAccounts/${createdUid}`);
  }
}

export async function toggleStaffAccountActive(params: {
  account: StaffAccountRecord;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const nextActive = !params.account.active;
  try {
    await updateDoc(doc(db, 'staffAccounts', params.account.uid), {
      active: nextActive,
      updatedAt: serverTimestamp(),
    });
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'toggle_staff_account',
      targetId: params.account.uid,
      details: `Compte ${params.account.username} ${nextActive ? 'activé' : 'désactivé'}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `staffAccounts/${params.account.uid}`);
  }
}

export async function deleteStaffAccountRecord(params: {
  account: StaffAccountRecord;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    await deleteDoc(doc(db, 'staffAccounts', params.account.uid));
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'delete_staff_account',
      targetId: params.account.uid,
      details: `Accès supprimé pour ${params.account.username}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `staffAccounts/${params.account.uid}`);
  }
}

export async function replaceStaffAccountAccess(params: {
  previousAccount: StaffAccountRecord;
  newUsername: string;
  newPassword: string;
  deactivatePrevious?: boolean;
  actorUid: string;
  actorEmail: string;
}): Promise<StaffAccountRecord> {
  const cleanNext = params.newUsername
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .slice(0, 64);

  if (cleanNext.length < 2) {
    throw new Error('Le nouvel identifiant doit contenir au moins 2 caractères.');
  }
  if (identifierToAuthEmail(cleanNext) === params.previousAccount.authEmail) {
    throw new Error(
      `Choisissez un nouvel identifiant différent de « ${params.previousAccount.username} » (ex : ${params.previousAccount.username}-2) ou une adresse e-mail.`
    );
  }

  const created = await createStaffAccount({
    username: cleanNext,
    password: params.newPassword,
    displayName: params.previousAccount.displayName,
    role: params.previousAccount.role,
    assignedBarSlug: params.previousAccount.assignedBarSlug,
    actorUid: params.actorUid,
    actorEmail: params.actorEmail,
  });

  if (params.deactivatePrevious !== false && params.previousAccount.active) {
    await toggleStaffAccountActive({
      account: params.previousAccount,
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
    });
  }

  return created;
}

async function writeAdminLog(params: {
  actorUid: string;
  actorEmail: string;
  action: AdminLogAction;
  targetId: string;
  details: string;
}): Promise<void> {
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'adminLogs', logId), {
      actorUid: params.actorUid,
      actorEmail: (params.actorEmail || 'superadmin@rl-services.inc').slice(0, 160),
      action: params.action,
      targetId: params.targetId.slice(0, 128),
      details: params.details.slice(0, 280),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log fallback
  }
}

export async function listAllBarsForSuperAdmin(): Promise<SuperAdminBarOverview[]> {
  try {
    const snap = await getDocs(query(collection(db, 'bars'), limit(100)));
    const bars = snap.docs.map((d) => d.data() as BarDocument);
    const enriched = await Promise.all(
      bars.map(async (bar) => {
        let ownerEmail = 'Non renseigné';
        let totalPlays = 0;
        try {
          const privSnap = await getDoc(doc(db, 'bars', bar.slug, 'private', 'owner'));
          if (privSnap.exists()) {
            ownerEmail = (privSnap.data()?.ownerEmail as string) || ownerEmail;
          }
        } catch {
          // Ignore missing private doc
        }
        try {
          const statSnap = await getDoc(doc(db, 'bars', bar.slug, 'statistics', 'summary'));
          if (statSnap.exists()) {
            totalPlays = Number(statSnap.data()?.totalPlays || 0);
          }
        } catch {
          // Ignore missing stats doc
        }
        return {bar, ownerEmail, totalPlays};
      })
    );
    return enriched;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bars');
  }
}

export async function setBarSuspendedBySuperAdmin(params: {
  barId: string;
  suspended: boolean;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'bars', params.barId), {
      suspended: params.suspended,
      updatedAt: serverTimestamp(),
    });
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: params.suspended ? 'suspend_bar' : 'reactivate_bar',
      targetId: params.barId,
      details: params.suspended
        ? `Établissement ${params.barId} suspendu par SuperAdmin.`
        : `Établissement ${params.barId} réactivé par SuperAdmin.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bars/${params.barId}`);
  }
}

export async function toggleBarQueueBySuperAdmin(params: {
  bar: BarDocument;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const nextOpen = !params.bar.configuration.queueOpen;
  try {
    await updateDoc(doc(db, 'bars', params.bar.slug), {
      configuration: {
        ...params.bar.configuration,
        queueOpen: nextOpen,
      },
      updatedAt: serverTimestamp(),
    });
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'toggle_bar_queue',
      targetId: params.bar.slug,
      details: `File ${nextOpen ? 'ouverte' : 'fermée'} pour ${params.bar.slug}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bars/${params.bar.slug}`);
  }
}

export async function deleteBarBySuperAdmin(params: {
  barId: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const subcollections = [
    'queue',
    'requests',
    'barUsers',
    'localLibrary',
    'ambientPlaylist',
    'history',
    'statistics',
    'presence',
  ];
  try {
    for (const sub of subcollections) {
      const snap = await getDocs(
        query(collection(db, 'bars', params.barId, sub), where('barId', '==', params.barId))
      );
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
    try {
      await deleteDoc(doc(db, 'bars', params.barId, 'private', 'owner'));
    } catch {
      // Ignore if private doc does not exist
    }
    await deleteDoc(doc(db, 'bars', params.barId));
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'delete_bar',
      targetId: params.barId,
      details: `Établissement ${params.barId} et ses sous-collections supprimés.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `bars/${params.barId}`);
  }
}

export async function savePlatformConfigBySuperAdmin(params: {
  config: Omit<PlatformConfig, 'updatedAt' | 'updatedByUid'>;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    await setDoc(doc(db, 'platformConfig', 'global'), {
      maintenanceMode: params.config.maintenanceMode,
      maintenanceMessage: params.config.maintenanceMessage.trim().slice(0, 240),
      youtubeGloballyEnabled: params.config.youtubeGloballyEnabled,
      defaultMaxTrackDurationSec: Math.min(600, Math.max(30, Math.round(params.config.defaultMaxTrackDurationSec))),
      defaultCooldownSec: Math.min(3600, Math.max(0, Math.round(params.config.defaultCooldownSec))),
      defaultMaxQueueLength: Math.min(50, Math.max(1, Math.round(params.config.defaultMaxQueueLength))),
      facebookUrl: normalizeExternalUrl(params.config.facebookUrl),
      tiktokUrl: normalizeExternalUrl(params.config.tiktokUrl),
      youtubeUrl: normalizeExternalUrl(params.config.youtubeUrl),
      updatedByUid: params.actorUid,
      updatedAt: serverTimestamp(),
    });
    invalidatePlatformConfigCache();
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'update_config',
      targetId: 'global',
      details: `Config plateforme mise à jour (maintenance=${params.config.maintenanceMode ? 'ON' : 'OFF'}, YouTube=${params.config.youtubeGloballyEnabled ? 'ON' : 'OFF'}).`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'platformConfig/global');
  }
}

export async function listSuperAdmins(): Promise<SuperAdminRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'superadmins'), limit(50)));
    return snap.docs.map((d) => d.data() as SuperAdminRecord);
  } catch {
    return [];
  }
}

export async function addSuperAdminRecord(params: {
  uid: string;
  email: string;
  label: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const cleanUid = params.uid.trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
    throw new Error('UID Firebase invalide.');
  }
  try {
    await setDoc(doc(db, 'superadmins', cleanUid), {
      uid: cleanUid,
      email: params.email.trim().slice(0, 160),
      label: params.label.trim().slice(0, 80) || 'Administrateur RL-Services Inc',
      addedByUid: params.actorUid,
      createdAt: serverTimestamp(),
    });
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'add_superadmin',
      targetId: cleanUid,
      details: `SuperAdmin délégué ajouté : ${params.email.trim()}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `superadmins/${cleanUid}`);
  }
}

export async function removeSuperAdminRecord(params: {
  uid: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  if (params.uid === params.actorUid) {
    throw new Error('Impossible de révoquer votre propre accès actif.');
  }
  try {
    await deleteDoc(doc(db, 'superadmins', params.uid));
    await writeAdminLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'remove_superadmin',
      targetId: params.uid,
      details: `SuperAdmin délégué révoqué : ${params.uid}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `superadmins/${params.uid}`);
  }
}

export async function listAdminLogs(): Promise<AdminAuditLog[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'adminLogs'), orderBy('createdAt', 'desc'), limit(50))
    );
    return snap.docs.map((d) => ({id: d.id, ...d.data()} as AdminAuditLog));
  } catch {
    return [];
  }
}
