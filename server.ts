import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import type { LanguageMode } from './src/types/lyrics';
import { MAX_AUDIO_FILE_BYTES, validateAudioFileMeta } from './src/utils/audioValidation';
import { transcribeAudioBuffer } from './server/transcribe';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AUDIO_FILE_BYTES,
    files: 1,
  },
});

function parseLanguageMode(raw: unknown): LanguageMode {
  if (raw === 'shona' || raw === 'ndebele' || raw === 'english' || raw === 'auto') {
    return raw;
  }
  return 'auto';
}

function normalizeAudioMimeType(fileName: string, mimeType: string): string {
  const lower = mimeType.toLowerCase().split(';')[0].trim();
  const ext = path.extname(fileName).toLowerCase();
  if (ext === '.mp3') return 'audio/mp3';
  if (ext === '.wav') return 'audio/wav';
  if (ext === '.m4a') return 'audio/mp4';
  if (ext === '.ogg') return 'audio/ogg';
  if (ext === '.flac') return 'audio/flac';
  if (lower === 'audio/mpeg') return 'audio/mp3';
  return lower || 'audio/mpeg';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'solex' });
  });

  app.post('/api/transcribe', upload.single('audio'), async (req: Request, res: Response) => {
    req.setTimeout(360_000);
    res.setTimeout(360_000);

    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No audio file was uploaded.' });
        return;
      }

      const validation = validateAudioFileMeta(file.originalname, file.mimetype, file.size);
      if (!validation.valid) {
        res.status(400).json({ error: validation.error || 'Invalid audio file.' });
        return;
      }

      const languageMode = parseLanguageMode(req.body?.languageMode);
      const rawDuration = Number(req.body?.durationSeconds);
      const durationHintSec = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : undefined;

      const mimeType = normalizeAudioMimeType(file.originalname, file.mimetype);
      const result = await transcribeAudioBuffer({
        buffer: file.buffer,
        mimeType,
        fileName: file.originalname,
        languageMode,
        durationHintSec,
      });

      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to transcribe the audio track. Please try again.';

      const status =
        message.includes('Missing server transcription API key')
          ? 503
          : message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')
            ? 401
            : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
              ? 429
              : 500;

      res.status(status).json({ error: message });
    }
  });

  // Multer & payload error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          error: 'Audio file exceeds the 100 MB upload limit. Compress or trim the track and try again.',
        });
        return;
      }
      res.status(400).json({ error: `Upload error: ${err.message}` });
      return;
    }
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    res.status(500).json({ error: message });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Solex studio server running on http://0.0.0.0:${PORT}`);
  });
  httpServer.requestTimeout = 360_000;
  httpServer.headersTimeout = 365_000;
}

startServer().catch((err) => {
  console.error('Failed to start Solex server:', err);
  process.exit(1);
});
