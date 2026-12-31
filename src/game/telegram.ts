interface TelegramWebAppUser {
  id?: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface TelegramWebApp {
  initData?: string;
  initDataUnsafe?: {
    user?: TelegramWebAppUser;
  };
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === 'undefined') return null;
  const wa = window.Telegram?.WebApp;
  if (!wa) return null;
  return wa;
}

/**
 * Returns true only when the game is actually launched inside a Telegram Mini App WebView
 * (i.e. non-empty signed initData is present).
 */
export function isTelegramMiniApp(): boolean {
  const wa = getTelegramWebApp();
  return Boolean(wa && typeof wa.initData === 'string' && wa.initData.trim().length > 0);
}

/**
 * Safely prepares Telegram WebApp chrome (expand viewport & match dark night theme).
 */
export function initTelegramWebApp(): void {
  const wa = getTelegramWebApp();
  if (!wa || !isTelegramMiniApp()) return;
  try {
    wa.ready?.();
    wa.expand?.();
    wa.setHeaderColor?.('#161124');
    wa.setBackgroundColor?.('#161124');
  } catch {
    // Ignore older Telegram client WebApp API mismatches
  }
}

/**
 * Returns the raw signed initData string for server-side HMAC-SHA256 verification.
 */
export function getTelegramInitData(): string | null {
  const wa = getTelegramWebApp();
  if (!wa || typeof wa.initData !== 'string') return null;
  const trimmed = wa.initData.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Non-trusted display hint only (never used for authentication).
 */
export function getTelegramUserNameHint(): string | null {
  const wa = getTelegramWebApp();
  if (!wa || !isTelegramMiniApp()) return null;
  const user = wa.initDataUnsafe?.user;
  if (!user) return null;
  const raw = user.username || user.first_name || '';
  const cleaned = raw.trim();
  return cleaned ? cleaned.slice(0, 20) : null;
}
