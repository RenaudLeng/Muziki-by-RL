import {Check, Plus, ShieldAlert, Star, Trash2} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {
  extractYouTubeVideoId,
  saveBarSocial,
  saveBarTvBackup,
} from '../../services/venueExtensionsService';
import {
  BarSocialExtension,
  BarTvBackupExtension,
  TvBackupPlaylistItem,
} from '../../types/miziki';

interface RegieSocialCardProps {
  barId: string;
  ownerUid: string;
  social: BarSocialExtension | null;
  onSocialSaved: (social: BarSocialExtension) => void;
  onError: (msg: string) => void;
}

export const RegieSocialCard: React.FC<RegieSocialCardProps> = ({
  barId,
  ownerUid,
  social,
  onSocialSaved,
  onError,
}) => {
  const [enabled, setEnabled] = useState(social?.enabled ?? false);
  const [headline, setHeadline] = useState(
    social?.headline || 'Vous passez une bonne soirée ?'
  );
  const [googleReviewUrl, setGoogleReviewUrl] = useState(social?.googleReviewUrl || '');
  const [instagramUrl, setInstagramUrl] = useState(social?.instagramUrl || '');
  const [tiktokUrl, setTiktokUrl] = useState(social?.tiktokUrl || '');
  const [facebookUrl, setFacebookUrl] = useState(social?.facebookUrl || '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (social) {
      setEnabled(social.enabled);
      setHeadline(social.headline || 'Vous passez une bonne soirée ?');
      setGoogleReviewUrl(social.googleReviewUrl || '');
      setInstagramUrl(social.instagramUrl || '');
      setTiktokUrl(social.tiktokUrl || '');
      setFacebookUrl(social.facebookUrl || '');
    }
  }, [social]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveBarSocial({
        barId,
        ownerUid,
        enabled,
        headline,
        googleReviewUrl,
        instagramUrl,
        tiktokUrl,
        facebookUrl,
      });
      onSocialSaved(res.social);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2200);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-amber-500/25 bg-[#0A0A0C] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Star className="h-5 w-5 text-amber-400" />
          <h3 className="font-display text-lg font-semibold text-white">
            Fidélisation & Avis Google
          </h3>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-4 w-4 accent-amber-500"
          />
          <span>Afficher aux clients</span>
        </label>
      </div>
      <p className="mt-1 text-xs text-zinc-400">
        Proposez discrètement de noter le bar sur Google Maps ou suivre vos réseaux après une demande ou dans le Pass Habitué.
      </p>

      <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-2.5">
        <input
          type="text"
          maxLength={80}
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          placeholder="Phrase d’invitation..."
          className="min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white focus:border-amber-400 focus:outline-none"
        />
        <input
          type="text"
          value={googleReviewUrl}
          onChange={(e) => setGoogleReviewUrl(e.target.value)}
          placeholder="Lien Google Maps / Avis Google (ex: https://g.page/r/...)"
          className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white placeholder:text-zinc-500"
        />
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={instagramUrl}
            onChange={(e) => setInstagramUrl(e.target.value)}
            placeholder="Instagram (https://instagram.com/...)"
            className="min-h-[38px] rounded-xl border border-white/15 bg-black px-3 text-xs text-white placeholder:text-zinc-500"
          />
          <input
            type="text"
            value={tiktokUrl}
            onChange={(e) => setTiktokUrl(e.target.value)}
            placeholder="TikTok (https://tiktok.com/@...)"
            className="min-h-[38px] rounded-xl border border-white/15 bg-black px-3 text-xs text-white placeholder:text-zinc-500"
          />
        </div>
        <input
          type="text"
          value={facebookUrl}
          onChange={(e) => setFacebookUrl(e.target.value)}
          placeholder="Facebook (optionnel)"
          className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white placeholder:text-zinc-500"
        />
        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-black hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
          >
            {savedNotice ? <Check className="h-3.5 w-3.5" /> : null}
            <span>
              {savedNotice
                ? 'Liens enregistrés'
                : saving
                ? 'Enregistrement...'
                : 'Enregistrer les liens'}
            </span>
          </button>
        </div>
      </form>
    </section>
  );
};

interface RegieTvBackupCardProps {
  barId: string;
  ownerUid: string;
  tvBackup: BarTvBackupExtension | null;
  onTvBackupSaved: (tvBackup: BarTvBackupExtension) => void;
  onError: (msg: string) => void;
}

