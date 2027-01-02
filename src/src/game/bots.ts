import {
  BiomeId,
  DUEL_STUN_SECONDS,
  LeaderboardEntry,
  LevelLeaderboardEntry,
  RushLeaderboardEntry,
  Side,
  TrophyLeaderboardEntry,
} from './types';
import { DUEL_LOSS_TROPHIES, DUEL_WIN_TROPHIES, getTitleRank } from './ranks';
import { expRequiredForAccountLevel } from './levels';
import { createInitialGameState, createSeededRng, generateNextSegment } from './logic';
import {
  formatSeasonDateShort,
  getLatestFridayResetMs,
  getSeasonLabel,
  shouldReplaceSeasonalRecord,
} from './seasons';
import { GuildJoinMode, GuildRole, expRequiredForGuildLevel } from './guild';
import {
  GuildEmblemColorId,
  GuildEmblemIconId,
  buildGuildEmblemDataUrl,
} from './guildEmblems';

export interface BotConfig {
  enabled: boolean;
  count: number; // 0..40 active slots displayed on leaderboards from the 211-player pool
  maxClassicScore?: number; // 500..50000 (default 7180)
  minRushTimeMs?: number;   // 10000..60000 fastest allowed Rush time in ms (default 14380)
  maxLevel?: number;        // 5..100 (default 25)
  maxTrophies?: number;     // 100..5000 (default 720)
  maxGuildLevel?: number;   // 2..25 (default 10)
}

export const MIN_BOT_COUNT = 0;
export const MAX_BOT_COUNT = 40;
export const DEFAULT_BOT_MAX_CLASSIC = 7180;
export const DEFAULT_BOT_MIN_RUSH_MS = 14380;
export const DEFAULT_BOT_MAX_LEVEL = 25;
export const DEFAULT_BOT_MAX_TROPHIES = 720;
export const DEFAULT_BOT_MAX_GUILD_LEVEL = 10;

export const DEFAULT_BOT_CONFIG: BotConfig = {
  enabled: false,
  count: 20,
  maxClassicScore: DEFAULT_BOT_MAX_CLASSIC,
  minRushTimeMs: DEFAULT_BOT_MIN_RUSH_MS,
  maxLevel: DEFAULT_BOT_MAX_LEVEL,
  maxTrophies: DEFAULT_BOT_MAX_TROPHIES,
  maxGuildLevel: DEFAULT_BOT_MAX_GUILD_LEVEL,
};

// Reference epoch (2026-12-01 UTC) for slow, natural time-based progression
const PROGRESSION_EPOCH_MS = Date.UTC(2026, 11, 1, 0, 0, 0);
// Actual public launch date (23 Des 2026 WIB) — bot join dates never predate launch!
export const BOT_LAUNCH_DATE_MS = Date.UTC(2026, 11, 23, 0, 0, 0);
const DAY_MS = 24 * 60 * 60 * 1000;
const CYCLE_MS = 3 * 60 * 60 * 1000; // Subtle progression window every 3 hours
// First post-launch Friday 15:00 WIB season start (25 Des 2026 15:00 WIB = 08:00 UTC)
// Completes on 1 Jan 2027 15:00 WIB ("Musim 25 Des 2026")
export const FIRST_COMPLETED_SEASON_START_MS = Date.UTC(2026, 11, 25, 8, 0, 0);

export interface BotGuildSeed {
  id: string;
  name: string;
  tag: string;
  description: string;
  joinMode: GuildJoinMode;
  minTrophies: number;
  minLevel: number;
  baseExp: number;
  baseWins: number;
  baseLosses: number;
  dailyExpGain: number;
  memberTarget: number;
  emblemIcon: GuildEmblemIconId;
  emblemColor: GuildEmblemColorId;
  logoDataUrl: string;
}

export interface BotGuildSnapshot {
  guildId: string;
  name: string;
  tag: string;
  description: string;
  logoDataUrl: string;
  joinMode: GuildJoinMode;
  minTrophies: number;
  minLevel: number;
  exp: number;
  wins: number;
  losses: number;
  memberCount: number;
  leaderUid: string;
  coLeaderUids: string[];
  memberUids: string[];
  members: Array<{
    uid: string;
    name: string;
    role: GuildRole;
    trophies: number;
    level: number;
  }>;
  createdAtMs: number;
}

export interface BotProfile {
  uid: string;
  username: string;
  skin: string;
  altSkins: string[];
  trophies: number;
  title: string;
  classicScore: number;
  classicHeight: number;
  classicBestCombo: number;
  classicBiome: BiomeId;
  rushTimeMs: number;
  rushBestCombo: number;
  level: number;
  accountExp: number;
  duelSkill: number;
  bio: string;
  joinedAtMs: number;
  guildId: string | null;
  guildName: string | null;
  guildTag: string | null;
  guildRole: GuildRole | null;
  isOnline: boolean;
  lastSeenAtMs: number;
  topBestRank: number | null;
  top10Count: number;
  top10ClassicCount: number;
  top10RushCount: number;
  lastSeasonLabel: string | null;
  topClassicBestRank: number | null;
  topClassicBestScore: number | null;
  topClassicBestHeight: number | null;
  topClassicBestCombo: number | null;
  topClassicBestDate: string | null;
  topRushBestRank: number | null;
  topRushBestTimeMs: number | null;
  topRushBestCombo: number | null;
  topRushBestDate: string | null;
  allTimeClassicScore: number;
  allTimeClassicHeight: number;
  allTimeClassicCombo: number;
  allTimeRushTimeMs: number;
  /** Internal seed index for deterministic rotation */
  seedIndex: number;
}

// Original 108 gamer handles (mixed natural styles, few underscores)
export const ORIGINAL_BOT_USERNAMES: readonly string[] = [
  'F2B_Aryo', 'VoidXtream', 'scrtpy_21', 'NoirALX', 'kaito.xd', 'rx7dika',
  'ZxNBima', 'lunax99', 'vortex.id', 'zeroping', 'b4nditkcl', 'akira404',
  'naufal2k', 'syfa.zz', 'drxalvin', 'hxckraka', 'misosoup7', 'kyrosby',
  'c0ldbrew', 'd4niel.gg', 'r3zafps', 'tama.exe', 'v1xen.id', 'nxva.77',
  'q1kodev', 'Bagus08', 'arfa.kun', 'jexx91', 'KaelID', 'morichan',
  's0uldrift', 'YudhaX', 'pxldeni', 'fkrjkt', 'zaynn.01', 'ReiKyo',
  'dika.mp4', 'bram99', 'n4diax', 'LofiBoy77', 'kurosen', 'gilz.id',
  'hanzgg', 'ryo.tama', 'axlbdg', 'v3noms', 'sena14', 'm4rko.zz',
  'fajar07', 'tria.px', 'kznrafi', 'EchoMlg', 'd4vid', 'xora.98',
  'bintangs', 'raka.v2', 'n1kokun', 'juno04', 'sh4wid', 'ariefk',
  'cl4irex', 'k1msby', 'ren.jpg', 'z0echan', 'p4ndux', 't0bigg',
  'lukaid', 'm4ya.09', 'rayyfps', 'fyn77', 'd3was', 'k4izen',
  'n0ra.id', 's4mbdg', 'v4lerie', 'h3ro22', 'y0gik', 'r1zki.03',
  'a1ka_x', 'j4ckid', 'w1ra99', 't1ra.zz', 'b0yjkt', 'c4hya7',
  'g4lihs', 'd0nyfps', 'e1va.gg', 'i1ham2', 'f4iqid', 'o0kmiko',
  'x3rokun', 'n1sa.id', 'p3tras', 'q4is01', 'u1fa.zz', 'w3stsby',
  's1dmlg', 'kopisusu', 'miegrg2', 'esteh01', 'rawonx', 'satev2',
  'nasipdg', 'gacor98', 'santuyx', 'mabarskuy', 'gaskeun7', 'turudulu',
];

