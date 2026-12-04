import type { LanguageMode, LyricLine, TrackRecord } from '../types/lyrics';
import { createDeterministicWaveform } from './audioValidation';
import { buildLyricLines } from './lyricsFormat';

export function createSampleTracks(): TrackRecord[] {
  const mwedziLines = buildLyricLines([
    {
      startTime: 0.0,
      endTime: 3.0,
      text: 'Mwedzi wedu unobwinya pamusoro peHarare',
      translation: 'Our moon shines brightly above Harare',
      section: 'Verse 1',
      language: 'Shona',
    },
    {
      startTime: 3.0,
      endTime: 6.0,
      text: 'Mbira dzinorira husiku hwose, mwoyo unofara',
      translation: 'The mbira plays all night long, the heart rejoices',
      section: 'Verse 1',
      language: 'Shona',
    },
    {
      startTime: 6.0,
      endTime: 9.0,
      text: 'Underneath the jacaranda lights, tiri pamwe chete',
      translation: 'Underneath the jacaranda lights, we are together',
      section: 'Chorus',
      language: 'Mixed',
    },
    {
      startTime: 9.0,
      endTime: 12.0,
      text: 'Handei kunofara, usasare kumashure',
      translation: "Let's go celebrate, don't stay left behind",
      section: 'Chorus',
      language: 'Shona',
    },
    {
      startTime: 12.0,
      endTime: 15.0,
      text: 'Feel the rhythm in the street, zvinhu zvese zvakanaka',
      translation: 'Feel the rhythm in the street, everything is good',
      section: 'Verse 2',
      language: 'Mixed',
    },
    {
      startTime: 15.0,
      endTime: 18.0,
      text: 'Ngoma dzichidzvova kusvika mangwanani',
      translation: 'Drums pounding deep until the morning comes',
      section: 'Verse 2',
      language: 'Shona',
    },
    {
      startTime: 18.0,
      endTime: 21.0,
      text: 'Hold on to this melody before the morning comes',
      section: 'Bridge',
      language: 'English',
    },
    {
      startTime: 21.0,
      endTime: 24.0,
      text: 'Tichaimba zvakare, mwedzi wedu unopenya',
      translation: 'We will sing again, our moon is shining',
      section: 'Outro',
      language: 'Shona',
    },
  ]);

  const emakhayaLines = buildLyricLines([
    {
      startTime: 0.0,
      endTime: 3.0,
      text: 'Vuka ekuseni, ilanga seliphumile eBulawayo',
      translation: 'Wake up in the morning, the sun has risen in Bulawayo',
      section: 'Verse 1',
      language: 'Ndebele',
    },
    {
      startTime: 3.0,
      endTime: 6.0,
      text: 'Siyajabula namhlanje, ngiyabonga kakhulu',
      translation: 'We are joyful today, thank you so very much',
      section: 'Verse 1',
      language: 'Ndebele',
    },
    {
      startTime: 6.0,
      endTime: 9.0,
      text: 'Kubva kuBulawayo kusvika kuGweru, the beat never stops',
      translation: 'From Bulawayo all the way to Gweru, the beat never stops',
      section: 'Chorus',
      language: 'Mixed',
    },
    {
      startTime: 9.0,
      endTime: 12.0,
      text: 'Woza sidanse sonke, tichitamba pamwe chete',
      translation: 'Come let us dance together, dancing as one',
      section: 'Chorus',
      language: 'Mixed',
    },
    {
      startTime: 12.0,
      endTime: 15.0,
      text: 'Inhliziyo yami igcwele uthando nomculo',
      translation: 'My heart is full of love and music',
      section: 'Verse 2',
      language: 'Ndebele',
    },
    {
      startTime: 15.0,
      endTime: 18.0,
      text: 'Feel the bassline rolling straight from emakhaya',
      translation: 'Feel the bassline rolling straight from home',
      section: 'Verse 2',
      language: 'Mixed',
    },
    {
      startTime: 18.0,
      endTime: 21.0,
      text: 'Phakama manje, khuluma iqiniso lakho',
      translation: 'Rise up now, speak your truth',
      section: 'Bridge',
      language: 'Ndebele',
    },
    {
      startTime: 21.0,
      endTime: 24.0,
      text: 'Sihamba phambili, zvakanaka mufaro wedu',
      translation: 'We move forward, our joy is beautiful',
      section: 'Outro',
      language: 'Mixed',
    },
  ]);

  const now = new Date().toISOString();

  return [
    {
      id: 'sample-mwedzi-wedu',
      title: 'Mwedzi Wedu (Harare Nights)',
      fileName: 'mwedzi_wedu_sample.wav',
      fileSizeBytes: 1_058_444,
      durationSeconds: 24,
      languageMode: 'auto',
      detectedLanguages: ['Shona', 'English', 'Mixed'],
      createdAt: now,
      updatedAt: now,
      lines: mwedziLines,
      waveformPeaks: createDeterministicWaveform(1.4, 72),
      isSample: true,
      sampleKey: 'mwedzi',
      summaryNote: 'Sample Afro-fusion track demonstrating Shona & English code-switching.',
      modelUsed: 'Studio Sample',
    },
    {
      id: 'sample-emakhaya-vibes',
      title: 'Emakhaya Vibes (Bulawayo Groove)',
      fileName: 'emakhaya_vibes_sample.wav',
      fileSizeBytes: 1_058_444,
      durationSeconds: 24,
      languageMode: 'auto',
      detectedLanguages: ['Ndebele', 'Shona', 'English', 'Mixed'],
      createdAt: now,
      updatedAt: now,
      lines: emakhayaLines,
      waveformPeaks: createDeterministicWaveform(4.2, 72),
      isSample: true,
      sampleKey: 'emakhaya',
      summaryNote: 'Sample track blending Ndebele, Shona, and English verses.',
      modelUsed: 'Studio Sample',
    },
  ];
}

export function buildSampleReTranscribeLines(
  track: TrackRecord,
  languageHint: LanguageMode,
): LyricLine[] {
  const hintLabel =
    languageHint === 'shona'
      ? 'Shona'
      : languageHint === 'ndebele'
        ? 'Ndebele'
        : languageHint === 'english'
          ? 'English'
          : 'Mixed';

  return track.lines.map((line) => ({
    ...line,
    language: languageHint === 'auto' ? line.language : hintLabel,
    isEdited: false,
  }));
}