export const RegieTvBackupCard: React.FC<RegieTvBackupCardProps> = ({
  barId,
  ownerUid,
  tvBackup,
  onTvBackupSaved,
  onError,
}) => {
  const [enabled, setEnabled] = useState(tvBackup?.enabled ?? true);
  const [inactivitySec, setInactivitySec] = useState(tvBackup?.inactivitySec ?? 45);
  const [message, setMessage] = useState(
    tvBackup?.message || 'Mode Secours TV actif · La musique continue automatiquement'
  );
  const [playlist, setPlaylist] = useState<TvBackupPlaylistItem[]>(tvBackup?.playlist || []);
  const [newTitle, setNewTitle] = useState('');
  const [newArtist, setNewArtist] = useState('');
  const [newYoutubeUrl, setNewYoutubeUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (tvBackup) {
      setEnabled(tvBackup.enabled);
      setInactivitySec(tvBackup.inactivitySec || 45);
      setMessage(
        tvBackup.message || 'Mode Secours TV actif · La musique continue automatiquement'
      );
      setPlaylist(tvBackup.playlist || []);
    }
  }, [tvBackup]);

  const handleAddClip = () => {
    const videoId = extractYouTubeVideoId(newYoutubeUrl);
    if (!videoId) {
      onError('Collez un lien YouTube ou un identifiant vidéo valide (11 caractères).');
      return;
    }
    if (playlist.length >= 12) return;
    setPlaylist((prev) => [
      ...prev,
      {
        id: `bk_${Date.now()}_${prev.length + 1}`,
        title: newTitle.trim() || 'Sélection secours',
        artist: newArtist.trim() || 'Ambiance continue',
        youtubeVideoId: videoId,
      },
    ]);
    setNewTitle('');
    setNewArtist('');
    setNewYoutubeUrl('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveBarTvBackup({
        barId,
        ownerUid,
        enabled,
        inactivitySec,
        message,
        playlist,
      });
      onTvBackupSaved(res.tvBackup);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2200);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Enregistrement du mode secours impossible.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-red-500/25 bg-[#0A0A0C] p-5 lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="h-5 w-5 text-red-400" />
          <div>
            <h3 className="font-display text-lg font-semibold text-white">
              Mode « Secours TV » anti-coupure Régie
            </h3>
            <p className="text-xs text-zinc-400">
              Si l’ordinateur DJ se met en veille ou perd le réseau, la TV enchaîne cette sélection (ou l’ambiance intégrée) sans laisser la salle dans le silence.
            </p>
          </div>
        </div>
        <label className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-white/10 bg-black px-3 text-xs font-medium text-zinc-200 cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-4 w-4 accent-red-600"
          />
          <span>Protection active</span>
        </label>
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-3">
          <div>
            <label className="text-[11px] text-zinc-400">Délai avant bascule auto</label>
            <select
              value={inactivitySec}
              onChange={(e) => setInactivitySec(Number(e.target.value))}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white"
            >
              <option value={30}>30 secondes</option>
              <option value={45}>45 secondes (Recommandé)</option>
              <option value={60}>1 minute</option>
              <option value={90}>1 min 30</option>
              <option value={120}>2 minutes</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="text-[11px] text-zinc-400">Message affiché sur l’écran TV</label>
            <input
              type="text"
              maxLength={160}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white"
            />
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-black p-3 space-y-2.5">
          <p className="text-[11px] font-semibold text-zinc-300">
            Sélection YouTube de secours ({playlist.length}/12) ·{' '}
            <span className="font-normal text-zinc-500">
              Si vide, la TV joue automatiquement la boucle Lounge intégrée.
            </span>
          </p>
          <div className="grid gap-2 sm:grid-cols-12">
            <input
              type="text"
              value={newYoutubeUrl}
              onChange={(e) => setNewYoutubeUrl(e.target.value)}
              placeholder="Lien YouTube ou ID (ex: https://youtu.be/...)"
              className="sm:col-span-5 min-h-[38px] rounded-lg border border-white/15 bg-[#0A0A0C] px-2.5 text-xs text-white"
            />
            <input
              type="text"
              maxLength={120}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Titre (ex: Mix Afro Lounge)"
              className="sm:col-span-3 min-h-[38px] rounded-lg border border-white/15 bg-[#0A0A0C] px-2.5 text-xs text-white"
            />
            <input
              type="text"
              maxLength={80}
              value={newArtist}
              onChange={(e) => setNewArtist(e.target.value)}
              placeholder="Artiste / DJ"
              className="sm:col-span-2 min-h-[38px] rounded-lg border border-white/15 bg-[#0A0A0C] px-2.5 text-xs text-white"
            />
            <button
              type="button"
              onClick={handleAddClip}
              className="sm:col-span-2 inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Ajouter</span>
            </button>
          </div>

          {playlist.length > 0 && (
            <div className="divide-y divide-white/10 pt-1">
              {playlist.map((clip, idx) => (
                <div key={clip.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">
                      {idx + 1}. {clip.title} — <span className="text-zinc-400">{clip.artist}</span>
                    </p>
                    <p className="font-mono text-[10px] text-zinc-500">YouTube ID : {clip.youtubeVideoId}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPlaylist(playlist.filter((_, i) => i !== idx))}
                    className="h-8 w-8 shrink-0 rounded-lg text-zinc-500 hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="mx-auto h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
          >
            {savedNotice ? <Check className="h-3.5 w-3.5" /> : null}
            <span>
              {savedNotice
                ? 'Mode Secours enregistré'
                : saving
                ? 'Sauvegarde...'
                : 'Enregistrer le Secours TV'}
            </span>
          </button>
        </div>
      </form>
    </section>
  );
};