// 103 new sleek, modern, international/mixed gamer handles (minimal underscores)
export const NEW_BOT_USERNAMES: readonly string[] = [
  'VLT_Morrow', 'ARC_Halcyon', 'Lazuardi_EX', 'Rimba_MK2', 'AryoVex', 'ColdTrace', 'AshVanguard',
  'Kestrel09', 'Northbound', 'DriftSignal', 'CobaltHex', 'VelvetNull', 'IronCipher',
  'SlateVector', 'PaleHorizon', 'EchoShard', 'RiftWalker', 'CinderPulse', 'ObsidianKey',
  'QuietStatic', 'SilverLatch', 'FrostHollow', 'GaleMonolith', 'SableOrbit', 'DuskMariner',
  'TactileZero', 'NightHarbor', 'VeridianK', 'HazeCircuit', 'Vespera7', 'KaitoMori',
  'SoraField', 'Renji04', 'HaruLine', 'MizuTrace', 'AkagiV2', 'TatsuEX',
  'AoiVesper', 'YukiDrift', 'NoriPulse', 'ZhenKai', 'Mila.Row', 'TheoVex',
  'NoahPeak', 'LiamEdge', 'ErenNull', 'AriaHex', 'ClaraV2', 'FelixRow',
  'JudeAsh', 'OtisRay', 'RohanEX', 'DevKiran', 'AyanVX', 'SorenN',
  'Tarek07', 'LinaVex', 'Maya.C', 'NoraEdge', 'OmarK', 'ZaraVX',
  'EshaRay', 'KoriM', 'JiroX', 'Kenzo9', 'RikuV', 'TaroEX',
  'AkiPulse', 'HanaRay', 'SenDrift', 'KiriZero', 'BorealX', 'Stratos7',
  'Aether9', 'ChronoV', 'HelixEX', 'PulseID', 'VectorK', 'Nexus12',
  'Strife0', 'Vertex8', 'CypherV', 'Kinetik7', 'PrismEX', 'Quarry4',
  'Beacon9', 'SolaceV', 'ZenithK', 'Meridian7', 'MonarchX', 'Valkyr2',
  'Aegis08', 'NimbusK', 'CirrusV', 'Tundra4', 'Canyon9', 'HarborX',
  'Timber7', 'QuartzV', 'Basalt2', 'CopperK', 'Cobalt7', 'AmberEX',
];

// Combined 211 unique gamer nicknames
export const GAMER_USERNAMES: readonly string[] = [
  ...ORIGINAL_BOT_USERNAMES,
  ...NEW_BOT_USERNAMES,
];

const BOT_SKIN_POOL: readonly string[] = [
  'default',
  'ranting',
  'angin',
  'midnight',
  'rubah_bayangan',
  'samurai_baja',
  'roh_biru',
  'petir_ungu',
  'ksatria_es',
  'phoenix_bara',
  'viper_racun',
  'sutra_noir',
  'panda_gemoy',
  'natal2026',
];

function createGuildSeed(
  seed: Omit<BotGuildSeed, 'logoDataUrl'>
): BotGuildSeed {
  return {
    ...seed,
    logoDataUrl: buildGuildEmblemDataUrl(seed.emblemIcon, seed.emblemColor),
  };
}

// 14 virtual guilds with varied member targets [8, 15, 6, 19, 11, 22, 9, 14, 7, 17, 10, 13, 18, 12]
// Total assigned = 181 players, leaving 30 solo unguilded players out of 211!
// Tags are random 5-char alphanumeric (not derived from guild names).
// Icons intentionally repeat occasionally with different colors, just like the player emblem picker.
const BOT_GUILDS_SEED: readonly BotGuildSeed[] = [
  createGuildSeed({
    id: 'botguild_vortex',
    name: 'Vortex Shadow',
    tag: 'K87JH',
    description: 'Komunitas santai push skor Bayangan & Kilat Puncak tiap malam.',
    joinMode: 'invite_only',
    minTrophies: 120,
    minLevel: 5,
    baseExp: 1850,
    baseWins: 9,
    baseLosses: 4,
    dailyExpGain: 65,
    memberTarget: 8,
    emblemIcon: 'pusaran',
    emblemColor: 'ungu',
  }),
  createGuildSeed({
    id: 'botguild_f2b',
    name: 'Fajar To Bayang',
    tag: 'Q4M9P',
    description: 'Klan aktif Rank Liga, wajib kompak dan ramah.',
    joinMode: 'invite_only',
    minTrophies: 80,
    minLevel: 4,
    baseExp: 1320,
    baseWins: 7,
    baseLosses: 3,
    dailyExpGain: 52,
    memberTarget: 15,
    emblemIcon: 'fajar',
    emblemColor: 'oranye',
  }),
  createGuildSeed({
    id: 'botguild_noir',
    name: 'Nocturne ID',
    tag: 'B2W7N',
    description: 'Anggota aktif jam 8 malam ke atas. Salam satu pohon!',
    joinMode: 'closed',
    minTrophies: 200,
    minLevel: 8,
    baseExp: 2480,
    baseWins: 12,
    baseLosses: 5,
    dailyExpGain: 78,
    memberTarget: 6,
    emblemIcon: 'bulan',
    emblemColor: 'biru',
  }),
  createGuildSeed({
    id: 'botguild_ranting',
    name: 'Ranting Santai',
    tag: 'Z6R3C',
    description: 'Yang penting fun, kalah menang biasa.',
    joinMode: 'invite_only',
    minTrophies: 0,
    minLevel: 1,
    baseExp: 840,
    baseWins: 4,
    baseLosses: 5,
    dailyExpGain: 38,
    memberTarget: 19,
    emblemIcon: 'bambu',
    emblemColor: 'hijau',
  }),
  createGuildSeed({
    id: 'botguild_xtreme',
    name: 'Xtreme Climb',
    tag: 'H9X5T',
    description: 'Fokus rekor waktu Kilat Puncak di bawah 16 detik.',
    joinMode: 'invite_only',
    minTrophies: 100,
    minLevel: 6,
    baseExp: 1590,
    baseWins: 8,
    baseLosses: 4,
    dailyExpGain: 58,
    memberTarget: 11,
    emblemIcon: 'puncak',
    emblemColor: 'merah',
  }),
  createGuildSeed({
    id: 'botguild_zping',
    name: 'Zero Ping Squad',
    tag: 'P3D8V',
    description: 'Kumpul bareng pemain casual dari berbagai kota.',
    joinMode: 'closed',
    minTrophies: 40,
    minLevel: 3,
    baseExp: 1060,
    baseWins: 5,
    baseLosses: 4,
    dailyExpGain: 44,
    memberTarget: 22,
    emblemIcon: 'petir',
    emblemColor: 'sian',
  }),
  createGuildSeed({
    id: 'botguild_halcyon',
    name: 'Halcyon Ridge',
    tag: 'M4R7K',
    description: 'Steady climbs and chill evening duels.',
    joinMode: 'invite_only',
    minTrophies: 140,
    minLevel: 7,
    baseExp: 1710,
    baseWins: 9,
    baseLosses: 4,
    dailyExpGain: 60,
    memberTarget: 9,
    emblemIcon: 'puncak',
    emblemColor: 'toska',
  }),
  createGuildSeed({
    id: 'botguild_cinder',
    name: 'Cinder Protocol',
    tag: 'W8N2Q',
    description: 'Small focused roster chasing Friday podiums.',
    joinMode: 'invite_only',
    minTrophies: 160,
    minLevel: 6,
    baseExp: 2040,
    baseWins: 10,
    baseLosses: 5,
    dailyExpGain: 66,
    memberTarget: 14,
    emblemIcon: 'api',
    emblemColor: 'oranye',
  }),
  createGuildSeed({
    id: 'botguild_vesper',
    name: 'Vespera Wing',
    tag: 'T5J9C',
    description: 'Night owls climbing under the moonlit biome.',
    joinMode: 'closed',
    minTrophies: 90,
    minLevel: 4,
    baseExp: 920,
    baseWins: 5,
    baseLosses: 3,
    dailyExpGain: 40,
    memberTarget: 7,
    emblemIcon: 'bulan',
    emblemColor: 'pink',
  }),
  createGuildSeed({
    id: 'botguild_north',
    name: 'Northbound Co',
    tag: 'D7X3F',
    description: 'Open vibes, friendly sparring, no pressure.',
    joinMode: 'invite_only',
    minTrophies: 20,
    minLevel: 2,
    baseExp: 1180,
    baseWins: 6,
    baseLosses: 6,
    dailyExpGain: 47,
    memberTarget: 17,
    emblemIcon: 'perisai',
    emblemColor: 'biru',
  }),
  createGuildSeed({
    id: 'botguild_kuro',
    name: 'Kuro Blades',
    tag: 'L2V6B',
    description: 'Fokus refleks cepat dan kombo panjang.',
    joinMode: 'invite_only',
    minTrophies: 110,
    minLevel: 5,
    baseExp: 1450,
    baseWins: 7,
    baseLosses: 4,
    dailyExpGain: 54,
    memberTarget: 10,
    emblemIcon: 'pedang',
    emblemColor: 'perak',
  }),
  createGuildSeed({
    id: 'botguild_rift',
    name: 'Rift Collective',
    tag: 'G9H4S',
    description: 'Cross-region squad playing ranked duels daily.',
    joinMode: 'invite_only',
    minTrophies: 130,
    minLevel: 6,
    baseExp: 1620,
    baseWins: 8,
    baseLosses: 4,
    dailyExpGain: 56,
    memberTarget: 13,
    emblemIcon: 'shuriken',
    emblemColor: 'emas',
  }),
  createGuildSeed({
    id: 'botguild_rimba',
    name: 'Rimba Barat',
    tag: 'Y3P8M',
    description: 'Klan santai buat push bareng habis sekolah atau kerja.',
    joinMode: 'invite_only',
    minTrophies: 0,
    minLevel: 1,
    baseExp: 980,
    baseWins: 5,
    baseLosses: 5,
    dailyExpGain: 42,
    memberTarget: 18,
    emblemIcon: 'bambu',
    emblemColor: 'emas',
  }),
  createGuildSeed({
    id: 'botguild_cobalt',
    name: 'Cobalt Harbor',
    tag: 'C6K1Z',
    description: 'Balanced crew aiming for steady guild EXP.',
    joinMode: 'closed',
    minTrophies: 60,
    minLevel: 3,
    baseExp: 1290,
    baseWins: 6,
    baseLosses: 4,
    dailyExpGain: 49,
    memberTarget: 12,
    emblemIcon: 'shuriken',
    emblemColor: 'sian',
  }),
];

