import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { AudioPlayer, type PlaybackSpeed } from './components/AudioPlayer';
import { ExportBar } from './components/ExportBar';
import { LanguageGuideModal } from './components/LanguageGuideModal';
import { LyricsEditor } from './components/LyricsEditor';
import { RecentTracksSidebar } from './components/RecentTracksSidebar';
import { TopBar, type NavSection } from './components/TopBar';
import { UploadDropzone } from './components/UploadDropzone';
import type {
  LanguageMode,
  LyricLine,
  ProcessingStage,
  TrackRecord,
  TranscriptionApiResponse,
} from './types/lyrics';
import {
  analyzeAudioSamples,
  createDeterministicWaveform,
  extractWaveformPeaks,
  validateAudioFileMeta,
} from './utils/audioValidation';
import {
  buildLyricLines,
  findActiveLineIndex,
  formatDisplayTime,
  getLanguageModeLabel,
} from './utils/lyricsFormat';
import { createSampleWavBlobUrl } from './utils/sampleAudio';
import { buildSampleReTranscribeLines, createSampleTracks } from './utils/sampleTracks';

const STORAGE_KEY_TRACKS = 'solex_recent_tracks_v1';
const STORAGE_KEY_THEME = 'solex_theme_v1';

interface PendingFileState {
  file: File;
  durationSeconds: number;
  waveformPeaks: number[];
  objectUrl: string;
  isTooQuiet: boolean;
  isSilent: boolean;
}

