import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, QrCode, Star, X } from 'lucide-react';
import {
  EMOTES,
  EmoteDef,
  EmoteId,
  QRIS_IMAGE_URL,
  formatRupiah,
  isEmoteUnlocked,
} from '../game/emotes';
import {
  StarsConfig,
  formatStars,
  resolveItemStarsPrice,
  sanitizeStarsConfig,
} from '../game/stars';
import { canUseTelegramStars, openTelegramInvoice } from '../game/telegram';
import { PlayerProfile } from '../services/authService';
import {
  QrisItemType,
  QrisOrderDoc,
  createTelegramStarsInvoice,
  submitQrisItemOrder,
} from '../services/economyService';

export interface QrisTargetItem {
  itemType: QrisItemType;
  itemId: string;
  itemName: string;
  description: string;
  priceIdr: number;
  priceStars?: number | null;
  originalPriceIdr?: number;
  discountPercent?: number;
  bundleSkinId?: string;
  bundleEmoteId?: string;
  isGift?: boolean;
  recipientUid?: string;
  recipientUsername?: string;
  icon?: string;
  previewNode?: React.ReactNode;
}

const ITEM_TYPE_LABELS: Record<QrisItemType, string> = {
  emote: 'EMOTE',
  skin: 'SKIN EKSKLUSIF',
  nick_style: 'GAYA NICK',
  bundle: 'PAKET BUNDEL',
  wallpaper: 'WALLPAPER PROFIL',
};

interface QrisPurchaseModalProps {
  item?: QrisTargetItem | null;
  emote?: EmoteDef | null;
  profile: PlayerProfile | null;
  pendingOrders: QrisOrderDoc[];
  starsConfig?: StarsConfig | null;
  onClose: () => void;
  onSubmitted: () => void;
  onStarsPaid?: (item: QrisTargetItem, amountStars: number) => void;
}

