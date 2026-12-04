import React, { useEffect, useRef, useState } from 'react';
import { Check, Languages, Pencil, Plus, RefreshCw, RotateCcw, Trash2, X } from 'lucide-react';
import type { DetectedLanguage, LanguageMode, LyricLine } from '../types/lyrics';
import { formatTimestamp } from '../utils/lyricsFormat';

interface LyricsEditorProps {
  lines: LyricLine[];
  activeLineIndex: number;
  autoFollow: boolean;
  showTranslations: boolean;
  retranscribeHint: LanguageMode;
  isRetranscribing: boolean;
  onToggleAutoFollow: () => void;
  onToggleTranslations: () => void;
  onJumpToTime: (seconds: number) => void;
  onUpdateLine: (
    lineId: string,
    patch: Partial<Pick<LyricLine, 'text' | 'translation' | 'section' | 'language'>>,
  ) => void;
  onUndoLine: (lineId: string) => void;
  onResetAllEdits: () => void;
  onDeleteLine: (lineId: string) => void;
  onAddLineAfter: (afterLineId: string | null) => void;
  onChangeRetranscribeHint: (mode: LanguageMode) => void;
  onRetranscribe: () => void;
}

const SECTION_CHOICES = [
  'Intro',
  'Verse 1',
  'Verse 2',
  'Verse 3',
  'Pre-Chorus',
  'Chorus',
  'Bridge',
  'Hook',
  'Outro',
];

const LINE_LANGUAGE_CHOICES: DetectedLanguage[] = [
  'Shona',
  'Ndebele',
  'English',
  'Mixed',
  'Instrumental',
];

