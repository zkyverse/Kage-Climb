import type { CustomPixelArtSpec } from './skinBlueprint';

export type BuiltinSkinId =
  | 'default'
  | 'ranting'
  | 'angin'
  | 'natal2026'
  | 'naga_merah'
  | 'shogun_celestial'
  | 'midnight'
  | 'rubah_bayangan'
  | 'samurai_baja'
  | 'roh_biru'
  | 'pemburu_jiwa'
  | 'petir_ungu'
  | 'iblis_merah'
  | 'iblis_hitam'
  | 'malaikat_cahaya'
  | 'raja_kematian'
  | 'sutra_noir'
  | 'ksatria_es'
  | 'phoenix_bara'
  | 'viper_racun'
  | 'kaisar_naga_emas'
  | 'samurai_bulan_darah'
  | 'malaikat_jatuh'
  | 'kaisar_emas_50'
  | 'panda_gemoy'
  | 'gm_creator';

export type NinjaSkinId = string;

export type SkinRarity = 'common' | 'rare' | 'epic' | 'legend';
export type SkinCurrency = 'free' | 'coins' | 'crystals' | 'snowflakes' | 'event_tokens' | 'souls' | 'idr';

export type SkinHeadgearId =
  | 'none'
  | 'peci'
  | 'sorban'
  | 'antlers'
  | 'caping'
  | 'crown'
  | 'ribbon_id'
  | 'santa_hat'
  | 'gold_band'
  | 'demon_horns_red'
  | 'demon_horns_black'
  | 'angel_halo'
  | 'moon_crescent'
  | 'samurai_crest'
  | 'kitsune_ears'
  | 'void_crown'
  | 'dragon_horns_gold'
  | 'crimson_moon'
  | 'ice_crown';

export type SkinFaceId =
  | 'classic'
  | 'kitsune'
  | 'santa_beard'
  | 'glasses'
  | 'glow_eyes'
  | 'gold_mask'
  | 'viper_mask';

export type SkinScarfId =
  | 'short'
  | 'long'
  | 'wide_sash'
  | 'cape'
  | 'wings'
  | 'angel_wings'
  | 'demon_wings'
  | 'soul_cloak'
  | 'silk_drape'
  | 'fallen_wings'
  | 'phoenix_wings';

export type SkinAuraId =
  | 'none'
  | 'fire'
  | 'snow'
  | 'lantern_gold'
  | 'moon_purple'
  | 'merdeka'
  | 'soul_wisp'
  | 'angel_light'
  | 'hellfire'
  | 'midnight_stars'
  | 'champagne_glint'
  | 'frost_shards'
  | 'sakura'
  | 'venom_mist'
  | 'blood_moon'
  | 'imperial_gold'
  | 'love_hearts';

export interface SkinParts {
  headgear: SkinHeadgearId;
  face: SkinFaceId;
  scarf: SkinScarfId;
  aura: SkinAuraId;
}

export interface NinjaSkinPalette {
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
}

export interface NinjaSkinDef {
  id: NinjaSkinId;
  name: string;
  rarity: SkinRarity;
  rarityLabel: string;
  rarityColor: string;
  currency: SkinCurrency;
  price: number;
  defaultDiscountPrice?: number;
  unlockLevel?: number;
  description: string;
  yearBadge?: string;
  specialFeature?: 'antlers' | 'dragon' | 'celestial' | 'gm_avatar' | 'panda_gemoy';
  limitedOffer?: boolean;
  parts?: SkinParts;
  pixelArt?: CustomPixelArtSpec;
  palette: NinjaSkinPalette;
  isCustom?: boolean;
  gmOnly?: boolean;
  active?: boolean;
}

export interface SkinPriceOverride {
  currency?: SkinCurrency;
  price?: number;
  priceStars?: number | null;
  discountPrice?: number | null;
  discountEnabled?: boolean;
  active?: boolean;
  limitedOffer?: boolean;
  limitedBadge?: string;
  limitedSubtitle?: string;
}

export interface ResolvedSkinPricing {
  currency: SkinCurrency;
  originalPrice: number;
  finalPrice: number;
  priceStars?: number | null;
  hasDiscount: boolean;
  discountPercent: number;
  active: boolean;
  limitedOffer: boolean;
  limitedBadge?: string;
  limitedSubtitle?: string;
}

export interface ShopBundleDef {
  id: string;
  name: string;
  skinId: NinjaSkinId;
  emoteId: string;
  currency: SkinCurrency;
  originalPrice: number;
  finalPrice: number;
  priceStars?: number | null;
  badge?: string;
  description?: string;
  active: boolean;
}

export interface ResolvedBundlePricing {
  currency: SkinCurrency;
  originalPrice: number;
  finalPrice: number;
  hasDiscount: boolean;
  discountPercent: number;
}

export const HEADGEAR_OPTIONS: Array<{ id: SkinHeadgearId; label: string }> = [
  { id: 'none', label: 'Tanpa Topi' },
  { id: 'peci', label: 'Peci' },
  { id: 'sorban', label: 'Sorban' },
  { id: 'antlers', label: 'Tanduk Rusa' },
  { id: 'caping', label: 'Caping' },
  { id: 'crown', label: 'Mahkota' },
  { id: 'ribbon_id', label: 'Pita Merdeka' },
  { id: 'santa_hat', label: 'Topi Santa' },
  { id: 'gold_band', label: 'Ikat Emas' },
  { id: 'demon_horns_red', label: 'Tanduk Iblis Merah' },
  { id: 'demon_horns_black', label: 'Tanduk Iblis Hitam' },
  { id: 'angel_halo', label: 'Halo Malaikat' },
  { id: 'moon_crescent', label: 'Sabit Malam' },
  { id: 'samurai_crest', label: 'Jambul Samurai' },
  { id: 'kitsune_ears', label: 'Telinga Rubah' },
  { id: 'void_crown', label: 'Mahkota Kegelapan' },
  { id: 'dragon_horns_gold', label: 'Tanduk Naga Emas' },
  { id: 'crimson_moon', label: 'Sabit Bulan Darah' },
  { id: 'ice_crown', label: 'Mahkota Es' },
];

