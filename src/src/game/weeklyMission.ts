// Weekly Mission (resets every Friday 15:00 WIB) — pure types, sanitizer & progress helpers

import { getCurrentSeasonKey, getNextFridayResetMs } from './seasons';

export type WeeklyMissionType = 'total_meters' | 'ranked_win_streak' | 'rush_target_time';
export type WeeklyMissionRewardItemType = 'none' | 'skin' | 'wallpaper' | 'nick_style' | 'emote';

export interface WeeklyMissionConfig {
  enabled: boolean;
  title: string;
  type: WeeklyMissionType;
  /**
   * total_meters: cumulative height in meters (e.g. 10000)
   * ranked_win_streak: consecutive public Duel Kembar wins (e.g. 3)
   * rush_target_time: finish Kilat mode within <= targetValue seconds (e.g. 22)
   */
  targetValue: number;
  /** Clamped 0..2000 to stay within Firestore Owner accountExp single-write cap. */
  rewardExp: number;
  rewardSouls: number;
  rewardItemType: WeeklyMissionRewardItemType;
  rewardItemId: string | null;
}

export interface WeeklyMissionProgress {
  seasonKey: string;
  missionSignature: string;
  totalMeters: number;
  currentStreak: number;
  bestStreak: number;
  bestRushMs: number | null;
  claimed: boolean;
  updatedAtMs: number;
}

export const WEEKLY_MISSION_MAX_EXP = 2000;

export const WEEKLY_MISSION_TYPE_LABELS: Record<WeeklyMissionType, string> = {
  total_meters: 'Akumulasi Meter Panjat',
  ranked_win_streak: 'Win Streak Mode Rank',
  rush_target_time: 'Tamat Kilat ≤ Detik',
};

export const WEEKLY_MISSION_REWARD_ITEM_LABELS: Record<WeeklyMissionRewardItemType, string> = {
  none: 'Tanpa Item Bonus',
  skin: 'Skin Ninja',
  wallpaper: 'Wallpaper Profil',
  nick_style: 'Gaya Nick',
  emote: 'Emote',
};

export const DEFAULT_WEEKLY_MISSION: WeeklyMissionConfig = {
  enabled: true,
  title: 'Panjat 10.000m Mingguan',
  type: 'total_meters',
  targetValue: 10000,
  rewardExp: 600,
  rewardSouls: 40,
  rewardItemType: 'none',
  rewardItemId: null,
};

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeItemId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().slice(0, 64);
  if (!clean || !/^[a-zA-Z0-9_\-]+$/.test(clean)) return null;
  return clean;
}

export function sanitizeWeeklyMissionConfig(raw?: Partial<WeeklyMissionConfig> | null): WeeklyMissionConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_WEEKLY_MISSION };
  }
  const typeRaw = String(raw.type || DEFAULT_WEEKLY_MISSION.type);
  const type: WeeklyMissionType =
    typeRaw === 'ranked_win_streak' || typeRaw === 'rush_target_time' || typeRaw === 'total_meters'
      ? typeRaw
      : 'total_meters';

  const defaultTarget =
    type === 'total_meters' ? 10000 : type === 'ranked_win_streak' ? 3 : 22;
  const targetValue =
    type === 'total_meters'
      ? clampInt(raw.targetValue, 100, 500000, defaultTarget)
      : type === 'ranked_win_streak'
        ? clampInt(raw.targetValue, 1, 50, defaultTarget)
        : clampInt(raw.targetValue, 5, 120, defaultTarget);

  const rewardItemTypeRaw = String(raw.rewardItemType || 'none');
  const rewardItemType: WeeklyMissionRewardItemType =
    rewardItemTypeRaw === 'skin' ||
    rewardItemTypeRaw === 'wallpaper' ||
    rewardItemTypeRaw === 'nick_style' ||
    rewardItemTypeRaw === 'emote'
      ? rewardItemTypeRaw
      : 'none';

  const parsedItemId = rewardItemType === 'none' ? null : safeItemId(raw.rewardItemId);
  const finalItemType: WeeklyMissionRewardItemType = parsedItemId ? rewardItemType : 'none';

  const rawTitle = typeof raw.title === 'string' ? raw.title.replace(/\s+/g, ' ').trim() : '';
  const defaultTitle =
    type === 'total_meters'
      ? `Panjat ${targetValue.toLocaleString('id-ID')}m Mingguan`
      : type === 'ranked_win_streak'
        ? `Menang ${targetValue}× Win Streak Rank`
        : `Tamat Kilat ≤ ${targetValue} Detik`;

  return {
    enabled: raw.enabled !== false,
    title: (rawTitle || defaultTitle).slice(0, 48),
    type,
    targetValue,
    rewardExp: clampInt(raw.rewardExp, 0, WEEKLY_MISSION_MAX_EXP, DEFAULT_WEEKLY_MISSION.rewardExp),
    rewardSouls: clampInt(raw.rewardSouls, 0, 10000, DEFAULT_WEEKLY_MISSION.rewardSouls),
    rewardItemType: finalItemType,
    rewardItemId: parsedItemId,
  };
}

