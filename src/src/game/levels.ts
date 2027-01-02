export const MAX_ACCOUNT_LEVEL = 100;
export const POST_100_STEP_EXP = 16800;

export interface AccountLevelInfo {
  level: number;
  currentExp: number;
  nextLevelExp: number;
  totalExp: number;
  progressPct: number;
  isMax: boolean;
}

/**
 * Balanced account EXP curve:
 * Lv 1-5   : 100 -> 300
 * Lv 6-10  : 380 -> 700
 * Lv 11-15 : 820 -> 1,300
 * Lv 16-25 : 1,450 -> 2,710
 * Lv 26-50 : 2,900 -> 6,740
 * Lv 51-100: 7,000 -> 16,800
 * Lv 100+  : flat 16,800 EXP per level (unlimited)
 */
export function expRequiredForAccountLevel(level: number): number {
  const lv = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  if (lv <= 5) return 100 + (lv - 1) * 50;
  if (lv <= 10) return 380 + (lv - 6) * 80;
  if (lv <= 15) return 820 + (lv - 11) * 120;
  if (lv <= 25) return 1450 + (lv - 16) * 140;
  if (lv <= 50) return 2900 + (lv - 26) * 160;
  if (lv <= 100) return 7000 + (lv - 51) * 200;
  return POST_100_STEP_EXP;
}

export function getAccountLevelInfo(rawTotalExp: number): AccountLevelInfo {
  const totalExp = Math.max(0, Math.floor(Number.isFinite(rawTotalExp) ? rawTotalExp : 0));
  let level = 1;
  let remaining = totalExp;
  let needed = expRequiredForAccountLevel(level);

  while (remaining >= needed && level < MAX_ACCOUNT_LEVEL) {
    remaining -= needed;
    level++;
    needed = expRequiredForAccountLevel(level);
  }

  // Beyond Lv.100: unlimited levels (Lv.101, Lv.102, ...) using constant Lv.100 step cost
  if (level >= MAX_ACCOUNT_LEVEL && remaining >= POST_100_STEP_EXP) {
    const extraLevels = Math.floor(remaining / POST_100_STEP_EXP);
    level += extraLevels;
    remaining -= extraLevels * POST_100_STEP_EXP;
    needed = POST_100_STEP_EXP;
  }

  return {
    level,
    currentExp: remaining,
    nextLevelExp: needed,
    totalExp,
    progressPct: Math.min(100, Math.round((remaining / Math.max(1, needed)) * 100)),
    isMax: false,
  };
}

export function calculateRunAccountExp(params: {
  mode: 'classic' | 'rush' | 'duel';
  height: number;
  bestCombo: number;
  victory?: boolean;
}): number {
  const h = Math.max(0, Math.floor(params.height || 0));
  const c = Math.max(0, Math.floor(params.bestCombo || 0));
  if (params.mode === 'duel') {
    return params.victory ? 90 : 35;
  }
  if (params.mode === 'rush') {
    if (params.victory) {
      return Math.max(10, Math.min(200, 70 + Math.floor(c * 0.5)));
    }
    if (h <= 0) return 0;
    if (h < 20) return 5;
    return Math.max(10, Math.min(200, 20 + Math.floor(h * 0.3)));
  }
  if (h <= 0) return 0;
  if (h < 20) return 5;
  return Math.max(10, Math.min(250, 15 + Math.floor(h * 0.8) + Math.floor(c * 0.5)));
}

export type AccountLevelTierId =
  | 'bronze'
  | 'jade'
  | 'sapphire'
  | 'amethyst'
  | 'gold_elite'
  | 'crimson_legend'
  | 'grandmaster';

export interface AccountLevelTier {
  id: AccountLevelTierId;
  label: string;
  bgStart: string;
  bgEnd: string;
  borderStart: string;
  borderMid: string;
  borderEnd: string;
  textColor: string;
  accent: string;
  glow: string;
  barGradient: string;
  engraved: boolean;
  hasWings: boolean;
  hasCrown: boolean;
  shimmer: boolean;
}