// Build exact deterministic bot-index -> guild assignment using varied per-guild capacities.
const BOT_GUILD_ASSIGNMENTS: Array<{ guild: BotGuildSeed; role: GuildRole } | null> = (() => {
  const result: Array<{ guild: BotGuildSeed; role: GuildRole } | null> = new Array(
    GAMER_USERNAMES.length
  ).fill(null);
  let cursor = 0;
  for (const guild of BOT_GUILDS_SEED) {
    for (let slot = 0; slot < guild.memberTarget && cursor < GAMER_USERNAMES.length; slot++) {
      const role: GuildRole = slot === 0 ? 'leader' : slot === 1 ? 'co_leader' : 'member';
      result[cursor] = { guild, role };
      cursor++;
    }
  }
  return result;
})();

// Fast deterministic hash -> [0, 1)
function hash01(seed: number): number {
  let x = (seed | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  x = (x ^ (x >>> 16)) >>> 0;
  return x / 4294967296;
}

function slugifyUsername(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

function computeExpForLevel(level: number, extraRatio: number): number {
  const safeLv = Math.max(1, Math.min(100, Math.floor(level)));
  let total = 0;
  for (let lv = 1; lv < safeLv; lv++) {
    total += expRequiredForAccountLevel(lv);
  }
  const nextStep = expRequiredForAccountLevel(safeLv);
  return Math.round(total + nextStep * Math.max(0.05, Math.min(0.95, extraRatio)));
}

/**
 * Tier-based Duel Kembar skill factor derived from a player's trophy tier.
 * Lower tiers are chill & very beatable; higher tiers are sharper yet still human-like.
 */
export function getDuelSkillForTrophies(trophies: number, seedNoise = 0): number {
  let base: number;
  if (trophies >= 600) {
    base = 0.86; // Legenda Rembulan
  } else if (trophies >= 320) {
    base = 0.79; // Shogun Puncak
  } else if (trophies >= 180) {
    base = 0.71; // Master Dahan
  } else if (trophies >= 100) {
    base = 0.62; // Ninja Kilat
  } else if (trophies >= 40) {
    base = 0.52; // Pendaki Bambu
  } else {
    base = 0.4; // Pemula Bayangan
  }
  const delta = (seedNoise - 0.5) * 0.09;
  return Math.max(0.35, Math.min(0.91, Number((base + delta).toFixed(3))));
}

function pickSkinSet(idx: number): { main: string; alts: string[] } {
  const primaryIdx = Math.floor(hash01(idx * 37 + 11) * BOT_SKIN_POOL.length);
  const alt1Idx = Math.floor(hash01(idx * 53 + 29) * BOT_SKIN_POOL.length);
  const alt2Idx = Math.floor(hash01(idx * 71 + 43) * BOT_SKIN_POOL.length);
  return {
    main: BOT_SKIN_POOL[primaryIdx],
    alts: [BOT_SKIN_POOL[primaryIdx], BOT_SKIN_POOL[alt1Idx], BOT_SKIN_POOL[alt2Idx]],
  };
}

/**
 * Generates a realistic, dynamic trophy distribution independent of other leaderboards:
 * Mostly lower/mid tiers, with only a few Master/Shogun/Legenda players across the 211-pool.
 */
function computeBaseTrophies(idx: number): number {
  const r = hash01(idx * 97 + 17);
  if (r > 0.975) return 605 + Math.floor(hash01(idx * 13 + 3) * 85); // ~5 Legenda
  if (r > 0.915) return 325 + Math.floor(hash01(idx * 19 + 5) * 235); // ~12 Shogun
  if (r > 0.80) return 182 + Math.floor(hash01(idx * 23 + 7) * 95); // ~24 Master
  if (r > 0.53) return 100 + Math.floor(hash01(idx * 29 + 9) * 78); // Ninja Kilat
  if (r > 0.25) return 40 + Math.floor(hash01(idx * 31 + 11) * 58); // Pendaki Bambu
  return 4 + Math.floor(hash01(idx * 41 + 13) * 35); // Pemula Bayangan
}

/**
 * Estimates a physically realistic Classic tree height for a given score based on Kage Climb math:
 * combo 1..5=1x, 6..11=2x, 12..19=3x, 20..31=4x, 32+=5x + coins (~0.4 pts/step avg).
 */
export function estimateClassicHeightForScore(score: number, seedNoise = 0.5): number {
  const safeScore = Math.max(0, Math.round(score));
  const noise = Math.max(0, Math.min(1, seedNoise));
  const ptsPerStep = 5.05 + noise * 0.42; // 5.05..5.47 pts/step
  const rawHeight = safeScore <= 120 ? safeScore / 2.2 : (safeScore + 65) / ptsPerStep;
  return Math.max(12, Math.round(rawHeight));
}

/**
 * Estimates a realistic Classic best combo proportional to the run height/score.
 * Example: a 7,000 score (~1,320m) produces ~640–1,200 combo instead of tens.
 */
export function estimateClassicBestCombo(score: number, height: number, seedNoise = 0.5): number {
  const safeHeight = Math.max(12, Math.round(height));
  const noise = Math.max(0, Math.min(1, seedNoise));
  if (safeHeight <= 20) {
    return Math.max(4, Math.min(safeHeight, Math.round(safeHeight * (0.65 + noise * 0.3))));
  }
  const safeScore = Math.max(0, score);
  // Higher scores require long high-multiplier streaks; keep combo believable (48%..92% of height).
  const minRatio = safeScore >= 4000 ? 0.52 : 0.44;
  const maxRatio = safeScore >= 4000 ? 0.94 : 0.88;
  const ratio = minRatio + noise * (maxRatio - minRatio);
  return Math.max(12, Math.min(safeHeight, Math.round(safeHeight * ratio)));
}

/**
 * Estimates a realistic Kilat Puncak (80m Rush) best combo for a finish time in ms.
 */
export function estimateRushBestCombo(timeMs: number, seedNoise = 0.5): number {
  const noise = Math.max(0, Math.min(1, seedNoise));
  const raw = 74 - (timeMs - 14000) / 360 + (noise - 0.5) * 14;
  return Math.max(16, Math.min(80, Math.round(raw)));
}

interface BotSeasonHistoryRecord {
  topBestRank: number | null;
  top10Count: number;
  top10ClassicCount: number;
  top10RushCount: number;
  lastSeasonLabel: string | null;
  topClassicBestRank: number | null;
  topClassicBestScore: number | null;
  topClassicBestHeight: number | null;
  topClassicBestCombo: number | null;
  topClassicBestDate: string | null;
  topRushBestRank: number | null;
  topRushBestTimeMs: number | null;
  topRushBestCombo: number | null;
  topRushBestDate: string | null;
  bestClassicScore: number;
  bestClassicHeight: number;
  bestClassicCombo: number;
  bestRushTimeMs: number;
}

const SEASON_HISTORY_CACHE = new Map<string, BotSeasonHistoryRecord[]>();

function computeBotSeasonClassicScore(
  idx: number,
  seasonBucket: number,
  seasonCycle: number,
  maxClassicCap: number,
  classicScale: number
): number {
  const cRoll = hash01(idx * 149 + 31 + seasonBucket * 5);
  const rawTargetClassic =
    cRoll > 0.95
      ? 5400 + Math.floor(hash01(idx * 61 + 7 + seasonBucket) * 1650)
      : cRoll > 0.74
        ? 3400 + Math.floor(hash01(idx * 67 + 11 + seasonBucket) * 1950)
        : cRoll > 0.36
          ? 1850 + Math.floor(hash01(idx * 73 + 13 + seasonBucket) * 1550)
          : 650 + Math.floor(hash01(idx * 79 + 19 + seasonBucket) * 1200);
  const targetClassic = Math.round(rawTargetClassic * classicScale);
  let classicScore = Math.min(
    maxClassicCap,
    Math.max(
      260,
      Math.round(targetClassic * (0.34 + hash01(idx * 193 + seasonBucket) * 0.22))
    )
  );
  for (let b = 1; b <= seasonCycle; b++) {
    const playedRoll = hash01(idx * 251 + b * 29 + seasonBucket * 13);
    if (playedRoll < 0.58) continue;
    const stepFactor = Math.min(1, (b + 1) / 28);
    const attemptScore = Math.round(
      targetClassic * (0.42 + 0.58 * stepFactor) * (0.86 + hash01(idx * 263 + b * 31) * 0.22)
    );
    classicScore = Math.max(classicScore, Math.min(maxClassicCap, attemptScore));
  }
  return classicScore;
}

function computeBotSeasonRushMs(
  idx: number,
  seasonBucket: number,
  seasonCycle: number,
  minRushCap: number,
  maxRushCap: number
): number {
  const rRoll = hash01(idx * 167 + 43 + seasonBucket * 7);
  let targetRushMs =
    rRoll > 0.945
      ? 14550 + Math.floor(hash01(idx * 83 + 5 + seasonBucket) * 1150)
      : rRoll > 0.74
        ? 15850 + Math.floor(hash01(idx * 89 + 9 + seasonBucket) * 2600)
        : rRoll > 0.38
          ? 18500 + Math.floor(hash01(idx * 97 + 13 + seasonBucket) * 4200)
          : 22800 + Math.floor(hash01(idx * 101 + 17 + seasonBucket) * 6500);
  if (idx === 1) targetRushMs = 15110;
  if (idx === 3) targetRushMs = 15210;
  if (minRushCap < DEFAULT_BOT_MIN_RUSH_MS) {
    targetRushMs = Math.max(
      minRushCap + 80,
      Math.round(targetRushMs * (minRushCap / DEFAULT_BOT_MIN_RUSH_MS))
    );
  } else if (minRushCap > DEFAULT_BOT_MIN_RUSH_MS) {
    targetRushMs = Math.max(
      minRushCap + 80,
      targetRushMs + (minRushCap - DEFAULT_BOT_MIN_RUSH_MS)
    );
  }
  const openingPenaltyMs = Math.round(2100 + hash01(idx * 211 + seasonBucket) * 1900);
  let rushTimeMs = Math.max(minRushCap, Math.min(maxRushCap, targetRushMs + openingPenaltyMs));
  for (let b = 1; b <= seasonCycle; b++) {
    const playedRoll = hash01(idx * 271 + b * 37 + seasonBucket * 17);
    if (playedRoll < 0.62) continue;
    const stepFactor = Math.min(1, (b + 1) / 28);
    const remainingPenalty = Math.round(
      openingPenaltyMs * (1 - stepFactor) * (0.7 + hash01(idx * 281 + b * 41) * 0.5)
    );
    const attemptMs = Math.max(minRushCap, Math.min(maxRushCap, targetRushMs + remainingPenalty));
    rushTimeMs = Math.min(rushTimeMs, attemptMs);
  }
  return Math.max(minRushCap, rushTimeMs);
}

/**
 * Computes deterministic Top 10 Classic & Rush history across completed Friday 15:00 WIB seasons
 * so top bots show real seasonal accolades after resets just like real players.
 */
function getCompletedSeasonHistoryForBots(
  currentSeasonStartMs: number,
  maxClassicCap: number,
  minRushCap: number,
  maxRushCap: number
): BotSeasonHistoryRecord[] {
  const latestCompletedStartMs = currentSeasonStartMs - 7 * DAY_MS;
  const cacheKey = `${latestCompletedStartMs}|${maxClassicCap}|${minRushCap}`;
  const cached = SEASON_HISTORY_CACHE.get(cacheKey);
  if (cached) return cached;

  const records: BotSeasonHistoryRecord[] = Array.from({ length: GAMER_USERNAMES.length }, () => ({
    topBestRank: null,
    top10Count: 0,
    top10ClassicCount: 0,
    top10RushCount: 0,
    lastSeasonLabel: null,
    topClassicBestRank: null,
    topClassicBestScore: null,
    topClassicBestHeight: null,
    topClassicBestCombo: null,
    topClassicBestDate: null,
    topRushBestRank: null,
    topRushBestTimeMs: null,
    topRushBestCombo: null,
    topRushBestDate: null,
    bestClassicScore: 0,
    bestClassicHeight: 0,
    bestClassicCombo: 0,
    bestRushTimeMs: Number.POSITIVE_INFINITY,
  }));

  if (latestCompletedStartMs >= FIRST_COMPLETED_SEASON_START_MS) {
    const classicScale =
      maxClassicCap > DEFAULT_BOT_MAX_CLASSIC ? maxClassicCap / DEFAULT_BOT_MAX_CLASSIC : 1;
    // Cap lookback to 16 most recent completed seasons for bounded computation
    const firstStartMs = Math.max(
      FIRST_COMPLETED_SEASON_START_MS,
      latestCompletedStartMs - 15 * 7 * DAY_MS
    );

    for (let sStart = firstStartMs; sStart <= latestCompletedStartMs; sStart += 7 * DAY_MS) {
      const sBucket = Math.floor(sStart / (7 * DAY_MS));
      const label = getSeasonLabel(sStart);
      const shortDate = formatSeasonDateShort(label);

      const allClassic = GAMER_USERNAMES.map((_, idx) => {
        const score = computeBotSeasonClassicScore(idx, sBucket, 56, maxClassicCap, classicScale);
        const rec = records[idx];
        if (score > rec.bestClassicScore) {
          const h = estimateClassicHeightForScore(score, hash01(idx * 11 + sBucket));
          rec.bestClassicScore = score;
          rec.bestClassicHeight = h;
          rec.bestClassicCombo = estimateClassicBestCombo(score, h, hash01(idx * 15 + sBucket * 3));
        }
        return { idx, score };
      });

      allClassic
        .sort((a, b) => b.score - a.score || a.idx - b.idx)
        .slice(0, 10)
        .forEach((entry, rankIdx) => {
          const rank = rankIdx + 1;
          const rec = records[entry.idx];
          rec.topBestRank = rec.topBestRank === null ? rank : Math.min(rec.topBestRank, rank);
          rec.top10Count += 1;
          rec.top10ClassicCount += 1;
          rec.lastSeasonLabel = label;
          if (
            shouldReplaceSeasonalRecord({
              mode: 'classic',
              prevRank: rec.topClassicBestRank,
              prevValue: rec.topClassicBestScore,
              newRank: rank,
              newValue: entry.score,
            })
          ) {
            rec.topClassicBestRank = rank;
            rec.topClassicBestScore = entry.score;
            const h = estimateClassicHeightForScore(entry.score, hash01(entry.idx * 11 + sBucket));
            rec.topClassicBestHeight = h;
            rec.topClassicBestCombo = estimateClassicBestCombo(
              entry.score,
              h,
              hash01(entry.idx * 15 + sBucket * 3)
            );
            rec.topClassicBestDate = shortDate;
          }
        });

      const allRush = GAMER_USERNAMES.map((_, idx) => {
        const timeMs = computeBotSeasonRushMs(idx, sBucket, 56, minRushCap, maxRushCap);
        const rec = records[idx];
        if (timeMs < rec.bestRushTimeMs) {
          rec.bestRushTimeMs = timeMs;
        }
        return { idx, timeMs };
      });

      allRush
        .sort((a, b) => a.timeMs - b.timeMs || a.idx - b.idx)
        .slice(0, 10)
        .forEach((entry, rankIdx) => {
          const rank = rankIdx + 1;
          const rec = records[entry.idx];
          rec.topBestRank = rec.topBestRank === null ? rank : Math.min(rec.topBestRank, rank);
          rec.top10Count += 1;
          rec.top10RushCount += 1;
          rec.lastSeasonLabel = label;
          if (
            shouldReplaceSeasonalRecord({
              mode: 'rush',
              prevRank: rec.topRushBestRank,
              prevValue: rec.topRushBestTimeMs,
              newRank: rank,
              newValue: entry.timeMs,
            })
          ) {
            rec.topRushBestRank = rank;
            rec.topRushBestTimeMs = entry.timeMs;
            rec.topRushBestCombo = estimateRushBestCombo(
              entry.timeMs,
              hash01(entry.idx * 19 + sBucket)
            );
            rec.topRushBestDate = shortDate;
          }
        });
    }
  }

  if (SEASON_HISTORY_CACHE.size >= 16) {
    const oldestKey = SEASON_HISTORY_CACHE.keys().next().value;
    if (oldestKey) SEASON_HISTORY_CACHE.delete(oldestKey);
  }
  SEASON_HISTORY_CACHE.set(cacheKey, records);
  return records;
}

/**
 * Builds the full 211-bot snapshot dynamically for a given timestamp.
 * Rankings in Bayangan, Kilat Puncak, Level, and Trofi are deliberately INDEPENDENT
 * so a Legenda Rembulan can sit below a Ninja Kilat on Classic/Rush/Level!
 *
 * Inside every Friday 15:00 WIB season:
 * - classicScore is STRICTLY MONOTONIC non-decreasing (stays the same or climbs slightly, NEVER drops!)
 * - rushTimeMs is STRICTLY MONOTONIC non-increasing (stays the same or improves slightly, NEVER slows down!)
 */
export function buildDynamicBotRoster(
  nowMs = Date.now(),
  config?: BotConfig | null
): BotProfile[] {
  const maxClassicCap = clampBotMaxClassicScore(config?.maxClassicScore);
  const minRushCap = clampBotMinRushTimeMs(config?.minRushTimeMs);
  const maxRushCap = Math.max(34000, minRushCap + 16000);
  const maxLevelCap = clampBotMaxLevel(config?.maxLevel);
  const maxTrophiesCap = clampBotMaxTrophies(config?.maxTrophies);
  const classicScale = maxClassicCap > DEFAULT_BOT_MAX_CLASSIC ? maxClassicCap / DEFAULT_BOT_MAX_CLASSIC : 1;
  const trophyScale = maxTrophiesCap > DEFAULT_BOT_MAX_TROPHIES ? maxTrophiesCap / DEFAULT_BOT_MAX_TROPHIES : 1;
  const levelScale = maxLevelCap > DEFAULT_BOT_MAX_LEVEL ? maxLevelCap / DEFAULT_BOT_MAX_LEVEL : 1;

  const elapsedDays = Math.max(0, (nowMs - PROGRESSION_EPOCH_MS) / DAY_MS);
  const cycleBucket = Math.floor(Math.max(0, nowMs - PROGRESSION_EPOCH_MS) / CYCLE_MS);
  // Friday 15:00 WIB weekly season boundary so Classic & Rush reset smoothly each week!
  const seasonStartMs = getLatestFridayResetMs(nowMs);
  const seasonCycle = Math.min(56, Math.max(0, Math.floor((nowMs - seasonStartMs) / CYCLE_MS)));
  const seasonBucket = Math.floor(seasonStartMs / (7 * DAY_MS));
  const seasonHistory = getCompletedSeasonHistoryForBots(
    seasonStartMs,
    maxClassicCap,
    minRushCap,
    maxRushCap
  );

  return GAMER_USERNAMES.map((username, idx) => {
    const slug = slugifyUsername(username);
    const uid = `bot_${slug}`;
    const skins = pickSkinSet(idx);

    // Skin changes occasionally over cycles (roughly every few days per player)
    const skinPhase = Math.floor((cycleBucket + idx * 5) / 14);
    const skin = skins.alts[skinPhase % skins.alts.length];

    // Realistic slow cumulative trophy walk over the last 8 cycles (with ~55% offline/idle pauses!)
    // Matches real Duel Kembar rules (+21 win / -11 loss / 0 idle) so trophy values look completely natural!
    const baseTrophies = Math.round(computeBaseTrophies(idx) * trophyScale);
    let walkDelta = 0;
    const lookback = 8;
    for (let step = lookback - 1; step >= 0; step--) {
      const b = cycleBucket - step;
      if (b < 0) continue;
      const activity = hash01(idx * 131 + b * 17);
      if (activity < 0.55) {
        continue; // Offline / not playing duel during this 3h window -> 0 change
      } else if (activity < 0.82) {
        walkDelta += DUEL_WIN_TROPHIES; // Won a duel match (+21)
      } else {
        walkDelta -= DUEL_LOSS_TROPHIES; // Lost a duel match (-11)
      }
    }
    const clampedWalk = Math.max(-33, Math.min(63, walkDelta));
    const trophies = Math.max(0, Math.min(maxTrophiesCap, baseTrophies + clampedWalk));

    // Independent Bayangan (Classic) score: STRICTLY MONOTONIC cumulative MAX inside the Friday season!
    // Once a player hits e.g. 5798, their score either stays at 5798 or climbs slightly until next Friday reset.
    const classicScore = computeBotSeasonClassicScore(
      idx,
      seasonBucket,
      seasonCycle,
      maxClassicCap,
      classicScale
    );
    const classicHeight = estimateClassicHeightForScore(classicScore, hash01(idx * 11 + seasonBucket));
    const classicBestCombo = estimateClassicBestCombo(
      classicScore,
      classicHeight,
      hash01(idx * 15 + seasonBucket * 3)
    );
    const classicBiome: BiomeId =
      classicHeight >= 120 ? 'crimson' : classicHeight >= 50 ? 'moonlit' : 'dusk';

    // Independent Kilat Puncak (Rush) time: STRICTLY MONOTONIC cumulative MIN inside the Friday season!
    // Once a player sets 15.11s, their time either stays at 15.11s or sharpens slightly — never slows down!
    const rushTimeMs = computeBotSeasonRushMs(
      idx,
      seasonBucket,
      seasonCycle,
      minRushCap,
      maxRushCap
    );
    const rushBestCombo = estimateRushBestCombo(rushTimeMs, hash01(idx * 19 + seasonBucket));

    // Independent Account Level progression: gentle weekly growth up to GM-configured maxLevel (default 25)
    const lRoll = hash01(idx * 179 + 59);
    const rawBaseLevel =
      lRoll > 0.94
        ? 16 + Math.floor(hash01(idx * 103 + 3) * 4)
        : lRoll > 0.75
          ? 11 + Math.floor(hash01(idx * 107 + 7) * 5)
          : lRoll > 0.42
            ? 6 + Math.floor(hash01(idx * 109 + 11) * 5)
            : 2 + Math.floor(hash01(idx * 113 + 13) * 4);
    const baseLevel = Math.round(rawBaseLevel * levelScale);
    const elapsedWeeks = elapsedDays / 7;
    const slowLevelGain = Math.floor(Math.min(7 * levelScale, elapsedWeeks * (0.35 + hash01(idx * 23) * 0.5) * levelScale));
    const level = Math.max(2, Math.min(maxLevelCap, baseLevel + slowLevelGain));
    const expRatio = 0.08 + hash01(idx * 157 + cycleBucket * 3) * 0.82;
    const accountExp = computeExpForLevel(level, expRatio);

    // Deterministic varied guild assignment (181 assigned across 14 guilds, 30 solo unguilded)
    const assignment = BOT_GUILD_ASSIGNMENTS[idx];

    // Realistic mixed online / recently-offline state (changes softly every ~10 minutes)
    const tenMinBucket = Math.floor(nowMs / 600_000);
    const onlineRoll = hash01(idx * 227 + tenMinBucket * 11);
    const isOnline = onlineRoll < 0.56;
    const lastSeenAtMs = isOnline
      ? nowMs - Math.floor(hash01(idx * 31 + tenMinBucket) * 50_000)
      : nowMs - Math.floor((6 + hash01(idx * 43 + tenMinBucket) * 240) * 60_000);

    const duelSkill = getDuelSkillForTrophies(trophies, hash01(idx * 47 + 23));

    // Realistic join date spread across Dec 23–29, 2026 (veterans lean earlier near launch day)
    const maxJoinSpanDays = level >= 15 ? 3 : level >= 10 ? 5 : 7;
    const rawOffsetMs = Math.floor(
      hash01(idx * 307 + 71) * maxJoinSpanDays * DAY_MS +
        hash01(idx * 311 + 83) * 18 * 60 * 60 * 1000
    );
    const maxAllowedJoinMs = Math.max(
      BOT_LAUNCH_DATE_MS,
      Math.min(Date.UTC(2026, 11, 29, 22, 0, 0), nowMs - 2 * 60 * 60 * 1000)
    );
    const joinedAtMs = Math.min(maxAllowedJoinMs, BOT_LAUNCH_DATE_MS + rawOffsetMs);

    return {
      uid,
      username,
      skin,
      altSkins: skins.alts,
      trophies,
      title: getTitleRank(trophies, false, null).label,
      classicScore,
      classicHeight,
      classicBestCombo,
      classicBiome,
      rushTimeMs,
      rushBestCombo,
      level,
      accountExp,
      duelSkill,
      bio: '',
      joinedAtMs,
      guildId: assignment ? assignment.guild.id : null,
      guildName: assignment ? assignment.guild.name : null,
      guildTag: assignment ? assignment.guild.tag : null,
      guildRole: assignment ? assignment.role : null,
      isOnline,
      lastSeenAtMs,
      topBestRank: seasonHistory[idx].topBestRank,
      top10Count: seasonHistory[idx].top10Count,
      top10ClassicCount: seasonHistory[idx].top10ClassicCount,
      top10RushCount: seasonHistory[idx].top10RushCount,
      lastSeasonLabel: seasonHistory[idx].lastSeasonLabel,
      topClassicBestRank: seasonHistory[idx].topClassicBestRank,
      topClassicBestScore: seasonHistory[idx].topClassicBestScore,
      topClassicBestHeight: seasonHistory[idx].topClassicBestHeight,
      topClassicBestCombo: seasonHistory[idx].topClassicBestCombo,
      topClassicBestDate: seasonHistory[idx].topClassicBestDate,
      topRushBestRank: seasonHistory[idx].topRushBestRank,
      topRushBestTimeMs: seasonHistory[idx].topRushBestTimeMs,
      topRushBestCombo: seasonHistory[idx].topRushBestCombo,
      topRushBestDate: seasonHistory[idx].topRushBestDate,
      allTimeClassicScore: Math.max(seasonHistory[idx].bestClassicScore, classicScore),
      allTimeClassicHeight:
        seasonHistory[idx].bestClassicScore > classicScore
          ? seasonHistory[idx].bestClassicHeight
          : classicHeight,
      allTimeClassicCombo:
        seasonHistory[idx].bestClassicScore > classicScore
          ? seasonHistory[idx].bestClassicCombo
          : classicBestCombo,
      allTimeRushTimeMs: Math.min(seasonHistory[idx].bestRushTimeMs, rushTimeMs),
      seedIndex: idx,
    };
  });
}

// Default static snapshot export for backwards compatibility in tests & quick lookups
export const BOT_ROSTER: BotProfile[] = buildDynamicBotRoster(PROGRESSION_EPOCH_MS + 10 * DAY_MS);

export function clampBotCount(raw: unknown): number {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n)) return DEFAULT_BOT_CONFIG.count;
  return Math.max(MIN_BOT_COUNT, Math.min(MAX_BOT_COUNT, n));
}

