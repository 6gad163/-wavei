import React from 'react';
import { AudioLines, Plus, Trash2 } from 'lucide-react';
import type { TrackRecord } from '../types/lyrics';
import { formatDisplayTime, getLanguageModeLabel } from '../utils/lyricsFormat';

interface RecentTracksSidebarProps {
  tracks: TrackRecord[];
  activeTrackId: string | null;
  onSelectTrack: (trackId: string) => void;
  onDeleteTrack: (trackId: string) => void;
  onNewUpload: () => void;
}

export const RecentTracksSidebar: React.FC<RecentTracksSidebarProps> = ({
  tracks,
  activeTrackId,
  onSelectTrack,
  onDeleteTrack,
  onNewUpload,
}) => {
  return (
    <aside
      aria-label="Recent tracks"
      className="flex flex-col rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#13161D]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-black/[0.07] dark:border-white/[0.07] px-4 py-3.5">
        <div>
          <h2 className="font-display text-sm font-semibold text-neutral-950 dark:text-neutral-100">
            Recent Tracks
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
            {tracks.length} {tracks.length === 1 ? 'session' : 'sessions'} saved
          </p>
        </div>
        <button
          type="button"
          onClick={onNewUpload}
          className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.1] dark:border-white/[0.12] px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New</span>
        </button>
      </div>

      {tracks.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <AudioLines
            className="mx-auto mb-2.5 h-6 w-6 text-neutral-400 dark:text-neutral-500"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
            No saved tracks yet
          </p>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Upload a song to keep its transcript ready here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
          {tracks.map((track) => {
            const isActive = track.id === activeTrackId;
            const languageLabel =
              track.detectedLanguages.length > 0
                ? track.detectedLanguages.slice(0, 2).join(' / ')
                : getLanguageModeLabel(track.languageMode);

            return (
              <li key={track.id} className="group relative flex items-center">
                <button
                  type="button"
                  onClick={() => onSelectTrack(track.id)}
                  aria-current={isActive ? 'true' : undefined}
                  className={`flex-1 min-w-0 px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500 ${
                    isActive
                      ? 'bg-amber-500/[0.08] dark:bg-amber-400/[0.09]'
                      : 'hover:bg-neutral-50 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`truncate text-sm font-medium ${
                        isActive
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-neutral-900 dark:text-neutral-100'
                      }`}
                    >
                      {track.title}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums truncate">
                    <span className="truncate">{languageLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDisplayTime(track.durationSeconds)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{track.lines.length} lines</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteTrack(track.id)}
                  aria-label={`Delete ${track.title}`}
                  className="mr-2 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-neutral-400 hover:bg-red-500/10 hover:text-red-600 dark:text-neutral-500 dark:hover:text-red-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
};
