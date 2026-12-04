import { createPartFromUri, GoogleGenAI, ThinkingLevel, Type, type Part } from '@google/genai';
import type { DetectedLanguage, LanguageMode, TranscriptionApiResponse } from '../src/types/lyrics';
import { normalizeParsedLines, parseTranscriptionText } from '../src/utils/lyricsFormat';

const INLINE_AUDIO_LIMIT_BYTES = 5 * 1024 * 1024; // Use Gemini Files API above 5 MB (e.g., 5+ min tracks)

function getApiKey(): string | undefined {
  const key = (process.env.TRANSCRIPTION_API_KEY || process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return undefined;
  return key;
}

function buildMultilingualInstruction(languageMode: LanguageMode, durationHintSec?: number): string {
  const durationNote =
    durationHintSec && durationHintSec > 0
      ? `The audio file is approximately ${durationHintSec.toFixed(1)} seconds long. Transcribe the COMPLETE song from 0.0 seconds all the way to ${durationHintSec.toFixed(1)} seconds without skipping, summarizing, or truncating later verses, choruses, bridges, or outros. Ensure all startTime and endTime values stay within [0, ${durationHintSec.toFixed(1)}].`
      : 'Transcribe the COMPLETE audio track from start to finish without truncating later verses or outros. Estimate accurate startTime and endTime values in seconds from the beginning of the audio.';

  const modeDirective =
    languageMode === 'shona'
      ? `Primary language hint: SHONA (chiShona). Use standard Zimbabwean Shona orthography (zv, dzv, sv, ts, ny, ng', ch, bh, vh, mh). In the "text" field, keep every Shona word verbatim—do NOT translate "text" into English and do NOT substitute similar-sounding English words. Put the English meaning in the separate "translation" field.`
      : languageMode === 'ndebele'
        ? `Primary language hint: NORTHERN NDEBELE (isiNdebele saseZimbabwe). Preserve Ndebele clicks and digraphs accurately (hl, dl, ngc, nq, nx, q, c, x, kh, ph, th, Tsh/Nj/Mb). In the "text" field, keep every Ndebele word verbatim—do NOT translate "text" into English. Put the English meaning in the separate "translation" field.`
        : languageMode === 'english'
          ? `Primary language hint: ENGLISH (including Zimbabwean/African English accents and proper nouns). Keep any intentional Shona or Ndebele ad-libs or names as sung.`
          : `Primary mode: AUTO-DETECT / MIXED CODE-SWITCHING (Shona, Northern Ndebele, and English). Zimbabwean music frequently switches between chiShona, isiNdebele, and English within the same verse, chorus, or even the same line. In the "text" field, preserve every word in the exact language sung—NEVER translate Shona or Ndebele lines into English inside "text", and NEVER force non-English vocals into English phonetic lookalikes. Put a natural English translation in the separate "translation" field whenever a line contains Shona or Ndebele.`;

  return [
    'You are Solex, a specialist music lyric transcriber and translator fluent in Zimbabwean chiShona, isiNdebele, and English.',
    modeDirective,
    durationNote,
    'Break lyrics into natural musical lines (typically 2-6 seconds each) across the full duration of the song.',
    'Label each line with its musical section (e.g., Intro, Verse 1, Pre-Chorus, Chorus, Verse 2, Bridge, Outro) and the language of that line ("Shona", "Ndebele", "English", "Mixed", or "Instrumental").',
    'For lines sung in Shona, Ndebele, or Mixed languages, provide a concise, natural English translation in "translation". Leave "translation" empty when the line is purely English or Instrumental.',
    'If a passage is purely instrumental with no vocals, emit a concise "[Instrumental]" marker only for long instrumental breaks.',
  ].join('\n\n');
}

async function prepareAudioPart(
  ai: GoogleGenAI,
  buffer: Buffer,
  mimeType: string,
  fileName: string,
): Promise<{ part: Part; uploadedFileName?: string }> {
  if (buffer.length <= INLINE_AUDIO_LIMIT_BYTES) {
    return {
      part: {
        inlineData: {
          mimeType,
          data: buffer.toString('base64'),
        },
      },
    };
  }

  // Use Gemini Files API for larger / 5+ minute tracks so we avoid inlineData size limits
  const blob = new Blob([new Uint8Array(buffer)], { type: mimeType });
  let uploaded = await ai.files.upload({
    file: blob,
    config: {
      mimeType,
      displayName: fileName,
    },
  });

  // Poll briefly if file state is still PROCESSING
  const maxPolls = 15;
  for (let i = 0; i < maxPolls; i++) {
    if (!uploaded.state || uploaded.state === 'ACTIVE') break;
    if (uploaded.state === 'FAILED') {
      throw new Error('Uploaded audio file could not be processed by the transcription service.');
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
    if (uploaded.name) {
      uploaded = await ai.files.get({ name: uploaded.name });
    }
  }

  if (!uploaded.uri) {
    throw new Error('Audio upload completed without a file URI.');
  }

  return {
    part: createPartFromUri(uploaded.uri, uploaded.mimeType || mimeType),
    uploadedFileName: uploaded.name,
  };
}

async function generateWithRetry(
  ai: GoogleGenAI,
  request: Parameters<GoogleGenAI['models']['generateContent']>[0],
) {
  const delays = [1500, 3500];
  let lastError: unknown;
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      return await ai.models.generateContent(request);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('"code":503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('"code":429');
      if (!isTransient || attempt === delays.length) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }
  }
  throw lastError;
}

export async function transcribeAudioBuffer(params: {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
  languageMode: LanguageMode;
  durationHintSec?: number;
}): Promise<TranscriptionApiResponse> {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error(
      'Missing server transcription API key. Configure GEMINI_API_KEY or TRANSCRIPTION_API_KEY in Settings > Secrets.',
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const mimeType = params.mimeType || 'audio/mpeg';
  const instruction = buildMultilingualInstruction(params.languageMode, params.durationHintSec);
  const durationBound = params.durationHintSec && params.durationHintSec > 0 ? params.durationHintSec : 0;

  let uploadedFileName: string | undefined;

  try {
    const prepared = await prepareAudioPart(ai, params.buffer, mimeType, params.fileName);
    uploadedFileName = prepared.uploadedFileName;

    const structuredResponse = await generateWithRetry(ai, {
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          prepared.part,
          {
            text: 'Transcribe the complete vocals of this entire song from beginning to end with accurate timestamps in seconds, section labels, per-line language tags, and English translations for Shona/Ndebele lines.',
          },
        ],
      },
      config: {
        systemInstruction: instruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detectedLanguages: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            summaryNote: {
              type: Type.STRING,
            },
            lines: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  startTime: { type: Type.NUMBER },
                  endTime: { type: Type.NUMBER },
                  text: { type: Type.STRING },
                  translation: { type: Type.STRING },
                  section: { type: Type.STRING },
                  language: { type: Type.STRING },
                },
                required: ['startTime', 'endTime', 'text', 'section', 'language'],
              },
            },
          },
          required: ['lines', 'detectedLanguages'],
        },
      },
    });

    const jsonStr = (structuredResponse.text ?? '{}').trim();
    let parsed: {
      lines?: Array<{
        startTime?: number;
        endTime?: number;
        text?: string;
        translation?: string;
        section?: string;
        language?: string;
      }>;
      detectedLanguages?: DetectedLanguage[];
      summaryNote?: string;
    } = {};

    try {
      parsed = JSON.parse(jsonStr) as typeof parsed;
    } catch {
      const fallbackLines = parseTranscriptionText(jsonStr, durationBound, params.languageMode);
      parsed = {
        lines: fallbackLines,
        detectedLanguages: Array.from(new Set(fallbackLines.map((l) => l.language))),
      };
    }

    const normalizedLines = normalizeParsedLines(
      parsed.lines ?? [],
      durationBound,
      params.languageMode,
    );

    if (normalizedLines.length === 0) {
      throw new Error(
        'No intelligible vocals were detected in this audio track. If the song is instrumental-heavy, try boosting vocal clarity or selecting a specific language hint.',
      );
    }

    const langs: DetectedLanguage[] =
      Array.isArray(parsed.detectedLanguages) && parsed.detectedLanguages.length > 0
        ? parsed.detectedLanguages
        : Array.from(new Set(normalizedLines.map((l) => l.language)));

    return {
      lines: normalizedLines,
      detectedLanguages: langs,
      languageMode: params.languageMode,
      summaryNote: parsed.summaryNote,
      modelUsed: 'gemini-4-hydrogen',
    };
  } finally {
    if (uploadedFileName) {
      await ai.files.delete({ name: uploadedFileName }).catch(() => {});
    }
  }
}
