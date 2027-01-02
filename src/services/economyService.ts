import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  clampBotCount,
  clampBotMaxClassicScore,
  clampBotMaxGuildLevel,
  clampBotMaxLevel,
  clampBotMaxTrophies,
  clampBotMinRushTimeMs,
  estimateClassicBestCombo,
  estimateClassicHeightForScore,
  estimateRushBestCombo,
} from '../game/bots';
import { EmoteId, getEmoteDef } from '../game/emotes';
import {
  BroadcastBannerConfig,
  DEFAULT_GLOBAL_EVENTS,
  GlobalEventsConfig,
  GuildMissionConfig,
  SeasonalEventConfig,
  SeasonalThemeId,
} from '../game/events';
import { sanitizeCustomThemeBlueprint } from '../game/themeBlueprint';
import { sanitizeStarsConfig } from '../game/stars';
import {
  WeeklyMissionConfig,
  WeeklyMissionProgress,
  evaluateWeeklyMission,
  sanitizeWeeklyMissionConfig,
  saveWeeklyProgressLocal,
} from '../game/weeklyMission';
import { expRequiredForAccountLevel, getAccountLevelInfo } from '../game/levels';
import { expRequiredForGuildLevel } from '../game/guild';
import { getBiomeForHeight } from '../game/logic';
import { NickStyleDef, getNickStyleDef, isNickStyleUnlocked } from '../game/nickStyles';
import {
  ProfileWallpaperDef,
  getProfileWallpaper,
  isWallpaperUnlocked,
  sanitizeWallpaperBlueprint,
} from '../game/wallpapers';
import { CO_GM_MAX_BAN_MS, GAME_MASTER_EMAIL, SpecialTitleId, getTitleRank, isValidSpecialTitle } from '../game/ranks';
import {
  SeasonArchiveDoc,
  SeasonArchiveWinner,
  SeasonClaimDoc,
  formatSeasonDateShort,
  getCurrentSeasonKey,
  getSeasonLabel,
  getSeasonRewardForRank,
  shouldReplaceSeasonalRecord,
} from '../game/seasons';
import {
  NinjaSkinDef,
  NinjaSkinId,
  RARITY_META,
  ShopBundleDef,
  SkinCurrency,
  SkinParts,
  SkinPriceOverride,
  SkinRarity,
  getNinjaSkin,
  isSkinUnlocked,
  resolveSkinPricing,
} from '../game/skins';
import { PlayerProfile } from './authService';
import { syncCloudLevelEntry } from './gameCloudService';
import { invalidateSeasonArchivesCache } from './playerInspectService';

export interface NewsItem {
  id: string;
  title: string;
  body: string;
  imageDataUrl: string | null;
  authorName: string;
  createdAtMs: number;
  expiresAtMs: number;
}

export interface SpecialTitleRecord {
  uid: string;
  username: string;
  title: SpecialTitleId;
  assignedAtMs: number;
}

export interface BanRecord {
  uid: string;
  username: string;
  reason: string;
  untilMs: number | null; // null = permanent
  createdAtMs: number;
}

export interface CoGmRecord {
  uid: string;
  username: string;
  usernameLower: string;
  appointedByUid: string;
  appointedAtMs: number;
}

export interface RedeemCodeDoc {
  code: string;
  coins: number;
  crystals: number;
  snowflakes: number;
  eventTokens: number;
  souls?: number;
  skinId: string | null;
  maxUses: number;
  usedCount: number;
  expiresAtMs: number | null;
  createdAtMs: number;
}

export type QrisItemType = 'emote' | 'skin' | 'nick_style' | 'bundle' | 'wallpaper';

export interface QrisOrderDoc {
  id: string;
  uid: string;
  username: string;
  itemType: QrisItemType;
  itemId: string;
  itemName: string;
  emoteId?: EmoteId;
  emoteName?: string;
  bundleSkinId?: string;
  bundleEmoteId?: string;
  isGift?: boolean;
  recipientUid?: string;
  recipientUsername?: string;
  amountIdr: number;
  senderNote: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAtMs: number;
}

export interface GiftDoc {
  id: string;
  senderUid: string;
  senderName: string;
  recipientUid: string;
  recipientName: string;
  itemType: 'skin' | 'nick_style';
  itemId: string;
  itemName: string;
  message: string;
  claimed: boolean;
  createdAtMs: number;
}

export interface PlayerLookupResult {
  uid: string;
  username: string;
  usernameLower: string;
}

function toMillis(val: unknown): number {
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

// ============================================================
// GLOBAL EVENTS (Coin Raid, Snow, Seasonal Event, Broadcast)
// ============================================================

export function subscribeGlobalEvents(
  cb: (config: GlobalEventsConfig) => void,
  onLoaded?: (loadedFromServer: boolean) => void
): () => void {
  const ref = doc(db, 'global_config', 'events');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        cb(DEFAULT_GLOBAL_EVENTS);
        onLoaded?.(true);
        return;
      }
      const d = snap.data();
      const rawMult = Number(d.coinRaidMultiplier);
      const coinRaidMultiplier: 3 | 4 | 5 = rawMult === 5 ? 5 : rawMult === 3 ? 3 : 4;

      const rawSeasonal = d.seasonalEvent as Record<string, unknown> | null | undefined;
      let seasonalEvent: SeasonalEventConfig | null = null;
      if (rawSeasonal && typeof rawSeasonal === 'object' && typeof rawSeasonal.theme === 'string') {
        const themeId = rawSeasonal.theme as SeasonalThemeId;
        seasonalEvent = {
          active: Boolean(rawSeasonal.active),
          title: String(rawSeasonal.title || ''),
          theme: themeId,
          tokenName: String(rawSeasonal.tokenName || 'Token'),
          untilMs: typeof rawSeasonal.untilMs === 'number' ? rawSeasonal.untilMs : null,
          customTheme:
            themeId === 'ai_custom' && rawSeasonal.customTheme
              ? sanitizeCustomThemeBlueprint(rawSeasonal.customTheme)
              : null,
        };
      }

      const rawBanner = d.broadcastBanner as Record<string, unknown> | null | undefined;
      let broadcastBanner: BroadcastBannerConfig | null = null;
      if (rawBanner && typeof rawBanner === 'object' && typeof rawBanner.text === 'string') {
        broadcastBanner = {
          text: rawBanner.text,
          untilMs: typeof rawBanner.untilMs === 'number' ? rawBanner.untilMs : null,
        };
      }

      const rawMission = d.guildMission as Record<string, unknown> | null | undefined;
      let guildMission: GuildMissionConfig | null = null;
      if (rawMission && typeof rawMission === 'object' && typeof rawMission.id === 'string') {
        guildMission = {
          id: rawMission.id,
          active: Boolean(rawMission.active),
          title: String(rawMission.title || 'Misi Guild'),
          targetMeters: Math.max(100, Math.floor(Number(rawMission.targetMeters || 5000))),
          rewardCoins: Math.max(0, Math.floor(Number(rawMission.rewardCoins || 0))),
          rewardCrystals: Math.max(0, Math.floor(Number(rawMission.rewardCrystals || 0))),
          rewardGuildExp: Math.max(0, Math.floor(Number(rawMission.rewardGuildExp || 0))),
          untilMs: typeof rawMission.untilMs === 'number' ? rawMission.untilMs : null,
        };
      }

      const rawSkinPricing = d.skinPricing as Record<string, SkinPriceOverride> | null | undefined;
      const skinPricing =
        rawSkinPricing && typeof rawSkinPricing === 'object' ? rawSkinPricing : null;
      const rawShopBundles = d.shopBundles;
      const shopBundles = Array.isArray(rawShopBundles)
        ? (rawShopBundles as ShopBundleDef[])
        : null;
      const rawBotConfig = d.botConfig as Record<string, unknown> | null | undefined;
      const botConfig =
        rawBotConfig && typeof rawBotConfig === 'object'
          ? {
              enabled: Boolean(rawBotConfig.enabled),
              count: clampBotCount(rawBotConfig.count),
              maxClassicScore: clampBotMaxClassicScore(rawBotConfig.maxClassicScore),
              minRushTimeMs: clampBotMinRushTimeMs(rawBotConfig.minRushTimeMs),
              maxLevel: clampBotMaxLevel(rawBotConfig.maxLevel),
              maxTrophies: clampBotMaxTrophies(rawBotConfig.maxTrophies),
              maxGuildLevel: clampBotMaxGuildLevel(rawBotConfig.maxGuildLevel),
            }
          : null;

      cb({
        coinRainEnabled: Boolean(d.coinRainEnabled),
        coinRainUntilMs: typeof d.coinRainUntilMs === 'number' ? d.coinRainUntilMs : null,
        coinRaidMultiplier,
        snowEnabled: Boolean(d.snowEnabled),
        snowUntilMs: typeof d.snowUntilMs === 'number' ? d.snowUntilMs : null,
        soulEnabled: Boolean(d.soulEnabled),
        soulUntilMs: typeof d.soulUntilMs === 'number' ? d.soulUntilMs : null,
        seasonalEvent,
        broadcastBanner,
        activeBgmId:
          typeof d.activeBgmId === 'string' && d.activeBgmId ? d.activeBgmId : 'default',
        lastResetSeasonKey:
          typeof d.lastResetSeasonKey === 'string' ? d.lastResetSeasonKey : null,
        guildMission,
        gmHideClassic: Boolean(d.gmHideClassic),
        gmHideRush: Boolean(d.gmHideRush),
        gmHideLevel: Boolean(d.gmHideLevel),
        skinPricing,
        shopBundles,
        starsConfig: d.starsConfig ? sanitizeStarsConfig(d.starsConfig) : null,
        weeklyMission: d.weeklyMission
          ? sanitizeWeeklyMissionConfig(d.weeklyMission as Partial<WeeklyMissionConfig>)
          : null,
        botConfig,
        bioEnabled: Boolean(d.bioEnabled),
        snowResetEpoch: Number.isFinite(Number(d.snowResetEpoch))
          ? Math.max(0, Math.min(100000, Math.floor(Number(d.snowResetEpoch))))
          : 0,
      });
      onLoaded?.(true);
    },
    () => {
      cb(DEFAULT_GLOBAL_EVENTS);
      onLoaded?.(false);
    }
  );
}

export async function updateGlobalEvents(
  next: GlobalEventsConfig,
  options?: { asCoGm?: boolean }
): Promise<void> {
  const ref = doc(db, 'global_config', 'events');
  const routinePayload = {
    coinRainEnabled: Boolean(next.coinRainEnabled),
    coinRainUntilMs: next.coinRainUntilMs ?? null,
    coinRaidMultiplier: next.coinRaidMultiplier ?? 4,
    snowEnabled: Boolean(next.snowEnabled),
    snowUntilMs: next.snowUntilMs ?? null,
    soulEnabled: Boolean(next.soulEnabled),
    soulUntilMs: next.soulUntilMs ?? null,
    seasonalEvent: next.seasonalEvent ?? null,
    broadcastBanner: next.broadcastBanner ?? null,
    guildMission: next.guildMission ?? null,
    updatedAt: serverTimestamp(),
  };
  if (options?.asCoGm) {
    // Executive can only modify routine events & lobby broadcast banner (cannot touch activeBgmId, lastResetSeasonKey, GM leaderboard toggles, pricing, or bundles)
    await updateDoc(ref, routinePayload);
    return;
  }
  await setDoc(ref, {
    ...routinePayload,
    activeBgmId: next.activeBgmId ?? 'default',
    lastResetSeasonKey: next.lastResetSeasonKey ?? null,
    gmHideClassic: Boolean(next.gmHideClassic),
    gmHideRush: Boolean(next.gmHideRush),
    gmHideLevel: Boolean(next.gmHideLevel),
    skinPricing: next.skinPricing ?? null,
    shopBundles: next.shopBundles ?? null,
    starsConfig: next.starsConfig ? sanitizeStarsConfig(next.starsConfig) : null,
    weeklyMission: next.weeklyMission ? sanitizeWeeklyMissionConfig(next.weeklyMission) : null,
    botConfig: next.botConfig
      ? {
          enabled: Boolean(next.botConfig.enabled),
          count: clampBotCount(next.botConfig.count),
          maxClassicScore: clampBotMaxClassicScore(next.botConfig.maxClassicScore),
          minRushTimeMs: clampBotMinRushTimeMs(next.botConfig.minRushTimeMs),
          maxLevel: clampBotMaxLevel(next.botConfig.maxLevel),
          maxTrophies: clampBotMaxTrophies(next.botConfig.maxTrophies),
          maxGuildLevel: clampBotMaxGuildLevel(next.botConfig.maxGuildLevel),
        }
      : null,
    bioEnabled: Boolean(next.bioEnabled),
    snowResetEpoch: Math.max(0, Math.min(100000, Math.floor(Number(next.snowResetEpoch ?? 0)) || 0)),
  });
}