export const QrisPurchaseModal: React.FC<QrisPurchaseModalProps> = ({
  item,
  emote,
  profile,
  pendingOrders,
  starsConfig = null,
  onClose,
  onSubmitted,
  onStarsPaid,
}) => {
  const [senderNote, setSenderNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [payingStars, setPayingStars] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const normalizedStars = sanitizeStarsConfig(starsConfig);
  const canPayWithStars = canUseTelegramStars() && normalizedStars.enabled;
  const [payMethod, setPayMethod] = useState<'stars' | 'qris'>(canPayWithStars ? 'stars' : 'qris');

  useEffect(() => {
    setPayMethod(canPayWithStars ? 'stars' : 'qris');
    setMsg(null);
  }, [item?.itemId, item?.itemType, canPayWithStars]);

  const resolvedItem: QrisTargetItem | null =
    item ??
    (emote
      ? {
          itemType: 'emote',
          itemId: emote.id,
          itemName: emote.name,
          description: emote.description,
          priceIdr: emote.priceIdr,
          icon: emote.icon,
        }
      : null);

  if (!resolvedItem) return null;

  const typeLabel = ITEM_TYPE_LABELS[resolvedItem.itemType];
  const hasDiscount = Boolean(
    resolvedItem.originalPriceIdr && resolvedItem.originalPriceIdr > resolvedItem.priceIdr
  );
  const resolvedStarsPrice = resolveItemStarsPrice({
    itemType: resolvedItem.itemType,
    itemId: resolvedItem.itemId,
    priceIdr: resolvedItem.priceIdr,
    starsConfig: normalizedStars,
    explicitStars: resolvedItem.priceStars,
  });
  const alreadyPending =
    !resolvedItem.isGift &&
    pendingOrders.some(
      (o) =>
        o.status === 'pending' &&
        !o.isGift &&
        o.itemType === resolvedItem.itemType &&
        o.itemId === resolvedItem.itemId
    );

  const handleSubmit = async () => {
    if (!profile) {
      setMsg({ type: 'err', text: 'Masuk akun dulu untuk membeli item QRIS.' });
      return;
    }
    setSubmitting(true);
    setMsg(null);
    try {
      await submitQrisItemOrder(
        profile,
        {
          itemType: resolvedItem.itemType,
          itemId: resolvedItem.itemId,
          itemName: resolvedItem.itemName,
          amountIdr: resolvedItem.priceIdr,
          bundleSkinId: resolvedItem.bundleSkinId,
          bundleEmoteId: resolvedItem.bundleEmoteId,
          isGift: resolvedItem.isGift,
          recipientUid: resolvedItem.recipientUid,
          recipientUsername: resolvedItem.recipientUsername,
        },
        senderNote
      );
      setMsg({
        type: 'ok',
        text: resolvedItem.isGift
          ? `Gift terkirim ke antrean! Game Master akan mengecek transfer & membuka ${resolvedItem.itemName} untuk ${resolvedItem.recipientUsername}.`
          : `Permintaan terkirim! Game Master akan mengecek transfer & membuka ${resolvedItem.itemName}.`,
      });
      setSenderNote('');
      onSubmitted();
    } catch (e) {
      setMsg({
        type: 'err',
        text: e instanceof Error ? e.message : 'Gagal mengirim permintaan.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayWithStars = async () => {
    if (!profile) {
      setMsg({ type: 'err', text: 'Masuk akun dulu untuk membeli dengan Telegram Stars.' });
      return;
    }
    setPayingStars(true);
    setMsg(null);
    try {
      const inv = await createTelegramStarsInvoice({
        itemType: resolvedItem.itemType,
        itemId: resolvedItem.itemId,
        isGift: resolvedItem.isGift,
        recipientUid: resolvedItem.recipientUid,
      });
      const status = await openTelegramInvoice(inv.invoiceUrl);
      if (status === 'paid') {
        setMsg({
          type: 'ok',
          text: resolvedItem.isGift
            ? `Berhasil! ${inv.itemName} sedang dikirim ke ${resolvedItem.recipientUsername}.`
            : `Berhasil! ${inv.itemName} langsung terbuka otomatis.`,
        });
        onStarsPaid?.(resolvedItem, inv.amountStars);
      } else if (status === 'cancelled') {
        setMsg({ type: 'err', text: 'Pembayaran Telegram Stars dibatalkan.' });
      } else if (status === 'pending') {
        setMsg({
          type: 'ok',
          text: 'Pembayaran sedang diproses Telegram. Item akan terbuka otomatis sebentar lagi.',
        });
        onStarsPaid?.(resolvedItem, inv.amountStars);
      } else if (status === 'unsupported') {
        setPayMethod('qris');
        setMsg({
          type: 'err',
          text: 'Versi Telegram ini belum mendukung Stars. Silakan gunakan QRIS.',
        });
      } else {
        setMsg({
          type: 'err',
          text: 'Pembayaran Telegram Stars gagal. Coba lagi atau pilih QRIS.',
        });
      }
    } catch (e) {
      setMsg({
        type: 'err',
        text: e instanceof Error ? e.message : 'Gagal memproses pembayaran Telegram Stars.',
      });
    } finally {
      setPayingStars(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-xl border-2 border-[#ffd43b]/70 bg-[#180d29] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#ffd43b]/25 bg-[#24133d] px-4 py-3">
          <div className="flex items-center gap-2">
            {payMethod === 'stars' ? (
              <Star className="h-4 w-4 text-[#ffd43b] fill-[#ffd43b]" />
            ) : (
              <QrCode className="h-4 w-4 text-[#ffd43b]" />
            )}
            <span className="font-pixel text-[10px] text-[#fff3bf]">
              {resolvedItem.isGift ? `GIFT ${typeLabel}` : `BELI ${typeLabel}`} ·{' '}
              {payMethod === 'stars' ? 'STARS' : 'QRIS'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20"
            aria-label="Tutup pembayaran"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[82vh] space-y-3 overflow-y-auto p-4">
          {canPayWithStars && (
            <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-white/10 bg-[#120920] p-1">
              <button
                type="button"
                onClick={() => {
                  setPayMethod('stars');
                  setMsg(null);
                }}
                className={`flex items-center justify-center gap-1 rounded-md py-2 font-pixel text-[8px] transition cursor-pointer ${
                  payMethod === 'stars'
                    ? 'bg-[#ffd43b] text-[#1a0b24]'
                    : 'text-[#cbb6e2] hover:bg-white/5'
                }`}
              >
                <Star className="h-3 w-3" />
                STARS (INSTAN)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPayMethod('qris');
                  setMsg(null);
                }}
                className={`flex items-center justify-center gap-1 rounded-md py-2 font-pixel text-[8px] transition cursor-pointer ${
                  payMethod === 'qris'
                    ? 'bg-[#63e6be] text-[#0d241c]'
                    : 'text-[#cbb6e2] hover:bg-white/5'
                }`}
              >
                <QrCode className="h-3 w-3" />
                QRIS (Rp)
              </button>
            </div>
          )}

          {resolvedItem.isGift && resolvedItem.recipientUsername && (
            <div className="flex items-center justify-center gap-2 rounded-lg border border-pink-400/50 bg-pink-950/40 px-3 py-1.5 text-[11px] font-bold text-pink-100">
              <span>🎁</span>
              <span>
                Untuk Pemain: <strong className="text-[#ffd43b]">{resolvedItem.recipientUsername}</strong>
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#221238] px-3 py-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {resolvedItem.previewNode ? (
                <div className="shrink-0">{resolvedItem.previewNode}</div>
              ) : (
                <span className="shrink-0 text-2xl">{resolvedItem.icon || '✨'}</span>
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-[#fff9db]">
                  {resolvedItem.itemName}
                </div>
                <div className="text-[10px] text-[#cbb6e2]">{resolvedItem.description}</div>
              </div>
            </div>
            <div className="shrink-0 text-right">
              {payMethod === 'stars' ? (
                <>
                  <div className="font-pixel text-[10px] text-[#ffd43b]">
                    {formatStars(resolvedStarsPrice)}
                  </div>
                  <div className="text-[9px] text-[#cbb6e2]">
                    ≈ {formatRupiah(resolvedItem.priceIdr)}
                  </div>
                </>
              ) : (
                <>
                  {hasDiscount && resolvedItem.originalPriceIdr && (
                    <div className="text-[9px] font-bold text-[#ff8787] line-through">
                      {formatRupiah(resolvedItem.originalPriceIdr)}
                    </div>
                  )}
                  <div className="font-pixel text-[10px] text-[#63e6be]">
                    {formatRupiah(resolvedItem.priceIdr)}
                  </div>
                  {hasDiscount && resolvedItem.discountPercent ? (
                    <span className="mt-0.5 inline-block rounded bg-[#e03131] px-1 py-0.5 text-[8px] font-bold text-white">
                      -{resolvedItem.discountPercent}%
                    </span>
                  ) : null}
                </>
              )}
            </div>
          </div>

          {payMethod === 'stars' ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#ffd43b]/40 bg-[#231438] p-3 text-center">
                <div className="mx-auto mb-1.5 flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#ffd43b]/60 bg-[#3a2257]">
                  <Star className="h-6 w-6 text-[#ffd43b] fill-[#ffd43b]" />
                </div>
                <div className="font-pixel text-sm text-[#fff3bf]">
                  {formatStars(resolvedStarsPrice)}
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[#d6c2ea]">
                  Bayar instan langsung di dalam Telegram. Setelah berhasil,{' '}
                  <strong className="text-[#63e6be]">{resolvedItem.itemName}</strong> langsung
                  terbuka otomatis tanpa menunggu ACC GM.
                </p>
              </div>
              <button
                type="button"
                disabled={payingStars || !profile}
                onClick={() => void handlePayWithStars()}
                className="w-full rounded-lg border-2 border-[#fff3bf]/70 bg-[#f59f00] px-4 py-2.5 font-pixel text-[10px] text-[#1a0b24] shadow-lg transition hover:bg-[#fcc419] disabled:opacity-50 cursor-pointer"
              >
                {payingStars ? 'MEMBUKA INVOICE...' : `BAYAR ${formatStars(resolvedStarsPrice)}`}
              </button>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-[#ffd43b]/40 bg-white p-2 text-center">
                <img
                  src={QRIS_IMAGE_URL}
                  alt="QRIS Pembayaran Kage Climb"
                  className="mx-auto max-h-72 w-full rounded-lg object-contain"
                />
              </div>

              <p className="text-center text-[11px] leading-relaxed text-[#d6c2ea]">
                Scan QRIS di atas &amp; transfer tepat{' '}
                <strong className="text-[#ffd43b]">{formatRupiah(resolvedItem.priceIdr)}</strong>.
                Setelah transfer, isi catatan nama pengirim lalu klik tombol di bawah untuk
                persetujuan Game Master.
              </p>

              {!canPayWithStars && normalizedStars.enabled && (
                <p className="rounded-lg border border-[#ffd43b]/25 bg-[#24143a] px-2.5 py-1.5 text-center text-[10px] text-[#ffe066]">
                  💡 Buka lewat Telegram Mini App untuk bayar instan dengan{' '}
                  <strong>{formatStars(resolvedStarsPrice)}</strong>.
                </p>
              )}

              {alreadyPending ? (
                <div className="flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-950/40 px-3 py-2.5 text-xs text-amber-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    Permintaan kamu untuk <strong>{resolvedItem.itemName}</strong> sedang menunggu
                    persetujuan Game Master.
                  </span>
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    value={senderNote}
                    onChange={(e) => setSenderNote(e.target.value)}
                    maxLength={80}
                    placeholder="Nama pengirim / catatan transfer (opsional)"
                    className="w-full rounded-lg border border-white/15 bg-[#120920] px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#ffd43b] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={submitting || !profile}
                    onClick={handleSubmit}
                    className="w-full rounded-lg border-2 border-[#63e6be]/80 bg-emerald-600 px-4 py-2.5 font-pixel text-[10px] text-white shadow-lg transition hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {submitting ? 'MENGIRIM...' : 'SUDAH TRANSFER (KIRIM)'}
                  </button>
                </>
              )}
            </>
          )}

          {msg && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs ${
                msg.type === 'ok'
                  ? 'border-emerald-400/40 bg-emerald-950/50 text-emerald-200'
                  : 'border-red-400/40 bg-red-950/50 text-red-200'
              }`}
            >
              {msg.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface EmotePickerPopupProps {
  open: boolean;
  ownedEmotes: string[];
  isGameMaster: boolean;
  onSelect: (emoteId: EmoteId) => void;
  onRequestBuy?: (emote: EmoteDef) => void;
  onClose: () => void;
  compact?: boolean;
}

export const EmotePickerPopup: React.FC<EmotePickerPopupProps> = ({
  open,
  ownedEmotes,
  isGameMaster,
  onSelect,
  onRequestBuy,
  onClose,
  compact = false,
}) => {
  if (!open) return null;

  return (
    <div
      className={`rounded-xl border-2 border-[#ffd43b]/60 bg-[#180d29]/95 p-2 shadow-2xl backdrop-blur-md ${
        compact ? 'w-56' : 'w-64'
      }`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-1.5 flex items-center justify-between px-1">
        <span className="font-pixel text-[9px] text-[#ffd43b]">PILIH EMOTE</span>
        <button
          type="button"
          onClick={onClose}
          className="text-white/60 hover:text-white"
          aria-label="Tutup emote"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {EMOTES.map((em) => {
          const unlocked = isEmoteUnlocked(em.id, ownedEmotes, isGameMaster);
          return (
            <button
              key={em.id}
              type="button"
              onClick={() => {
                if (unlocked) {
                  onSelect(em.id);
                  onClose();
                } else if (onRequestBuy) {
                  onRequestBuy(em);
                  onClose();
                }
              }}
              className={`relative flex flex-col items-center justify-center rounded-lg border px-1 py-1.5 transition active:scale-95 ${
                unlocked
                  ? 'border-[#ffd43b]/35 bg-[#2a1746] hover:bg-[#3b2161]'
                  : 'border-white/10 bg-[#120a1f] opacity-75 hover:opacity-100'
              }`}
            >
              <span className="text-lg leading-none">{em.icon}</span>
              <span className="mt-1 truncate text-[9px] font-bold text-[#f3ecff]">
                {em.shortLabel}
              </span>
              {!unlocked && (
                <Lock className="absolute right-1 top-1 h-2.5 w-2.5 text-amber-300" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
