import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { applicationDefault, cert, getApps, initializeApp, type App as AdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { GAME_MASTER_EMAIL } from './src/game/ranks.ts';
import {
  SKIN_AI_JSON_SCHEMA,
  sanitizeGeneratedSkinBlueprint,
} from './src/game/skinBlueprint.ts';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 15;
const TELEGRAM_AUTH_MAX_AGE_SEC = 86_400; // 24h replay window

const rateBuckets = new Map<string, number[]>();

function loadFirebaseConfig(): { apiKey: string | null; projectId: string | null } {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return { apiKey: null, projectId: null };
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: unknown; projectId?: unknown };
    return {
      apiKey:
        typeof parsed.apiKey === 'string' && parsed.apiKey.trim().length > 0
          ? parsed.apiKey.trim()
          : null,
      projectId:
        typeof parsed.projectId === 'string' && parsed.projectId.trim().length > 0
          ? parsed.projectId.trim()
          : null,
    };
  } catch {
    return { apiKey: null, projectId: null };
  }
}

const FIREBASE_CONFIG = loadFirebaseConfig();
const FIREBASE_WEB_API_KEY = FIREBASE_CONFIG.apiKey;
const DEFAULT_TELEGRAM_WEBAPP_URL = 'https://kage-climb.up.railway.app';

let cachedAdminApp: AdminApp | null = null;
function getFirebaseAdminApp(): AdminApp | null {
  if (cachedAdminApp) return cachedAdminApp;
  const existing = getApps();
  if (existing.length > 0) {
    cachedAdminApp = existing[0];
    return cachedAdminApp;
  }
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed.private_key) {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
      }
      cachedAdminApp = initializeApp({
        credential: cert(parsed as Parameters<typeof cert>[0]),
        projectId: parsed.project_id || FIREBASE_CONFIG.projectId || undefined,
      });
      return cachedAdminApp;
    } catch (err) {
      console.error('[firebase-admin] invalid FIREBASE_SERVICE_ACCOUNT_JSON:', err instanceof Error ? err.message : 'parse error');
      return null;
    }
  }
  if (FIREBASE_CONFIG.projectId && process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    try {
      cachedAdminApp = initializeApp({
        credential: applicationDefault(),
        projectId: FIREBASE_CONFIG.projectId,
      });
      return cachedAdminApp;
    } catch {
      return null;
    }
  }
  return null;
}

interface VerifiedTelegramUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

function verifyTelegramInitData(initData: string, botToken: string): VerifiedTelegramUser | null {
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash')?.trim().toLowerCase() ?? '';
    if (!/^[0-9a-f]{64}$/.test(hash)) return null;

    const pairs: string[] = [];
    params.forEach((value, key) => {
      if (key !== 'hash') pairs.push(`${key}=${value}`);
    });
    pairs.sort();
    const dataCheckString = pairs.join('\n');

    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
    const computedHex = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

    const expectedBuf = Buffer.from(computedHex, 'hex');
    const receivedBuf = Buffer.from(hash, 'hex');
    if (expectedBuf.length !== receivedBuf.length || !crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
      return null;
    }

    const authDateSec = Number(params.get('auth_date') ?? '0');
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(authDateSec) || authDateSec <= 0 || Math.abs(nowSec - authDateSec) > TELEGRAM_AUTH_MAX_AGE_SEC) {
      return null;
    }

    const rawUser = params.get('user');
    if (!rawUser) return null;
    const user = JSON.parse(rawUser) as Partial<VerifiedTelegramUser>;
    if (typeof user.id !== 'number' || !Number.isInteger(user.id) || user.id <= 0) {
      return null;
    }
    return {
      id: user.id,
      first_name: typeof user.first_name === 'string' ? user.first_name.trim().slice(0, 32) : undefined,
      last_name: typeof user.last_name === 'string' ? user.last_name.trim().slice(0, 32) : undefined,
      username: typeof user.username === 'string' ? user.username.trim().slice(0, 32) : undefined,
    };
  } catch {
    return null;
  }
}

