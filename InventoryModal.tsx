import React, { useEffect, useRef, useState } from 'react';
import { EMOTES, EmoteId } from '../game/emotes';
import { getAccountLevelInfo } from '../game/levels';
import { NICK_STYLES } from '../game/nickStyles';
import {
  NinjaSkinDef,
  NinjaSkinId,
  SkinPriceOverride,
  getAllSkins,
  resolveSkinPricing,
} from '../game/skins';
import { drawNinjaSprite } from '../game/sprites';
import { ProfileWallpaperDef, getAllWallpapers } from '../game/wallpapers';
import { PlayerProfile } from '../services/authService';
import {
  equipNickStyle,
  equipNinjaSkin,
  equipProfileWallpaper,
} from '../services/economyService';
import { ProfileWallpaperBackdrop } from './ProfileWallpaperBackdrop';
import { StyledNickname } from './StyledNickname';

type InventoryTab = 'skins' | 'wallpapers' | 'nickstyles' | 'emotes';

interface InventoryModalProps {
  profile: PlayerProfile | null;
  isCoGm?: boolean;
  skinPricing?: Record<string, SkinPriceOverride> | null;
  snowActive?: boolean;
  seasonalActive?: boolean;
  onProfilePatched: (patch: Partial<PlayerProfile>) => void;
  onPreviewEmote?: (emoteId: EmoteId) => void;
  onToast?: (msg: string) => void;
  onRequireLogin: () => void;
  onClose: () => void;
}

const StaticSkinThumb: React.FC<{ skinId: NinjaSkinId }> = ({ skinId }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.fillRect(15, 55, 34, 4);
    drawNinjaSprite(ctx, 32, 40, 'left', 1.0, 1.0, 0, 'idle', false, 0, skinId, null);
  }, [skinId]);

  return (
    <canvas
      ref={ref}
      width={64}
      height={64}
      className="pixel-canvas mx-auto h-[62px] w-[62px]"
      aria-hidden="true"
    />
  );
};