export async function createTelegramStarsInvoice(params: {
  itemType: QrisItemType;
  itemId: string;
  isGift?: boolean;
  recipientUid?: string;
}): Promise<{ invoiceUrl: string; orderId: string; amountStars: number; itemName: string }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Masuk akun dulu untuk membeli dengan Telegram Stars.');
  }
  const idToken = await user.getIdToken();
  const res = await fetch('/api/telegram/stars/invoice', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      itemType: params.itemType,
      itemId: params.itemId,
      ...(params.isGift && params.recipientUid
        ? { isGift: true, recipientUid: params.recipientUid }
        : {}),
    }),
  });
  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
    invoiceUrl?: string;
    orderId?: string;
    amountStars?: number;
    itemName?: string;
  } | null;
  if (!res.ok || !data?.ok || !data.invoiceUrl || !data.orderId) {
    throw new Error(data?.error || 'Gagal membuat tagihan Telegram Stars.');
  }
  return {
    invoiceUrl: data.invoiceUrl,
    orderId: data.orderId,
    amountStars: Number(data.amountStars || 1),
    itemName: String(data.itemName || 'Item'),
  };
}

// ============================================================
// CUSTOM SKINS STUDIO (No-Code GM Skins)
// ============================================================

export function subscribeCustomSkins(cb: (skins: NinjaSkinDef[]) => void): () => void {
  const q = query(collection(db, 'custom_skins'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list: NinjaSkinDef[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        const rarity = (['common', 'rare', 'epic', 'legend'].includes(String(data.rarity))
          ? String(data.rarity)
          : 'rare') as SkinRarity;
        const meta = RARITY_META[rarity];
        const parts = (data.parts || {
          headgear: 'none',
          face: 'classic',
          scarf: 'long',
          aura: 'none',
        }) as SkinParts;
        const palette = data.palette as NinjaSkinDef['palette'];
        if (!palette || typeof palette.suitMid !== 'string') continue;

        list.push({
          id: d.id,
          name: String(data.name || 'Skin Kustom'),
          rarity,
          rarityLabel: String(data.rarityLabel || meta.label),
          rarityColor: String(data.rarityColor || meta.color),
          currency: (data.currency || 'coins') as SkinCurrency,
          price: Math.max(0, Math.floor(Number(data.price || 0))),
          description: String(data.description || 'Kreasi spesial Game Master.'),
          yearBadge: typeof data.yearBadge === 'string' && data.yearBadge ? data.yearBadge : undefined,
          parts,
          palette,
          isCustom: true,
          active: data.active !== false,
        });
      }
      cb(list);
    },
    () => cb([])
  );
}

export async function saveCustomSkin(skin: NinjaSkinDef): Promise<void> {
  const safeId =
    skin.id
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .slice(0, 48) || `custom_${Date.now()}`;
  const meta = RARITY_META[skin.rarity] || RARITY_META.rare;

  await setDoc(doc(db, 'custom_skins', safeId), {
    id: safeId,
    name: skin.name.trim().slice(0, 28) || 'Skin Kustom',
    rarity: skin.rarity,
    rarityLabel: meta.label,
    rarityColor: meta.color,
    currency: skin.currency,
    price: Math.max(0, Math.floor(skin.price)),
    description: skin.description.trim().slice(0, 120),
    yearBadge: skin.yearBadge ? skin.yearBadge.trim().slice(0, 8) : '',
    parts: skin.parts || { headgear: 'none', face: 'classic', scarf: 'long', aura: 'none' },
    palette: skin.palette,
    active: skin.active !== false,
    updatedAt: serverTimestamp(),
  });
}

export async function toggleCustomSkinActive(skinId: string, active: boolean): Promise<void> {
  await updateDoc(doc(db, 'custom_skins', skinId), {
    active,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCustomSkin(skinId: string): Promise<void> {
  await deleteDoc(doc(db, 'custom_skins', skinId));
}

// ============================================================
// GM NEWS BROADCASTS (with optional gallery photo & auto expiry)
// ============================================================

export function subscribeNews(
  isGM: boolean,
  cb: (items: NewsItem[]) => void
): () => void {
  const q = query(collection(db, 'news'), orderBy('createdAt', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const active: NewsItem[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        const expiresAtMs = Number(data.expiresAtMs || 0);
        if (expiresAtMs > 0 && expiresAtMs <= now) {
          if (isGM) {
            void deleteDoc(d.ref).catch(() => undefined);
          }
          continue;
        }
        active.push({
          id: d.id,
          title: String(data.title || 'Pengumuman'),
          body: String(data.body || ''),
          imageDataUrl:
            typeof data.imageDataUrl === 'string' && data.imageDataUrl ? data.imageDataUrl : null,
          authorName: 'Game Master',
          createdAtMs: toMillis(data.createdAt),
          expiresAtMs,
        });
      }
      cb(active);
    },
    () => cb([])
  );
}

export async function publishNews(payload: {
  title: string;
  body: string;
  imageDataUrl: string | null;
  durationMs: number;
}): Promise<void> {
  const title = payload.title.trim().slice(0, 80);
  const body = payload.body.trim().slice(0, 600);
  if (!title || !body) {
    throw new Error('Judul dan isi berita wajib diisi.');
  }
  const safeDuration = Math.max(60 * 60 * 1000, Math.min(30 * 24 * 60 * 60 * 1000, payload.durationMs));
  await addDoc(collection(db, 'news'), {
    title,
    body,
    imageDataUrl: payload.imageDataUrl || null,
    authorName: 'Game Master',
    expiresAtMs: Date.now() + safeDuration,
    createdAt: serverTimestamp(),
  });
}

export async function deleteNews(newsId: string): Promise<void> {
  await deleteDoc(doc(db, 'news', newsId));
}

// ============================================================
// GM COSMETIC SPECIAL TITLES (V.I.P, Chairman, Executive)
// ============================================================

export function subscribeSpecialTitles(cb: (records: SpecialTitleRecord[]) => void): () => void {
  const q = query(collection(db, 'special_titles'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: SpecialTitleRecord[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        if (!isValidSpecialTitle(data.title)) continue;
        list.push({
          uid: d.id,
          username: String(data.username || 'Ninja'),
          title: data.title,
          assignedAtMs: toMillis(data.assignedAt),
        });
      }
      list.sort((a, b) => b.assignedAtMs - a.assignedAtMs);
      cb(list);
    },
    () => cb([])
  );
}

export async function assignSpecialTitleByNinjaId(
  rawNinjaId: string,
  title: SpecialTitleId
): Promise<SpecialTitleRecord> {
  const cleanLower = rawNinjaId.trim().replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
  if (cleanLower.length < 3) {
    throw new Error('Masukkan ID Ninja tujuan (minimal 3 karakter).');
  }
  const nameSnap = await getDoc(doc(db, 'usernames', cleanLower));
  if (!nameSnap.exists()) {
    throw new Error('ID Ninja tidak ditemukan.');
  }
  const targetUid = String(nameSnap.data().uid || '');
  const username = String(nameSnap.data().username || cleanLower).slice(0, 20);
  if (!targetUid) {
    throw new Error('Akun tujuan tidak valid.');
  }

  await setDoc(doc(db, 'special_titles', targetUid), {
    uid: targetUid,
    username,
    title,
    assignedAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'users', targetUid, 'public', 'profile'), {
    specialTitle: title,
    updatedAt: serverTimestamp(),
  });

  return { uid: targetUid, username, title, assignedAtMs: Date.now() };
}

export async function revokeSpecialTitle(targetUid: string): Promise<void> {
  await deleteDoc(doc(db, 'special_titles', targetUid));
  try {
    await updateDoc(doc(db, 'users', targetUid, 'public', 'profile'), {
      specialTitle: null,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal
  }
}

// ============================================================
// GM BAN CONTROL & SCORE MODERATION
// ============================================================

export async function checkUserBan(uid: string): Promise<BanRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'bans', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    const untilMs = typeof d.untilMs === 'number' ? d.untilMs : null;
    if (untilMs !== null && untilMs <= Date.now()) {
      return null;
    }
    return {
      uid: snap.id,
      username: String(d.username || 'Ninja'),
      reason: String(d.reason || 'Melanggar aturan permainan.'),
      untilMs,
      createdAtMs: toMillis(d.createdAt),
    };
  } catch {
    return null;
  }
}

export function subscribeBans(cb: (bans: BanRecord[]) => void): () => void {
  const q = query(collection(db, 'bans'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: BanRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          username: String(data.username || 'Ninja'),
          reason: String(data.reason || 'Pelanggaran aturan'),
          untilMs: typeof data.untilMs === 'number' ? data.untilMs : null,
          createdAtMs: toMillis(data.createdAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      cb(list);
    },
    () => cb([])
  );
}

export async function banPlayerByNinjaId(
  rawNinjaId: string,
  reason: string,
  durationMs: number | null,
  options?: { asCoGm?: boolean; actorUid?: string }
): Promise<BanRecord> {
  const cleanLower = rawNinjaId.trim().replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
  if (cleanLower.length < 3) throw new Error('ID Ninja minimal 3 karakter.');
  const nameSnap = await getDoc(doc(db, 'usernames', cleanLower));
  if (!nameSnap.exists()) throw new Error('ID Ninja tidak ditemukan.');
  const uid = String(nameSnap.data().uid || '');
  const username = String(nameSnap.data().username || cleanLower);
  if (!uid) throw new Error('UID pemain tidak valid.');

  if (options?.actorUid && uid === options.actorUid) {
    throw new Error('Tidak bisa memblokir akun sendiri.');
  }

  let effectiveDurationMs = durationMs;
  if (options?.asCoGm) {
    // Verify target is neither Game Master nor another Co-GM
    const [targetProfileSnap, targetCoGmSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid, 'public', 'profile')).catch(() => null),
      getDoc(doc(db, 'co_gms', uid)).catch(() => null),
    ]);
    if (targetProfileSnap?.exists() && targetProfileSnap.data()?.isGameMaster === true) {
      throw new Error('Executive tidak dapat memblokir Game Master.');
    }
    if (targetCoGmSnap?.exists()) {
      throw new Error('Executive tidak dapat memblokir sesama Executive.');
    }
    if (!effectiveDurationMs || effectiveDurationMs <= 0 || effectiveDurationMs > CO_GM_MAX_BAN_MS) {
      throw new Error('Executive hanya dapat memberikan ban sementara maksimal 24 jam.');
    }
  }

  const untilMs = effectiveDurationMs && effectiveDurationMs > 0 ? Date.now() + effectiveDurationMs : null;
  const safeReason = reason.trim().slice(0, 140) || 'Melanggar aturan Kage Climb.';

  await setDoc(doc(db, 'bans', uid), {
    uid,
    username,
    reason: safeReason,
    untilMs,
    createdAt: serverTimestamp(),
  });

  return { uid, username, reason: safeReason, untilMs, createdAtMs: Date.now() };
}

export async function unbanPlayer(uid: string): Promise<void> {
  await deleteDoc(doc(db, 'bans', uid));
}

// ============================================================
// CO-GM STAFF MANAGEMENT (Owner GM Utama Only)
// ============================================================

export function subscribeMyCoGmStatus(
  uid: string,
  cb: (isCoGm: boolean) => void
): () => void {
  if (!uid) {
    cb(false);
    return () => undefined;
  }
  return onSnapshot(
    doc(db, 'co_gms', uid),
    (snap) => cb(snap.exists()),
    () => cb(false)
  );
}

export function subscribeCoGms(cb: (list: CoGmRecord[]) => void): () => void {
  const q = query(collection(db, 'co_gms'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list: CoGmRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          username: String(data.username || 'Ninja'),
          usernameLower: String(data.usernameLower || ''),
          appointedByUid: String(data.appointedByUid || ''),
          appointedAtMs: toMillis(data.appointedAt),
        };
      });
      list.sort((a, b) => b.appointedAtMs - a.appointedAtMs);
      cb(list);
    },
    () => cb([])
  );
}

