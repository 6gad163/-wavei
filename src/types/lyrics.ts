export type LanguageMode = 'auto' | 'shona' | 'ndebele' | 'english';

export type DetectedLanguage = 'Shona' | 'Ndebele' | 'English' | 'Mixed' | 'Instrumental';

export type LyricSection =
  | 'Intro'
  | 'Verse 1'
  | 'Verse 2'
  | 'Verse 3'
  | 'Pre-Chorus'
  | 'Chorus'
  | 'Bridge'
  | 'Outro'
  | 'Hook'
  | 'Line';

export interface LyricLine {
  id: string;
  startTime: number;
  endTime: number;
  text: string;
  originalText: string;
  translation?: string;
  originalTranslation?: string;
  section: string;
  language: DetectedLanguage;
  isEdited?: boolean;
}

export interface TrackRecord {
  id: string;
  title: string;
  fileName: string;
  fileSizeBytes: number;
  durationSeconds: number;
  languageMode: LanguageMode;
  detectedLanguages: DetectedLanguage[];
  createdAt: string;
  updatedAt: string;
  lines: LyricLine[];
  waveformPeaks: number[];
  isSample?: boolean;
  sampleKey?: 'mwedzi' | 'emakhaya';
  audioUrl?: string;
  summaryNote?: string;
  modelUsed?: string;
}

export type ProcessingStage =
  | 'idle'
  | 'validating'
  | 'uploading'
  | 'isolating'
  | 'transcribing'
  | 'complete'
  | 'error';

export interface AudioValidationResult {
  valid: boolean;
  error?: string;
  warning?: string;
  extension?: string;
}

export interface TranscriptionApiResponse {
  lines: Array<{
    startTime: number;
    endTime: number;
    text: string;
    translation?: string;
    section?: string;
    language?: DetectedLanguage;
  }>;
  detectedLanguages: DetectedLanguage[];
  languageMode: LanguageMode;
  summaryNote?: string;
  modelUsed?: string;
  isDemoFallback?: boolean;
}
