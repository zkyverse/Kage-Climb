// Profile Card Wallpaper catalog, AI blueprint sanitizer & helpers (pure, zero DOM/Firebase deps)

export type ProfileWallpaperCurrency = 'free' | 'souls' | 'idr';
export type ProfileWallpaperRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type ProfileWallpaperMotif =
  | 'none'
  | 'soul_mist'
  | 'spirit_torii'
  | 'sakura_moon'
  | 'golden_pagoda'
  | 'crimson_eclipse'
  | 'lotus_pond'
  | 'cyber_grid'
  | 'starfall'
  | 'snow_peaks'
  | 'heart_glow'
  | 'gm_sovereign';

export type ProfileWallpaperParticle =
  | 'none'
  | 'wisps'
  | 'petals'
  | 'embers'
  | 'stars'
  | 'snow'
  | 'hearts'
  | 'bubbles';

export interface ProfileWallpaperDef {
  id: string;
  name: string;
  description: string;
  rarity: ProfileWallpaperRarity;
  rarityLabel: string;
  rarityColor: string;
  currency: ProfileWallpaperCurrency;
  /** Soul cost when currency === 'souls', or IDR price when currency === 'idr'. */
  price: number;
  /** Optional explicit Telegram Stars override price. */
  priceStars?: number | null;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  accent: string;
  borderColor: string;
  /** 0.25..0.72 dark overlay behind text for crisp readability on phones. */
  scrimOpacity: number;
  motif: ProfileWallpaperMotif;
  particle: ProfileWallpaperParticle;
  active?: boolean;
  isCustom?: boolean;
  gmOnly?: boolean;
  sourceThemeTitle?: string;
}

export const WALLPAPER_RARITY_META: Record<
  ProfileWallpaperRarity,
  { label: string; color: string }
> = {
  common: { label: 'Umum', color: '#cbd5e1' },
  rare: { label: 'Langka', color: '#66d9e8' },
  epic: { label: 'Epik', color: '#d0bfff' },
  legendary: { label: 'Legendaris', color: '#ffd43b' },
};

export const VALID_WALLPAPER_MOTIFS: readonly ProfileWallpaperMotif[] = [
  'none',
  'soul_mist',
  'spirit_torii',
  'sakura_moon',
  'golden_pagoda',
  'crimson_eclipse',
  'lotus_pond',
  'cyber_grid',
  'starfall',
  'snow_peaks',
  'heart_glow',
  'gm_sovereign',
];

export const VALID_WALLPAPER_PARTICLES: readonly ProfileWallpaperParticle[] = [
  'none',
  'wisps',
  'petals',
  'embers',
  'stars',
  'snow',
  'hearts',
  'bubbles',
];

export const WALLPAPER_MOTIF_LABELS: Record<ProfileWallpaperMotif, string> = {
  none: 'Gradasi Polos',
  soul_mist: 'Kabut Roh',
  spirit_torii: 'Gerbang Torii Roh',
  sakura_moon: 'Bulan & Sakura',
  golden_pagoda: 'Pagoda Emas',
  crimson_eclipse: 'Gerhana Merah',
  lotus_pond: 'Kolam Teratai',
  cyber_grid: 'Neon Cyber',
  starfall: 'Hujan Bintang',
  snow_peaks: 'Puncak Salju',
  heart_glow: 'Cahaya Hati',
  gm_sovereign: 'Takhta Emas GM',
};

export const WALLPAPER_PARTICLE_LABELS: Record<ProfileWallpaperParticle, string> = {
  none: 'Tanpa Partikel',
  wisps: 'Roh Halus',
  petals: 'Kelopak Sakura',
  embers: 'Bara Api',
  stars: 'Bintang Kecil',
  snow: 'Salju',
  hearts: 'Hati',
  bubbles: 'Gelembung',
};

export const DEFAULT_WALLPAPER_ID = 'default';

/**
 * Built-in catalog: Default (free) + 5 featured profile wallpapers
 * (2 obtainable via Soul event currency + 3 via QRIS / Telegram Stars).
 */
