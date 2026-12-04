import React from 'react';
import { X } from 'lucide-react';

interface LanguageGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export const LanguageGuideModal: React.FC<LanguageGuideModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="language-guide-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-black/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#13161D] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-black/[0.07] dark:border-white/[0.07] pb-4">
          <div>
            <h2
              id="language-guide-title"
              className="font-display text-lg font-semibold text-neutral-950 dark:text-neutral-50"
            >
              Shona, Ndebele &amp; Code-Switching Guide
            </h2>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              How Solex preserves Zimbabwean linguistic authenticity during transcription.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close language guide"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.08] dark:hover:text-neutral-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
          <div>
            <h3 className="font-semibold text-neutral-950 dark:text-neutral-100">
              Auto-Detect / Mixed (Code-Switching)
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
              Many Zimdancehall, Afro-pop, Gospel, and Amapiano songs switch between Shona,
              Ndebele, and English mid-hook. Mixed mode instructs the model to preserve every
              phrase in the exact language sung instead of translating lines into English.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="rounded-lg border border-black/[0.07] dark:border-white/[0.08] bg-neutral-50 dark:bg-[#0B0D11] p-3.5">
              <h4 className="text-xs font-semibold text-neutral-950 dark:text-neutral-100">
                Shona (chiShona)
              </h4>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                Preserves whistled sibilants and labiovelar digraphs such as <span className="font-mono">zv</span>,{' '}
                <span className="font-mono">sv</span>, <span className="font-mono">dzv</span>,{' '}
                <span className="font-mono">ts</span>, and <span className="font-mono">ng&apos;</span>.
              </p>
            </div>

            <div className="rounded-lg border border-black/[0.07] dark:border-white/[0.08] bg-neutral-50 dark:bg-[#0B0D11] p-3.5">
              <h4 className="text-xs font-semibold text-neutral-950 dark:text-neutral-100">
                Ndebele (isiNdebele)
              </h4>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                Preserves lateral fricatives and dental/palatal clicks including{' '}
                <span className="font-mono">hl</span>, <span className="font-mono">dl</span>,{' '}
                <span className="font-mono">ngc</span>, <span className="font-mono">nq</span>, and{' '}
                <span className="font-mono">nx</span>.
              </p>
            </div>
          </div>

          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Tip: If a verse mixes slang, street idioms, or artist names, click any line in the
            Lyrics Sheet to edit inline or use &ldquo;Re-transcribe with Language Hint&rdquo; to
            bias the vocal model toward a single language.
          </p>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-400 px-4 py-2 text-xs font-semibold text-white dark:text-neutral-950"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