export const LyricsEditor: React.FC<LyricsEditorProps> = ({
  lines,
  activeLineIndex,
  autoFollow,
  showTranslations,
  retranscribeHint,
  isRetranscribing,
  onToggleAutoFollow,
  onToggleTranslations,
  onJumpToTime,
  onUpdateLine,
  onUndoLine,
  onResetAllEdits,
  onDeleteLine,
  onAddLineAfter,
  onChangeRetranscribeHint,
  onRetranscribe,
}) => {
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [draftTranslation, setDraftTranslation] = useState('');
  const [draftSection, setDraftSection] = useState('Verse 1');
  const [draftLanguage, setDraftLanguage] = useState<DetectedLanguage>('Mixed');

  const lineRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const editInputRef = useRef<HTMLInputElement>(null);

  const hasAnyEdits = lines.some(
    (line) =>
      line.isEdited ||
      line.text !== line.originalText ||
      (line.translation ?? '') !== (line.originalTranslation ?? ''),
  );
  const hasAnyTranslations = lines.some((line) => Boolean(line.translation?.trim()));

  useEffect(() => {
    if (!autoFollow || activeLineIndex < 0) return;
    const activeLine = lines[activeLineIndex];
    if (!activeLine) return;
    const node = lineRefs.current[activeLine.id];
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeLineIndex, autoFollow, lines]);

  useEffect(() => {
    if (editingLineId && editInputRef.current) {
      editInputRef.current.focus();
    }
  }, [editingLineId]);

  const startEditing = (line: LyricLine) => {
    setEditingLineId(line.id);
    setDraftText(line.text);
    setDraftTranslation(line.translation ?? '');
    setDraftSection(line.section || 'Verse 1');
    setDraftLanguage(line.language || 'Mixed');
  };

  const commitEdit = (lineId: string) => {
    const cleaned = draftText.trim();
    if (cleaned) {
      const cleanedTrans = draftTranslation.trim();
      onUpdateLine(lineId, {
        text: cleaned,
        translation: cleanedTrans || undefined,
        section: draftSection,
        language: draftLanguage,
      });
    }
    setEditingLineId(null);
  };

  return (
    <section
      aria-label="Time-stamped lyrics editor"
      className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#13161D]"
    >
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.07] dark:border-white/[0.07] px-4 sm:px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="font-display text-base font-semibold text-neutral-950 dark:text-neutral-100">
            Lyrics Sheet
          </h2>
          <span className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
            {lines.length} {lines.length === 1 ? 'line' : 'lines'}
          </span>

          <button
            type="button"
            onClick={onToggleAutoFollow}
            aria-pressed={autoFollow}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              autoFollow
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                : 'border-black/[0.1] dark:border-white/[0.1] text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/[0.05]'
            }`}
          >
            Auto-follow: {autoFollow ? 'On' : 'Off'}
          </button>

          {hasAnyTranslations && (
            <button
              type="button"
              onClick={onToggleTranslations}
              aria-pressed={showTranslations}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                showTranslations
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : 'border-black/[0.1] dark:border-white/[0.1] text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/[0.05]'
              }`}
            >
              <Languages className="h-3.5 w-3.5" aria-hidden="true" />
              <span>English Translation: {showTranslations ? 'On' : 'Off'}</span>
            </button>
          )}

          {hasAnyEdits && (
            <button
              type="button"
              onClick={onResetAllEdits}
              className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.1] dark:border-white/[0.1] px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Edits</span>
            </button>
          )}
        </div>

        {/* Re-transcribe with Language Hint */}
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="solex-retranscribe-hint" className="sr-only">
            Language hint for re-transcription
          </label>
          <select
            id="solex-retranscribe-hint"
            value={retranscribeHint}
            disabled={isRetranscribing}
            onChange={(e) => onChangeRetranscribeHint(e.target.value as LanguageMode)}
            className="rounded-lg border border-black/[0.1] dark:border-white/[0.12] bg-neutral-50 dark:bg-[#0B0D11] px-2.5 py-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <option value="auto">Hint: Auto-Detect / Mixed</option>
            <option value="shona">Hint: Shona</option>
            <option value="ndebele">Hint: Ndebele</option>
            <option value="english">Hint: English</option>
          </select>

          <button
            type="button"
            disabled={isRetranscribing}
            onClick={onRetranscribe}
            className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.12] dark:border-white/[0.12] bg-white dark:bg-[#1A1E28] px-3 py-1.5 text-xs font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-white/[0.06] disabled:opacity-50 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRetranscribing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isRetranscribing ? 'Re-transcribing...' : 'Re-transcribe with Language Hint'}</span>
          </button>
        </div>
      </div>

      {/* Lyrics Lines */}
      {lines.length === 0 ? (
        <div className="px-5 py-12 text-center">
          <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
            No lyric lines in this transcript yet.
          </p>
          <button
            type="button"
            onClick={() => onAddLineAfter(null)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-black/[0.1] dark:border-white/[0.12] px-3 py-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.06]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add First Lyric Line</span>
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.06]" data-testid="lyrics-list">
          {lines.map((line, index) => {
            const isActive = index === activeLineIndex;
            const isEditing = editingLineId === line.id;
            const isModified = Boolean(
              line.isEdited ||
                line.text !== line.originalText ||
                (line.translation ?? '') !== (line.originalTranslation ?? ''),
            );

            return (
              <li
                key={line.id}
                ref={(el) => {
                  lineRefs.current[line.id] = el;
                }}
                data-active={isActive ? 'true' : 'false'}
                className={`group px-4 sm:px-5 py-2.5 sm:py-3 transition-colors ${
                  isActive
                    ? 'bg-amber-500/[0.08] dark:bg-amber-400/[0.08]'
                    : 'hover:bg-neutral-50/90 dark:hover:bg-white/[0.025]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4">
                  {/* Timestamp & Metadata column */}
                  <div className="flex items-center justify-between sm:justify-start sm:w-52 shrink-0 gap-2.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onJumpToTime(line.startTime)}
                      aria-label={`Jump to ${formatTimestamp(line.startTime)}`}
                      className={`font-mono text-xs font-medium tabular-nums rounded px-2 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                        isActive
                          ? 'bg-amber-600 text-white dark:bg-amber-400 dark:text-neutral-950'
                          : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-white/[0.06] dark:text-neutral-300 dark:hover:bg-white/[0.12]'
                      }`}
                    >
                      {formatTimestamp(line.startTime)}
                    </button>

                    <span className="text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                      {line.section}
                      <span aria-hidden="true"> · </span>
                      {line.language}
                    </span>
                  </div>

                  {/* Lyric text or Inline Editor */}
                  <div className="flex-1 min-w-0">
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          commitEdit(line.id);
                        }}
                        className="space-y-2.5"
                      >
                        <label htmlFor={`edit-line-${line.id}`} className="sr-only">
                          Edit lyric line at {formatTimestamp(line.startTime)}
                        </label>
                        <input
                          ref={editInputRef}
                          id={`edit-line-${line.id}`}
                          type="text"
                          value={draftText}
                          onChange={(e) => setDraftText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setEditingLineId(null);
                            }
                          }}
                          className="w-full rounded-lg border border-amber-500/60 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm sm:text-base text-neutral-950 dark:text-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                        />

                        <div>
                          <label htmlFor={`edit-translation-${line.id}`} className="sr-only">
                            English translation for line at {formatTimestamp(line.startTime)}
                          </label>
                          <input
                            id={`edit-translation-${line.id}`}
                            type="text"
                            placeholder="Optional English translation..."
                            value={draftTranslation}
                            onChange={(e) => setDraftTranslation(e.target.value)}
                            className="w-full rounded-lg border border-black/[0.1] dark:border-white/[0.12] bg-neutral-50 dark:bg-[#0B0D11] px-3 py-1.5 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 placeholder:text-neutral-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <label htmlFor={`edit-section-${line.id}`} className="sr-only">
                              Section label
                            </label>
                            <select
                              id={`edit-section-${line.id}`}
                              value={draftSection}
                              onChange={(e) => setDraftSection(e.target.value)}
                              className="rounded-md border border-black/[0.1] dark:border-white/[0.12] bg-neutral-50 dark:bg-[#0B0D11] px-2 py-1 text-xs text-neutral-800 dark:text-neutral-200"
                            >
                              {SECTION_CHOICES.map((sec) => (
                                <option key={sec} value={sec}>
                                  {sec}
                                </option>
                              ))}
                            </select>

                            <label htmlFor={`edit-lang-${line.id}`} className="sr-only">
                              Line language
                            </label>
                            <select
                              id={`edit-lang-${line.id}`}
                              value={draftLanguage}
                              onChange={(e) => setDraftLanguage(e.target.value as DetectedLanguage)}
                              className="rounded-md border border-black/[0.1] dark:border-white/[0.12] bg-neutral-50 dark:bg-[#0B0D11] px-2 py-1 text-xs text-neutral-800 dark:text-neutral-200"
                            >
                              {LINE_LANGUAGE_CHOICES.map((lang) => (
                                <option key={lang} value={lang}>
                                  {lang}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="submit"
                              className="inline-flex items-center gap-1 rounded-md bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-400 px-2.5 py-1 text-xs font-semibold text-white dark:text-neutral-950"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingLineId(null)}
                              className="inline-flex items-center gap-1 rounded-md border border-black/[0.1] dark:border-white/[0.12] px-2.5 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.06]"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Cancel</span>
                            </button>
                          </div>
                        </div>
                      </form>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onJumpToTime(line.startTime)}
                          className="flex-1 text-left rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                        >
                          <span
                            className={`block text-sm sm:text-base leading-relaxed ${
                              isActive
                                ? 'font-semibold text-neutral-950 dark:text-white'
                                : 'font-normal text-neutral-800 dark:text-neutral-200'
                            }`}
                          >
                            {line.text}
                            {isModified && (
                              <span className="ml-2 text-xs font-normal text-amber-700 dark:text-amber-300">
                                · Edited
                              </span>
                            )}
                          </span>
                          {showTranslations && line.translation && (
                            <span className="mt-0.5 block text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 italic">
                              {line.translation}
                            </span>
                          )}
                        </button>

                        <div className="flex items-center gap-1 shrink-0 opacity-90 sm:opacity-60 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => startEditing(line)}
                            aria-label={`Edit line ${index + 1}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.08] dark:hover:text-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>

                          {isModified && (
                            <button
                              type="button"
                              onClick={() => onUndoLine(line.id)}
                              aria-label={`Undo edits on line ${index + 1}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-amber-700 hover:bg-amber-500/15 dark:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                            >
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onAddLineAfter(line.id)}
                            aria-label={`Add line after line ${index + 1}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.08] dark:hover:text-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteLine(line.id)}
                            aria-label={`Delete line ${index + 1}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-400 hover:bg-red-500/10 hover:text-red-600 dark:text-neutral-500 dark:hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