export const PROFILE_WALLPAPERS: readonly ProfileWallpaperDef[] = [
  {
    id: 'default',
    name: 'Polos Malam',
    description: 'Tampilan standar kartu profil Kage Climb.',
    rarity: 'common',
    rarityLabel: 'Umum',
    rarityColor: '#cbd5e1',
    currency: 'free',
    price: 0,
    skyTop: '#221238',
    skyMid: '#221238',
    skyBottom: '#1c102e',
    accent: '#ffd43b',
    borderColor: '#ffd43b',
    scrimOpacity: 0,
    motif: 'none',
    particle: 'none',
    active: true,
  },
  // --- 2 SOUL WALLPAPERS ---
  {
    id: 'soul_mist',
    name: 'Kabut Jiwa',
    description: 'Kabut giok bercahaya dengan roh melayang tenang di malam hening.',
    rarity: 'rare',
    rarityLabel: 'Langka',
    rarityColor: '#66d9e8',
    currency: 'souls',
    price: 80,
    skyTop: '#081f29',
    skyMid: '#0f3842',
    skyBottom: '#184e4e',
    accent: '#63e6be',
    borderColor: '#38d9a9',
    scrimOpacity: 0.42,
    motif: 'soul_mist',
    particle: 'wisps',
    active: true,
  },
  {
    id: 'soul_shrine',
    name: 'Kuil Roh',
    description: 'Siluet gerbang torii ungu mistis dengan lentera arwah kuno.',
    rarity: 'epic',
    rarityLabel: 'Epik',
    rarityColor: '#d0bfff',
    currency: 'souls',
    price: 150,
    skyTop: '#160b2e',
    skyMid: '#2c154a',
    skyBottom: '#422059',
    accent: '#9775fa',
    borderColor: '#b197fc',
    scrimOpacity: 0.44,
    motif: 'spirit_torii',
    particle: 'wisps',
    active: true,
  },
  // --- 3 QRIS / TELEGRAM STARS WALLPAPERS ---
  {
    id: 'sakura_moon',
    name: 'Bulan Sakura',
    description: 'Bulan purnama lembut di langit senja ungu bertabur kelopak sakura.',
    rarity: 'epic',
    rarityLabel: 'Epik',
    rarityColor: '#d0bfff',
    currency: 'idr',
    price: 12000,
    skyTop: '#1d1236',
    skyMid: '#4c2454',
    skyBottom: '#8c446c',
    accent: '#ffb3c6',
    borderColor: '#ff8fab',
    scrimOpacity: 0.45,
    motif: 'sakura_moon',
    particle: 'petals',
    active: true,
  },
  {
    id: 'golden_pagoda',
    name: 'Pagoda Emas',
    description: 'Siluet pagoda kekaisaran di senja keemasan dengan bara lentera hangat.',
    rarity: 'legendary',
    rarityLabel: 'Legendaris',
    rarityColor: '#ffd43b',
    currency: 'idr',
    price: 15000,
    skyTop: '#1a0e1d',
    skyMid: '#442026',
    skyBottom: '#7a411f',
    accent: '#ffd43b',
    borderColor: '#fcc419',
    scrimOpacity: 0.48,
    motif: 'golden_pagoda',
    particle: 'embers',
    active: true,
  },
  {
    id: 'crimson_eclipse',
    name: 'Gerhana Merah',
    description: 'Cahaya gerhana merah darah di atas siluet gelap dengan percik bara.',
    rarity: 'legendary',
    rarityLabel: 'Legendaris',
    rarityColor: '#ffd43b',
    currency: 'idr',
    price: 18000,
    skyTop: '#14060d',
    skyMid: '#3b0b18',
    skyBottom: '#691322',
    accent: '#ff6b6b',
    borderColor: '#ff5252',
    scrimOpacity: 0.44,
    motif: 'crimson_eclipse',
    particle: 'embers',
    active: true,
  },
  // --- GM-EXCLUSIVE LUXURY WALLPAPER ---
  {
    id: 'gm_sovereign',
    name: 'Takhta Emas GM',
    description: 'Wallpaper eksklusif Game Master: mahkota kaisar emas, aura royal obsidian, dan kilau bintang abadi.',
    rarity: 'legendary',
    rarityLabel: 'Eksklusif GM',
    rarityColor: '#ffd43b',
    currency: 'free',
    price: 0,
    skyTop: '#0d0618',
    skyMid: '#281038',
    skyBottom: '#4f2614',
    accent: '#ffd43b',
    borderColor: '#ffda66',
    scrimOpacity: 0.42,
    motif: 'gm_sovereign',
    particle: 'stars',
    active: true,
    gmOnly: true,
  },
];

let customWallpapersRegistry: ProfileWallpaperDef[] = [];

export function setCustomWallpapers(items: ProfileWallpaperDef[]): void {
  customWallpapersRegistry = Array.isArray(items)
    ? items.filter((item) => item && typeof item.id === 'string' && item.id.trim().length > 0)
    : [];
}

export function getCustomWallpapers(): ProfileWallpaperDef[] {
  return customWallpapersRegistry;
}