async function handleTelegramAuth(req: Request, res: Response): Promise<void> {
  if (!checkRateLimit(`tg-auth:${req.ip || 'unknown'}`)) {
    res.status(429).json({ error: 'Terlalu banyak percobaan login Telegram. Coba sebentar lagi.' });
    return;
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? '';
  if (!botToken) {
    res.status(503).json({
      error: 'TELEGRAM_BOT_TOKEN belum diatur di server.',
    });
    return;
  }

  const adminApp = getFirebaseAdminApp();
  if (!adminApp) {
    res.status(503).json({
      error: 'FIREBASE_SERVICE_ACCOUNT_JSON belum diatur di server.',
    });
    return;
  }

  const rawInitData = (req.body as { initData?: unknown } | undefined)?.initData;
  if (typeof rawInitData !== 'string' || rawInitData.trim().length === 0 || rawInitData.length > 8192) {
    res.status(400).json({ error: 'Data sesi Telegram tidak valid.' });
    return;
  }

  const tgUser = verifyTelegramInitData(rawInitData.trim(), botToken);
  if (!tgUser) {
    res.status(401).json({ error: 'Verifikasi akun Telegram gagal atau kedaluwarsa. Tutup lalu buka ulang Mini App.' });
    return;
  }

  const uid = `tg_${tgUser.id}`;
  const rawName = (tgUser.username || tgUser.first_name || `ninja${String(tgUser.id).slice(-4)}`)
    .replace(/[^a-zA-Z0-9_]/g, '')
    .slice(0, 16);
  const displayName = rawName.length >= 3 ? rawName : `tg_${String(tgUser.id).slice(-6)}`;

  try {
    const customToken = await getAdminAuth(adminApp).createCustomToken(uid, {
      telegramId: tgUser.id,
      provider: 'telegram',
    });
    res.status(200).json({
      customToken,
      telegramUser: {
        id: tgUser.id,
        displayName,
        username: tgUser.username ?? null,
      },
    });
  } catch (err) {
    console.error('[api/auth/telegram] custom token error:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ error: 'Gagal membuat sesi login Telegram. Periksa Service Account Key di server.' });
  }
}

function getTelegramWebAppUrl(): string {
  const fromEnv = process.env.TELEGRAM_WEBAPP_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  const railwayDomain = process.env.RAILWAY_PUBLIC_DOMAIN?.trim();
  if (railwayDomain) {
    const withProto = /^https?:\/\//i.test(railwayDomain) ? railwayDomain : `https://${railwayDomain}`;
    return withProto.replace(/\/+$/, '');
  }
  return DEFAULT_TELEGRAM_WEBAPP_URL;
}

async function callTelegramBotApi(
  botToken: string,
  method: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; description?: string }> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; description?: string } | null;
    if (!res.ok || !data?.ok) {
      return { ok: false, description: data?.description || `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, description: err instanceof Error ? err.message : 'network error' };
  }
}

async function configureTelegramBotOnStartup(): Promise<void> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? '';
  if (!botToken) return;

  const autoFlag = process.env.TELEGRAM_AUTO_SETUP?.trim().toLowerCase();
  const isHostedRuntime =
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.RAILWAY_ENVIRONMENT) ||
    Boolean(process.env.RAILWAY_PUBLIC_DOMAIN);
  const shouldConfigure = autoFlag === 'true' || (autoFlag !== 'false' && isHostedRuntime);
  if (!shouldConfigure) return;

  const webAppUrl = getTelegramWebAppUrl();
  if (!/^https:\/\//i.test(webAppUrl)) {
    console.warn('[telegram-bot] skipping auto setup: TELEGRAM_WEBAPP_URL must start with https://');
    return;
  }

  const webhookUrl = `${webAppUrl}/api/telegram/webhook`;
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim() ?? '';
  const webhookPayload: Record<string, unknown> = {
    url: webhookUrl,
    allowed_updates: ['message'],
  };
  if (webhookSecret) {
    webhookPayload.secret_token = webhookSecret;
  }

  const webhookRes = await callTelegramBotApi(botToken, 'setWebhook', webhookPayload);
  if (webhookRes.ok) {
    console.log(`[telegram-bot] webhook registered -> ${webhookUrl}`);
  } else {
    console.error(`[telegram-bot] setWebhook failed: ${webhookRes.description}`);
  }

  const menuRes = await callTelegramBotApi(botToken, 'setChatMenuButton', {
    menu_button: {
      type: 'web_app',
      text: 'Main',
      web_app: { url: webAppUrl },
    },
  });
  if (menuRes.ok) {
    console.log('[telegram-bot] chat menu button ("Main") configured');
  } else {
    console.error(`[telegram-bot] setChatMenuButton failed: ${menuRes.description}`);
  }

  const cmdRes = await callTelegramBotApi(botToken, 'setMyCommands', {
    commands: [
      { command: 'start', description: 'Mulai bermain Kage Climb' },
      { command: 'main', description: 'Buka tombol Mainkan Kage Climb' },
    ],
  });
  if (!cmdRes.ok) {
    console.error(`[telegram-bot] setMyCommands failed: ${cmdRes.description}`);
  }
}

async function handleTelegramWebhook(req: Request, res: Response): Promise<void> {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (expectedSecret) {
    const gotSecret = String(req.headers['x-telegram-bot-api-secret-token'] ?? '');
    const a = Buffer.from(expectedSecret, 'utf8');
    const b = Buffer.from(gotSecret, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      console.warn('[api/telegram/webhook] rejected: secret token mismatch');
      res.status(401).json({ ok: false });
      return;
    }
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? '';
  if (!botToken) {
    res.status(200).json({ ok: false, reason: 'missing_bot_token' });
    return;
  }

  const body = req.body as {
    message?: {
      chat?: { id?: number };
      text?: string;
      from?: { first_name?: string };
    };
  } | undefined;
  const chatId = body?.message?.chat?.id;
  const text = (body?.message?.text ?? '').trim();

  if (typeof chatId !== 'number' || !/^\/(start|main|play)(\s|@|$)/i.test(text)) {
    res.status(200).json({ ok: true });
    return;
  }

  const firstName = (body?.message?.from?.first_name ?? 'Ninja').replace(/[<>&]/g, '').trim().slice(0, 32) || 'Ninja';
  const webAppUrl = getTelegramWebAppUrl();

  const welcomeText = [
    `Selamat datang, ${firstName}! 🥷`,
    '',
    'Siap panjat pohon bambu tercepat di <b>Kage Climb</b>?',
    '• Mode Bayangan &amp; Kilat Puncak',
    '• Rank Liga online &amp; Perang Guild',
    '• Papan skor musiman &amp; event seru',
    '',
    'Tekan tombol di bawah untuk langsung mulai bermain!',
  ].join('\n');

  const sendRes = await callTelegramBotApi(botToken, 'sendMessage', {
    chat_id: chatId,
    text: welcomeText,
    parse_mode: 'HTML',
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: '🎮 Mainkan Kage Climb',
            web_app: { url: webAppUrl },
          },
        ],
      ],
    },
  });
  if (!sendRes.ok) {
    console.error(`[api/telegram/webhook] sendMessage failed: ${sendRes.description}`);
  }

  res.status(200).json({ ok: true });
}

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
  'Kamu adalah seniman pixel-art 16-bit kelas atas untuk game 2D retro "Kage Climb".',
  'JANGAN sekadar mengganti warna ninja standar! Rancang karakter BENAR-BENAR BARU memakai `pixelArt` (pola tekstur + lapisan pixel rectangle kustom) agar sesuai persis dengan tema yang diminta user.',
  '',
  '=== KOORDINAT TUBUH KARAKTER (0,0 = leher, +x = arah menghadap pohon) ===',
  '- Kepala dasar: x=-6..5 (lebar 12), y=-10..-2 (tinggi 9). Outline luar kepala: x=-8..7, y=-12..0.',
  '- Wajah / mata: x=-3..4, y=-4..-2. Mata di (-1,-3,2,2) dan (2,-3,2,2).',
  '- Badan dasar: x=-5..4 (idle) / x=-6..5 (manjat), y=1..9. Sabuk di y=5..7.',
  '- Kaki idle: kiri x=-5..-2 y=10..16, kanan x=2..5 y=10..16. Sepatu di y=15..16.',
  '- Lengan manjat (x=5..11, y=0..2) dan kaki manjat selalu digambar otomatis oleh engine agar tangan & kaki PASTI memegang pohon.',
  '',
  '=== ATURAN KUALITAS PIXEL ART ===',
  '1. Pilih `pattern` + 3 `patternColors` kontras agar permukaan baju/celana punya tekstur nyata:',
  '   - tentara / militer / loreng -> pattern: "camo", suitMid: "#4d5e36", suitDark: "#2d3a1f", suitRim: "#788d55", patternColors: ["#243018", "#8f7a4b", "#5c4a2d"].',
  '   - harimau / sporty -> "stripes"; robot / ksatria -> "armor"; naga / ular -> "scales"; cyber / neon -> "circuit"; hewan bertotol -> "spots"; galaksi / penyihir -> "stars"; api -> "flames".',
  '2. Untuk tema non-ninja (tentara, polisi, robot, astronot, bajak laut, koki, hewan, dll): WAJIB set `hideHeadband: true`, `hideKatana: true`, `useScarf: false`.',
  '3. Gambar siluet ikonik dengan OUTLINE GELAP "#0b0812" terlebih dahulu di setiap layer, lalu isi warna utama, bayangan gelap, dan highlight terang agar terlihat tajam seperti sprite profesional:',
  '   - `backOps`: (x:-18..8, y:-22..14) ransel taktis, antena radio, senapan laras panjang diagonal, jetpack, sayap besar, ekor, jubah, tangki oksigen.',
  '   - `headOps`: (x:-12..11, y:-22..2) helm tempur berkubah + pinggiran + tali + jaring loreng, topi bajak laut + bulu, kubah astronot, telinga hewan, mahkota, tanduk, rambut keren.',
  '   - `faceOps`: (x:-9..8, y:-10..3) kacamata taktis, visor menyala, masker gas, corengan loreng wajah, jenggot, kacamata hitam, moncong hewan.',
  '   - `torsoOps`: (x:-9..8, y:0..11) rompi anti peluru + kantong amunisi + tali silang + emblem/bintang + gesper sabuk, atau reaktor dada/baju zirah.',
  '   - `legOps`: (x:-9..8, y:9..17) pelindung lutut, tali sepatu bot tempur, sarung paha.',
  '4. Contoh ringkas kualitas "Tentara Loreng":',
  '   - headOps: [{"x":-9,"y":-14,"w":18,"h":6,"c":"#0b0812"},{"x":-8,"y":-13,"w":16,"h":5,"c":"#3f522a"},{"x":-7,"y":-13,"w":6,"h":2,"c":"#6d8048"},{"x":-4,"y":-11,"w":5,"h":2,"c":"#27331a"},{"x":2,"y":-12,"w":4,"h":2,"c":"#8f7a4b"},{"x":-9,"y":-8,"w":18,"h":2,"c":"#0b0812"},{"x":-8,"y":-8,"w":16,"h":1,"c":"#556839"},{"x":-6,"y":-11,"w":12,"h":1,"c":"#1a2411"}]',
  '   - faceOps: [{"x":-4,"y":-5,"w":10,"h":3,"c":"#1a2016"},{"x":-2,"y":-4,"w":3,"h":2,"c":"#4b5c34"},{"x":2,"y":-4,"w":3,"h":2,"c":"#4b5c34"},{"x":-1,"y":-4,"w":1,"h":1,"c":"#9fd67a"},{"x":3,"y":-4,"w":1,"h":1,"c":"#9fd67a"},{"x":-3,"y":-1,"w":2,"h":1,"c":"#2b331d"}]',
  '   - torsoOps: [{"x":-5,"y":1,"w":10,"h":6,"c":"#2d3920"},{"x":-4,"y":2,"w":3,"h":3,"c":"#6b5b37"},{"x":1,"y":2,"w":3,"h":3,"c":"#6b5b37"},{"x":-1,"y":1,"w":2,"h":5,"c":"#1b2413"},{"x":-5,"y":6,"w":10,"h":2,"c":"#1b1f16"},{"x":-1,"y":6,"w":2,"h":2,"c":"#c4a45c"}]',
  '   - backOps: [{"x":-13,"y":-18,"w":1,"h":11,"c":"#0b0812"},{"x":-12,"y":-19,"w":2,"h":1,"c":"#ef4444"},{"x":-12,"y":-6,"w":5,"h":10,"c":"#0b0812"},{"x":-11,"y":-5,"w":4,"h":8,"c":"#4e442c"},{"x":-10,"y":-2,"w":2,"h":3,"c":"#7a6b43"},{"x":-15,"y":-10,"w":3,"h":2,"c":"#1f2421"},{"x":-12,"y":-8,"w":5,"h":2,"c":"#363c38"}]',
  '   - legOps: [{"x":-5,"y":12,"w":3,"h":2,"c":"#27331a"},{"x":2,"y":12,"w":3,"h":2,"c":"#27331a"},{"x":-5,"y":15,"w":4,"h":2,"c":"#1f1b16"},{"x":2,"y":15,"w":4,"h":2,"c":"#1f1b16"}]',
  '5. Gunakan jumlah rect yang kaya & rapi (total sekitar 35-95 rect di seluruh layer) agar bentuk karakter benar-benar jelas, padat, dan keren di ukuran pixel kecil.',
  '6. Untuk skin premium/eksklusif gunakan currency "idr" (10000-25000). Jika user menyebut koin/kristal/jiwa/salju, ikuti permintaannya.',
  '7. Jawab HANYA JSON sesuai skema.',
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
      input: `Buat desain pixel-art karakter 2D BENAR-BENAR BARU dan detail untuk Kage Climb sesuai permintaan ini: "${prompt}". Pastikan bentuk topi/helm/kepala, wajah, rompi/baju, pola tekstur permukaan, dan perlengkapan punggung sangat khas serta langsung dikenali!`,
      system_instruction: SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: 'high' },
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
  app.post('/api/auth/telegram', (req, res) => {
    void handleTelegramAuth(req, res);
  });
  app.post('/api/telegram/webhook', (req, res) => {
    void handleTelegramWebhook(req, res);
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
    void configureTelegramBotOnStartup();
  });
}

void startServer();