export function getWeeklyMissionSignature(cfg: WeeklyMissionConfig): string {
  return `${cfg.type}:${cfg.targetValue}`;
}

export function createEmptyWeeklyProgress(
  seasonKey: string,
  cfg: WeeklyMissionConfig,
  nowMs = Date.now()
): WeeklyMissionProgress {
  return {
    seasonKey,
    missionSignature: getWeeklyMissionSignature(cfg),
    totalMeters: 0,
    currentStreak: 0,
    bestStreak: 0,
    bestRushMs: null,
    claimed: false,
    updatedAtMs: nowMs,
  };
}

export function normalizeWeeklyProgress(
  raw: unknown,
  seasonKey: string,
  cfg: WeeklyMissionConfig,
  nowMs = Date.now()
): WeeklyMissionProgress {
  const sig = getWeeklyMissionSignature(cfg);
  if (!raw || typeof raw !== 'object') {
    return createEmptyWeeklyProgress(seasonKey, cfg, nowMs);
  }
  const obj = raw as Record<string, unknown>;
  if (obj.seasonKey !== seasonKey || obj.missionSignature !== sig) {
    return createEmptyWeeklyProgress(seasonKey, cfg, nowMs);
  }
  const bestRushRaw = Number(obj.bestRushMs);
  return {
    seasonKey,
    missionSignature: sig,
    totalMeters: Math.max(0, Math.floor(Number(obj.totalMeters) || 0)),
    currentStreak: Math.max(0, Math.floor(Number(obj.currentStreak) || 0)),
    bestStreak: Math.max(0, Math.floor(Number(obj.bestStreak) || 0)),
    bestRushMs:
      obj.bestRushMs !== null && obj.bestRushMs !== undefined && Number.isFinite(bestRushRaw) && bestRushRaw > 0
        ? Math.floor(bestRushRaw)
        : null,
    claimed: Boolean(obj.claimed),
    updatedAtMs: Number(obj.updatedAtMs) || nowMs,
  };
}

export function recordWeeklySoloRun(
  existing: WeeklyMissionProgress | null,
  cfg: WeeklyMissionConfig,
  seasonKey: string,
  run: { mode: 'classic' | 'rush'; height: number; timeMs: number; outcome: 'victory' | 'gameover' },
  nowMs = Date.now()
): WeeklyMissionProgress {
  const cur = normalizeWeeklyProgress(existing, seasonKey, cfg, nowMs);
  if (!cfg.enabled || cur.claimed) return cur;

  const addedMeters = Math.max(0, Math.floor(Number(run.height) || 0));
  const nextTotalMeters = cur.totalMeters + addedMeters;

  let nextBestRushMs = cur.bestRushMs;
  if (run.mode === 'rush' && run.outcome === 'victory' && run.timeMs >= 1000) {
    if (nextBestRushMs === null || run.timeMs < nextBestRushMs) {
      nextBestRushMs = Math.floor(run.timeMs);
    }
  }

  return {
    ...cur,
    totalMeters: nextTotalMeters,
    bestRushMs: nextBestRushMs,
    updatedAtMs: nowMs,
  };
}

export function recordWeeklyRankedDuel(
  existing: WeeklyMissionProgress | null,
  cfg: WeeklyMissionConfig,
  seasonKey: string,
  won: boolean,
  nowMs = Date.now()
): WeeklyMissionProgress {
  const cur = normalizeWeeklyProgress(existing, seasonKey, cfg, nowMs);
  if (!cfg.enabled || cur.claimed) return cur;

  const nextStreak = won ? cur.currentStreak + 1 : 0;
  const nextBestStreak = Math.max(cur.bestStreak, nextStreak);
  return {
    ...cur,
    currentStreak: nextStreak,
    bestStreak: nextBestStreak,
    updatedAtMs: nowMs,
  };
}