export const FACE_OPTIONS: Array<{ id: SkinFaceId; label: string }> = [
  { id: 'classic', label: 'Klasik' },
  { id: 'kitsune', label: 'Topeng Kitsune' },
  { id: 'santa_beard', label: 'Jenggot Santa' },
  { id: 'glasses', label: 'Kacamata Keren' },
  { id: 'glow_eyes', label: 'Mata Menyala' },
  { id: 'gold_mask', label: 'Topeng Emas' },
  { id: 'viper_mask', label: 'Topeng Viper' },
];

export const SCARF_OPTIONS: Array<{ id: SkinScarfId; label: string }> = [
  { id: 'short', label: 'Pendek' },
  { id: 'long', label: 'Panjang' },
  { id: 'wide_sash', label: 'Selempang' },
  { id: 'cape', label: 'Jubah' },
  { id: 'wings', label: 'Sayap' },
  { id: 'angel_wings', label: 'Sayap Malaikat' },
  { id: 'demon_wings', label: 'Sayap Iblis' },
  { id: 'soul_cloak', label: 'Jubah Roh' },
  { id: 'silk_drape', label: 'Selendang Sutra' },
  { id: 'fallen_wings', label: 'Sayap Malaikat Jatuh' },
  { id: 'phoenix_wings', label: 'Sayap Phoenix' },
];

export const AURA_OPTIONS: Array<{ id: SkinAuraId; label: string }> = [
  { id: 'none', label: 'Polos' },
  { id: 'fire', label: 'Api' },
  { id: 'snow', label: 'Salju' },
  { id: 'lantern_gold', label: 'Lentera Emas' },
  { id: 'moon_purple', label: 'Bulan Ungu' },
  { id: 'merdeka', label: 'Merah Putih' },
  { id: 'soul_wisp', label: 'Api Roh' },
  { id: 'angel_light', label: 'Cahaya Surga' },
  { id: 'hellfire', label: 'Api Neraka' },
  { id: 'midnight_stars', label: 'Bintang Malam' },
  { id: 'champagne_glint', label: 'Kilau Champagne' },
  { id: 'frost_shards', label: 'Serpihan Es' },
  { id: 'sakura', label: 'Kelopak Sakura' },
  { id: 'venom_mist', label: 'Kabut Racun' },
  { id: 'blood_moon', label: 'Bulan Darah' },
  { id: 'imperial_gold', label: 'Emas Kaisar' },
  { id: 'love_hearts', label: 'Hati Cinta' },
];

export const RARITY_META: Record<SkinRarity, { label: string; color: string }> = {
  common: { label: 'Bawaan', color: '#b8a5cc' },
  rare: { label: 'Langka', color: '#74c0fc' },
  epic: { label: 'Epic · Event', color: '#63e6be' },
  legend: { label: 'Legend', color: '#ffd43b' },
};

