import {
  AlertTriangle,
  CheckSquare,
  Disc3,
  Eye,
  EyeOff,
  FolderUp,
  Link2,
  Radio,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {formatDuration} from '../../services/mizikiEngine';
import {LocalTrackMetaDocument} from '../../types/miziki';

export const REGIE_GENRES = [
  'Afrobeats',
  'Ndombolo',
  'Coupé-Décalé',
  'Amapiano',
  'Bikutsi',
  'Zouk',
  'Hip-Hop',
  'R&B',
  'Lounge',
  'Autre',
];

interface RegieLibrarySectionProps {
  localLibrary: LocalTrackMetaDocument[];
  storedAudioIds: Set<string>;
  importingFiles: boolean;
  librarySearch: string;
  libraryGenre: string;
  editingTrack: LocalTrackMetaDocument | null;
  batchBusy?: boolean;
  importNotice?: string | null;
  onClearImportNotice?: () => void;
  onLibrarySearchChange: (val: string) => void;
  onLibraryGenreChange: (val: string) => void;
  onImportAudioFiles: (files: FileList | null) => Promise<void>;
  onReattachTrackFile?: (track: LocalTrackMetaDocument, file: File | null) => Promise<void>;
  onSelectEditTrack: (track: LocalTrackMetaDocument | null) => void;
  onSaveEditedTrack: (e: React.FormEvent) => Promise<void>;
  onDeleteLocalTrack: (track: LocalTrackMetaDocument) => Promise<void>;
  onBatchUpdateTracks?: (
    tracks: LocalTrackMetaDocument[],
    patch: {inAmbient?: boolean; available?: boolean}
  ) => Promise<void>;
}

export const RegieLibrarySection: React.FC<RegieLibrarySectionProps> = ({
  localLibrary,
  storedAudioIds,
  importingFiles,
  librarySearch,
  libraryGenre,
  editingTrack,
  batchBusy = false,
  importNotice = null,
  onClearImportNotice,
  onLibrarySearchChange,
  onLibraryGenreChange,
  onImportAudioFiles,
  onReattachTrackFile,
  onSelectEditTrack,
  onSaveEditedTrack,
  onDeleteLocalTrack,
  onBatchUpdateTracks,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const missingTracks = useMemo(
    () => localLibrary.filter((t) => !storedAudioIds.has(t.id)),
    [localLibrary, storedAudioIds]
  );

  const visibleMissingTracks = useMemo(
    () => missingTracks.filter((t) => t.available),
    [missingTracks]
  );

  const filteredTracks = useMemo(
    () =>
      localLibrary.filter((t) => {
        if (libraryGenre !== 'Tous' && t.genre !== libraryGenre) return false;
        const q = librarySearch.trim().toLowerCase();
        if (!q) return true;
        return t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q);
      }),
    [localLibrary, libraryGenre, librarySearch]
  );

  const selectedFilteredTracks = useMemo(
    () => filteredTracks.filter((t) => selectedIds.has(t.id)),
    [filteredTracks, selectedIds]
  );

  const allFilteredSelected =
    filteredTracks.length > 0 && selectedFilteredTracks.length === filteredTracks.length;

  const targetTracks =
    selectedFilteredTracks.length > 0 ? selectedFilteredTracks : filteredTracks;

  const toggleTrackSelection = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        filteredTracks.forEach((t) => next.delete(t.id));
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        filteredTracks.forEach((t) => next.add(t.id));
        return next;
      });
    }
  };

  const runBatchAction = async (patch: {inAmbient?: boolean; available?: boolean}) => {
    if (!onBatchUpdateTracks || targetTracks.length === 0 || batchBusy) return;
    await onBatchUpdateTracks(targetTracks, patch);
    if (selectedFilteredTracks.length > 0) {
      setSelectedIds(new Set());
    }
  };
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-lg font-semibold text-white">
              Musiques enregistrées sur cet appareil
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Ajoutez vos fichiers MP3, WAV ou M4A : ils restent sur cet appareil et s’affichent aussitôt chez vos clients.
            </p>
          </div>
          <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-500 whitespace-nowrap">
            <FolderUp className="h-4 w-4" />
            <span>{importingFiles ? 'Importation...' : 'Ajouter des musiques'}</span>
            <input
              type="file"
              multiple
              accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
              onChange={(e) => {
                void onImportAudioFiles(e.target.files);
                e.currentTarget.value = '';
              }}
              className="hidden"
            />
          </label>
        </div>

        {importNotice && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-950/25 px-4 py-2.5 text-xs text-emerald-200">
            <span>{importNotice}</span>
            {onClearImportNotice && (
              <button
                type="button"
                onClick={onClearImportNotice}
                aria-label="Fermer la notification"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-emerald-300 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {missingTracks.length > 0 && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-amber-500/35 bg-amber-950/25 p-4 text-xs text-amber-100 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <p className="font-semibold text-white">
                  {missingTracks.length} fichier{missingTracks.length > 1 ? 's' : ''} audio absent
                  {missingTracks.length > 1 ? 's' : ''} sur ce navigateur
                </p>
                <p className="mt-0.5 text-amber-200/90">
                  La liste est synchronisée via le cloud, mais les fichiers MP3 restent enregistrés localement sur le navigateur ou l’adresse d’origine (ex. changement de PC ou passage sur Vercel).
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-black hover:bg-amber-400 whitespace-nowrap">
                <Link2 className="h-3.5 w-3.5" />
                <span>Relier mes MP3</span>
                <input
                  type="file"
                  multiple
                  accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
                  onChange={(e) => {
                    void onImportAudioFiles(e.target.files);
                    e.currentTarget.value = '';
                  }}
                  className="hidden"
                />
              </label>
              {visibleMissingTracks.length > 0 && onBatchUpdateTracks && (
                <button
                  type="button"
                  disabled={batchBusy}
                  onClick={() => void onBatchUpdateTracks(visibleMissingTracks, {available: false})}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-400/40 bg-black/50 px-3 py-1.5 font-medium text-amber-100 hover:bg-black/80 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>Masquer aux clients ({visibleMissingTracks.length})</span>
                </button>
              )}
            </div>
          </div>
        )}

        {localLibrary.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-white/10 px-4 py-12 text-center text-sm text-zinc-400">
            <Disc3 className="mx-auto h-8 w-8 text-zinc-500" />
            <p className="mt-2">
              Ajoutez vos musiques ici pour que les clients puissent les choisir et pour lancer l’ambiance automatique.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={librarySearch}
                  onChange={(e) => onLibrarySearchChange(e.target.value)}
                  placeholder="Chercher un titre ou artiste..."
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-black py-2 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {['Tous', ...REGIE_GENRES].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => onLibraryGenreChange(g)}
                    className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      libraryGenre === g
                        ? 'bg-red-600 font-semibold text-white'
                        : 'border border-white/10 bg-black text-zinc-400 hover:text-white'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            {onBatchUpdateTracks && filteredTracks.length > 0 && (
              <div className="mt-4 flex flex-col gap-2.5 rounded-xl border border-white/10 bg-black p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={toggleSelectAllFiltered}
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-white/10 px-3 text-xs font-medium text-zinc-200 hover:bg-white/5 whitespace-nowrap cursor-pointer"
                  >
                    {allFilteredSelected ? (
                      <CheckSquare className="h-4 w-4 text-red-400" />
                    ) : (
                      <Square className="h-4 w-4 text-zinc-500" />
                    )}
                    <span>
                      {allFilteredSelected ? 'Tout désélectionner' : 'Tout sélectionner'}
                    </span>
                  </button>
                  <span className="text-xs text-zinc-400 tabular-nums">
                    {selectedFilteredTracks.length > 0
                      ? `${selectedFilteredTracks.length} sélectionné(s)`
                      : `Tous les ${filteredTracks.length} affichés`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={batchBusy}
                    onClick={() => void runBatchAction({inAmbient: true})}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-600/15 px-3 text-xs font-semibold text-red-200 hover:bg-red-600/25 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <Radio className="h-3.5 w-3.5" />
                    <span>Ambiance ON</span>
                  </button>
                  <button
                    type="button"
                    disabled={batchBusy}
                    onClick={() => void runBatchAction({inAmbient: false})}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-medium text-zinc-300 hover:bg-white/5 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <span>Ambiance OFF</span>
                  </button>
                  <button
                    type="button"
                    disabled={batchBusy}
                    onClick={() => void runBatchAction({available: true})}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Afficher clients</span>
                  </button>
                  <button
                    type="button"
                    disabled={batchBusy}
                    onClick={() => void runBatchAction({available: false})}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-medium text-zinc-300 hover:bg-white/5 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Masquer clients</span>
                  </button>
                </div>
              </div>
            )}

            {/* Mobile Card List */}
            <div className="mt-4 divide-y divide-white/10 md:hidden">
              {filteredTracks.map((track) => {
                const hasLocalBlob = storedAudioIds.has(track.id);
                const isSelected = selectedIds.has(track.id);
                return (
                  <div key={track.id} className="py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-2.5">
                        {onBatchUpdateTracks && (
                          <button
                            type="button"
                            onClick={() => toggleTrackSelection(track.id)}
                            aria-label={`Sélectionner ${track.title}`}
                            className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/5 cursor-pointer"
                          >
                            {isSelected ? (
                              <CheckSquare className="h-4 w-4 text-red-400" />
                            ) : (
                              <Square className="h-4 w-4 text-zinc-600" />
                            )}
                          </button>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">
                            {track.title}
                          </p>
                          <p className="truncate text-xs text-zinc-400">
                            {track.artist} · {track.genre} ·{' '}
                            <span className="font-mono tabular-nums">
                              {formatDuration(track.durationSec)}
                            </span>
                          </p>
                          <p className="mt-1 text-xs text-zinc-400">
                            <span className={hasLocalBlob ? 'text-emerald-400' : 'text-red-400'}>
                              {hasLocalBlob ? 'Prêt' : 'Absent'}
                            </span>
                            {' · '}
                            {track.available ? 'Visible' : 'Masqué'}
                            {track.inAmbient ? ' · Ambiance' : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {!hasLocalBlob && onReattachTrackFile && (
                          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 whitespace-nowrap">
                            <Link2 className="h-3.5 w-3.5" />
                            <span>Lier MP3</span>
                            <input
                              type="file"
                              accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
                              onChange={(e) => {
                                const file = e.target.files?.[0] || null;
                                void onReattachTrackFile(track, file);
                                e.currentTarget.value = '';
                              }}
                              className="hidden"
                            />
                          </label>
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectEditTrack(track)}
                          className="min-h-[40px] rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/10 cursor-pointer"
                        >
                          Modifier
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteLocalTrack(track)}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-red-400 hover:bg-red-500/15 cursor-pointer"
                          title="Supprimer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 text-xs text-zinc-400">
                  <tr>
                    {onBatchUpdateTracks && (
                      <th className="w-10 py-2.5 pr-2">
                        <button
                          type="button"
                          onClick={toggleSelectAllFiltered}
                          aria-label="Tout sélectionner"
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-zinc-400 hover:text-white cursor-pointer"
                        >
                          {allFilteredSelected ? (
                            <CheckSquare className="h-4 w-4 text-red-400" />
                          ) : (
                            <Square className="h-4 w-4 text-zinc-600" />
                          )}
                        </button>
                      </th>
                    )}
                    <th className="py-2.5 pr-4 font-medium">Titre / Artiste</th>
                    <th className="py-2.5 px-3 font-medium">Style</th>
                    <th className="py-2.5 px-3 font-medium">Durée</th>
                    <th className="py-2.5 px-3 font-medium">Fichier</th>
                    <th className="py-2.5 px-3 font-medium">Clients</th>
                    <th className="py-2.5 px-3 font-medium">Ambiance</th>
                    <th className="py-2.5 pl-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredTracks.map((track) => {
                    const hasLocalBlob = storedAudioIds.has(track.id);
                    const isSelected = selectedIds.has(track.id);
                    return (
                      <tr key={track.id} className="hover:bg-white/[0.02]">
                        {onBatchUpdateTracks && (
                          <td className="py-3 pr-2">
                            <button
                              type="button"
                              onClick={() => toggleTrackSelection(track.id)}
                              aria-label={`Sélectionner ${track.title}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded text-zinc-400 hover:text-white cursor-pointer"
                            >
                              {isSelected ? (
                                <CheckSquare className="h-4 w-4 text-red-400" />
                              ) : (
                                <Square className="h-4 w-4 text-zinc-600" />
                              )}
                            </button>
                          </td>
                        )}
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-white">{track.title}</p>
                          <p className="text-xs text-zinc-400">{track.artist}</p>
                        </td>
                        <td className="py-3 px-3 text-xs text-zinc-300">{track.genre}</td>
                        <td className="py-3 px-3 font-mono text-xs text-zinc-300 tabular-nums">
                          {formatDuration(track.durationSec)}
                        </td>
                        <td className="py-3 px-3 text-xs">
                          <span className={hasLocalBlob ? 'text-emerald-400' : 'text-red-400'}>
                            {hasLocalBlob ? 'Prêt sur cet appareil' : 'Absent'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-xs">
                          {track.available ? 'Visible' : 'Masqué'}
                        </td>
                        <td className="py-3 px-3 text-xs">{track.inAmbient ? 'Oui' : 'Non'}</td>
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {!hasLocalBlob && onReattachTrackFile && (
                              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 whitespace-nowrap">
                                <Link2 className="h-3.5 w-3.5" />
                                <span>Lier MP3</span>
                                <input
                                  type="file"
                                  accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0] || null;
                                    void onReattachTrackFile(track, file);
                                    e.currentTarget.value = '';
                                  }}
                                  className="hidden"
                                />
                              </label>
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectEditTrack(track)}
                              className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-white/10 cursor-pointer"
                            >
                              Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteLocalTrack(track)}
                              className="rounded-lg p-1.5 text-red-400 hover:bg-red-500/15 cursor-pointer"
                              title="Supprimer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Edit Modal */}
      {editingTrack && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={(e) => void onSaveEditedTrack(e)}
            className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 shadow-2xl"
          >
            <h3 className="font-display text-lg font-semibold text-white">
              Modifier les informations du morceau
            </h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs text-zinc-400">Titre</label>
                <input
                  type="text"
                  required
                  value={editingTrack.title}
                  onChange={(e) => onSelectEditTrack({...editingTrack, title: e.target.value})}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-[#000000] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400">Artiste</label>
                <input
                  type="text"
                  required
                  value={editingTrack.artist}
                  onChange={(e) => onSelectEditTrack({...editingTrack, artist: e.target.value})}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-[#000000] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400">Genre musical</label>
                <select
                  value={editingTrack.genre}
                  onChange={(e) => onSelectEditTrack({...editingTrack, genre: e.target.value})}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-[#000000] px-3 py-2 text-sm text-white"
                >
                  {REGIE_GENRES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-sm text-zinc-200">
                <input
                  type="checkbox"
                  checked={editingTrack.available}
                  onChange={(e) =>
                    onSelectEditTrack({...editingTrack, available: e.target.checked})
                  }
                  className="accent-red-600"
                />
                <span>Disponible dans le catalogue client</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-200">
                <input
                  type="checkbox"
                  checked={editingTrack.inAmbient}
                  onChange={(e) =>
                    onSelectEditTrack({...editingTrack, inAmbient: e.target.checked})
                  }
                  className="accent-red-600"
                />
                <span>Inclure dans la playlist d’ambiance automatique</span>
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => onSelectEditTrack(null)}
                className="rounded-xl border border-white/10 px-4 py-2 text-xs text-zinc-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