export async function appointCoGmByNinjaId(
  rawNinjaId: string,
  actorUid: string
): Promise<CoGmRecord> {
  const cleanLower = rawNinjaId.trim().replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
  if (cleanLower.length < 3) {
    throw new Error('Masukkan ID Ninja tujuan (minimal 3 karakter).');
  }
  const nameSnap = await getDoc(doc(db, 'usernames', cleanLower));
  if (!nameSnap.exists()) {
    throw new Error('ID Ninja tidak ditemukan.');
  }
  const targetUid = String(nameSnap.data().uid || '');
  const username = String(nameSnap.data().username || cleanLower).slice(0, 20);
  if (!targetUid) throw new Error('Akun tujuan tidak valid.');
  if (targetUid === actorUid) throw new Error('Kamu sudah menjadi Game Master Utama.');

  await setDoc(doc(db, 'co_gms', targetUid), {
    uid: targetUid,
    username,
    usernameLower: cleanLower,
    appointedByUid: actorUid,
    appointedAt: serverTimestamp(),
  });
  await Promise.all([
    setDoc(doc(db, 'special_titles', targetUid), {
      uid: targetUid,
      username,
      title: 'executive',
      assignedAt: serverTimestamp(),
    }),
    updateDoc(doc(db, 'users', targetUid, 'public', 'profile'), {
      specialTitle: 'executive',
      updatedAt: serverTimestamp(),
    }).catch(() => undefined),
  ]);

  return {
    uid: targetUid,
    username,
    usernameLower: cleanLower,
    appointedByUid: actorUid,
    appointedAtMs: Date.now(),
  };
}

export async function revokeCoGm(targetUid: string): Promise<void> {
  await deleteDoc(doc(db, 'co_gms', targetUid));
  try {
    const titleSnap = await getDoc(doc(db, 'special_titles', targetUid));
    if (titleSnap.exists() && titleSnap.data()?.title === 'executive') {
      await Promise.all([
        deleteDoc(doc(db, 'special_titles', targetUid)),
        updateDoc(doc(db, 'users', targetUid, 'public', 'profile'), {
          specialTitle: null,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined),
      ]);
    }
  } catch {
    // Non-fatal
  }
}

export async function gmResetPlayerScoresByNinjaId(rawNinjaId: string): Promise<string> {
  const cleanLower = rawNinjaId.trim().replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
  if (cleanLower.length < 3) throw new Error('ID Ninja minimal 3 karakter.');
  const nameSnap = await getDoc(doc(db, 'usernames', cleanLower));
  if (!nameSnap.exists()) throw new Error('ID Ninja tidak ditemukan.');
  const uid = String(nameSnap.data().uid || '');
  const username = String(nameSnap.data().username || cleanLower);
  await Promise.all([
    deleteDoc(doc(db, 'scores_classic', uid)).catch(() => undefined),
    deleteDoc(doc(db, 'scores_rush', uid)).catch(() => undefined),
  ]);
  return username;
}

export interface GmPlayerEditData {
  uid: string;
  username: string;
  trophies: number;
  level: number;
  accountExp: number;
  classicScore: number | null;
  rushTimeMs: number | null;
  isGameMaster: boolean;
  specialTitle: SpecialTitleId | null;
  guildId: string | null;
}

export interface GmGuildEditData {
  guildId: string;
  name: string;
  tag: string;
  level: number;
  exp: number;
  wins: number;
  losses: number;
  memberCount: number;
}

export function computeTotalExpForAccountLevel(level: number): number {
  const safeLv = Math.max(1, Math.min(1000, Math.floor(level) || 1));
  let total = 0;
  for (let lv = 1; lv < safeLv; lv++) {
    total += expRequiredForAccountLevel(lv);
  }
  return total;
}

export function computeTotalExpForGuildLevel(level: number): number {
  const safeLv = Math.max(1, Math.min(99, Math.floor(level) || 1));
  let total = 0;
  for (let lv = 1; lv < safeLv; lv++) {
    total += expRequiredForGuildLevel(lv);
  }
  return total;
}

export async function gmLoadPlayerForEdit(rawNinjaId: string): Promise<GmPlayerEditData> {
  const cleanLower = rawNinjaId.trim().replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
  if (cleanLower.length < 3) throw new Error('ID Ninja minimal 3 karakter.');
  const nameSnap = await getDoc(doc(db, 'usernames', cleanLower));
  if (!nameSnap.exists()) throw new Error('ID Ninja tidak ditemukan.');
  const uid = String(nameSnap.data().uid || '');
  if (!uid) throw new Error('Data UID pemain tidak valid.');

  const [profileSnap, classicSnap, rushSnap] = await Promise.all([
    getDoc(doc(db, 'users', uid, 'public', 'profile')),
    getDoc(doc(db, 'scores_classic', uid)).catch(() => null),
    getDoc(doc(db, 'scores_rush', uid)).catch(() => null),
  ]);
  if (!profileSnap.exists()) throw new Error('Profil pemain tidak ditemukan.');
  const p = profileSnap.data();
  const classicData = classicSnap && classicSnap.exists() ? classicSnap.data() : null;
  const rushData = rushSnap && rushSnap.exists() ? rushSnap.data() : null;
  const exp = Math.max(0, Math.floor(Number(p.accountExp || 0)));
  const lvInfo = getAccountLevelInfo(exp);

  return {
    uid,
    username: String(p.username || nameSnap.data().username || cleanLower),
    trophies: Math.max(0, Math.floor(Number(p.trophies || 0))),
    level: Math.max(1, Math.floor(Number(p.accountLevel || lvInfo.level || 1))),
    accountExp: exp,
    classicScore: classicData ? Math.max(0, Math.floor(Number(classicData.score || 0))) : null,
    rushTimeMs: rushData ? Math.max(0, Math.floor(Number(rushData.timeMs || 0))) : null,
    isGameMaster: Boolean(p.isGameMaster),
    specialTitle: isValidSpecialTitle(p.specialTitle) ? p.specialTitle : null,
    guildId: typeof p.guildId === 'string' && p.guildId ? p.guildId : null,
  };
}

export async function gmUpdatePlayerStats(payload: {
  uid: string;
  username: string;
  trophies: number;
  level: number;
  classicScore: number | null;
  rushTimeMs: number | null;
  isGameMaster: boolean;
  specialTitle: SpecialTitleId | null;
}): Promise<void> {
  const activeEmail = auth.currentUser?.email?.trim().toLowerCase() || '';
  if (!auth.currentUser || activeEmail !== GAME_MASTER_EMAIL) {
    throw new Error('Hanya akun GM Utama yang dapat menyimpan perubahan stats.');
  }

  const safeTrophies = Math.max(0, Math.min(1_000_000, Math.floor(Number(payload.trophies)) || 0));
  const safeLevel = Math.max(1, Math.min(1000, Math.floor(Number(payload.level)) || 1));
  const safeExp = Math.max(safeLevel === 1 ? 0 : 1, computeTotalExpForAccountLevel(safeLevel));
  const titleLabel = getTitleRank(safeTrophies, payload.isGameMaster, payload.specialTitle).label;
  const safeName = payload.username.trim().slice(0, 20) || 'Ninja';

  const runStep = async (label: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Gagal simpan ${label}: ${msg}`);
    }
  };

  await runStep('Profil Pemain', () =>
    updateDoc(doc(db, 'users', payload.uid, 'public', 'profile'), {
      trophies: safeTrophies,
      accountLevel: safeLevel,
      accountExp: safeExp,
      updatedAt: serverTimestamp(),
    })
  );

  await runStep('Papan Level', () =>
    setDoc(doc(db, 'scores_level', payload.uid), {
      uid: payload.uid,
      playerName: safeName,
      accountExp: safeExp,
      accountLevel: safeLevel,
      title: titleLabel,
      isGameMaster: payload.isGameMaster,
      updatedAt: serverTimestamp(),
    })
  );

  if (payload.classicScore !== null && Number.isFinite(payload.classicScore) && payload.classicScore > 0) {
    const score = Math.max(1, Math.min(500_000, Math.floor(payload.classicScore)));
    const height = Math.max(1, Math.min(50_000, estimateClassicHeightForScore(score, 0.55)));
    const bestCombo = Math.max(1, Math.min(50_000, estimateClassicBestCombo(score, height, 0.6)));
    await runStep('Papan Bayangan', () =>
      setDoc(doc(db, 'scores_classic', payload.uid), {
        uid: payload.uid,
        playerName: safeName,
        score,
        height,
        bestCombo,
        biome: getBiomeForHeight(height),
        title: titleLabel,
        isGameMaster: payload.isGameMaster,
        createdAt: serverTimestamp(),
      })
    );
  }

  if (payload.rushTimeMs !== null && Number.isFinite(payload.rushTimeMs) && payload.rushTimeMs > 0) {
    const timeMs = Math.max(1000, Math.min(600_000, Math.floor(payload.rushTimeMs)));
    const bestCombo = Math.max(5, Math.min(80, estimateRushBestCombo(timeMs, 0.55)));
    await runStep('Papan Kilat', () =>
      setDoc(doc(db, 'scores_rush', payload.uid), {
        uid: payload.uid,
        playerName: safeName,
        timeMs,
        height: 80,
        bestCombo,
        title: titleLabel,
        isGameMaster: payload.isGameMaster,
        createdAt: serverTimestamp(),
      })
    );
  }
}

export async function gmFindGuildForEdit(rawQuery: string): Promise<GmGuildEditData> {
  const clean = rawQuery.trim().replace(/^#/, '').toLowerCase();
  if (!clean) throw new Error('Masukkan nama atau tag guild.');
  const snap = await getDocs(query(collection(db, 'guilds'), limit(80)));
  const found = snap.docs.find((d) => {
    const data = d.data();
    const gName = String(data.name || '').toLowerCase();
    const gTag = String(data.tag || '').replace(/^#/, '').toLowerCase();
    return gTag === clean || gName === clean || gName.includes(clean) || d.id.toLowerCase() === clean;
  });
  if (!found) throw new Error('Guild tidak ditemukan di database.');
  const g = found.data();
  return {
    guildId: found.id,
    name: String(g.name || 'Guild'),
    tag: String(g.tag || 'GLD'),
    level: Math.max(1, Math.min(99, Math.floor(Number(g.level || 1)))),
    exp: Math.max(0, Math.floor(Number(g.exp || 0))),
    wins: Math.max(0, Math.floor(Number(g.wins || 0))),
    losses: Math.max(0, Math.floor(Number(g.losses || 0))),
    memberCount: Math.max(0, Math.floor(Number(g.memberCount || 0))),
  };
}

export async function gmUpdateGuildStats(payload: {
  guildId: string;
  level: number;
  wins: number;
  losses: number;
}): Promise<{ level: number; exp: number; wins: number; losses: number }> {
  const activeEmail = auth.currentUser?.email?.trim().toLowerCase() || '';
  if (!auth.currentUser || activeEmail !== GAME_MASTER_EMAIL) {
    throw new Error('Hanya akun GM Utama yang dapat menyimpan perubahan guild.');
  }
  const level = Math.max(1, Math.min(99, Math.floor(Number(payload.level)) || 1));
  const exp = computeTotalExpForGuildLevel(level);
  const wins = Math.max(0, Math.min(100_000, Math.floor(Number(payload.wins)) || 0));
  const losses = Math.max(0, Math.min(100_000, Math.floor(Number(payload.losses)) || 0));
  try {
    await updateDoc(doc(db, 'guilds', payload.guildId), {
      level,
      exp,
      wins,
      losses,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Gagal simpan Data Guild: ${msg}`);
  }
  return { level, exp, wins, losses };
}

