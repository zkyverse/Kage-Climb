// Telegram Stars (XTR) pricing, conversion & sanitization helpers (pure, zero DOM/Firebase deps)

export interface StarsConfig {
  enabled: boolean;
  /** How many IDR equal 1 Telegram Star when an item has no custom Stars override. */
  idrPerStar: number;
  /** Optional custom Stars price overrides keyed by emoteId. */
  emotePrices: Record<string, number>;
  /** Optional custom Stars price overrides keyed by nickStyleId. */
  nickStylePrices: Record<string, number>;
  /** Optional custom Stars price overrides keyed by wallpaperId. */
  wallpaperPrices?: Record<string, number>;
}

export const DEFAULT_IDR_PER_STAR = 300;
export const MIN_IDR_PER_STAR = 50;
export const MAX_IDR_PER_STAR = 5000;
export const MIN_STARS_PRICE = 1;
export const MAX_STARS_PRICE = 100000;

export const DEFAULT_STARS_CONFIG: StarsConfig = {
  enabled: true,
  idrPerStar: DEFAULT_IDR_PER_STAR,
  emotePrices: {},
  nickStylePrices: {},
  wallpaperPrices: {},
};

export type StarsItemType = 'emote' | 'skin' | 'nick_style' | 'bundle' | 'wallpaper';

export function clampIdrPerStar(raw: unknown): number {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_IDR_PER_STAR;
  return Math.max(MIN_IDR_PER_STAR, Math.min(MAX_IDR_PER_STAR, n));
}

export function clampStarsPrice(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n < MIN_STARS_PRICE) return null;
  return Math.min(MAX_STARS_PRICE, n);
}

function sanitizePriceMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(cleanKey)) continue;
    const clamped = clampStarsPrice(val);
    if (clamped !== null) {
      out[cleanKey] = clamped;
    }
  }
  return out;
}

export function sanitizeStarsConfig(raw: unknown): StarsConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      enabled: DEFAULT_STARS_CONFIG.enabled,
      idrPerStar: DEFAULT_STARS_CONFIG.idrPerStar,
      emotePrices: {},
      nickStylePrices: {},
      wallpaperPrices: {},
    };
  }
  const obj = raw as Record<string, unknown>;
  return {
    enabled: obj.enabled !== false,
    idrPerStar: clampIdrPerStar(obj.idrPerStar),
    emotePrices: sanitizePriceMap(obj.emotePrices),
    nickStylePrices: sanitizePriceMap(obj.nickStylePrices),
    wallpaperPrices: sanitizePriceMap(obj.wallpaperPrices),
  };
}

/**
 * Converts an IDR price into Telegram Stars using the configured rate.
 */
export function convertIdrToStars(priceIdr: number, idrPerStar = DEFAULT_IDR_PER_STAR): number {
  const safeIdr = Math.max(0, Number(priceIdr) || 0);
  if (safeIdr <= 0) return 0;
  const rate = clampIdrPerStar(idrPerStar);
  return Math.max(MIN_STARS_PRICE, Math.min(MAX_STARS_PRICE, Math.ceil(safeIdr / rate)));
}

/**
 * Resolves the authoritative Telegram Stars price for any real-money shop item.
 * Priority: explicit item override -> emote/nickStyle override -> auto IDR conversion.
 */
export function resolveItemStarsPrice(params: {
  itemType: StarsItemType;
  itemId: string;
  priceIdr: number;
  starsConfig?: StarsConfig | null;
  explicitStars?: number | null;
}): number {
  const explicit = clampStarsPrice(params.explicitStars);
  if (explicit !== null) return explicit;

  const cfg = sanitizeStarsConfig(params.starsConfig);
  if (params.itemType === 'emote') {
    const ov = clampStarsPrice(cfg.emotePrices[params.itemId]);
    if (ov !== null) return ov;
  } else if (params.itemType === 'nick_style') {
    const ov = clampStarsPrice(cfg.nickStylePrices[params.itemId]);
    if (ov !== null) return ov;
  } else if (params.itemType === 'wallpaper') {
    const ov = clampStarsPrice(cfg.wallpaperPrices?.[params.itemId]);
    if (ov !== null) return ov;
  }

  return convertIdrToStars(params.priceIdr, cfg.idrPerStar);
}

export function formatStars(amount: number): string {
  const safe = Math.max(0, Math.floor(Number(amount) || 0));
  if (safe <= 0) return 'GRATIS';
  return `${safe.toLocaleString('id-ID')} ⭐`;
}

export function isValidStarsItemId(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(raw.trim());
}

export function isValidStarsItemType(raw: unknown): raw is StarsItemType {
  return (
    raw === 'emote' ||
    raw === 'skin' ||
    raw === 'nick_style' ||
    raw === 'bundle' ||
    raw === 'wallpaper'
  );
}
