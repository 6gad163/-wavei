import React, { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { TrackRecord } from '../types/lyrics';
import { exportAsLrc, exportAsSrt, exportAsTxt } from '../utils/lyricsFormat';

interface ExportBarProps {
  track: TrackRecord;
  includeTranslations?: boolean;
}

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeBaseFilename(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'solex_lyrics';
}

export const ExportBar: React.FC<ExportBarProps> = ({ track, includeTranslations = false }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const plain = exportAsTxt(track, true, includeTranslations);
    try {
      await navigator.clipboard.writeText(plain);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback copy via textarea if clipboard permission is restricted
      const ta = document.createElement('textarea');
      ta.value = plain;
      ta.setAttribute('readonly', '');
      ta.style.position = 'absolute';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const baseName = sanitizeBaseFilename(track.title);

  return (
    <section
      id="export-panel"
      aria-label="Export and share lyrics"
      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#13161D] px-4 sm:px-5 py-4"
    >
      <div>
        <h2 className="font-display text-sm font-semibold text-neutral-950 dark:text-neutral-100">
          Export &amp; Share
        </h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Copy clean lyrics or download time-coded subtitle and karaoke files.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-2 rounded-lg border border-black/[0.12] dark:border-white/[0.12] bg-neutral-50 dark:bg-[#1A1E28] hover:bg-neutral-100 dark:hover:bg-white/[0.07] px-3.5 py-2 text-xs font-semibold text-neutral-900 dark:text-neutral-100 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Copied Lyrics</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy Lyrics</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() =>
            triggerFileDownload(
              `${baseName}.txt`,
              exportAsTxt(track, true, includeTranslations),
              'text/plain',
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.12] dark:border-white/[0.12] px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>.txt</span>
        </button>

        <button
          type="button"
          onClick={() => triggerFileDownload(`${baseName}.srt`, exportAsSrt(track), 'application/x-subrip')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.12] dark:border-white/[0.12] px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>.srt</span>
        </button>

        <button
          type="button"
          onClick={() => triggerFileDownload(`${baseName}.lrc`, exportAsLrc(track), 'text/plain')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.12] dark:border-white/[0.12] px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>.lrc</span>
        </button>
      </div>
    </section>
  );
};
