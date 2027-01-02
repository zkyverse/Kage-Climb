// Weekly Top 10 Season Reset (Friday 15:00 WIB) & Balanced Reward Table

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export interface SeasonReward {
  rank: number;
  trophies: number;
  coins: number;
  crystals: number;
  exp: number;
}

export interface SeasonArchiveWinner {
  uid: string;
  name: string;
  rank: number;
  value: number; // score for classic, timeMs for rush
  mode: 'classic' | 'rush';
  height?: number | null;
  bestCombo?: number | null;
  trophiesAwarded: number;
  coinsAwarded: number;
  crystalsAwarded: number;
  expAwarded?: number;
}

export interface SeasonArchiveDoc {
  seasonKey: string;
  label: string;
  resetAtMs: number;
  classicWinners: SeasonArchiveWinner[];
  rushWinners: SeasonArchiveWinner[];
}

export interface SeasonClaimDoc {
  id: string;
  seasonKey: string;
  seasonLabel: string;
  uid: string;
  mode: 'classic' | 'rush';
  rank: number;
  trophies: number;
  coins: number;
  crystals: number;
  exp: number;
  value?: number; // Classic score or Rush timeMs for permanent seasonal record
  claimed: boolean;
  createdAtMs: number;
}

/**
 * Returns the UTC timestamp of the most recent Friday 15:00 WIB <= nowMs.
 */
export function getLatestFridayResetMs(nowMs: number): number {
  const shifted = new Date(nowMs + WIB_OFFSET_MS);
  const dow = shifted.getUTCDay(); // 0=Sun .. 5=Fri .. 6=Sat
  const hour = shifted.getUTCHours();
  const min = shifted.getUTCMinutes();
  const sec = shifted.getUTCSeconds();
  const ms = shifted.getUTCMilliseconds();
  const msIntoDay = ((hour * 60 + min) * 60 + sec) * 1000 + ms;
  const startOfWibDayUtc = nowMs - msIntoDay;

  let daysSinceFriday = (dow - 5 + 7) % 7;
  if (daysSinceFriday === 0 && hour < 15) {
    daysSinceFriday = 7;
  }
  return startOfWibDayUtc - daysSinceFriday * DAY_MS + 15 * HOUR_MS;
}

export function getNextFridayResetMs(nowMs: number): number {
  return getLatestFridayResetMs(nowMs) + 7 * DAY_MS;
}

/**
 * Stable season key anchored to the most recent Friday 15:00 WIB reset.
 * Example: "S20261225"
 */
export function getCurrentSeasonKey(nowMs: number = Date.now()): string {
  const resetMs = getLatestFridayResetMs(nowMs);
  const shifted = new Date(resetMs + WIB_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `S${y}${m}${d}`;
}

export function getSeasonLabel(nowMs: number = Date.now()): string {
  const resetMs = getLatestFridayResetMs(nowMs);
  const shifted = new Date(resetMs + WIB_OFFSET_MS);
  const d = shifted.getUTCDate();
  const m = MONTHS_ID[shifted.getUTCMonth()] || 'Jan';
  const y = shifted.getUTCFullYear();
  return `Musim ${d} ${m} ${y}`;
}

export function formatSeasonDateShort(labelOrDate?: string | null): string {
  if (!labelOrDate) return '';
  return labelOrDate.replace(/^Musim\s+/i, '').trim();
}

/**
 * Returns true if a new seasonal placement beats the player's stored best placement:
 * - No previous record
 * - Strictly better rank (smaller rank number, e.g. #1 beats #3)
 * - Same rank with a better value (higher Classic score, or faster/lower Rush timeMs)
 */
export function shouldReplaceSeasonalRecord(params: {
  mode: 'classic' | 'rush';
  prevRank: number | null | undefined;
  prevValue: number | null | undefined;
  newRank: number;
  newValue: number | null | undefined;
}): boolean {
  const { mode, prevRank, prevValue, newRank, newValue } = params;
  if (!Number.isFinite(newRank) || newRank < 1) return false;
  if (prevRank === null || prevRank === undefined || !Number.isFinite(prevRank) || prevRank < 1) {
    return true;
  }
  if (newRank < prevRank) return true;
  if (newRank > prevRank) return false;
  if (newValue === null || newValue === undefined || !Number.isFinite(newValue) || newValue <= 0) {
    return false;
  }
  if (prevValue === null || prevValue === undefined || !Number.isFinite(prevValue) || prevValue <= 0) {
    return true;
  }
  return mode === 'classic' ? newValue > prevValue : newValue < prevValue;
}

export function isSeasonResetDue(
  nowMs: number,
  lastResetSeasonKey?: string | null
): boolean {
  const currentKey = getCurrentSeasonKey(nowMs);
  if (!lastResetSeasonKey) return true;
  return lastResetSeasonKey !== currentKey;
}

export interface DerivedSeasonalHistory {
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
  bestClassicScore: number | null;
  bestRushTimeMs: number | null;
}

export function toPositiveNumber(raw: unknown, minValue = 1): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/[^0-9.-]/g, ''));
  if (!Number.isFinite(n) || n < minValue) return null;
  return Math.floor(n);
}