export const NINJA_SKINS: NinjaSkinDef[] = [
  {
    id: 'default',
    name: 'Shinobi Dasar',
    rarity: 'common',
    rarityLabel: 'Bawaan',
    rarityColor: '#b8a5cc',
    currency: 'free',
    price: 0,
    description: 'Seragam klasik klan bayangan.',
    parts: { headgear: 'none', face: 'classic', scarf: 'long', aura: 'none' },
    palette: {
      suitDark: '#181e30',
      suitMid: '#2f3d5c',
      suitRim: '#6580ab',
      skin: '#f2c39d',
      eye: '#120a14',
      band: '#e03131',
      bandLight: '#ff6b6b',
      belt: '#e03131',
      steel: '#dce5f0',
      trim: '#d4a359',
      boots: '#e2e8f0',
      scarfA: '#e03131',
      scarfB: '#ff6b6b',
    },
  },
  {
    id: 'ranting',
    name: 'Kage Ranting',
    rarity: 'rare',
    rarityLabel: 'Langka',
    rarityColor: '#8ce99a',
    currency: 'coins',
    price: 250,
    description: 'Penyamaran hutan bambu rimbun.',
    parts: { headgear: 'caping', face: 'classic', scarf: 'short', aura: 'none' },
    palette: {
      suitDark: '#14261c',
      suitMid: '#234a31',
      suitRim: '#52b788',
      skin: '#f2c39d',
      eye: '#120a14',
      band: '#d4a359',
      bandLight: '#ffe066',
      belt: '#74c69d',
      steel: '#d8f3dc',
      trim: '#ffd43b',
      boots: '#d8f3dc',
      scarfA: '#40916c',
      scarfB: '#95d5b2',
    },
  },
  {
    id: 'angin',
    name: 'Angin Biru',
    rarity: 'rare',
    rarityLabel: 'Langka',
    rarityColor: '#74c0fc',
    currency: 'coins',
    price: 400,
    description: 'Zirah ringan secepat badai.',
    parts: { headgear: 'gold_band', face: 'glasses', scarf: 'cape', aura: 'none' },
    palette: {
      suitDark: '#0f213b',
      suitMid: '#1d4e89',
      suitRim: '#48cae4',
      skin: '#f2c39d',
      eye: '#0b192c',
      band: '#00b4d8',
      bandLight: '#caf0f8',
      belt: '#ffd43b',
      steel: '#e0fbfc',
      trim: '#90e0ef',
      boots: '#e0fbfc',
      scarfA: '#0096c7',
      scarfB: '#90e0ef',
    },
  },
  {
    id: 'natal2026',
    name: 'Santa Rusa',
    rarity: 'epic',
    rarityLabel: 'Epic · Event',
    rarityColor: '#63e6be',
    currency: 'snowflakes',
    price: 180,
    yearBadge: '2026',
    specialFeature: 'antlers',
    description: 'Kostum natal tanduk rusa edisi klasik 2026.',
    parts: { headgear: 'antlers', face: 'santa_beard', scarf: 'cape', aura: 'snow' },
    palette: {
      suitDark: '#6b121c',
      suitMid: '#c92a2a',
      suitRim: '#ff8787',
      skin: '#f5cfa8',
      eye: '#1c0b10',
      band: '#f8f9fa',
      bandLight: '#ffffff',
      belt: '#212529',
      steel: '#a5f3fc',
      trim: '#ffd43b',
      boots: '#f8f9fa',
      scarfA: '#f8f9fa',
      scarfB: '#ff6b6b',
    },
  },
  {
    id: 'naga_merah',
    name: 'Naga Merah',
    rarity: 'epic',
    rarityLabel: 'Epic',
    rarityColor: '#ff8787',
    currency: 'crystals',
    price: 60,
    specialFeature: 'dragon',
    description: 'Zirah sisik naga dengan mata membara.',
    parts: { headgear: 'crown', face: 'glow_eyes', scarf: 'wings', aura: 'fire' },
    palette: {
      suitDark: '#1c0b10',
      suitMid: '#4f121f',
      suitRim: '#e03131',
      skin: '#f2c39d',
      eye: '#ffd43b',
      band: '#ff922b',
      bandLight: '#fff3bf',
      belt: '#d4a359',
      steel: '#ffc078',
      trim: '#ffd43b',
      boots: '#ff8787',
      scarfA: '#d9480f',
      scarfB: '#ffd43b',
    },
  },
  {
    id: 'shogun_celestial',
    name: 'Shogun Celestial',
    rarity: 'legend',
    rarityLabel: 'Legend',
    rarityColor: '#ffd43b',
    currency: 'crystals',
    price: 150,
    specialFeature: 'celestial',
    description: 'Satu-satunya zirah emas surgawi bercahaya.',
    parts: { headgear: 'crown', face: 'gold_mask', scarf: 'wings', aura: 'moon_purple' },
    palette: {
      suitDark: '#1b1128',
      suitMid: '#3b2452',
      suitRim: '#ffd43b',
      skin: '#f5d2b0',
      eye: '#fff9db',
      band: '#f59f00',
      bandLight: '#fff9db',
      belt: '#ffd43b',
      steel: '#fff3bf',
      trim: '#ffe066',
      boots: '#ffd43b',
      scarfA: '#f59f00',
      scarfB: '#fff9db',
    },
  },
  // --- 3 New Langka (Koin) ---
  {
    id: 'midnight',
    name: 'Shinobi Midnight',
    rarity: 'rare',
    rarityLabel: 'Langka',
    rarityColor: '#74c0fc',
    currency: 'coins',
    price: 450,
    description: 'Penjaga tengah malam berjambul sabit perak.',
    parts: { headgear: 'moon_crescent', face: 'glow_eyes', scarf: 'cape', aura: 'midnight_stars' },
    palette: {
      suitDark: '#0b1026',
      suitMid: '#18244f',
      suitRim: '#748ffc',
      skin: '#e8c2a6',
      eye: '#74c0fc',
      band: '#3b5bdb',
      bandLight: '#dbe4ff',
      belt: '#a5d8ff',
      steel: '#edf2ff',
      trim: '#74c0fc',
      boots: '#bac8ff',
      scarfA: '#1c2c66',
      scarfB: '#a5d8ff',
    },
  },
  {
    id: 'rubah_bayangan',
    name: 'Rubah Senja',
    rarity: 'rare',
    rarityLabel: 'Langka',
    rarityColor: '#ffa94d',
    currency: 'coins',
    price: 520,
    description: 'Bertelinga rubah & topeng kitsune lincah.',
    parts: { headgear: 'kitsune_ears', face: 'kitsune', scarf: 'wide_sash', aura: 'none' },
    palette: {
      suitDark: '#261410',
      suitMid: '#5c2c1d',
      suitRim: '#ff922b',
      skin: '#f5cfa8',
      eye: '#ffe066',
      band: '#f76707',
      bandLight: '#fff4e6',
      belt: '#f8f9fa',
      steel: '#ffe8cc',
      trim: '#ffd43b',
      boots: '#f8f9fa',
      scarfA: '#f76707',
      scarfB: '#fff4e6',
    },
  },
  {
    id: 'samurai_baja',
    name: 'Ronin Baja',
    rarity: 'rare',
    rarityLabel: 'Langka',
    rarityColor: '#adb5bd',
    currency: 'coins',
    price: 600,
    description: 'Zirah baja kabuto berjambul kuningan tajam.',
    parts: { headgear: 'samurai_crest', face: 'classic', scarf: 'short', aura: 'none' },
    palette: {
      suitDark: '#1a1e24',
      suitMid: '#343a40',
      suitRim: '#adb5bd',
      skin: '#efc29e',
      eye: '#120a14',
      band: '#c92a2a',
      bandLight: '#ff8787',
      belt: '#d4a359',
      steel: '#f1f3f5',
      trim: '#ffd43b',
      boots: '#ced4da',
      scarfA: '#c92a2a',
      scarfB: '#ffd43b',
    },
  },
  // --- 3 New Epic (2 Soul + 1 Crystal) ---
  {
    id: 'roh_biru',
    name: 'Roh Biru',
    rarity: 'epic',
    rarityLabel: 'Epic · Soul',
    rarityColor: '#66d9e8',
    currency: 'souls',
    price: 110,
    description: 'Roh pengembara berjubah kabut arwah biru.',
    parts: { headgear: 'void_crown', face: 'glow_eyes', scarf: 'soul_cloak', aura: 'soul_wisp' },
    palette: {
      suitDark: '#0b2229',
      suitMid: '#134e5e',
      suitRim: '#66d9e8',
      skin: '#c5f6fa',
      eye: '#e3fafc',
      band: '#22b8cf',
      bandLight: '#e3fafc',
      belt: '#66d9e8',
      steel: '#e3fafc',
      trim: '#99e9f2',
      boots: '#99e9f2',
      scarfA: '#15aabf',
      scarfB: '#c5f6fa',
    },
  },
  {
    id: 'pemburu_jiwa',
    name: 'Pemburu Jiwa',
    rarity: 'epic',
    rarityLabel: 'Epic · Soul',
    rarityColor: '#a9e34b',
    currency: 'souls',
    price: 140,
    description: 'Topeng emas pemanen roh malam berbaju giok.',
    parts: { headgear: 'moon_crescent', face: 'gold_mask', scarf: 'soul_cloak', aura: 'soul_wisp' },
    palette: {
      suitDark: '#0d1f1d',
      suitMid: '#1a3b38',
      suitRim: '#63e6be',
      skin: '#d3f9d8',
      eye: '#99e9f2',
      band: '#20c997',
      bandLight: '#c3fae8',
      belt: '#ffd43b',
      steel: '#e6fcf5',
      trim: '#ffd43b',
      boots: '#63e6be',
      scarfA: '#0ca678',
      scarfB: '#c084fc',
    },
  },
  {
    id: 'petir_ungu',
    name: 'Petir Ungu',
    rarity: 'epic',
    rarityLabel: 'Epic',
    rarityColor: '#b197fc',
    currency: 'crystals',
    price: 75,
    description: 'Shinobi badai halilintar ungu bercahaya.',
    parts: { headgear: 'samurai_crest', face: 'glow_eyes', scarf: 'cape', aura: 'moon_purple' },
    palette: {
      suitDark: '#1b0f30',
      suitMid: '#3f226b',
      suitRim: '#b197fc',
      skin: '#f2c39d',
      eye: '#ffe066',
      band: '#7048e8',
      bandLight: '#e5dbff',
      belt: '#ffd43b',
      steel: '#f3f0ff',
      trim: '#ffd43b',
      boots: '#d0bfff',
      scarfA: '#5f3dc4',
      scarfB: '#ffe066',
    },
  },
  // --- 2 Exclusive Real-Money Demon Skins (Base Rp 15.000, default promo Rp 10.000 / 33% OFF) ---
  {
    id: 'iblis_merah',
    name: 'Iblis Merah',
    rarity: 'legend',
    rarityLabel: 'Eksklusif · QRIS',
    rarityColor: '#ff6b6b',
    currency: 'idr',
    price: 15000,
    defaultDiscountPrice: 10000,
    description: 'Oni bertanduk merah menyala & sayap api neraka.',
    parts: { headgear: 'demon_horns_red', face: 'glow_eyes', scarf: 'demon_wings', aura: 'hellfire' },
    palette: {
      suitDark: '#24070b',
      suitMid: '#6e1019',
      suitRim: '#ff4d4f',
      skin: '#f2b8a2',
      eye: '#ffd43b',
      band: '#ff3b30',
      bandLight: '#ffc9c9',
      belt: '#ffd43b',
      steel: '#ffa8a8',
      trim: '#ffd43b',
      boots: '#c92a2a',
      scarfA: '#7a0a12',
      scarfB: '#ff4d4f',
    },
  },
  {
    id: 'iblis_hitam',
    name: 'Iblis Hitam',
    rarity: 'legend',
    rarityLabel: 'Eksklusif · QRIS',
    rarityColor: '#da77f2',
    currency: 'idr',
    price: 15000,
    defaultDiscountPrice: 10000,
    description: 'Raja iblis obsidian bertanduk tajam & bara ungu.',
    parts: { headgear: 'demon_horns_black', face: 'glow_eyes', scarf: 'demon_wings', aura: 'hellfire' },
    palette: {
      suitDark: '#09070d',
      suitMid: '#1f1829',
      suitRim: '#862e9c',
      skin: '#cfc2de',
      eye: '#ff3b30',
      band: '#2b0f2e',
      bandLight: '#ff6b6b',
      belt: '#e03131',
      steel: '#b197fc',
      trim: '#ff6b6b',
      boots: '#212529',
      scarfA: '#110a1a',
      scarfB: '#c92a2a',
    },
  },
  {
    id: 'malaikat_cahaya',
    name: 'Malaikat Cahaya',
    rarity: 'legend',
    rarityLabel: 'Legend · Soul',
    rarityColor: '#fff3bf',
    currency: 'souls',
    price: 220,
    description: 'Halo emas bercahaya & sayap putih surgawi lebar.',
    parts: { headgear: 'angel_halo', face: 'classic', scarf: 'angel_wings', aura: 'angel_light' },
    palette: {
      suitDark: '#c9d6e8',
      suitMid: '#f8f9fa',
      suitRim: '#ffffff',
      skin: '#f5d2b0',
      eye: '#1c7ed6',
      band: '#ffd43b',
      bandLight: '#fff9db',
      belt: '#ffd43b',
      steel: '#ffffff',
      trim: '#fcc419',
      boots: '#ffd43b',
      scarfA: '#ffffff',
      scarfB: '#ffd43b',
    },
  },
  {
    id: 'raja_kematian',
    name: 'Raja Kematian',
    rarity: 'legend',
    rarityLabel: 'Legend',
    rarityColor: '#ffd43b',
    currency: 'crystals',
    price: 180,
    description: 'Penguasa bayangan bermahkota kegelapan & jubah roh.',
    parts: { headgear: 'void_crown', face: 'gold_mask', scarf: 'soul_cloak', aura: 'moon_purple' },
    palette: {
      suitDark: '#0d0917',
      suitMid: '#24143d',
      suitRim: '#c084fc',
      skin: '#e5dbff',
      eye: '#ffd43b',
      band: '#ffd43b',
      bandLight: '#fff9db',
      belt: '#c084fc',
      steel: '#f3f0ff',
      trim: '#ffd43b',
      boots: '#ffd43b',
      scarfA: '#3b0764',
      scarfB: '#ffd43b',
    },
  },
  // --- Legend Soul Skin (moved from QRIS to Soul currency) ---
  {
    id: 'sutra_noir',
    name: 'Sutra Noir',
    rarity: 'legend',
    rarityLabel: 'Legend · Soul',
    rarityColor: '#f3d5a5',
    currency: 'souls',
    price: 190,
    description: 'Sutra obsidian & lis emas champagne yang tenang, mewah, dan elegan.',
    parts: { headgear: 'gold_band', face: 'classic', scarf: 'silk_drape', aura: 'champagne_glint' },
    palette: {
      suitDark: '#100f14',
      suitMid: '#1f1d26',
      suitRim: '#d9be8b',
      skin: '#f2c8a7',
      eye: '#141118',
      band: '#c9a86a',
      bandLight: '#f7ebd2',
      belt: '#e6c98e',
      steel: '#f5efe2',
      trim: '#e6c98e',
      boots: '#f5efe2',
      scarfA: '#f5efe2',
      scarfB: '#c9a86a',
    },
  },
  // --- New Recommended Epic (Crystal & Soul) ---
  {
    id: 'ksatria_es',
    name: 'Ksatria Es',
    rarity: 'epic',
    rarityLabel: 'Epic · Crystal',
    rarityColor: '#74c0fc',
    currency: 'crystals',
    price: 65,
    description: 'Zirah kristal es permanen bermahkota beku & aura serpihan salju.',
    parts: { headgear: 'ice_crown', face: 'glow_eyes', scarf: 'cape', aura: 'frost_shards' },
    palette: {
      suitDark: '#0a1d33',
      suitMid: '#1a4971',
      suitRim: '#74c0fc',
      skin: '#e3f2fd',
      eye: '#a5f3fc',
      band: '#339af0',
      bandLight: '#e7f5ff',
      belt: '#a5f3fc',
      steel: '#f0faff',
      trim: '#74c0fc',
      boots: '#d0ebff',
      scarfA: '#1971c2',
      scarfB: '#d0ebff',
    },
  },
  {
    id: 'phoenix_bara',
    name: 'Phoenix Bara',
    rarity: 'epic',
    rarityLabel: 'Epic · Soul',
    rarityColor: '#ffa94d',
    currency: 'souls',
    price: 130,
    description: 'Sayap phoenix membara oranye-emas dengan aura api abadi.',
    parts: { headgear: 'samurai_crest', face: 'glow_eyes', scarf: 'phoenix_wings', aura: 'fire' },
    palette: {
      suitDark: '#2b0d09',
      suitMid: '#6e1f14',
      suitRim: '#ff922b',
      skin: '#f5cfa8',
      eye: '#ffe066',
      band: '#e8590c',
      bandLight: '#ffd8a8',
      belt: '#ffd43b',
      steel: '#fff4e6',
      trim: '#ffd43b',
      boots: '#f76707',
      scarfA: '#d9480f',
      scarfB: '#ffd43b',
    },
  },
  {
    id: 'viper_racun',
    name: 'Viper Racun',
    rarity: 'epic',
    rarityLabel: 'Epic · Soul',
    rarityColor: '#69db7c',
    currency: 'souls',
    price: 120,
    description: 'Pembunuh bayangan bertopeng viper hijau neon & kabut beracun.',
    parts: { headgear: 'moon_crescent', face: 'viper_mask', scarf: 'soul_cloak', aura: 'venom_mist' },
    palette: {
      suitDark: '#0a140f',
      suitMid: '#152e21',
      suitRim: '#51cf66',
      skin: '#d3f9d8',
      eye: '#8ce99a',
      band: '#2b8a3e',
      bandLight: '#b2f2bb',
      belt: '#69db7c',
      steel: '#ebfbee',
      trim: '#8ce99a',
      boots: '#2b8a3e',
      scarfA: '#18422b',
      scarfB: '#69db7c',
    },
  },
  // --- New Recommended Legend (Crystal & Soul) ---
  {
    id: 'kaisar_naga_emas',
    name: 'Kaisar Naga Emas',
    rarity: 'legend',
    rarityLabel: 'Legend · Crystal',
    rarityColor: '#ffd43b',
    currency: 'crystals',
    price: 170,
    description: 'Putih giok & emas kekaisaran bertanduk naga emas bercahaya.',
    parts: { headgear: 'dragon_horns_gold', face: 'gold_mask', scarf: 'silk_drape', aura: 'imperial_gold' },
    palette: {
      suitDark: '#16302b',
      suitMid: '#f8f9fa',
      suitRim: '#ffd43b',
      skin: '#f5d2b0',
      eye: '#ffd43b',
      band: '#0ca678',
      bandLight: '#ffd43b',
      belt: '#ffd43b',
      steel: '#fff9db',
      trim: '#ffd43b',
      boots: '#0ca678',
      scarfA: '#099268',
      scarfB: '#ffd43b',
    },
  },
  {
    id: 'samurai_bulan_darah',
    name: 'Samurai Bulan Darah',
    rarity: 'legend',
    rarityLabel: 'Legend · Crystal',
    rarityColor: '#ff6b6b',
    currency: 'crystals',
    price: 160,
    description: 'Hitam pekat & merah karmesin bersabit bulan darah menyala.',
    parts: { headgear: 'crimson_moon', face: 'glow_eyes', scarf: 'soul_cloak', aura: 'blood_moon' },
    palette: {
      suitDark: '#0c070a',
      suitMid: '#240c14',
      suitRim: '#e03131',
      skin: '#ead0cb',
      eye: '#ff4d4f',
      band: '#c92a2a',
      bandLight: '#ffa8a8',
      belt: '#ff6b6b',
      steel: '#ffe3e3',
      trim: '#e03131',
      boots: '#4a0d16',
      scarfA: '#7a0a12',
      scarfB: '#ff4d4f',
    },
  },
  {
    id: 'malaikat_jatuh',
    name: 'Malaikat Jatuh',
    rarity: 'legend',
    rarityLabel: 'Legend · Soul',
    rarityColor: '#e599f7',
    currency: 'souls',
    price: 240,
    description: 'Pasangan kontras Malaikat Cahaya — sayap hitam-putih & aura kelam emas.',
    parts: { headgear: 'angel_halo', face: 'glow_eyes', scarf: 'fallen_wings', aura: 'moon_purple' },
    palette: {
      suitDark: '#140c21',
      suitMid: '#2b1942',
      suitRim: '#d0bfff',
      skin: '#e8d9f0',
      eye: '#ffd43b',
      band: '#7048e8',
      bandLight: '#ffd43b',
      belt: '#ffd43b',
      steel: '#f8f9fa',
      trim: '#ffd43b',
      boots: '#1c112b',
      scarfA: '#160d24',
      scarfB: '#f8f9fa',
    },
  },
  // --- Exclusive Account Level 50 Milestone Reward Skin ---
  {
    id: 'kaisar_emas_50',
    name: 'Kaisar Emas',
    rarity: 'legend',
    rarityLabel: 'Hadiah Lv.50',
    rarityColor: '#ffe066',
    currency: 'free',
    price: 0,
    unlockLevel: 50,
    yearBadge: 'LV.50',
    description: 'Eksklusif terbuka otomatis bagi Shinobi yang mencapai Level 50!',
    parts: { headgear: 'crown', face: 'gold_mask', scarf: 'phoenix_wings', aura: 'imperial_gold' },
    palette: {
      suitDark: '#1c1406',
      suitMid: '#4a3109',
      suitRim: '#ffd43b',
      skin: '#f5d2b0',
      eye: '#fff9db',
      band: '#f59f00',
      bandLight: '#fff9db',
      belt: '#ffd43b',
      steel: '#fff3bf',
      trim: '#ffe066',
      boots: '#ffd43b',
      scarfA: '#d97706',
      scarfB: '#fff9db',
    },
  },
  // --- Exclusive Limited-Offer QRIS Skin (No Emote Bundled) ---
  {
    id: 'panda_gemoy',
    name: 'Panda Gemoy',
    rarity: 'legend',
    rarityLabel: 'Penawaran Terbatas',
    rarityColor: '#ff87b2',
    currency: 'idr',
    price: 15000,
    yearBadge: 'LIMITED',
    limitedOffer: true,
    specialFeature: 'panda_gemoy',
    description: 'Panda bulat gemoy edisi penawaran terbatas berlatar penuh cinta!',
    parts: { headgear: 'none', face: 'classic', scarf: 'short', aura: 'love_hearts' },
    palette: {
      suitDark: '#16161b',
      suitMid: '#f8f9fa',
      suitRim: '#ffffff',
      skin: '#f8f9fa',
      eye: '#141418',
      band: '#ff6b9d',
      bandLight: '#ffc2d7',
      belt: '#18181f',
      steel: '#ffffff',
      trim: '#ff87b2',
      boots: '#18181f',
      scarfA: '#ff6b9d',
      scarfB: '#ffd4e5',
    },
  },
  // --- GM-Exclusive Personal Avatar (Hidden from non-GM shops) ---
  {
    id: 'gm_creator',
    name: 'Sang GM',
    rarity: 'legend',
    rarityLabel: 'Khusus GM',
    rarityColor: '#ff6b6b',
    currency: 'free',
    price: 0,
    gmOnly: true,
    specialFeature: 'gm_avatar',
    description: 'Kemeja putih, dasi merah & pin emas — eksklusif hanya untuk akun Game Master.',
    parts: { headgear: 'none', face: 'classic', scarf: 'short', aura: 'none' },
    palette: {
      suitDark: '#161a24',
      suitMid: '#f8f9fa',
      suitRim: '#dce4ef',
      skin: '#f0be96',
      eye: '#160e0e',
      band: '#c92a2a',
      bandLight: '#ff6b6b',
      belt: '#212529',
      steel: '#ffd43b',
      trim: '#ffd43b',
      boots: '#14161c',
      scarfA: '#b01e2b',
      scarfB: '#ffd43b',
    },
  },
];

