/**
 * Pure zero-DOM blueprint schema & strict sanitizer for bespoke AI-generated
 * pixel-art skins in Kage Climb. Shared by server.ts, sprites.ts, GmPanelModal,
 * and unit tests.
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

export const SKIN_PATTERN_IDS = [
  'none',
  'camo',
  'stripes',
  'spots',
  'armor',
  'scales',
  'checkers',
  'circuit',
  'flames',
  'stars',
  'bricks',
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
export type SurfacePatternId = (typeof SKIN_PATTERN_IDS)[number];
export type AllowedRarityId = (typeof SKIN_RARITY_IDS)[number];
export type AllowedCurrencyId = (typeof SKIN_CURRENCY_IDS)[number];

export interface PixelRect {
  x: number;
  y: number;
  w: number;
  h: number;
  c: string;
}

export interface CustomPixelArtSpec {
  pattern: SurfacePatternId;
  patternColors: [string, string, string];
  hideHeadband: boolean;
  hideKatana: boolean;
  useScarf: boolean;
  aura: AllowedAuraId;
  backOps: PixelRect[];
  headOps: PixelRect[];
  faceOps: PixelRect[];
  torsoOps: PixelRect[];
  legOps: PixelRect[];
}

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
  pixelArt?: CustomPixelArtSpec;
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

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function sanitizePixelOps(
  rawList: unknown,
  bounds: { minX: number; maxX: number; minY: number; maxY: number; maxW: number; maxH: number },
  maxCount: number,
  fallbackColor: string
): PixelRect[] {
  if (!Array.isArray(rawList)) return [];
  const out: PixelRect[] = [];
  for (let i = 0; i < rawList.length && out.length < maxCount; i++) {
    const item = rawList[i];
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const x = clampInt(r.x, bounds.minX, bounds.maxX, 0);
    const y = clampInt(r.y, bounds.minY, bounds.maxY, 0);
    const maxWHere = Math.max(1, Math.min(bounds.maxW, bounds.maxX - x + 1));
    const maxHHere = Math.max(1, Math.min(bounds.maxH, bounds.maxY - y + 1));
    const w = clampInt(r.w, 1, maxWHere, 1);
    const h = clampInt(r.h, 1, maxHHere, 1);
    const c = sanitizeHexColor(r.c, fallbackColor);
    out.push({ x, y, w, h, c });
  }
  return out;
}

export function sanitizeCustomPixelArt(
  raw: unknown,
  paletteFallback: SanitizedSkinBlueprint['palette'] = DEFAULT_BLUEPRINT_PALETTE
): CustomPixelArtSpec | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const pattern = sanitizeChoice(obj.pattern, SKIN_PATTERN_IDS, 'none');
  const rawPatColors = Array.isArray(obj.patternColors) ? obj.patternColors : [];
  const patternColors: [string, string, string] = [
    sanitizeHexColor(rawPatColors[0], paletteFallback.suitDark),
    sanitizeHexColor(rawPatColors[1], paletteFallback.band),
    sanitizeHexColor(rawPatColors[2], paletteFallback.trim),
  ];

  const backOps = sanitizePixelOps(
    obj.backOps,
    { minX: -18, maxX: 8, minY: -22, maxY: 14, maxW: 16, maxH: 18 },
    32,
    paletteFallback.steel
  );
  const headOps = sanitizePixelOps(
    obj.headOps,
    { minX: -12, maxX: 11, minY: -22, maxY: 2, maxW: 22, maxH: 16 },
    40,
    paletteFallback.suitMid
  );
  const faceOps = sanitizePixelOps(
    obj.faceOps,
    { minX: -9, maxX: 8, minY: -10, maxY: 3, maxW: 16, maxH: 8 },
    24,
    paletteFallback.band
  );
  const torsoOps = sanitizePixelOps(
    obj.torsoOps,
    { minX: -9, maxX: 8, minY: 0, maxY: 11, maxW: 16, maxH: 10 },
    32,
    paletteFallback.belt
  );
  const legOps = sanitizePixelOps(
    obj.legOps,
    { minX: -9, maxX: 8, minY: 9, maxY: 17, maxW: 12, maxH: 8 },
    16,
    paletteFallback.boots
  );

  // Only attach bespoke pixelArt if the AI actually supplied pattern or custom ops
  const hasLayers =
    pattern !== 'none' ||
    backOps.length > 0 ||
    headOps.length > 0 ||
    faceOps.length > 0 ||
    torsoOps.length > 0 ||
    legOps.length > 0;
  if (!hasLayers) return undefined;

  return {
    pattern,
    patternColors,
    hideHeadband: Boolean(obj.hideHeadband),
    hideKatana: Boolean(obj.hideKatana),
    useScarf: obj.useScarf === true,
    aura: sanitizeChoice(obj.aura, SKIN_AURA_IDS, 'none'),
    backOps,
    headOps,
    faceOps,
    torsoOps,
    legOps,
  };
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

  const name = sanitizeText(obj.name, 'Karakter Eksklusif AI', 32);
  const description = sanitizeText(
    obj.description,
    'Desain pixel-art kustom hasil rancangan AI untuk memanjat pohon dengan gaya.',
    140
  );
  const rarity = sanitizeChoice(obj.rarity, SKIN_RARITY_IDS, 'epic');
  const rawCurrency = sanitizeChoice(obj.currency, SKIN_CURRENCY_IDS, 'idr');
  const currency: AllowedCurrencyId = rawCurrency === 'free' ? 'idr' : rawCurrency;
  const price = sanitizePrice(obj.price, currency);
  const yearBadge =
    sanitizeText(obj.yearBadge, String(nowYear), 6).replace(/[^0-9A-Za-z]/g, '').slice(0, 6) ||
    String(nowYear);

  const meta = BLUEPRINT_RARITY_META[rarity];

  const palette: SanitizedSkinBlueprint['palette'] = {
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
  };

  const pixelArt = sanitizeCustomPixelArt(obj.pixelArt, palette);

  const result: SanitizedSkinBlueprint = {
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
      headgear: pixelArt ? 'none' : sanitizeChoice(rawParts.headgear, SKIN_HEADGEAR_IDS, 'none'),
      face: pixelArt ? 'classic' : sanitizeChoice(rawParts.face, SKIN_FACE_IDS, 'classic'),
      scarf: pixelArt
        ? pixelArt.useScarf
          ? 'short'
          : 'short'
        : sanitizeChoice(rawParts.scarf, SKIN_SCARF_IDS, 'short'),
      aura: pixelArt ? pixelArt.aura : sanitizeChoice(rawParts.aura, SKIN_AURA_IDS, 'none'),
    },
    palette,
    isCustom: true,
    active: false,
  };

  if (pixelArt) {
    result.pixelArt = pixelArt;
  }

  return result;
}

const PIXEL_RECT_SCHEMA = {
  type: 'object',
  properties: {
    x: { type: 'number', description: 'Koordinat X integer.' },
    y: { type: 'number', description: 'Koordinat Y integer.' },
    w: { type: 'number', description: 'Lebar pixel integer (>= 1).' },
    h: { type: 'number', description: 'Tinggi pixel integer (>= 1).' },
    c: { type: 'string', description: 'Warna hex #rrggbb.' },
  },
  required: ['x', 'y', 'w', 'h', 'c'],
};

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
    palette: {
      type: 'object',
      properties: {
        suitDark: { type: 'string' },
        suitMid: { type: 'string' },
        suitRim: { type: 'string' },
        skin: { type: 'string' },
        eye: { type: 'string' },
        band: { type: 'string' },
        bandLight: { type: 'string' },
        belt: { type: 'string' },
        steel: { type: 'string' },
        trim: { type: 'string' },
        boots: { type: 'string' },
        scarfA: { type: 'string' },
        scarfB: { type: 'string' },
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
    pixelArt: {
      type: 'object',
      properties: {
        pattern: {
          type: 'string',
          enum: [...SKIN_PATTERN_IDS],
          description: 'Pola tekstur permukaan baju & celana. WAJIB pilih camo untuk tentara/militer/loreng, stripes untuk harimau/sporty, armor untuk robot/ksatria, scales untuk naga/ular, circuit untuk cyber/neon, spots untuk hewan bertotol, stars untuk galaksi, flames untuk api.',
        },
        patternColors: {
          type: 'array',
          items: { type: 'string' },
          description: 'Tepat 3 warna hex #rrggbb kontras untuk pola permukaan (mis. camo: ["#2d3b1f", "#7c6d42", "#1a2114"]).',
        },
        hideHeadband: {
          type: 'boolean',
          description: 'Set true agar ikat kepala ninja standar disembunyikan (pakai helm, topi, telinga, mahkota, kubah astronot kustom di headOps).',
        },
        hideKatana: {
          type: 'boolean',
          description: 'Set true agar katana standar disembunyikan (gambar senapan, ransel, antena, jetpack, sayap, tongkat sihir, dll di backOps).',
        },
        useScarf: {
          type: 'boolean',
          description: 'Set false untuk tentara, robot, astronot, polisi, dll yang tidak memakai syal ninja panjang.',
        },
        aura: {
          type: 'string',
          enum: [...SKIN_AURA_IDS],
          description: 'Efek partikel aura opsional; gunakan "none" untuk tema realistis seperti tentara/polisi.',
        },
        backOps: {
          type: 'array',
          items: PIXEL_RECT_SCHEMA,
          description: 'Layer belakang (x:-18..8, y:-22..14). Gambar ransel taktis, antena radio, senapan diagonal, jetpack, sayap, ekor, perisai, atau jubah. Sertakan outline gelap #0b0812 di belakang detail.',
        },
        headOps: {
          type: 'array',
          items: PIXEL_RECT_SCHEMA,
          description: 'Layer kepala & topi/helm (x:-12..11, y:-22..2). Kepala dasar berada di x:-6..5, y:-10..-2. Gambar helm tentara berkubah + pinggiran, topi bajak laut, telinga, rambut, tanduk, mahkota, atau helm astronot dengan outline #0b0812.',
        },
        faceOps: {
          type: 'array',
          items: PIXEL_RECT_SCHEMA,
          description: 'Layer wajah (x:-9..8, y:-10..3). Bukaan wajah/mata ada di x:-3..4, y:-4..-2. Gambar kacamata taktis, visor neon, masker gas, corengan loreng wajah, jenggot, atau paruh.',
        },
        torsoOps: {
          type: 'array',
          items: PIXEL_RECT_SCHEMA,
          description: 'Layer dada & badan (x:-9..8, y:0..11). Dada dasar berada di x:-5..4, y:1..9. Gambar rompi anti peluru, kantong amunisi, sabuk silang, emblem, dasi, reaktor dada, atau pelat baja.',
        },
        legOps: {
          type: 'array',
          items: PIXEL_RECT_SCHEMA,
          description: 'Layer kaki & sepatu (x:-9..8, y:9..17). Kaki idle di x:-5..-2 dan x:2..5, y:10..16. Gambar pelindung lutut, tali sepatu bot tempur, sarung pistol paha.',
        },
      },
      required: [
        'pattern',
        'patternColors',
        'hideHeadband',
        'hideKatana',
        'useScarf',
        'aura',
        'backOps',
        'headOps',
        'faceOps',
        'torsoOps',
        'legOps',
      ],
    },
  },
  required: ['name', 'description', 'rarity', 'currency', 'price', 'yearBadge', 'palette', 'pixelArt'],
};
