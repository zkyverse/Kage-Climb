import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { applicationDefault, cert, getApps, initializeApp, type App as AdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { GAME_MASTER_EMAIL } from './src/game/ranks.ts';
import {
  formatSeasonDateShort,
  getCurrentSeasonKey,
  getSeasonLabel,
  getSeasonRewardForRank,
  isSeasonResetDue,
  shouldReplaceSeasonalRecord,
} from './src/game/seasons.ts';
import {
  SKIN_AI_JSON_SCHEMA,
  sanitizeGeneratedSkinBlueprint,
} from './src/game/skinBlueprint.ts';
import {
  THEME_AI_JSON_SCHEMA,
  sanitizeCustomThemeBlueprint,
} from './src/game/themeBlueprint.ts';
import {
  WALLPAPER_AI_JSON_SCHEMA,
  getProfileWallpaper,
  sanitizeWallpaperBlueprint,
} from './src/game/wallpapers.ts';
import { EMOTES } from './src/game/emotes.ts';
import { NICK_STYLES } from './src/game/nickStyles.ts';
import {
  type ShopBundleDef,
  type SkinPriceOverride,
  getEffectiveBundles,
  getNinjaSkin,
  resolveBundlePricing,
  resolveSkinPricing,
} from './src/game/skins.ts';
import {
  isValidStarsItemId,
  isValidStarsItemType,
  resolveItemStarsPrice,
  sanitizeStarsConfig,
} from './src/game/stars.ts';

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

async function callTelegramBotApi<T = unknown>(
  botToken: string,
  method: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; description?: string; result?: T }> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      description?: string;
      result?: T;
    } | null;
    if (!res.ok || !data?.ok) {
      return { ok: false, description: data?.description || `HTTP ${res.status}` };
    }
    return { ok: true, result: data.result };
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
    allowed_updates: ['message', 'pre_checkout_query'],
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
    pre_checkout_query?: {
      id?: string;
      currency?: string;
      total_amount?: number;
      invoice_payload?: string;
      from?: { id?: number; first_name?: string };
    };
    message?: {
      chat?: { id?: number };
      text?: string;
      from?: { first_name?: string };
      successful_payment?: {
        currency?: string;
        total_amount?: number;
        invoice_payload?: string;
        telegram_payment_charge_id?: string;
      };
    };
  } | undefined;

  // 1) Pre-checkout validation for Telegram Stars (must answer within 10s)
  if (body?.pre_checkout_query?.id) {
    await handleTelegramPreCheckout(botToken, body.pre_checkout_query);
    res.status(200).json({ ok: true });
    return;
  }

  // 2) Successful Telegram Stars payment fulfillment (idempotent Firestore transaction)
  if (body?.message?.successful_payment) {
    await handleTelegramSuccessfulPayment(
      botToken,
      body.message.chat?.id,
      body.message.successful_payment
    );
    res.status(200).json({ ok: true });
    return;
  }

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

function escapeHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function verifyPlayerBearerToken(
  req: Request
): Promise<{ ok: true; uid: string } | { ok: false; status: number; message: string }> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      message: 'Login diperlukan untuk membayar dengan Telegram Stars.',
    };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    return { ok: false, status: 401, message: 'Token login tidak valid.' };
  }

  const adminApp = getFirebaseAdminApp();
  if (adminApp) {
    try {
      const decoded = await getAdminAuth(adminApp).verifyIdToken(idToken);
      if (decoded.uid) return { ok: true, uid: decoded.uid };
    } catch {
      // Fall through to REST lookup check below for clear error response
    }
  }

  if (!FIREBASE_WEB_API_KEY) {
    return { ok: false, status: 500, message: 'Konfigurasi autentikasi server belum lengkap.' };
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
      return { ok: false, status: 401, message: 'Sesi login berakhir. Silakan login ulang.' };
    }
    const data = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; disabled?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user || !user.localId || user.disabled) {
      return { ok: false, status: 401, message: 'Akun tidak ditemukan atau dinonaktifkan.' };
    }
    return { ok: true, uid: user.localId };
  } catch {
    return { ok: false, status: 502, message: 'Gagal memverifikasi sesi login.' };
  }
}