// ============================================================
// REDEEM CODES (GM Generator + Player Claim)
// ============================================================

export function subscribeRedeemCodes(cb: (codes: RedeemCodeDoc[]) => void): () => void {
  const q = query(collection(db, 'redeem_codes'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list: RedeemCodeDoc[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          code: d.id,
          coins: Number(data.coins || 0),
          crystals: Number(data.crystals || 0),
          snowflakes: Number(data.snowflakes || 0),
          eventTokens: Number(data.eventTokens || 0),
          souls: Number(data.souls || 0),
          skinId: typeof data.skinId === 'string' && data.skinId ? data.skinId : null,
          maxUses: Number(data.maxUses || 100),
          usedCount: Number(data.usedCount || 0),
          expiresAtMs: typeof data.expiresAtMs === 'number' ? data.expiresAtMs : null,
          createdAtMs: toMillis(data.createdAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      cb(list);
    },
    () => cb([])
  );
}

export async function createRedeemCode(payload: {
  code: string;
  coins: number;
  crystals: number;
  snowflakes: number;
  eventTokens: number;
  souls?: number;
  skinId?: string | null;
  expiresHours?: number | null;
}): Promise<void> {
  const code = payload.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20);
  if (code.length < 4) throw new Error('Kode minimal 4 karakter (huruf/angka).');
  const expiresAtMs =
    payload.expiresHours && payload.expiresHours > 0
      ? Date.now() + payload.expiresHours * 60 * 60 * 1000
      : null;

  await setDoc(doc(db, 'redeem_codes', code), {
    code,
    coins: Math.max(0, Math.floor(payload.coins || 0)),
    crystals: Math.max(0, Math.floor(payload.crystals || 0)),
    snowflakes: Math.max(0, Math.floor(payload.snowflakes || 0)),
    eventTokens: Math.max(0, Math.floor(payload.eventTokens || 0)),
    souls: Math.max(0, Math.floor(payload.souls || 0)),
    skinId: payload.skinId && payload.skinId.trim() && payload.skinId.trim() !== 'default' ? payload.skinId.trim() : null,
    maxUses: 1000,
    usedCount: 0,
    expiresAtMs,
    createdAt: serverTimestamp(),
  });
}

export async function deleteRedeemCode(code: string): Promise<void> {
  await deleteDoc(doc(db, 'redeem_codes', code));
}

export async function redeemCodeForPlayer(
  profile: PlayerProfile,
  rawCode: string
): Promise<{ patch: Partial<PlayerProfile>; summary: string }> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (code.length < 4) throw new Error('Masukkan kode redeem yang valid.');

  const codeSnap = await getDoc(doc(db, 'redeem_codes', code));
  if (!codeSnap.exists()) throw new Error('Kode redeem tidak ditemukan.');
  const data = codeSnap.data();

  if (typeof data.expiresAtMs === 'number' && data.expiresAtMs <= Date.now()) {
    throw new Error('Kode redeem sudah kedaluwarsa.');
  }

  const claimRef = doc(db, 'redeem_claims', `${code}_${profile.uid}`);
  const existingClaim = await getDoc(claimRef);
  if (existingClaim.exists()) {
    throw new Error('Kode ini sudah pernah kamu klaim.');
  }

  const addCoins = Math.max(0, Math.floor(Number(data.coins || 0)));
  const addCrystals = Math.max(0, Math.floor(Number(data.crystals || 0)));
  const addSnow = Math.max(0, Math.floor(Number(data.snowflakes || 0)));
  const addTokens = Math.max(0, Math.floor(Number(data.eventTokens || 0)));
  const addSouls = Math.max(0, Math.floor(Number(data.souls || 0)));
  const skinId = typeof data.skinId === 'string' && data.skinId ? data.skinId : null;

  const coins = Math.min(10000000, profile.coins + addCoins);
  const crystals = Math.min(10000000, profile.crystals + addCrystals);
  const snowflakes = Math.min(10000000, profile.snowflakes + addSnow);
  const eventTokens = Math.min(10000000, (profile.eventTokens || 0) + addTokens);
  const souls = Math.min(10000000, (profile.souls || 0) + addSouls);
  const ownedSkins = skinId
    ? Array.from(new Set([...profile.ownedSkins, 'default', skinId]))
    : profile.ownedSkins;

  const batch = writeBatch(db);
  batch.set(claimRef, {
    uid: profile.uid,
    code,
    claimedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', profile.uid, 'public', 'profile'), {
    coins,
    crystals,
    snowflakes,
    eventTokens,
    souls,
    ownedSkins,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  const parts: string[] = [];
  if (addCoins > 0) parts.push(`+${addCoins} Koin`);
  if (addCrystals > 0) parts.push(`+${addCrystals} Crystal`);
  if (addSnow > 0) parts.push(`+${addSnow} Salju`);
  if (addTokens > 0) parts.push(`+${addTokens} Token`);
  if (addSouls > 0) parts.push(`+${addSouls} Soul`);
  if (skinId) parts.push(`Skin ${getNinjaSkin(skinId).name}`);

  return {
    patch: { coins, crystals, snowflakes, eventTokens, souls, ownedSkins },
    summary: parts.length > 0 ? parts.join(' · ') : 'Hadiah diterima!',
  };
}

// ============================================================
// QRIS ORDERS (Emote, Luxury Skin, Nick Style — Manual GM Approval)
// ============================================================

function mapQrisOrderDoc(id: string, data: Record<string, unknown>): QrisOrderDoc {
  const rawType = String(data.itemType || 'emote');
  const itemType: QrisItemType =
    rawType === 'skin' ||
    rawType === 'nick_style' ||
    rawType === 'bundle' ||
    rawType === 'wallpaper'
      ? rawType
      : 'emote';
  const itemId = String(data.itemId || data.emoteId || 'wave');
  const itemName = String(data.itemName || data.emoteName || 'Item QRIS');
  return {
    id,
    uid: String(data.uid || ''),
    username: String(data.username || 'Ninja'),
    itemType,
    itemId,
    itemName,
    emoteId: itemType === 'emote' ? (itemId as EmoteId) : undefined,
    emoteName: itemName,
    bundleSkinId: typeof data.bundleSkinId === 'string' ? data.bundleSkinId : undefined,
    bundleEmoteId: typeof data.bundleEmoteId === 'string' ? data.bundleEmoteId : undefined,
    isGift: Boolean(data.isGift),
    recipientUid: typeof data.recipientUid === 'string' && data.recipientUid ? data.recipientUid : undefined,
    recipientUsername:
      typeof data.recipientUsername === 'string' && data.recipientUsername
        ? data.recipientUsername
        : undefined,
    amountIdr: Number(data.amountIdr || 0),
    senderNote: String(data.senderNote || ''),
    status: (['pending', 'approved', 'rejected'].includes(String(data.status))
      ? data.status
      : 'pending') as QrisOrderDoc['status'],
    createdAtMs: toMillis(data.createdAt),
  };
}

export async function submitQrisItemOrder(
  profile: PlayerProfile,
  item: {
    itemType: QrisItemType;
    itemId: string;
    itemName: string;
    amountIdr: number;
    bundleSkinId?: string;
    bundleEmoteId?: string;
    isGift?: boolean;
    recipientUid?: string;
    recipientUsername?: string;
  },
  senderNote: string
): Promise<void> {
  if (item.amountIdr <= 0) throw new Error('Item ini gratis dan tidak perlu QRIS.');
  await addDoc(collection(db, 'qris_orders'), {
    uid: profile.uid,
    username: profile.username,
    itemType: item.itemType,
    itemId: item.itemId.slice(0, 64),
    itemName: item.itemName.slice(0, 64),
    ...(item.itemType === 'emote'
      ? { emoteId: item.itemId, emoteName: item.itemName }
      : {}),
    ...(item.itemType === 'bundle' && item.bundleSkinId && item.bundleEmoteId
      ? { bundleSkinId: item.bundleSkinId, bundleEmoteId: item.bundleEmoteId }
      : {}),
    ...(item.isGift && item.recipientUid
      ? {
          isGift: true,
          recipientUid: item.recipientUid,
          recipientUsername: (item.recipientUsername || 'Ninja').slice(0, 24),
        }
      : {}),
    amountIdr: Math.floor(item.amountIdr),
    senderNote: senderNote.trim().slice(0, 80) || 'Transfer QRIS',
    status: 'pending',
    createdAt: serverTimestamp(),
  });
}

export async function submitQrisOrder(
  profile: PlayerProfile,
  emoteId: EmoteId,
  senderNote: string
): Promise<void> {
  const def = getEmoteDef(emoteId);
  if (def.priceIdr <= 0) throw new Error('Emote ini sudah gratis!');
  await submitQrisItemOrder(
    profile,
    {
      itemType: 'emote',
      itemId: def.id,
      itemName: def.name,
      amountIdr: def.priceIdr,
    },
    senderNote
  );
}

export function subscribeMyQrisOrders(
  uid: string,
  cb: (orders: QrisOrderDoc[]) => void
): () => void {
  const q = query(collection(db, 'qris_orders'), where('uid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapQrisOrderDoc(d.id, d.data() as Record<string, unknown>)
      );
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      cb(list);
    },
    () => cb([])
  );
}

export function subscribeAllQrisOrders(cb: (orders: QrisOrderDoc[]) => void): () => void {
  const q = query(collection(db, 'qris_orders'), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapQrisOrderDoc(d.id, d.data() as Record<string, unknown>)
      );
      list.sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (b.status === 'pending' && a.status !== 'pending') return 1;
        return b.createdAtMs - a.createdAtMs;
      });
      cb(list);
    },
    () => cb([])
  );
}