export function getAllWallpapers(
  includeInactive = false,
  isGameMaster = false
): ProfileWallpaperDef[] {
  const builtin = PROFILE_WALLPAPERS.filter(
    (w) => (includeInactive || w.active !== false) && (!w.gmOnly || isGameMaster)
  );
  const custom = customWallpapersRegistry.filter(
    (w) => (includeInactive || w.active !== false) && (!w.gmOnly || isGameMaster)
  );
  const seen = new Set(builtin.map((w) => w.id));
  const merged = [...builtin];
  for (const item of custom) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export function getProfileWallpaper(id?: string | null): ProfileWallpaperDef {
  const target = (id || DEFAULT_WALLPAPER_ID).trim();
  const fromBuiltin = PROFILE_WALLPAPERS.find((w) => w.id === target);
  if (fromBuiltin) return fromBuiltin;
  const fromCustom = customWallpapersRegistry.find((w) => w.id === target);
  if (fromCustom) return fromCustom;
  return PROFILE_WALLPAPERS[0];
}

export function isWallpaperUnlocked(
  wallpaperId: string,
  ownedWallpapers: string[] = ['default'],
  isGameMaster = false,
  isExecutive = false
): boolean {
  if (!wallpaperId || wallpaperId === DEFAULT_WALLPAPER_ID) return true;
  const def = getProfileWallpaper(wallpaperId);
  if (def.gmOnly) return isGameMaster;
  if (isGameMaster || isExecutive) return true;
  return ownedWallpapers.includes(wallpaperId);
}

export function canAffordWallpaper(
  wp: Pick<ProfileWallpaperDef, 'currency' | 'price'>,
  wallet: { souls: number }
): boolean {
  if (wp.currency === 'free') return true;
  if (wp.currency === 'souls') return wallet.souls >= wp.price;
  return false; // IDR/Stars purchased via checkout modal
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function safeHex(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (HEX_COLOR_RE.test(trimmed)) return trimmed.toLowerCase();
  return fallback;
}

export function slugifyWallpaperId(name: string, fallbackPrefix = 'wp'): string {
  const clean = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  if (clean.length >= 3) return `${fallbackPrefix}_${clean}`.slice(0, 48);
  return `${fallbackPrefix}_${Date.now().toString(36)}`.slice(0, 48);
}

export function sanitizeWallpaperBlueprint(raw: unknown): ProfileWallpaperDef {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawName = typeof obj.name === 'string' ? obj.name.replace(/\s+/g, ' ').trim() : '';
  const name = rawName.slice(0, 28) || 'Wallpaper Kustom';
  const rawDesc =
    typeof obj.description === 'string' ? obj.description.replace(/\s+/g, ' ').trim() : '';
  const description = rawDesc.slice(0, 120) || 'Wallpaper eksklusif kartu profil Kage Climb.';

  const rawId =
    typeof obj.id === 'string'
      ? obj.id
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '_')
          .slice(0, 48)
      : '';
  const id = rawId && rawId !== 'default' ? rawId : slugifyWallpaperId(name, 'wp');

  const rarityRaw = String(obj.rarity || 'epic').toLowerCase();
  const rarity: ProfileWallpaperRarity =
    rarityRaw === 'common' ||
    rarityRaw === 'rare' ||
    rarityRaw === 'epic' ||
    rarityRaw === 'legendary'
      ? rarityRaw
      : 'epic';
  const rMeta = WALLPAPER_RARITY_META[rarity];

  const currencyRaw = String(obj.currency || 'idr').toLowerCase();
  const currency: ProfileWallpaperCurrency =
    currencyRaw === 'souls' ? 'souls' : currencyRaw === 'free' ? 'free' : 'idr';

  let price = Math.floor(Number(obj.price ?? (currency === 'souls' ? 120 : 12000)));
  if (!Number.isFinite(price) || price < 0) {
    price = currency === 'souls' ? 120 : currency === 'idr' ? 12000 : 0;
  }
  if (currency === 'free') price = 0;
  else if (currency === 'souls') price = Math.max(10, Math.min(50000, price));
  else price = Math.max(1000, Math.min(500000, price));

  const rawStars = obj.priceStars;
  let priceStars: number | null = null;
  if (rawStars !== null && rawStars !== undefined && rawStars !== '') {
    const sn = Math.floor(Number(rawStars));
    if (Number.isFinite(sn) && sn >= 1 && sn <= 100000) priceStars = sn;
  }

  const motifRaw = String(obj.motif || 'starfall');
  const motif: ProfileWallpaperMotif = (VALID_WALLPAPER_MOTIFS as readonly string[]).includes(
    motifRaw
  )
    ? (motifRaw as ProfileWallpaperMotif)
    : 'starfall';

  const particleRaw = String(obj.particle || 'stars');
  const particle: ProfileWallpaperParticle = (VALID_WALLPAPER_PARTICLES as readonly string[]).includes(
    particleRaw
  )
    ? (particleRaw as ProfileWallpaperParticle)
    : 'stars';

  const scrimRaw = Number(obj.scrimOpacity ?? 0.44);
  const scrimOpacity = Number.isFinite(scrimRaw)
    ? Math.max(0.24, Math.min(0.72, Number(scrimRaw.toFixed(2))))
    : 0.44;

  const accent = safeHex(obj.accent, rMeta.color);
  return {
    id,
    name,
    description,
    rarity,
    rarityLabel: rMeta.label,
    rarityColor: rMeta.color,
    currency,
    price,
    priceStars,
    skyTop: safeHex(obj.skyTop, '#16102e'),
    skyMid: safeHex(obj.skyMid, '#2d1c52'),
    skyBottom: safeHex(obj.skyBottom, '#4a2b6e'),
    accent,
    borderColor: safeHex(obj.borderColor, accent),
    scrimOpacity,
    motif,
    particle,
    active: obj.active !== false,
    isCustom: true,
    sourceThemeTitle:
      typeof obj.sourceThemeTitle === 'string' && obj.sourceThemeTitle.trim()
        ? obj.sourceThemeTitle.trim().slice(0, 42)
        : undefined,
  };
}

/**
 * Converts a GM AI seasonal theme blueprint into a matching profile card wallpaper draft.
 */
export function buildWallpaperFromCustomTheme(theme: {
  title: string;
  description?: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  particle?: string;
  accent?: string;
  branchTint?: string;
  prop?: string;
}): ProfileWallpaperDef {
  const particleMap: Record<string, ProfileWallpaperParticle> = {
    hearts: 'hearts',
    bubbles: 'bubbles',
    petals: 'petals',
    embers: 'embers',
    snow: 'snow',
    stars: 'stars',
    leaves: 'petals',
  };
  const motifMap: Record<string, ProfileWallpaperMotif> = {
    heart_arch: 'heart_glow',
    coral_castle: 'lotus_pond',
    sakura_tree: 'sakura_moon',
    pumpkin_patch: 'crimson_eclipse',
    lantern_row: 'golden_pagoda',
    snow_pine: 'snow_peaks',
    cyber_city: 'cyber_grid',
  };

  const titleClean = (theme.title || 'Tema Musiman').replace(/\s+/g, ' ').trim().slice(0, 28);
  const accent = safeHex(theme.accent || theme.branchTint, '#ffd43b');
  return sanitizeWallpaperBlueprint({
    id: slugifyWallpaperId(titleClean, 'wp_tema'),
    name: titleClean,
    description:
      (theme.description || `Wallpaper edisi tema ${titleClean}.`).slice(0, 115),
    rarity: 'epic',
    currency: 'idr',
    price: 12000,
    skyTop: theme.skyTop,
    skyMid: theme.skyMid,
    skyBottom: theme.skyBottom,
    accent,
    borderColor: accent,
    scrimOpacity: 0.46,
    motif: motifMap[String(theme.prop || '')] || 'starfall',
    particle: particleMap[String(theme.particle || '')] || 'stars',
    active: true,
    sourceThemeTitle: theme.title.slice(0, 42),
  });
}

export const WALLPAPER_AI_JSON_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    description: { type: 'string' },
    rarity: { type: 'string', enum: ['rare', 'epic', 'legendary'] },
    currency: { type: 'string', enum: ['souls', 'idr'] },
    price: { type: 'number' },
    skyTop: { type: 'string' },
    skyMid: { type: 'string' },
    skyBottom: { type: 'string' },
    accent: { type: 'string' },
    borderColor: { type: 'string' },
    scrimOpacity: { type: 'number' },
    motif: {
      type: 'string',
      enum: [...VALID_WALLPAPER_MOTIFS],
    },
    particle: {
      type: 'string',
      enum: [...VALID_WALLPAPER_PARTICLES],
    },
  },
  required: [
    'name',
    'description',
    'rarity',
    'currency',
    'price',
    'skyTop',
    'skyMid',
    'skyBottom',
    'accent',
    'borderColor',
    'scrimOpacity',
    'motif',
    'particle',
  ],
  additionalProperties: false,
} as const;
