import React from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { formatTimestamp } from '../utils/lyricsFormat';

export type PlaybackSpeed = 0.75 | 1 | 1.25;

interface AudioPlayerProps {
  title: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackSpeed: PlaybackSpeed;
  isMuted: boolean;
  waveformPeaks: number[];
  hasAudioSource: boolean;
  onTogglePlay: () => void;
  onSeek: (timeSeconds: number) => void;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
  onToggleMute: () => void;
}

const SPEED_OPTIONS: PlaybackSpeed[] = [0.75, 1, 1.25];

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  title,
  isPlaying,
  currentTime,
  duration,
  playbackSpeed,
  isMuted,
  waveformPeaks,
  hasAudioSource,
  onTogglePlay,
  onSeek,
  onChangeSpeed,
  onToggleMute,
}) => {
  const safeDuration = Math.max(0.1, duration);
  const progressRatio = Math.max(0, Math.min(1, currentTime / safeDuration));
  const peaks = waveformPeaks.length > 0 ? waveformPeaks : Array.from({ length: 64 }, () => 0.35);

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * safeDuration);
  };

  return (
    <section
      aria-label="Audio transport player"
      className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#13161D] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Play/Pause & Timestamp */}
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            disabled={!hasAudioSource}
            onClick={onTogglePlay}
            aria-label={isPlaying ? `Pause ${title}` : `Play ${title}`}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-neutral-950 disabled:opacity-40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#13161D]"
          >
            {isPlaying ? (
              <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-5 w-5 fill-current translate-x-0.5" aria-hidden="true" />
            )}
          </button>

          <div>
            <div className="font-mono text-sm sm:text-base font-medium text-neutral-950 dark:text-neutral-50 tabular-nums">
              <span>{formatTimestamp(currentTime)}</span>
              <span className="mx-1.5 text-neutral-400 dark:text-neutral-500">/</span>
              <span className="text-neutral-500 dark:text-neutral-400">
                {formatTimestamp(duration)}
              </span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {hasAudioSource
                ? isPlaying
                  ? 'Playing audio track'
                  : 'Ready — click any lyric timestamp to jump'
                : 'Audio file unavailable in session cache (lyrics still editable)'}
            </p>
          </div>
        </div>

        {/* Speed & Mute Controls */}
        <div className="flex items-center gap-2.5">
          <div
            role="group"
            aria-label="Playback speed"
            className="inline-flex items-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-neutral-100 dark:bg-[#0B0D11] p-0.5"
          >
            {SPEED_OPTIONS.map((speed) => {
              const active = playbackSpeed === speed;
              return (
                <button
                  key={speed}
                  type="button"
                  onClick={() => onChangeSpeed(speed)}
                  aria-pressed={active}
                  className={`rounded-md px-2.5 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                    active
                      ? 'bg-white dark:bg-[#1E232E] text-neutral-950 dark:text-white shadow-sm'
                      : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-100'
                  }`}
                >
                  {speed}x
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            aria-pressed={isMuted}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-300 dark:hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Interactive Waveform + Range Scrubber */}
      <div className="mt-4 space-y-2">
        <div
          onClick={handleWaveformClick}
          data-testid="waveform-seekbar"
          className="relative flex h-14 cursor-pointer items-center gap-[2px] sm:gap-[3px] rounded-lg bg-neutral-100/90 dark:bg-[#0B0D11] px-2.5 py-2 border border-black/[0.05] dark:border-white/[0.05]"
        >
          {peaks.map((peak, idx) => {
            const barRatio = (idx + 0.5) / peaks.length;
            const played = barRatio <= progressRatio;
            return (
              <span
                key={idx}
                aria-hidden="true"
                style={{ height: `${Math.round(peak * 100)}%` }}
                className={`flex-1 rounded-xs transition-colors duration-100 ${
                  played
                    ? 'bg-amber-600 dark:bg-amber-400'
                    : 'bg-neutral-300 dark:bg-white/[0.16]'
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="solex-seek-slider" className="sr-only">
            Seek playback position
          </label>
          <input
            id="solex-seek-slider"
            type="range"
            min={0}
            max={safeDuration}
            step={0.05}
            value={Math.min(currentTime, safeDuration)}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="h-1.5 w-full cursor-pointer accent-amber-600 dark:accent-amber-400"
          />
        </div>
      </div>
    </section>
  );
};
