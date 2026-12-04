/**
 * Generates a real, playable 16-bit PCM WAV Blob URL in the browser for the
 * built-in sample tracks so the audio player transport, waveform seek bar,
 * playback speed (0.75x / 1x / 1.25x), and active lyric highlighting work
 * immediately without external audio network dependencies.
 */

function writeAscii(view: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function createSampleWavBlobUrl(
  durationSeconds = 24,
  mood: 'mwedzi' | 'emakhaya' = 'mwedzi',
): string {
  const sampleRate = 22050;
  const totalSamples = Math.floor(sampleRate * durationSeconds);
  const dataByteLength = totalSamples * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  // RIFF/WAV header
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  // Warm mbira/marimba-inspired progression synced to 3-second lyric phrases
  const progression =
    mood === 'mwedzi'
      ? [
          [261.63, 329.63, 392.0], // C major
          [220.0, 261.63, 329.63], // A minor
          [174.61, 220.0, 261.63], // F major
          [196.0, 246.94, 293.66], // G major
        ]
      : [
          [293.66, 349.23, 440.0], // D minor
          [233.08, 293.66, 349.23], // Bb major
          [261.63, 329.63, 392.0], // C major
          [220.0, 261.63, 329.63], // A minor
        ];

  const beatStep = mood === 'mwedzi' ? 0.5 : 0.428;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.floor(t / 3.0) % progression.length;
    const chord = progression[chordIdx];

    // Gentle pluck envelope every beat
    const beatPhase = (t % beatStep) / beatStep;
    const pluckEnv = Math.exp(-beatPhase * 5.2);

    // Subtle vocal-like formant swell across each 3s lyric bar
    const barPhase = (t % 3.0) / 3.0;
    const padEnv = Math.sin(Math.PI * barPhase);

    const root = chord[0];
    const third = chord[1];
    const fifth = chord[2];
    const melodyNote = chord[Math.floor(t / beatStep) % chord.length] * 2;

    const pad =
      0.16 * Math.sin(2 * Math.PI * root * t) +
      0.11 * Math.sin(2 * Math.PI * third * t) +
      0.09 * Math.sin(2 * Math.PI * fifth * t);

    const pluck =
      0.22 * pluckEnv * Math.sin(2 * Math.PI * melodyNote * t) +
      0.08 * pluckEnv * Math.sin(2 * Math.PI * melodyNote * 1.5 * t);

    const bass = 0.14 * Math.exp(-((t % 1.5) / 1.5) * 3.5) * Math.sin(2 * Math.PI * (root * 0.5) * t);

    // Master fade in/out
    const fadeIn = Math.min(1, t / 0.25);
    const fadeOut = Math.min(1, (durationSeconds - t) / 0.5);
    const sample = Math.max(-0.92, Math.min(0.92, (pad * padEnv + pluck + bass) * fadeIn * fadeOut));

    view.setInt16(44 + i * 2, Math.round(sample * 32767), true);
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}