async function handleTelegramStarsInvoice(req: Request, res: Response): Promise<void> {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(`stars:ip:${clientIp}`)) {
    res.status(429).json({ ok: false, error: 'Terlalu banyak permintaan. Coba sebentar lagi.' });
    return;
  }

  const authCheck = await verifyPlayerBearerToken(req);
  if (!authCheck.ok) {
    res.status(authCheck.status).json({ ok: false, error: authCheck.message });
    return;
  }
  if (!checkRateLimit(`stars:uid:${authCheck.uid}`)) {
    res.status(429).json({ ok: false, error: 'Terlalu banyak transaksi dalam 1 menit.' });
    return;
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? '';
  if (!botToken) {
    res.status(503).json({ ok: false, error: 'TELEGRAM_BOT_TOKEN belum diatur di server.' });
    return;
  }

  const adminApp = getFirebaseAdminApp();
  if (!adminApp) {
    res.status(503).json({ ok: false, error: 'Firebase Admin belum dikonfigurasi di server.' });
    return;
  }

  const body = req.body as {
    itemType?: unknown;
    itemId?: unknown;
    isGift?: unknown;
    recipientUid?: unknown;
  } | undefined;

  if (!isValidStarsItemType(body?.itemType) || !isValidStarsItemId(body?.itemId)) {
    res.status(400).json({ ok: false, error: 'Item pembelian tidak valid.' });
    return;
  }

  const itemType = body.itemType;
  const itemId = body.itemId.trim();
  const isGift = Boolean(body?.isGift);
  const recipientUidRaw = typeof body?.recipientUid === 'string' ? body.recipientUid.trim() : '';

  if (isGift && (!recipientUidRaw || !/^[a-zA-Z0-9_-]{1,128}$/.test(recipientUidRaw))) {
    res.status(400).json({ ok: false, error: 'ID penerima gift tidak valid.' });
    return;
  }

  try {
    const db = getAdminFirestore(adminApp);
    const eventsSnap = await db.collection('global_config').doc('events').get();
    const eventsData = (eventsSnap.exists ? eventsSnap.data() : {}) as Record<string, unknown>;
    const starsConfig = sanitizeStarsConfig(eventsData.starsConfig);

    if (!starsConfig.enabled) {
      res.status(400).json({
        ok: false,
        error: 'Pembayaran Telegram Stars sedang dinonaktifkan sementara oleh GM.',
      });
      return;
    }

    const skinPricing =
      eventsData.skinPricing && typeof eventsData.skinPricing === 'object'
        ? (eventsData.skinPricing as Record<string, SkinPriceOverride>)
        : null;
    const shopBundles = Array.isArray(eventsData.shopBundles)
      ? (eventsData.shopBundles as ShopBundleDef[])
      : null;

    let itemName = '';
    let itemDescription = '';
    let priceIdr = 0;
    let explicitStars: number | null = null;
    let bundleSkinId: string | null = null;
    let bundleEmoteId: string | null = null;

    if (itemType === 'emote') {
      const emote = EMOTES.find((e) => e.id === itemId);
      if (!emote || emote.priceIdr <= 0) {
        res.status(400).json({ ok: false, error: 'Emote tidak tersedia untuk dibeli.' });
        return;
      }
      itemName = emote.name;
      itemDescription = emote.description;
      priceIdr = emote.priceIdr;
    } else if (itemType === 'nick_style') {
      const style = NICK_STYLES.find((s) => s.id === itemId);
      if (!style || style.currency !== 'idr' || style.price <= 0) {
        res.status(400).json({ ok: false, error: 'Gaya nama ini tidak tersedia untuk Stars.' });
        return;
      }
      itemName = style.name;
      itemDescription = style.description;
      priceIdr = style.price;
    } else if (itemType === 'bundle') {
      const activeBundles = getEffectiveBundles(shopBundles, false);
      const bundle = activeBundles.find((b) => b.id === itemId);
      if (!bundle || bundle.currency !== 'idr') {
        res.status(400).json({ ok: false, error: 'Paket bundel tidak ditemukan atau nonaktif.' });
        return;
      }
      const pricing = resolveBundlePricing(bundle);
      if (pricing.finalPrice <= 0 && !bundle.priceStars) {
        res.status(400).json({ ok: false, error: 'Harga paket bundel belum valid.' });
        return;
      }
      itemName = bundle.name;
      itemDescription = bundle.description || 'Paket Skin + Emote eksklusif Kage Climb';
      priceIdr = pricing.finalPrice;
      explicitStars = bundle.priceStars ?? null;
      bundleSkinId = bundle.skinId;
      bundleEmoteId = bundle.emoteId;
    } else if (itemType === 'wallpaper') {
      const customWpSnap = await db.collection('custom_wallpapers').doc(itemId).get();
      let wpDef = null;
      if (customWpSnap.exists) {
        const wd = customWpSnap.data() as Record<string, unknown>;
        if (wd.active === false || wd.gmOnly === true) {
          res.status(400).json({ ok: false, error: 'Wallpaper ini sedang tidak tersedia di toko.' });
          return;
        }
        wpDef = sanitizeWallpaperBlueprint({ ...wd, id: itemId });
      } else {
        const builtinWp = getProfileWallpaper(itemId);
        if (builtinWp.id !== itemId || builtinWp.gmOnly) {
          res.status(400).json({ ok: false, error: 'Wallpaper tidak ditemukan.' });
          return;
        }
        wpDef = builtinWp;
      }
      if (wpDef.currency !== 'idr') {
        res.status(400).json({
          ok: false,
          error: 'Wallpaper ini tidak dijual dengan pembayaran Rupiah/Stars.',
        });
        return;
      }
      if (wpDef.price <= 0 && !wpDef.priceStars) {
        res.status(400).json({ ok: false, error: 'Harga wallpaper belum valid.' });
        return;
      }
      itemName = wpDef.name;
      itemDescription = wpDef.description || 'Wallpaper kartu profil Kage Climb';
      priceIdr = wpDef.price;
      explicitStars = wpDef.priceStars ?? null;
    } else {
      // skin (check custom_skins first, then built-in catalog)
      const customSnap = await db.collection('custom_skins').doc(itemId).get();
      let skinDef = null;
      if (customSnap.exists) {
        const sd = customSnap.data() as Record<string, unknown>;
        if (sd.gmOnly === true || sd.active === false) {
          res.status(400).json({ ok: false, error: 'Skin ini tidak tersedia di toko.' });
          return;
        }
        skinDef = {
          ...getNinjaSkin('default'),
          id: itemId,
          name: String(sd.name || itemId),
          description: String(sd.description || 'Skin eksklusif Kage Climb'),
          currency: (typeof sd.currency === 'string' ? sd.currency : 'idr') as ReturnType<typeof getNinjaSkin>['currency'],
          price: Number(sd.price || 0),
          active: sd.active !== false,
          gmOnly: Boolean(sd.gmOnly),
          limitedOffer: Boolean(sd.limitedOffer),
          unlockLevel: undefined,
          defaultDiscountPrice: undefined,
        };
      } else {
        const builtin = getNinjaSkin(itemId);
        if (builtin.id !== itemId || builtin.gmOnly) {
          res.status(400).json({ ok: false, error: 'Skin tidak ditemukan.' });
          return;
        }
        skinDef = builtin;
      }

      const pricing = resolveSkinPricing(skinDef, skinPricing);
      if (!pricing.active || pricing.currency !== 'idr') {
        res.status(400).json({ ok: false, error: 'Skin ini tidak dijual dengan pembayaran Rupiah/Stars.' });
        return;
      }
      if (pricing.finalPrice <= 0 && !pricing.priceStars) {
        res.status(400).json({ ok: false, error: 'Harga skin belum valid.' });
        return;
      }
      itemName = skinDef.name;
      itemDescription = pricing.limitedSubtitle || skinDef.description || 'Skin eksklusif Kage Climb';
      priceIdr = pricing.finalPrice;
      explicitStars = pricing.priceStars ?? null;
    }

    const amountStars = resolveItemStarsPrice({
      itemType,
      itemId,
      priceIdr,
      starsConfig,
      explicitStars,
    });
    if (!Number.isInteger(amountStars) || amountStars < 1 || amountStars > 100000) {
      res.status(400).json({ ok: false, error: 'Nominal Telegram Stars tidak valid.' });
      return;
    }

    let recipientUsername: string | null = null;
    if (isGift) {
      const recipSnap = await db
        .collection('users')
        .doc(recipientUidRaw)
        .collection('public')
        .doc('profile')
        .get();
      if (!recipSnap.exists) {
        res.status(404).json({ ok: false, error: 'Akun penerima gift tidak ditemukan.' });
        return;
      }
      recipientUsername = String(recipSnap.data()?.username || 'Ninja').slice(0, 24);
    }

    const orderRef = db.collection('stars_orders').doc();
    const orderId = orderRef.id;
    const invoiceTitle = (isGift ? `Gift: ${itemName}` : itemName).slice(0, 32);
    const invoiceDesc = (
      isGift && recipientUsername
        ? `Hadiah ${itemName} untuk ${recipientUsername} di Kage Climb.`
        : itemDescription || `${itemName} — Kage Climb`
    ).slice(0, 250);

    await orderRef.set({
      uid: authCheck.uid,
      itemType,
      itemId,
      itemName: itemName.slice(0, 64),
      amountStars,
      priceIdr: Math.max(0, Math.floor(priceIdr)),
      bundleSkinId,
      bundleEmoteId,
      isGift,
      recipientUid: isGift ? recipientUidRaw : null,
      recipientUsername,
      status: 'pending',
      createdAt: FieldValue.serverTimestamp(),
    });

    const invoiceRes = await callTelegramBotApi<string>(botToken, 'createInvoiceLink', {
      title: invoiceTitle,
      description: invoiceDesc,
      payload: orderId,
      currency: 'XTR',
      prices: [{ label: invoiceTitle, amount: amountStars }],
    });

    if (!invoiceRes.ok || typeof invoiceRes.result !== 'string') {
      await orderRef.update({
        status: 'failed',
        errorReason: (invoiceRes.description || 'invoice_error').slice(0, 120),
        updatedAt: FieldValue.serverTimestamp(),
      });
      res.status(502).json({
        ok: false,
        error: `Gagal membuat link pembayaran Stars: ${invoiceRes.description || 'coba lagi.'}`,
      });
      return;
    }

    res.status(200).json({
      ok: true,
      invoiceUrl: invoiceRes.result,
      orderId,
      amountStars,
      itemName,
    });
  } catch (err) {
    console.error('[api/telegram/stars/invoice] error:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ ok: false, error: 'Gagal menyiapkan tagihan Telegram Stars.' });
  }
}

async function handleTelegramPreCheckout(
  botToken: string,
  query: { id?: string; currency?: string; total_amount?: number; invoice_payload?: string }
): Promise<void> {
  const queryId = query.id;
  if (!queryId) return;

  const reject = async (errorMessage: string) => {
    await callTelegramBotApi(botToken, 'answerPreCheckoutQuery', {
      pre_checkout_query_id: queryId,
      ok: false,
      error_message: errorMessage,
    });
  };

  if (query.currency !== 'XTR') {
    await reject('Mata uang pembayaran tidak valid.');
    return;
  }
  const orderId = (query.invoice_payload ?? '').trim();
  if (!orderId || !/^[a-zA-Z0-9_-]{1,128}$/.test(orderId)) {
    await reject('Pesanan tidak ditemukan.');
    return;
  }

  const adminApp = getFirebaseAdminApp();
  if (!adminApp) {
    await reject('Server sedang sibuk. Silakan coba lagi.');
    return;
  }

  try {
    const db = getAdminFirestore(adminApp);
    const snap = await db.collection('stars_orders').doc(orderId).get();
    if (!snap.exists) {
      await reject('Pesanan tidak ditemukan atau sudah kedaluwarsa.');
      return;
    }
    const order = snap.data() as Record<string, unknown>;
    if (order.status !== 'pending') {
      await reject('Pesanan ini sudah diproses atau dibatalkan.');
      return;
    }
    if (Number(order.amountStars) !== Number(query.total_amount)) {
      await reject('Jumlah Telegram Stars tidak sesuai dengan pesanan.');
      return;
    }
    await callTelegramBotApi(botToken, 'answerPreCheckoutQuery', {
      pre_checkout_query_id: queryId,
      ok: true,
    });
  } catch (err) {
    console.error('[pre_checkout_query] error:', err instanceof Error ? err.message : 'unknown');
    await reject('Gagal memverifikasi pesanan.');
  }
}

async function handleTelegramSuccessfulPayment(
  botToken: string,
  chatId: number | undefined,
  payment: {
    currency?: string;
    total_amount?: number;
    invoice_payload?: string;
    telegram_payment_charge_id?: string;
  }
): Promise<void> {
  if (payment.currency !== 'XTR') return;
  const orderId = (payment.invoice_payload ?? '').trim();
  if (!orderId || !/^[a-zA-Z0-9_-]{1,128}$/.test(orderId)) return;

  const adminApp = getFirebaseAdminApp();
  if (!adminApp) return;

  try {
    const db = getAdminFirestore(adminApp);
    const orderRef = db.collection('stars_orders').doc(orderId);
    const outcome = await db.runTransaction(async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) return { granted: false as const, reason: 'missing' };
      const order = orderSnap.data() as Record<string, unknown>;
      if (order.status === 'paid') return { granted: false as const, reason: 'already_paid' };
      if (Number(order.amountStars) !== Number(payment.total_amount)) {
        return { granted: false as const, reason: 'amount_mismatch' };
      }

      const targetUid =
        order.isGift && typeof order.recipientUid === 'string' && order.recipientUid
          ? order.recipientUid
          : String(order.uid || '');
      if (!targetUid) return { granted: false as const, reason: 'no_target' };

      const profileRef = db.collection('users').doc(targetUid).collection('public').doc('profile');
      const profileSnap = await tx.get(profileRef);
      const data = (profileSnap.exists ? profileSnap.data() : {}) as Record<string, unknown>;

      const profileUpdate: Record<string, unknown> = {
        updatedAt: FieldValue.serverTimestamp(),
      };
      const itemType = String(order.itemType || 'emote');
      const itemId = String(order.itemId || '');

      if (itemType === 'bundle') {
        const curSkins = Array.isArray(data.ownedSkins)
          ? (data.ownedSkins as unknown[]).filter((e): e is string => typeof e === 'string')
          : ['default'];
        const curEmotes = Array.isArray(data.ownedEmotes)
          ? (data.ownedEmotes as unknown[]).filter((e): e is string => typeof e === 'string')
          : ['wave'];
        if (typeof order.bundleSkinId === 'string' && order.bundleSkinId) {
          profileUpdate.ownedSkins = Array.from(new Set([...curSkins, 'default', order.bundleSkinId]));
        }
        if (typeof order.bundleEmoteId === 'string' && order.bundleEmoteId) {
          profileUpdate.ownedEmotes = Array.from(new Set([...curEmotes, 'wave', order.bundleEmoteId]));
        }
      } else if (itemType === 'skin') {
        const curSkins = Array.isArray(data.ownedSkins)
          ? (data.ownedSkins as unknown[]).filter((e): e is string => typeof e === 'string')
          : ['default'];
        profileUpdate.ownedSkins = Array.from(new Set([...curSkins, 'default', itemId]));
      } else if (itemType === 'nick_style') {
        const curStyles = Array.isArray(data.ownedNickStyles)
          ? (data.ownedNickStyles as unknown[]).filter((e): e is string => typeof e === 'string')
          : ['default'];
        profileUpdate.ownedNickStyles = Array.from(new Set([...curStyles, 'default', itemId]));
      } else if (itemType === 'wallpaper') {
        const curWps = Array.isArray(data.ownedWallpapers)
          ? (data.ownedWallpapers as unknown[]).filter((e): e is string => typeof e === 'string')
          : ['default'];
        profileUpdate.ownedWallpapers = Array.from(new Set([...curWps, 'default', itemId]));
      } else {
        const curEmotes = Array.isArray(data.ownedEmotes)
          ? (data.ownedEmotes as unknown[]).filter((e): e is string => typeof e === 'string')
          : ['wave'];
        profileUpdate.ownedEmotes = Array.from(new Set([...curEmotes, 'wave', itemId || 'wave']));
      }

      if (profileSnap.exists) {
        tx.update(profileRef, profileUpdate);
      } else {
        tx.set(profileRef, profileUpdate, { merge: true });
      }
      tx.update(orderRef, {
        status: 'paid',
        telegramPaymentChargeId: String(payment.telegram_payment_charge_id || '').slice(0, 160),
        paidAt: FieldValue.serverTimestamp(),
      });

      return {
        granted: true as const,
        itemName: String(order.itemName || 'Item'),
        amountStars: Number(order.amountStars || payment.total_amount || 0),
        isGift: Boolean(order.isGift),
        recipientUsername:
          typeof order.recipientUsername === 'string' ? order.recipientUsername : null,
      };
    });

    if (outcome.granted && typeof chatId === 'number') {
      const msg = outcome.isGift && outcome.recipientUsername
        ? `⭐ Pembayaran ${outcome.amountStars} Stars berhasil!\n🎁 <b>${escapeHtml(outcome.itemName)}</b> langsung terkirim ke akun <b>${escapeHtml(outcome.recipientUsername)}</b>.`
        : `⭐ Pembayaran ${outcome.amountStars} Stars berhasil!\n<b>${escapeHtml(outcome.itemName)}</b> sudah langsung terbuka di akun Kage Climb kamu.`;
      await callTelegramBotApi(botToken, 'sendMessage', {
        chat_id: chatId,
        text: msg,
        parse_mode: 'HTML',
      });
    }
  } catch (err) {
    console.error('[successful_payment] error:', err instanceof Error ? err.message : 'unknown');
  }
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

