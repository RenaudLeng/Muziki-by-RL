import {Disc3, FolderUp, Search, Trash2} from 'lucide-react';
import React from 'react';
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
  onLibrarySearchChange: (val: string) => void;
  onLibraryGenreChange: (val: string) => void;
  onImportAudioFiles: (files: FileList | null) => Promise<void>;
  onSelectEditTrack: (track: LocalTrackMetaDocument | null) => void;
  onSaveEditedTrack: (e: React.FormEvent) => Promise<void>;
  onDeleteLocalTrack: (track: LocalTrackMetaDocument) => Promise<void>;
}

export const RegieLibrarySection: React.FC<RegieLibrarySectionProps> = ({
  localLibrary,
  storedAudioIds,
  importingFiles,
  librarySearch,
  libraryGenre,
  editingTrack,
  onLibrarySearchChange,
  onLibraryGenreChange,
  onImportAudioFiles,
  onSelectEditTrack,
  onSaveEditedTrack,
  onDeleteLocalTrack,
}) => {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-lg font-semibold text-white">
              Bibliothèque audio locale (IndexedDB)
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Vos fichiers MP3/WAV/M4A restent sur cet ordinateur sans jamais être envoyés sur Firebase.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-500">
            <FolderUp className="h-4 w-4" />
            <span>{importingFiles ? 'Importation...' : 'Importer des fichiers audio'}</span>
            <input
              type="file"
              multiple
              accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
              onChange={(e) => void onImportAudioFiles(e.target.files)}
              className="hidden"
            />
          </label>
        </div>

        {localLibrary.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-white/10 py-12 text-center text-sm text-zinc-400">
            <Disc3 className="mx-auto h-8 w-8 text-zinc-500" />
            <p className="mt-2">
              Importez vos morceaux locaux pour que les clients puissent les sélectionner et alimenter la playlist d’ambiance.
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
                  placeholder="Rechercher titre ou artiste..."
                  className="w-full rounded-xl border border-white/15 bg-black py-2 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {['Tous', ...REGIE_GENRES].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => onLibraryGenreChange(g)}
                    className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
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

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 text-xs text-zinc-400">
                  <tr>
                    <th className="py-2.5 pr-4 font-medium">Titre / Artiste</th>
                    <th className="py-2.5 px-3 font-medium">Genre</th>
                    <th className="py-2.5 px-3 font-medium">Durée</th>
                    <th className="py-2.5 px-3 font-medium">Stockage PC</th>
                    <th className="py-2.5 px-3 font-medium">Clients</th>
                    <th className="py-2.5 px-3 font-medium">Ambiance</th>
                    <th className="py-2.5 pl-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {localLibrary
                    .filter((t) => {
                      if (libraryGenre !== 'Tous' && t.genre !== libraryGenre) return false;
                      const q = librarySearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
                      );
                    })
                    .map((track) => {
                      const hasLocalBlob = storedAudioIds.has(track.id);
                      return (
                        <tr key={track.id} className="hover:bg-white/[0.02]">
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
                              {hasLocalBlob ? 'Prêt en local' : 'Absent sur ce PC'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-xs">
                            {track.available ? 'Visible' : 'Masqué'}
                          </td>
                          <td className="py-3 px-3 text-xs">{track.inAmbient ? 'Oui' : 'Non'}</td>
                          <td className="py-3 pl-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onSelectEditTrack(track)}
                                className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10 cursor-pointer"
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