export interface SkinPresetTemplate {
  key: string;
  label: string;
  name: string;
  rarity: SkinRarity;
  yearBadge: string;
  currency: SkinCurrency;
  price: number;
  description: string;
  parts: SkinParts;
  palette: NinjaSkinPalette;
}

export const SKIN_PRESETS: SkinPresetTemplate[] = [
  {
    key: 'idul_fitri',
    label: 'Idul Fitri',
    name: 'Pendekar Ketupat',
    rarity: 'epic',
    yearBadge: String(new Date().getFullYear()),
    currency: 'event_tokens',
    price: 120,
    description: 'Busana kemenangan Lebaran berpeci & selempang zamrud.',
    parts: { headgear: 'peci', face: 'classic', scarf: 'wide_sash', aura: 'lantern_gold' },
    palette: {
      suitDark: '#0b2e1e',
      suitMid: '#186a44',
      suitRim: '#63e6be',
      skin: '#f2c39d',
      eye: '#120a14',
      band: '#ffd43b',
      bandLight: '#fff9db',
      belt: '#ffd43b',
      steel: '#e6fcf5',
      trim: '#ffd43b',
      boots: '#f8f9fa',
      scarfA: '#f8f9fa',
      scarfB: '#ffd43b',
    },
  },
  {
    key: 'idul_adha',
    label: 'Idul Adha',
    name: 'Ksatria Qurban',
    rarity: 'epic',
    yearBadge: String(new Date().getFullYear()),
    currency: 'event_tokens',
    price: 120,
    description: 'Zirah suci bersorban putih emas edisi Idul Adha.',
    parts: { headgear: 'sorban', face: 'gold_mask', scarf: 'cape', aura: 'lantern_gold' },
    palette: {
      suitDark: '#1c2541',
      suitMid: '#f1f5f9',
      suitRim: '#ffd43b',
      skin: '#f2c39d',
      eye: '#1c1208',
      band: '#d4a359',
      bandLight: '#fff3bf',
      belt: '#20c997',
      steel: '#fff3bf',
      trim: '#ffd43b',
      boots: '#20c997',
      scarfA: '#20c997',
      scarfB: '#ffd43b',
    },
  },
  {
    key: 'imlek',
    label: 'Imlek',
    name: 'Ninja Lentera',
    rarity: 'epic',
    yearBadge: String(new Date().getFullYear()),
    currency: 'event_tokens',
    price: 150,
    description: 'Kostum merah emas bertopeng kitsune meriah Imlek.',
    parts: { headgear: 'gold_band', face: 'kitsune', scarf: 'wide_sash', aura: 'fire' },
    palette: {
      suitDark: '#4a070d',
      suitMid: '#c92a2a',
      suitRim: '#ffd43b',
      skin: '#f5d2b0',
      eye: '#ffe066',
      band: '#ffd43b',
      bandLight: '#fff9db',
      belt: '#ffd43b',
      steel: '#fff3bf',
      trim: '#ffd43b',
      boots: '#ffd43b',
      scarfA: '#f59f00',
      scarfB: '#ff6b6b',
    },
  },
  {
    key: 'kemerdekaan',
    label: '17 Agustus',
    name: 'Pejuang Merdeka',
    rarity: 'epic',
    yearBadge: String(new Date().getFullYear()),
    currency: 'event_tokens',
    price: 100,
    description: 'Seragam Merah Putih dengan pita juang & aura Nusantara.',
    parts: { headgear: 'ribbon_id', face: 'classic', scarf: 'cape', aura: 'merdeka' },
    palette: {
      suitDark: '#4f0c14',
      suitMid: '#e03131',
      suitRim: '#f8f9fa',
      skin: '#e8b48a',
      eye: '#120a14',
      band: '#f8f9fa',
      bandLight: '#ffffff',
      belt: '#f8f9fa',
      steel: '#ffffff',
      trim: '#ffd43b',
      boots: '#f8f9fa',
      scarfA: '#f8f9fa',
      scarfB: '#e03131',
    },
  },
  {
    key: 'natal',
    label: 'Natal',
    name: 'Shinobi Sinterklas',
    rarity: 'epic',
    yearBadge: String(new Date().getFullYear()),
    currency: 'snowflakes',
    price: 150,
    description: 'Topi Santa berjenggot putih & aura salju musim dingin.',
    parts: { headgear: 'santa_hat', face: 'santa_beard', scarf: 'cape', aura: 'snow' },
    palette: {
      suitDark: '#5f0f17',
      suitMid: '#c92a2a',
      suitRim: '#ff8787',
      skin: '#f5cfa8',
      eye: '#1c0b10',
      band: '#ffffff',
      bandLight: '#ffffff',
      belt: '#212529',
      steel: '#e0fbfc',
      trim: '#ffd43b',
      boots: '#212529',
      scarfA: '#f8f9fa',
      scarfB: '#ff6b6b',
    },
  },
  {
    key: 'custom',
    label: 'Custom',
    name: 'Shinobi Kustom',
    rarity: 'rare',
    yearBadge: '',
    currency: 'coins',
    price: 300,
    description: 'Kreasi spesial dari Game Master.',
    parts: { headgear: 'caping', face: 'glasses', scarf: 'long', aura: 'none' },
    palette: {
      suitDark: '#1b1d36',
      suitMid: '#364fc7',
      suitRim: '#748ffc',
      skin: '#f2c39d',
      eye: '#120a14',
      band: '#ffd43b',
      bandLight: '#fff9db',
      belt: '#ffd43b',
      steel: '#edf2ff',
      trim: '#ffd43b',
      boots: '#edf2ff',
      scarfA: '#4c6ef5',
      scarfB: '#ffd43b',
    },
  },
];