const THEME_SYSTEM_INSTRUCTION = [
  'Kamu adalah art director game pixel-art 2D "Kage Climb" (game ninja panjat pohon vertikal di HP).',
  'Tugasmu merancang TEMA & EVENT BULANAN lengkap berdasarkan permintaan GM (contoh: Valentine, Kerajaan Air, Sakura Jepang, Halloween, Festival Bintang, Gurun Emas, Neon Cyber).',
  '',
  '=== ATURAN PALET & SUASANA ===',
  '1. Buat gradasi langit yang indah dan kontras tinggi agar batang pohon & ninja tetap jelas terlihat:',
  '   - `skyTop`: warna paling gelap/dalam di atas, `skyMid`: transisi kaya warna, `skyBottom`: horizon terang/glow.',
  '   - `mountainFar` & `mountainNear`: siluet harmonis di bawah langit (lebih gelap dari `skyBottom`).',
  '   - `groundDark`, `groundMid`, `groundTop`: tanah/pasir/karang/rumput yang menyatu dengan tema.',
  '2. Contoh arah tema populer:',
  '   - Valentine / Cinta: langit ungu-magenta-pink, `particle: "hearts"`, `prop: "heart_arch"`, `garland: "hearts"`, `pickupShape: "heart"`, `tokenName: "Love"`, `branchTintEnabled: true`, `branchTint: "#ff8fab"`.',
  '   - Kerajaan Air / Bawah Laut: langit biru tua-toska-aqua, `particle: "bubbles"`, `prop: "coral_castle"`, `garland: "bubbles"`, `pickupShape: "pearl"` atau `"shell"`, `tokenName: "Mutiara"`, `branchTintEnabled: true`, `branchTint: "#66d9e8"`.',
  '   - Sakura Jepang: langit senja ungu lembut-pink, `particle: "petals"`, `prop: "sakura_tree"`, `garland: "petals"`, `pickupShape: "sakura"`, `tokenName: "Sakura"`, `branchTintEnabled: true`, `branchTint: "#ffb3c6"`.',
  '   - Halloween: langit malam ungu tua-oranye gelap, `particle: "embers"` atau `"leaves"`, `prop: "pumpkin_patch"`, `garland: "lanterns"`, `pickupShape: "candy"`, `tokenName: "Permen"`, `branchTintEnabled: true`, `branchTint: "#ff922b"`.',
  '3. Jika prompt menyebutkan "hanya wallpaper", "tanpa item", "background saja", atau "tanpa token": set `pickupEnabled: false`.',
  '4. Semua warna wajib format hex 6 digit `#RRGGBB`.',
  '5. Gunakan bahasa Indonesia yang singkat dan ramah untuk `title`, `description`, dan `tokenName`.',
  '6. Jawab HANYA JSON sesuai skema.',
].join('\n');