export function clampBotMaxClassicScore(raw: unknown): number {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n)) return DEFAULT_BOT_MAX_CLASSIC;
  return Math.max(500, Math.min(50000, n));
}

export function clampBotMinRushTimeMs(raw: unknown): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return DEFAULT_BOT_MIN_RUSH_MS;
  return Math.max(10000, Math.min(60000, n));
}

export function clampBotMaxLevel(raw: unknown): number {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n)) return DEFAULT_BOT_MAX_LEVEL;
  return Math.max(5, Math.min(100, n));
}

export function clampBotMaxTrophies(raw: unknown): number {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n)) return DEFAULT_BOT_MAX_TROPHIES;
  return Math.max(100, Math.min(5000, n));
}

export function clampBotMaxGuildLevel(raw: unknown): number {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n)) return DEFAULT_BOT_MAX_GUILD_LEVEL;
  return Math.max(2, Math.min(25, n));
}

export function computeMaxGuildExpForLevel(maxGuildLevel: number): number {
  const safeLv = clampBotMaxGuildLevel(maxGuildLevel);
  if (safeLv === DEFAULT_BOT_MAX_GUILD_LEVEL) return 3650;
  let total = 0;
  for (let lv = 1; lv <= safeLv; lv++) {
    total += expRequiredForGuildLevel(lv);
  }
  return Math.max(760, total - 1);
}

