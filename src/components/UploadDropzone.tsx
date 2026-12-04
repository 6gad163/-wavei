import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileAudio, Loader2, Sparkles, UploadCloud } from 'lucide-react';
import type { LanguageMode, ProcessingStage } from '../types/lyrics';
import { formatDisplayTime, formatFileSize } from '../utils/lyricsFormat';

interface SelectedFileSummary {
  file: File;
  durationSeconds: number;
  isTooQuiet: boolean;
  isSilent: boolean;
}

interface UploadDropzoneProps {
  languageMode: LanguageMode;
  onChangeLanguageMode: (mode: LanguageMode) => void;
  stage: ProcessingStage;
  errorMessage: string | null;
  warningMessage: string | null;
  selectedSummary: SelectedFileSummary | null;
  onSelectFile: (file: File) => void;
  onStartTranscription: () => void;
  onLoadSample: (sampleKey: 'mwedzi' | 'emakhaya') => void;
  onDismiss?: () => void;
  canDismiss?: boolean;
}

const LANGUAGE_OPTIONS: Array<{ value: LanguageMode; label: string; hint: string }> = [
  {
    value: 'auto',
    label: 'Auto-Detect / Mixed',
    hint: 'Preserves Shona, Ndebele & English code-switching as sung',
  },
  {
    value: 'shona',
    label: 'Shona',
    hint: 'Optimized for chiShona orthography (zv, dzv, sv, ng\', ny)',
  },
  {
    value: 'ndebele',
    label: 'Ndebele',
    hint: 'Optimized for isiNdebele clicks & clusters (hl, dl, ngc, nq, x)',
  },
  {
    value: 'english',
    label: 'English',
    hint: 'Standard English with Zimbabwean proper noun preservation',
  },
];

const PROCESSING_STEPS: Array<{ key: ProcessingStage; label: string }> = [
  { key: 'uploading', label: 'Uploading audio' },
  { key: 'isolating', label: 'Isolating vocals & analyzing speech' },
  { key: 'transcribing', label: 'Generating time-stamped lyrics' },
];