export async function approveQrisOrder(order: QrisOrderDoc): Promise<void> {
  const targetUid = order.isGift && order.recipientUid ? order.recipientUid : order.uid;
  const userRef = doc(db, 'users', targetUid, 'public', 'profile');
  const snap = await getDoc(userRef);
  const data = snap.exists() ? snap.data() : {};

  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (order.itemType === 'bundle') {
    const curSkins = Array.isArray(data.ownedSkins)
      ? (data.ownedSkins as string[]).filter((e) => typeof e === 'string')
      : ['default'];
    const curEmotes = Array.isArray(data.ownedEmotes)
      ? (data.ownedEmotes as string[]).filter((e) => typeof e === 'string')
      : ['wave'];
    if (order.bundleSkinId) {
      updatePayload.ownedSkins = Array.from(new Set([...curSkins, 'default', order.bundleSkinId]));
    }
    if (order.bundleEmoteId) {
      updatePayload.ownedEmotes = Array.from(new Set([...curEmotes, 'wave', order.bundleEmoteId]));
    }
  } else if (order.itemType === 'skin') {
    const cur = Array.isArray(data.ownedSkins)
      ? (data.ownedSkins as string[]).filter((e) => typeof e === 'string')
      : ['default'];
    updatePayload.ownedSkins = Array.from(new Set([...cur, 'default', order.itemId]));
  } else if (order.itemType === 'nick_style') {
    const cur = Array.isArray(data.ownedNickStyles)
      ? (data.ownedNickStyles as string[]).filter((e) => typeof e === 'string')
      : ['default'];
    updatePayload.ownedNickStyles = Array.from(new Set([...cur, 'default', order.itemId]));
  } else if (order.itemType === 'wallpaper') {
    const cur = Array.isArray(data.ownedWallpapers)
      ? (data.ownedWallpapers as string[]).filter((e) => typeof e === 'string')
      : ['default'];
    updatePayload.ownedWallpapers = Array.from(new Set([...cur, 'default', order.itemId]));
  } else {
    const cur = Array.isArray(data.ownedEmotes)
      ? (data.ownedEmotes as string[]).filter((e) => typeof e === 'string')
      : ['wave'];
    updatePayload.ownedEmotes = Array.from(
      new Set([...cur, 'wave', order.itemId || order.emoteId || 'wave'])
    );
  }

  const batch = writeBatch(db);
  batch.update(userRef, updatePayload);
  batch.update(doc(db, 'qris_orders', order.id), {
    status: 'approved',
    reviewedAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function rejectQrisOrder(orderId: string): Promise<void> {
  await updateDoc(doc(db, 'qris_orders', orderId), {
    status: 'rejected',
    reviewedAt: serverTimestamp(),
  });
}

// ============================================================
// WEEKLY TOP 10 SEASON RESET & REWARD CLAIMS
// ============================================================

export function subscribeMySeasonClaims(
  uid: string,
  cb: (claims: SeasonClaimDoc[]) => void
): () => void {
  const q = query(collection(db, 'season_claims'), where('uid', '==', uid), limit(15));
  return onSnapshot(
    q,
    (snap) => {
      const list: SeasonClaimDoc[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        if (data.claimed === true) continue;
        list.push({
          id: d.id,
          seasonKey: String(data.seasonKey || ''),
          seasonLabel: String(data.seasonLabel || 'Musim Lalu'),
          uid: String(data.uid || uid),
          mode: data.mode === 'rush' ? 'rush' : 'classic',
          rank: Number(data.rank || 10),
          trophies: Number(data.trophies || 0),
          coins: Number(data.coins || 0),
          crystals: Number(data.crystals || 0),
          exp: Math.max(0, Math.floor(Number(data.exp || 0))),
          value: typeof data.value === 'number' && data.value > 0 ? data.value : undefined,
          claimed: false,
          createdAtMs: Number(data.createdAtMs || Date.now()),
        });
      }
      cb(list);
    },
    () => cb([])
  );
}

export async function claimSeasonReward(
  profile: PlayerProfile,
  claim: SeasonClaimDoc
): Promise<Partial<PlayerProfile>> {
  const claimExp = Math.max(0, Math.min(2000, Math.floor(claim.exp || 0)));
  const claimRef = doc(db, 'season_claims', claim.id);
  const profileRef = doc(db, 'users', profile.uid, 'public', 'profile');

  const runClaimTx = async (includeModeBreakdown: boolean) =>
    runTransaction(db, async (tx) => {
      const [claimSnap, profileSnap] = await Promise.all([
        tx.get(claimRef),
        tx.get(profileRef),
      ]);
      if (!claimSnap.exists() || claimSnap.data().claimed === true) {
        throw new Error('Hadiah musim ini sudah diklaim.');
      }
      const existing = profileSnap.exists() ? profileSnap.data() : {};
      const curTrophies = Number.isFinite(Number(existing.trophies))
        ? Math.max(0, Math.floor(Number(existing.trophies)))
        : profile.trophies;
      const curCoins = Number.isFinite(Number(existing.coins))
        ? Math.max(0, Math.floor(Number(existing.coins)))
        : profile.coins;
      const curCrystals = Number.isFinite(Number(existing.crystals))
        ? Math.max(0, Math.floor(Number(existing.crystals)))
        : profile.crystals;
      const curExp = Number.isFinite(Number(existing.accountExp))
        ? Math.max(0, Math.floor(Number(existing.accountExp)))
        : Math.max(0, Math.floor(profile.accountExp || 0));
      const prevBest =
        typeof existing.topBestRank === 'number' && existing.topBestRank >= 1
          ? Math.floor(existing.topBestRank)
          : profile.topBestRank ?? null;
      const prevTop10 = Number.isFinite(Number(existing.top10Count))
        ? Math.max(0, Math.floor(Number(existing.top10Count)))
        : profile.top10Count ?? 0;
      const prevClassicTop10 = Number.isFinite(Number(existing.top10ClassicCount))
        ? Math.max(0, Math.floor(Number(existing.top10ClassicCount)))
        : profile.top10ClassicCount ?? 0;
      const prevRushTop10 = Number.isFinite(Number(existing.top10RushCount))
        ? Math.max(0, Math.floor(Number(existing.top10RushCount)))
        : profile.top10RushCount ?? 0;

      const topBestRank = prevBest === null ? claim.rank : Math.min(prevBest, claim.rank);
      const top10Count = prevTop10 + 1;
      const top10ClassicCount = prevClassicTop10 + (claim.mode === 'classic' ? 1 : 0);
      const top10RushCount = prevRushTop10 + (claim.mode === 'rush' ? 1 : 0);
      const shortDate = formatSeasonDateShort(claim.seasonLabel).slice(0, 40);

      const modeRecordPatch: Record<string, unknown> = {};
      if (includeModeBreakdown) {
        if (
          claim.mode === 'classic' &&
          shouldReplaceSeasonalRecord({
            mode: 'classic',
            prevRank: typeof existing.topClassicBestRank === 'number' ? existing.topClassicBestRank : null,
            prevValue: typeof existing.topClassicBestScore === 'number' ? existing.topClassicBestScore : null,
            newRank: claim.rank,
            newValue: claim.value,
          })
        ) {
          modeRecordPatch.topClassicBestRank = claim.rank;
          if (typeof claim.value === 'number' && claim.value > 0) {
            modeRecordPatch.topClassicBestScore = Math.min(500_000, Math.floor(claim.value));
          }
          modeRecordPatch.topClassicBestDate = shortDate;
        }
        if (
          claim.mode === 'rush' &&
          shouldReplaceSeasonalRecord({
            mode: 'rush',
            prevRank: typeof existing.topRushBestRank === 'number' ? existing.topRushBestRank : null,
            prevValue: typeof existing.topRushBestTimeMs === 'number' ? existing.topRushBestTimeMs : null,
            newRank: claim.rank,
            newValue: claim.value,
          })
        ) {
          modeRecordPatch.topRushBestRank = claim.rank;
          if (typeof claim.value === 'number' && claim.value >= 1000) {
            modeRecordPatch.topRushBestTimeMs = Math.max(1000, Math.min(600_000, Math.floor(claim.value)));
          }
          modeRecordPatch.topRushBestDate = shortDate;
        }
      }

      const nextTrophies = Math.min(1000000, curTrophies + Math.max(0, claim.trophies));
      const nextCoins = Math.min(10000000, curCoins + Math.max(0, claim.coins));
      const nextCrystals = Math.min(10000000, curCrystals + Math.max(0, claim.crystals));
      const nextExp = Math.min(1_000_000_000, curExp + claimExp);
      const nextLevel = getAccountLevelInfo(nextExp).level;

      tx.update(claimRef, { claimed: true });
      tx.update(profileRef, {
        trophies: nextTrophies,
        coins: nextCoins,
        crystals: nextCrystals,
        ...(claimExp > 0 ? { accountExp: nextExp, accountLevel: nextLevel } : {}),
        topBestRank,
        top10Count,
        ...(includeModeBreakdown ? { top10ClassicCount, top10RushCount, ...modeRecordPatch } : {}),
        lastSeasonLabel: claim.seasonLabel.slice(0, 40),
        updatedAt: serverTimestamp(),
      });

      return {
        trophies: nextTrophies,
        coins: nextCoins,
        crystals: nextCrystals,
        accountExp: nextExp,
        accountLevel: nextLevel,
        topBestRank,
        top10Count,
        ...(includeModeBreakdown ? { top10ClassicCount, top10RushCount, ...modeRecordPatch } : {}),
        lastSeasonLabel: claim.seasonLabel,
      };
    });

  let result;
  try {
    result = await runClaimTx(true);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (/permission|insufficient/i.test(msg)) {
      result = await runClaimTx(false);
    } else {
      throw err;
    }
  }

  if (claimExp > 0) {
    const rankLabel = getTitleRank(
      result.trophies,
      profile.isGameMaster,
      profile.specialTitle
    ).label;
    void syncCloudLevelEntry({
      uid: profile.uid,
      playerName: profile.username,
      accountExp: result.accountExp,
      title: rankLabel,
      isGameMaster: profile.isGameMaster,
    });
  }

  return result;
}

export async function executeWeeklySeasonReset(
  currentEvents: GlobalEventsConfig,
  options?: { skipIfAlreadyArchived?: boolean }
): Promise<{
  seasonLabel: string;
  classicCount: number;
  rushCount: number;
  skipped?: boolean;
}> {
  const now = Date.now();
  const seasonKey = getCurrentSeasonKey(now);
  const seasonLabel = getSeasonLabel(now);

  if (options?.skipIfAlreadyArchived) {
    const existingArchive = await getDoc(doc(db, 'season_archives', seasonKey)).catch(() => null);
    if (existingArchive?.exists()) {
      if (currentEvents.lastResetSeasonKey !== seasonKey) {
        await updateGlobalEvents({
          ...currentEvents,
          lastResetSeasonKey: seasonKey,
        });
      }
      return {
        seasonLabel,
        classicCount: 0,
        rushCount: 0,
        skipped: true,
      };
    }
  }

  const wrapStepError = (stage: string, err: unknown): Error => {
    const raw = err instanceof Error ? err.message : String(err);
    return new Error(`[${stage}] ${raw}`);
  };

  // Must include where('score', '>=', 1) to satisfy Firestore rule: allow list: if resource.data.score >= 1;
  let classicSnap;
  let rushSnap;
  try {
    [classicSnap, rushSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'scores_classic'),
          where('score', '>=', 1),
          orderBy('score', 'desc'),
          limit(500)
        )
      ),
      getDocs(query(collection(db, 'scores_rush'), where('height', '==', 80), limit(500))),
    ]);
  } catch (err) {
    throw wrapStepError('baca skor', err);
  }

  const classicByUid = new Map<string, { id: string; data: Record<string, unknown> }>();
  for (const d of classicSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const uid = String(data.uid || d.id);
    const prev = classicByUid.get(uid);
    if (!prev || Number(data.score || 0) > Number(prev.data.score || 0)) {
      classicByUid.set(uid, { id: d.id, data });
    }
  }
  const classicSorted = Array.from(classicByUid.values()).sort(
    (a, b) => Number(b.data.score || 0) - Number(a.data.score || 0)
  );

  const rushByUid = new Map<string, { id: string; data: Record<string, unknown> }>();
  for (const d of rushSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const uid = String(data.uid || d.id);
    const timeMs = Number(data.timeMs || 999999);
    const prev = rushByUid.get(uid);
    if (!prev || timeMs < Number(prev.data.timeMs || 999999)) {
      rushByUid.set(uid, { id: d.id, data });
    }
  }
  const rushSorted = Array.from(rushByUid.values()).sort(
    (a, b) => Number(a.data.timeMs || 999999) - Number(b.data.timeMs || 999999)
  );

  const classicTop = classicSorted.slice(0, 10);
  const rushTop = rushSorted.slice(0, 10);

  // Check existing season_claims docs first so re-resetting in the same week
  // never resets an already-claimed reward or fails on update rules.
  const claimIds = [
    ...classicTop.map((row) => `${seasonKey}_classic_${String(row.data.uid || row.id)}`),
    ...rushTop.map((row) => `${seasonKey}_rush_${String(row.data.uid || row.id)}`),
  ];
  const existingClaimIds = new Set<string>();
  await Promise.all(
    claimIds.map(async (claimId) => {
      try {
        const snap = await getDoc(doc(db, 'season_claims', claimId));
        if (snap.exists()) existingClaimIds.add(claimId);
      } catch {
        // If read fails, let the batch commit surface the exact permission error.
      }
    })
  );

  const classicWinners: SeasonArchiveWinner[] = [];
  const rushWinners: SeasonArchiveWinner[] = [];
  const mainBatch = writeBatch(db);

  classicTop.forEach((row, idx) => {
    const rank = idx + 1;
    const reward = getSeasonRewardForRank(rank);
    const uid = String(row.data.uid || row.id);
    const name = String(row.data.playerName || 'Ninja');
    classicWinners.push({
      uid,
      name,
      rank,
      value: Number(row.data.score || 0),
      mode: 'classic',
      height: row.data.height !== undefined ? Number(row.data.height || 0) : null,
      bestCombo: row.data.bestCombo !== undefined ? Number(row.data.bestCombo || 0) : null,
      trophiesAwarded: reward.trophies,
      coinsAwarded: reward.coins,
      crystalsAwarded: reward.crystals,
      expAwarded: reward.exp,
    });
    const claimId = `${seasonKey}_classic_${uid}`;
    if (!existingClaimIds.has(claimId)) {
      mainBatch.set(doc(db, 'season_claims', claimId), {
        seasonKey,
        seasonLabel,
        uid,
        mode: 'classic',
        rank,
        value: Number(row.data.score || 0),
        trophies: reward.trophies,
        coins: reward.coins,
        crystals: reward.crystals,
        exp: reward.exp,
        claimed: false,
        createdAtMs: now,
      });
    }
  });

  rushTop.forEach((row, idx) => {
    const rank = idx + 1;
    const reward = getSeasonRewardForRank(rank);
    const uid = String(row.data.uid || row.id);
    const name = String(row.data.playerName || 'Ninja');
    rushWinners.push({
      uid,
      name,
      rank,
      value: Number(row.data.timeMs || 0),
      mode: 'rush',
      bestCombo: row.data.bestCombo !== undefined ? Number(row.data.bestCombo || 0) : null,
      trophiesAwarded: reward.trophies,
      coinsAwarded: reward.coins,
      crystalsAwarded: reward.crystals,
      expAwarded: reward.exp,
    });
    const claimId = `${seasonKey}_rush_${uid}`;
    if (!existingClaimIds.has(claimId)) {
      mainBatch.set(doc(db, 'season_claims', claimId), {
        seasonKey,
        seasonLabel,
        uid,
        mode: 'rush',
        rank,
        value: Number(row.data.timeMs || 0),
        trophies: reward.trophies,
        coins: reward.coins,
        crystals: reward.crystals,
        exp: reward.exp,
        claimed: false,
        createdAtMs: now,
      });
    }
  });

  const archive: SeasonArchiveDoc = {
    seasonKey,
    label: seasonLabel,
    resetAtMs: now,
    classicWinners,
    rushWinners,
  };
  mainBatch.set(doc(db, 'season_archives', seasonKey), archive);
  try {
    await mainBatch.commit();
  } catch (err) {
    throw wrapStepError('arsip & klaim', err);
  }
  invalidateSeasonArchivesCache();

  // Clear scores in chunks of <= 400 writes (safe under Firestore's 500-op batch cap)
  const deleteRefs = [...classicSnap.docs.map((d) => d.ref), ...rushSnap.docs.map((d) => d.ref)];
  try {
    for (let i = 0; i < deleteRefs.length; i += 400) {
      const delBatch = writeBatch(db);
      for (const ref of deleteRefs.slice(i, i + 400)) {
        delBatch.delete(ref);
      }
      await delBatch.commit();
    }
  } catch (err) {
    throw wrapStepError('hapus skor', err);
  }

  // Save lastResetSeasonKey so weekly auto-reset & GM reminder stay synced
  try {
    await updateGlobalEvents({
      ...currentEvents,
      lastResetSeasonKey: seasonKey,
    });
  } catch (err) {
    throw wrapStepError('simpan musim', err);
  }

  // Automatically post winner summary news when at least one winner exists (non-fatal)
  if (classicWinners.length > 0 || rushWinners.length > 0) {
    const topClassic = classicWinners.slice(0, 3).map((w) => `#${w.rank} ${w.name}`).join(', ') || '-';
    const topRush = rushWinners.slice(0, 3).map((w) => `#${w.rank} ${w.name}`).join(', ') || '-';
    try {
      await publishNews({
        title: `Juara ${seasonLabel}!`,
        body: `Papan skor mingguan telah direset!\n\nKlasik Top 3: ${topClassic}\nKilat Puncak Top 3: ${topRush}\n\nHadiah Trofi, Koin, Crystal & EXP otomatis masuk ke akun para Top 10 saat membuka game!`,
        imageDataUrl: null,
        durationMs: 3 * 24 * 60 * 60 * 1000,
      });
    } catch {
      // Non-fatal: scores and claims already committed
    }
  }

  return {
    seasonLabel,
    classicCount: classicWinners.length,
    rushCount: rushWinners.length,
  };
}

