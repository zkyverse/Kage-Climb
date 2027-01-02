export type CustomThemeParticleId =
  | 'hearts'
  | 'bubbles'
  | 'petals'
  | 'sparkles'
  | 'embers'
  | 'leaves'
  | 'stars'
  | 'snow'
  | 'rain'
  | 'none';

export type CustomThemePropId =
  | 'heart_arch'
  | 'coral_castle'
  | 'sakura_tree'
  | 'lanterns'
  | 'crystal_pillars'
  | 'pumpkin_patch'
  | 'waves'
  | 'none';

export type CustomThemeGarlandId =
  | 'hearts'
  | 'bubbles'
  | 'petals'
  | 'lanterns'
  | 'bunting'
  | 'stars'
  | 'none';

export type CustomThemePickupShape =
  | 'heart'
  | 'pearl'
  | 'shell'
  | 'sakura'
  | 'star'
  | 'crystal'
  | 'candy'
  | 'lantern'
  | 'leaf'
  | 'orb';

export interface CustomThemeBlueprint {
  title: string;
  description: string;
  tokenName: string;
  pickupEnabled: boolean;
  particle: CustomThemeParticleId;
  prop: CustomThemePropId;
  garland: CustomThemeGarlandId;
  pickupShape: CustomThemePickupShape;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sunCore: string;
  sunRim: string;
  cloud: string;
  mountainFar: string;
  mountainNear: string;
  groundDark: string;
  groundMid: string;
  groundTop: string;
  accentPrimary: string;
  accentSecondary: string;
  pickupPrimary: string;
  pickupSecondary: string;
  pickupGlow: string;
  branchTintEnabled: boolean;
  branchTint: string;
}

export const CUSTOM_THEME_PARTICLES: readonly CustomThemeParticleId[] = [
  'hearts',
  'bubbles',
  'petals',
  'sparkles',
  'embers',
  'leaves',
  'stars',
  'snow',
  'rain',
  'none',
] as const;

export const CUSTOM_THEME_PROPS: readonly CustomThemePropId[] = [
  'heart_arch',
  'coral_castle',
  'sakura_tree',
  'lanterns',
  'crystal_pillars',
  'pumpkin_patch',
  'waves',
  'none',
] as const;

export const CUSTOM_THEME_GARLANDS: readonly CustomThemeGarlandId[] = [
  'hearts',
  'bubbles',
  'petals',
  'lanterns',
  'bunting',
  'stars',
  'none',
] as const;

export const CUSTOM_THEME_PICKUP_SHAPES: readonly CustomThemePickupShape[] = [
  'heart',
  'pearl',
  'shell',
  'sakura',
  'star',
  'crystal',
  'candy',
  'lantern',
  'leaf',
  'orb',
] as const;

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizeHex(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (HEX_RE.test(trimmed)) return trimmed.toLowerCase();
  }
  return fallback;
}

function sanitizeText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen);
}

function pickAllowlisted<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) {
    return value as T;
  }
  return fallback;
}

export const DEFAULT_CUSTOM_THEME: CustomThemeBlueprint = {
  title: 'Event Spesial Bulanan',
  description: 'Tema atmosfer spesial pilihan GM.',
  tokenName: 'Love',
  pickupEnabled: true,
  particle: 'sparkles',
  prop: 'lanterns',
  garland: 'stars',
  pickupShape: 'heart',
  skyTop: '#2a1238',
  skyMid: '#7d2960',
  skyBottom: '#f08cae',
  sunCore: '#fff0f6',
  sunRim: '#f783ac',
  cloud: '#a64d79',
  mountainFar: '#4c1d4c',
  mountainNear: '#2d1230',
  groundDark: '#231026',
  groundMid: '#3d1c3d',
  groundTop: '#e64980',
  accentPrimary: '#ff6b9d',
  accentSecondary: '#ffd43b',
  pickupPrimary: '#ff4d88',
  pickupSecondary: '#ffd6e7',
  pickupGlow: '#ff99bb',
  branchTintEnabled: false,
  branchTint: '#f783ac',
};