export const CURRENCY_LABELS: Record<SkinCurrency, string> = {
  free: 'Gratis',
  coins: 'Koin',
  crystals: 'Crystal',
  snowflakes: 'Salju ❄',
  event_tokens: 'Token Event',
  souls: 'Soul',
  idr: 'QRIS',
};

export const RARITY_SORT_ORDER: Record<SkinRarity, number> = {
  common: 0,
  rare: 1,
  epic: 2,
  legend: 3,
};

export function sortSkinsByRarity(skins: ReadonlyArray<NinjaSkinDef>): NinjaSkinDef[] {
  return [...skins].sort((a, b) => {
    const ra = RARITY_SORT_ORDER[a.rarity] ?? 99;
    const rb = RARITY_SORT_ORDER[b.rarity] ?? 99;
    if (ra !== rb) return ra - rb;
    // Keep IDR luxury skins neatly at the end of Legend tier (non-GM view)
    const aIdr = a.currency === 'idr' ? 1 : 0;
    const bIdr = b.currency === 'idr' ? 1 : 0;
    if (aIdr !== bIdr) return aIdr - bIdr;
    return 0;
  });
}

// Runtime custom skin registry populated live from Firestore `/custom_skins`
let customSkinsRegistry: NinjaSkinDef[] = [];