// ============================================================
// WALLET CURRENCIES & SKIN SHOP
// ============================================================

export async function addWalletCurrency(
  profile: PlayerProfile,
  delta: {
    coins?: number;
    crystals?: number;
    snowflakes?: number;
    eventTokens?: number;
    souls?: number;
  }
): Promise<{
  coins: number;
  crystals: number;
  snowflakes: number;
  eventTokens: number;
  souls: number;
}> {
  const addC = Math.max(0, Math.floor(delta.coins || 0));
  const addCr = Math.max(0, Math.floor(delta.crystals || 0));
  const addSn = Math.max(0, Math.floor(delta.snowflakes || 0));
  const addEt = Math.max(0, Math.floor(delta.eventTokens || 0));
  const addSo = Math.max(0, Math.floor(delta.souls || 0));
  if (addC === 0 && addCr === 0 && addSn === 0 && addEt === 0 && addSo === 0) {
    return {
      coins: profile.coins,
      crystals: profile.crystals,
      snowflakes: profile.snowflakes,
      eventTokens: profile.eventTokens || 0,
      souls: profile.souls || 0,
    };
  }

  const ref = doc(db, 'users', profile.uid, 'public', 'profile');
  let curC = profile.coins;
  let curCr = profile.crystals;
  let curSn = profile.snowflakes;
  let curEt = profile.eventTokens || 0;
  let curSo = profile.souls || 0;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      curC = Math.max(0, Math.floor(Number(d.coins || 0)));
      curCr = Math.max(0, Math.floor(Number(d.crystals || 0)));
      curSn = Math.max(0, Math.floor(Number(d.snowflakes || 0)));
      curEt = Math.max(0, Math.floor(Number(d.eventTokens || 0)));
      curSo = Math.max(0, Math.floor(Number(d.souls || 0)));
    }
  } catch {
    // fallback
  }

  const next = {
    coins: Math.min(10000000, curC + addC),
    crystals: Math.min(10000000, curCr + addCr),
    snowflakes: Math.min(10000000, curSn + addSn),
    eventTokens: Math.min(10000000, curEt + addEt),
    souls: Math.min(10000000, curSo + addSo),
  };

  try {
    await updateDoc(ref, {
      ...next,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // offline tolerance
  }
  return next;
}

export async function buyNinjaSkin(
  profile: PlayerProfile,
  skin: NinjaSkinDef,
  pricingOverrides?: Record<string, SkinPriceOverride> | null,
  isExecutive = false
): Promise<Partial<PlayerProfile>> {
  const accountLevel = profile.accountLevel ?? getAccountLevelInfo(profile.accountExp || 0).level;
  if (skin.gmOnly && !profile.isGameMaster) {
    throw new Error('Skin ini eksklusif hanya untuk Game Master.');
  }
  if (isSkinUnlocked(skin.id, profile.ownedSkins, profile.isGameMaster, accountLevel, isExecutive)) {
    return equipNinjaSkin(profile, skin.id, isExecutive);
  }
  if (skin.unlockLevel && skin.unlockLevel > 0) {
    throw new Error(`Skin ini terbuka otomatis saat mencapai Level ${skin.unlockLevel}.`);
  }

  const resolved = resolveSkinPricing(skin, pricingOverrides);
  if (resolved.currency === 'idr') {
    throw new Error('Skin eksklusif ini dibeli melalui QRIS.');
  }

  let coins = profile.coins;
  let crystals = profile.crystals;
  let snowflakes = profile.snowflakes;
  let eventTokens = profile.eventTokens || 0;
  let souls = profile.souls || 0;

  if (resolved.currency === 'coins') {
    if (coins < resolved.finalPrice) throw new Error(`Koin kurang! Butuh ${resolved.finalPrice} Koin.`);
    coins -= resolved.finalPrice;
  } else if (resolved.currency === 'crystals') {
    if (crystals < resolved.finalPrice) throw new Error(`Crystal kurang! Butuh ${resolved.finalPrice} Crystal.`);
    crystals -= resolved.finalPrice;
  } else if (resolved.currency === 'snowflakes') {
    if (snowflakes < resolved.finalPrice) throw new Error(`Keping Salju kurang! Butuh ${resolved.finalPrice} ❄.`);
    snowflakes -= resolved.finalPrice;
  } else if (resolved.currency === 'event_tokens') {
    if (eventTokens < resolved.finalPrice) throw new Error(`Token Event kurang! Butuh ${resolved.finalPrice} Token.`);
    eventTokens -= resolved.finalPrice;
  } else if (resolved.currency === 'souls') {
    if (souls < resolved.finalPrice) throw new Error(`Soul kurang! Butuh ${resolved.finalPrice} Soul.`);
    souls -= resolved.finalPrice;
  }

  const ownedSkins = Array.from(new Set([...profile.ownedSkins, 'default', skin.id]));
  await updateDoc(doc(db, 'users', profile.uid, 'public', 'profile'), {
    coins,
    crystals,
    snowflakes,
    eventTokens,
    souls,
    ownedSkins,
    equippedSkin: skin.id,
    updatedAt: serverTimestamp(),
  });

  return {
    coins,
    crystals,
    snowflakes,
    eventTokens,
    souls,
    ownedSkins,
    equippedSkin: skin.id,
  };
}

export async function equipNinjaSkin(
  profile: PlayerProfile,
  skinId: NinjaSkinId,
  isExecutive = false
): Promise<Partial<PlayerProfile>> {
  const skin = getNinjaSkin(skinId);
  const accountLevel = profile.accountLevel ?? getAccountLevelInfo(profile.accountExp || 0).level;
  if (!isSkinUnlocked(skin.id, profile.ownedSkins, profile.isGameMaster, accountLevel, isExecutive)) {
    throw new Error('Skin belum dimiliki.');
  }
  await updateDoc(doc(db, 'users', profile.uid, 'public', 'profile'), {
    equippedSkin: skin.id,
    updatedAt: serverTimestamp(),
  });
  return { equippedSkin: skin.id };
}

// ============================================================
// GIFTING SYSTEM (Lookup, Currency Gift Claim Flow, GM Free Gift)
// ============================================================

export async function lookupPlayerByNinjaId(rawNinjaId: string): Promise<PlayerLookupResult> {
  const cleanLower = rawNinjaId.trim().replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
  if (cleanLower.length < 3) {
    throw new Error('Masukkan ID Ninja tujuan minimal 3 karakter.');
  }
  const snap = await getDoc(doc(db, 'usernames', cleanLower));
  if (!snap.exists()) {
    throw new Error(`ID Ninja "${rawNinjaId.trim()}" tidak ditemukan.`);
  }
  const data = snap.data();
  const uid = String(data.uid || '');
  const username = String(data.username || cleanLower).slice(0, 20);
  if (!uid) {
    throw new Error('Data akun tujuan tidak valid.');
  }
  return { uid, username, usernameLower: cleanLower };
}

export async function sendCurrencySkinGift(
  profile: PlayerProfile,
  skin: NinjaSkinDef,
  recipient: PlayerLookupResult,
  message: string,
  pricingOverrides?: Record<string, SkinPriceOverride> | null
): Promise<Partial<PlayerProfile>> {
  if (recipient.uid === profile.uid) {
    throw new Error('Tidak bisa mengirim gift ke akun sendiri.');
  }
  if (skin.gmOnly || (skin.unlockLevel && skin.unlockLevel > 0)) {
    throw new Error('Skin eksklusif ini tidak dapat di-gift.');
  }
  const resolved = resolveSkinPricing(skin, pricingOverrides);
  if (resolved.currency === 'idr' || resolved.currency === 'free') {
    throw new Error('Skin ini menggunakan jalur gift QRIS.');
  }

  const profileRef = doc(db, 'users', profile.uid, 'public', 'profile');
  const giftRef = doc(collection(db, 'gifts'));
  const cleanMsg = message.trim().slice(0, 120);

  const nextWallet = await runTransaction(db, async (tx) => {
    const snap = await tx.get(profileRef);
    const data = snap.exists() ? snap.data() : {};
    let coins = Math.max(0, Math.floor(Number(data.coins ?? profile.coins)));
    let crystals = Math.max(0, Math.floor(Number(data.crystals ?? profile.crystals)));
    let snowflakes = Math.max(0, Math.floor(Number(data.snowflakes ?? profile.snowflakes)));
    let eventTokens = Math.max(0, Math.floor(Number(data.eventTokens ?? profile.eventTokens ?? 0)));
    let souls = Math.max(0, Math.floor(Number(data.souls ?? profile.souls ?? 0)));

    if (resolved.currency === 'coins') {
      if (coins < resolved.finalPrice) throw new Error(`Koin kurang! Butuh ${resolved.finalPrice} Koin.`);
      coins -= resolved.finalPrice;
    } else if (resolved.currency === 'crystals') {
      if (crystals < resolved.finalPrice) throw new Error(`Crystal kurang! Butuh ${resolved.finalPrice} Crystal.`);
      crystals -= resolved.finalPrice;
    } else if (resolved.currency === 'snowflakes') {
      if (snowflakes < resolved.finalPrice) throw new Error(`Keping Salju kurang! Butuh ${resolved.finalPrice} ❄.`);
      snowflakes -= resolved.finalPrice;
    } else if (resolved.currency === 'event_tokens') {
      if (eventTokens < resolved.finalPrice) throw new Error(`Token Event kurang! Butuh ${resolved.finalPrice} Token.`);
      eventTokens -= resolved.finalPrice;
    } else if (resolved.currency === 'souls') {
      if (souls < resolved.finalPrice) throw new Error(`Soul kurang! Butuh ${resolved.finalPrice} Soul.`);
      souls -= resolved.finalPrice;
    }

    tx.update(profileRef, {
      coins,
      crystals,
      snowflakes,
      eventTokens,
      souls,
      updatedAt: serverTimestamp(),
    });
    tx.set(giftRef, {
      senderUid: profile.uid,
      senderName: profile.username.slice(0, 20),
      recipientUid: recipient.uid,
      recipientName: recipient.username.slice(0, 20),
      itemType: 'skin',
      itemId: skin.id.slice(0, 64),
      itemName: skin.name.slice(0, 64),
      message: cleanMsg,
      claimed: false,
      createdAt: serverTimestamp(),
    });

    return { coins, crystals, snowflakes, eventTokens, souls };
  });

  return nextWallet;
}

export async function sendCurrencyNickStyleGift(
  profile: PlayerProfile,
  style: NickStyleDef,
  recipient: PlayerLookupResult,
  message: string
): Promise<Partial<PlayerProfile>> {
  if (recipient.uid === profile.uid) {
    throw new Error('Tidak bisa mengirim gift ke akun sendiri.');
  }
  if (style.currency !== 'coins' || style.price <= 0) {
    throw new Error('Gaya nama ini tidak dapat di-gift dengan Koin.');
  }
  const profileRef = doc(db, 'users', profile.uid, 'public', 'profile');
  const giftRef = doc(collection(db, 'gifts'));
  const cleanMsg = message.trim().slice(0, 120);

  const coins = await runTransaction(db, async (tx) => {
    const snap = await tx.get(profileRef);
    const data = snap.exists() ? snap.data() : {};
    let curCoins = Math.max(0, Math.floor(Number(data.coins ?? profile.coins)));
    if (curCoins < style.price) {
      throw new Error(`Koin kurang! Butuh ${style.price} Koin.`);
    }
    curCoins -= style.price;
    tx.update(profileRef, {
      coins: curCoins,
      updatedAt: serverTimestamp(),
    });
    tx.set(giftRef, {
      senderUid: profile.uid,
      senderName: profile.username.slice(0, 20),
      recipientUid: recipient.uid,
      recipientName: recipient.username.slice(0, 20),
      itemType: 'nick_style',
      itemId: style.id.slice(0, 64),
      itemName: style.name.slice(0, 64),
      message: cleanMsg,
      claimed: false,
      createdAt: serverTimestamp(),
    });
    return curCoins;
  });

  return { coins };
}

export async function gmDirectGiftItem(
  recipient: PlayerLookupResult,
  item: {
    itemType: QrisItemType;
    itemId: string;
    bundleSkinId?: string;
    bundleEmoteId?: string;
  }
): Promise<void> {
  const userRef = doc(db, 'users', recipient.uid, 'public', 'profile');
  const snap = await getDoc(userRef);
  if (!snap.exists()) {
    throw new Error('Profil pemain tujuan belum dibuat.');
  }
  const data = snap.data();
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (item.itemType === 'bundle') {
    const curSkins = Array.isArray(data.ownedSkins)
      ? (data.ownedSkins as string[]).filter((e) => typeof e === 'string')
      : ['default'];
    const curEmotes = Array.isArray(data.ownedEmotes)
      ? (data.ownedEmotes as string[]).filter((e) => typeof e === 'string')
      : ['wave'];
    if (item.bundleSkinId) {
      payload.ownedSkins = Array.from(new Set([...curSkins, 'default', item.bundleSkinId]));
    }
    if (item.bundleEmoteId) {
      payload.ownedEmotes = Array.from(new Set([...curEmotes, 'wave', item.bundleEmoteId]));
    }
  } else if (item.itemType === 'skin') {
    const cur = Array.isArray(data.ownedSkins)
      ? (data.ownedSkins as string[]).filter((e) => typeof e === 'string')
      : ['default'];
    payload.ownedSkins = Array.from(new Set([...cur, 'default', item.itemId]));
  } else if (item.itemType === 'wallpaper') {
    const cur = Array.isArray(data.ownedWallpapers)
      ? (data.ownedWallpapers as string[]).filter((e) => typeof e === 'string')
      : ['default'];
    payload.ownedWallpapers = Array.from(new Set([...cur, 'default', item.itemId]));
  } else if (item.itemType === 'nick_style') {
    const cur = Array.isArray(data.ownedNickStyles)
      ? (data.ownedNickStyles as string[]).filter((e) => typeof e === 'string')
      : ['default'];
    payload.ownedNickStyles = Array.from(new Set([...cur, 'default', item.itemId]));
  } else {
    const cur = Array.isArray(data.ownedEmotes)
      ? (data.ownedEmotes as string[]).filter((e) => typeof e === 'string')
      : ['wave'];
    payload.ownedEmotes = Array.from(new Set([...cur, 'wave', item.itemId]));
  }

  await updateDoc(userRef, payload);
}

export function subscribeMyIncomingGifts(
  uid: string,
  cb: (gifts: GiftDoc[]) => void
): () => void {
  const q = query(collection(db, 'gifts'), where('recipientUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list: GiftDoc[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        if (data.claimed === true) continue;
        list.push({
          id: d.id,
          senderUid: String(data.senderUid || ''),
          senderName: String(data.senderName || 'Ninja'),
          recipientUid: String(data.recipientUid || uid),
          recipientName: String(data.recipientName || 'Ninja'),
          itemType: data.itemType === 'nick_style' ? 'nick_style' : 'skin',
          itemId: String(data.itemId || ''),
          itemName: String(data.itemName || 'Hadiah'),
          message: String(data.message || ''),
          claimed: false,
          createdAtMs: toMillis(data.createdAt),
        });
      }
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      cb(list);
    },
    () => cb([])
  );
}

