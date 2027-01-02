import React, { useEffect, useRef, useState } from 'react';
import { Gift } from 'lucide-react';
import { EMOTES, EmoteDef, EmoteId, formatRupiah, getEmoteDef, isEmoteUnlocked } from '../game/emotes';
import { getAccountLevelInfo } from '../game/levels';
import {
  NICK_STYLES,
  NickStyleDef,
  canAffordNickStyle,
  isNickStyleUnlocked,
} from '../game/nickStyles';
import {
  CURRENCY_LABELS,
  NinjaSkinDef,
  NinjaSkinId,
  ShopBundleDef,
  SkinPriceOverride,
  canAffordSkin,
  getAllSkins,
  getEffectiveBundles,
  getNinjaSkin,
  isSkinLimitedOffer,
  isSkinUnlocked,
  resolveBundlePricing,
  resolveSkinPricing,
} from '../game/skins';
import { drawNinjaSprite } from '../game/sprites';
import { PlayerProfile } from '../services/authService';
import {
  ProfileWallpaperDef,
  canAffordWallpaper,
  getAllWallpapers,
  isWallpaperUnlocked,
} from '../game/wallpapers';
import {
  QrisOrderDoc,
  buyNickStyle,
  buyNinjaSkin,
  buyProfileWallpaper,
  equipNickStyle,
  equipNinjaSkin,
  equipProfileWallpaper,
  redeemCodeForPlayer,
} from '../services/economyService';
import {
  StarsConfig,
  formatStars,
  resolveItemStarsPrice,
  sanitizeStarsConfig,
} from '../game/stars';
import { canUseTelegramStars } from '../game/telegram';
import { QrisTargetItem } from './EmoteBar';
import { GiftModal, GiftTargetPayload } from './GiftModal';
import { ProfileWallpaperBackdrop } from './ProfileWallpaperBackdrop';
import { StyledNickname } from './StyledNickname';

interface ShopModalProps {
  profile: PlayerProfile | null;
  isCoGm?: boolean;
  customSkins?: NinjaSkinDef[];
  customWallpapers?: ProfileWallpaperDef[];
  myQrisOrders?: QrisOrderDoc[];
  skinPricing?: Record<string, SkinPriceOverride> | null;
  shopBundles?: ShopBundleDef[] | null;
  starsConfig?: StarsConfig | null;
  tokenLabel?: string;
  snowActive?: boolean;
  seasonalActive?: boolean;
  onProfilePatched: (patch: Partial<PlayerProfile>) => void;
  onBuyQrisItem?: (item: QrisTargetItem) => void;
  onBuyEmote?: (emote: EmoteDef) => void;
  onPreviewEmote?: (emoteId: EmoteDef['id']) => void;
  onToast?: (msg: string) => void;
  onRequireLogin: () => void;
  onClose: () => void;
}

const SkinPreviewCanvas: React.FC<{
  skinId: NinjaSkinId;
  active: boolean;
  emoteId?: EmoteId;
  sizeClass?: string;
  animated?: boolean;
}> = ({ skinId, active, emoteId, sizeClass = 'h-[72px] w-[72px]', animated = true }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawFrame = (t: number) => {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(15, 55, 34, 4);

      drawNinjaSprite(
        ctx,
        32,
        40,
        'left',
        active ? 1.0 : 0.96,
        active ? 1.0 : 0.96,
        0,
        'idle',
        false,
        t,
        skinId,
        animated && emoteId ? { id: emoteId, progress: (t * 0.45) % 1 } : null
      );
    };

    if (!animated) {
      drawFrame(0);
      return;
    }

    let rafId = 0;
    const render = (ts: number) => {
      drawFrame(ts / 1000);
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [skinId, active, emoteId, animated]);

  return (
    <canvas
      ref={canvasRef}
      width={64}
      height={64}
      className={`pixel-canvas mx-auto ${sizeClass}`}
      aria-hidden="true"
    />
  );
};

function currencyColor(currency: NinjaSkinDef['currency']): string {
  if (currency === 'coins') return '#ffd43b';
  if (currency === 'crystals') return '#d0bfff';
  if (currency === 'snowflakes') return '#74c0fc';
  if (currency === 'souls') return '#66d9e8';
  if (currency === 'event_tokens') return '#63e6be';
  if (currency === 'idr') return '#63e6be';
  return '#b8a5cc';
}