export function normalizeBotConfig(raw: unknown): BotConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_BOT_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  return {
    enabled: Boolean(obj.enabled),
    count: clampBotCount(obj.count),
    maxClassicScore: clampBotMaxClassicScore(obj.maxClassicScore),
    minRushTimeMs: clampBotMinRushTimeMs(obj.minRushTimeMs),
    maxLevel: clampBotMaxLevel(obj.maxLevel),
    maxTrophies: clampBotMaxTrophies(obj.maxTrophies),
    maxGuildLevel: clampBotMaxGuildLevel(obj.maxGuildLevel),
  };
}

export function isBotUid(uid?: string | null): boolean {
  return typeof uid === 'string' && uid.startsWith('bot_');
}

export function isBotGuildId(guildId?: string | null): boolean {
  return typeof guildId === 'string' && guildId.startsWith('botguild_');
}

export function findBotByUid(
  uid?: string | null,
  nowMs = Date.now(),
  config?: BotConfig | null
): BotProfile | null {
  if (!uid || !isBotUid(uid)) return null;
  const roster = buildDynamicBotRoster(nowMs, config);
  return roster.find((b) => b.uid === uid) ?? null;
}

/**
 * Selects up to `config.count` active players from the 211-bot pool.
 */
export function getActiveBots(config?: BotConfig | null, nowMs = Date.now()): BotProfile[] {
  if (!config || !config.enabled) return [];
  const count = clampBotCount(config.count);
  if (count <= 0) return [];
  const roster = buildDynamicBotRoster(nowMs, config);
  return [...roster]
    .sort((a, b) => b.classicScore - a.classicScore || a.seedIndex - b.seedIndex)
    .slice(0, count);
}

