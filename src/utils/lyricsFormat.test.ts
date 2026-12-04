import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLyricLines,
  exportAsLrc,
  exportAsSrt,
  exportAsTxt,
  findActiveLineIndex,
  formatDisplayTime,
  formatSrtTime,
  formatTimestamp,
  parseTranscriptionText,
} from './lyricsFormat';
import type { TrackRecord } from '../types/lyrics';

const sampleTrack: TrackRecord = {
  id: 'track-1',
  title: 'Mwedzi Wedu',
  fileName: 'mwedzi.wav',
  fileSizeBytes: 1024,
  durationSeconds: 12,
  languageMode: 'auto',
  detectedLanguages: ['Shona', 'English'],
  createdAt: '2026-11-26T00:00:00.000Z',
  updatedAt: '2026-11-26T00:00:00.000Z',
  waveformPeaks: [0.3, 0.7],
  lines: buildLyricLines([
    {
      startTime: 0,
      endTime: 4,
      text: 'Mwedzi wedu unobwinya pamusoro peHarare',
      translation: 'Our moon shines brightly above Harare',
      section: 'Verse 1',
      language: 'Shona',
    },
    {
      startTime: 4,
      endTime: 8.25,
      text: 'Underneath the jacaranda lights, tiri pamwe chete',
      translation: 'Underneath the jacaranda lights, we are together',
      section: 'Chorus',
      language: 'Mixed',
    },
  ]),
};

test('formats timestamps accurately for display, LRC, and SRT', () => {
  assert.equal(formatTimestamp(74.2), '01:14.20');
  assert.equal(formatDisplayTime(74.2), '01:14');
  assert.equal(formatSrtTime(74.2), '00:01:14,200');
  assert.equal(formatTimestamp(-5), '00:00.00');
});

test('exports TXT, LRC, and SRT with proper structure and optional translations', () => {
  const txt = exportAsTxt(sampleTrack, true);
  assert.match(txt, /\[Verse 1\]\nMwedzi wedu unobwinya pamusoro peHarare/);
  assert.match(txt, /\[Chorus\]\nUnderneath the jacaranda lights, tiri pamwe chete/);

  const txtTranslated = exportAsTxt(sampleTrack, true, true);
  assert.match(txtTranslated, /\(Our moon shines brightly above Harare\)/);

  const lrc = exportAsLrc(sampleTrack);
  assert.match(lrc, /\[ti:Mwedzi Wedu\]/);
  assert.match(lrc, /\[00:00\.00\]Mwedzi wedu unobwinya pamusoro peHarare/);
  assert.match(lrc, /\[00:04\.00\]Underneath the jacaranda lights, tiri pamwe chete/);

  const srt = exportAsSrt(sampleTrack);
  assert.match(srt, /1\n00:00:00,000 --> 00:00:04,000\nMwedzi wedu unobwinya pamusoro peHarare/);
  assert.match(srt, /2\n00:00:04,000 --> 00:00:08,250\nUnderneath the jacaranda lights/);
});

test('finds active lyric line index for playback time', () => {
  assert.equal(findActiveLineIndex(sampleTrack.lines, 0), 0);
  assert.equal(findActiveLineIndex(sampleTrack.lines, 3.99), 0);
  assert.equal(findActiveLineIndex(sampleTrack.lines, 4.0), 1);
  assert.equal(findActiveLineIndex(sampleTrack.lines, 11.5), -1);
});

test('parses JSON and [MM:SS] fallback transcription responses cleanly', () => {
  const jsonOutput = JSON.stringify({
    lines: [
      {
        startTime: 0,
        endTime: 3.5,
        text: 'Vuka ekuseni',
        translation: 'Wake up in the morning',
        section: 'Verse 1',
        language: 'Ndebele',
      },
      { startTime: 3.2, endTime: 7.0, text: 'Siyajabula namhlanje', section: 'Chorus', language: 'Ndebele' },
    ],
  });
  const parsedJson = parseTranscriptionText(jsonOutput, 10, 'ndebele');
  assert.equal(parsedJson.length, 2);
  assert.ok(parsedJson[0].endTime <= parsedJson[1].startTime);
  assert.equal(parsedJson[0].language, 'Ndebele');
  assert.equal(parsedJson[0].translation, 'Wake up in the morning');

  const bracketOutput = `[Verse 1]\n[00:00.50] Handei kunofara\n[00:04.00] Usasare kumashure`;
  const parsedBracket = parseTranscriptionText(bracketOutput, 10, 'shona');
  assert.equal(parsedBracket.length, 2);
  assert.equal(parsedBracket[0].startTime, 0.5);
  assert.equal(parsedBracket[0].section, 'Verse 1');
  assert.equal(parsedBracket[1].text, 'Usasare kumashure');
});