export const UploadDropzone: React.FC<UploadDropzoneProps> = ({
  languageMode,
  onChangeLanguageMode,
  stage,
  errorMessage,
  warningMessage,
  selectedSummary,
  onSelectFile,
  onStartTranscription,
  onLoadSample,
  onDismiss,
  canDismiss,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const isBusy =
    stage === 'validating' ||
    stage === 'uploading' ||
    stage === 'isolating' ||
    stage === 'transcribing';

  const activeStepIndex = PROCESSING_STEPS.findIndex((s) => s.key === stage);
  const activeOption = LANGUAGE_OPTIONS.find((o) => o.value === languageMode) ?? LANGUAGE_OPTIONS[0];

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isBusy) return;
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      onSelectFile(dropped);
    }
  };

  return (
    <section
      aria-label="Upload and language setup"
      className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#13161D] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
            Transcribe a Track
          </h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            Upload .mp3, .wav, .m4a, .ogg, or .flac audio up to 100 MB (supports 5+ minute songs).
          </p>
        </div>

        {canDismiss && onDismiss && !isBusy && (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg border border-black/[0.1] dark:border-white/[0.12] px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
          >
            Back to Workspace
          </button>
        )}
      </div>

      {/* Language Selector */}
      <div className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
            Track Language Mode
          </span>
          <span className="text-xs text-neutral-500 dark:text-neutral-400">
            {activeOption.hint}
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label="Track Language Mode"
          className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl bg-neutral-100 dark:bg-[#0B0D11] p-1.5 border border-black/[0.06] dark:border-white/[0.06]"
        >
          {LANGUAGE_OPTIONS.map((option) => {
            const selected = languageMode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={isBusy}
                onClick={() => onChangeLanguageMode(option.value)}
                className={`rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                  selected
                    ? 'bg-white dark:bg-[#1E232E] text-neutral-950 dark:text-white shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-100'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isBusy) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`mt-5 rounded-xl border border-dashed transition-colors p-6 sm:p-8 text-center ${
          isDragging
            ? 'border-amber-500 bg-amber-500/[0.06]'
            : 'border-neutral-300 dark:border-white/[0.14] bg-neutral-50/70 dark:bg-[#0B0D11]/60'
        }`}
      >
        <input
          ref={inputRef}
          id="solex-audio-upload"
          type="file"
          accept=".mp3,.wav,.m4a,.ogg,.flac,audio/*"
          disabled={isBusy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onSelectFile(file);
            e.target.value = '';
          }}
          className="sr-only"
        />

        {isBusy ? (
          <div className="mx-auto max-w-md space-y-4 py-2">
            <div className="flex items-center justify-center gap-2.5 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              <Loader2 className="h-4 w-4 animate-spin text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>
                {stage === 'validating'
                  ? 'Inspecting audio signal...'
                  : PROCESSING_STEPS[Math.max(0, activeStepIndex)]?.label}
              </span>
            </div>
            {selectedSummary && selectedSummary.durationSeconds >= 180 && (
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Full-length track ({formatDisplayTime(selectedSummary.durationSeconds)}) — transcribing all verses from start to finish.
              </p>
            )}

            <ol className="space-y-2 text-left">
              {PROCESSING_STEPS.map((step, idx) => {
                const isDone = activeStepIndex > idx;
                const isCurrent = activeStepIndex === idx;
                return (
                  <li
                    key={step.key}
                    className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs ${
                      isCurrent
                        ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300 font-medium'
                        : isDone
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-neutral-400 dark:text-neutral-500'
                    }`}
                  >
                    <span>
                      0{idx + 1}. {step.label}
                    </span>
                    {isDone ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : isCurrent ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </div>
        ) : (
          <>
            <UploadCloud
              className="mx-auto h-8 w-8 text-neutral-400 dark:text-neutral-500"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-medium text-neutral-900 dark:text-neutral-100">
              Drag and drop an audio song file here
            </p>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              Supports MP3, WAV, M4A, OGG, and FLAC · Studio vocal separation &amp; code-switch preserving
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <label
                htmlFor="solex-audio-upload"
                className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-black/[0.12] dark:border-white/[0.14] bg-white dark:bg-[#1A1E28] px-4 py-2 text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
              >
                <FileAudio className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>Choose Audio File</span>
              </label>

              {selectedSummary && (
                <button
                  type="button"
                  onClick={onStartTranscription}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-400 px-4 py-2 text-sm font-semibold text-white dark:text-neutral-950 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Generate Lyrics</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Selected file metadata */}
      {selectedSummary && !isBusy && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-black/[0.07] dark:border-white/[0.08] bg-neutral-50 dark:bg-[#0B0D11]/80 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <FileAudio className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span className="truncate font-medium text-neutral-900 dark:text-neutral-100">
              {selectedSummary.file.name}
            </span>
          </div>
          <div className="flex items-center gap-2 text-neutral-500 dark:text-neutral-400 tabular-nums shrink-0">
            <span>{formatFileSize(selectedSummary.file.size)}</span>
            <span aria-hidden="true">·</span>
            <span>
              {selectedSummary.durationSeconds > 0
                ? formatDisplayTime(selectedSummary.durationSeconds)
                : 'Duration detected on play'}
            </span>
          </div>
        </div>
      )}

      {/* Warnings & Errors */}
      {warningMessage && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{warningMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Instant Sample Track Starters */}
      {!isBusy && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] dark:border-white/[0.06] pt-4 text-xs text-neutral-500 dark:text-neutral-400">
          <span>Want to test the studio player and editor first?</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onLoadSample('mwedzi')}
              className="rounded-lg border border-black/[0.1] dark:border-white/[0.1] px-3 py-1.5 font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
            >
              Load Shona / English Sample
            </button>
            <button
              type="button"
              onClick={() => onLoadSample('emakhaya')}
              className="rounded-lg border border-black/[0.1] dark:border-white/[0.1] px-3 py-1.5 font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
            >
              Load Ndebele / Mixed Sample
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
