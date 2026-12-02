import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Calendar,
  HandHeart,
  Megaphone,
  MessageSquareText,
  Music,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { PresentationCategory } from '@/types';
import { useEngineStore, useWorkspaceStore } from '@/store';

const CATEGORY_ICON: Record<PresentationCategory, React.FC<{ className?: string }>> = {
  welcome: Sparkles,
  prayer: HandHeart,
  worship: Music,
  scripture: BookOpen,
  sermon: MessageSquareText,
  announcement: Megaphone,
  custom: Calendar,
};

const CATEGORY_DOT_COLOR: Record<PresentationCategory, string> = {
  welcome: '#14B8A6',
  prayer: '#10B981',
  worship: '#3B82F6',
  scripture: '#F59E0B',
  sermon: '#6366F1',
  announcement: '#F97316',
  custom: '#9CA3AF',
};

export const PlaylistPanel: React.FC = () => {
  const playlists = useWorkspaceStore((s) => s.playlists);
  const presentations = useWorkspaceStore((s) => s.presentations);
  const activePlaylistId = useWorkspaceStore((s) => s.activePlaylistId);
  const activeServiceItemId = useWorkspaceStore((s) => s.activeServiceItemId);
  const selectPlaylist = useWorkspaceStore((s) => s.selectPlaylist);
  const createPlaylist = useWorkspaceStore((s) => s.createPlaylist);
  const deletePlaylist = useWorkspaceStore((s) => s.deletePlaylist);
  const selectServiceItem = useWorkspaceStore((s) => s.selectServiceItem);
  const createBlankServiceItem = useWorkspaceStore((s) => s.createBlankServiceItem);
  const reorderServiceItems = useWorkspaceStore((s) => s.reorderServiceItems);
  const removeServiceItem = useWorkspaceStore((s) => s.removeServiceItem);

  const livePresentationId = useEngineStore((s) => s.outputState.presentationId);

  const [addingPlaylist, setAddingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [addingItem, setAddingItem] = useState(false);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemCategory, setNewItemCategory] = useState<PresentationCategory>('custom');
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const activePlaylist =
    playlists.find((p) => p.id === activePlaylistId) ?? playlists[0] ?? null;

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    await createPlaylist(newPlaylistName);
    setNewPlaylistName('');
    setAddingPlaylist(false);
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemTitle.trim()) return;
    await createBlankServiceItem(newItemTitle, newItemCategory);
    setNewItemTitle('');
    setAddingItem(false);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Service Selector Header */}
      <div className="border-b border-[#303640] p-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
            Service Playlists
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setAddingPlaylist((v) => !v)}
              title="Create new service playlist"
              className="flex h-7 items-center gap-1 rounded-xs border border-[#303640] bg-[#101216] px-2 text-[11px] font-medium text-[#F5F5F5] transition-colors hover:border-[#3B82F6] hover:text-[#3B82F6]"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </button>
            {playlists.length > 1 && activePlaylist && (
              <button
                type="button"
                onClick={() => void deletePlaylist(activePlaylist.id)}
                title="Delete current playlist"
                className="flex h-7 w-7 items-center justify-center rounded-xs border border-[#303640] bg-[#101216] text-[#9CA3AF] transition-colors hover:border-[#EF4444] hover:text-[#EF4444]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <select
          aria-label="Select service playlist"
          value={activePlaylist?.id ?? ''}
          onChange={(e) => void selectPlaylist(e.target.value)}
          className="h-8 w-full rounded-xs border border-[#303640] bg-[#101216] px-2 text-xs font-medium text-[#F5F5F5] focus:border-[#3B82F6] focus:outline-none"
        >
          {playlists.map((pl) => (
            <option key={pl.id} value={pl.id}>
              {pl.name} ({pl.items.length})
            </option>
          ))}
        </select>

        {addingPlaylist && (
          <form onSubmit={(e) => void handleCreatePlaylist(e)} className="mt-2 flex gap-1.5">
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="e.g., Evening Worship"
              autoFocus
              className="h-8 min-w-0 flex-1 rounded-xs border border-[#303640] bg-[#101216] px-2 text-xs text-[#F5F5F5] placeholder-[#9CA3AF]/60 focus:border-[#3B82F6] focus:outline-none"
            />
            <button
              type="submit"
              className="h-8 rounded-xs bg-[#3B82F6] px-2.5 text-xs font-medium text-white hover:bg-[#2563EB]"
            >
              Add
            </button>
          </form>
        )}
      </div>

      {/* Ordered Service Items */}
      <div className="flex-1 overflow-y-auto p-2">
        <div className="mb-1.5 flex items-center justify-between px-1">
          <span className="text-[11px] font-medium text-[#9CA3AF]">
            Order of Service ({activePlaylist?.items.length ?? 0})
          </span>
          <button
            type="button"
            onClick={() => setAddingItem((v) => !v)}
            className="flex items-center gap-1 text-[11px] font-medium text-[#3B82F6] hover:underline"
          >
            <Plus className="h-3 w-3" />
            Add Item
          </button>
        </div>

        {addingItem && (
          <form
            onSubmit={(e) => void handleCreateItem(e)}
            className="mb-2 space-y-1.5 rounded-xs border border-[#303640] bg-[#101216] p-2"
          >
            <input
              type="text"
              value={newItemTitle}
              onChange={(e) => setNewItemTitle(e.target.value)}
              placeholder="Service item title"
              autoFocus
              className="h-8 w-full rounded-xs border border-[#303640] bg-[#1C2027] px-2 text-xs text-[#F5F5F5] focus:border-[#3B82F6] focus:outline-none"
            />
            <div className="flex gap-1.5">
              <select
                aria-label="Service item category"
                value={newItemCategory}
                onChange={(e) => setNewItemCategory(e.target.value as PresentationCategory)}
                className="h-8 flex-1 rounded-xs border border-[#303640] bg-[#1C2027] px-2 text-xs text-[#F5F5F5] focus:border-[#3B82F6] focus:outline-none"
              >
                <option value="welcome">Welcome</option>
                <option value="prayer">Prayer</option>
                <option value="worship">Worship</option>
                <option value="scripture">Scripture</option>
                <option value="sermon">Sermon</option>
                <option value="announcement">Announcement</option>
                <option value="custom">Custom</option>
              </select>
              <button
                type="submit"
                className="h-8 rounded-xs bg-[#3B82F6] px-3 text-xs font-medium text-white hover:bg-[#2563EB]"
              >
                Create
              </button>
            </div>
          </form>
        )}

        <ul className="space-y-1" role="list" aria-label="Service playlist items">
          {activePlaylist?.items.map((item, idx) => {
            const Icon = CATEGORY_ICON[item.category] ?? Calendar;
            const pres = presentations[item.presentationId];
            const slideCount = pres?.slides.length ?? 0;
            const isSelected = item.id === activeServiceItemId;
            const isOnAir = livePresentationId === item.presentationId;

            return (
              <li
                key={item.id}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null && dragIndex !== idx) {
                    void reorderServiceItems(dragIndex, idx);
                  }
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
                className={`group flex items-center gap-2 rounded-xs border px-2 py-2 transition-colors ${
                  isSelected
                    ? 'border-[#3B82F6] bg-[#3B82F6]/15 text-[#F5F5F5]'
                    : 'border-transparent bg-[#101216]/70 text-[#F5F5F5] hover:border-[#303640] hover:bg-[#232832]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => void selectServiceItem(item.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span
                    className="h-6 w-1 shrink-0 rounded-xs"
                    style={{ backgroundColor: CATEGORY_DOT_COLOR[item.category] }}
                  />
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-medium">{item.title}</span>
                      {isOnAir && (
                        <span
                          title="Currently live on audience output"
                          className="h-2 w-2 shrink-0 rounded-full bg-[#22C55E]"
                        />
                      )}
                    </div>
                    <div className="text-[10px] text-[#9CA3AF] tabular-nums">
                      {slideCount} {slideCount === 1 ? 'slide' : 'slides'}
                    </div>
                  </div>
                </button>

                <div
                  className={`shrink-0 items-center gap-0.5 ${
                    isSelected ? 'flex' : 'hidden group-hover:flex'
                  }`}
                >
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void reorderServiceItems(idx, idx - 1)}
                    title="Move item up"
                    className="flex h-6 w-6 items-center justify-center rounded-xs text-[#9CA3AF] hover:bg-[#1C2027] hover:text-[#F5F5F5] disabled:opacity-25"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === (activePlaylist.items.length ?? 1) - 1}
                    onClick={() => void reorderServiceItems(idx, idx + 1)}
                    title="Move item down"
                    className="flex h-6 w-6 items-center justify-center rounded-xs text-[#9CA3AF] hover:bg-[#1C2027] hover:text-[#F5F5F5] disabled:opacity-25"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeServiceItem(item.id)}
                    title="Remove from playlist"
                    className="flex h-6 w-6 items-center justify-center rounded-xs text-[#9CA3AF] hover:bg-[#1C2027] hover:text-[#EF4444]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};
