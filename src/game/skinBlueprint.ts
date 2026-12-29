/**
 * Pure zero-DOM blueprint allowlists, JSON schema, and sanitizer for AI-generated
 * Kage Climb ninja skins. Shared by server.ts, GmPanelModal, and unit tests.
 */

export const SKIN_HEADGEAR_IDS = [
  'none',
  'peci',
  'sorban',
  'antlers',
  'caping',
  'crown',
  'ribbon_id',
  'santa_hat',
  'gold_band',
  'demon_horns_red',
  'demon_horns_black',
  'angel_halo',
  'moon_crescent',
  'samurai_crest',
  'kitsune_ears',
  'void_crown',
  'dragon_horns_gold',
  'crimson_moon',
  'ice_crown',
] as const;

export const SKIN_FACE_IDS = [
  'classic',
  'kitsune',
  'santa_beard',
  'glasses',
  'glow_eyes',
  'gold_mask',
  'viper_mask',
] as const;

export const SKIN_SCARF_IDS = [
  'short',
  'long',
  'wide_sash',
  'cape',
  'wings',
  'angel_wings',
  'demon_wings',
  'soul_cloak',
  'silk_drape',
  'fallen_wings',
  'phoenix_wings',
] as const;

export const SKIN_AURA_IDS = [
  'none',
  'fire',
  'snow',
  'lantern_gold',
  'moon_purple',
  'merdeka',
  'soul_wisp',
  'angel_light',
  'hellfire',
  'midnight_stars',
  'champagne_glint',
  'frost_shards',
  'sakura',
  'venom_mist',
  'blood_moon',
  'imperial_gold',
  'love_hearts',
] as const;

export const SKIN_RARITY_IDS = ['common', 'rare', 'epic', 'legend'] as const;

export const SKIN_CURRENCY_IDS = [
  'free',
  'coins',
  'crystals',
  'snowflakes',
  'event_tokens',
  'souls',
  'idr',
] as const;

export type AllowedHeadgearId = (typeof SKIN_HEADGEAR_IDS)[number];
export type AllowedFaceId = (typeof SKIN_FACE_IDS)[number];
export type AllowedScarfId = (typeof SKIN_SCARF_IDS)[number];
export type AllowedAuraId = (typeof SKIN_AURA_IDS)[number];
export type AllowedRarityId = (typeof SKIN_RARITY_IDS)[number];
export type AllowedCurrencyId = (typeof SKIN_CURRENCY_IDS)[number];

export interface SanitizedSkinBlueprint {
  id: string;
  name: string;
  rarity: AllowedRarityId;
  rarityLabel: string;
  rarityColor: string;
  currency: AllowedCurrencyId;
  price: number;
  description: string;
  yearBadge: string;
  parts: {
    headgear: AllowedHeadgearId;
    face: AllowedFaceId;
    scarf: AllowedScarfId;
    aura: AllowedAuraId;
  };
  palette: {
    suitDark: string;
    suitMid: string;
    suitRim: string;
    skin: string;
    eye: string;
    band: string;
    bandLight: string;
    belt: string;
    steel: string;
    trim: string;
    boots: string;
    scarfA: string;
    scarfB: string;
  };
  isCustom: true;
  active: false;
}

const BLUEPRINT_RARITY_META: Record<AllowedRarityId, { label: string; color: string }> = {
  common: { label: 'Umum', color: '#94a3b8' },
  rare: { label: 'Langka', color: '#38bdf8' },
  epic: { label: 'Epic · Event', color: '#c084fc' },
  legend: { label: 'Legend', color: '#fbbf24' },
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export const DEFAULT_BLUEPRINT_PALETTE: SanitizedSkinBlueprint['palette'] = {
  suitDark: '#1b1429',
  suitMid: '#31234d',
  suitRim: '#7f62c7',
  skin: '#f2c9a0',
  eye: '#38bdf8',
  band: '#f59e0b',
  bandLight: '#fde68a',
  belt: '#b45309',
  steel: '#cbd5e1',
  trim: '#fbbf24',
  boots: '#110c1c',
  scarfA: '#f59e0b',
  scarfB: '#dc2626',
};

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (HEX_COLOR_RE.test(trimmed)) {
      return trimmed.toLowerCase();
    }
  }
  return fallback;
}

