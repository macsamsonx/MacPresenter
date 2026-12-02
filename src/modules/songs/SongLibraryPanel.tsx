import React, { useMemo, useState } from 'react';
import { Music, Plus, PlusCircle, Search, Trash2, X } from 'lucide-react';
import type { SlideSectionType, SongRecord } from '@/types';
import { SECTION_METADATA } from '@/types';
import { useWorkspaceStore } from '@/store';

export const SongLibraryPanel: React.FC = () => {
  const songs = useWorkspaceStore((s) => s.songs);
  const addSongToActiveService = useWorkspaceStore((s) => s.addSongToActiveService);
  const saveSongRecord = useWorkspaceStore((s) => s.saveSongRecord);
  const deleteSongRecord = useWorkspaceStore((s) => s.deleteSongRecord);

  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('Local Worship Team');
  const [keySig, setKeySig] = useState('G');
  const [verse1, setVerse1] = useState('');
  const [chorus, setChorus] = useState('');

  const filteredSongs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return songs;
    return songs.filter(
      (song) =>
        song.title.toLowerCase().includes(q) ||
        song.author.toLowerCase().includes(q) ||
        song.sections.some((sec) => sec.lyrics.toLowerCase().includes(q)),
    );
  }, [songs, query]);

  const handleSaveNewSong = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !verse1.trim()) return;
    const now = Date.now();
    const sections: Array<{ id: string; label: string; sectionType: SlideSectionType; lyrics: string }> = [
      {
        id: `sec-v1-${now.toString(36)}`,
        label: 'Verse 1',
        sectionType: 'verse',
        lyrics: verse1.trim(),
      },
    ];
    if (chorus.trim()) {
      sections.push({
        id: `sec-c1-${now.toString(36)}`,
        label: 'Chorus',
        sectionType: 'chorus',
        lyrics: chorus.trim(),
      });
    }

    const record: SongRecord = {
      id: `song-${now.toString(36)}`,
      title: title.trim(),
      author: author.trim() || 'Local Worship Team',
      copyrightNote: 'Local Church Library',
      keySignature: keySig.trim() || undefined,
      sections,
      updatedAt: now,
    };

    await saveSongRecord(record);
    setTitle('');
    setVerse1('');
    setChorus('');
    setCreating(false);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b border-[#303640] p-2.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
            Song Library ({songs.length})
          </span>
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="flex h-7 items-center gap-1 rounded-xs border border-[#303640] bg-[#101216] px-2 text-[11px] font-medium text-[#F5F5F5] hover:border-[#3B82F6] hover:text-[#3B82F6]"
          >
            {creating ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {creating ? 'Cancel' : 'New Song'}
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search songs or lyrics…"
            className="h-8 w-full rounded-xs border border-[#303640] bg-[#101216] pr-2 pl-8 text-xs text-[#F5F5F5] placeholder-[#9CA3AF]/60 focus:border-[#3B82F6] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {creating && (
          <form
            onSubmit={(e) => void handleSaveNewSong(e)}
            className="mb-2.5 space-y-2 rounded-xs border border-[#3B82F6]/60 bg-[#101216] p-2.5"
          >
            <div className="text-[11px] font-semibold text-[#F5F5F5]">Create Song</div>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Song title"
              className="h-8 w-full rounded-xs border border-[#303640] bg-[#1C2027] px-2 text-xs text-[#F5F5F5] focus:border-[#3B82F6] focus:outline-none"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Author / Team"
                className="h-8 flex-1 rounded-xs border border-[#303640] bg-[#1C2027] px-2 text-xs text-[#F5F5F5] focus:border-[#3B82F6] focus:outline-none"
              />
              <input
                type="text"
                value={keySig}
                onChange={(e) => setKeySig(e.target.value)}
                placeholder="Key"
                className="h-8 w-14 rounded-xs border border-[#303640] bg-[#1C2027] px-2 text-center text-xs text-[#F5F5F5] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
            <textarea
              required
              rows={3}
              value={verse1}
              onChange={(e) => setVerse1(e.target.value)}
              placeholder="Verse 1 lyrics…"
              className="w-full rounded-xs border border-[#303640] bg-[#1C2027] p-2 text-xs text-[#F5F5F5] focus:border-[#3B82F6] focus:outline-none"
            />
            <textarea
              rows={3}
              value={chorus}
              onChange={(e) => setChorus(e.target.value)}
              placeholder="Chorus lyrics (optional)…"
              className="w-full rounded-xs border border-[#303640] bg-[#1C2027] p-2 text-xs text-[#F5F5F5] focus:border-[#3B82F6] focus:outline-none"
            />
            <button
              type="submit"
              className="h-8 w-full rounded-xs bg-[#3B82F6] text-xs font-medium text-white hover:bg-[#2563EB]"
            >
              Save to Offline Library
            </button>
          </form>
        )}

        <div className="space-y-1.5">
          {filteredSongs.map((song) => (
            <div
              key={song.id}
              className="rounded-xs border border-[#303640] bg-[#101216] p-2 transition-colors hover:border-[#3B82F6]/60"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <Music className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
                    <span className="truncate text-xs font-semibold text-[#F5F5F5]">
                      {song.title}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#9CA3AF]">
                    {song.author}
                    {song.keySignature ? ` · Key ${song.keySignature}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void addSongToActiveService(song.id)}
                    title="Add song to active service playlist"
                    className="flex h-7 items-center gap-1 rounded-xs bg-[#3B82F6] px-2 text-[11px] font-medium text-white hover:bg-[#2563EB]"
                  >
                    <PlusCircle className="h-3 w-3" />
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteSongRecord(song.id)}
                    title="Delete song from library"
                    className="flex h-7 w-7 items-center justify-center rounded-xs border border-[#303640] text-[#9CA3AF] hover:border-[#EF4444] hover:text-[#EF4444]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap gap-1">
                {song.sections.map((sec) => {
                  const meta = SECTION_METADATA[sec.sectionType];
                  return (
                    <span
                      key={sec.id}
                      className="rounded-xs px-1.5 py-0.5 text-[10px] font-medium text-white"
                      style={{ backgroundColor: `${meta.color}33`, border: `1px solid ${meta.color}66` }}
                    >
                      {sec.label}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}

          {filteredSongs.length === 0 && (
            <div className="py-6 text-center text-xs text-[#9CA3AF]">
              No matching songs found.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
