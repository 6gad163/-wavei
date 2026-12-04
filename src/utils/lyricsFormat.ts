import type { DetectedLanguage, LanguageMode, LyricLine, TrackRecord } from '../types/lyrics';

export function clampSeconds(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds < 0) return 0;
  return seconds;
}

export function formatTimestamp(seconds: number): string {
  const safe = clampSeconds(seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const centis = Math.floor((safe - Math.floor(safe)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export function formatDisplayTime(seconds: number): string {
  const safe = clampSeconds(seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatSrtTime(seconds: number): string {
  const safe = clampSeconds(seconds);
  const totalMillis = Math.round(safe * 1000);
  const hours = Math.floor(totalMillis / 3_600_000);
  const mins = Math.floor((totalMillis % 3_600_000) / 60_000);
  const secs = Math.floor((totalMillis % 60_000) / 1000);
  const millis = totalMillis % 1000;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getLanguageModeLabel(mode: LanguageMode): string {
  switch (mode) {
    case 'auto':
      return 'Auto-Detect / Mixed';
    case 'shona':
      return 'Shona';
    case 'ndebele':
      return 'Ndebele';
    case 'english':
      return 'English';
  }
}

export function findActiveLineIndex(lines: LyricLine[], currentTime: number): number {
  if (lines.length === 0) return -1;
  const t = clampSeconds(currentTime);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (t >= line.startTime && t < line.endTime) {
      return i;
    }
  }
  // If playback is right at or slightly past the last line's start within track bounds
  const last = lines[lines.length - 1];
  if (t >= last.startTime && t <= last.endTime + 0.5) {
    return lines.length - 1;
  }
  return -1;
}

export function exportAsTxt(
  track: TrackRecord,
  includeSections = true,
  includeTranslations = false,
): string {
  const blocks: string[] = [];
  let lastSection = '';
  for (const line of track.lines) {
    const cleanText = line.text.trim();
    if (!cleanText) continue;
    if (includeSections && line.section && line.section !== lastSection) {
      if (blocks.length > 0) blocks.push('');
      blocks.push(`[${line.section}]`);
      lastSection = line.section;
    }
    blocks.push(cleanText);
    if (includeTranslations && line.translation && line.translation.trim()) {
      blocks.push(`(${line.translation.trim()})`);
    }
  }
  return blocks.join('\n');
}

export function exportAsLrc(track: TrackRecord): string {
  const header = [
    `[ti:${track.title}]`,
    `[la:${track.detectedLanguages.join(', ') || getLanguageModeLabel(track.languageMode)}]`,
    `[by:Solex Lyric Studio]`,
    '',
  ];
  const body = track.lines
    .filter((l) => l.text.trim().length > 0)
    .map((line) => `[${formatTimestamp(line.startTime)}]${line.text.trim()}`);
  return [...header, ...body].join('\n');
}

export function exportAsSrt(track: TrackRecord): string {
  const validLines = track.lines.filter((l) => l.text.trim().length > 0);
  return validLines
    .map((line, index) => {
      const start = clampSeconds(line.startTime);
      const end = Math.max(start + 0.5, clampSeconds(line.endTime));
      return `${index + 1}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${line.text.trim()}`;
    })
    .join('\n\n');
}

function normalizeLanguageTag(raw: unknown, fallback: LanguageMode): DetectedLanguage {
  if (typeof raw === 'string') {
    const lower = raw.toLowerCase();
    if (lower.includes('shona')) return 'Shona';
    if (lower.includes('ndebele')) return 'Ndebele';
    if (lower.includes('english')) return 'English';
    if (lower.includes('mix') || lower.includes('code')) return 'Mixed';
    if (lower.includes('instrument')) return 'Instrumental';
  }
  if (fallback === 'shona') return 'Shona';
  if (fallback === 'ndebele') return 'Ndebele';
  if (fallback === 'english') return 'English';
  return 'Mixed';
}

function parseTimestampToken(token: string): number | null {
  const match = token.trim().match(/^(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/);
  if (!match) return null;
  const mins = Number(match[1]);
  const secs = Number(match[2]);
  const frac = match[3] ? Number(`0.${match[3]}`) : 0;
  return mins * 60 + secs + frac;
}

export interface ParsedLineInput {
  startTime: number;
  endTime: number;
  text: string;
  translation?: string;
  section: string;
  language: DetectedLanguage;
}

export function normalizeParsedLines(
  rawLines: Array<{
    startTime?: number;
    endTime?: number;
    text?: string;
    translation?: string;
    section?: string;
    language?: unknown;
  }>,
  durationSeconds: number,
  fallbackLanguage: LanguageMode,
): ParsedLineInput[] {
  const cleaned = rawLines
    .map((item, idx): ParsedLineInput | null => {
      const text = (item.text ?? '').trim();
      if (!text) return null;
      const start =
        typeof item.startTime === 'number' && Number.isFinite(item.startTime)
          ? Math.max(0, item.startTime)
          : idx * 3.5;
      const rawEnd =
        typeof item.endTime === 'number' && Number.isFinite(item.endTime)
          ? Math.max(start + 0.6, item.endTime)
          : start + 3.2;
      const translation =
        typeof item.translation === 'string' && item.translation.trim()
          ? item.translation.trim()
          : undefined;
      return {
        startTime: Number(start.toFixed(2)),
        endTime: Number(rawEnd.toFixed(2)),
        text,
        translation,
        section: (item.section ?? 'Verse 1').trim() || 'Verse 1',
        language: normalizeLanguageTag(item.language, fallbackLanguage),
      };
    })
    .filter((item): item is ParsedLineInput => item !== null)
    .sort((a, b) => a.startTime - b.startTime);

  for (let i = 0; i < cleaned.length; i++) {
    const next = cleaned[i + 1];
    if (next && cleaned[i].endTime > next.startTime) {
      cleaned[i].endTime = Number(Math.max(cleaned[i].startTime + 0.4, next.startTime - 0.05).toFixed(2));
    }
    if (durationSeconds > 0 && cleaned[i].endTime > durationSeconds) {
      cleaned[i].endTime = Number(Math.max(cleaned[i].startTime + 0.4, durationSeconds).toFixed(2));
    }
  }

  return cleaned;
}

export function parseTranscriptionText(
  rawText: string,
  durationSeconds: number,
  fallbackLanguage: LanguageMode,
): ParsedLineInput[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  // Attempt JSON extraction (with or without markdown fences)
  const jsonCandidate = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  if (jsonCandidate.startsWith('{') || jsonCandidate.startsWith('[')) {
    try {
      const parsed = JSON.parse(jsonCandidate) as
        | { lines?: Array<Record<string, unknown>> }
        | Array<Record<string, unknown>>;
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.lines) ? parsed.lines : [];
      if (arr.length > 0) {
        return normalizeParsedLines(
          arr.map((row) => ({
            startTime: typeof row.startTime === 'number' ? row.startTime : Number(row.start ?? 0),
            endTime: typeof row.endTime === 'number' ? row.endTime : Number(row.end ?? 0),
            text: typeof row.text === 'string' ? row.text : String(row.lyric ?? ''),
            translation: typeof row.translation === 'string' ? row.translation : undefined,
            section: typeof row.section === 'string' ? row.section : 'Verse 1',
            language: row.language,
          })),
          durationSeconds,
          fallbackLanguage,
        );
      }
    } catch {
      // Fall through to line-by-line timestamp parser
    }
  }

  // Fallback: parse [MM:SS.xx] or [MM:SS] lines
  const textLines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const parsedRows: Array<{
    startTime: number;
    endTime: number;
    text: string;
    section: string;
    language: DetectedLanguage;
  }> = [];
  let currentSection = 'Verse 1';

  for (let i = 0; i < textLines.length; i++) {
    const line = textLines[i];
    const sectionOnly = line.match(/^\[([A-Za-z0-9\s-]+)\]$/);
    if (sectionOnly && !parseTimestampToken(sectionOnly[1])) {
      currentSection = sectionOnly[1].trim();
      continue;
    }
    const tsMatch = line.match(/^\[(\d{1,2}:\d{2}(?:[.,]\d{1,3})?)\]\s*(.+)$/);
    if (tsMatch) {
      const start = parseTimestampToken(tsMatch[1]) ?? i * 3.5;
      parsedRows.push({
        startTime: start,
        endTime: start + 3.5,
        text: tsMatch[2].trim(),
        section: currentSection,
        language: normalizeLanguageTag(undefined, fallbackLanguage),
      });
    } else {
      const start = parsedRows.length > 0 ? parsedRows[parsedRows.length - 1].startTime + 3.5 : 0;
      parsedRows.push({
        startTime: start,
        endTime: start + 3.5,
        text: line,
        section: currentSection,
        language: normalizeLanguageTag(undefined, fallbackLanguage),
      });
    }
  }

  return normalizeParsedLines(parsedRows, durationSeconds, fallbackLanguage);
}

export function buildLyricLines(parsed: ParsedLineInput[]): LyricLine[] {
  return parsed.map((item, idx) => ({
    id: `line-${idx + 1}-${Math.round(item.startTime * 100)}`,
    startTime: item.startTime,
    endTime: item.endTime,
    text: item.text,
    originalText: item.text,
    translation: item.translation,
    originalTranslation: item.translation,
    section: item.section,
    language: item.language,
    isEdited: false,
  }));
}
