import React, { useState } from 'react';
import { CheckCircle2, Gift, Search, X } from 'lucide-react';
import { formatRupiah } from '../game/emotes';
import { NickStyleDef } from '../game/nickStyles';
import {
  CURRENCY_LABELS,
  NinjaSkinDef,
  SkinCurrency,
  SkinPriceOverride,
  resolveSkinPricing,
} from '../game/skins';
import { PlayerProfile } from '../services/authService';
import {
  PlayerLookupResult,
  QrisItemType,
  gmDirectGiftItem,
  lookupPlayerByNinjaId,
  sendCurrencyNickStyleGift,
  sendCurrencySkinGift,
} from '../services/economyService';
import { QrisTargetItem } from './EmoteBar';

export interface GiftTargetPayload {
  itemType: QrisItemType;
  itemId: string;
  itemName: string;
  description: string;
  currency: SkinCurrency;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  skinDef?: NinjaSkinDef;
  nickStyleDef?: NickStyleDef;
  bundleSkinId?: string;
  bundleEmoteId?: string;
  icon?: string;
  previewNode?: React.ReactNode;
}

interface GiftModalProps {
  target: GiftTargetPayload | null;
  profile: PlayerProfile | null;
  skinPricing?: Record<string, SkinPriceOverride> | null;
  tokenLabel?: string;
  onProfilePatched: (patch: Partial<PlayerProfile>) => void;
  onOpenQrisGift: (item: QrisTargetItem) => void;
  onSuccessToast: (msg: string) => void;
  onClose: () => void;
}