export function registerCustomSkins(docs: NinjaSkinDef[]): void {
  customSkinsRegistry = docs.map((d) => {
    const meta = RARITY_META[d.rarity] || RARITY_META.rare;
    return {
      ...d,
      rarityLabel: d.rarityLabel || meta.label,
      rarityColor: d.rarityColor || meta.color,
      isCustom: true,
      active: d.active !== false,
    };
  });
}

export function getCustomSkins(): NinjaSkinDef[] {
  return customSkinsRegistry;
}

export function getAllSkins(includeInactive = false, isGameMaster = false): NinjaSkinDef[] {
  const custom = includeInactive
    ? customSkinsRegistry
    : customSkinsRegistry.filter((s) => s.active !== false);
  const combined = [...NINJA_SKINS, ...custom].filter((s) => !s.gmOnly || isGameMaster);
  return sortSkinsByRarity(combined);
}

export function getNinjaSkin(skinId?: string | null): NinjaSkinDef {
  if (!skinId) return NINJA_SKINS[0];
  const builtin = NINJA_SKINS.find((s) => s.id === skinId);
  if (builtin) return builtin;
  const custom = customSkinsRegistry.find((s) => s.id === skinId);
  if (custom) return custom;
  return NINJA_SKINS[0];
}

export const DEFAULT_SHOP_BUNDLES: ShopBundleDef[] = [
  {
    id: 'bundle_iblis_merah_taunt',
    name: 'Bundel Iblis Merah + Ngejek',
    skinId: 'iblis_merah',
    emoteId: 'taunt_laugh',
    currency: 'idr',
    originalPrice: 22000,
    finalPrice: 10000,
    badge: 'BEST DEAL',
    description: 'Skin Iblis Merah + Emote Ketawa Ngejek (HAHA!) dalam 1 paket hemat.',
    active: true,
  },
  {
    id: 'bundle_iblis_hitam_joget',
    name: 'Bundel Iblis Hitam + Joget',
    skinId: 'iblis_hitam',
    emoteId: 'joget',
    currency: 'idr',
    originalPrice: 20000,
    finalPrice: 10000,
    badge: 'HEMAT BESAR',
    description: 'Skin Iblis Hitam + Emote Joget Bayangan (♪ ASYIK ♪) dalam 1 paket.',
    active: true,
  },
];