function sanitizeChoice<T extends readonly string[]>(
  value: unknown,
  allowed: T,
  fallback: T[number]
): T[number] {
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) {
    return value as T[number];
  }
  return fallback;
}

function sanitizeText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/\s+/g, ' ').replace(/[<>]/g, '').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen);
}

function sanitizePrice(value: unknown, currency: AllowedCurrencyId): number {
  if (currency === 'free') return 0;
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) {
    return currency === 'idr' ? 15000 : currency === 'coins' ? 400 : 15;
  }
  const rounded = Math.round(num);
  if (currency === 'idr') {
    return Math.min(500000, Math.max(1000, rounded));
  }
  return Math.min(100000, Math.max(1, rounded));
}

function slugifyId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 26);
  return `ai_${slug || 'skin'}`;
}

export function sanitizeGeneratedSkinBlueprint(
  raw: unknown,
  nowYear: number = new Date().getFullYear()
): SanitizedSkinBlueprint {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawParts =
    obj.parts && typeof obj.parts === 'object' ? (obj.parts as Record<string, unknown>) : {};
  const rawPalette =
    obj.palette && typeof obj.palette === 'object' ? (obj.palette as Record<string, unknown>) : {};

  const name = sanitizeText(obj.name, 'Ninja Eksklusif AI', 32);
  const description = sanitizeText(
    obj.description,
    'Skin ninja eksklusif hasil rancangan AI untuk memanjat pohon dengan gaya.',
    140
  );
  const rarity = sanitizeChoice(obj.rarity, SKIN_RARITY_IDS, 'epic');
  // Avoid auto-assigning 'free' for AI shop creations unless explicitly valid non-free
  const rawCurrency = sanitizeChoice(obj.currency, SKIN_CURRENCY_IDS, 'idr');
  const currency: AllowedCurrencyId = rawCurrency === 'free' ? 'idr' : rawCurrency;
  const price = sanitizePrice(obj.price, currency);
  const yearBadge = sanitizeText(obj.yearBadge, String(nowYear), 6).replace(/[^0-9A-Za-z]/g, '').slice(0, 6) || String(nowYear);

  const meta = BLUEPRINT_RARITY_META[rarity];

  return {
    id: slugifyId(name),
    name,
    rarity,
    rarityLabel: meta.label,
    rarityColor: meta.color,
    currency,
    price,
    description,
    yearBadge,
    parts: {
      headgear: sanitizeChoice(rawParts.headgear, SKIN_HEADGEAR_IDS, 'samurai_crest'),
      face: sanitizeChoice(rawParts.face, SKIN_FACE_IDS, 'glow_eyes'),
      scarf: sanitizeChoice(rawParts.scarf, SKIN_SCARF_IDS, 'cape'),
      aura: sanitizeChoice(rawParts.aura, SKIN_AURA_IDS, 'lantern_gold'),
    },
    palette: {
      suitDark: sanitizeHexColor(rawPalette.suitDark, DEFAULT_BLUEPRINT_PALETTE.suitDark),
      suitMid: sanitizeHexColor(rawPalette.suitMid, DEFAULT_BLUEPRINT_PALETTE.suitMid),
      suitRim: sanitizeHexColor(rawPalette.suitRim, DEFAULT_BLUEPRINT_PALETTE.suitRim),
      skin: sanitizeHexColor(rawPalette.skin, DEFAULT_BLUEPRINT_PALETTE.skin),
      eye: sanitizeHexColor(rawPalette.eye, DEFAULT_BLUEPRINT_PALETTE.eye),
      band: sanitizeHexColor(rawPalette.band, DEFAULT_BLUEPRINT_PALETTE.band),
      bandLight: sanitizeHexColor(rawPalette.bandLight, DEFAULT_BLUEPRINT_PALETTE.bandLight),
      belt: sanitizeHexColor(rawPalette.belt, DEFAULT_BLUEPRINT_PALETTE.belt),
      steel: sanitizeHexColor(rawPalette.steel, DEFAULT_BLUEPRINT_PALETTE.steel),
      trim: sanitizeHexColor(rawPalette.trim, DEFAULT_BLUEPRINT_PALETTE.trim),
      boots: sanitizeHexColor(rawPalette.boots, DEFAULT_BLUEPRINT_PALETTE.boots),
      scarfA: sanitizeHexColor(rawPalette.scarfA, DEFAULT_BLUEPRINT_PALETTE.scarfA),
      scarfB: sanitizeHexColor(rawPalette.scarfB, DEFAULT_BLUEPRINT_PALETTE.scarfB),
    },
    isCustom: true,
    active: false,
  };
}

