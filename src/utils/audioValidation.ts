import type { AudioValidationResult } from '../types/lyrics';

export const SUPPORTED_AUDIO_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.ogg', '.flac'] as const;

export const SUPPORTED_AUDIO_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/ogg',
  'application/ogg',
  'audio/flac',
  'audio/x-flac',
]);

export const MAX_AUDIO_FILE_BYTES = 100 * 1024 * 1024; // 100 MB (supports 5-10+ min songs)
export const MIN_AUDIO_FILE_BYTES = 256;

export function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx === -1) return '';
  return fileName.slice(idx).toLowerCase();
}

export function validateAudioFileMeta(
  fileName: string,
  mimeType: string,
  sizeBytes: number,
): AudioValidationResult {
  const ext = getFileExtension(fileName);
  const extAllowed = (SUPPORTED_AUDIO_EXTENSIONS as readonly string[]).includes(ext);
  const normalizedMime = mimeType.toLowerCase().split(';')[0].trim();
  const mimeAllowed = normalizedMime === '' || SUPPORTED_AUDIO_MIME_TYPES.has(normalizedMime);

  if (!extAllowed && !SUPPORTED_AUDIO_MIME_TYPES.has(normalizedMime)) {
    return {
      valid: false,
      extension: ext,
      error: `Unsupported file format (${ext || normalizedMime || 'unknown'}). Upload .mp3, .wav, .m4a, .ogg, or .flac audio.`,
    };
  }

  if (normalizedMime !== '' && !mimeAllowed && !extAllowed) {
    return {
      valid: false,
      extension: ext,
      error: `Unsupported audio MIME type (${normalizedMime}). Upload .mp3, .wav, .m4a, .ogg, or .flac.`,
    };
  }

  if (!Number.isFinite(sizeBytes) || sizeBytes < MIN_AUDIO_FILE_BYTES) {
    return {
      valid: false,
      extension: ext,
      error: 'The selected audio file appears empty or corrupt (too small to decode).',
    };
  }

  if (sizeBytes > MAX_AUDIO_FILE_BYTES) {
    return {
      valid: false,
      extension: ext,
      error: 'Audio file exceeds the 100 MB upload limit. Compress or trim the track and try again.',
    };
  }

  return {
    valid: true,
    extension: ext,
  };
}

export interface AudioSignalAnalysis {
  rms: number;
  peak: number;
  isTooQuiet: boolean;
  isSilent: boolean;
}

export function analyzeAudioSamples(samples: Float32Array): AudioSignalAnalysis {
  if (samples.length === 0) {
    return { rms: 0, peak: 0, isTooQuiet: true, isSilent: true };
  }

  let sumSq = 0;
  let peak = 0;
  const step = Math.max(1, Math.floor(samples.length / 48_000));
  let count = 0;

  for (let i = 0; i < samples.length; i += step) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
    sumSq += samples[i] * samples[i];
    count++;
  }

  const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
  return {
    rms,
    peak,
    isSilent: peak < 0.001,
    isTooQuiet: rms < 0.004,
  };
}

export function extractWaveformPeaks(samples: Float32Array, barCount = 72): number[] {
  if (samples.length === 0 || barCount <= 0) {
    return Array.from({ length: Math.max(1, barCount) }, () => 0.15);
  }
  const blockSize = Math.max(1, Math.floor(samples.length / barCount));
  const peaks: number[] = [];
  let maxPeak = 0.0001;

  for (let b = 0; b < barCount; b++) {
    const start = b * blockSize;
    const end = Math.min(samples.length, start + blockSize);
    let blockMax = 0;
    const stride = Math.max(1, Math.floor((end - start) / 40));
    for (let i = start; i < end; i += stride) {
      const v = Math.abs(samples[i]);
      if (v > blockMax) blockMax = v;
    }
    if (blockMax > maxPeak) maxPeak = blockMax;
    peaks.push(blockMax);
  }

  return peaks.map((p) => Number(Math.max(0.1, Math.min(1, p / maxPeak)).toFixed(3)));
}

export function createDeterministicWaveform(seed: number, barCount = 72): number[] {
  const peaks: number[] = [];
  for (let i = 0; i < barCount; i++) {
    const wave =
      0.45 +
      0.28 * Math.sin(i * 0.34 + seed) +
      0.17 * Math.cos(i * 0.71 + seed * 1.7) +
      0.1 * Math.sin(i * 1.43);
    peaks.push(Number(Math.max(0.14, Math.min(0.98, wave)).toFixed(3)));
  }
  return peaks;
}