export async function claimIncomingGift(
  profile: PlayerProfile,
  gift: GiftDoc
): Promise<Partial<PlayerProfile>> {
  const giftRef = doc(db, 'gifts', gift.id);
  const profileRef = doc(db, 'users', profile.uid, 'public', 'profile');

  return runTransaction(db, async (tx) => {
    const [gSnap, pSnap] = await Promise.all([tx.get(giftRef), tx.get(profileRef)]);
    if (!gSnap.exists() || gSnap.data().claimed === true) {
      throw new Error('Hadiah ini sudah pernah diklaim.');
    }
    const existing = pSnap.exists() ? pSnap.data() : {};
    const patch: Partial<PlayerProfile> = {};
    const updateData: Record<string, unknown> = { updatedAt: serverTimestamp() };

    if (gift.itemType === 'nick_style') {
      const cur = Array.isArray(existing.ownedNickStyles)
        ? (existing.ownedNickStyles as string[]).filter((s) => typeof s === 'string')
        : profile.ownedNickStyles ?? ['default'];
      const next = Array.from(new Set([...cur, 'default', gift.itemId]));
      updateData.ownedNickStyles = next;
      patch.ownedNickStyles = next;
    } else {
      const cur = Array.isArray(existing.ownedSkins)
        ? (existing.ownedSkins as string[]).filter((s) => typeof s === 'string')
        : profile.ownedSkins;
      const next = Array.from(new Set([...cur, 'default', gift.itemId]));
      updateData.ownedSkins = next;
      patch.ownedSkins = next;
    }

    tx.update(giftRef, { claimed: true, claimedAt: serverTimestamp() });
    tx.update(profileRef, updateData);
    return patch;
  });
}

// ============================================================
// NICKNAME STYLES SHOP (Solid Coins & 3-Color Gradients)
// ============================================================

export async function buyNickStyle(
  profile: PlayerProfile,
  style: NickStyleDef,
  isExecutive = false
): Promise<Partial<PlayerProfile>> {
  const owned = profile.ownedNickStyles ?? ['default'];
  if (isNickStyleUnlocked(style.id, owned, profile.isGameMaster, isExecutive)) {
    return equipNickStyle(profile, style.id, isExecutive);
  }
  if (style.currency === 'idr') {
    throw new Error('Gaya nama ini dibeli melalui QRIS.');
  }
  let coins = profile.coins;
  if (style.currency === 'coins') {
    if (coins < style.price) throw new Error(`Koin kurang! Butuh ${style.price} Koin.`);
    coins -= style.price;
  }
  const ownedNickStyles = Array.from(new Set([...owned, 'default', style.id]));
  await updateDoc(doc(db, 'users', profile.uid, 'public', 'profile'), {
    coins,
    ownedNickStyles,
    equippedNickStyle: style.id,
    updatedAt: serverTimestamp(),
  });
  return { coins, ownedNickStyles, equippedNickStyle: style.id };
}

export async function equipNickStyle(
  profile: PlayerProfile,
  styleId: string,
  isExecutive = false
): Promise<Partial<PlayerProfile>> {
  const def = getNickStyleDef(styleId);
  const owned = profile.ownedNickStyles ?? ['default'];
  if (!isNickStyleUnlocked(def.id, owned, profile.isGameMaster, isExecutive)) {
    throw new Error('Gaya nama belum dimiliki.');
  }
  await updateDoc(doc(db, 'users', profile.uid, 'public', 'profile'), {
    equippedNickStyle: def.id,
    updatedAt: serverTimestamp(),
  });
  return { equippedNickStyle: def.id };
}

// ============================================================
// PROFILE CARD WALLPAPERS (Custom AI Studio + Soul/QRIS/Stars Shop)
// ============================================================

export function subscribeCustomWallpapers(
  cb: (items: ProfileWallpaperDef[]) => void
): () => void {
  const q = query(collection(db, 'custom_wallpapers'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list: ProfileWallpaperDef[] = [];
      for (const d of snap.docs) {
        const sanitized = sanitizeWallpaperBlueprint({ ...d.data(), id: d.id });
        list.push(sanitized);
      }
      cb(list);
    },
    () => cb([])
  );
}