function normalizeWinnerList(raw: unknown): SeasonArchiveWinner[] {
  if (Array.isArray(raw)) return raw as SeasonArchiveWinner[];
  if (raw && typeof raw === 'object') {
    return Object.values(raw as Record<string, unknown>) as SeasonArchiveWinner[];
  }
  return [];
}

/**
 * Derives a player's true seasonal Top 10 placement history directly from `season_archives`
 * documents so real players always see their real Rank #, score/time, and date even for
 * resets that occurred before per-mode profile fields were added.
 */
export function deriveSeasonalHistoryFromArchives(
  uid: string,
  archives: SeasonArchiveDoc[]
): DerivedSeasonalHistory {
  const out: DerivedSeasonalHistory = {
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
    bestClassicScore: null,
    bestRushTimeMs: null,
  };
  const cleanUid = String(uid || '').trim();
  if (!cleanUid || !Array.isArray(archives) || archives.length === 0) return out;

  const sorted = [...archives].sort((a, b) => Number(a.resetAtMs || 0) - Number(b.resetAtMs || 0));
  let newestMatchedResetAt = -1;

  for (const arch of sorted) {
    const label = (arch.label || '').trim() || getSeasonLabel(Number(arch.resetAtMs || Date.now()));
    const shortDate = formatSeasonDateShort(label);
    const resetAt = Number(arch.resetAtMs || 0);
    let matchedThisSeason = false;

    const classicList = normalizeWinnerList(arch.classicWinners);
    for (const w of classicList) {
      if (!w || String(w.uid || '').trim() !== cleanUid) continue;
      const rank = toPositiveNumber(w.rank, 1);
      const val = toPositiveNumber(w.value, 1);
      if (rank === null || rank > 10) continue;
      matchedThisSeason = true;
      out.top10ClassicCount += 1;
      out.top10Count += 1;
      out.topBestRank = out.topBestRank === null ? rank : Math.min(out.topBestRank, rank);
      if (val !== null) {
        out.bestClassicScore =
          out.bestClassicScore === null ? val : Math.max(out.bestClassicScore, val);
      }
      if (
        shouldReplaceSeasonalRecord({
          mode: 'classic',
          prevRank: out.topClassicBestRank,
          prevValue: out.topClassicBestScore,
          newRank: rank,
          newValue: val,
        })
      ) {
        out.topClassicBestRank = rank;
        out.topClassicBestScore = val;
        out.topClassicBestHeight = toPositiveNumber(w.height, 1);
        out.topClassicBestCombo = toPositiveNumber(w.bestCombo, 0);
        out.topClassicBestDate = shortDate;
      }
    }

    const rushList = normalizeWinnerList(arch.rushWinners);
    for (const w of rushList) {
      if (!w || String(w.uid || '').trim() !== cleanUid) continue;
      const rank = toPositiveNumber(w.rank, 1);
      const val = toPositiveNumber(w.value, 1000);
      if (rank === null || rank > 10) continue;
      matchedThisSeason = true;
      out.top10RushCount += 1;
      out.top10Count += 1;
      out.topBestRank = out.topBestRank === null ? rank : Math.min(out.topBestRank, rank);
      if (val !== null) {
        out.bestRushTimeMs =
          out.bestRushTimeMs === null ? val : Math.min(out.bestRushTimeMs, val);
      }
      if (
        shouldReplaceSeasonalRecord({
          mode: 'rush',
          prevRank: out.topRushBestRank,
          prevValue: out.topRushBestTimeMs,
          newRank: rank,
          newValue: val,
        })
      ) {
        out.topRushBestRank = rank;
        out.topRushBestTimeMs = val;
        out.topRushBestCombo = toPositiveNumber(w.bestCombo, 0);
        out.topRushBestDate = shortDate;
      }
    }

    if (matchedThisSeason && resetAt >= newestMatchedResetAt) {
      newestMatchedResetAt = resetAt;
      out.lastSeasonLabel = label;
    }
  }

  return out;
}

export function getSeasonRewardForRank(rank: number): SeasonReward {
  const r = Math.floor(rank);
  if (r === 1) return { rank: 1, trophies: 45, coins: 80, crystals: 8, exp: 500 };
  if (r === 2) return { rank: 2, trophies: 32, coins: 55, crystals: 6, exp: 400 };
  if (r === 3) return { rank: 3, trophies: 24, coins: 40, crystals: 4, exp: 350 };
  if (r === 4 || r === 5) return { rank: r, trophies: 16, coins: 25, crystals: 3, exp: 250 };
  if (r >= 6 && r <= 10) return { rank: r, trophies: 10, coins: 15, crystals: 2, exp: 150 };
  return { rank: r, trophies: 0, coins: 0, crystals: 0, exp: 0 };
}

export const SEASON_REWARD_SUMMARY_ROWS = [
  { label: 'Juara #1', trophies: 45, coins: 80, crystals: 8, exp: 500 },
  { label: 'Juara #2', trophies: 32, coins: 55, crystals: 6, exp: 400 },
  { label: 'Juara #3', trophies: 24, coins: 40, crystals: 4, exp: 350 },
  { label: 'Rank #4–5', trophies: 16, coins: 25, crystals: 3, exp: 250 },
  { label: 'Rank #6–10', trophies: 10, coins: 15, crystals: 2, exp: 150 },
];
