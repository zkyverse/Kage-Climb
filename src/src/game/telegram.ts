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
  openInvoice?: (
    url: string,
    callback?: (status: 'paid' | 'cancelled' | 'failed' | 'pending') => void
  ) => void;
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

/**
 * Returns the expected Firebase UID (`tg_<id>`) for the active Telegram Mini App user.
 * This is only a client-side mismatch hint to detect account switching inside a shared WebView;
 * actual authentication always verifies signed initData server-side via HMAC-SHA256.
 */
export function getExpectedTelegramUid(): string | null {
  const wa = getTelegramWebApp();
  if (!wa || !isTelegramMiniApp()) return null;
  const id = wa.initDataUnsafe?.user?.id;
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) return null;
  return `tg_${id}`;
}

/**
 * Returns true when the cached Firebase Auth session belongs to a different Telegram account
 * than the one currently open in the Telegram Mini App WebView.
 * Manual non-Telegram logins (email/password or Google) are left intact so users can sign in manually.
 */
export function shouldReauthTelegramAccount(
  currentUid: string | null | undefined,
  expectedTgUid: string | null | undefined
): boolean {
  if (!expectedTgUid || !expectedTgUid.startsWith('tg_')) return false;
  if (!currentUid) return true;
  if (currentUid.startsWith('tg_') && currentUid !== expectedTgUid) return true;
  return false;
}

/**
 * Returns true when running inside Telegram Mini App with invoice payment support.
 */
export function canUseTelegramStars(): boolean {
  const wa = getTelegramWebApp();
  return Boolean(isTelegramMiniApp() && wa && typeof wa.openInvoice === 'function');
}

export type TelegramInvoiceStatus = 'paid' | 'cancelled' | 'failed' | 'pending' | 'unsupported';

/**
 * Opens a native Telegram Stars invoice sheet inside the Mini App WebView.
 */
export function openTelegramInvoice(invoiceUrl: string): Promise<TelegramInvoiceStatus> {
  return new Promise((resolve) => {
    const wa = getTelegramWebApp();
    if (!wa || typeof wa.openInvoice !== 'function') {
      resolve('unsupported');
      return;
    }
    let settled = false;
    const finish = (status: TelegramInvoiceStatus) => {
      if (settled) return;
      settled = true;
      resolve(status);
    };
    try {
      wa.openInvoice(invoiceUrl, (status) => {
        if (
          status === 'paid' ||
          status === 'cancelled' ||
          status === 'failed' ||
          status === 'pending'
        ) {
          finish(status);
        } else {
          finish('failed');
        }
      });
    } catch {
      finish('failed');
    }
  });
}