export const ShopModal: React.FC<ShopModalProps> = ({
  profile,
  isCoGm = false,
  customWallpapers: _customWallpapers = [],
  myQrisOrders = [],
  skinPricing = null,
  shopBundles = null,
  starsConfig = null,
  tokenLabel = 'Token',
  snowActive = false,
  seasonalActive = false,
  onProfilePatched,
  onBuyQrisItem,
  onBuyEmote,
  onPreviewEmote,
  onToast,
  onRequireLogin,
  onClose,
}) => {
  const [tab, setTab] = useState<'skins' | 'wallpapers' | 'nickstyles' | 'emotes'>('skins');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [redeemInput, setRedeemInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [giftTarget, setGiftTarget] = useState<GiftTargetPayload | null>(null);
  const normalizedStars = sanitizeStarsConfig(starsConfig);
  const showStarsPrice = canUseTelegramStars() && normalizedStars.enabled;
  const formatStarsHint = (
    itemType: 'emote' | 'skin' | 'nick_style' | 'bundle' | 'wallpaper',
    itemId: string,
    priceIdr: number,
    explicitStars?: number | null
  ) =>
    formatStars(
      resolveItemStarsPrice({
        itemType,
        itemId,
        priceIdr,
        starsConfig: normalizedStars,
        explicitStars,
      })
    );

  const coins = profile?.coins ?? 0;
  const crystals = profile?.crystals ?? 0;
  const snowflakes = profile?.snowflakes ?? 0;
  const souls = profile?.souls ?? 0;
  const eventTokens = profile?.eventTokens ?? 0;
  const accountLevel =
    profile?.accountLevel ?? getAccountLevelInfo(profile?.accountExp || 0).level;
  const ownedSkins = profile?.ownedSkins ?? ['default'];
  const ownedEmotes = profile?.ownedEmotes ?? ['wave'];
  const ownedNickStyles = profile?.ownedNickStyles ?? ['default'];
  const ownedWallpapers = profile?.ownedWallpapers ?? ['default'];
  const equippedSkin: NinjaSkinId = profile?.equippedSkin ?? 'default';
  const equippedNickStyle = profile?.equippedNickStyle ?? 'default';
  const equippedWallpaper = profile?.equippedWallpaper ?? 'default';
  const isGM = Boolean(profile?.isGameMaster);
  const isExecutive = !isGM && Boolean(isCoGm);
  const hasShopAllAccess = isGM || isExecutive;

  const allSkins = getAllSkins(false, isGM);
  const catalogWallpapers = getAllWallpapers(false, isGM).filter((w) => {
    if (w.gmOnly) return isGM;
    if (w.active === false && !ownedWallpapers.includes(w.id) && equippedWallpaper !== w.id && !hasShopAllAccess) {
      return false;
    }
    return true;
  });
  const gmExclusiveSkin = isGM ? allSkins.find((s) => s.gmOnly) ?? null : null;
  const activeBundles = getEffectiveBundles(shopBundles, false);

  const isLimitedQrisSkin = (s: NinjaSkinDef) =>
    isSkinLimitedOffer(s, skinPricing) && resolveSkinPricing(s, skinPricing).currency === 'idr';

  const limitedOfferSkins = allSkins.filter((s) => {
    if (s.gmOnly || !isLimitedQrisSkin(s)) return false;
    const pricing = resolveSkinPricing(s, skinPricing);
    const alreadyOwned =
      ownedSkins.includes(s.id) ||
      equippedSkin === s.id ||
      Boolean(s.unlockLevel && accountLevel >= s.unlockLevel);
    if (!pricing.active && !alreadyOwned && !hasShopAllAccess) return false;
    return true;
  });

  const catalogSkins = allSkins.filter((s) => {
    if (s.gmOnly || isLimitedQrisSkin(s)) return false;
    const pricing = resolveSkinPricing(s, skinPricing);
    const alreadyOwned =
      ownedSkins.includes(s.id) ||
      equippedSkin === s.id ||
      Boolean(s.unlockLevel && accountLevel >= s.unlockLevel);
    if (!pricing.active && !alreadyOwned && !hasShopAllAccess) return false;
    // Soul skins stay visible permanently even when Soul Event is turned off.
    if (pricing.currency === 'snowflakes' && !snowActive && !alreadyOwned && !hasShopAllAccess) return false;
    if (pricing.currency === 'event_tokens' && !seasonalActive && !alreadyOwned && !hasShopAllAccess) return false;
    return true;
  });

  const handleQrisTrigger = (item: QrisTargetItem) => {
    if (!profile) {
      onRequireLogin();
      return;
    }
    if (onBuyQrisItem) {
      onBuyQrisItem(item);
    } else if (item.itemType === 'emote' && onBuyEmote) {
      const em = EMOTES.find((x) => x.id === item.itemId);
      if (em) onBuyEmote(em);
    }
  };

  const openGiftModal = (payload: GiftTargetPayload) => {
    if (!profile) {
      onRequireLogin();
      return;
    }
    setGiftTarget(payload);
  };

  const handleSkinAction = async (skin: NinjaSkinDef) => {
    setFeedback(null);
    if (!profile) {
      onRequireLogin();
      return;
    }
    const unlocked = isSkinUnlocked(skin.id, ownedSkins, isGM, accountLevel, isExecutive);
    if (!unlocked && skin.unlockLevel && skin.unlockLevel > 0) {
      setFeedback({
        type: 'err',
        text: `Capai Level ${skin.unlockLevel} untuk membuka ${skin.name} secara gratis! (Saat ini Lv.${accountLevel})`,
      });
      return;
    }

    const pricing = resolveSkinPricing(skin, skinPricing);
    if (!unlocked && pricing.currency === 'idr') {
      handleQrisTrigger({
        itemType: 'skin',
        itemId: skin.id,
        itemName: skin.name,
        description: skin.description,
        priceIdr: pricing.finalPrice,
        priceStars: pricing.priceStars ?? null,
        originalPriceIdr: pricing.hasDiscount ? pricing.originalPrice : undefined,
        discountPercent: pricing.hasDiscount ? pricing.discountPercent : undefined,
        previewNode: (
          <div className="h-12 w-12 overflow-hidden rounded-lg border border-[#d4a359]/50 bg-[#120b1f]">
            <SkinPreviewCanvas skinId={skin.id} active />
          </div>
        ),
      });
      return;
    }

    setBusyId(skin.id);
    try {
      if (unlocked) {
        const patch = await equipNinjaSkin(profile, skin.id, isExecutive);
        onProfilePatched(patch);
        setFeedback({ type: 'ok', text: `Skin ${skin.name} dipakai!` });
      } else {
        const patch = await buyNinjaSkin(profile, skin, skinPricing, isExecutive);
        onProfilePatched(patch);
        setFeedback({ type: 'ok', text: `Berhasil membeli & memakai ${skin.name}!` });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Transaksi gagal.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleBundleAction = (bundle: ShopBundleDef) => {
    setFeedback(null);
    if (!profile) {
      onRequireLogin();
      return;
    }
    const skin = getNinjaSkin(bundle.skinId);
    const emote = getEmoteDef(bundle.emoteId);
    const pricing = resolveBundlePricing(bundle);
    handleQrisTrigger({
      itemType: 'bundle',
      itemId: bundle.id,
      itemName: bundle.name,
      description: `Skin ${skin.name} + Emote ${emote.name}`,
      priceIdr: pricing.finalPrice,
      priceStars: bundle.priceStars ?? null,
      originalPriceIdr: pricing.hasDiscount ? pricing.originalPrice : undefined,
      discountPercent: pricing.hasDiscount ? pricing.discountPercent : undefined,
      bundleSkinId: bundle.skinId,
      bundleEmoteId: bundle.emoteId,
      previewNode: (
        <div className="relative h-12 w-12 overflow-hidden rounded-lg border border-[#ffd43b]/60 bg-[#120b1f]">
          <SkinPreviewCanvas
            skinId={bundle.skinId}
            emoteId={emote.id}
            active
            sizeClass="h-12 w-12"
          />
          <span className="absolute right-0.5 top-0.5 text-xs leading-none">{emote.icon}</span>
        </div>
      ),
    });
  };

  const handleNickStyleAction = async (style: NickStyleDef) => {
    setFeedback(null);
    if (!profile) {
      onRequireLogin();
      return;
    }
    const unlocked = isNickStyleUnlocked(style.id, ownedNickStyles, isGM, isExecutive);
    if (!unlocked && style.currency === 'idr') {
      handleQrisTrigger({
        itemType: 'nick_style',
        itemId: style.id,
        itemName: style.name,
        description: style.description,
        priceIdr: style.price,
        previewNode: (
          <div className="rounded-md border border-white/10 bg-[#120b1f] px-2 py-1">
            <StyledNickname
              name={profile.username}
              nickStyleId={style.id}
              className="font-pixel text-[10px]"
            />
          </div>
        ),
      });
      return;
    }

    setBusyId(`ns_${style.id}`);
    try {
      if (unlocked) {
        const patch = await equipNickStyle(profile, style.id, isExecutive);
        onProfilePatched(patch);
        setFeedback({ type: 'ok', text: `Gaya nama "${style.name}" dipakai!` });
      } else {
        const patch = await buyNickStyle(profile, style, isExecutive);
        onProfilePatched(patch);
        setFeedback({ type: 'ok', text: `Berhasil membeli & memakai "${style.name}"!` });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengubah gaya nama.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleWallpaperAction = async (wp: ProfileWallpaperDef) => {
    setFeedback(null);
    if (!profile) {
      onRequireLogin();
      return;
    }
    const unlocked = isWallpaperUnlocked(wp.id, ownedWallpapers, isGM, isExecutive);
    if (!unlocked && wp.currency === 'idr') {
      handleQrisTrigger({
        itemType: 'wallpaper',
        itemId: wp.id,
        itemName: wp.name,
        description: wp.description,
        priceIdr: wp.price,
        priceStars: wp.priceStars ?? null,
        previewNode: (
          <div
            className="relative flex h-14 w-full max-w-[200px] items-center gap-2 overflow-hidden rounded-lg border px-2.5"
            style={{ borderColor: `${wp.borderColor}88` }}
          >
            <ProfileWallpaperBackdrop wallpaper={wp} />
            <div className="relative z-10 flex items-center gap-2">
              <div className="h-8 w-8 rounded border border-white/25 bg-[#120b1f]/80" />
              <div className="font-pixel text-[9px] text-white">{profile.username}</div>
            </div>
          </div>
        ),
      });
      return;
    }

    setBusyId(`wp_${wp.id}`);
    try {
      if (unlocked) {
        const patch = await equipProfileWallpaper(profile, wp.id, isExecutive);
        onProfilePatched(patch);
        setFeedback({ type: 'ok', text: `Wallpaper "${wp.name}" dipasang di kartu profil!` });
      } else {
        const patch = await buyProfileWallpaper(profile, wp, isExecutive);
        onProfilePatched(patch);
        setFeedback({ type: 'ok', text: `Berhasil membeli & memasang "${wp.name}"!` });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengubah wallpaper profil.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRedeem = async () => {
    if (!profile) {
      onRequireLogin();
      return;
    }
    if (!redeemInput.trim()) return;
    setRedeeming(true);
    setFeedback(null);
    try {
      const res = await redeemCodeForPlayer(profile, redeemInput);
      onProfilePatched(res.patch);
      setRedeemInput('');
      setFeedback({ type: 'ok', text: `Berhasil! ${res.summary}` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Kode redeem gagal.',
      });
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0614]/86 p-3 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Toko Skin, Gaya Nick & Emote Ninja"
      >
        <div className="pixel-panel flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden bg-[#1a112b]">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b-2 border-[#d4a359] bg-[#24173b] px-4 py-3">
            <div className="pr-1">
              <h2 className="font-pixel text-sm sm:text-base text-[#ffd43b]">SHOP NINJA</h2>
              <p className="mt-0.5 text-[11px] font-semibold text-[#cbb9d9]">
                Bundel Hemat, Skin, Gaya Nama &amp; Emote
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="pixel-btn font-pixel cursor-pointer bg-[#362452] px-3 py-1.5 text-[10px] text-[#fff9e6]"
            >
              TUTUP
            </button>
          </div>

          {/* 4 Shop Tabs */}
          <div className="grid grid-cols-4 gap-1 border-b-2 border-[#34224f] bg-[#140d21] p-1.5">
            <button
              type="button"
              onClick={() => setTab('skins')}
              className={`cursor-pointer py-2 text-[10px] sm:text-xs font-bold transition-colors ${
                tab === 'skins'
                  ? 'bg-[#d93829] text-[#fff9e6]'
                  : 'text-[#cbb9d9] hover:text-white'
              }`}
            >
              SKIN ({limitedOfferSkins.length + catalogSkins.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('wallpapers')}
              className={`cursor-pointer py-2 text-[10px] sm:text-xs font-bold transition-colors ${
                tab === 'wallpapers'
                  ? 'bg-[#0ca678] text-[#fff9e6]'
                  : 'text-[#cbb9d9] hover:text-white'
              }`}
            >
              WALL ({catalogWallpapers.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('nickstyles')}
              className={`cursor-pointer py-2 text-[10px] sm:text-xs font-bold transition-colors ${
                tab === 'nickstyles'
                  ? 'bg-[#e67700] text-[#fff9e6]'
                  : 'text-[#cbb9d9] hover:text-white'
              }`}
            >
              NICK ({NICK_STYLES.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('emotes')}
              className={`cursor-pointer py-2 text-[10px] sm:text-xs font-bold transition-colors ${
                tab === 'emotes'
                  ? 'bg-[#7048e8] text-[#fff9e6]'
                  : 'text-[#cbb9d9] hover:text-white'
              }`}
            >
              EMOTE ({EMOTES.length})
            </button>
          </div>

          {/* Wallet + Redeem bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#34224f] bg-[#140d21] px-4 py-2">
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold tabular-nums">
              <span className="text-[#ffd43b]">{coins.toLocaleString('id-ID')} Koin</span>
              <span className="text-[#d0bfff]">{crystals.toLocaleString('id-ID')} Crystal</span>
              <span className="text-[#66d9e8]">👻 {souls.toLocaleString('id-ID')} Soul</span>
              {snowActive && (
                <span className="text-[#74c0fc]">❄ {snowflakes.toLocaleString('id-ID')}</span>
              )}
              {seasonalActive && (
                <span className="text-[#63e6be]">
                  ◈ {eventTokens.toLocaleString('id-ID')} {tokenLabel}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={redeemInput}
                onChange={(e) => setRedeemInput(e.target.value.toUpperCase())}
                placeholder="Kode Redeem"
                className="w-28 rounded border border-white/15 bg-[#1e1430] px-2 py-1 text-[11px] font-bold uppercase text-white placeholder:text-white/40"
              />
              <button
                type="button"
                disabled={redeeming}
                onClick={() => void handleRedeem()}
                className="rounded bg-[#2b8a3e] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#37b24d] disabled:opacity-50"
              >
                {redeeming ? '...' : 'KLAIM'}
              </button>
            </div>
          </div>

          {feedback && (
            <div
              className={`border-b-2 border-[#34224f] px-4 py-2 text-center text-xs font-bold ${
                feedback.type === 'ok'
                  ? 'bg-[#123326] text-[#8ce99a]'
                  : 'bg-[#3b151e] text-[#ff8787]'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* TAB 1: FEATURED BUNDLES + SKINS */}
          {tab === 'skins' && (
            <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4">
              {gmExclusiveSkin && (
                <div className="flex items-center gap-3 border-2 border-[#ff6b6b] bg-gradient-to-r from-[#3a0d16] via-[#261124] to-[#2e1c14] p-2.5 sm:p-3">
                  <div className="shrink-0 border border-[#ffd43b]/70 bg-[#1a0a12] p-1">
                    <SkinPreviewCanvas
                      skinId={gmExclusiveSkin.id}
                      active={equippedSkin === gmExclusiveSkin.id}
                    />
                  </div>
                  <div className="min-w-0 flex-1 text-left">
                    <span className="font-pixel inline-block text-[7px] text-[#ffd43b]">
                      KHUSUS AKUN GM · TERSEMBUNYI DARI PEMAIN LAIN
                    </span>
                    <h3 className="font-pixel mt-0.5 text-[10px] sm:text-xs text-[#fff9e6]">
                      {gmExclusiveSkin.name}
                    </h3>
                    <p className="mt-0.5 text-[10px] leading-tight text-[#f0cfd4]">
                      {gmExclusiveSkin.description}
                    </p>
                    <button
                      type="button"
                      disabled={equippedSkin === gmExclusiveSkin.id || busyId === gmExclusiveSkin.id}
                      onClick={() => void handleSkinAction(gmExclusiveSkin)}
                      className={`pixel-btn font-pixel mt-2 cursor-pointer px-3 py-1.5 text-[8px] sm:text-[9px] whitespace-nowrap ${
                        equippedSkin === gmExclusiveSkin.id
                          ? 'cursor-default bg-[#2d4f38] text-[#b2f2bb]'
                          : 'bg-[#c92a2a] text-[#fff9e6]'
                      }`}
                    >
                      {equippedSkin === gmExclusiveSkin.id
                        ? 'SEDANG DIPAKAI'
                        : busyId === gmExclusiveSkin.id
                          ? '...'
                          : 'PAKAI AVATAR GM'}
                    </button>
                  </div>
                </div>
              )}

              {/* Limited-Offer Standalone Spotlight (e.g. Panda Gemoy — Skin Only, No Emote) */}
              {limitedOfferSkins.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-pixel text-[9px] sm:text-[10px] text-[#ff87b2]">
                      ♥ PENAWARAN TERBATAS
                    </span>
                    <span className="text-[10px] font-bold text-[#ffc2d7]">
                      Kostum Spesial Eksklusif
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5">
                    {limitedOfferSkins.map((skin) => {
                      const unlocked = isSkinUnlocked(skin.id, ownedSkins, isGM, accountLevel, isExecutive);
                      const equipped = equippedSkin === skin.id;
                      const pricing = resolveSkinPricing(skin, skinPricing);
                      const isIdr = pricing.currency === 'idr';
                      const pendingQris =
                        isIdr &&
                        myQrisOrders.some(
                          (o) =>
                            o.status === 'pending' &&
                            !o.isGift &&
                            o.itemType === 'skin' &&
                            o.itemId === skin.id
                        );
                      const isPanda = skin.specialFeature === 'panda_gemoy';

                      return (
                        <div
                          key={skin.id}
                          className={`relative overflow-hidden border-2 p-3 ${
                            isPanda
                              ? 'border-[#ff87b2] bg-gradient-to-br from-[#521a39] via-[#341434] to-[#20102c] shadow-[0_0_26px_rgba(255,107,157,0.28)]'
                              : 'border-[#ffd43b] bg-gradient-to-br from-[#341428] via-[#221235] to-[#131d2e]'
                          }`}
                        >
                          {/* Floating subtle background hearts decoration for Panda Gemoy */}
                          {isPanda && (
                            <div
                              className="pointer-events-none select-none opacity-30"
                              aria-hidden="true"
                            >
                              <span className="absolute right-3 top-2 text-lg text-[#ff87b2]">♥</span>
                              <span className="absolute right-11 top-6 text-xs text-[#ffc2d7]">♥</span>
                              <span className="absolute bottom-2 right-5 text-sm text-[#ff4d6d]">♥</span>
                              <span className="absolute right-16 top-2 text-[10px] text-[#ffc2d7]">♥</span>
                            </div>
                          )}

                          <div className="relative z-10 mb-2 flex items-center justify-between gap-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-pixel bg-[#ff6b9d] px-1.5 py-0.5 text-[7px] text-[#1a0918]">
                                {pricing.limitedBadge || skin.yearBadge || 'LIMITED'}
                              </span>
                              <span className="font-pixel text-[7px] text-[#ffc2d7]">
                                {isIdr ? 'PAKET SPESIAL · QRIS' : skin.rarityLabel.toUpperCase()}
                              </span>
                            </div>
                            {pricing.hasDiscount && !unlocked && (
                              <span className="font-pixel bg-[#e03131] px-1.5 py-0.5 text-[7px] text-white">
                                DISKON {pricing.discountPercent}%
                              </span>
                            )}
                          </div>

                          <div className="relative z-10 flex items-center gap-3">
                            <div className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center overflow-hidden border-2 border-[#ffc2d7]/80 bg-gradient-to-b from-[#662247] via-[#411738] to-[#240e2e]">
                              <span
                                className="pointer-events-none absolute left-1.5 top-1 text-[10px] text-[#ff87b2]"
                                aria-hidden="true"
                              >
                                ♥
                              </span>
                              <span
                                className="pointer-events-none absolute right-1.5 top-1.5 text-xs text-[#ffc2d7]"
                                aria-hidden="true"
                              >
                                ♥
                              </span>
                              <span
                                className="pointer-events-none absolute bottom-1.5 left-2 text-[9px] text-[#ff4d6d]"
                                aria-hidden="true"
                              >
                                ♥
                              </span>
                              <span
                                className="pointer-events-none absolute bottom-2 right-1.5 text-[10px] text-[#ff87b2]"
                                aria-hidden="true"
                              >
                                ♥
                              </span>
                              <SkinPreviewCanvas
                                skinId={skin.id}
                                active
                                sizeClass="h-[84px] w-[84px]"
                              />
                            </div>

                            <div className="min-w-0 flex-1 text-left">
                              <h3 className="font-pixel text-[11px] sm:text-xs text-[#fff0f6]">
                                {skin.name}
                              </h3>
                              <p className="mt-1 text-[10px] sm:text-[11px] leading-snug text-[#f8d7e6]">
                                {pricing.limitedSubtitle || skin.description}
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5 tabular-nums">
                                {unlocked ? (
                                  <span className="text-[11px] font-extrabold text-[#8ce99a]">
                                      {equipped
                                        ? 'SEDANG DIPAKAI'
                                        : isGM && !ownedSkins.includes(skin.id)
                                          ? 'TERBUKA (GM)'
                                          : isExecutive && !ownedSkins.includes(skin.id)
                                            ? 'TERBUKA (EXEC)'
                                            : 'DIMILIKI'}
                                  </span>
                                ) : pendingQris ? (
                                  <span className="text-[11px] font-extrabold text-[#ffd43b]">
                                    MENUNGGU KONFIRMASI GM
                                  </span>
                                ) : (
                                  <>
                                    {pricing.hasDiscount && (
                                      <span className="text-[10px] font-bold text-[#ff8787] line-through">
                                        {isIdr
                                          ? formatRupiah(pricing.originalPrice)
                                          : `${pricing.originalPrice} ${CURRENCY_LABELS[pricing.currency]}`}
                                      </span>
                                    )}
                                    <span className="font-pixel text-[11px] text-[#63e6be]">
                                      {isIdr
                                        ? formatRupiah(pricing.finalPrice)
                                        : `${pricing.finalPrice} ${CURRENCY_LABELS[pricing.currency]}`}
                                    </span>
                                    {isIdr && showStarsPrice && (
                                      <span className="text-[10px] font-bold text-[#ffd43b]">
                                        · {formatStarsHint('skin', skin.id, pricing.finalPrice, pricing.priceStars)}
                                      </span>
                                    )}
                                  </>
                                )}
                              </div>

                              <div className="mt-2.5 flex gap-1.5">
                                <button
                                  type="button"
                                  disabled={equipped || busyId === skin.id}
                                  onClick={() => void handleSkinAction(skin)}
                                  className={`pixel-btn font-pixel flex-1 cursor-pointer py-2 text-[8px] sm:text-[9px] whitespace-nowrap ${
                                    equipped
                                      ? 'cursor-default bg-[#2d4f38] text-[#b2f2bb]'
                                      : unlocked
                                        ? 'bg-[#3b5bdb] text-[#fff9e6]'
                                        : pendingQris
                                          ? 'bg-amber-600 text-[#fff9db]'
                                          : 'bg-gradient-to-r from-[#e64980] to-[#d6336c] text-white'
                                  }`}
                                >
                                  {busyId === skin.id
                                    ? '...'
                                    : equipped
                                      ? 'DIPAKAI'
                                      : unlocked
                                        ? 'PAKAI'
                                        : !profile
                                          ? 'MASUK'
                                          : pendingQris
                                            ? 'CEK QRIS'
                                            : isIdr
                                              ? 'BELI QRIS'
                                              : 'BELI'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openGiftModal({
                                      itemType: 'skin',
                                      itemId: skin.id,
                                      itemName: skin.name,
                                      description: skin.description,
                                      currency: pricing.currency,
                                      price: pricing.finalPrice,
                                      originalPrice: pricing.hasDiscount
                                        ? pricing.originalPrice
                                        : undefined,
                                      discountPercent: pricing.hasDiscount
                                        ? pricing.discountPercent
                                        : undefined,
                                      previewNode: (
                                        <div className="h-12 w-12 overflow-hidden rounded-lg border border-[#ff87b2]/70 bg-[#3a1632]">
                                          <SkinPreviewCanvas
                                            skinId={skin.id}
                                            active
                                            sizeClass="h-12 w-12"
                                          />
                                        </div>
                                      ),
                                    })
                                  }
                                  className="pixel-btn flex cursor-pointer items-center justify-center gap-1 bg-[#be4bdb] px-2.5 py-2 text-[9px] font-bold text-white"
                                  aria-label={`Gift ${skin.name}`}
                                  title="Gift ke Pemain"
                                >
                                  <Gift className="h-3.5 w-3.5" />
                                  <span className="font-pixel text-[7px]">GIFT</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Featured Bundle Showcase (Combined Skin + Emote Frame) */}
              {activeBundles.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-pixel text-[9px] sm:text-[10px] text-[#ffd43b]">
                      🔥 PAKET BUNDEL SPESIAL
                    </span>
                    <span className="text-[10px] font-bold text-[#63e6be]">
                      Skin + Emote 1 Harga!
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {activeBundles.map((bundle) => {
                      const skin = getNinjaSkin(bundle.skinId);
                      const emote = getEmoteDef(bundle.emoteId);
                      const pricing = resolveBundlePricing(bundle);
                      const ownsSkin = ownedSkins.includes(bundle.skinId);
                      const ownsEmote = isEmoteUnlocked(bundle.emoteId, ownedEmotes, isGM);
                      const ownsBoth = !isGM && ownsSkin && ownsEmote;
                      const pendingBundle = myQrisOrders.some(
                        (o) =>
                          o.status === 'pending' &&
                          !o.isGift &&
                          o.itemType === 'bundle' &&
                          o.itemId === bundle.id
                      );

                      return (
                        <div
                          key={bundle.id}
                          className="relative overflow-hidden border-2 border-[#ffd43b] bg-gradient-to-br from-[#341428] via-[#221235] to-[#131d2e] p-2.5 shadow-[0_0_24px_rgba(255,212,59,0.16)]"
                        >
                          {/* Top promo tags */}
                          <div className="mb-2 flex items-center justify-between gap-1.5">
                            <span className="font-pixel bg-[#ffd43b] px-1.5 py-0.5 text-[7px] text-[#1a0b24]">
                              {bundle.badge || 'PAKET HEMAT'}
                            </span>
                            {pricing.hasDiscount && (
                              <span className="font-pixel bg-[#e03131] px-1.5 py-0.5 text-[7px] text-white">
                                DISKON {pricing.discountPercent}%
                              </span>
                            )}
                          </div>

                          {/* Combined Frame: Static Character + small raised '+' + Emote Icon */}
                          <div className="flex items-center gap-2.5">
                            <div className="relative flex h-[86px] w-[96px] shrink-0 items-center justify-center overflow-hidden border-2 border-[#ffd43b]/70 bg-gradient-to-b from-[#2c1230] to-[#110a1f] pb-3.5">
                              <SkinPreviewCanvas
                                skinId={bundle.skinId}
                                active
                                animated={false}
                                sizeClass="h-[66px] w-[66px] -ml-1.5"
                              />
                              <span
                                className="pointer-events-none absolute right-[32px] top-[16px] font-pixel text-[9px] text-[#ffd43b] drop-shadow-[0_1px_0_#0d0814]"
                                aria-hidden="true"
                              >
                                +
                              </span>
                              <span
                                className="absolute right-1.5 top-2 flex h-6 w-6 items-center justify-center rounded-full border border-[#ffd43b] bg-[#1a0d2b]/95 text-sm shadow"
                                title={`Emote ${emote.name}`}
                              >
                                {emote.icon}
                              </span>
                              <span
                                className="absolute bottom-0.5 left-1/2 -translate-x-1/2 whitespace-nowrap border border-[#0d0814] px-1 py-0.5 font-pixel text-[6px] shadow"
                                style={{
                                  backgroundColor: emote.accentColor,
                                  color:
                                    emote.accentColor === '#ffd43b' || emote.accentColor === '#63e6be'
                                      ? '#1a0b24'
                                      : '#ffffff',
                                }}
                              >
                                {emote.calloutText}
                              </span>
                            </div>

                            <div className="min-w-0 flex-1 text-left">
                              <h3 className="font-pixel text-[9px] leading-snug text-[#fff3bf]">
                                {bundle.name}
                              </h3>
                              <div className="mt-1 space-y-0.5 text-[10px] font-bold text-[#e5dbff]">
                                <div>
                                  + Skin <span className="text-[#ffd43b]">{skin.name}</span>
                                </div>
                                <div>
                                  + Emote{' '}
                                  <span className="text-[#63e6be]">
                                    {emote.icon} {emote.shortLabel}
                                  </span>
                                </div>
                              </div>

                              {/* Price Row */}
                              <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5 tabular-nums">
                                {pricing.hasDiscount && (
                                  <span className="text-[10px] font-bold text-[#ff8787] line-through">
                                    {formatRupiah(pricing.originalPrice)}
                                  </span>
                                )}
                                <span className="font-pixel text-[10px] text-[#63e6be]">
                                  {formatRupiah(pricing.finalPrice)}
                                </span>
                                {showStarsPrice && (
                                  <span className="text-[10px] font-bold text-[#ffd43b]">
                                    · {formatStarsHint('bundle', bundle.id, pricing.finalPrice, bundle.priceStars)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Bundle Actions */}
                          <div className="mt-2.5 flex gap-1.5">
                            <button
                              type="button"
                              disabled={ownsBoth}
                              onClick={() => handleBundleAction(bundle)}
                              className={`pixel-btn font-pixel flex-1 cursor-pointer py-2 text-[8px] whitespace-nowrap ${
                                ownsBoth
                                  ? 'cursor-default bg-[#2d4f38] text-[#b2f2bb]'
                                  : pendingBundle
                                    ? 'bg-amber-600 text-[#fff9db]'
                                    : 'bg-gradient-to-r from-[#0ca678] to-[#2b8a3e] text-white'
                              }`}
                            >
                              {ownsBoth
                                ? 'SUDAH DIMILIKI'
                                : pendingBundle
                                  ? 'CEK QRIS'
                                  : 'AMBIL BUNDEL'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                openGiftModal({
                                  itemType: 'bundle',
                                  itemId: bundle.id,
                                  itemName: bundle.name,
                                  description: `Skin ${skin.name} + Emote ${emote.name}`,
                                  currency: bundle.currency,
                                  price: pricing.finalPrice,
                                  originalPrice: pricing.hasDiscount ? pricing.originalPrice : undefined,
                                  discountPercent: pricing.hasDiscount ? pricing.discountPercent : undefined,
                                  bundleSkinId: bundle.skinId,
                                  bundleEmoteId: bundle.emoteId,
                                  previewNode: (
                                    <div className="relative h-12 w-12 overflow-hidden rounded-lg border border-[#ffd43b]/60 bg-[#120b1f]">
                                      <SkinPreviewCanvas
                                        skinId={bundle.skinId}
                                        emoteId={emote.id}
                                        active
                                        sizeClass="h-12 w-12"
                                      />
                                      <span className="absolute right-0.5 top-0.5 text-xs leading-none">
                                        {emote.icon}
                                      </span>
                                    </div>
                                  ),
                                })
                              }
                              className="pixel-btn flex cursor-pointer items-center justify-center gap-1 bg-[#be4bdb] px-2.5 py-2 text-[9px] font-bold text-white"
                              aria-label={`Gift ${bundle.name}`}
                              title="Gift ke Pemain"
                            >
                              <Gift className="h-3.5 w-3.5" />
                              <span className="font-pixel text-[7px]">GIFT</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Skin Grid */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
                {catalogSkins.map((skin) => {
                  const unlocked = isSkinUnlocked(skin.id, ownedSkins, isGM, accountLevel, isExecutive);
                  const equipped = equippedSkin === skin.id;
                  const pricing = resolveSkinPricing(skin, skinPricing);
                  const isIdr = pricing.currency === 'idr';
                  const isLevelReward = Boolean(skin.unlockLevel && skin.unlockLevel > 0);
                  const canGiftSkin = !skin.gmOnly && !isLevelReward && skin.id !== 'default' && pricing.currency !== 'free';
                  const pendingQris =
                    isIdr &&
                    myQrisOrders.some(
                      (o) =>
                        o.status === 'pending' &&
                        !o.isGift &&
                        o.itemType === 'skin' &&
                        o.itemId === skin.id
                    );
                  const affordable = profile
                    ? canAffordSkin(
                        skin,
                        { coins, crystals, snowflakes, souls, eventTokens },
                        skinPricing
                      )
                    : false;
                  const isLegend = skin.rarity === 'legend';

                  return (
                    <div
                      key={skin.id}
                      className={`relative flex flex-col justify-between border-2 p-2.5 text-center transition-colors ${
                        equipped
                          ? 'border-[#ffd43b] bg-[#2f2045]'
                          : isLevelReward
                            ? 'border-[#ffe066] bg-gradient-to-b from-[#33260b] to-[#1a1326]'
                            : isIdr
                              ? 'border-[#e6c88a] bg-gradient-to-b from-[#231926] to-[#16101b]'
                              : isLegend
                                ? 'border-[#f59f00] bg-[#241633]'
                                : 'border-[#402d5c] bg-[#1e1430]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="font-pixel text-[7px] leading-tight"
                          style={{
                            color: isLevelReward
                              ? '#ffe066'
                              : isIdr
                                ? '#e6c88a'
                                : skin.rarityColor,
                          }}
                        >
                          {isLevelReward
                            ? `LV.${skin.unlockLevel}`
                            : isIdr
                              ? 'QRIS'
                              : skin.rarityLabel.toUpperCase()}
                        </span>
                        {pricing.hasDiscount && !unlocked ? (
                          <span className="font-pixel border border-[#0d0814] bg-[#e03131] px-1 py-0.5 text-[7px] text-white">
                            -{pricing.discountPercent}%
                          </span>
                        ) : skin.yearBadge ? (
                          <span className="font-pixel border border-[#0d0814] bg-[#c92a2a] px-1 py-0.5 text-[7px] text-[#fff9e6]">
                            {skin.yearBadge}
                          </span>
                        ) : null}
                      </div>

                      <div className="my-1.5 flex items-center justify-center border border-[#32224a] bg-[#120b1f]/80 py-1">
                        <SkinPreviewCanvas skinId={skin.id} active={equipped} />
                      </div>

                      <div className="flex flex-col gap-0.5">
                        <h3
                          className="font-pixel text-[9px] sm:text-[10px] leading-snug"
                          style={{
                            color: isLevelReward
                              ? '#ffe066'
                              : isIdr
                                ? '#f3dfa2'
                                : isLegend
                                  ? '#ffd43b'
                                  : '#fff9e6',
                          }}
                        >
                          {skin.name}
                        </h3>
                        <p className="text-[10px] leading-tight text-[#b8a5cc]">
                          {skin.description}
                        </p>
                      </div>

                      <div className="mt-2 flex flex-col gap-1.5">
                        {unlocked ? (
                          <div className="text-[11px] font-extrabold text-[#8ce99a]">
                            {equipped
                              ? 'SEDANG DIPAKAI'
                              : isGM && skin.id !== 'default' && !ownedSkins.includes(skin.id)
                                ? 'TERBUKA (GM)'
                                : isExecutive && skin.id !== 'default' && !ownedSkins.includes(skin.id)
                                  ? 'TERBUKA (EXEC)'
                                  : isLevelReward
                                    ? 'HADIAH LV.50!'
                                    : 'DIMILIKI'}
                          </div>
                        ) : isLevelReward ? (
                          <div className="text-[11px] font-extrabold text-[#ffe066] tabular-nums">
                            Lv.{accountLevel} / {skin.unlockLevel}
                          </div>
                        ) : pendingQris ? (
                          <div className="text-[11px] font-extrabold text-[#ffd43b]">
                            MENUNGGU GM
                          </div>
                        ) : (
                          <div className="flex flex-col items-center leading-tight tabular-nums">
                            {pricing.hasDiscount && (
                              <span className="text-[9px] font-bold text-[#ff8787] line-through">
                                {isIdr
                                  ? formatRupiah(pricing.originalPrice)
                                  : `${pricing.originalPrice} ${
                                      pricing.currency === 'event_tokens'
                                        ? tokenLabel
                                        : CURRENCY_LABELS[pricing.currency]
                                    }`}
                              </span>
                            )}
                            <span
                              className="text-[11px] font-extrabold"
                              style={{ color: currencyColor(pricing.currency) }}
                            >
                              {isIdr
                                ? formatRupiah(pricing.finalPrice)
                                : `${pricing.finalPrice} ${
                                    pricing.currency === 'event_tokens'
                                      ? tokenLabel
                                      : CURRENCY_LABELS[pricing.currency]
                                  }`}
                            </span>
                            {isIdr && showStarsPrice && (
                              <span className="text-[10px] font-bold text-[#ffd43b]">
                                {formatStarsHint('skin', skin.id, pricing.finalPrice, pricing.priceStars)}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={equipped || busyId === skin.id || (isLevelReward && !unlocked)}
                            onClick={() => void handleSkinAction(skin)}
                            className={`pixel-btn font-pixel min-w-0 flex-1 cursor-pointer py-2 text-[8px] whitespace-nowrap ${
                              equipped
                                ? 'cursor-default bg-[#2d4f38] text-[#b2f2bb]'
                                : unlocked
                                  ? 'bg-[#3b5bdb] text-[#fff9e6]'
                                  : isLevelReward
                                    ? 'cursor-not-allowed bg-[#3d3015] text-[#ffd43b]/70'
                                    : !profile
                                      ? 'bg-[#493269] text-[#ffe066]'
                                      : isIdr
                                        ? 'bg-[#0ca678] text-[#fff9e6]'
                                        : affordable
                                          ? 'bg-[#d93829] text-[#fff9e6]'
                                          : 'bg-[#2a213d] text-[#8b7d99]'
                            }`}
                          >
                            {busyId === skin.id
                              ? '...'
                              : equipped
                                ? 'DIPAKAI'
                                : unlocked
                                  ? 'PAKAI'
                                  : isLevelReward
                                    ? `LV.${skin.unlockLevel}`
                                    : !profile
                                      ? 'MASUK'
                                      : isIdr
                                        ? pendingQris
                                          ? 'CEK QRIS'
                                          : 'BELI QRIS'
                                        : affordable
                                          ? 'BELI'
                                          : 'KURANG'}
                          </button>
                          {canGiftSkin && (
                            <button
                              type="button"
                              onClick={() =>
                                openGiftModal({
                                  itemType: 'skin',
                                  itemId: skin.id,
                                  itemName: skin.name,
                                  description: skin.description,
                                  currency: pricing.currency,
                                  price: pricing.finalPrice,
                                  originalPrice: pricing.hasDiscount ? pricing.originalPrice : undefined,
                                  discountPercent: pricing.hasDiscount ? pricing.discountPercent : undefined,
                                  skinDef: skin,
                                  previewNode: (
                                    <div className="h-12 w-12 overflow-hidden rounded-lg border border-[#d4a359]/50 bg-[#120b1f]">
                                      <SkinPreviewCanvas skinId={skin.id} active sizeClass="h-12 w-12" />
                                    </div>
                                  ),
                                })
                              }
                              className="pixel-btn flex shrink-0 cursor-pointer items-center justify-center bg-[#be4bdb] px-2 py-2 text-white"
                              aria-label={`Gift ${skin.name}`}
                              title="Gift ke Pemain"
                            >
                              <Gift className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 1B: PROFILE CARD WALLPAPERS */}
          {tab === 'wallpapers' && (
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
              <div className="rounded-lg border border-[#66d9e8]/30 bg-[#10202e]/80 px-3 py-2 text-[10px] text-[#c5f6fa]">
                Wallpaper hanya menghias <strong>kotak profil paling atas</strong> (ringan &amp; mulus di HP). Dapatkan 2 wallpaper eksklusif pakai <strong>Soul</strong>, atau beli lewat <strong>QRIS / Telegram Stars</strong>.
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
                {catalogWallpapers.map((wp) => {
                  const unlocked = isWallpaperUnlocked(wp.id, ownedWallpapers, isGM, isExecutive);
                  const equipped = equippedWallpaper === wp.id;
                  const isIdr = wp.currency === 'idr';
                  const isSoul = wp.currency === 'souls';
                  const affordable = canAffordWallpaper(wp, { souls });
                  const pendingQris =
                    isIdr &&
                    myQrisOrders.some(
                      (o) =>
                        o.itemType === 'wallpaper' &&
                        o.itemId === wp.id &&
                        o.status === 'pending' &&
                        !o.isGift
                    );
                  const isBusy = busyId === `wp_${wp.id}`;
                  return (
                    <div
                      key={wp.id}
                      className={`flex flex-col justify-between rounded-xl border bg-[#221536] p-2.5 transition-colors ${
                        equipped ? 'border-emerald-400/75' : 'border-white/12'
                      }`}
                    >
                      <div>
                        {/* Mini Hero Card Preview */}
                        <div
                          className="relative flex h-[74px] w-full items-center gap-2.5 overflow-hidden rounded-lg border px-3"
                          style={{ borderColor: `${wp.borderColor}88` }}
                        >
                          <ProfileWallpaperBackdrop wallpaper={wp} />
                          <div className="relative z-10 flex w-full items-center gap-2.5">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-white/25 bg-[#120b1f]/65">
                              <SkinPreviewCanvas
                                skinId={equippedSkin}
                                active={false}
                                animated={false}
                                sizeClass="h-10 w-10"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-pixel text-[9px] text-[#fff9db] drop-shadow">
                                {profile?.username || 'Shinobi'}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1">
                                <span
                                  className="rounded px-1.5 py-0.5 text-[8px] font-bold"
                                  style={{
                                    backgroundColor: `${wp.rarityColor}26`,
                                    color: wp.rarityColor,
                                  }}
                                >
                                  {wp.rarityLabel}
                                </span>
                                {wp.gmOnly && (
                                  <span className="rounded bg-[#ffd43b]/25 px-1.5 py-0.5 text-[8px] font-bold text-[#fff3bf]">
                                    KHUSUS GM
                                  </span>
                                )}
                                {!wp.gmOnly && isSoul && (
                                  <span className="rounded bg-[#0b7285]/45 px-1.5 py-0.5 text-[8px] font-bold text-[#99e9f2]">
                                    KHUSUS SOUL
                                  </span>
                                )}
                                {wp.rarity === 'legendary' && !wp.gmOnly && (
                                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[8px] font-bold text-amber-200">
                                    KILAU
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-2 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-extrabold text-[#fff9db]">
                              {wp.name}
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-[#cbb6e2]">
                              {wp.description}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-extrabold">
                          {unlocked ? (
                            <span className="text-emerald-300">
                              {equipped
                                ? 'Sedang dipakai'
                                : wp.gmOnly
                                  ? 'Eksklusif Game Master'
                                  : wp.currency === 'free'
                                    ? 'Bawaan Gratis'
                                    : 'Sudah dimiliki'}
                            </span>
                          ) : isIdr ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[#63e6be]">{formatRupiah(wp.price)}</span>
                              {showStarsPrice && (
                                <span className="text-[10px] text-[#ffd43b]">
                                  {formatStarsHint('wallpaper', wp.id, wp.price, wp.priceStars)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[#66d9e8]">
                              👻 {wp.price.toLocaleString('id-ID')} Soul
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={equipped || isBusy || (isSoul && !unlocked && Boolean(profile) && !affordable)}
                          onClick={() => void handleWallpaperAction(wp)}
                          className={`pixel-btn font-pixel w-full cursor-pointer py-2 text-[8px] ${
                            equipped
                              ? 'cursor-default bg-[#2d4f38] text-[#b2f2bb]'
                              : unlocked
                                ? 'bg-[#3b5bdb] text-[#fff9e6]'
                                : !profile
                                  ? 'bg-[#493269] text-[#ffe066]'
                                  : isIdr
                                    ? 'bg-[#0ca678] text-[#fff9e6]'
                                    : affordable
                                      ? 'bg-[#0b7285] text-[#e3fafc]'
                                      : 'bg-[#2a213d] text-[#8b7d99]'
                          }`}
                        >
                          {isBusy
                            ? '...'
                            : equipped
                              ? 'DIPAKAI'
                              : unlocked
                                ? 'PAKAI'
                                : !profile
                                  ? 'MASUK'
                                  : isIdr
                                    ? pendingQris
                                      ? 'CEK QRIS'
                                      : 'BELI QRIS'
                                    : affordable
                                      ? 'BELI SOUL'
                                      : 'SOUL KURANG'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: NICKNAME STYLES (Solid Coin & 3-Color Gradients) */}
          {tab === 'nickstyles' && (
            <div className="grid flex-1 grid-cols-2 gap-2.5 overflow-y-auto p-3 sm:grid-cols-3 sm:gap-3 sm:p-4">
              {NICK_STYLES.map((style) => {
                const unlocked = isNickStyleUnlocked(style.id, ownedNickStyles, isGM, isExecutive);
                const equipped = equippedNickStyle === style.id;
                const isIdr = style.currency === 'idr';
                const canGift = style.currency !== 'free' && style.price > 0;
                const pendingQris =
                  isIdr &&
                  myQrisOrders.some(
                    (o) =>
                      o.status === 'pending' &&
                      !o.isGift &&
                      o.itemType === 'nick_style' &&
                      o.itemId === style.id
                  );
                const affordable = profile ? canAffordNickStyle(style, coins) : false;

                return (
                  <div
                    key={style.id}
                    className={`flex flex-col justify-between border-2 p-3 text-center transition-colors ${
                      equipped
                        ? 'border-[#ffd43b] bg-[#2f2045]'
                        : isIdr
                          ? 'border-[#f08c00]/75 bg-[#23152e]'
                          : 'border-[#402d5c] bg-[#1e1430]'
                    }`}
                  >
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-1 font-pixel text-[7px]">
                        <span
                          className={`truncate ${
                            style.kind === 'gradient3' ? 'text-[#ffd43b]' : 'text-[#b8a5cc]'
                          }`}
                        >
                          {style.kind === 'gradient3' ? '3 WARNA' : 'SOLID'}
                        </span>
                        {isIdr && <span className="shrink-0 text-[#63e6be]">QRIS</span>}
                      </div>

                      <div className="flex min-h-[54px] items-center justify-center rounded border border-[#32224a] bg-[#120b1f] px-2 py-2">
                        <StyledNickname
                          name={profile?.username || 'Shinobi'}
                          nickStyleId={style.id}
                          className="font-pixel text-[10px]"
                        />
                      </div>

                      <h3 className="mt-2 font-pixel text-[9px] text-[#fff9db]">{style.name}</h3>
                      <p className="mt-1 text-[10px] leading-tight text-[#b8a5cc]">
                        {style.description}
                      </p>
                    </div>

                    <div className="mt-2.5 flex flex-col gap-1.5">
                      <div
                        className="text-[11px] font-extrabold tabular-nums"
                        style={{
                          color: unlocked
                            ? '#8ce99a'
                            : pendingQris
                              ? '#ffd43b'
                              : isIdr
                                ? '#63e6be'
                                : '#ffd43b',
                        }}
                      >
                        {unlocked
                          ? equipped
                            ? 'SEDANG DIPAKAI'
                            : isGM && style.id !== 'default' && !ownedNickStyles.includes(style.id)
                              ? 'TERBUKA (GM)'
                              : isExecutive && style.id !== 'default' && !ownedNickStyles.includes(style.id)
                                ? 'TERBUKA (EXEC)'
                                : 'DIMILIKI'
                          : pendingQris
                            ? 'MENUNGGU GM'
                            : style.currency === 'free'
                              ? 'GRATIS'
                              : isIdr
                                ? showStarsPrice
                                  ? `${formatRupiah(style.price)} · ${formatStarsHint('nick_style', style.id, style.price)}`
                                  : formatRupiah(style.price)
                                : `${style.price} Koin`}
                      </div>

                      <div className="flex gap-1">
                        <button
                          type="button"
                          disabled={equipped || busyId === `ns_${style.id}`}
                          onClick={() => void handleNickStyleAction(style)}
                          className={`pixel-btn font-pixel min-w-0 flex-1 cursor-pointer py-2 text-[8px] whitespace-nowrap ${
                            equipped
                              ? 'cursor-default bg-[#2d4f38] text-[#b2f2bb]'
                              : unlocked
                                ? 'bg-[#3b5bdb] text-[#fff9e6]'
                                : !profile
                                  ? 'bg-[#493269] text-[#ffe066]'
                                  : isIdr
                                    ? 'bg-[#0ca678] text-[#fff9e6]'
                                    : affordable
                                      ? 'bg-[#e67700] text-[#fff9e6]'
                                      : 'bg-[#2a213d] text-[#8b7d99]'
                          }`}
                        >
                          {busyId === `ns_${style.id}`
                            ? '...'
                            : equipped
                              ? 'DIPAKAI'
                              : unlocked
                                ? 'PAKAI'
                                : !profile
                                  ? 'MASUK'
                                  : isIdr
                                    ? pendingQris
                                      ? 'CEK QRIS'
                                      : 'BELI QRIS'
                                    : affordable
                                      ? 'BELI'
                                      : 'KURANG'}
                        </button>
                        {canGift && (
                          <button
                            type="button"
                            onClick={() =>
                              openGiftModal({
                                itemType: 'nick_style',
                                itemId: style.id,
                                itemName: style.name,
                                description: style.description,
                                currency: style.currency,
                                price: style.price,
                                nickStyleDef: style,
                                previewNode: (
                                  <div className="rounded-md border border-white/10 bg-[#120b1f] px-2 py-1">
                                    <StyledNickname
                                      name={style.name}
                                      nickStyleId={style.id}
                                      className="font-pixel text-[8px]"
                                    />
                                  </div>
                                ),
                              })
                            }
                            className="pixel-btn flex shrink-0 cursor-pointer items-center justify-center bg-[#be4bdb] px-2 py-2 text-white"
                            aria-label={`Gift ${style.name}`}
                            title="Gift ke Pemain"
                          >
                            <Gift className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: EMOTES & DANCE */}
          {tab === 'emotes' && (
            <div className="grid flex-1 grid-cols-2 gap-2.5 overflow-y-auto p-3 sm:grid-cols-3 sm:gap-3 sm:p-4">
              {EMOTES.map((em) => {
                const unlocked = isEmoteUnlocked(em.id, ownedEmotes, isGM, isExecutive);
                const pending = myQrisOrders.some(
                  (o) =>
                    o.status === 'pending' &&
                    !o.isGift &&
                    ((o.itemType === 'emote' && o.itemId === em.id) || o.emoteId === em.id)
                );
                const canGift = em.priceIdr > 0;
                return (
                  <div
                    key={em.id}
                    className={`flex flex-col justify-between border-2 p-3 text-center ${
                      unlocked
                        ? 'border-[#63e6be]/60 bg-[#1a2433]'
                        : 'border-[#402d5c] bg-[#1e1430]'
                    }`}
                  >
                    <div>
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border border-white/10 bg-[#120b1f] text-3xl">
                        {em.icon}
                      </div>
                      <h3 className="mt-2 font-pixel text-[9px] text-[#fff9db]">{em.name}</h3>
                      <p className="mt-1 text-[10px] leading-tight text-[#b8a5cc]">
                        {em.description}
                      </p>
                    </div>

                    <div className="mt-3 space-y-1.5">
                      <div
                        className="text-[11px] font-extrabold"
                        style={{
                          color: unlocked ? '#8ce99a' : pending ? '#ffd43b' : '#74c0fc',
                        }}
                      >
                        {unlocked
                          ? isGM && em.id !== 'wave' && !ownedEmotes.includes(em.id)
                            ? 'TERBUKA (GM)'
                            : isExecutive && em.id !== 'wave' && !ownedEmotes.includes(em.id)
                              ? 'TERBUKA (EXEC)'
                              : 'DIMILIKI'
                          : pending
                            ? 'MENUNGGU GM'
                            : showStarsPrice
                              ? `${formatRupiah(em.priceIdr)} · ${formatStarsHint('emote', em.id, em.priceIdr)}`
                              : formatRupiah(em.priceIdr)}
                      </div>
                      <div className="flex gap-1">
                        {onPreviewEmote && (
                          <button
                            type="button"
                            onClick={() => onPreviewEmote(em.id)}
                            className="rounded border border-white/20 bg-white/10 px-2 py-1.5 text-[10px] font-bold text-white"
                          >
                            TES
                          </button>
                        )}
                        {unlocked ? (
                          <span className="flex-1 rounded bg-[#2d4f38] py-1.5 font-pixel text-[8px] text-[#b2f2bb]">
                            SIAP
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              handleQrisTrigger({
                                itemType: 'emote',
                                itemId: em.id,
                                itemName: em.name,
                                description: em.description,
                                priceIdr: em.priceIdr,
                                icon: em.icon,
                              })
                            }
                            className="pixel-btn font-pixel flex-1 cursor-pointer bg-[#7048e8] py-1.5 text-[8px] text-white"
                          >
                            {pending ? 'CEK QRIS' : 'BELI'}
                          </button>
                        )}
                        {canGift && (
                          <button
                            type="button"
                            onClick={() =>
                              openGiftModal({
                                itemType: 'emote',
                                itemId: em.id,
                                itemName: em.name,
                                description: em.description,
                                currency: 'idr',
                                price: em.priceIdr,
                                icon: em.icon,
                              })
                            }
                            className="pixel-btn flex shrink-0 cursor-pointer items-center justify-center bg-[#be4bdb] px-2 py-1.5 text-white"
                            aria-label={`Gift ${em.name}`}
                            title="Gift ke Pemain"
                          >
                            <Gift className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="border-t-2 border-[#34224f] bg-[#140d21] px-4 py-2 text-center text-[10px] font-semibold text-[#b8a5cc]">
            {tab === 'skins'
              ? 'Bundel & diskon diatur live oleh Game Master · Tombol 🎁 kirim hadiah ke teman!'
              : tab === 'wallpapers'
                ? 'Wallpaper tampil khusus di kotak pertama profil · Ringan & mulus di HP!'
                : tab === 'nickstyles'
                  ? 'Gaya nama tampil di Lobi, Profil, Papan Skor & Chat · Bisa di-gift ke pemain lain!'
                  : 'Emote QRIS disetujui manual oleh Game Master · Bisa dipakai di Lobi & Duel!'}
          </div>
        </div>
      </div>

      {/* Reusable Gift Modal */}
      {giftTarget && (
        <GiftModal
          target={giftTarget}
          profile={profile}
          skinPricing={skinPricing}
          tokenLabel={tokenLabel}
          onProfilePatched={onProfilePatched}
          onOpenQrisGift={(item) => handleQrisTrigger(item)}
          onSuccessToast={(msg) => {
            setFeedback({ type: 'ok', text: msg });
            onToast?.(msg);
          }}
          onClose={() => setGiftTarget(null)}
        />
      )}
    </>
  );
};