export async function saveCustomWallpaper(wp: ProfileWallpaperDef): Promise<ProfileWallpaperDef> {
  const sanitized = sanitizeWallpaperBlueprint(wp);
  await setDoc(doc(db, 'custom_wallpapers', sanitized.id), {
    id: sanitized.id,
    name: sanitized.name,
    description: sanitized.description,
    rarity: sanitized.rarity,
    rarityLabel: sanitized.rarityLabel,
    rarityColor: sanitized.rarityColor,
    currency: sanitized.currency,
    price: sanitized.price,
    priceStars: sanitized.priceStars ?? null,
    skyTop: sanitized.skyTop,
    skyMid: sanitized.skyMid,
    skyBottom: sanitized.skyBottom,
    accent: sanitized.accent,
    borderColor: sanitized.borderColor,
    scrimOpacity: sanitized.scrimOpacity,
    motif: sanitized.motif,
    particle: sanitized.particle,
    active: sanitized.active !== false,
    sourceThemeTitle: sanitized.sourceThemeTitle ?? null,
    updatedAt: serverTimestamp(),
  });
  return sanitized;
}

export async function toggleCustomWallpaperActive(
  wallpaperId: string,
  active: boolean
): Promise<void> {
  await updateDoc(doc(db, 'custom_wallpapers', wallpaperId), {
    active,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCustomWallpaper(wallpaperId: string): Promise<void> {
  await deleteDoc(doc(db, 'custom_wallpapers', wallpaperId));
}

export async function buyProfileWallpaper(
  profile: PlayerProfile,
  wp: ProfileWallpaperDef,
  isExecutive = false
): Promise<Partial<PlayerProfile>> {
  const owned = profile.ownedWallpapers ?? ['default'];
  if (isWallpaperUnlocked(wp.id, owned, profile.isGameMaster, isExecutive)) {
    return equipProfileWallpaper(profile, wp.id, isExecutive);
  }
  if (wp.currency === 'idr') {
    throw new Error('Wallpaper ini dibeli melalui QRIS atau Telegram Stars.');
  }
  let souls = profile.souls ?? 0;
  if (wp.currency === 'souls') {
    if (souls < wp.price) throw new Error(`Soul kurang! Butuh ${wp.price} Soul.`);
    souls -= wp.price;
  }
  const ownedWallpapers = Array.from(new Set([...owned, 'default', wp.id]));
  try {
    await updateDoc(doc(db, 'users', profile.uid, 'public', 'profile'), {
      souls,
      ownedWallpapers,
      equippedWallpaper: wp.id,
      updatedAt: serverTimestamp(),
    });
  } catch (e) {
    const raw = e instanceof Error ? e.message : '';
    if (/permission|insufficient/i.test(raw)) {
      throw new Error(
        'Izin Firestore ditolak (missing permission). Pastikan isi firestore.rules terbaru (yang sudah menambahkan ownedWallpapers & equippedWallpaper di isValidUserPublic) sudah disalin & di-Publish di Firebase Console.'
      );
    }
    throw e;
  }
  return { souls, ownedWallpapers, equippedWallpaper: wp.id };
}

export async function equipProfileWallpaper(
  profile: PlayerProfile,
  wallpaperId: string,
  isExecutive = false
): Promise<Partial<PlayerProfile>> {
  const def = getProfileWallpaper(wallpaperId);
  const owned = profile.ownedWallpapers ?? ['default'];
  if (!isWallpaperUnlocked(def.id, owned, profile.isGameMaster, isExecutive)) {
    throw new Error('Wallpaper belum dimiliki.');
  }
  try {
    await updateDoc(doc(db, 'users', profile.uid, 'public', 'profile'), {
      equippedWallpaper: def.id,
      updatedAt: serverTimestamp(),
    });
  } catch (e) {
    const raw = e instanceof Error ? e.message : '';
    if (/permission|insufficient/i.test(raw)) {
      throw new Error(
        'Izin Firestore ditolak (missing permission). Pastikan isi firestore.rules terbaru (yang sudah menambahkan ownedWallpapers & equippedWallpaper di isValidUserPublic) sudah disalin & di-Publish di Firebase Console.'
      );
    }
    throw e;
  }
  return { equippedWallpaper: def.id };
}

export async function claimWeeklyMissionReward(
  profile: PlayerProfile,
  rawConfig: WeeklyMissionConfig,
  progress: WeeklyMissionProgress
): Promise<{ patch: Partial<PlayerProfile>; progress: WeeklyMissionProgress; summary: string }> {
  const cfg = sanitizeWeeklyMissionConfig(rawConfig);
  if (!cfg.enabled) throw new Error('Misi mingguan sedang dinonaktifkan.');
  if (progress.claimed) throw new Error('Hadiah misi minggu ini sudah diklaim.');
  const evalRes = evaluateWeeklyMission(progress, cfg);
  if (!evalRes.completed) {
    throw new Error('Target misi mingguan belum tercapai.');
  }

  const nextExp = Math.max(0, Math.floor((profile.accountExp || 0) + cfg.rewardExp));
  const nextLevel = getAccountLevelInfo(nextExp).level;
  const nextSouls = Math.max(0, Math.floor((profile.souls || 0) + cfg.rewardSouls));

  const patch: Partial<PlayerProfile> = {
    accountExp: nextExp,
    accountLevel: nextLevel,
    souls: nextSouls,
  };
  const updatePayload: Record<string, unknown> = {
    accountExp: nextExp,
    accountLevel: nextLevel,
    souls: nextSouls,
    updatedAt: serverTimestamp(),
  };

  const parts: string[] = [];
  if (cfg.rewardExp > 0) parts.push(`+${cfg.rewardExp.toLocaleString('id-ID')} EXP`);
  if (cfg.rewardSouls > 0) parts.push(`+${cfg.rewardSouls.toLocaleString('id-ID')} Soul`);

  if (cfg.rewardItemType !== 'none' && cfg.rewardItemId) {
    const id = cfg.rewardItemId;
    if (cfg.rewardItemType === 'skin') {
      const owned = Array.from(new Set([...(profile.ownedSkins ?? ['default']), 'default', id]));
      patch.ownedSkins = owned;
      updatePayload.ownedSkins = owned;
      parts.push(`Skin (${id})`);
    } else if (cfg.rewardItemType === 'wallpaper') {
      const owned = Array.from(
        new Set([...(profile.ownedWallpapers ?? ['default']), 'default', id])
      );
      patch.ownedWallpapers = owned;
      updatePayload.ownedWallpapers = owned;
      parts.push(`Wallpaper (${getProfileWallpaper(id).name})`);
    } else if (cfg.rewardItemType === 'nick_style') {
      const owned = Array.from(
        new Set([...(profile.ownedNickStyles ?? ['default']), 'default', id])
      );
      patch.ownedNickStyles = owned;
      updatePayload.ownedNickStyles = owned;
      parts.push(`Gaya Nick (${getNickStyleDef(id).name})`);
    } else if (cfg.rewardItemType === 'emote') {
      const emId = id as EmoteId;
      const owned = Array.from(new Set([...(profile.ownedEmotes ?? ['wave']), 'wave', emId]));
      patch.ownedEmotes = owned;
      updatePayload.ownedEmotes = owned;
      const def = getEmoteDef(emId);
      parts.push(`Emote (${def?.shortLabel || id})`);
    }
  }

  try {
    await updateDoc(doc(db, 'users', profile.uid, 'public', 'profile'), updatePayload);
  } catch (e) {
    const raw = e instanceof Error ? e.message : '';
    if (/permission|insufficient/i.test(raw)) {
      throw new Error(
        'Izin Firestore ditolak (missing permission). Pastikan isi firestore.rules terbaru (yang sudah berisi weeklyMission & ownedEmotes) sudah di-Publish di Firebase Console.'
      );
    }
    throw e;
  }

  const nextProgress: WeeklyMissionProgress = {
    ...progress,
    claimed: true,
    updatedAtMs: Date.now(),
  };
  saveWeeklyProgressLocal(profile.uid, nextProgress);

  return {
    patch,
    progress: nextProgress,
    summary: parts.join(' · ') || 'Hadiah berhasil diklaim!',
  };
}

export interface GmCleanupSummary {
  expiredNews: number;
  oldQrisOrders: number;
  claimedGifts: number;
  claimedSeasonClaims: number;
  totalDeleted: number;
  skipped: string[];
}

/**
 * Deletes old/expired Firestore records strictly within existing isGM() list+delete rules
 * (no Firebase Console needed and no firestore.rules changes needed).
 * Note: redeem_claims is intentionally kept untouched so players cannot re-claim old codes.
 * Bounded to limit(100) per collection per click for quota safety.
 */
export async function gmCleanupOldRecords(): Promise<GmCleanupSummary> {
  const now = Date.now();
  const qrisCutoffMs = now - 30 * 24 * 60 * 60 * 1000;
  const giftCutoffMs = now - 14 * 24 * 60 * 60 * 1000;
  const claimCutoffMs = now - 60 * 24 * 60 * 60 * 1000;

  const summary: GmCleanupSummary = {
    expiredNews: 0,
    oldQrisOrders: 0,
    claimedGifts: 0,
    claimedSeasonClaims: 0,
    totalDeleted: 0,
    skipped: [],
  };

  type Bucket = 'expiredNews' | 'oldQrisOrders' | 'claimedGifts' | 'claimedSeasonClaims';
  const deleteTargets: Array<{ ref: ReturnType<typeof doc>; bucket: Bucket }> = [];

  const scan = async (
    label: string,
    fn: () => Promise<void>
  ) => {
    try {
      await fn();
    } catch {
      summary.skipped.push(label);
    }
  };

  // 1) Expired news (allow list: true, allow delete: isStaff)
  await scan('Berita', async () => {
    const newsSnap = await getDocs(query(collection(db, 'news'), limit(100)));
    for (const d of newsSnap.docs) {
      const exp = Number(d.data().expiresAtMs || 0);
      if (exp > 0 && exp < now) {
        deleteTargets.push({ ref: d.ref, bucket: 'expiredNews' });
      }
    }
  });

  // 2) Processed QRIS orders older than 30 days (allow list: isStaff, allow delete: isGM)
  await scan('Order QRIS', async () => {
    const qrisSnap = await getDocs(query(collection(db, 'qris_orders'), limit(100)));
    for (const d of qrisSnap.docs) {
      const data = d.data();
      const status = String(data.status || '');
      const createdMs = toMillis(data.createdAt);
      if ((status === 'approved' || status === 'rejected') && createdMs > 0 && createdMs < qrisCutoffMs) {
        deleteTargets.push({ ref: d.ref, bucket: 'oldQrisOrders' });
      }
    }
  });

  // 3) Claimed gifts older than 14 days (allow list: isGM, allow delete: isGM)
  await scan('Gift', async () => {
    const giftSnap = await getDocs(query(collection(db, 'gifts'), limit(100)));
    for (const d of giftSnap.docs) {
      const data = d.data();
      const createdMs = toMillis(data.claimedAt) || toMillis(data.createdAt);
      if (data.claimed === true && createdMs > 0 && createdMs < giftCutoffMs) {
        deleteTargets.push({ ref: d.ref, bucket: 'claimedGifts' });
      }
    }
  });

  // 4) Claimed season reward records older than 60 days (allow list: isGM, allow delete: isGM)
  await scan('Klaim Musim', async () => {
    const seasonSnap = await getDocs(query(collection(db, 'season_claims'), limit(100)));
    for (const d of seasonSnap.docs) {
      const data = d.data();
      const createdMs = toMillis(data.createdAt);
      if (data.claimed === true && createdMs > 0 && createdMs < claimCutoffMs) {
        deleteTargets.push({ ref: d.ref, bucket: 'claimedSeasonClaims' });
      }
    }
  });

  // Commit in chunks of 400
  for (let i = 0; i < deleteTargets.length; i += 400) {
    const chunk = deleteTargets.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const item of chunk) {
      batch.delete(item.ref);
    }
    await batch.commit();
    for (const item of chunk) {
      summary[item.bucket] += 1;
      summary.totalDeleted += 1;
    }
  }

  return summary;
}



