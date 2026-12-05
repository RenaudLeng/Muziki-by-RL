import {User} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../lib/firebase';
import {
  AdminAuditLog,
  AdminLogAction,
  BarDocument,
  PlatformConfig,
  SuperAdminBarOverview,
  SuperAdminRecord,
} from '../types/miziki';

export const PRIMARY_SUPERADMIN_EMAIL = 'devehnissy2024@gmail.com';

export async function checkIsSuperAdmin(user: User | null): Promise<boolean> {
  if (!user || user.isAnonymous || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === PRIMARY_SUPERADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'superadmins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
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
    const snap = await getDocs(collection(db, 'bars'));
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
      updatedByUid: params.actorUid,
      updatedAt: serverTimestamp(),
    });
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
    const snap = await getDocs(collection(db, 'superadmins'));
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
    const snap = await getDocs(query(collection(db, 'adminLogs'), orderBy('createdAt', 'desc')));
    return snap.docs.slice(0, 50).map((d) => ({id: d.id, ...d.data()} as AdminAuditLog));
  } catch {
    return [];
  }
}