export function isSkinLimitedOffer(
  skin: NinjaSkinDef,
  overrides?: Record<string, SkinPriceOverride> | null
): boolean {
  const ov = overrides?.[skin.id];
  if (ov?.limitedOffer !== undefined) return Boolean(ov.limitedOffer);
  return Boolean(skin.limitedOffer);
}

export function resolveSkinPricing(
  skin: NinjaSkinDef,
  overrides?: Record<string, SkinPriceOverride> | null
): ResolvedSkinPricing {
  const ov = overrides?.[skin.id];
  const active = ov?.active !== undefined ? ov.active !== false : skin.active !== false;
  const limitedOffer = ov?.limitedOffer !== undefined ? Boolean(ov.limitedOffer) : Boolean(skin.limitedOffer);
  const limitedBadge =
    typeof ov?.limitedBadge === 'string' && ov.limitedBadge.trim().length > 0
      ? ov.limitedBadge.trim().slice(0, 20)
      : undefined;
  const limitedSubtitle =
    typeof ov?.limitedSubtitle === 'string' && ov.limitedSubtitle.trim().length > 0
      ? ov.limitedSubtitle.trim().slice(0, 120)
      : undefined;

  // Level-gated milestone rewards stay free & unlocked by level
  if (skin.unlockLevel && skin.unlockLevel > 0) {
    return {
      currency: 'free',
      originalPrice: 0,
      finalPrice: 0,
      hasDiscount: false,
      discountPercent: 0,
      active,
      limitedOffer,
      limitedBadge,
      limitedSubtitle,
    };
  }

  const currency: SkinCurrency =
    ov?.currency && ['free', 'coins', 'crystals', 'snowflakes', 'event_tokens', 'souls', 'idr'].includes(ov.currency)
      ? ov.currency
      : skin.currency;

  const basePrice =
    typeof ov?.price === 'number' && Number.isFinite(ov.price) && ov.price >= 0
      ? Math.floor(ov.price)
      : Math.max(0, Math.floor(skin.price));

  let discountPrice: number | null = null;
  let discountEnabled = false;

  if (ov && (ov.discountEnabled !== undefined || ov.discountPrice !== undefined)) {
    discountEnabled = Boolean(ov.discountEnabled);
    discountPrice =
      typeof ov.discountPrice === 'number' && Number.isFinite(ov.discountPrice) && ov.discountPrice > 0
        ? Math.floor(ov.discountPrice)
        : null;
  } else if (typeof skin.defaultDiscountPrice === 'number' && skin.defaultDiscountPrice > 0) {
    discountEnabled = true;
    discountPrice = Math.floor(skin.defaultDiscountPrice);
  }

  const hasDiscount =
    currency !== 'free' &&
    discountEnabled &&
    discountPrice !== null &&
    discountPrice > 0 &&
    discountPrice < basePrice;

  const finalPrice = currency === 'free' ? 0 : hasDiscount && discountPrice !== null ? discountPrice : basePrice;
  const discountPercent =
    hasDiscount && basePrice > 0
      ? Math.max(1, Math.min(99, Math.round(((basePrice - finalPrice) / basePrice) * 100)))
      : 0;

  const priceStars =
    typeof ov?.priceStars === 'number' && Number.isFinite(ov.priceStars) && ov.priceStars >= 1
      ? Math.min(100000, Math.floor(ov.priceStars))
      : null;

  return {
    currency,
    originalPrice: currency === 'free' ? 0 : basePrice,
    finalPrice,
    priceStars,
    hasDiscount,
    discountPercent,
    active,
    limitedOffer,
    limitedBadge,
    limitedSubtitle,
  };
}