/**
 * Always scores ALL 211 bots, sorts by Bayangan score descending, and returns top `count`.
 * Prevents top leaders from randomly vanishing or dropping mid-season while lower players catch up!
 */
export function getBotClassicEntries(config?: BotConfig | null, nowMs = Date.now()): LeaderboardEntry[] {
  if (!config || !config.enabled) return [];
  const count = clampBotCount(config.count);
  if (count <= 0) return [];
  const top = [...buildDynamicBotRoster(nowMs, config)]
    .sort((a, b) => b.classicScore - a.classicScore || b.classicHeight - a.classicHeight || a.seedIndex - b.seedIndex)
    .slice(0, count);
  return top.map((b, idx) => ({
    id: `bot_classic_${b.uid}`,
    uid: b.uid,
    name: b.username,
    score: b.classicScore,
    height: b.classicHeight,
    bestCombo: b.classicBestCombo,
    biome: b.classicBiome,
    title: b.title,
    trophies: b.trophies,
    specialTitle: null,
    isGameMaster: false,
    nickStyle: null,
    createdAt: nowMs - (idx + 1) * 1_800_000,
  }));
}

/**
 * Always scores ALL 211 bots, sorts by Kilat Puncak fastest time ascending, and returns top `count`.
 */
export function getBotRushEntries(config?: BotConfig | null, nowMs = Date.now()): RushLeaderboardEntry[] {
  if (!config || !config.enabled) return [];
  const count = clampBotCount(config.count);
  if (count <= 0) return [];
  const top = [...buildDynamicBotRoster(nowMs, config)]
    .sort((a, b) => a.rushTimeMs - b.rushTimeMs || b.rushBestCombo - a.rushBestCombo || a.seedIndex - b.seedIndex)
    .slice(0, count);
  return top.map((b, idx) => ({
    id: `bot_rush_${b.uid}`,
    uid: b.uid,
    name: b.username,
    timeMs: b.rushTimeMs,
    height: 80,
    bestCombo: b.rushBestCombo,
    title: b.title,
    trophies: b.trophies,
    specialTitle: null,
    isGameMaster: false,
    nickStyle: null,
    createdAt: nowMs - (idx + 1) * 1_800_000,
  }));
}