async function handleGenerateTheme(req: Request, res: Response): Promise<void> {
  const authResult = await verifyGmBearerToken(req);
  if (!authResult.ok) {
    res.status(authResult.status).json({ error: authResult.message });
    return;
  }

  const rateKey = `theme:${authResult.email}:${req.ip || 'unknown'}`;
  if (!checkRateLimit(rateKey)) {
    res.status(429).json({
      error: 'Terlalu banyak permintaan AI dalam 1 menit. Tunggu sebentar ya.',
    });
    return;
  }

  const body = (req.body as { prompt?: unknown; pickupEnabled?: unknown } | undefined) ?? {};
  if (typeof body.prompt !== 'string') {
    res.status(400).json({ error: 'Prompt tema harus berupa teks.' });
    return;
  }
  const prompt = body.prompt.replace(/\s+/g, ' ').trim();
  if (prompt.length < 3 || prompt.length > 300) {
    res.status(400).json({ error: 'Prompt tema harus antara 3 sampai 300 karakter.' });
    return;
  }

  const hasExplicitPickupFlag = typeof body.pickupEnabled === 'boolean';
  const explicitPickup = hasExplicitPickupFlag ? (body.pickupEnabled as boolean) : undefined;

  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error:
        'Secret GEMINI_API_KEY belum diatur di Pengaturan > Secrets. Tambahkan key Gemini di sana lalu coba lagi.',
    });
    return;
  }

  const modeNote =
    explicitPickup === false
      ? 'PENTING: Mode yang diminta GM adalah WALLPAPER & SUASANA SAJA (pickupEnabled: false, tanpa item diambil di pohon).'
      : explicitPickup === true
        ? 'PENTING: Mode yang diminta GM menyertakan ITEM EVENT yang bisa diambil di pohon (pickupEnabled: true).'
        : 'Tentukan pickupEnabled secara otomatis sesuai permintaan GM (true jika ada item/token, false jika wallpaper saja).';

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Rancang tema event bulanan Kage Climb sesuai deskripsi berikut: "${prompt}". ${modeNote}`,
      system_instruction: THEME_SYSTEM_INSTRUCTION,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: THEME_AI_JSON_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim() ?? '';
    if (!rawText) {
      res.status(502).json({
        error: 'Model AI tidak mengembalikan desain tema. Coba perjelas prompt lalu ulangi.',
      });
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      res.status(502).json({
        error: 'Format hasil tema AI tidak valid. Silakan klik Buat Tema lagi.',
      });
      return;
    }

    const theme = sanitizeCustomThemeBlueprint(parsed);
    if (explicitPickup !== undefined) {
      theme.pickupEnabled = explicitPickup;
    }
    res.status(200).json({ theme });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const statusMatch = msg.match(/\b(400|401|403|404|429|500|503)\b/);
    const code = statusMatch ? Number(statusMatch[1]) : 502;
    console.error('[api/generate-theme] error:', code, msg.slice(0, 220));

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
      error: 'Gagal menghubungi layanan AI saat merancang tema. Coba lagi sebentar.',
    });
  }
}

const WALLPAPER_SYSTEM_INSTRUCTION = [
  'Kamu adalah art director game pixel-art 2D "Kage Climb".',
  'Tugasmu merancang WALLPAPER KARTU PROFIL (kotak hero tempat avatar ninja, nama, titel, dan bar level ditampilkan).',
  '1. Buat palet 3 warna gradasi harmonis & atmosferik: `skyTop` (gelap atas), `skyMid` (tengah kaya warna), `skyBottom` (bawah/horizon hangat atau bercahaya).',
  '2. Pilih `motif` dan `particle` yang cocok dengan prompt GM.',
  '3. `scrimOpacity` antara 0.36 sampai 0.56 supaya teks putih/emas tetap tajam terbaca di layar HP.',
  '4. Jika GM menyebut "soul" / "roh" / "event soul", gunakan `currency: "souls"` dengan `price` 80–250; selain itu gunakan `currency: "idr"` dengan `price` 10000–25000.',
  '5. Semua warna wajib format hex 6 digit `#RRGGBB`. Gunakan bahasa Indonesia singkat untuk `name` dan `description`.',
  '6. Jawab HANYA JSON sesuai skema.',
].join('\n');