export function resolveBundlePricing(bundle: ShopBundleDef): ResolvedBundlePricing {
  const originalPrice = Math.max(0, Math.floor(bundle.originalPrice || 0));
  const finalPrice = Math.max(0, Math.floor(bundle.finalPrice || 0));
  const hasDiscount = bundle.currency !== 'free' && finalPrice > 0 && originalPrice > finalPrice;
  const discountPercent =
    hasDiscount && originalPrice > 0
      ? Math.max(1, Math.min(99, Math.round(((originalPrice - finalPrice) / originalPrice) * 100)))
      : 0;
  return {
    currency: bundle.currency,
    originalPrice,
    finalPrice,
    hasDiscount,
    discountPercent,
  };
}

export function getEffectiveBundles(
  configured?: ReadonlyArray<ShopBundleDef> | null,
  includeInactive = false
): ShopBundleDef[] {
  const source =
    configured && Array.isArray(configured) && configured.length > 0
      ? configured
      : DEFAULT_SHOP_BUNDLES;
  return includeInactive ? [...source] : source.filter((b) => b.active !== false);
}

export function isSkinUnlocked(
  skinId: NinjaSkinId,
  ownedSkins: ReadonlyArray<string>,
  isGameMaster: boolean,
  accountLevel = 1,
  isExecutive = false
): boolean {
  const skinDef = getNinjaSkin(skinId);
  if (skinDef.gmOnly) return isGameMaster;
  if (skinId === 'default') return true;
  if (isGameMaster || isExecutive) return true;
  if (skinDef.unlockLevel && skinDef.unlockLevel > 0 && accountLevel >= skinDef.unlockLevel) {
    return true;
  }
  return ownedSkins.includes(skinId);
}

export function canAffordSkin(
  skin: NinjaSkinDef,
  wallet: {
    coins: number;
    crystals: number;
    snowflakes: number;
    eventTokens?: number;
    souls?: number;
  },
  overrides?: Record<string, SkinPriceOverride> | null
): boolean {
  const resolved = resolveSkinPricing(skin, overrides);
  if (resolved.currency === 'free') return true;
  if (resolved.currency === 'coins') return wallet.coins >= resolved.finalPrice;
  if (resolved.currency === 'crystals') return wallet.crystals >= resolved.finalPrice;
  if (resolved.currency === 'snowflakes') return wallet.snowflakes >= resolved.finalPrice;
  if (resolved.currency === 'event_tokens') return (wallet.eventTokens ?? 0) >= resolved.finalPrice;
  if (resolved.currency === 'souls') return (wallet.souls ?? 0) >= resolved.finalPrice;
  return false;
}