/**
 * Always scores ALL 211 bots, sorts by Account EXP descending, and returns top `count`.
 */
export function getBotLevelEntries(config?: BotConfig | null, nowMs = Date.now()): LevelLeaderboardEntry[] {
  if (!config || !config.enabled) return [];
  const count = clampBotCount(config.count);
  if (count <= 0) return [];
  const top = [...buildDynamicBotRoster(nowMs, config)]
    .sort((a, b) => b.accountExp - a.accountExp || b.level - a.level || a.seedIndex - b.seedIndex)
    .slice(0, count);
  return top.map((b, idx) => ({
    id: `bot_level_${b.uid}`,
    uid: b.uid,
    name: b.username,
    accountExp: b.accountExp,
    level: b.level,
    title: b.title,
    trophies: b.trophies,
    specialTitle: null,
    isGameMaster: false,
    nickStyle: null,
    updatedAt: nowMs - (idx + 1) * 1_200_000,
  }));
}

/**
 * Always scores ALL 211 bots, sorts by Trophies descending, and returns top `count`.
 */
export function getBotTrophyEntries(config?: BotConfig | null, nowMs = Date.now()): TrophyLeaderboardEntry[] {
  if (!config || !config.enabled) return [];
  const count = clampBotCount(config.count);
  if (count <= 0) return [];
  const top = [...buildDynamicBotRoster(nowMs, config)]
    .sort((a, b) => b.trophies - a.trophies || a.seedIndex - b.seedIndex)
    .slice(0, count);
  return top.map((b, idx) => ({
    id: `bot_trophy_${b.uid}`,
    uid: b.uid,
    name: b.username,
    trophies: b.trophies,
    title: b.title,
    specialTitle: null,
    isGameMaster: false,
    nickStyle: null,
    updatedAt: nowMs - (idx + 1) * 1_500_000,
  }));
}

/**
 * Returns 14 virtual bot guilds with varied member counts (6..22/25), emblem logos,
 * random 5-char tags, and slowly progressing EXP/wins/losses capped by GM's maxGuildLevel. Never touches Firestore!
 */
export function getBotGuilds(config?: BotConfig | null, nowMs = Date.now()): BotGuildSnapshot[] {
  if (!config || !config.enabled) return [];
  const elapsedDays = Math.max(0, (nowMs - PROGRESSION_EPOCH_MS) / DAY_MS);
  const roster = buildDynamicBotRoster(nowMs, config);
  const maxGuildLv = clampBotMaxGuildLevel(config.maxGuildLevel);
  const maxGuildExp = computeMaxGuildExpForLevel(maxGuildLv);
  const guildScale = maxGuildLv > DEFAULT_BOT_MAX_GUILD_LEVEL ? maxGuildExp / 3650 : 1;

  return BOT_GUILDS_SEED.map((g, gIdx) => {
    const members = roster
      .filter((b) => b.guildId === g.id)
      .sort((a, b) => {
        const order = (r: GuildRole | null) => (r === 'leader' ? 0 : r === 'co_leader' ? 1 : 2);
        return order(a.guildRole) - order(b.guildRole) || b.trophies - a.trophies;
      });
    const leader = members[0];
    const coLeaders = members.filter((m) => m.guildRole === 'co_leader');
    const elapsedWeeks = elapsedDays / 7;
    const weeklyExpGain = Math.round(g.dailyExpGain * 1.6 * guildScale);
    const minExp = Math.min(760, maxGuildExp);
    const exp = Math.max(
      minExp,
      Math.min(maxGuildExp, Math.round(g.baseExp * guildScale + elapsedWeeks * weeklyExpGain))
    );
    const wins = g.baseWins + Math.floor(elapsedDays * (0.18 + (gIdx % 3) * 0.05));
    const losses = g.baseLosses + Math.floor(elapsedDays * (0.1 + ((gIdx + 1) % 3) * 0.04));

    return {
      guildId: g.id,
      name: g.name,
      tag: g.tag,
      description: g.description,
      logoDataUrl: g.logoDataUrl,
      joinMode: g.joinMode,
      minTrophies: g.minTrophies,
      minLevel: g.minLevel,
      exp,
      wins,
      losses,
      memberCount: Math.min(25, members.length),
      leaderUid: leader?.uid ?? `bot_leader_${g.tag.toLowerCase()}`,
      coLeaderUids: coLeaders.map((m) => m.uid),
      memberUids: members.map((m) => m.uid),
      members: members.map((m) => ({
        uid: m.uid,
        name: m.username,
        role: m.guildRole ?? 'member',
        trophies: m.trophies,
        level: m.level,
      })),
      createdAtMs: PROGRESSION_EPOCH_MS - (gIdx + 3) * 5 * DAY_MS,
    };
  });
}