export function getAccountLevelTier(rawLevel: number): AccountLevelTier {
  const lv = Math.max(1, Math.min(MAX_ACCOUNT_LEVEL, Math.floor(Number.isFinite(rawLevel) ? rawLevel : 1)));

  if (lv >= 100) {
    return {
      id: 'grandmaster',
      label: 'Kaisar Puncak',
      bgStart: '#230a2e',
      bgEnd: '#0f0618',
      borderStart: '#ffd43b',
      borderMid: '#fff9db',
      borderEnd: '#f783ac',
      textColor: '#fff9db',
      accent: '#ffd43b',
      glow: 'rgba(255, 212, 59, 0.72)',
      barGradient: 'linear-gradient(90deg, #c084fc 0%, #ffd43b 50%, #f783ac 100%)',
      engraved: true,
      hasWings: true,
      hasCrown: true,
      shimmer: true,
    };
  }
  if (lv >= 75) {
    return {
      id: 'crimson_legend',
      label: 'Karmesin Legenda',
      bgStart: '#3d0e1a',
      bgEnd: '#16070d',
      borderStart: '#ff6b6b',
      borderMid: '#ffd43b',
      borderEnd: '#c92a2a',
      textColor: '#fff0f0',
      accent: '#ffd43b',
      glow: 'rgba(240, 62, 62, 0.58)',
      barGradient: 'linear-gradient(90deg, #e03131 0%, #f59f00 60%, #ffe066 100%)',
      engraved: true,
      hasWings: true,
      hasCrown: true,
      shimmer: true,
    };
  }
  if (lv >= 50) {
    return {
      id: 'gold_elite',
      label: 'Emas Elit',
      bgStart: '#362308',
      bgEnd: '#181006',
      borderStart: '#f59f00',
      borderMid: '#fff3bf',
      borderEnd: '#d97706',
      textColor: '#fff3bf',
      accent: '#ffd43b',
      glow: 'rgba(255, 212, 59, 0.5)',
      barGradient: 'linear-gradient(90deg, #e67700 0%, #ffd43b 65%, #fff3bf 100%)',
      engraved: true,
      hasWings: false,
      hasCrown: true,
      shimmer: true,
    };
  }
  if (lv >= 30) {
    return {
      id: 'amethyst',
      label: 'Ametis',
      bgStart: '#281445',
      bgEnd: '#130b24',
      borderStart: '#9775fa',
      borderMid: '#e5dbff',
      borderEnd: '#4dabf7',
      textColor: '#f3f0ff',
      accent: '#d0bfff',
      glow: 'rgba(151, 117, 250, 0.45)',
      barGradient: 'linear-gradient(90deg, #7950f2 0%, #b197fc 60%, #74c0fc 100%)',
      engraved: true,
      hasWings: false,
      hasCrown: false,
      shimmer: false,
    };
  }
  if (lv >= 20) {
    return {
      id: 'sapphire',
      label: 'Safir',
      bgStart: '#0e243e',
      bgEnd: '#091224',
      borderStart: '#339af0',
      borderMid: '#a5d8ff',
      borderEnd: '#1c7ed6',
      textColor: '#e7f5ff',
      accent: '#74c0fc',
      glow: 'rgba(51, 154, 240, 0.36)',
      barGradient: 'linear-gradient(90deg, #1971c2 0%, #4dabf7 65%, #a5d8ff 100%)',
      engraved: false,
      hasWings: false,
      hasCrown: false,
      shimmer: false,
    };
  }
  if (lv >= 10) {
    return {
      id: 'jade',
      label: 'Giok',
      bgStart: '#0d2b25',
      bgEnd: '#091716',
      borderStart: '#20c997',
      borderMid: '#96f2d7',
      borderEnd: '#12b886',
      textColor: '#e6fcf5',
      accent: '#63e6be',
      glow: 'rgba(32, 201, 151, 0.32)',
      barGradient: 'linear-gradient(90deg, #0ca678 0%, #38d9a9 65%, #b2f2bb 100%)',
      engraved: false,
      hasWings: false,
      hasCrown: false,
      shimmer: false,
    };
  }
  return {
    id: 'bronze',
    label: 'Perunggu',
    bgStart: '#2c1f19',
    bgEnd: '#171014',
    borderStart: '#a47148',
    borderMid: '#e6be8a',
    borderEnd: '#7f4f24',
    textColor: '#f5e1c8',
    accent: '#d4a373',
    glow: 'rgba(164, 113, 72, 0.22)',
    barGradient: 'linear-gradient(90deg, #8c5a32 0%, #d4a373 70%, #f5e1c8 100%)',
    engraved: false,
    hasWings: false,
    hasCrown: false,
    shimmer: false,
  };
}