export function evaluateWeeklyMission(
  progress: WeeklyMissionProgress,
  cfg: WeeklyMissionConfig
): {
  current: number;
  target: number;
  pct: number;
  completed: boolean;
  progressLabel: string;
  description: string;
} {
  if (cfg.type === 'total_meters') {
    const current = Math.min(cfg.targetValue, Math.max(0, Math.floor(progress.totalMeters)));
    const pct = Math.min(100, Math.round((current / Math.max(1, cfg.targetValue)) * 100));
    const completed = progress.totalMeters >= cfg.targetValue;
    return {
      current,
      target: cfg.targetValue,
      pct,
      completed,
      progressLabel: `${progress.totalMeters.toLocaleString('id-ID')} / ${cfg.targetValue.toLocaleString('id-ID')} m`,
      description: `Kumpulkan total ketinggian ${cfg.targetValue.toLocaleString('id-ID')}m dari beberapa kali main (Bayangan & Kilat).`,
    };
  }
  if (cfg.type === 'ranked_win_streak') {
    const current = Math.min(cfg.targetValue, Math.max(0, Math.floor(progress.bestStreak)));
    const pct = Math.min(100, Math.round((current / Math.max(1, cfg.targetValue)) * 100));
    const completed = progress.bestStreak >= cfg.targetValue;
    return {
      current,
      target: cfg.targetValue,
      pct,
      completed,
      progressLabel: `Streak terbaik ${progress.bestStreak} / ${cfg.targetValue} (berjalan: ${progress.currentStreak})`,
      description: `Menangkan ${cfg.targetValue} pertandingan Mode Rank (Duel Kembar publik) berturut-turut tanpa kalah.`,
    };
  }
  const targetMs = cfg.targetValue * 1000;
  const completed = progress.bestRushMs !== null && progress.bestRushMs <= targetMs;
  const bestSec = progress.bestRushMs !== null ? (progress.bestRushMs / 1000).toFixed(2) : null;
  const pct = completed
    ? 100
    : progress.bestRushMs !== null
      ? Math.max(8, Math.min(96, Math.round((targetMs / progress.bestRushMs) * 100)))
      : 0;
  return {
    current: completed ? 1 : 0,
    target: 1,
    pct,
    completed,
    progressLabel: bestSec
      ? `Rekor minggu ini: ${bestSec}d · Target ≤ ${cfg.targetValue}d`
      : `Belum tamat · Target ≤ ${cfg.targetValue}d`,
    description: `Selesaikan puncak Mode Kilat dalam waktu ${cfg.targetValue} detik atau lebih cepat.`,
  };
}

export function getNextWeeklyResetInfo(nowMs = Date.now()): {
  seasonKey: string;
  resetAtMs: number;
  remainingMs: number;
} {
  const seasonKey = getCurrentSeasonKey(nowMs);
  const resetAtMs = getNextFridayResetMs(nowMs);
  return {
    seasonKey,
    resetAtMs,
    remainingMs: Math.max(0, resetAtMs - nowMs),
  };
}

const WEEKLY_STORAGE_PREFIX = 'kage_weekly_mission_v1_';

export function loadWeeklyProgressLocal(
  uid: string,
  seasonKey: string,
  cfg: WeeklyMissionConfig,
  nowMs = Date.now()
): WeeklyMissionProgress {
  if (typeof window === 'undefined' || !uid) {
    return createEmptyWeeklyProgress(seasonKey, cfg, nowMs);
  }
  try {
    const raw = window.localStorage.getItem(`${WEEKLY_STORAGE_PREFIX}${uid}`);
    if (!raw) return createEmptyWeeklyProgress(seasonKey, cfg, nowMs);
    return normalizeWeeklyProgress(JSON.parse(raw), seasonKey, cfg, nowMs);
  } catch {
    return createEmptyWeeklyProgress(seasonKey, cfg, nowMs);
  }
}

export function saveWeeklyProgressLocal(uid: string, progress: WeeklyMissionProgress): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(`${WEEKLY_STORAGE_PREFIX}${uid}`, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}
