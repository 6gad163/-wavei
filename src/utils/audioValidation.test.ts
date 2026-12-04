import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeAudioSamples,
  createDeterministicWaveform,
  extractWaveformPeaks,
  MAX_AUDIO_FILE_BYTES,
  validateAudioFileMeta,
} from './audioValidation';

test('validates supported and unsupported audio formats and file sizes', () => {
  assert.equal(validateAudioFileMeta('song.mp3', 'audio/mpeg', 1024 * 500).valid, true);
  assert.equal(validateAudioFileMeta('vocals.wav', 'audio/wav', 1024 * 500).valid, true);
  assert.equal(validateAudioFileMeta('demo.m4a', 'audio/mp4', 1024 * 500).valid, true);
  assert.equal(validateAudioFileMeta('beat.ogg', 'audio/ogg', 1024 * 500).valid, true);
  assert.equal(validateAudioFileMeta('master.flac', 'audio/flac', 1024 * 500).valid, true);

  const badExt = validateAudioFileMeta('notes.txt', 'text/plain', 2048);
  assert.equal(badExt.valid, false);
  assert.match(badExt.error ?? '', /Unsupported file format/);

  const tooSmall = validateAudioFileMeta('empty.mp3', 'audio/mpeg', 40);
  assert.equal(tooSmall.valid, false);
  assert.match(tooSmall.error ?? '', /empty or corrupt/);

  const tooLarge = validateAudioFileMeta('huge.wav', 'audio/wav', MAX_AUDIO_FILE_BYTES + 1);
  assert.equal(tooLarge.valid, false);
  assert.match(tooLarge.error ?? '', /100 MB/);
});

test('detects silent and quiet audio samples accurately', () => {
  const silent = new Float32Array(1000);
  const silentResult = analyzeAudioSamples(silent);
  assert.equal(silentResult.isSilent, true);
  assert.equal(silentResult.isTooQuiet, true);

  const normal = new Float32Array(1000);
  for (let i = 0; i < normal.length; i++) {
    normal[i] = Math.sin(i * 0.2) * 0.4;
  }
  const normalResult = analyzeAudioSamples(normal);
  assert.equal(normalResult.isSilent, false);
  assert.equal(normalResult.isTooQuiet, false);
});

test('extracts normalized waveform peaks within expected range', () => {
  const samples = new Float32Array(2000);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.sin(i * 0.05) * (i / samples.length);
  }
  const peaks = extractWaveformPeaks(samples, 40);
  assert.equal(peaks.length, 40);
  assert.ok(peaks.every((p) => p >= 0.1 && p <= 1));

  const fallback = createDeterministicWaveform(1.2, 72);
  assert.equal(fallback.length, 72);
});