export function sanitizeCustomThemeBlueprint(raw: unknown): CustomThemeBlueprint {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    title: sanitizeText(src.title, DEFAULT_CUSTOM_THEME.title, 42),
    description: sanitizeText(src.description, DEFAULT_CUSTOM_THEME.description, 120),
    tokenName: sanitizeText(src.tokenName, DEFAULT_CUSTOM_THEME.tokenName, 18),
    pickupEnabled:
      typeof src.pickupEnabled === 'boolean'
        ? src.pickupEnabled
        : DEFAULT_CUSTOM_THEME.pickupEnabled,
    particle: pickAllowlisted(src.particle, CUSTOM_THEME_PARTICLES, DEFAULT_CUSTOM_THEME.particle),
    prop: pickAllowlisted(src.prop, CUSTOM_THEME_PROPS, DEFAULT_CUSTOM_THEME.prop),
    garland: pickAllowlisted(src.garland, CUSTOM_THEME_GARLANDS, DEFAULT_CUSTOM_THEME.garland),
    pickupShape: pickAllowlisted(
      src.pickupShape,
      CUSTOM_THEME_PICKUP_SHAPES,
      DEFAULT_CUSTOM_THEME.pickupShape
    ),
    skyTop: sanitizeHex(src.skyTop, DEFAULT_CUSTOM_THEME.skyTop),
    skyMid: sanitizeHex(src.skyMid, DEFAULT_CUSTOM_THEME.skyMid),
    skyBottom: sanitizeHex(src.skyBottom, DEFAULT_CUSTOM_THEME.skyBottom),
    sunCore: sanitizeHex(src.sunCore, DEFAULT_CUSTOM_THEME.sunCore),
    sunRim: sanitizeHex(src.sunRim, DEFAULT_CUSTOM_THEME.sunRim),
    cloud: sanitizeHex(src.cloud, DEFAULT_CUSTOM_THEME.cloud),
    mountainFar: sanitizeHex(src.mountainFar, DEFAULT_CUSTOM_THEME.mountainFar),
    mountainNear: sanitizeHex(src.mountainNear, DEFAULT_CUSTOM_THEME.mountainNear),
    groundDark: sanitizeHex(src.groundDark, DEFAULT_CUSTOM_THEME.groundDark),
    groundMid: sanitizeHex(src.groundMid, DEFAULT_CUSTOM_THEME.groundMid),
    groundTop: sanitizeHex(src.groundTop, DEFAULT_CUSTOM_THEME.groundTop),
    accentPrimary: sanitizeHex(src.accentPrimary, DEFAULT_CUSTOM_THEME.accentPrimary),
    accentSecondary: sanitizeHex(src.accentSecondary, DEFAULT_CUSTOM_THEME.accentSecondary),
    pickupPrimary: sanitizeHex(src.pickupPrimary, DEFAULT_CUSTOM_THEME.pickupPrimary),
    pickupSecondary: sanitizeHex(src.pickupSecondary, DEFAULT_CUSTOM_THEME.pickupSecondary),
    pickupGlow: sanitizeHex(src.pickupGlow, DEFAULT_CUSTOM_THEME.pickupGlow),
    branchTintEnabled: Boolean(src.branchTintEnabled),
    branchTint: sanitizeHex(src.branchTint, DEFAULT_CUSTOM_THEME.branchTint),
  };
}

export function getPickupBadgeSymbol(shape: CustomThemePickupShape): string {
  switch (shape) {
    case 'heart':
      return '♥';
    case 'pearl':
      return '●';
    case 'shell':
      return '◐';
    case 'sakura':
      return '❀';
    case 'star':
      return '★';
    case 'crystal':
      return '◆';
    case 'candy':
      return '◈';
    case 'lantern':
      return '◉';
    case 'leaf':
      return '♣';
    case 'orb':
    default:
      return '◎';
  }
}