function loadSavedTracks(): TrackRecord[] {
  const defaults = createSampleTracks();
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TRACKS);
    if (raw) {
      const parsed = JSON.parse(raw) as TrackRecord[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((t) => {
          const sampleMatch = t.isSample ? defaults.find((d) => d.id === t.id) : undefined;
          return {
            ...t,
            audioUrl: undefined,
            lines: t.lines.map((line) => {
              const sampleLine = sampleMatch?.lines.find((sl) => sl.id === line.id);
              return {
                ...line,
                translation: line.translation ?? sampleLine?.translation,
                originalTranslation: line.originalTranslation ?? sampleLine?.originalTranslation,
              };
            }),
          };
        });
      }
    }
  } catch {
    // Ignore corrupt localStorage state and fall back to sample tracks
  }
  return defaults;
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });

  const [tracks, setTracks] = useState<TrackRecord[]>(() => loadSavedTracks());
  const [activeTrackId, setActiveTrackId] = useState<string | null>(() => {
    const initial = loadSavedTracks();
    return initial[0]?.id ?? null;
  });

  const [activeNav, setActiveNav] = useState<NavSection>('studio');
  const [showUploadPanel, setShowUploadPanel] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Upload & transcription state
  const [uploadLanguageMode, setUploadLanguageMode] = useState<LanguageMode>('auto');
  const [pendingFile, setPendingFile] = useState<PendingFileState | null>(null);
  const [stage, setStage] = useState<ProcessingStage>('idle');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const [studioStatusError, setStudioStatusError] = useState<string | null>(null);

  // Playback state
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(24);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);
  const [isMuted, setIsMuted] = useState(false);
  const [autoFollow, setAutoFollow] = useState(true);
  const [showTranslations, setShowTranslations] = useState(true);

  // Re-transcribe state
  const [retranscribeHint, setRetranscribeHint] = useState<LanguageMode>('auto');
  const [isRetranscribing, setIsRetranscribing] = useState(false);

  // Keep in-memory File objects & generated audio URLs for the current browser session
  const uploadedFilesRef = useRef<Map<string, File>>(new Map());
  const sessionAudioUrlsRef = useRef<Map<string, string>>(new Map());

  const activeTrack = useMemo(
    () => tracks.find((t) => t.id === activeTrackId) ?? null,
    [tracks, activeTrackId],
  );

  // Sync theme to <html class="dark">
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Persist tracks metadata & lyrics (without transient blob URLs)
  useEffect(() => {
    try {
      const serializable = tracks.map(({ audioUrl: _omit, ...rest }) => rest);
      localStorage.setItem(STORAGE_KEY_TRACKS, JSON.stringify(serializable));
    } catch {
      // ignore quota limits
    }
  }, [tracks]);

  // Ensure active track has a valid audioUrl (especially for built-in samples)
  const activeAudioUrl = useMemo(() => {
    if (!activeTrack) return undefined;
    const cached = sessionAudioUrlsRef.current.get(activeTrack.id);
    if (cached) return cached;
    if (activeTrack.audioUrl) return activeTrack.audioUrl;
    if (activeTrack.isSample && activeTrack.sampleKey) {
      const generated = createSampleWavBlobUrl(
        activeTrack.durationSeconds || 24,
        activeTrack.sampleKey,
      );
      sessionAudioUrlsRef.current.set(activeTrack.id, generated);
      return generated;
    }
    return undefined;
  }, [activeTrack]);

  // Sync audio element when activeTrack changes
  useEffect(() => {
    const audio = audioRef.current;
    setIsPlaying(false);
    setCurrentTime(0);
    setStudioStatusError(null);
    if (activeTrack) {
      setDuration(activeTrack.durationSeconds || 24);
      setRetranscribeHint(activeTrack.languageMode);
    }
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      audio.playbackRate = playbackSpeed;
      audio.muted = isMuted;
    }
  }, [activeTrack?.id]);

  // Keep playback rate & mute synced
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const activeLineIndex = useMemo(() => {
    if (!activeTrack) return -1;
    return findActiveLineIndex(activeTrack.lines, currentTime);
  }, [activeTrack, currentTime]);

  const handleSelectFile = async (file: File) => {
    setUploadError(null);
    setUploadWarning(null);
    setStage('validating');

    const metaCheck = validateAudioFileMeta(file.name, file.type, file.size);
    if (!metaCheck.valid) {
      setStage('error');
      setPendingFile(null);
      setUploadError(metaCheck.error ?? 'Unsupported or invalid audio file.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    let detectedDuration = 0;
    let waveformPeaks = createDeterministicWaveform(file.size % 17, 72);
    let isTooQuiet = false;
    let isSilent = false;

    try {
      const arrayBuf = await file.arrayBuffer();
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        try {
          const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
          detectedDuration = decoded.duration;
          const channelData = decoded.getChannelData(0);
          const analysis = analyzeAudioSamples(channelData);
          isTooQuiet = analysis.isTooQuiet;
          isSilent = analysis.isSilent;
          waveformPeaks = extractWaveformPeaks(channelData, 72);
        } finally {
          await ctx.close().catch(() => {});
        }
      }
    } catch {
      // Fallback: probe duration via HTMLAudioElement metadata if AudioContext couldn't decode codec
      try {
        detectedDuration = await new Promise<number>((resolve) => {
          const probe = new Audio();
          probe.preload = 'metadata';
          probe.onloadedmetadata = () => resolve(Number.isFinite(probe.duration) ? probe.duration : 0);
          probe.onerror = () => resolve(0);
          probe.src = objectUrl;
        });
      } catch {
        detectedDuration = 0;
      }
    }

    if (isSilent) {
      URL.revokeObjectURL(objectUrl);
      setStage('error');
      setPendingFile(null);
      setUploadError(
        'This audio file appears completely silent or corrupt. Please choose a track with audible vocals.',
      );
      return;
    }

    if (isTooQuiet) {
      setUploadWarning(
        'Vocal signal amplitude is very low. Transcription may miss quiet lyrics unless normalized.',
      );
    }

    setPendingFile({
      file,
      durationSeconds: detectedDuration,
      waveformPeaks,
      objectUrl,
      isTooQuiet,
      isSilent,
    });
    setStage('idle');
  };

  const runTranscriptionRequest = async (
    file: File,
    languageMode: LanguageMode,
    durationSeconds: number,
  ): Promise<TranscriptionApiResponse> => {
    const formData = new FormData();
    formData.append('audio', file);
    formData.append('languageMode', languageMode);
    if (durationSeconds > 0) {
      formData.append('durationSeconds', String(durationSeconds));
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 300_000);

    try {
      const response = await fetch('/api/transcribe', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      const data = (await response.json().catch(() => ({}))) as TranscriptionApiResponse & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || `Transcription failed with status ${response.status}.`);
      }

      return data;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error('Transcription timed out after 5 minutes. Please retry or check network stability.');
      }
      throw err;
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const handleStartTranscription = async () => {
    if (!pendingFile) return;
    setUploadError(null);
    setStage('uploading');

    const isolatingTimer = window.setTimeout(() => {
      setStage((prev) => (prev === 'uploading' ? 'isolating' : prev));
    }, 600);
    const transcribingTimer = window.setTimeout(() => {
      setStage((prev) => (prev === 'isolating' ? 'transcribing' : prev));
    }, 1500);

    try {
      const result = await runTranscriptionRequest(
        pendingFile.file,
        uploadLanguageMode,
        pendingFile.durationSeconds,
      );

      window.clearTimeout(isolatingTimer);
      window.clearTimeout(transcribingTimer);

      const cleanTitle = pendingFile.file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      const newId = `track-${Date.now()}`;
      const computedDuration =
        pendingFile.durationSeconds > 0
          ? pendingFile.durationSeconds
          : result.lines.length > 0
            ? result.lines[result.lines.length - 1].endTime
            : 30;

      const lines = buildLyricLines(
        result.lines.map((l) => ({
          startTime: l.startTime,
          endTime: l.endTime,
          text: l.text,
          translation: l.translation,
          section: l.section ?? 'Verse 1',
          language: l.language ?? 'Mixed',
        })),
      );

      const now = new Date().toISOString();
      const newTrack: TrackRecord = {
        id: newId,
        title: cleanTitle || pendingFile.file.name,
        fileName: pendingFile.file.name,
        fileSizeBytes: pendingFile.file.size,
        durationSeconds: computedDuration,
        languageMode: uploadLanguageMode,
        detectedLanguages:
          result.detectedLanguages.length > 0
            ? result.detectedLanguages
            : [getLanguageModeLabel(uploadLanguageMode) as 'Mixed'],
        createdAt: now,
        updatedAt: now,
        lines,
        waveformPeaks: pendingFile.waveformPeaks,
        audioUrl: pendingFile.objectUrl,
        summaryNote: result.summaryNote,
        modelUsed: result.modelUsed,
      };

      uploadedFilesRef.current.set(newId, pendingFile.file);
      sessionAudioUrlsRef.current.set(newId, pendingFile.objectUrl);

      setTracks((prev) => [newTrack, ...prev]);
      setActiveTrackId(newId);
      setPendingFile(null);
      setStage('complete');
      setShowUploadPanel(false);
    } catch (err) {
      window.clearTimeout(isolatingTimer);
      window.clearTimeout(transcribingTimer);
      setStage('error');
      setUploadError(
        err instanceof Error ? err.message : 'Unable to transcribe this audio file.',
      );
    }
  };

  const handleLoadSample = (sampleKey: 'mwedzi' | 'emakhaya') => {
    const sampleId = sampleKey === 'mwedzi' ? 'sample-mwedzi-wedu' : 'sample-emakhaya-vibes';
    const existing = tracks.find((t) => t.id === sampleId);
    if (existing) {
      setActiveTrackId(existing.id);
    } else {
      const fresh = createSampleTracks().find((t) => t.id === sampleId);
      if (fresh) {
        setTracks((prev) => [fresh, ...prev]);
        setActiveTrackId(fresh.id);
      }
    }
    setShowUploadPanel(false);
    setUploadError(null);
    setUploadWarning(null);
    setStage('idle');
  };

  const handleTogglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !activeAudioUrl) return;
    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setStudioStatusError('Playback was blocked by the browser. Click Play again to start audio.');
      }
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  };

  const handleSeek = (timeSeconds: number) => {
    const audio = audioRef.current;
    const clamped = Math.max(0, Math.min(duration, timeSeconds));
    setCurrentTime(clamped);
    if (audio) {
      audio.currentTime = clamped;
    }
  };

  const handleJumpToTime = async (seconds: number) => {
    handleSeek(seconds);
    const audio = audioRef.current;
    if (audio && activeAudioUrl && audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        // Seek still succeeded even if autoplay wasn't permitted
      }
    }
  };

  const handleUpdateLine = (
    lineId: string,
    patch: Partial<Pick<LyricLine, 'text' | 'translation' | 'section' | 'language'>>,
  ) => {
    if (!activeTrack) return;
    const now = new Date().toISOString();
    setTracks((prev) =>
      prev.map((track) => {
        if (track.id !== activeTrack.id) return track;
        return {
          ...track,
          updatedAt: now,
          lines: track.lines.map((line) => {
            if (line.id !== lineId) return line;
            const nextText = patch.text ?? line.text;
            const nextTrans = 'translation' in patch ? patch.translation : line.translation;
            return {
              ...line,
              ...patch,
              isEdited:
                nextText !== line.originalText ||
                (nextTrans ?? '') !== (line.originalTranslation ?? ''),
            };
          }),
        };
      }),
    );
  };

  const handleUndoLine = (lineId: string) => {
    if (!activeTrack) return;
    setTracks((prev) =>
      prev.map((track) => {
        if (track.id !== activeTrack.id) return track;
        return {
          ...track,
          lines: track.lines.map((line) =>
            line.id === lineId
              ? {
                  ...line,
                  text: line.originalText,
                  translation: line.originalTranslation,
                  isEdited: false,
                }
              : line,
          ),
        };
      }),
    );
  };

  const handleResetAllEdits = () => {
    if (!activeTrack) return;
    setTracks((prev) =>
      prev.map((track) => {
        if (track.id !== activeTrack.id) return track;
        return {
          ...track,
          lines: track.lines.map((line) => ({
            ...line,
            text: line.originalText,
            translation: line.originalTranslation,
            isEdited: false,
          })),
        };
      }),
    );
  };

  const handleDeleteLine = (lineId: string) => {
    if (!activeTrack) return;
    setTracks((prev) =>
      prev.map((track) => {
        if (track.id !== activeTrack.id) return track;
        return {
          ...track,
          lines: track.lines.filter((line) => line.id !== lineId),
        };
      }),
    );
  };

  const handleAddLineAfter = (afterLineId: string | null) => {
    if (!activeTrack) return;
    setTracks((prev) =>
      prev.map((track) => {
        if (track.id !== activeTrack.id) return track;
        const idx = afterLineId
          ? track.lines.findIndex((l) => l.id === afterLineId)
          : track.lines.length - 1;
        const anchor = idx >= 0 ? track.lines[idx] : null;
        const startTime = anchor ? Number(anchor.endTime.toFixed(2)) : 0;
        const endTime = Number(Math.min(track.durationSeconds || startTime + 3, startTime + 3).toFixed(2));
        const newLine: LyricLine = {
          id: `line-custom-${Date.now()}`,
          startTime,
          endTime: Math.max(startTime + 0.8, endTime),
          text: 'New lyric line',
          originalText: 'New lyric line',
          section: anchor?.section ?? 'Verse 1',
          language: anchor?.language ?? 'Mixed',
          isEdited: false,
        };
        const nextLines = [...track.lines];
        nextLines.splice(idx + 1, 0, newLine);
        return {
          ...track,
          lines: nextLines,
        };
      }),
    );
  };

  const handleRetranscribe = async () => {
    if (!activeTrack) return;
    setStudioStatusError(null);
    setIsRetranscribing(true);

    try {
      const cachedFile = uploadedFilesRef.current.get(activeTrack.id);
      if (cachedFile) {
        const result = await runTranscriptionRequest(
          cachedFile,
          retranscribeHint,
          activeTrack.durationSeconds,
        );
        const lines = buildLyricLines(
          result.lines.map((l) => ({
            startTime: l.startTime,
            endTime: l.endTime,
            text: l.text,
            translation: l.translation,
            section: l.section ?? 'Verse 1',
            language: l.language ?? 'Mixed',
          })),
        );
        setTracks((prev) =>
          prev.map((t) =>
            t.id === activeTrack.id
              ? {
                  ...t,
                  languageMode: retranscribeHint,
                  detectedLanguages: result.detectedLanguages,
                  lines,
                  summaryNote: result.summaryNote,
                  modelUsed: result.modelUsed,
                  updatedAt: new Date().toISOString(),
                }
              : t,
          ),
        );
      } else if (activeTrack.isSample) {
        // Re-apply language hint to built-in sample track
        await new Promise((r) => window.setTimeout(r, 350));
        const nextLines = buildSampleReTranscribeLines(activeTrack, retranscribeHint);
        const nextLangs =
          retranscribeHint === 'auto'
            ? activeTrack.sampleKey === 'emakhaya'
              ? (['Ndebele', 'Shona', 'English', 'Mixed'] as TrackRecord['detectedLanguages'])
              : (['Shona', 'English', 'Mixed'] as TrackRecord['detectedLanguages'])
            : ([getLanguageModeLabel(retranscribeHint)] as TrackRecord['detectedLanguages']);
        setTracks((prev) =>
          prev.map((t) =>
            t.id === activeTrack.id
              ? {
                  ...t,
                  languageMode: retranscribeHint,
                  detectedLanguages: nextLangs,
                  lines: nextLines,
                  updatedAt: new Date().toISOString(),
                }
              : t,
          ),
        );
      } else {
        setStudioStatusError(
          'Re-upload the original audio file to re-transcribe this archived session with a new language hint.',
        );
      }
    } catch (err) {
      setStudioStatusError(
        err instanceof Error ? err.message : 'Re-transcription failed. Please try again.',
      );
    } finally {
      setIsRetranscribing(false);
    }
  };

  const handleDeleteTrack = (trackId: string) => {
    const cachedUrl = sessionAudioUrlsRef.current.get(trackId);
    if (cachedUrl) {
      URL.revokeObjectURL(cachedUrl);
      sessionAudioUrlsRef.current.delete(trackId);
    }
    uploadedFilesRef.current.delete(trackId);

    setTracks((prev) => {
      const filtered = prev.filter((t) => t.id !== trackId);
      if (activeTrackId === trackId) {
        setActiveTrackId(filtered[0]?.id ?? null);
      }
      return filtered;
    });
  };

  const handleNavSelect = (nav: NavSection) => {
    setActiveNav(nav);
    if (nav === 'guide') {
      setShowGuideModal(true);
      return;
    }
    if (nav === 'export') {
      setShowUploadPanel(false);
      window.setTimeout(() => {
        document.getElementById('export-panel')?.scrollIntoView({ behavior: 'smooth' });
      }, 40);
      return;
    }
    if (nav === 'studio') {
      setShowUploadPanel(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#111318] dark:bg-[#0B0D11] dark:text-[#F1F3F5] transition-colors">
      <TopBar
        activeNav={activeNav}
        onSelectNav={handleNavSelect}
        onOpenUpload={() => {
          setActiveNav('studio');
          setShowUploadPanel(true);
        }}
      />

      {/* Hidden native audio element driving playback & sync */}
      <audio
        ref={audioRef}
        src={activeAudioUrl}
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setDuration(d);
          }
        }}
        onEnded={() => setIsPlaying(false)}
      />

      <main className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col lg:flex-row items-start gap-6">
          {/* Recent Tracks Sidebar */}
          <div
            className={`w-full lg:w-72 shrink-0 ${
              activeNav === 'history' ? 'block' : 'hidden lg:block'
            }`}
          >
            <RecentTracksSidebar
              tracks={tracks}
              activeTrackId={activeTrackId}
              onSelectTrack={(id) => {
                setActiveTrackId(id);
                setShowUploadPanel(false);
                setActiveNav('studio');
              }}
              onDeleteTrack={handleDeleteTrack}
              onNewUpload={() => {
                setShowUploadPanel(true);
                setActiveNav('studio');
              }}
            />
          </div>

          {/* Main Studio Workspace */}
          <div className="w-full flex-1 min-w-0 space-y-5">
            {/* Workspace Sub-header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                {activeTrack && !showUploadPanel ? (
                  <>
                    <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50 truncate">
                      {activeTrack.title}
                    </h1>
                    <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                      {[
                        getLanguageModeLabel(activeTrack.languageMode),
                        activeTrack.detectedLanguages.length > 0 &&
                        activeTrack.detectedLanguages.join(', ') !==
                          getLanguageModeLabel(activeTrack.languageMode)
                          ? activeTrack.detectedLanguages.join(', ')
                          : null,
                        formatDisplayTime(activeTrack.durationSeconds),
                        activeTrack.summaryNote || null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </>
                ) : (
                  <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                    Shona, Ndebele &amp; English Lyric Lab
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                  aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#13161D] px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                  {theme === 'dark' ? (
                    <>
                      <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      <span>Light Mode</span>
                    </>
                  ) : (
                    <>
                      <Moon className="h-3.5 w-3.5 text-neutral-700" aria-hidden="true" />
                      <span>Dark Mode</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Mobile Quick Track Switcher */}
            <div className="flex lg:hidden items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setActiveNav(activeNav === 'history' ? 'studio' : 'history')}
                className="rounded-lg border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#13161D] px-3 py-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-200 whitespace-nowrap shrink-0"
              >
                {activeNav === 'history' ? 'Hide Recent Tracks' : `Recent Tracks (${tracks.length})`}
              </button>
              <button
                type="button"
                onClick={() => setShowGuideModal(true)}
                className="rounded-lg border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#13161D] px-3 py-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-200 whitespace-nowrap shrink-0"
              >
                Language Guide
              </button>
            </div>

            {studioStatusError && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300"
              >
                {studioStatusError}
              </div>
            )}

            {/* Upload Flow or Active Studio View */}
            {showUploadPanel || !activeTrack ? (
              <UploadDropzone
                languageMode={uploadLanguageMode}
                onChangeLanguageMode={setUploadLanguageMode}
                stage={stage}
                errorMessage={uploadError}
                warningMessage={uploadWarning}
                selectedSummary={
                  pendingFile
                    ? {
                        file: pendingFile.file,
                        durationSeconds: pendingFile.durationSeconds,
                        isTooQuiet: pendingFile.isTooQuiet,
                        isSilent: pendingFile.isSilent,
                      }
                    : null
                }
                onSelectFile={handleSelectFile}
                onStartTranscription={handleStartTranscription}
                onLoadSample={handleLoadSample}
                canDismiss={Boolean(activeTrack)}
                onDismiss={() => setShowUploadPanel(false)}
              />
            ) : (
              <>
                <AudioPlayer
                  title={activeTrack.title}
                  isPlaying={isPlaying}
                  currentTime={currentTime}
                  duration={duration}
                  playbackSpeed={playbackSpeed}
                  isMuted={isMuted}
                  waveformPeaks={activeTrack.waveformPeaks}
                  hasAudioSource={Boolean(activeAudioUrl)}
                  onTogglePlay={handleTogglePlay}
                  onSeek={handleSeek}
                  onChangeSpeed={setPlaybackSpeed}
                  onToggleMute={() => setIsMuted((m) => !m)}
                />

                <LyricsEditor
                  lines={activeTrack.lines}
                  activeLineIndex={activeLineIndex}
                  autoFollow={autoFollow}
                  showTranslations={showTranslations}
                  retranscribeHint={retranscribeHint}
                  isRetranscribing={isRetranscribing}
                  onToggleAutoFollow={() => setAutoFollow((f) => !f)}
                  onToggleTranslations={() => setShowTranslations((t) => !t)}
                  onJumpToTime={handleJumpToTime}
                  onUpdateLine={handleUpdateLine}
                  onUndoLine={handleUndoLine}
                  onResetAllEdits={handleResetAllEdits}
                  onDeleteLine={handleDeleteLine}
                  onAddLineAfter={handleAddLineAfter}
                  onChangeRetranscribeHint={setRetranscribeHint}
                  onRetranscribe={handleRetranscribe}
                />

                <ExportBar track={activeTrack} includeTranslations={showTranslations} />
              </>
            )}
          </div>
        </div>
      </main>

      <LanguageGuideModal open={showGuideModal} onClose={() => setShowGuideModal(false)} />
    </div>
  );
}