export const GiftModal: React.FC<GiftModalProps> = ({
  target,
  profile,
  skinPricing,
  tokenLabel = 'Token',
  onProfilePatched,
  onOpenQrisGift,
  onSuccessToast,
  onClose,
}) => {
  const [ninjaIdInput, setNinjaIdInput] = useState('');
  const [foundPlayer, setFoundPlayer] = useState<PlayerLookupResult | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!target) return null;

  const isGM = Boolean(profile?.isGameMaster);
  const isIdr = target.currency === 'idr';

  const resolvedSkin =
    target.itemType === 'skin' && target.skinDef
      ? resolveSkinPricing(target.skinDef, skinPricing)
      : null;

  const finalCurrency: SkinCurrency = resolvedSkin ? resolvedSkin.currency : target.currency;
  const finalPrice = resolvedSkin ? resolvedSkin.finalPrice : target.price;
  const hasDiscount = resolvedSkin
    ? resolvedSkin.hasDiscount
    : Boolean(target.originalPrice && target.originalPrice > target.price);
  const origPrice = resolvedSkin ? resolvedSkin.originalPrice : target.originalPrice ?? target.price;
  const discountPct = resolvedSkin ? resolvedSkin.discountPercent : target.discountPercent ?? 0;

  const formatPriceText = (curr: SkinCurrency, amount: number) => {
    if (curr === 'idr') return formatRupiah(amount);
    if (curr === 'free') return 'GRATIS';
    return `${amount} ${curr === 'event_tokens' ? tokenLabel : CURRENCY_LABELS[curr]}`;
  };

  const handleLookup = async () => {
    setFeedback(null);
    setFoundPlayer(null);
    if (!ninjaIdInput.trim()) {
      setFeedback({ type: 'err', text: 'Masukkan ID Ninja penerima terlebih dahulu.' });
      return;
    }
    setLookingUp(true);
    try {
      const res = await lookupPlayerByNinjaId(ninjaIdInput);
      if (profile && res.uid === profile.uid) {
        setFeedback({ type: 'err', text: 'Tidak bisa mengirim hadiah ke akun sendiri.' });
        return;
      }
      setFoundPlayer(res);
    } catch (e) {
      setFeedback({
        type: 'err',
        text: e instanceof Error ? e.message : 'Gagal mencari ID Ninja.',
      });
    } finally {
      setLookingUp(false);
    }
  };

  const handleSendGift = async () => {
    if (!profile || !foundPlayer) return;
    setFeedback(null);

    if (finalCurrency === 'idr') {
      const qrisItem: QrisTargetItem = {
        itemType: target.itemType,
        itemId: target.itemId,
        itemName: target.itemName,
        description: target.description,
        priceIdr: finalPrice,
        originalPriceIdr: hasDiscount ? origPrice : undefined,
        discountPercent: hasDiscount ? discountPct : undefined,
        bundleSkinId: target.bundleSkinId,
        bundleEmoteId: target.bundleEmoteId,
        icon: target.icon,
        previewNode: target.previewNode,
        isGift: true,
        recipientUid: foundPlayer.uid,
        recipientUsername: foundPlayer.username,
      };
      onClose();
      onOpenQrisGift(qrisItem);
      return;
    }

    setBusy(true);
    try {
      if (target.itemType === 'skin' && target.skinDef) {
        const patch = await sendCurrencySkinGift(
          profile,
          target.skinDef,
          foundPlayer,
          message,
          skinPricing
        );
        onProfilePatched(patch);
      } else if (target.itemType === 'nick_style' && target.nickStyleDef) {
        const patch = await sendCurrencyNickStyleGift(
          profile,
          target.nickStyleDef,
          foundPlayer,
          message
        );
        onProfilePatched(patch);
      } else {
        throw new Error('Item ini dikirim melalui jalur QRIS atau GM.');
      }
      onSuccessToast(`Gift "${target.itemName}" terkirim ke ${foundPlayer.username}!`);
      onClose();
    } catch (e) {
      setFeedback({
        type: 'err',
        text: e instanceof Error ? e.message : 'Gagal mengirim hadiah.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleGmDirectGift = async () => {
    if (!isGM || !foundPlayer) return;
    setBusy(true);
    setFeedback(null);
    try {
      await gmDirectGiftItem(foundPlayer, {
        itemType: target.itemType,
        itemId: target.itemId,
        bundleSkinId: target.bundleSkinId,
        bundleEmoteId: target.bundleEmoteId,
      });
      onSuccessToast(`GM Gift "${target.itemName}" langsung dibuka untuk ${foundPlayer.username}!`);
      onClose();
    } catch (e) {
      setFeedback({
        type: 'err',
        text: e instanceof Error ? e.message : 'Gagal memberikan hadiah GM.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Kirim Hadiah ke Pemain"
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-xl border-2 border-[#ff8787]/75 bg-[#1a0f2b] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#ff8787]/30 bg-gradient-to-r from-[#3a1632] to-[#231238] px-4 py-3">
          <div className="flex items-center gap-2">
            <Gift className="h-4 w-4 text-[#ffd43b]" />
            <span className="font-pixel text-[10px] text-[#fff3bf]">GIFT KE PEMAIN</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20"
            aria-label="Tutup Gift"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4 text-xs text-[#f3ecff]">
          {/* Item Summary */}
          <div className="flex items-center justify-between gap-2.5 rounded-lg border border-white/15 bg-[#24143a] p-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              {target.previewNode ? (
                <div className="shrink-0">{target.previewNode}</div>
              ) : (
                <span className="shrink-0 text-2xl">{target.icon || '🎁'}</span>
              )}
              <div className="min-w-0">
                <div className="truncate font-pixel text-[9px] text-[#fff9db]">
                  {target.itemName}
                </div>
                <div className="mt-0.5 line-clamp-2 text-[10px] text-[#cbb6e2]">
                  {target.description}
                </div>
              </div>
            </div>
            <div className="shrink-0 text-right">
              {hasDiscount && (
                <div className="text-[9px] font-bold text-[#ff8787] line-through">
                  {formatPriceText(finalCurrency, origPrice)}
                </div>
              )}
              <div className="font-pixel text-[9px] text-[#63e6be]">
                {formatPriceText(finalCurrency, finalPrice)}
              </div>
              {hasDiscount && discountPct > 0 && (
                <span className="mt-0.5 inline-block rounded bg-[#e03131] px-1 py-0.5 text-[8px] font-bold text-white">
                  -{discountPct}%
                </span>
              )}
            </div>
          </div>

          {/* Recipient Ninja ID Lookup */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-[#d6c2ea]">ID Ninja Penerima</label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={ninjaIdInput}
                onChange={(e) => {
                  setNinjaIdInput(e.target.value);
                  setFoundPlayer(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleLookup();
                }}
                placeholder="Contoh: shinobi_pro"
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#120820] px-2.5 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#ffd43b] focus:outline-none"
              />
              <button
                type="button"
                disabled={lookingUp}
                onClick={() => void handleLookup()}
                className="flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[#3b5bdb] px-3 py-2 text-[10px] font-bold text-white hover:bg-[#4c6ef5] disabled:opacity-50"
              >
                <Search className="h-3.5 w-3.5" />
                <span>{lookingUp ? '...' : 'CEK ID'}</span>
              </button>
            </div>
            {foundPlayer && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-400/45 bg-emerald-950/40 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
                <span>
                  Ditemukan: <strong className="text-white">{foundPlayer.username}</strong>
                </span>
              </div>
            )}
          </div>

          {/* Optional Gift Message (for currency gifts) */}
          {!isIdr && (
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-[#d6c2ea]">
                Pesan Hadiah (opsional)
              </label>
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={120}
                placeholder="Selamat main di Kage Climb!"
                className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-[#ffd43b] focus:outline-none"
              />
            </div>
          )}

          {feedback && (
            <div
              className={`rounded-lg border px-3 py-2 text-[11px] font-semibold ${
                feedback.type === 'ok'
                  ? 'border-emerald-400/40 bg-emerald-950/50 text-emerald-200'
                  : 'border-red-400/40 bg-red-950/50 text-red-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-2 pt-1">
            {isGM && (
              <button
                type="button"
                disabled={!foundPlayer || busy}
                onClick={() => void handleGmDirectGift()}
                className="pixel-btn font-pixel w-full cursor-pointer bg-gradient-to-r from-[#f59f00] to-[#ffd43b] py-2.5 text-[9px] text-[#1a0b24] disabled:opacity-45"
              >
                {busy ? 'MEMPROSES...' : '👑 GIFT GRATIS LANGSUNG (GM)'}
              </button>
            )}

            <button
              type="button"
              disabled={!foundPlayer || busy}
              onClick={() => void handleSendGift()}
              className={`pixel-btn font-pixel w-full cursor-pointer py-2.5 text-[9px] text-white disabled:opacity-45 ${
                isIdr ? 'bg-[#0ca678]' : 'bg-[#d93829]'
              }`}
            >
              {busy
                ? 'MENGIRIM...'
                : isIdr
                  ? `LANJUT BAYAR QRIS (${formatRupiah(finalPrice)})`
                  : `KIRIM GIFT (${formatPriceText(finalCurrency, finalPrice)})`}
            </button>
          </div>

          <p className="text-center text-[10px] leading-relaxed text-[#b8a5cc]">
            {isIdr
              ? 'Pembayaran gift QRIS akan diverifikasi Game Master lalu langsung dibuka di akun penerima.'
              : 'Penerima akan mendapat tombol klaim hadiah di layar lobi setelah gift dikirim.'}
          </p>
        </div>
      </div>
    </div>
  );
};