export interface PaletteLike {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sunCore: string;
  sunRim: string;
  cloud: string;
  mountainFar: string;
  mountainNear: string;
  bambooFar: string;
  bambooNear: string;
  barkBase: string;
  barkMid: string;
  barkDark: string;
  barkHighlight: string;
  barkMoss: string;
  leafDark: string;
  leafMid: string;
  leafLight: string;
  earthDark: string;
  earthMid: string;
  petal: string;
  star: string;
  fog: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = Number.parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function applyCustomThemeToPalette<T extends PaletteLike>(
  base: T,
  theme: CustomThemeBlueprint | null | undefined
): T {
  if (!theme) return base;
  const [fr, fg, fb] = hexToRgb(theme.skyBottom);
  return {
    ...base,
    skyTop: theme.skyTop,
    skyMid: theme.skyMid,
    skyBottom: theme.skyBottom,
    sunCore: theme.sunCore,
    sunRim: theme.sunRim,
    cloud: theme.cloud,
    mountainFar: theme.mountainFar,
    mountainNear: theme.mountainNear,
    bambooFar: theme.mountainFar,
    bambooNear: theme.mountainNear,
    earthDark: theme.groundDark,
    earthMid: theme.groundMid,
    leafLight: theme.branchTintEnabled ? theme.branchTint : base.leafLight,
    petal: theme.accentPrimary,
    star: theme.sunCore,
    fog: `rgba(${fr}, ${fg}, ${fb}, 0.16)`,
  };
}

export const THEME_AI_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'title',
    'description',
    'tokenName',
    'pickupEnabled',
    'particle',
    'prop',
    'garland',
    'pickupShape',
    'skyTop',
    'skyMid',
    'skyBottom',
    'sunCore',
    'sunRim',
    'cloud',
    'mountainFar',
    'mountainNear',
    'groundDark',
    'groundMid',
    'groundTop',
    'accentPrimary',
    'accentSecondary',
    'pickupPrimary',
    'pickupSecondary',
    'pickupGlow',
    'branchTintEnabled',
    'branchTint',
  ],
  properties: {
    title: {
      type: 'string',
      description: 'Nama event musiman singkat dan menarik dalam bahasa Indonesia (maks 36 karakter).',
    },
    description: {
      type: 'string',
      description: 'Deskripsi suasana event 1 kalimat singkat dalam bahasa Indonesia.',
    },
    tokenName: {
      type: 'string',
      description: 'Nama item yang diambil di pohon (mis. Love, Mutiara, Sakura, Kristal, Permen). Maks 14 karakter.',
    },
    pickupEnabled: {
      type: 'boolean',
      description: 'true jika event punya item collectible di pohon, false jika hanya wallpaper & suasana.',
    },
    particle: {
      type: 'string',
      enum: [...CUSTOM_THEME_PARTICLES],
    },
    prop: {
      type: 'string',
      enum: [...CUSTOM_THEME_PROPS],
    },
    garland: {
      type: 'string',
      enum: [...CUSTOM_THEME_GARLANDS],
    },
    pickupShape: {
      type: 'string',
      enum: [...CUSTOM_THEME_PICKUP_SHAPES],
    },
    skyTop: { type: 'string', description: 'Hex #RRGGBB warna langit atas.' },
    skyMid: { type: 'string', description: 'Hex #RRGGBB warna langit tengah.' },
    skyBottom: { type: 'string', description: 'Hex #RRGGBB warna langit bawah/horizon.' },
    sunCore: { type: 'string', description: 'Hex #RRGGBB warna inti bulan/matahari.' },
    sunRim: { type: 'string', description: 'Hex #RRGGBB warna pinggiran bulan/matahari.' },
    cloud: { type: 'string', description: 'Hex #RRGGBB warna awan.' },
    mountainFar: { type: 'string', description: 'Hex #RRGGBB warna pegunungan jauh.' },
    mountainNear: { type: 'string', description: 'Hex #RRGGBB warna bukit dekat.' },
    groundDark: { type: 'string', description: 'Hex #RRGGBB warna tanah gelap.' },
    groundMid: { type: 'string', description: 'Hex #RRGGBB warna tanah tengah.' },
    groundTop: { type: 'string', description: 'Hex #RRGGBB warna permukaan tanah/rumput/pasir/karang.' },
    accentPrimary: { type: 'string', description: 'Hex #RRGGBB warna aksen utama.' },
    accentSecondary: { type: 'string', description: 'Hex #RRGGBB warna aksen kedua.' },
    pickupPrimary: { type: 'string', description: 'Hex #RRGGBB warna utama item pickup.' },
    pickupSecondary: { type: 'string', description: 'Hex #RRGGBB warna highlight item pickup.' },
    pickupGlow: { type: 'string', description: 'Hex #RRGGBB warna cahaya sekitar item pickup.' },
    branchTintEnabled: {
      type: 'boolean',
      description: 'true jika ujung daun dahan diberi sentuhan warna tema.',
    },
    branchTint: { type: 'string', description: 'Hex #RRGGBB warna sentuhan daun dahan.' },
  },
} as const;