export const InventoryModal: React.FC<InventoryModalProps> = ({
  profile,
  isCoGm = false,
  skinPricing = null,
  snowActive = false,
  seasonalActive = false,
  onProfilePatched,
  onPreviewEmote,
  onToast,
  onRequireLogin,
  onClose,
}) => {
  const [tab, setTab] = useState<InventoryTab>('skins');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isGM = Boolean(profile?.isGameMaster);
  const hasAllAccess = isGM || Boolean(isCoGm);
  const accountLevel =
    profile?.accountLevel ?? getAccountLevelInfo(profile?.accountExp || 0).level;

  const ownedSkinIds = new Set<string>(['default', ...(profile?.ownedSkins ?? [])]);
  if (profile?.equippedSkin) ownedSkinIds.add(profile.equippedSkin);

  const ownedWallpaperIds = new Set<string>(['default', ...(profile?.ownedWallpapers ?? [])]);
  if (profile?.equippedWallpaper) ownedWallpaperIds.add(profile.equippedWallpaper);

  const ownedNickIds = new Set<string>(['default', ...(profile?.ownedNickStyles ?? [])]);
  if (profile?.equippedNickStyle) ownedNickIds.add(profile.equippedNickStyle);

  const ownedEmoteIds = new Set<string>(['wave', ...(profile?.ownedEmotes ?? [])]);

  const equippedSkin: NinjaSkinId = profile?.equippedSkin ?? 'default';
  const equippedWallpaper = profile?.equippedWallpaper ?? 'default';
  const equippedNickStyle = profile?.equippedNickStyle ?? 'default';

  const ownedSkins: NinjaSkinDef[] = getAllSkins(true, isGM).filter((s) => {
    if (s.gmOnly) return isGM;
    if (hasAllAccess) return true;
    return (
      ownedSkinIds.has(s.id) ||
      Boolean(s.unlockLevel && accountLevel >= s.unlockLevel)
    );
  });

  const ownedWallpapers: ProfileWallpaperDef[] = getAllWallpapers(true, isGM).filter((w) => {
    if (w.gmOnly) return isGM;
    if (hasAllAccess) return true;
    return ownedWallpaperIds.has(w.id);
  });

  const ownedNicks = NICK_STYLES.filter((n) => hasAllAccess || ownedNickIds.has(n.id));
  const ownedEmotes = EMOTES.filter((e) => hasAllAccess || ownedEmoteIds.has(e.id));

  const totalOwned =
    ownedSkins.length + ownedWallpapers.length + ownedNicks.length + ownedEmotes.length;

  const isSkinArchivedInShop = (s: NinjaSkinDef): boolean => {
    if (s.id === 'default' || s.gmOnly) return false;
    const pricing = resolveSkinPricing(s, skinPricing);
    if (s.active === false || !pricing.active) return true;
    if (pricing.currency === 'snowflakes' && !snowActive) return true;
    if (pricing.currency === 'event_tokens' && !seasonalActive) return true;
    return false;
  };

  const handleEquipSkin = async (skin: NinjaSkinDef) => {
    if (!profile) {
      onRequireLogin();
      return;
    }
    setBusyId(`skin:${skin.id}`);
    setFeedback(null);
    try {
      await equipNinjaSkin(profile, skin.id);
      onProfilePatched({ equippedSkin: skin.id });
      const msg = `Skin "${skin.name}" dipakai!`;
      setFeedback({ type: 'ok', text: msg });
      onToast?.(msg);
    } catch (e) {
      setFeedback({ type: 'err', text: e instanceof Error ? e.message : 'Gagal memakai skin.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleEquipWallpaper = async (wp: ProfileWallpaperDef) => {
    if (!profile) {
      onRequireLogin();
      return;
    }
    setBusyId(`wp:${wp.id}`);
    setFeedback(null);
    try {
      await equipProfileWallpaper(profile, wp.id);
      onProfilePatched({ equippedWallpaper: wp.id });
      const msg = `Wallpaper "${wp.name}" dipasang di profil!`;
      setFeedback({ type: 'ok', text: msg });
      onToast?.(msg);
    } catch (e) {
      setFeedback({
        type: 'err',
        text: e instanceof Error ? e.message : 'Gagal memasang wallpaper.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleEquipNick = async (nickId: string, name: string) => {
    if (!profile) {
      onRequireLogin();
      return;
    }
    setBusyId(`nick:${nickId}`);
    setFeedback(null);
    try {
      await equipNickStyle(profile, nickId);
      onProfilePatched({ equippedNickStyle: nickId });
      const msg = `Gaya nick "${name}" dipakai!`;
      setFeedback({ type: 'ok', text: msg });
      onToast?.(msg);
    } catch (e) {
      setFeedback({
        type: 'err',
        text: e instanceof Error ? e.message : 'Gagal memakai gaya nick.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090512]/88 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Katalog Inventori"
      onClick={onClose}
    >
      <div
        className="pixel-panel flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden bg-[#191029]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#d4a359] bg-[#24163b] px-4 py-3">
          <div>
            <h2 className="font-pixel text-xs sm:text-sm text-[#ffd43b]">
              🎒 INVENTORI
            </h2>
            <p className="mt-0.5 text-[11px] font-semibold text-[#cbb9d9]">
              Semua koleksi milikmu (termasuk item event & arsip yang sudah tidak di Shop) ·{' '}
              <span className="text-[#96f2d7]">{totalOwned} item</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn font-pixel shrink-0 cursor-pointer bg-[#362452] px-3 py-1.5 text-[9px] text-[#fff9e6]"
          >
            TUTUP
          </button>
        </div>

        {/* Category Tabs */}
        <div
          className="grid grid-cols-4 gap-1 border-b-2 border-[#34224f] bg-[#130c20] p-1"
          role="tablist"
        >
          {(
            [
              { id: 'skins', label: `SKIN (${ownedSkins.length})` },
              { id: 'wallpapers', label: `WALL (${ownedWallpapers.length})` },
              { id: 'nickstyles', label: `NICK (${ownedNicks.length})` },
              { id: 'emotes', label: `EMOTE (${ownedEmotes.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                setTab(t.id);
                setFeedback(null);
              }}
              className={`font-pixel cursor-pointer py-2 text-[8px] sm:text-[9px] transition-colors ${
                tab === t.id
                  ? 'bg-[#d93829] text-[#fff9e6]'
                  : 'text-[#cbb9d9] hover:bg-[#2a213d]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {!profile && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#34224f] bg-[#2a1d12] px-4 py-2 text-xs text-[#ffe066]">
            <span>Masuk akun untuk melihat semua koleksi pribadimu.</span>
            <button
              type="button"
              onClick={onRequireLogin}
              className="pixel-btn font-pixel cursor-pointer bg-[#ffd43b] px-2.5 py-1 text-[8px] text-[#140d21]"
            >
              MASUK
            </button>
          </div>
        )}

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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {/* SKINS */}
          {tab === 'skins' && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {ownedSkins.map((skin) => {
                const isEquipped = equippedSkin === skin.id;
                const archived = isSkinArchivedInShop(skin);
                const busy = busyId === `skin:${skin.id}`;
                return (
                  <div
                    key={skin.id}
                    className={`flex flex-col justify-between gap-2 border-2 p-2.5 ${
                      isEquipped
                        ? 'border-[#ffd43b] bg-[#2c2214]'
                        : 'border-[#402d5c] bg-[#1e1430]'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span
                          className="font-pixel text-[7px]"
                          style={{ color: skin.rarityColor }}
                        >
                          {skin.rarityLabel}
                        </span>
                        {archived && (
                          <span className="font-pixel border border-[#0d0814] bg-[#495057] px-1 py-0.5 text-[6px] text-[#f8f9fa]">
                            ARSIP
                          </span>
                        )}
                        {skin.gmOnly && (
                          <span className="font-pixel border border-[#0d0814] bg-[#ffd43b] px-1 py-0.5 text-[6px] text-[#140d21]">
                            GM
                          </span>
                        )}
                      </div>
                      <div className="my-1.5 flex items-center justify-center rounded border border-white/10 bg-[#120b1f] py-1">
                        <StaticSkinThumb skinId={skin.id} />
                      </div>
                      <p className="truncate text-center text-xs font-extrabold text-[#fff9e6]">
                        {skin.name}
                      </p>
                      {skin.yearBadge && (
                        <p className="text-center text-[10px] font-bold text-[#63e6be]">
                          Edisi {skin.yearBadge}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={busy || isEquipped}
                      onClick={() => void handleEquipSkin(skin)}
                      className={`pixel-btn font-pixel w-full py-1.5 text-[8px] ${
                        isEquipped
                          ? 'cursor-default bg-[#123326] text-[#8ce99a]'
                          : 'cursor-pointer bg-[#d93829] text-[#fff9e6] hover:bg-[#e84a3b]'
                      }`}
                    >
                      {busy ? '...' : isEquipped ? 'TERPAKAI' : 'PAKAI'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* WALLPAPERS */}
          {tab === 'wallpapers' && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ownedWallpapers.map((wp) => {
                const isEquipped = equippedWallpaper === wp.id;
                const archived = wp.id !== 'default' && !wp.gmOnly && wp.active === false;
                const busy = busyId === `wp:${wp.id}`;
                return (
                  <div
                    key={wp.id}
                    className={`flex flex-col justify-between gap-2 overflow-hidden border-2 p-2.5 ${
                      isEquipped
                        ? 'border-[#ffd43b] bg-[#2c2214]'
                        : 'border-[#402d5c] bg-[#1e1430]'
                    }`}
                  >
                    <div>
                      <div className="relative h-20 w-full overflow-hidden rounded border border-white/15 bg-[#120b1f]">
                        <ProfileWallpaperBackdrop wallpaper={wp} />
                        <div className="relative z-10 flex h-full flex-col justify-between p-2">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-pixel rounded bg-black/55 px-1.5 py-0.5 text-[7px] text-[#ffe066]">
                              {wp.rarity.toUpperCase()}
                            </span>
                            {archived && (
                              <span className="font-pixel rounded bg-[#495057]/90 px-1 py-0.5 text-[6px] text-white">
                                ARSIP
                              </span>
                            )}
                            {wp.gmOnly && (
                              <span className="font-pixel rounded bg-[#ffd43b] px-1 py-0.5 text-[6px] text-[#140d21]">
                                GM
                              </span>
                            )}
                          </div>
                          <span className="text-stroke-sm truncate text-xs font-extrabold text-white">
                            {wp.name}
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy || isEquipped}
                      onClick={() => void handleEquipWallpaper(wp)}
                      className={`pixel-btn font-pixel w-full py-1.5 text-[8px] ${
                        isEquipped
                          ? 'cursor-default bg-[#123326] text-[#8ce99a]'
                          : 'cursor-pointer bg-[#0ca678] text-[#082119]'
                      }`}
                    >
                      {busy ? '...' : isEquipped ? 'TERPAKAI' : 'PAKAI'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* NICK STYLES */}
          {tab === 'nickstyles' && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ownedNicks.map((ns) => {
                const isEquipped = equippedNickStyle === ns.id;
                const busy = busyId === `nick:${ns.id}`;
                return (
                  <div
                    key={ns.id}
                    className={`flex items-center justify-between gap-2 border-2 p-2.5 ${
                      isEquipped
                        ? 'border-[#ffd43b] bg-[#2c2214]'
                        : 'border-[#402d5c] bg-[#1e1430]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <StyledNickname
                        name={profile?.username || 'Shinobi'}
                        nickStyleId={ns.id}
                        isGameMaster={isGM}
                        className="font-pixel text-[10px]"
                        wingClassName="h-3.5 w-3.5"
                      />
                      <p className="mt-1 truncate text-[11px] font-bold text-[#cbb9d9]">
                        {ns.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy || isEquipped}
                      onClick={() => void handleEquipNick(ns.id, ns.name)}
                      className={`pixel-btn font-pixel shrink-0 px-3 py-1.5 text-[8px] ${
                        isEquipped
                          ? 'cursor-default bg-[#123326] text-[#8ce99a]'
                          : 'cursor-pointer bg-[#7950f2] text-white'
                      }`}
                    >
                      {busy ? '...' : isEquipped ? 'TERPAKAI' : 'PAKAI'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* EMOTES */}
          {tab === 'emotes' && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ownedEmotes.map((em) => (
                <div
                  key={em.id}
                  className="flex flex-col items-center justify-between gap-2 border-2 border-[#402d5c] bg-[#1e1430] p-2.5 text-center"
                >
                  <div>
                    <div className="text-2xl leading-none" aria-hidden="true">
                      {em.icon}
                    </div>
                    <p className="mt-1.5 text-xs font-extrabold text-[#fff9e6]">
                      {em.shortLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onPreviewEmote?.(em.id);
                      onClose();
                    }}
                    className="pixel-btn font-pixel w-full cursor-pointer bg-[#362452] py-1.5 text-[8px] text-[#ffe066]"
                  >
                    COBA
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