async function handleGenerateWallpaper(req: Request, res: Response): Promise<void> {
  const authResult = await verifyGmBearerToken(req);
  if (!authResult.ok) {
    res.status(authResult.status).json({ error: authResult.message });
    return;
  }

  const rateKey = `wallpaper:${authResult.email}:${req.ip || 'unknown'}`;
  if (!checkRateLimit(rateKey)) {
    res.status(429).json({
      error: 'Terlalu banyak permintaan AI dalam 1 menit. Tunggu sebentar ya.',
    });
    return;
  }

  const body = (req.body as { prompt?: unknown } | undefined) ?? {};
  if (typeof body.prompt !== 'string') {
    res.status(400).json({ error: 'Prompt wallpaper harus berupa teks.' });
    return;
  }
  const prompt = body.prompt.replace(/\s+/g, ' ').trim();
  if (prompt.length < 3 || prompt.length > 300) {
    res.status(400).json({ error: 'Prompt wallpaper harus antara 3 sampai 300 karakter.' });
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
      input: `Rancang wallpaper kartu profil Kage Climb sesuai permintaan: "${prompt}".`,
      system_instruction: WALLPAPER_SYSTEM_INSTRUCTION,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: WALLPAPER_AI_JSON_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim() ?? '';
    if (!rawText) {
      res.status(502).json({
        error: 'Model AI tidak mengembalikan desain wallpaper. Coba perjelas prompt.',
      });
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      res.status(502).json({ error: 'Format hasil wallpaper AI tidak valid. Coba ulangi.' });
      return;
    }

    const wallpaper = sanitizeWallpaperBlueprint(parsed);
    res.status(200).json({ wallpaper });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const statusMatch = msg.match(/\b(400|401|403|404|429|500|503)\b/);
    const code = statusMatch ? Number(statusMatch[1]) : 502;
    console.error('[api/generate-wallpaper] error:', code, msg.slice(0, 220));
    if (code === 429) {
      res.status(429).json({
        error: 'Kuota AI sedang penuh / rate limit tercapai. Tunggu sebentar lalu coba lagi.',
      });
      return;
    }
    res.status(502).json({
      error: 'Gagal menghubungi layanan AI saat merancang wallpaper. Coba lagi sebentar.',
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
  app.post('/api/generate-theme', (req, res) => {
    void handleGenerateTheme(req, res);
  });
  app.post('/api/generate-wallpaper', (req, res) => {
    void handleGenerateWallpaper(req, res);
  });
  app.post('/api/auth/telegram', (req, res) => {
    void handleTelegramAuth(req, res);
  });
  app.post('/api/telegram/webhook', (req, res) => {
    void handleTelegramWebhook(req, res);
  });
  app.post('/api/telegram/stars/invoice', (req, res) => {
    void handleTelegramStarsInvoice(req, res);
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
    startWeeklySeasonResetScheduler();
  });
}

let autoSeasonResetRunning = false;

async function runAutoWeeklySeasonResetIfDue(): Promise<void> {
  if (autoSeasonResetRunning) return;
  const adminApp = getFirebaseAdminApp();
  if (!adminApp) return;

  autoSeasonResetRunning = true;
  try {
    const db = getAdminFirestore(adminApp);
    const now = Date.now();
    const seasonKey = getCurrentSeasonKey(now);
    const eventsRef = db.collection('global_config').doc('events');
    const eventsSnap = await eventsRef.get();
    const lastResetKey = eventsSnap.exists
      ? typeof eventsSnap.data()?.lastResetSeasonKey === 'string'
        ? (eventsSnap.data()?.lastResetSeasonKey as string)
        : null
      : null;

    if (!isSeasonResetDue(now, lastResetKey)) {
      return;
    }

    const archiveRef = db.collection('season_archives').doc(seasonKey);
    const archiveSnap = await archiveRef.get();
    if (archiveSnap.exists) {
      await eventsRef.set(
        { lastResetSeasonKey: seasonKey, updatedAt: FieldValue.serverTimestamp() },
        { merge: true }
      );
      return;
    }

    const seasonLabel = getSeasonLabel(now);
    const shortSeasonDate = formatSeasonDateShort(seasonLabel);
    const [classicSnap, rushSnap] = await Promise.all([
      db.collection('scores_classic').where('score', '>=', 1).orderBy('score', 'desc').limit(500).get(),
      db.collection('scores_rush').where('height', '==', 80).limit(500).get(),
    ]);

    const classicByUid = new Map<string, { id: string; ref: FirebaseFirestore.DocumentReference; data: FirebaseFirestore.DocumentData }>();
    for (const d of classicSnap.docs) {
      const data = d.data();
      const uid = String(data.uid || d.id);
      const prev = classicByUid.get(uid);
      if (!prev || Number(data.score || 0) > Number(prev.data.score || 0)) {
        classicByUid.set(uid, { id: d.id, ref: d.ref, data });
      }
    }
    const classicSorted = Array.from(classicByUid.values()).sort(
      (a, b) => Number(b.data.score || 0) - Number(a.data.score || 0)
    );

    const rushByUid = new Map<string, { id: string; ref: FirebaseFirestore.DocumentReference; data: FirebaseFirestore.DocumentData }>();
    for (const d of rushSnap.docs) {
      const data = d.data();
      const uid = String(data.uid || d.id);
      const prev = rushByUid.get(uid);
      if (!prev || Number(data.timeMs || 999999) < Number(prev.data.timeMs || 999999)) {
        rushByUid.set(uid, { id: d.id, ref: d.ref, data });
      }
    }
    const rushSorted = Array.from(rushByUid.values()).sort(
      (a, b) => Number(a.data.timeMs || 999999) - Number(b.data.timeMs || 999999)
    );

    const classicWinners: Array<Record<string, unknown>> = [];
    const rushWinners: Array<Record<string, unknown>> = [];
    const mainBatch = db.batch();

    type WinnerGrant = {
      uid: string;
      trophies: number;
      coins: number;
      crystals: number;
      exp: number;
      bestRank: number;
      classicCount: number;
      rushCount: number;
      classicRank: number | null;
      classicScore: number | null;
      classicHeight: number | null;
      classicCombo: number | null;
      rushRank: number | null;
      rushTimeMs: number | null;
    };
    const grantsByUid = new Map<string, WinnerGrant>();
    const ensureGrant = (uid: string, rank: number): WinnerGrant => {
      let g = grantsByUid.get(uid);
      if (!g) {
        g = {
          uid,
          trophies: 0,
          coins: 0,
          crystals: 0,
          exp: 0,
          bestRank: rank,
          classicCount: 0,
          rushCount: 0,
          classicRank: null,
          classicScore: null,
          classicHeight: null,
          classicCombo: null,
          rushRank: null,
          rushTimeMs: null,
        };
        grantsByUid.set(uid, g);
      } else {
        g.bestRank = Math.min(g.bestRank, rank);
      }
      return g;
    };

    const topClassicRows = classicSorted.slice(0, 10);
    topClassicRows.forEach((row, idx) => {
      const rank = idx + 1;
      const reward = getSeasonRewardForRank(rank);
      const uid = String(row.data.uid || row.id);
      const name = String(row.data.playerName || 'Ninja');
      const score = Number(row.data.score || 0);
      const height = Number(row.data.height || 0);
      const combo = Number(row.data.bestCombo || 0);
      classicWinners.push({
        uid,
        name,
        rank,
        value: score,
        mode: 'classic',
        height: row.data.height !== undefined ? height : null,
        bestCombo: row.data.bestCombo !== undefined ? combo : null,
        trophiesAwarded: reward.trophies,
        coinsAwarded: reward.coins,
        crystalsAwarded: reward.crystals,
        expAwarded: reward.exp,
      });
      const g = ensureGrant(uid, rank);
      g.trophies += reward.trophies;
      g.coins += reward.coins;
      g.crystals += reward.crystals;
      g.exp += reward.exp;
      g.classicCount += 1;
      if (g.classicRank === null || rank < g.classicRank) {
        g.classicRank = rank;
      }
      if (score > 0 && (g.classicScore === null || score > g.classicScore)) {
        g.classicScore = score;
        g.classicHeight = height;
        g.classicCombo = combo;
      }
    });

    const topRushRows = rushSorted.slice(0, 10);
    topRushRows.forEach((row, idx) => {
      const rank = idx + 1;
      const reward = getSeasonRewardForRank(rank);
      const uid = String(row.data.uid || row.id);
      const name = String(row.data.playerName || 'Ninja');
      const timeMs = Number(row.data.timeMs || 0);
      rushWinners.push({
        uid,
        name,
        rank,
        value: timeMs,
        mode: 'rush',
        bestCombo: row.data.bestCombo !== undefined ? Number(row.data.bestCombo || 0) : null,
        trophiesAwarded: reward.trophies,
        coinsAwarded: reward.coins,
        crystalsAwarded: reward.crystals,
        expAwarded: reward.exp,
      });
      const g = ensureGrant(uid, rank);
      g.trophies += reward.trophies;
      g.coins += reward.coins;
      g.crystals += reward.crystals;
      g.exp += reward.exp;
      g.rushCount += 1;
      if (g.rushRank === null || rank < g.rushRank) {
        g.rushRank = rank;
      }
      if (timeMs >= 1000 && (g.rushTimeMs === null || timeMs < g.rushTimeMs)) {
        g.rushTimeMs = timeMs;
      }
    });

    // Directly credit every Top 10 winner's profile (no manual Claim button needed!)
    const { getAccountLevelInfo } = await import('./src/game/levels.ts');
    const grantedUids = new Set<string>();
    for (const g of grantsByUid.values()) {
      const profileRef = db.collection('users').doc(g.uid).collection('public').doc('profile');
      try {
        const applied = await db.runTransaction(async (tx) => {
          const pSnap = await tx.get(profileRef);
          if (!pSnap.exists) return false;
          const d = pSnap.data() || {};
          const curTrophies = Math.max(0, Math.floor(Number(d.trophies || 0)));
          const curCoins = Math.max(0, Math.floor(Number(d.coins || 0)));
          const curCrystals = Math.max(0, Math.floor(Number(d.crystals || 0)));
          const curExp = Math.max(0, Math.floor(Number(d.accountExp || 0)));
          const prevBestRank =
            typeof d.topBestRank === 'number' && d.topBestRank >= 1 ? Math.floor(d.topBestRank) : null;
          const prevTop10 = Math.max(0, Math.floor(Number(d.top10Count || 0)));
          const prevTop10Classic = Math.max(0, Math.floor(Number(d.top10ClassicCount || 0)));
          const prevTop10Rush = Math.max(0, Math.floor(Number(d.top10RushCount || 0)));
          const nextExp = Math.min(1_000_000_000, curExp + g.exp);
          const nextLevel = getAccountLevelInfo(nextExp).level;

          const updatePayload: Record<string, unknown> = {
            trophies: Math.min(1_000_000, curTrophies + g.trophies),
            coins: Math.min(10_000_000, curCoins + g.coins),
            crystals: Math.min(10_000_000, curCrystals + g.crystals),
            accountExp: nextExp,
            accountLevel: nextLevel,
            topBestRank: prevBestRank === null ? g.bestRank : Math.min(prevBestRank, g.bestRank),
            top10Count: Math.min(10_000, prevTop10 + g.classicCount + g.rushCount),
            top10ClassicCount: Math.min(10_000, prevTop10Classic + g.classicCount),
            top10RushCount: Math.min(10_000, prevTop10Rush + g.rushCount),
            lastSeasonLabel: seasonLabel.slice(0, 40),
            updatedAt: FieldValue.serverTimestamp(),
          };
          const prevAllClassic =
            typeof d.allTimeClassicScore === 'number' ? Math.floor(d.allTimeClassicScore) : 0;
          if (g.classicScore !== null && g.classicScore > prevAllClassic) {
            updatePayload.allTimeClassicScore = Math.min(500_000, Math.floor(g.classicScore));
            updatePayload.allTimeClassicHeight = Math.min(50_000, Math.floor(g.classicHeight || 0));
            updatePayload.allTimeClassicCombo = Math.min(50_000, Math.floor(g.classicCombo || 0));
          }
          const prevAllRush =
            typeof d.allTimeRushTimeMs === 'number' && d.allTimeRushTimeMs >= 1000
              ? Math.floor(d.allTimeRushTimeMs)
              : null;
          if (g.rushTimeMs !== null && (prevAllRush === null || g.rushTimeMs < prevAllRush)) {
            updatePayload.allTimeRushTimeMs = Math.max(1000, Math.min(600_000, Math.floor(g.rushTimeMs)));
          }
          if (
            g.classicRank !== null &&
            shouldReplaceSeasonalRecord({
              mode: 'classic',
              prevRank: typeof d.topClassicBestRank === 'number' ? d.topClassicBestRank : null,
              prevValue: typeof d.topClassicBestScore === 'number' ? d.topClassicBestScore : null,
              newRank: g.classicRank,
              newValue: g.classicScore,
            })
          ) {
            updatePayload.topClassicBestRank = g.classicRank;
            if (g.classicScore !== null && g.classicScore > 0) {
              updatePayload.topClassicBestScore = Math.min(500_000, Math.floor(g.classicScore));
            }
            updatePayload.topClassicBestDate = shortSeasonDate.slice(0, 40);
          }
          if (
            g.rushRank !== null &&
            shouldReplaceSeasonalRecord({
              mode: 'rush',
              prevRank: typeof d.topRushBestRank === 'number' ? d.topRushBestRank : null,
              prevValue: typeof d.topRushBestTimeMs === 'number' ? d.topRushBestTimeMs : null,
              newRank: g.rushRank,
              newValue: g.rushTimeMs,
            })
          ) {
            updatePayload.topRushBestRank = g.rushRank;
            if (g.rushTimeMs !== null && g.rushTimeMs >= 1000) {
              updatePayload.topRushBestTimeMs = Math.max(1000, Math.min(600_000, Math.floor(g.rushTimeMs)));
            }
            updatePayload.topRushBestDate = shortSeasonDate.slice(0, 40);
          }
          tx.update(profileRef, updatePayload);
          return true;
        });
        if (applied) grantedUids.add(g.uid);
      } catch (grantErr) {
        console.warn(`[season-reset] Auto-grant skipped for ${g.uid}:`, grantErr);
      }
    }

    // Write season_claims marked claimed ONLY when the direct grant transaction succeeded;
    // otherwise leave claimed: false so the client auto-claim completes it on next open!
    topClassicRows.forEach((row, idx) => {
      const rank = idx + 1;
      const reward = getSeasonRewardForRank(rank);
      const uid = String(row.data.uid || row.id);
      const score = Number(row.data.score || 0);
      const granted = grantedUids.has(uid);
      mainBatch.set(db.collection('season_claims').doc(`${seasonKey}_classic_${uid}`), {
        seasonKey,
        seasonLabel,
        uid,
        mode: 'classic',
        rank,
        value: score,
        trophies: reward.trophies,
        coins: reward.coins,
        crystals: reward.crystals,
        exp: reward.exp,
        claimed: granted,
        autoGranted: granted,
        createdAtMs: now,
      });
    });

    topRushRows.forEach((row, idx) => {
      const rank = idx + 1;
      const reward = getSeasonRewardForRank(rank);
      const uid = String(row.data.uid || row.id);
      const timeMs = Number(row.data.timeMs || 0);
      const granted = grantedUids.has(uid);
      mainBatch.set(db.collection('season_claims').doc(`${seasonKey}_rush_${uid}`), {
        seasonKey,
        seasonLabel,
        uid,
        mode: 'rush',
        rank,
        value: timeMs,
        trophies: reward.trophies,
        coins: reward.coins,
        crystals: reward.crystals,
        exp: reward.exp,
        claimed: granted,
        autoGranted: granted,
        createdAtMs: now,
      });
    });

    mainBatch.set(archiveRef, {
      seasonKey,
      label: seasonLabel,
      resetAtMs: now,
      classicWinners,
      rushWinners,
    });
    mainBatch.set(
      eventsRef,
      { lastResetSeasonKey: seasonKey, updatedAt: FieldValue.serverTimestamp() },
      { merge: true }
    );
    await mainBatch.commit();

    const deleteRefs = [...classicSnap.docs.map((d) => d.ref), ...rushSnap.docs.map((d) => d.ref)];
    for (let i = 0; i < deleteRefs.length; i += 400) {
      const delBatch = db.batch();
      for (const ref of deleteRefs.slice(i, i + 400)) {
        delBatch.delete(ref);
      }
      await delBatch.commit();
    }

    if (classicWinners.length > 0 || rushWinners.length > 0) {
      const topClassic =
        classicWinners
          .slice(0, 3)
          .map((w) => `#${String(w.rank)} ${String(w.name)}`)
          .join(', ') || '-';
      const topRush =
        rushWinners
          .slice(0, 3)
          .map((w) => `#${String(w.rank)} ${String(w.name)}`)
          .join(', ') || '-';
      await db.collection('news').add({
        title: `Juara ${seasonLabel}!`,
        body: `Papan skor mingguan telah direset otomatis!\n\nKlasik Top 3: ${topClassic}\nKilat Puncak Top 3: ${topRush}\n\nHadiah Trofi, Koin, Crystal & EXP telah otomatis masuk ke akun para Top 10!`,
        imageDataUrl: null,
        authorName: 'Game Master',
        expiresAtMs: now + 3 * 24 * 60 * 60 * 1000,
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    console.log(
      `[season-reset] auto reset completed for ${seasonKey} (${classicWinners.length} classic, ${rushWinners.length} rush winners)`
    );
  } catch (err) {
    console.error('[season-reset] auto reset failed:', err instanceof Error ? err.message : 'unknown');
  } finally {
    autoSeasonResetRunning = false;
  }
}

function startWeeklySeasonResetScheduler(): void {
  const isHostedRuntime =
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.RAILWAY_ENVIRONMENT) ||
    Boolean(process.env.RAILWAY_PUBLIC_DOMAIN);
  if (!isHostedRuntime) return;
  if (!getFirebaseAdminApp()) return;

  const initialTimer = setTimeout(() => {
    void runAutoWeeklySeasonResetIfDue();
  }, 15_000);
  initialTimer.unref();

  const intervalTimer = setInterval(() => {
    void runAutoWeeklySeasonResetIfDue();
  }, 5 * 60_000);
  intervalTimer.unref();
}

void startServer();