export function findBotGuildById(
  guildId?: string | null,
  nowMs = Date.now(),
  config?: BotConfig | null
): BotGuildSnapshot | null {
  if (!guildId || !isBotGuildId(guildId)) return null;
  const all = getBotGuilds({ ...DEFAULT_BOT_CONFIG, ...(config ?? {}), enabled: true, count: MAX_BOT_COUNT }, nowMs);
  return all.find((g) => g.guildId === guildId) ?? null;
}

/**
 * Deterministic gentle online count bonus for active bots (0 when disabled).
 */
export function getBotOnlineCount(config?: BotConfig | null, nowMs = Date.now()): number {
  if (!config || !config.enabled) return 0;
  const count = clampBotCount(config.count);
  if (count <= 0) return 0;
  const wave = Math.sin(nowMs / 180_000);
  const ratio = 0.65 + wave * 0.15;
  return Math.max(1, Math.min(count, Math.round(count * ratio)));
}

/**
 * Abstract, unpredictable Duel Kembar bot matchmaking wait roll.
 * Sometimes matches in 5s, 7s, 8s, 10s, 12s, or 15s, and ~18% of the time times out
 * so it feels like a real matchmaking queue (real humans still connect immediately!).
 */
export function rollDuelBotWait(rng: () => number = Math.random): {
  outcome: 'match' | 'timeout';
  delayMs: number;
} {
  const r = rng();
  if (r < 0.18) {
    const timeoutChoices = [13500, 15000, 16500, 18000];
    const delayMs = timeoutChoices[Math.floor(rng() * timeoutChoices.length) % timeoutChoices.length];
    return { outcome: 'timeout', delayMs };
  }
  const waitBuckets = [5200, 6800, 7900, 9400, 10800, 12400, 14900];
  const base = waitBuckets[Math.floor(rng() * waitBuckets.length) % waitBuckets.length];
  const jitter = Math.floor((rng() - 0.5) * 900);
  return { outcome: 'match', delayMs: Math.max(4500, base + jitter) };
}

/**
 * Pick a Duel Kembar bot opponent from the full 211-pool with varied skill across tiers.
 * Mostly pairs near the player's tier, occasionally throws an easier or tougher challenger!
 */
export function pickDuelBot(
  config: BotConfig | null | undefined,
  playerTrophies: number,
  rng: () => number = Math.random,
  nowMs = Date.now()
): BotProfile {
  const roster = buildDynamicBotRoster(nowMs, config);
  const pool = config?.enabled ? roster : roster.slice(0, 32);
  const surprise = rng();

  let list: BotProfile[];
  if (surprise < 0.2) {
    list = pool.filter((b) => b.trophies <= Math.max(99, playerTrophies - 20));
  } else if (surprise > 0.85) {
    list = pool.filter((b) => b.trophies >= Math.min(340, playerTrophies + 60));
  } else {
    list = pool.filter((b) => Math.abs(b.trophies - playerTrophies) <= 220);
  }
  const candidates = list.length >= 4 ? list : pool;
  const idx = Math.floor(rng() * candidates.length) % candidates.length;
  return candidates[Math.max(0, idx)];
}

export interface BotDuelState {
  height: number;
  side: Side;
  hits: number;
  stunRemaining: number;
  nextActionTimer: number;
  finished: boolean;
  branches: Array<'left' | 'right' | 'none'>;
  skill: number;
}

export function createBotDuelState(seed: number, summitHeight: number, skill: number): BotDuelState {
  const safeSkill = Math.max(0.35, Math.min(0.92, skill));
  const rng = createSeededRng(seed);
  const full = createInitialGameState('playing', rng, 'duel', summitHeight);
  let nextId = full.nextSegmentId;
  while (full.segments[full.segments.length - 1].index < summitHeight + 16) {
    const last = full.segments[full.segments.length - 1];
    full.segments.push(generateNextSegment(nextId++, last.index + 1, last.branch, rng, summitHeight, 'duel'));
  }
  const branches = full.segments.map((s) => s.branch);
  return {
    height: 0,
    side: 'left',
    hits: 0,
    stunRemaining: 0,
    nextActionTimer: 0.24 + (1 - safeSkill) * 0.28,
    finished: false,
    branches,
    skill: safeSkill,
  };
}

export interface BotDuelStepResult {
  nextState: BotDuelState;
  climbed: boolean;
  hitBranch: boolean;
  reachedSummit: boolean;
  prevSide: Side;
}

/**
 * Pure tier-scaled human-like Duel Kembar AI step function.
 * Lower skill bots climb noticeably slower & make more mistakes; high skill bots are sharper yet fair.
 */
export function stepBotDuel(
  state: BotDuelState,
  dt: number,
  summitHeight: number,
  rng: () => number = Math.random
): BotDuelStepResult {
  if (state.finished) {
    return { nextState: state, climbed: false, hitBranch: false, reachedSummit: false, prevSide: state.side };
  }

  let stunRemaining = state.stunRemaining;
  if (stunRemaining > 0) {
    stunRemaining = Math.max(0, stunRemaining - dt);
    return {
      nextState: { ...state, stunRemaining },
      climbed: false,
      hitBranch: false,
      reachedSummit: false,
      prevSide: state.side,
    };
  }

  const nextActionTimer = state.nextActionTimer - dt;
  if (nextActionTimer > 0) {
    return {
      nextState: { ...state, nextActionTimer },
      climbed: false,
      hitBranch: false,
      reachedSummit: false,
      prevSide: state.side,
    };
  }

  const baseInterval = 0.39 - state.skill * 0.24;
  const jitter = (rng() - 0.35) * (0.17 - state.skill * 0.06);
  const scheduled = Math.max(0.155, baseInterval + jitter);

  const nextBranch = state.branches[state.height + 1] ?? 'none';
  const prevSide = state.side;

  const mistakeChance = Math.max(0.02, 0.145 - state.skill * 0.137);
  const makesMistake = nextBranch !== 'none' && rng() < mistakeChance;

  if (makesMistake) {
    return {
      nextState: {
        ...state,
        side: nextBranch,
        hits: state.hits + 1,
        stunRemaining: DUEL_STUN_SECONDS,
        nextActionTimer: 0.2 + rng() * 0.18,
      },
      climbed: false,
      hitBranch: true,
      reachedSummit: false,
      prevSide,
    };
  }

  const targetSide: Side =
    nextBranch === 'left'
      ? 'right'
      : nextBranch === 'right'
        ? 'left'
        : prevSide;

  const nextHeight = state.height + 1;
  const reachedSummit = nextHeight >= summitHeight;

  return {
    nextState: {
      ...state,
      height: nextHeight,
      side: targetSide,
      nextActionTimer: scheduled,
      finished: reachedSummit,
    },
    climbed: true,
    hitBranch: false,
    reachedSummit,
    prevSide,
  };
}
