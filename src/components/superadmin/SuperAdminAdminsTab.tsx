import {Plus, Trash2} from 'lucide-react';
import React from 'react';
import {AdminAuditLog, SuperAdminRecord} from '../../types/miziki';

interface SuperAdminAdminsTabProps {
  currentUserUid: string;
  currentUserEmail: string;
  superAdmins: SuperAdminRecord[];
  logs: AdminAuditLog[];
  newAdminUid: string;
  newAdminEmail: string;
  newAdminLabel: string;
  addingAdmin: boolean;
  onNewAdminUidChange: (val: string) => void;
  onNewAdminEmailChange: (val: string) => void;
  onNewAdminLabelChange: (val: string) => void;
  onAddSuperAdmin: (e: React.FormEvent) => Promise<void>;
  onRemoveSuperAdmin: (uid: string) => Promise<void>;
}

export const SuperAdminAdminsTab: React.FC<SuperAdminAdminsTabProps> = ({
  currentUserUid,
  currentUserEmail,
  superAdmins,
  logs,
  newAdminUid,
  newAdminEmail,
  newAdminLabel,
  addingAdmin,
  onNewAdminUidChange,
  onNewAdminEmailChange,
  onNewAdminLabelChange,
  onAddSuperAdmin,
  onRemoveSuperAdmin,
}) => {
  const principalRecord = superAdmins[0];

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-12">
      <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 lg:col-span-5">
        <h2 className="font-display text-lg font-bold text-white">Opérateurs SuperAdmin</h2>
        <div className="mt-4 rounded-xl border border-red-500/30 bg-black p-3.5">
          <p className="text-xs font-semibold text-red-400">
            SuperAdmin connecté (RL-Services Inc)
          </p>
          <p className="mt-1 font-mono text-xs text-white">
            {currentUserEmail || principalRecord?.email || currentUserUid}
          </p>
        </div>

        <form onSubmit={(e) => void onAddSuperAdmin(e)} className="mt-5 space-y-3">
          <p className="text-xs font-semibold text-zinc-300">Ajouter un SuperAdmin délégué</p>
          <input
            type="text"
            required
            value={newAdminUid}
            onChange={(e) => onNewAdminUidChange(e.target.value)}
            placeholder="UID Firebase de l’utilisateur"
            className="w-full rounded-xl border border-white/15 bg-black px-3.5 py-2 font-mono text-xs text-white focus:border-red-500 focus:outline-none"
          />
          <input
            type="email"
            required
            value={newAdminEmail}
            onChange={(e) => onNewAdminEmailChange(e.target.value)}
            placeholder="Email Google"
            className="w-full rounded-xl border border-white/15 bg-black px-3.5 py-2 text-xs text-white focus:border-red-500 focus:outline-none"
          />
          <input
            type="text"
            required
            value={newAdminLabel}
            onChange={(e) => onNewAdminLabelChange(e.target.value)}
            placeholder="Rôle (ex: Support RL-Services)"
            className="w-full rounded-xl border border-white/15 bg-black px-3.5 py-2 text-xs text-white focus:border-red-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={addingAdmin}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{addingAdmin ? 'Ajout...' : 'Autoriser cet UID'}</span>
          </button>
        </form>

        <div className="mt-5 divide-y divide-white/10">
          {superAdmins.map((sa) => (
            <div key={sa.uid} className="flex items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{sa.email}</p>
                <p className="truncate font-mono text-[11px] text-zinc-400">
                  {sa.label} · {sa.uid}
                </p>
              </div>
              {sa.uid !== currentUserUid && (
                <button
                  type="button"
                  onClick={() => void onRemoveSuperAdmin(sa.uid)}
                  className="rounded-lg p-1.5 text-red-400 hover:bg-red-500/15 cursor-pointer"
                  title="Révoquer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 lg:col-span-7">
        <h2 className="font-display text-lg font-bold text-white">Journal d’audit immuable</h2>
        {logs.length === 0 ? (
          <p className="mt-4 text-sm text-zinc-400">Aucune action enregistrée.</p>
        ) : (
          <div className="mt-4 divide-y divide-white/10">
            {logs.map((log) => (
              <div key={log.id} className="py-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-red-400">{log.action}</span>
                  <span className="font-mono text-zinc-500">{log.actorEmail}</span>
                </div>
                <p className="mt-1 text-zinc-200">{log.details}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
