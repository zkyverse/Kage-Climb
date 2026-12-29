import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { GAME_MASTER_EMAIL } from './src/game/ranks.ts';
import {
  SKIN_AI_JSON_SCHEMA,
  sanitizeGeneratedSkinBlueprint,
} from './src/game/skinBlueprint.ts';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 15;

const rateBuckets = new Map<string, number[]>();

function loadFirebaseWebApiKey(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: unknown };
    return typeof parsed.apiKey === 'string' && parsed.apiKey.trim().length > 0
      ? parsed.apiKey.trim()
      : null;
  } catch {
    return null;
  }
}

const FIREBASE_WEB_API_KEY = loadFirebaseWebApiKey();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(key) ?? [];
  const active = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (active.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(key, active);
    return false;
  }
  active.push(now);
  rateBuckets.set(key, active);
  return true;
}

type AuthCheckResult =
  | { ok: true; email: string }
  | { ok: false; status: number; message: string };

async function verifyGmBearerToken(req: Request): Promise<AuthCheckResult> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      message: 'Login GM Utama diperlukan untuk memakai AI Skin Generator.',
    };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    return {
      ok: false,
      status: 401,
      message: 'Token login tidak valid.',
    };
  }
  if (!FIREBASE_WEB_API_KEY) {
    return {
      ok: false,
      status: 500,
      message: 'Konfigurasi autentikasi server belum lengkap.',
    };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!lookupRes.ok) {
      return {
        ok: false,
        status: 401,
        message: 'Sesi login telah berakhir. Silakan login ulang sebagai GM Utama.',
      };
    }
    const data = (await lookupRes.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user || user.disabled) {
      return {
        ok: false,
        status: 401,
        message: 'Akun tidak ditemukan atau dinonaktifkan.',
      };
    }
    const email = (user.email ?? '').toLowerCase().trim();
    if (email !== GAME_MASTER_EMAIL.toLowerCase()) {
      return {
        ok: false,
        status: 403,
        message: 'Fitur AI Skin Generator hanya dapat digunakan oleh GM Utama.',
      };
    }
    if (user.emailVerified === false) {
      return {
        ok: false,
        status: 403,
        message: 'Email GM Utama harus terverifikasi.',
      };
    }
    return { ok: true, email };
  } catch {
    return {
      ok: false,
      status: 502,
      message: 'Gagal memverifikasi sesi login. Coba beberapa saat lagi.',
    };
  }
}

const SYSTEM_INSTRUCTION = [
  'Kamu adalah desainer pixel-art senior untuk game ninja 2D retro "Kage Climb".',
  'Tugasmu merancang blueprint skin karakter ninja yang sangat rapi, harmonis, kontras tinggi, dan cocok dengan rig manjat pohon game.',
  'Gunakan kombinasi headgear, face, scarf/sayap, aura, dan palet warna hex #rrggbb yang serasi dengan tema prompt pengguna.',
  'Pastikan kontras suitDark (gelap), suitMid (utama), suitRim (terang) jelas agar siluet karakter tajam di atas pohon maupun di latar gelap.',
  'Untuk mata (eye) dan trim/aksen (trim) gunakan warna cerah yang menonjol.',
  'Untuk permintaan skin eksklusif/premium gunakan currency "idr" dengan harga wajar (10000-25000). Jika user menyebut koin/kristal/jiwa/salju, sesuaikan currency & harga.',
  'Jawab HANYA sesuai skema JSON yang diminta.',
].join('\n');

async function handleGenerateSkin(req: Request, res: Response): Promise<void> {
  const authResult = await verifyGmBearerToken(req);
  if (!authResult.ok) {
    res.status(authResult.status).json({ error: authResult.message });
    return;
  }

  const rateKey = `${authResult.email}:${req.ip || 'unknown'}`;
  if (!checkRateLimit(rateKey)) {
    res.status(429).json({
      error: 'Terlalu banyak permintaan AI dalam 1 menit. Tunggu sebentar ya.',
    });
    return;
  }

  const rawPrompt = (req.body as { prompt?: unknown } | undefined)?.prompt;
  if (typeof rawPrompt !== 'string') {
    res.status(400).json({ error: 'Prompt skin harus berupa teks.' });
    return;
  }
  const prompt = rawPrompt.replace(/\s+/g, ' ').trim();
  if (prompt.length < 3 || prompt.length > 300) {
    res.status(400).json({ error: 'Prompt harus antara 3 sampai 300 karakter.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error:
        'Secret GEMINI_API_KEY belum diatur di Pengaturan > Secrets. Tambahkan key Gemini di sana lalu coba lagi.',
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Rancang satu skin ninja eksklusif untuk Kage Climb berdasarkan deskripsi ini: "${prompt}".`,
      system_instruction: SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SKIN_AI_JSON_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim() ?? '';
    if (!rawText) {
      res.status(502).json({
        error: 'Model AI tidak mengembalikan desain. Coba perjelas prompt lalu ulangi.',
      });
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      res.status(502).json({
        error: 'Format hasil AI tidak valid. Silakan klik Buat dengan AI lagi.',
      });
      return;
    }

    const skin = sanitizeGeneratedSkinBlueprint(parsed, new Date().getFullYear());
    res.status(200).json({ skin });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const statusMatch = msg.match(/\b(400|401|403|404|429|500|503)\b/);
    const code = statusMatch ? Number(statusMatch[1]) : 502;
    console.error('[api/generate-skin] error:', code, msg.slice(0, 220));

    if (code === 401 || code === 403) {
      res.status(502).json({
        error:
          'GEMINI_API_KEY di Pengaturan > Secrets tidak valid atau ditolak. Periksa kembali key tersebut.',
      });
      return;
    }
    if (code === 429) {
      res.status(429).json({
        error: 'Kuota AI sedang penuh / rate limit tercapai. Tunggu beberapa saat lalu coba lagi.',
      });
      return;
    }
    res.status(502).json({
      error: 'Gagal menghubungi layanan AI saat merancang skin. Coba lagi sebentar.',
    });
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  app.use('/api', express.json({ limit: '32kb' }));
  app.post('/api/generate-skin', (req, res) => {
    void handleGenerateSkin(req, res);
  });

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    // Vite 8 still emits transport.connect() and HMRClient.send() in /@vite/client
    // even with hmr: false & ws: false. Neutralize both so no WebSocket or SendBeforeConnectError fires.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const code = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in middlewareMode */'
          )
          .replace(
            /this\.transport\.send\(payload\)\.catch\(\(err\)\s*=>\s*\{\s*this\.logger\.error\(err\);\s*\}\);/,
            '/* HMR send disabled in middlewareMode */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          );
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(code);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Kage Climb server running on http://${HOST}:${PORT}`);
  });
}

void startServer();