export const SKIN_AI_JSON_SCHEMA = {
  type: 'object',
  properties: {
    name: {
      type: 'string',
      description: 'Nama skin pendek dan keren dalam Bahasa Indonesia (2-3 kata, maks 28 karakter).',
    },
    description: {
      type: 'string',
      description: 'Deskripsi singkat menarik dalam Bahasa Indonesia (1 kalimat, maks 110 karakter).',
    },
    rarity: {
      type: 'string',
      enum: ['rare', 'epic', 'legend'],
    },
    currency: {
      type: 'string',
      enum: ['idr', 'coins', 'crystals', 'souls', 'snowflakes', 'event_tokens'],
    },
    price: {
      type: 'number',
      description: 'Harga wajar: idr=10000..25000, coins=250..1200, crystals=15..60, souls=15..50, snowflakes=15..50, event_tokens=15..50.',
    },
    yearBadge: {
      type: 'string',
      description: 'Tahun 4 digit seperti 2026.',
    },
    parts: {
      type: 'object',
      properties: {
        headgear: { type: 'string', enum: [...SKIN_HEADGEAR_IDS] },
        face: { type: 'string', enum: [...SKIN_FACE_IDS] },
        scarf: { type: 'string', enum: [...SKIN_SCARF_IDS] },
        aura: { type: 'string', enum: [...SKIN_AURA_IDS] },
      },
      required: ['headgear', 'face', 'scarf', 'aura'],
    },
    palette: {
      type: 'object',
      properties: {
        suitDark: { type: 'string', description: 'Hex #rrggbb bayangan gelap baju' },
        suitMid: { type: 'string', description: 'Hex #rrggbb warna utama baju' },
        suitRim: { type: 'string', description: 'Hex #rrggbb highlight terang baju' },
        skin: { type: 'string', description: 'Hex #rrggbb warna kulit wajah' },
        eye: { type: 'string', description: 'Hex #rrggbb warna mata menyala' },
        band: { type: 'string', description: 'Hex #rrggbb warna ikat kepala' },
        bandLight: { type: 'string', description: 'Hex #rrggbb highlight ikat kepala' },
        belt: { type: 'string', description: 'Hex #rrggbb warna sabuk' },
        steel: { type: 'string', description: 'Hex #rrggbb warna senjata/katana' },
        trim: { type: 'string', description: 'Hex #rrggbb aksen hiasan emas/terang' },
        boots: { type: 'string', description: 'Hex #rrggbb warna sepatu ninja' },
        scarfA: { type: 'string', description: 'Hex #rrggbb warna syal/sayap utama' },
        scarfB: { type: 'string', description: 'Hex #rrggbb warna syal/sayap sekunder' },
      },
      required: [
        'suitDark',
        'suitMid',
        'suitRim',
        'skin',
        'eye',
        'band',
        'bandLight',
        'belt',
        'steel',
        'trim',
        'boots',
        'scarfA',
        'scarfB',
      ],
    },
  },
  required: ['name', 'description', 'rarity', 'currency', 'price', 'yearBadge', 'parts', 'palette'],
};
