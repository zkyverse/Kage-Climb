import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  Check,
  Crown,
  Gift,
  Image as ImageIcon,
  Loader2,
  Music,
  QrCode,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Trophy,
  Users,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { auth } from '../firebase';
import { BGM_TRACKS } from '../game/audio';
import {
  DEFAULT_BOT_CONFIG,
  DEFAULT_BOT_MAX_CLASSIC,
  DEFAULT_BOT_MAX_GUILD_LEVEL,
  DEFAULT_BOT_MAX_LEVEL,
  DEFAULT_BOT_MAX_TROPHIES,
  DEFAULT_BOT_MIN_RUSH_MS,
  MAX_BOT_COUNT,
  clampBotCount,
  clampBotMaxClassicScore,
  clampBotMaxGuildLevel,
  clampBotMaxLevel,
  clampBotMaxTrophies,
  clampBotMinRushTimeMs,
} from '../game/bots';
import {
  PresenceEntry,
  formatLastSeen,
  isPlayerOnline,
} from '../game/guild';
import { fetchPlayerInspectByUid } from '../services/playerInspectService';
import { subscribePresenceMap } from '../services/socialService';
import {
  GlobalEventsConfig,
  GuildMissionConfig,
  SEASONAL_THEME_META,
  SeasonalThemeId,
  formatRemainingDuration,
  getEffectiveSeasonalEvent,
  isGuildMissionActive,
  isSoulEventActive,
} from '../game/events';
import {
  DEFAULT_WEEKLY_MISSION,
  WEEKLY_MISSION_MAX_EXP,
  WEEKLY_MISSION_REWARD_ITEM_LABELS,
  WEEKLY_MISSION_TYPE_LABELS,
  WeeklyMissionRewardItemType,
  WeeklyMissionType,
  sanitizeWeeklyMissionConfig,
} from '../game/weeklyMission';
import { SpecialTitleId } from '../game/ranks';
import {
  SEASON_REWARD_SUMMARY_ROWS,
  getCurrentSeasonKey,
  getSeasonLabel,
  isSeasonResetDue,
} from '../game/seasons';
import {
  CURRENCY_LABELS,
  NinjaSkinDef,
  RARITY_META,
  ShopBundleDef,
  SkinCurrency,
  SkinPriceOverride,
  SkinRarity,
  getAllSkins,
  getCustomSkins,
  getEffectiveBundles,
  getNinjaSkin,
  isSkinLimitedOffer,
  registerCustomSkins,
  resolveBundlePricing,
  resolveSkinPricing,
} from '../game/skins';
import {
  CustomThemeBlueprint,
  applyCustomThemeToPalette,
  getPickupBadgeSymbol,
} from '../game/themeBlueprint';
import {
  BIOME_PALETTES,
  drawBranch,
  drawForestGround,
  drawNinjaSprite,
  drawRetroBackground,
  drawSeasonalAtmosphere,
  drawSeasonalPickup,
  drawTrunkSegment,
} from '../game/sprites';
import { EMOTES, formatRupiah, getEmoteDef } from '../game/emotes';
import { NICK_STYLES } from '../game/nickStyles';
import {
  PROFILE_WALLPAPERS,
  ProfileWallpaperCurrency,
  ProfileWallpaperDef,
  ProfileWallpaperMotif,
  ProfileWallpaperParticle,
  ProfileWallpaperRarity,
  VALID_WALLPAPER_MOTIFS,
  VALID_WALLPAPER_PARTICLES,
  WALLPAPER_MOTIF_LABELS,
  WALLPAPER_PARTICLE_LABELS,
  WALLPAPER_RARITY_META,
  buildWallpaperFromCustomTheme,
  getAllWallpapers,
} from '../game/wallpapers';
import {
  DEFAULT_STARS_CONFIG,
  clampIdrPerStar,
  clampStarsPrice,
  formatStars,
  resolveItemStarsPrice,
  sanitizeStarsConfig,
} from '../game/stars';
import { ProfileWallpaperBackdrop } from './ProfileWallpaperBackdrop';
import {
  BanRecord,
  CoGmRecord,
  GmGuildEditData,
  GmPlayerEditData,
  QrisOrderDoc,
  RedeemCodeDoc,
  SpecialTitleRecord,
  appointCoGmByNinjaId,
  approveQrisOrder,
  assignSpecialTitleByNinjaId,
  banPlayerByNinjaId,
  createRedeemCode,
  deleteCustomSkin,
  deleteCustomWallpaper,
  deleteRedeemCode,
  executeWeeklySeasonReset,
  gmCleanupOldRecords,
  gmDirectGiftItem,
  gmFindGuildForEdit,
  gmLoadPlayerForEdit,
  gmResetPlayerScoresByNinjaId,
  gmUpdateGuildStats,
  gmUpdatePlayerStats,
  lookupPlayerByNinjaId,
  rejectQrisOrder,
  revokeCoGm,
  revokeSpecialTitle,
  saveCustomSkin,
  saveCustomWallpaper,
  subscribeAllQrisOrders,
  subscribeBans,
  subscribeCoGms,
  subscribeRedeemCodes,
  subscribeSpecialTitles,
  toggleCustomSkinActive,
  toggleCustomWallpaperActive,
  unbanPlayer,
  updateGlobalEvents,
} from '../services/economyService';

type GmTab =
  | 'events'
  | 'skins'
  | 'wallpapers'
  | 'harga'
  | 'qris'
  | 'season'
  | 'ban'
  | 'titles'
  | 'cogm'
  | 'stats';

interface GmPanelModalProps {
  open: boolean;
  eventsConfig: GlobalEventsConfig;
  customSkins: NinjaSkinDef[];
  customWallpapers?: ProfileWallpaperDef[];
  isCoGmOnly?: boolean;
  actorUid?: string;
  onClose: () => void;
}

const SkinStudioPreview: React.FC<{ skin: NinjaSkinDef }> = ({ skin }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Temporarily render using direct palette/parts by drawing via custom skin override in preview
    let rafId = 0;
    const start = performance.now();
    const render = (now: number) => {
      const t = (now - start) / 1000;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(28, 76, 36, 6);
      ctx.save();
      ctx.scale(1.85, 1.85);
      // Draw sprite directly from global registry using skin.id if saved, else fallback preview
      drawNinjaSprite(ctx, 25, 28, 'left', 1, 1, 0, 'idle', false, t, skin.id);
      ctx.restore();
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [skin]);

  return (
    <canvas
      ref={canvasRef}
      width={92}
      height={92}
      className="mx-auto block rounded-xl border-2 border-[#ffd43b]/45 bg-[#140b24]"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

// Live animated preview of an AI-generated monthly theme using the real game renderers
const LiveThemePreviewCanvas: React.FC<{ theme: CustomThemeBlueprint }> = ({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      const palette = applyCustomThemeToPalette(BIOME_PALETTES.dusk, theme);
      const centerX = Math.round(w / 2);
      const trunkW = 28;
      const segH = 30;
      const baseY = h - 22;

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, w, h);
      drawRetroBackground(ctx, w, h, 0, t, palette, 'dusk', -10);
      for (let i = 0; i < 6; i++) {
        drawTrunkSegment(ctx, centerX, baseY - (i + 1) * segH, trunkW, segH, i, palette, i + 1);
      }
      drawForestGround(ctx, w, h, centerX, baseY, trunkW, palette, t, 'ai_custom', theme);
      drawBranch(ctx, centerX, baseY - 3 * segH, trunkW, segH, 'left', 'leafy', palette, t, 0, 'ai_custom', theme);
      drawBranch(ctx, centerX, baseY - 2 * segH, trunkW, segH, 'right', 'leafy', palette, t, 0, 'ai_custom', theme);
      if (theme.pickupEnabled) {
        drawSeasonalPickup(ctx, centerX + 34, baseY - 3 * segH + 14, t, 'ai_custom', theme);
        drawSeasonalPickup(ctx, centerX - 34, baseY - 2 * segH + 14, t, 'ai_custom', theme);
      }
      drawSeasonalAtmosphere(ctx, w, h, t, 'ai_custom', theme);
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      width={240}
      height={150}
      className="mx-auto block w-full max-w-[260px] rounded-xl border-2 border-fuchsia-300/45 bg-[#120c20]"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

// Dual-pose live preview: idle lobby stance + exact in-game tree-climbing trunk grip
const LiveDraftSkinPreview: React.FC<{ draft: NinjaSkinDef }> = ({ draft }) => {
  const idleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const clingCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const idleCanvas = idleCanvasRef.current;
    const clingCanvas = clingCanvasRef.current;
    if (!idleCanvas || !clingCanvas) return;
    const idleCtx = idleCanvas.getContext('2d');
    const clingCtx = clingCanvas.getContext('2d');
    if (!idleCtx || !clingCtx) return;

    let rafId = 0;
    const start = performance.now();
    const prev = getCustomSkins();
    registerCustomSkins([
      ...prev.filter((s) => s.id !== '__gm_draft__'),
      { ...draft, id: '__gm_draft__', active: true },
    ]);

    const TRUNK_W = 36;
    const PLAYER_OFFSET_X = 29;
    const SEG_H = 34;
    const palette = BIOME_PALETTES.dusk;

    const drawDraft = (now: number) => {
      const t = (now - start) / 1000;

      // 1. Pose Diam (Idle)
      idleCtx.imageSmoothingEnabled = false;
      idleCtx.clearRect(0, 0, idleCanvas.width, idleCanvas.height);
      idleCtx.fillStyle = 'rgba(0,0,0,0.35)';
      idleCtx.fillRect(28, 78, 40, 6);
      idleCtx.save();
      idleCtx.scale(1.9, 1.9);
      drawNinjaSprite(idleCtx, 25, 28, 'left', 1, 1, 0, 'idle', false, t, '__gm_draft__');
      idleCtx.restore();

      // 2. Pose Manjat Pohon (uses exact TRUNK_W & PLAYER_OFFSET_X from game engine)
      clingCtx.imageSmoothingEnabled = false;
      clingCtx.clearRect(0, 0, clingCanvas.width, clingCanvas.height);
      const grad = clingCtx.createLinearGradient(0, 0, 0, clingCanvas.height);
      grad.addColorStop(0, palette.skyTop);
      grad.addColorStop(1, palette.skyMid);
      clingCtx.fillStyle = grad;
      clingCtx.fillRect(0, 0, clingCanvas.width, clingCanvas.height);

      clingCtx.save();
      clingCtx.scale(1.25, 1.25);
      const centerX = 59;
      for (let i = 0; i < 4; i++) {
        drawTrunkSegment(clingCtx, centerX, -12 + i * SEG_H, TRUNK_W, SEG_H, i, palette, i + 1);
      }
      drawNinjaSprite(
        clingCtx,
        centerX - PLAYER_OFFSET_X,
        40,
        'left',
        1,
        1,
        0,
        'cling',
        false,
        t,
        '__gm_draft__'
      );
      clingCtx.restore();

      rafId = requestAnimationFrame(drawDraft);
    };

    rafId = requestAnimationFrame(drawDraft);
    return () => {
      cancelAnimationFrame(rafId);
      registerCustomSkins(prev);
    };
  }, [draft]);

  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="rounded-xl border border-[#ffd43b]/45 bg-[#140b24] p-1.5 text-center">
        <canvas
          ref={idleCanvasRef}
          width={96}
          height={96}
          className="mx-auto block rounded-lg"
          style={{ imageRendering: 'pixelated' }}
        />
        <span className="mt-1 block font-pixel text-[8px] text-[#ffe066]">POSE DIAM</span>
      </div>
      <div className="rounded-xl border border-emerald-400/50 bg-[#140b24] p-1.5 text-center">
        <canvas
          ref={clingCanvasRef}
          width={112}
          height={96}
          className="mx-auto block rounded-lg"
          style={{ imageRendering: 'pixelated' }}
        />
        <span className="mt-1 block font-pixel text-[8px] text-emerald-300">MANJAT POHON</span>
      </div>
    </div>
  );
};

export const GmPanelModal: React.FC<GmPanelModalProps> = ({
  open,
  eventsConfig,
  customSkins,
  customWallpapers = [],
  isCoGmOnly = false,
  actorUid = '',
  onClose,
}) => {
  const [tab, setTab] = useState<GmTab>('events');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Events state
  const [raidMult, setRaidMult] = useState<3 | 4 | 5>(eventsConfig.coinRaidMultiplier ?? 4);
  const [eventHours, setEventHours] = useState<number>(1);
  const [seasonalTheme, setSeasonalTheme] = useState<SeasonalThemeId>(
    eventsConfig.seasonalEvent?.theme ?? 'ketupat'
  );
  const [seasonalTitle, setSeasonalTitle] = useState(
    eventsConfig.seasonalEvent?.title ?? 'Event Lebaran'
  );
  const [seasonalToken, setSeasonalToken] = useState(
    eventsConfig.seasonalEvent?.tokenName ?? 'Ketupat'
  );
  const [confirmResetSnow, setConfirmResetSnow] = useState(false);
  const [bannerText, setBannerText] = useState(eventsConfig.broadcastBanner?.text ?? '');
  const [botEnabled, setBotEnabled] = useState<boolean>(
    Boolean(eventsConfig.botConfig?.enabled)
  );
  const [botCount, setBotCount] = useState<number>(
    clampBotCount(eventsConfig.botConfig?.count ?? DEFAULT_BOT_CONFIG.count)
  );
  const [botMaxClassic, setBotMaxClassic] = useState<number>(
    clampBotMaxClassicScore(eventsConfig.botConfig?.maxClassicScore ?? DEFAULT_BOT_MAX_CLASSIC)
  );
  const [botMinRushSec, setBotMinRushSec] = useState<number>(
    Number(
      (clampBotMinRushTimeMs(eventsConfig.botConfig?.minRushTimeMs ?? DEFAULT_BOT_MIN_RUSH_MS) / 1000).toFixed(2)
    )
  );
  const [botMaxLevel, setBotMaxLevel] = useState<number>(
    clampBotMaxLevel(eventsConfig.botConfig?.maxLevel ?? DEFAULT_BOT_MAX_LEVEL)
  );
  const [botMaxTrophies, setBotMaxTrophies] = useState<number>(
    clampBotMaxTrophies(eventsConfig.botConfig?.maxTrophies ?? DEFAULT_BOT_MAX_TROPHIES)
  );
  const [botMaxGuildLevel, setBotMaxGuildLevel] = useState<number>(
    clampBotMaxGuildLevel(eventsConfig.botConfig?.maxGuildLevel ?? DEFAULT_BOT_MAX_GUILD_LEVEL)
  );

  useEffect(() => {
    setBotEnabled(Boolean(eventsConfig.botConfig?.enabled));
    setBotCount(clampBotCount(eventsConfig.botConfig?.count ?? DEFAULT_BOT_CONFIG.count));
    setBotMaxClassic(
      clampBotMaxClassicScore(eventsConfig.botConfig?.maxClassicScore ?? DEFAULT_BOT_MAX_CLASSIC)
    );
    setBotMinRushSec(
      Number(
        (clampBotMinRushTimeMs(eventsConfig.botConfig?.minRushTimeMs ?? DEFAULT_BOT_MIN_RUSH_MS) / 1000).toFixed(2)
      )
    );
    setBotMaxLevel(clampBotMaxLevel(eventsConfig.botConfig?.maxLevel ?? DEFAULT_BOT_MAX_LEVEL));
    setBotMaxTrophies(
      clampBotMaxTrophies(eventsConfig.botConfig?.maxTrophies ?? DEFAULT_BOT_MAX_TROPHIES)
    );
    setBotMaxGuildLevel(
      clampBotMaxGuildLevel(eventsConfig.botConfig?.maxGuildLevel ?? DEFAULT_BOT_MAX_GUILD_LEVEL)
    );
  }, [
    eventsConfig.botConfig?.enabled,
    eventsConfig.botConfig?.count,
    eventsConfig.botConfig?.maxClassicScore,
    eventsConfig.botConfig?.minRushTimeMs,
    eventsConfig.botConfig?.maxLevel,
    eventsConfig.botConfig?.maxTrophies,
    eventsConfig.botConfig?.maxGuildLevel,
  ]);

  // Real player activity overview (presence collection + cached usernames)
  const [gmPresenceMap, setGmPresenceMap] = useState<Record<string, PresenceEntry>>({});
  const [gmTotalPlayers, setGmTotalPlayers] = useState(0);
  const [gmPresenceNames, setGmPresenceNames] = useState<Record<string, string>>({});
  const fetchedPresenceUidsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!open || isCoGmOnly) return;
    const unsub = subscribePresenceMap((map, total) => {
      setGmPresenceMap(map);
      setGmTotalPlayers(total);
      const topRecent = Object.entries(map)
        .sort((a, b) => b[1].lastSeenAtMs - a[1].lastSeenAtMs)
        .slice(0, 35);
      for (const [uid] of topRecent) {
        if (fetchedPresenceUidsRef.current.has(uid)) continue;
        fetchedPresenceUidsRef.current.add(uid);
        void fetchPlayerInspectByUid(uid)
          .then((info) => {
            if (info?.username) {
              setGmPresenceNames((prev) =>
                prev[uid] === info.username ? prev : { ...prev, [uid]: info.username }
              );
            }
          })
          .catch(() => undefined);
      }
    });
    return unsub;
  }, [open, isCoGmOnly]);

  // Guild mission form state
  const [missionTitle, setMissionTitle] = useState(
    eventsConfig.guildMission?.title ?? 'Misi Panjat 5.000m'
  );
  const [missionTarget, setMissionTarget] = useState<number>(
    eventsConfig.guildMission?.targetMeters ?? 5000
  );
  const [missionCoins, setMissionCoins] = useState<number>(
    eventsConfig.guildMission?.rewardCoins ?? 300
  );
  const [missionCrystals, setMissionCrystals] = useState<number>(
    eventsConfig.guildMission?.rewardCrystals ?? 10
  );
  const [missionGuildExp, setMissionGuildExp] = useState<number>(
    eventsConfig.guildMission?.rewardGuildExp ?? 200
  );

  // Weekly Mission (reset Friday 15:00 WIB) editor state (GM Utama only)
  const initialWm = sanitizeWeeklyMissionConfig(
    eventsConfig.weeklyMission ?? DEFAULT_WEEKLY_MISSION
  );
  const [wmEnabled, setWmEnabled] = useState<boolean>(initialWm.enabled);
  const [wmTitle, setWmTitle] = useState<string>(initialWm.title);
  const [wmType, setWmType] = useState<WeeklyMissionType>(initialWm.type);
  const [wmTarget, setWmTarget] = useState<number>(initialWm.targetValue);
  const [wmRewardExp, setWmRewardExp] = useState<number>(initialWm.rewardExp);
  const [wmRewardSouls, setWmRewardSouls] = useState<number>(initialWm.rewardSouls);
  const [wmItemType, setWmItemType] = useState<WeeklyMissionRewardItemType>(initialWm.rewardItemType);
  const [wmItemId, setWmItemId] = useState<string>(initialWm.rewardItemId ?? '');

  // Direct GM Gift (supports archived/warehouse skins like Santa Rusa & wallpapers)
  const [gmGiftNinjaId, setGmGiftNinjaId] = useState('');
  const [gmGiftType, setGmGiftType] = useState<'skin' | 'wallpaper' | 'nick_style' | 'emote'>('skin');
  const [gmGiftItemId, setGmGiftItemId] = useState('natal2026');
  const [cleanupSummary, setCleanupSummary] = useState<string | null>(null);

  // Pure AI Skin Generator state (no legacy Studio presets/dropdowns)
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<NinjaSkinDef | null>(null);

  // AI Monthly Theme & Event Generator state
  const [themePrompt, setThemePrompt] = useState('');
  const [themeWantPickup, setThemeWantPickup] = useState<boolean>(true);
  const [themeGenerating, setThemeGenerating] = useState(false);
  const [themeError, setThemeError] = useState<string | null>(null);
  const [themeDraft, setThemeDraft] = useState<CustomThemeBlueprint | null>(null);

  // Live GM / Co-GM subscriptions
  const [qrisOrders, setQrisOrders] = useState<QrisOrderDoc[]>([]);
  const [redeemCodes, setRedeemCodes] = useState<RedeemCodeDoc[]>([]);
  const [bans, setBans] = useState<BanRecord[]>([]);
  const [titles, setTitles] = useState<SpecialTitleRecord[]>([]);
  const [coGms, setCoGms] = useState<CoGmRecord[]>([]);

  // Form states
  const [newCode, setNewCode] = useState('KAGE2026');
  const [codeCoins, setCodeCoins] = useState(50);
  const [codeCrystals, setCodeCrystals] = useState(5);
  const [codeSnow, setCodeSnow] = useState(0);
  const [codeSouls, setCodeSouls] = useState(0);
  const [codeTokens, setCodeTokens] = useState(0);
  const [codeSkinId, setCodeSkinId] = useState('');

  const [banId, setBanId] = useState('');
  const [banReason, setBanReason] = useState('Melanggar aturan / cheat');
  const [banHours, setBanHours] = useState<number>(isCoGmOnly ? 24 : 0); // Co-GM max 24h
  const [resetScoreId, setResetScoreId] = useState('');

  const [titleTargetId, setTitleTargetId] = useState('');
  const [titleType, setTitleType] = useState<SpecialTitleId>('vip');

  const [coGmTargetId, setCoGmTargetId] = useState('');

  // GM Direct Stats Editor state (Player & Guild — no Firebase Console needed!)
  const [editPlayerQuery, setEditPlayerQuery] = useState('');
  const [editPlayerData, setEditPlayerData] = useState<GmPlayerEditData | null>(null);
  const [editTrophies, setEditTrophies] = useState('0');
  const [editLevel, setEditLevel] = useState('1');
  const [editClassicScore, setEditClassicScore] = useState('');
  const [editRushSec, setEditRushSec] = useState('');

  const [editGuildQuery, setEditGuildQuery] = useState('');
  const [editGuildData, setEditGuildData] = useState<GmGuildEditData | null>(null);
  const [editGuildLevel, setEditGuildLevel] = useState('1');
  const [editGuildWins, setEditGuildWins] = useState('0');
  const [editGuildLosses, setEditGuildLosses] = useState('0');

  // Dynamic Pricing & Bundles Editor state (Owner GM Utama Only)
  const [priceDrafts, setPriceDrafts] = useState<Record<string, SkinPriceOverride>>({});
  const [bundlesDraft, setBundlesDraft] = useState<ShopBundleDef[]>([]);
  const [bundleFormId, setBundleFormId] = useState<string>('');
  const [bundleFormName, setBundleFormName] = useState<string>('');
  const [bundleFormSkin, setBundleFormSkin] = useState<string>('iblis_merah');
  const [bundleFormEmote, setBundleFormEmote] = useState<string>('taunt_laugh');
  const [bundleFormOrig, setBundleFormOrig] = useState<number>(22000);
  const [bundleFormFinal, setBundleFormFinal] = useState<number>(10000);
  const [bundleFormBadge, setBundleFormBadge] = useState<string>('BEST DEAL');

  // Limited Offer (Penawaran Terbatas) Editor state
  const [limSkinId, setLimSkinId] = useState<string>('iblis_merah');
  const [limBadge, setLimBadge] = useState<string>('LIMITED');
  const [limSubtitle, setLimSubtitle] = useState<string>('');
  const [limPrice, setLimPrice] = useState<number>(15000);
  const [limDiscEnabled, setLimDiscEnabled] = useState<boolean>(false);
  const [limDiscPrice, setLimDiscPrice] = useState<string>('');
  const [limEditing, setLimEditing] = useState<boolean>(false);

  // Telegram Stars Pricing Editor state (Owner GM Utama Only)
  const [starsEnabledDraft, setStarsEnabledDraft] = useState<boolean>(true);
  const [starsRateDraft, setStarsRateDraft] = useState<string>('300');
  const [starsEmoteDraft, setStarsEmoteDraft] = useState<Record<string, string>>({});
  const [starsNickDraft, setStarsNickDraft] = useState<Record<string, string>>({});
  const [starsWallpaperDraft, setStarsWallpaperDraft] = useState<Record<string, string>>({});
  const [starsSkinDraft, setStarsSkinDraft] = useState<Record<string, string>>({});
  const [starsBundleDraft, setStarsBundleDraft] = useState<Record<string, string>>({});

  // Profile Wallpaper AI Studio state (Owner GM Utama Only)
  const [wpPrompt, setWpPrompt] = useState<string>('');
  const [wpGenerating, setWpGenerating] = useState<boolean>(false);
  const [wpError, setWpError] = useState<string | null>(null);
  const [wpDraft, setWpDraft] = useState<ProfileWallpaperDef | null>(null);

  useEffect(() => {
    if (!open) return;
    setPriceDrafts(eventsConfig.skinPricing ? { ...eventsConfig.skinPricing } : {});
    setBundlesDraft(getEffectiveBundles(eventsConfig.shopBundles, true));
    const sc = sanitizeStarsConfig(eventsConfig.starsConfig ?? DEFAULT_STARS_CONFIG);
    setStarsEnabledDraft(sc.enabled);
    setStarsRateDraft(String(sc.idrPerStar));
    const emMap: Record<string, string> = {};
    for (const [k, v] of Object.entries(sc.emotePrices)) emMap[k] = String(v);
    setStarsEmoteDraft(emMap);
    const nsMap: Record<string, string> = {};
    for (const [k, v] of Object.entries(sc.nickStylePrices)) nsMap[k] = String(v);
    setStarsNickDraft(nsMap);
    const wpMap: Record<string, string> = {};
    for (const [k, v] of Object.entries(sc.wallpaperPrices ?? {})) wpMap[k] = String(v);
    setStarsWallpaperDraft(wpMap);
    const skMap: Record<string, string> = {};
    if (eventsConfig.skinPricing) {
      for (const [k, v] of Object.entries(eventsConfig.skinPricing)) {
        if (typeof v?.priceStars === 'number' && v.priceStars >= 1) {
          skMap[k] = String(Math.floor(v.priceStars));
        }
      }
    }
    setStarsSkinDraft(skMap);
    const bnMap: Record<string, string> = {};
    for (const b of getEffectiveBundles(eventsConfig.shopBundles, true)) {
      if (typeof b.priceStars === 'number' && b.priceStars >= 1) {
        bnMap[b.id] = String(Math.floor(b.priceStars));
      }
    }
    setStarsBundleDraft(bnMap);
  }, [open, eventsConfig.skinPricing, eventsConfig.shopBundles, eventsConfig.starsConfig]);

  useEffect(() => {
    if (isCoGmOnly) {
      setBanHours((prev) => (prev <= 0 || prev > 24 ? 24 : prev));
      if (tab !== 'events' && tab !== 'qris' && tab !== 'ban') {
        setTab('events');
      }
    }
  }, [isCoGmOnly, tab]);

  useEffect(() => {
    if (!open) return;
    const unsubs = [
      subscribeAllQrisOrders(setQrisOrders),
      subscribeBans(setBans),
    ];
    if (!isCoGmOnly) {
      unsubs.push(
        subscribeRedeemCodes(setRedeemCodes),
        subscribeSpecialTitles(setTitles),
        subscribeCoGms(setCoGms)
      );
    }
    return () => unsubs.forEach((u) => u());
  }, [open, isCoGmOnly]);

  if (!open) return null;

  const pendingQrisCount = qrisOrders.filter((o) => o.status === 'pending').length;
  const resetDue = isSeasonResetDue(Date.now(), eventsConfig.lastResetSeasonKey);
  const seasonLabel = getSeasonLabel(Date.now());
  const seasonKey = getCurrentSeasonKey(Date.now());

  const flash = (type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
    window.setTimeout(() => setStatusMsg(null), 4000);
  };

  const handleToggleRaid = async (enable: boolean, manual = false) => {
    setBusy(true);
    try {
      await updateGlobalEvents(
        {
          ...eventsConfig,
          coinRainEnabled: enable,
          coinRaidMultiplier: raidMult,
          coinRainUntilMs: enable && !manual ? Date.now() + eventHours * 3600 * 1000 : null,
        },
        { asCoGm: isCoGmOnly }
      );
      flash('ok', enable ? `Coin Raid ${raidMult}× diaktifkan!` : 'Coin Raid dimatikan.');
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal memperbarui event.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSoul = async (enable: boolean, manual = false) => {
    setBusy(true);
    try {
      await updateGlobalEvents(
        {
          ...eventsConfig,
          soulEnabled: enable,
          soulUntilMs: enable && !manual ? Date.now() + eventHours * 3600 * 1000 : null,
        },
        { asCoGm: isCoGmOnly }
      );
      flash('ok', enable ? 'Event Soul diaktifkan!' : 'Event Soul dimatikan.');
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal memperbarui Event Soul.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSeasonalEvent = async (enable: boolean) => {
    const activeEnable = enable && seasonalTheme !== 'none';
    const isSnow = activeEnable && seasonalTheme === 'snow';
    setBusy(true);
    try {
      await updateGlobalEvents(
        {
          ...eventsConfig,
          snowEnabled: isSnow,
          snowUntilMs: null,
          seasonalEvent: activeEnable
            ? {
                active: true,
                theme: seasonalTheme,
                title: seasonalTitle.trim() || SEASONAL_THEME_META[seasonalTheme].label,
                tokenName: seasonalToken.trim() || SEASONAL_THEME_META[seasonalTheme].tokenDefault,
                untilMs: null,
              }
            : null,
        },
        { asCoGm: isCoGmOnly }
      );
      flash(
        'ok',
        activeEnable
          ? `Event ${seasonalTitle.trim() || SEASONAL_THEME_META[seasonalTheme].label} aktif!`
          : 'Event musiman dimatikan.'
      );
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal menyimpan event musiman.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateAiTheme = async (customPrompt?: string) => {
    const promptText = (customPrompt ?? themePrompt).trim();
    if (promptText.length < 3) {
      setThemeError('Tulis ide tema minimal 3 karakter dulu ya.');
      return;
    }
    setThemeError(null);
    setThemeGenerating(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        setThemeError('Sesi login GM Utama belum aktif. Silakan login ulang.');
        return;
      }
      const res = await fetch('/api/generate-theme', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ prompt: promptText, pickupEnabled: themeWantPickup }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        theme?: CustomThemeBlueprint;
        error?: string;
      };
      if (!res.ok || !data.theme) {
        setThemeError(data.error || 'Gagal merancang tema dengan AI.');
        return;
      }
      setThemeDraft(data.theme);
      flash('ok', `Tema "${data.theme.title}" siap dicek! Klik Aktifkan Tema bila sudah cocok.`);
    } catch {
      setThemeError('Tidak dapat terhubung ke server AI. Pastikan server berjalan dan coba lagi.');
    } finally {
      setThemeGenerating(false);
    }
  };

  const handleActivateAiTheme = async (themeToActivate: CustomThemeBlueprint) => {
    setBusy(true);
    try {
      await updateGlobalEvents(
        {
          ...eventsConfig,
          snowEnabled: false,
          snowUntilMs: null,
          seasonalEvent: {
            active: true,
            theme: 'ai_custom',
            title: themeToActivate.title.trim() || 'Event Spesial',
            tokenName: themeToActivate.tokenName.trim() || 'Token',
            untilMs: null,
            customTheme: themeToActivate,
          },
        },
        { asCoGm: isCoGmOnly }
      );
      setThemeDraft(null);
      setSeasonalTheme('ai_custom');
      setSeasonalTitle(themeToActivate.title);
      setSeasonalToken(themeToActivate.tokenName);
      flash('ok', `Tema "${themeToActivate.title}" langsung aktif untuk semua pemain!`);
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal mengaktifkan tema AI.');
    } finally {
      setBusy(false);
    }
  };

  const handleClearSeasonalTheme = async () => {
    setBusy(true);
    try {
      await updateGlobalEvents(
        {
          ...eventsConfig,
          snowEnabled: false,
          snowUntilMs: null,
          seasonalEvent: null,
        },
        { asCoGm: isCoGmOnly }
      );
      setThemeDraft(null);
      setSeasonalTheme('none');
      flash('ok', 'Tema event dihapus & tampilan kembali normal!');
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal menghapus tema event.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetAllSnowflakes = async () => {
    if (isCoGmOnly) return;
    const nextEpoch = Math.max(0, Math.floor(Number(eventsConfig.snowResetEpoch ?? 0)) || 0) + 1;
    setBusy(true);
    try {
      await updateGlobalEvents({
        ...eventsConfig,
        snowResetEpoch: nextEpoch,
      });
      setConfirmResetSnow(false);
      flash(
        'ok',
        `Reset keping salju aktif (Periode #${nextEpoch})! Semua pemain otomatis kembali ke 0 saat membuka game.`
      );
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal mereset keping salju.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBanner = async (clear = false) => {
    setBusy(true);
    try {
      await updateGlobalEvents(
        {
          ...eventsConfig,
          broadcastBanner: clear || !bannerText.trim()
            ? null
            : { text: bannerText.trim().slice(0, 140), untilMs: Date.now() + 24 * 3600 * 1000 },
        },
        { asCoGm: isCoGmOnly }
      );
      flash('ok', clear ? 'Banner siaran dihapus.' : 'Banner siaran aktif di lobi!');
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal menyimpan banner.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGuildMission = async (enable: boolean) => {
    setBusy(true);
    try {
      const nextMission: GuildMissionConfig | null = enable
        ? {
            id: `gm_${Date.now()}`,
            active: true,
            title: missionTitle.trim().slice(0, 60) || 'Misi Panjat Bersama',
            targetMeters: Math.max(100, Math.min(1_000_000, Math.floor(missionTarget) || 5000)),
            rewardCoins: Math.max(0, Math.min(10_000, Math.floor(missionCoins) || 0)),
            rewardCrystals: Math.max(0, Math.min(500, Math.floor(missionCrystals) || 0)),
            rewardGuildExp: Math.max(0, Math.min(500, Math.floor(missionGuildExp) || 0)),
            untilMs: null,
          }
        : null;
      await updateGlobalEvents(
        {
          ...eventsConfig,
          guildMission: nextMission,
        },
        { asCoGm: isCoGmOnly }
      );
      flash(
        'ok',
        enable
          ? `Misi Guild "${nextMission!.title}" dimulai!`
          : 'Misi Guild Bareng dimatikan.'
      );
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal mengatur misi guild.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveWeeklyMission = async () => {
    if (isCoGmOnly) return;
    setBusy(true);
    try {
      const nextWm = sanitizeWeeklyMissionConfig({
        enabled: wmEnabled,
        title: wmTitle,
        type: wmType,
        targetValue: wmTarget,
        rewardExp: wmRewardExp,
        rewardSouls: wmRewardSouls,
        rewardItemType: wmItemType,
        rewardItemId: wmItemType === 'none' ? null : wmItemId || null,
      });
      await updateGlobalEvents({
        ...eventsConfig,
        weeklyMission: nextWm,
      });
      setWmTitle(nextWm.title);
      setWmTarget(nextWm.targetValue);
      setWmRewardExp(nextWm.rewardExp);
      setWmRewardSouls(nextWm.rewardSouls);
      setWmItemType(nextWm.rewardItemType);
      setWmItemId(nextWm.rewardItemId ?? '');
      flash(
        'ok',
        nextWm.enabled
          ? `Misi Mingguan "${nextWm.title}" disimpan! (Update tiap Jumat 15:00 WIB)`
          : 'Misi Mingguan dinonaktifkan.'
      );
    } catch (e) {
      const raw = e instanceof Error ? e.message : '';
      if (/permission|insufficient/i.test(raw)) {
        flash(
          'err',
          'Izin Firestore ditolak (missing permission). Pastikan firestore.rules terbaru yang sudah berisi weeklyMission sudah di-Publish di Firebase Console.'
        );
      } else {
        flash('err', raw || 'Gagal menyimpan Misi Mingguan.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateAiSkin = async (customPrompt?: string) => {
    const promptText = (customPrompt ?? aiPrompt).trim();
    if (promptText.length < 3) {
      setAiError('Tulis deskripsi skin minimal 3 karakter dulu ya.');
      return;
    }
    setAiError(null);
    setAiGenerating(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        setAiError('Sesi login GM Utama belum aktif. Silakan login ulang.');
        return;
      }
      const res = await fetch('/api/generate-skin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ prompt: promptText }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        skin?: NinjaSkinDef;
        error?: string;
      };
      if (!res.ok || !data.skin) {
        setAiError(data.error || 'Gagal membuat desain skin dengan AI.');
        return;
      }
      setAiDraft({ ...data.skin, isCustom: true, active: false });
      flash('ok', `Desain baru "${data.skin.name}" siap dicek! Tinjau pose diam & manjat sebelum ACC.`);
    } catch {
      setAiError('Tidak dapat terhubung ke server AI. Pastikan server berjalan dan coba lagi.');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleDiscardAiDraft = () => {
    setAiDraft(null);
    setAiError(null);
  };

  const handlePublishSkin = async (publishToShop: boolean) => {
    if (!aiDraft) return;
    if (!aiDraft.name.trim()) {
      flash('err', 'Isi nama skin terlebih dahulu.');
      return;
    }
    setBusy(true);
    try {
      const slug =
        aiDraft.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 28) || 'skin';
      const uniqueId = `${slug}_${Date.now().toString(36).slice(-4)}`;
      await saveCustomSkin({ ...aiDraft, id: uniqueId, active: publishToShop });
      const savedName = aiDraft.name;
      setAiDraft(null);
      setAiPrompt('');
      flash(
        'ok',
        publishToShop
          ? `Skin "${savedName}" di-ACC & diterbitkan ke Toko!`
          : `Skin "${savedName}" di-ACC & disimpan di Gudang Eksklusif!`
      );
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal menyimpan skin.');
    } finally {
      setBusy(false);
    }
  };

  const handleSeasonReset = async () => {
    setBusy(true);
    try {
      const res = await executeWeeklySeasonReset(eventsConfig);
      flash(
        'ok',
        `Reset ${res.seasonLabel} selesai! (${res.classicCount} Klasik & ${res.rushCount} Kilat dikirim hadiah)`
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal reset musim.';
      if (/permission|insufficient/i.test(msg)) {
        const stageMatch = msg.match(/^\[([^\]]+)\]/);
        const stageHint = stageMatch ? ` (${stageMatch[1]})` : '';
        flash(
          'err',
          `Izin Firestore ditolak${stageHint}. Pastikan login memakai email GM Utama (Gmail) & firestore.rules terbaru sudah di-Publish di Firebase Console.`
        );
      } else {
        flash('err', msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateAiWallpaper = async (customPrompt?: string) => {
    const promptText = (customPrompt ?? wpPrompt).trim();
    if (promptText.length < 3) {
      setWpError('Tulis deskripsi wallpaper minimal 3 karakter dulu ya.');
      return;
    }
    setWpError(null);
    setWpGenerating(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        setWpError('Sesi login GM Utama belum aktif. Silakan login ulang.');
        return;
      }
      const res = await fetch('/api/generate-wallpaper', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ prompt: promptText }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        wallpaper?: ProfileWallpaperDef;
        error?: string;
      };
      if (!res.ok || !data.wallpaper) {
        setWpError(data.error || 'Gagal membuat wallpaper dengan AI.');
        return;
      }
      setWpDraft({ ...data.wallpaper, isCustom: true, active: true });
      flash('ok', `Wallpaper "${data.wallpaper.name}" siap dicek! Atur harga/Soul lalu simpan.`);
    } catch {
      setWpError('Tidak dapat terhubung ke server AI. Pastikan server berjalan lalu coba lagi.');
    } finally {
      setWpGenerating(false);
    }
  };

  const handleConvertThemeToWallpaper = (theme: CustomThemeBlueprint) => {
    const converted = buildWallpaperFromCustomTheme(theme);
    setWpDraft({ ...converted, isCustom: true, active: true });
    setWpError(null);
    setTab('wallpapers');
    flash('ok', `Tema "${theme.title}" diubah jadi draft wallpaper profil! Cek & simpan di tab Wallpaper.`);
  };

  const handleSaveWallpaperDraft = async (publishToShop: boolean) => {
    if (!wpDraft) return;
    if (!wpDraft.name.trim()) {
      flash('err', 'Isi nama wallpaper terlebih dahulu.');
      return;
    }
    setBusy(true);
    try {
      const saved = await saveCustomWallpaper({
        ...wpDraft,
        active: publishToShop,
        isCustom: true,
      });
      setWpDraft(null);
      setWpPrompt('');
      flash(
        'ok',
        publishToShop
          ? `Wallpaper "${saved.name}" dirilis ke Toko!`
          : `Wallpaper "${saved.name}" disimpan ke Gudang.`
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal menyimpan wallpaper.';
      flash(
        'err',
        /permission|insufficient/i.test(msg)
          ? 'Izin Firestore ditolak. Pastikan firestore.rules terbaru (yang sudah berisi custom_wallpapers) sudah di-Publish di Firebase Console.'
          : msg
      );
    } finally {
      setBusy(false);
    }
  };

  const allTabs: Array<{
    id: GmTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    ownerOnly?: boolean;
  }> = [
    { id: 'events', label: 'Event', icon: <Zap className="h-3.5 w-3.5" /> },
    { id: 'skins', label: 'AI Skin', icon: <Wand2 className="h-3.5 w-3.5" />, ownerOnly: true },
    { id: 'wallpapers', label: 'Wallpaper', icon: <ImageIcon className="h-3.5 w-3.5" />, ownerOnly: true },
    { id: 'harga', label: 'Harga', icon: <Tag className="h-3.5 w-3.5" />, ownerOnly: true },
    {
      id: 'qris',
      label: 'QRIS',
      icon: <QrCode className="h-3.5 w-3.5" />,
      badge: pendingQrisCount > 0 ? pendingQrisCount : undefined,
    },
    { id: 'season', label: 'Musim', icon: <Trophy className="h-3.5 w-3.5" />, ownerOnly: true },
    { id: 'ban', label: 'Ban', icon: <Ban className="h-3.5 w-3.5" /> },
    { id: 'titles', label: 'Gelar', icon: <Crown className="h-3.5 w-3.5" />, ownerOnly: true },
    { id: 'stats', label: 'Edit', icon: <SlidersHorizontal className="h-3.5 w-3.5" />, ownerOnly: true },
    {
      id: 'cogm',
      label: 'Executive',
      icon: <Shield className="h-3.5 w-3.5" />,
      badge: coGms.length > 0 ? coGms.length : undefined,
      ownerOnly: true,
    },
  ];
  const tabs = isCoGmOnly ? allTabs.filter((t) => !t.ownerOnly) : allTabs;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-2.5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border-2 bg-[#160b24] ${
          isCoGmOnly
            ? 'border-[#74c0fc]/75 shadow-[0_0_45px_rgba(77,171,247,0.22)]'
            : 'border-[#ffd43b]/75 shadow-[0_0_45px_rgba(255,212,59,0.22)]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex shrink-0 items-center justify-between border-b px-4 py-3 ${
            isCoGmOnly
              ? 'border-[#74c0fc]/30 bg-gradient-to-r from-[#132946] to-[#191233]'
              : 'border-[#ffd43b]/30 bg-gradient-to-r from-[#2e1435] to-[#1d0f31]'
          }`}
        >
          <div className="flex items-center gap-2">
            {isCoGmOnly ? (
              <Shield className="h-4 w-4 text-[#74c0fc]" />
            ) : (
              <Crown className="h-4 w-4 text-[#ffd43b]" />
            )}
            <span
              className={`font-pixel text-[10px] tracking-wider ${
                isCoGmOnly ? 'text-[#d0ebff]' : 'text-[#fff3bf]'
              }`}
            >
              {isCoGmOnly ? 'PANEL EXECUTIVE' : 'PANEL GAME MASTER'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20"
            aria-label={isCoGmOnly ? 'Tutup Panel Executive' : 'Tutup Panel GM'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          className={`grid shrink-0 gap-1 border-b border-white/10 bg-[#120820] p-1.5 ${
            isCoGmOnly ? 'grid-cols-3' : 'grid-cols-5'
          }`}
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[9px] font-bold transition ${
                tab === t.id
                  ? isCoGmOnly
                    ? 'bg-[#339af0]/20 text-[#a5d8ff] ring-1 ring-[#74c0fc]/60'
                    : 'bg-[#ffd43b]/20 text-[#ffd43b] ring-1 ring-[#ffd43b]/60'
                  : 'text-[#b8a5cc] hover:bg-white/5 hover:text-white'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.badge && (
                <span className="absolute right-1 top-0.5 rounded-full bg-red-500 px-1 text-[8px] text-white">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {statusMsg && (
          <div
            className={`shrink-0 border-b px-3 py-2 text-center text-xs font-semibold ${
              statusMsg.type === 'ok'
                ? 'border-emerald-400/30 bg-emerald-950/70 text-emerald-200'
                : 'border-red-400/30 bg-red-950/70 text-red-200'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs text-[#f3ecff]">
          {/* TAB 1: EVENTS & RAID */}
          {tab === 'events' && (
            <>
              <div className="rounded-xl border border-[#ffd43b]/30 bg-[#221138] p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-pixel text-[9px] text-[#ffd43b]">COIN RAID</span>
                  <span className="text-[10px] text-[#cbb6e2]">
                    {eventsConfig.coinRainEnabled ? 'AKTIF' : 'MATI'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {([3, 4, 5] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setRaidMult(m)}
                      className={`flex-1 rounded-lg border py-1.5 font-bold ${
                        raidMult === m
                          ? 'border-[#ffd43b] bg-[#ffd43b]/25 text-[#fff3bf]'
                          : 'border-white/15 bg-black/20 text-[#cbb6e2]'
                      }`}
                    >
                      {m}× Koin
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={48}
                    value={eventHours}
                    onChange={(e) => setEventHours(Math.max(1, Number(e.target.value) || 1))}
                    className="w-20 rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-xs"
                  />
                  <span className="text-[11px] text-[#cbb6e2]">jam</span>
                  <button
                    disabled={busy}
                    onClick={() => void handleToggleRaid(true, false)}
                    className="flex-1 rounded-lg bg-amber-500 py-1.5 font-bold text-[#1a0b24] hover:bg-amber-400"
                  >
                    Aktifkan Timer
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    onClick={() => void handleToggleRaid(true, true)}
                    className="flex-1 rounded-lg border border-amber-400/50 bg-amber-950/60 py-1.5 text-[11px] font-bold text-amber-200"
                  >
                    Hidup Manual
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleToggleRaid(false)}
                    className="flex-1 rounded-lg border border-red-400/40 bg-red-950/60 py-1.5 text-[11px] font-bold text-red-200"
                  >
                    Matikan
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-cyan-400/35 bg-[#151e36] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-pixel text-[9px] text-cyan-300">👻 EVENT SOUL</span>
                  <span className="text-[10px] text-cyan-200">
                    {isSoulEventActive(eventsConfig, Date.now()) ? 'AKTIF' : 'MATI'}
                  </span>
                </div>
                <p className="text-[10px] text-cyan-100/80">
                  Memunculkan orb Soul untuk membuka skin Epic &amp; Legend eksklusif (Sutra Noir,
                  Malaikat Cahaya, Roh Biru, Pemburu Jiwa).
                </p>
                <div className="flex items-center gap-2">
                  <button
                    disabled={busy}
                    onClick={() => void handleToggleSoul(true, false)}
                    className="flex-1 rounded-lg bg-cyan-400 py-1.5 font-bold text-[#0c1f2e]"
                  >
                    Aktifkan {eventHours} Jam
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleToggleSoul(true, true)}
                    className="flex-1 rounded-lg border border-cyan-400/50 bg-cyan-950/60 py-1.5 font-bold text-cyan-200"
                  >
                    Hidup Manual
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleToggleSoul(false)}
                    className="rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-1.5 font-bold text-red-200"
                  >
                    Matikan
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-400/30 bg-[#16232e] p-3 space-y-2">
                {(() => {
                  const activeSeasonal = getEffectiveSeasonalEvent(eventsConfig, Date.now());
                  return (
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-pixel text-[9px] text-emerald-300">
                        EVENT MUSIMAN
                      </span>
                      <span
                        className={`text-[10px] font-bold ${
                          activeSeasonal.active ? 'text-emerald-200' : 'text-white/50'
                        }`}
                      >
                        {activeSeasonal.active
                          ? `AKTIF: ${activeSeasonal.title}`
                          : 'MATI'}
                      </span>
                    </div>
                  );
                })()}
                <p className="text-[10px] text-emerald-100/75">
                  Pilih satu tema: Salju Natal (pohon natal &amp; kado), Lebaran (pohon kurma, unta &amp; ketupat), Imlek (lampion), Merdeka 17 Agt (bendera umbul-umbul), atau Lentera Emas.
                </p>
                <select
                  value={seasonalTheme}
                  onChange={(e) => {
                    const th = e.target.value as SeasonalThemeId;
                    setSeasonalTheme(th);
                    setSeasonalTitle(SEASONAL_THEME_META[th].label);
                    setSeasonalToken(SEASONAL_THEME_META[th].tokenDefault);
                  }}
                  className="w-full rounded-lg border border-white/15 bg-[#0f1722] px-2.5 py-2 text-xs"
                >
                  {(Object.keys(SEASONAL_THEME_META) as SeasonalThemeId[]).map((k) => (
                    <option key={k} value={k}>
                      {SEASONAL_THEME_META[k].icon} {SEASONAL_THEME_META[k].label}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={seasonalTitle}
                    onChange={(e) => setSeasonalTitle(e.target.value)}
                    placeholder="Judul Event"
                    className="rounded-lg border border-white/15 bg-[#0f1722] px-2 py-1.5 text-xs"
                  />
                  <input
                    value={seasonalToken}
                    onChange={(e) => setSeasonalToken(e.target.value)}
                    placeholder="Nama Token"
                    className="rounded-lg border border-white/15 bg-[#0f1722] px-2 py-1.5 text-xs"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    onClick={() => void handleSaveSeasonalEvent(true)}
                    className="flex-1 rounded-lg bg-emerald-500 py-1.5 font-bold text-[#092017]"
                  >
                    Aktifkan Event
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleSaveSeasonalEvent(false)}
                    className="rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-1.5 font-bold text-red-200"
                  >
                    Tutup
                  </button>
                </div>

                {/* AI Monthly Theme & Event Generator */}
                {!isCoGmOnly && (
                  <div className="mt-3 rounded-xl border border-fuchsia-400/40 bg-[#1a132c] p-2.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-pixel text-[9px] text-fuchsia-300">
                        <Wand2 className="h-3.5 w-3.5" />
                        TEMA AI BULANAN
                      </span>
                      {eventsConfig.seasonalEvent?.active &&
                        eventsConfig.seasonalEvent.theme === 'ai_custom' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleClearSeasonalTheme()}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-400/50 bg-rose-950/70 px-2 py-0.5 text-[9px] font-bold text-rose-200 hover:bg-rose-900/70"
                          >
                            <Trash2 className="h-3 w-3" />
                            Hapus Tema
                          </button>
                        )}
                    </div>
                    <p className="text-[10px] leading-relaxed text-fuchsia-100/75">
                      Ketik konsep event bulan ini (mis. Valentine ambil Love, Kerajaan Air bawah laut, Sakura, Halloween). Bisa pakai item collectible atau hanya wallpaper &amp; suasana saja, dan bisa diganti atau dihapus kapan saja.
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: 'Valentine (Love)', prompt: 'Tema Valentine romantis pink ungu dengan gerbang hati dan item Love' },
                        { label: 'Kerajaan Air', prompt: 'Tema Kerajaan Air bawah laut biru toska dengan istana karang, gelembung, dan Mutiara' },
                        { label: 'Sakura Jepang', prompt: 'Tema Sakura Jepang senja dengan kelopak bunga jatuh dan pohon sakura' },
                        { label: 'Halloween', prompt: 'Tema Halloween malam ungu oranye dengan labu menyala dan Permen' },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          disabled={themeGenerating}
                          onClick={() => setThemePrompt(preset.prompt)}
                          className="rounded-md border border-fuchsia-300/30 bg-fuchsia-950/50 px-2 py-1 text-[9px] font-semibold text-fuchsia-100 hover:bg-fuchsia-900/60"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={themePrompt}
                      onChange={(e) => setThemePrompt(e.target.value)}
                      rows={2}
                      placeholder="Contoh: tema Kerajaan Air bawah laut dengan gelembung dan mutiara..."
                      className="w-full rounded-lg border border-white/15 bg-[#0f0b1c] px-2.5 py-1.5 text-xs text-white placeholder:text-white/35"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setThemeWantPickup(true)}
                        className={`rounded-lg border px-2 py-1.5 text-[10px] font-bold transition ${
                          themeWantPickup
                            ? 'border-fuchsia-300 bg-fuchsia-600/35 text-white'
                            : 'border-white/15 bg-[#0f0b1c] text-white/55'
                        }`}
                      >
                        Ada Item Diambil
                      </button>
                      <button
                        type="button"
                        onClick={() => setThemeWantPickup(false)}
                        className={`rounded-lg border px-2 py-1.5 text-[10px] font-bold transition ${
                          !themeWantPickup
                            ? 'border-sky-300 bg-sky-600/35 text-white'
                            : 'border-white/15 bg-[#0f0b1c] text-white/55'
                        }`}
                      >
                        Wallpaper Saja
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={themeGenerating || busy}
                      onClick={() => void handleGenerateAiTheme()}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-fuchsia-500 py-2 text-xs font-bold text-[#14081c] hover:bg-fuchsia-400 disabled:opacity-60"
                    >
                      {themeGenerating ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          AI sedang merancang tema...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5" />
                          Buat Tema dengan AI
                        </>
                      )}
                    </button>
                    {themeError && (
                      <p className="rounded-lg border border-rose-400/40 bg-rose-950/60 px-2.5 py-1.5 text-[10px] text-rose-200">
                        {themeError}
                      </p>
                    )}

                    {/* Currently active AI theme summary */}
                    {!themeDraft &&
                      eventsConfig.seasonalEvent?.active &&
                      eventsConfig.seasonalEvent.theme === 'ai_custom' &&
                      eventsConfig.seasonalEvent.customTheme && (
                        <div className="space-y-2 rounded-xl border border-emerald-400/35 bg-[#111926] p-2">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-bold text-emerald-300">
                              SEDANG AKTIF: {eventsConfig.seasonalEvent.customTheme.title}
                            </span>
                            <span className="text-white/60">
                              {eventsConfig.seasonalEvent.customTheme.pickupEnabled
                                ? `${getPickupBadgeSymbol(eventsConfig.seasonalEvent.customTheme.pickupShape)} ${eventsConfig.seasonalEvent.customTheme.tokenName}`
                                : 'Wallpaper'}
                            </span>
                          </div>
                          <LiveThemePreviewCanvas theme={eventsConfig.seasonalEvent.customTheme} />
                          <button
                            type="button"
                            onClick={() =>
                              handleConvertThemeToWallpaper(eventsConfig.seasonalEvent!.customTheme!)
                            }
                            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 py-1.5 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                          >
                            <ImageIcon className="h-3 w-3" />
                            Jadikan Wallpaper Profil
                          </button>
                        </div>
                      )}

                    {/* Draft AI theme preview & edit */}
                    {themeDraft && (
                      <div className="space-y-2 rounded-xl border border-[#ffd43b]/45 bg-[#120d22] p-2.5">
                        <LiveThemePreviewCanvas theme={themeDraft} />
                        <p className="text-center text-[10px] text-fuchsia-100/80">
                          {themeDraft.description}
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            value={themeDraft.title}
                            onChange={(e) =>
                              setThemeDraft({ ...themeDraft, title: e.target.value.slice(0, 42) })
                            }
                            placeholder="Judul Event"
                            className="rounded-lg border border-white/15 bg-[#0f1722] px-2 py-1 text-xs"
                          />
                          <input
                            value={themeDraft.tokenName}
                            disabled={!themeDraft.pickupEnabled}
                            onChange={(e) =>
                              setThemeDraft({
                                ...themeDraft,
                                tokenName: e.target.value.slice(0, 18),
                              })
                            }
                            placeholder="Nama Item"
                            className="rounded-lg border border-white/15 bg-[#0f1722] px-2 py-1 text-xs disabled:opacity-45"
                          />
                        </div>
                        <label className="flex items-center gap-2 text-[10px] font-semibold text-fuchsia-100">
                          <input
                            type="checkbox"
                            checked={themeDraft.pickupEnabled}
                            onChange={(e) =>
                              setThemeDraft({ ...themeDraft, pickupEnabled: e.target.checked })
                            }
                            className="h-3.5 w-3.5 accent-fuchsia-400"
                          />
                          Munculkan item {themeDraft.pickupEnabled ? `${getPickupBadgeSymbol(themeDraft.pickupShape)} ${themeDraft.tokenName}` : ''} di pohon
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleActivateAiTheme(themeDraft)}
                            className="flex-1 rounded-lg bg-emerald-500 py-1.5 text-xs font-bold text-[#092017] hover:bg-emerald-400 cursor-pointer"
                          >
                            Aktifkan Tema Ini
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleConvertThemeToWallpaper(themeDraft)}
                            className="flex items-center gap-1 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                          >
                            <ImageIcon className="h-3 w-3" />
                            Jadikan Wallpaper
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setThemeDraft(null)}
                            className="rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-bold text-white/80 cursor-pointer"
                          >
                            Buang
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {!isCoGmOnly && (
                  <div className="mt-2 rounded-lg border border-sky-400/30 bg-[#101c28] p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-bold text-sky-200">
                        ❄ Reset Keping Salju Semua Pemain
                      </span>
                      <span className="font-mono text-sky-300/80">
                        Periode #{Math.max(0, Math.floor(Number(eventsConfig.snowResetEpoch ?? 0)) || 0)}
                      </span>
                    </div>
                    <p className="text-[10px] leading-relaxed text-sky-100/70">
                      Pakai saat event salju selesai. Semua pemain (yang online maupun baru login lagi) otomatis mulai dari 0 di event salju berikutnya.
                    </p>
                    {!confirmResetSnow ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmResetSnow(true)}
                        className="w-full rounded-lg border border-sky-400/45 bg-sky-950/60 py-1.5 text-[10px] font-bold text-sky-200 transition hover:bg-sky-900/60"
                      >
                        Reset Keping Salju (0)
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleResetAllSnowflakes()}
                          className="flex-1 rounded-lg bg-rose-500 py-1.5 text-[10px] font-bold text-white"
                        >
                          Ya, Reset ke 0
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmResetSnow(false)}
                          className="rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-[10px] font-bold text-white/80"
                        >
                          Batal
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-amber-400/35 bg-[#23192e] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-pixel text-[9px] text-amber-300">MISI GUILD BARENG</span>
                  <span className="text-[10px] text-amber-200">
                    {isGuildMissionActive(eventsConfig, Date.now()) ? 'AKTIF' : 'MATI'}
                  </span>
                </div>
                <p className="text-[10px] text-[#d6c2ea]">
                  Target panjat kolektif per guild. Hanya anggota yang berkontribusi yang bisa klaim
                  hadiah Koin &amp; Crystal; Guild otomatis mendapat EXP saat target tercapai.
                </p>
                <input
                  value={missionTitle}
                  onChange={(e) => setMissionTitle(e.target.value)}
                  maxLength={60}
                  placeholder="Judul Misi (cth: Misi Panjat 5.000m)"
                  className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-xs"
                />
                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <label className="space-y-0.5">
                    <span className="text-[#cbb6e2]">Target (meter)</span>
                    <input
                      type="number"
                      min={100}
                      max={1000000}
                      step={500}
                      value={missionTarget}
                      onChange={(e) => setMissionTarget(Number(e.target.value) || 0)}
                      className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-xs"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[#cbb6e2]">EXP Guild (maks 500)</span>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      step={25}
                      value={missionGuildExp}
                      onChange={(e) => setMissionGuildExp(Math.min(500, Number(e.target.value) || 0))}
                      className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-xs"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[#cbb6e2]">Hadiah Koin</span>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      step={50}
                      value={missionCoins}
                      onChange={(e) => setMissionCoins(Number(e.target.value) || 0)}
                      className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-xs"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[#cbb6e2]">Hadiah Crystal</span>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      step={1}
                      value={missionCrystals}
                      onChange={(e) => setMissionCrystals(Number(e.target.value) || 0)}
                      className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-xs"
                    />
                  </label>
                </div>
                {eventsConfig.guildMission && isGuildMissionActive(eventsConfig, Date.now()) && (
                  <div className="rounded-lg border border-amber-300/20 bg-black/25 px-2.5 py-1.5 text-[10px] text-amber-100">
                    Sedang jalan: <strong>{eventsConfig.guildMission.title}</strong> (
                    {eventsConfig.guildMission.targetMeters.toLocaleString('id-ID')}m ·{' '}
                    +{eventsConfig.guildMission.rewardCoins} Koin, +
                    {eventsConfig.guildMission.rewardCrystals} Crystal, +
                    {eventsConfig.guildMission.rewardGuildExp} EXP)
                  </div>
                )}
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    onClick={() => void handleSaveGuildMission(true)}
                    className="flex-1 rounded-lg bg-amber-500 py-1.5 font-bold text-[#1a0b24] hover:bg-amber-400"
                  >
                    Mulai Misi Baru
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleSaveGuildMission(false)}
                    className="rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-1.5 font-bold text-red-200"
                  >
                    Matikan Misi
                  </button>
                </div>
              </div>

              {/* Weekly Mission Editor (Owner / GM Utama only) */}
              {!isCoGmOnly && (() => {
                const selectableSkins = getAllSkins(true, false).filter(
                  (s) => s.id !== 'default' && !s.gmOnly
                );
                const selectableWallpapers = getAllWallpapers(true, false).filter(
                  (w) => w.id !== 'default' && !w.gmOnly
                );
                const selectableNicks = NICK_STYLES.filter((n) => n.id !== 'default');
                const selectableEmotes = EMOTES.filter((em) => em.id !== 'wave');
                return (
                  <div className="rounded-xl border border-emerald-400/35 bg-[#112622] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-pixel text-[9px] text-emerald-300">
                        MISI MINGGUAN (JUMAT 15:00 WIB)
                      </span>
                      <label className="flex cursor-pointer items-center gap-1.5 text-[10px] font-bold text-emerald-100">
                        <input
                          type="checkbox"
                          checked={wmEnabled}
                          onChange={(e) => setWmEnabled(e.target.checked)}
                        />
                        {wmEnabled ? 'AKTIF' : 'OFF'}
                      </label>
                    </div>
                    <p className="text-[10px] text-emerald-100/80">
                      Tampil di tab <strong>MISI</strong> (paling ujung) pada menu Event & otomatis reset tiap Jumat pukul 15:00 WIB.
                    </p>
                    <input
                      value={wmTitle}
                      onChange={(e) => setWmTitle(e.target.value)}
                      maxLength={48}
                      placeholder="Judul misi (kosong = otomatis)..."
                      className="w-full rounded-lg border border-white/15 bg-[#0c1a17] px-2.5 py-1.5 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <label className="space-y-0.5">
                        <span className="text-emerald-200/80">Jenis Misi</span>
                        <select
                          value={wmType}
                          onChange={(e) => {
                            const nextType = e.target.value as WeeklyMissionType;
                            setWmType(nextType);
                            setWmTarget(
                              nextType === 'total_meters'
                                ? 10000
                                : nextType === 'ranked_win_streak'
                                  ? 3
                                  : 22
                            );
                          }}
                          className="w-full rounded-lg border border-white/15 bg-[#0c1a17] px-2 py-1.5 text-xs text-white"
                        >
                          {(['total_meters', 'ranked_win_streak', 'rush_target_time'] as WeeklyMissionType[]).map(
                            (t) => (
                              <option key={t} value={t}>
                                {WEEKLY_MISSION_TYPE_LABELS[t]}
                              </option>
                            )
                          )}
                        </select>
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-emerald-200/80">
                          {wmType === 'total_meters'
                            ? 'Target Meter'
                            : wmType === 'ranked_win_streak'
                              ? 'Target Win Streak'
                              : 'Target Maks Detik'}
                        </span>
                        <input
                          type="number"
                          min={wmType === 'total_meters' ? 100 : wmType === 'ranked_win_streak' ? 1 : 5}
                          max={wmType === 'total_meters' ? 500000 : wmType === 'ranked_win_streak' ? 50 : 120}
                          step={wmType === 'total_meters' ? 100 : 1}
                          value={wmTarget}
                          onChange={(e) => setWmTarget(Number(e.target.value) || 0)}
                          className="w-full rounded-lg border border-white/15 bg-[#0c1a17] px-2 py-1.5 text-xs"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <label className="space-y-0.5">
                        <span className="text-emerald-200/80">
                          Hadiah EXP (0–{WEEKLY_MISSION_MAX_EXP})
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={WEEKLY_MISSION_MAX_EXP}
                          step={50}
                          value={wmRewardExp}
                          onChange={(e) => setWmRewardExp(Number(e.target.value) || 0)}
                          className="w-full rounded-lg border border-white/15 bg-[#0c1a17] px-2 py-1 text-xs"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-emerald-200/80">Hadiah Soul 👻</span>
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          step={5}
                          value={wmRewardSouls}
                          onChange={(e) => setWmRewardSouls(Number(e.target.value) || 0)}
                          className="w-full rounded-lg border border-white/15 bg-[#0c1a17] px-2 py-1 text-xs"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <label className="space-y-0.5">
                        <span className="text-emerald-200/80">Bonus Item (Opsional)</span>
                        <select
                          value={wmItemType}
                          onChange={(e) => {
                            const nextItemType = e.target.value as WeeklyMissionRewardItemType;
                            setWmItemType(nextItemType);
                            if (nextItemType === 'skin') {
                              setWmItemId(selectableSkins[0]?.id ?? '');
                            } else if (nextItemType === 'wallpaper') {
                              setWmItemId(selectableWallpapers[0]?.id ?? '');
                            } else if (nextItemType === 'nick_style') {
                              setWmItemId(selectableNicks[0]?.id ?? '');
                            } else if (nextItemType === 'emote') {
                              setWmItemId(selectableEmotes[0]?.id ?? '');
                            } else {
                              setWmItemId('');
                            }
                          }}
                          className="w-full rounded-lg border border-white/15 bg-[#0c1a17] px-2 py-1.5 text-xs text-white"
                        >
                          {(
                            ['none', 'skin', 'wallpaper', 'nick_style', 'emote'] as WeeklyMissionRewardItemType[]
                          ).map((it) => (
                            <option key={it} value={it}>
                              {WEEKLY_MISSION_REWARD_ITEM_LABELS[it]}
                            </option>
                          ))}
                        </select>
                      </label>
                      {wmItemType !== 'none' && (
                        <label className="space-y-0.5">
                          <span className="text-emerald-200/80">Pilih Item Hadiah</span>
                          <select
                            value={wmItemId}
                            onChange={(e) => setWmItemId(e.target.value)}
                            className="w-full rounded-lg border border-white/15 bg-[#0c1a17] px-2 py-1.5 text-xs text-white"
                          >
                            {wmItemType === 'skin' &&
                              selectableSkins.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                            {wmItemType === 'wallpaper' &&
                              selectableWallpapers.map((w) => (
                                <option key={w.id} value={w.id}>
                                  {w.name}
                                </option>
                              ))}
                            {wmItemType === 'nick_style' &&
                              selectableNicks.map((n) => (
                                <option key={n.id} value={n.id}>
                                  {n.name}
                                </option>
                              ))}
                            {wmItemType === 'emote' &&
                              selectableEmotes.map((em) => (
                                <option key={em.id} value={em.id}>
                                  {em.shortLabel}
                                </option>
                              ))}
                          </select>
                        </label>
                      )}
                    </div>
                    <button
                      disabled={busy}
                      onClick={() => void handleSaveWeeklyMission()}
                      className="w-full rounded-lg bg-emerald-500 py-1.5 font-bold text-[#082119] hover:bg-emerald-400"
                    >
                      Simpan Misi Mingguan
                    </button>
                  </div>
                );
              })()}

              <div className="rounded-xl border border-purple-400/30 bg-[#221138] p-3 space-y-2">
                <span className="font-pixel text-[9px] text-purple-300">BANNER SIARAN LOBI</span>
                <input
                  value={bannerText}
                  onChange={(e) => setBannerText(e.target.value)}
                  maxLength={140}
                  placeholder="Contoh: Coin Raid 5× Malam Ini Jam 20:00 WIB!"
                  className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-2 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    onClick={() => void handleSaveBanner(false)}
                    className="flex-1 rounded-lg bg-purple-500 py-1.5 font-bold text-white"
                  >
                    Pasang 24 Jam
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleSaveBanner(true)}
                    className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 font-bold"
                  >
                    Hapus
                  </button>
                </div>
              </div>

              {/* GM Global BGM Track Selector & Leaderboard Visibility (Owner GM Utama Only) */}
              {!isCoGmOnly ? (
                <>
                <div className="rounded-xl border border-indigo-400/35 bg-[#1b1436] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Music className="h-3.5 w-3.5 text-indigo-300" />
                      <span className="font-pixel text-[9px] text-indigo-200">
                        MUSIK LATAR GLOBAL (BGM)
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] text-[#cbb6e2]">
                    Pilih lagu yang diputar untuk semua pemain di lobi &amp; permainan.
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {BGM_TRACKS.map((track) => {
                      const active = (eventsConfig.activeBgmId || 'default') === track.id;
                      return (
                        <button
                          key={track.id}
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await updateGlobalEvents({
                                ...eventsConfig,
                                activeBgmId: track.id,
                              });
                              flash('ok', `Musik aktif diganti ke: ${track.label}`);
                            } catch (e) {
                              flash(
                                'err',
                                e instanceof Error ? e.message : 'Gagal mengganti musik.'
                              );
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left transition ${
                            active
                              ? 'border-[#ffd43b] bg-[#ffd43b]/15 text-[#fff3bf]'
                              : 'border-white/15 bg-[#120820] text-[#d6c2ea] hover:border-indigo-300/60'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="truncate text-xs font-bold">{track.label}</div>
                            <div className="truncate text-[10px] text-[#b8a5cc]">
                              {track.subtitle}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                              active
                                ? 'bg-[#ffd43b] text-[#1a0b24]'
                                : 'bg-white/10 text-[#cbb6e2]'
                            }`}
                          >
                            {active ? 'DIPUTAR' : 'PILIH'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="rounded-xl border border-[#ffd43b]/35 bg-[#22142e] p-3 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <Trophy className="h-3.5 w-3.5 text-[#ffd43b]" />
                    <span className="font-pixel text-[9px] text-[#fff3bf]">
                      TAMPILAN PAPAN SKOR GM
                    </span>
                  </div>
                  <p className="text-[10px] text-[#cbb6e2]">
                    Atur apakah akun Game Master ditampilkan atau disembunyikan pada masing-masing papan skor (skor asli tetap aman tersimpan).
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { key: 'gmHideClassic', label: 'Bayangan' },
                        { key: 'gmHideRush', label: 'Kilat Puncak' },
                        { key: 'gmHideLevel', label: 'Level' },
                      ] as const
                    ).map((item) => {
                      const isShown = !eventsConfig[item.key];
                      return (
                        <button
                          key={item.key}
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await updateGlobalEvents({
                                ...eventsConfig,
                                [item.key]: isShown,
                              });
                              flash(
                                'ok',
                                `Akun GM di papan ${item.label}: ${isShown ? 'OFF (Disembunyikan)' : 'ON (Ditampilkan)'}`
                              );
                            } catch (e) {
                              flash(
                                'err',
                                e instanceof Error
                                  ? e.message
                                  : 'Gagal mengubah tampilan papan skor GM.'
                              );
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border px-2 py-2 text-center transition ${
                            isShown
                              ? 'border-emerald-400/60 bg-emerald-950/40 text-emerald-200'
                              : 'border-white/15 bg-[#120820] text-[#b8a5cc]'
                          }`}
                        >
                          <span className="text-[10px] font-bold leading-tight">{item.label}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[8px] font-bold ${
                              isShown
                                ? 'bg-emerald-400 text-[#0c2419]'
                                : 'bg-white/10 text-[#d6c2ea]'
                            }`}
                          >
                            {isShown ? 'ON' : 'OFF'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="rounded-xl border border-[#74c0fc]/40 bg-[#1a1830] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-[#74c0fc]" />
                      <span className="font-pixel text-[9px] text-[#d0ebff]">
                        PEMAIN BOT (RAMAIKAN GAME)
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setBotEnabled((prev) => !prev)}
                      className={`cursor-pointer rounded-md border px-2.5 py-1 text-[9px] font-bold transition ${
                        botEnabled
                          ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                          : 'border-white/20 bg-[#120820] text-[#b8a5cc]'
                      }`}
                    >
                      {botEnabled ? 'BOT: ON' : 'BOT: OFF'}
                    </button>
                  </div>
                  <p className="text-[10px] leading-relaxed text-[#cbb6e2]">
                    Merotasi 211 pemain dengan gaya nama acak &amp; natural di 4 papan skor (Kilat, Bayangan, Level naik pelan sesuai batas, &amp; Trofi) plus 14 guild bervariasi. Skor musim naik stabil (tidak pernah turun mid-season) hingga batas maksimal yang kamu atur, dan di <strong className="text-[#ffe066]">Rank Liga</strong> waktu tunggu maksimal 20 detik dengan skill sesuai tier.
                  </p>
                  <div className="flex items-center gap-3">
                    <label htmlFor="gm-bot-count" className="text-[10px] font-bold text-[#d0ebff] whitespace-nowrap">
                      Slot aktif: <span className="font-pixel text-[#ffd43b]">{botCount}</span> / {MAX_BOT_COUNT}
                    </label>
                    <input
                      id="gm-bot-count"
                      type="range"
                      min={1}
                      max={MAX_BOT_COUNT}
                      value={Math.max(1, botCount)}
                      onChange={(e) => setBotCount(clampBotCount(e.target.value))}
                      className="flex-1 accent-[#74c0fc]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <label className="space-y-0.5">
                      <span className="font-semibold text-[#ffd43b]">Maks Skor Bayangan</span>
                      <input
                        type="number"
                        min={500}
                        max={50000}
                        value={botMaxClassic}
                        onChange={(e) => setBotMaxClassic(Number(e.target.value) || 0)}
                        className="w-full rounded border border-white/20 bg-[#120820] px-2 py-1 text-xs text-white"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="font-semibold text-[#8ce99a]">Kilat Tercepat (dtk)</span>
                      <input
                        type="number"
                        min={10}
                        max={60}
                        step={0.1}
                        value={botMinRushSec}
                        onChange={(e) => setBotMinRushSec(Number(e.target.value) || 0)}
                        className="w-full rounded border border-white/20 bg-[#120820] px-2 py-1 text-xs text-white"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="font-semibold text-[#63e6be]">Maks Level Bot</span>
                      <input
                        type="number"
                        min={5}
                        max={100}
                        value={botMaxLevel}
                        onChange={(e) => setBotMaxLevel(Number(e.target.value) || 0)}
                        className="w-full rounded border border-white/20 bg-[#120820] px-2 py-1 text-xs text-white"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="font-semibold text-[#ffe066]">Maks Trofi Bot</span>
                      <input
                        type="number"
                        min={100}
                        max={5000}
                        value={botMaxTrophies}
                        onChange={(e) => setBotMaxTrophies(Number(e.target.value) || 0)}
                        className="w-full rounded border border-white/20 bg-[#120820] px-2 py-1 text-xs text-white"
                      />
                    </label>
                    <label className="col-span-2 space-y-0.5">
                      <span className="font-semibold text-[#74c0fc]">Maks Lv. Guild Bot</span>
                      <input
                        type="number"
                        min={2}
                        max={25}
                        value={botMaxGuildLevel}
                        onChange={(e) => setBotMaxGuildLevel(Number(e.target.value) || 0)}
                        className="w-full rounded border border-white/20 bg-[#120820] px-2 py-1 text-xs text-white"
                      />
                    </label>
                  </div>
                  <p className="text-[9.5px] text-[#9ec5fe]">
                    Info Kilat: makin kecil detik (mis. 13.5 dtk), makin cepat &amp; sulit bot Kilat Puncak.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const nextMinRushMs = clampBotMinRushTimeMs(Math.round(botMinRushSec * 1000));
                          const nextCfg = {
                            enabled: botEnabled,
                            count: botEnabled ? Math.max(1, clampBotCount(botCount)) : clampBotCount(botCount),
                            maxClassicScore: clampBotMaxClassicScore(botMaxClassic),
                            minRushTimeMs: nextMinRushMs,
                            maxLevel: clampBotMaxLevel(botMaxLevel),
                            maxTrophies: clampBotMaxTrophies(botMaxTrophies),
                            maxGuildLevel: clampBotMaxGuildLevel(botMaxGuildLevel),
                          };
                          await updateGlobalEvents({
                            ...eventsConfig,
                            botConfig: nextCfg,
                          });
                          flash(
                            'ok',
                            nextCfg.enabled
                              ? `Pemain Bot AKTIF (${nextCfg.count} slot · Bayangan ${nextCfg.maxClassicScore}, Kilat ≥${(nextCfg.minRushTimeMs / 1000).toFixed(2)}s, Lv.${nextCfg.maxLevel}, Trofi ${nextCfg.maxTrophies}, Guild Lv.${nextCfg.maxGuildLevel}).`
                              : 'Pemain Bot DIMATIKAN (semua bot hilang dari papan skor).'
                          );
                        } catch (e) {
                          const rawMsg = e instanceof Error ? e.message : 'Gagal menyimpan pengaturan bot.';
                          const isPerm = /permission/i.test(rawMsg);
                          flash(
                            'err',
                            isPerm
                              ? 'Izin ditolak: pastikan login akun GM Utama dan isi terbaru firestore.rules sudah di-Publish di Firebase Console.'
                              : rawMsg
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="pixel-btn font-pixel flex-1 cursor-pointer bg-[#1c7ed6] py-2 text-[9px] text-white"
                    >
                      SIMPAN PENGATURAN BOT
                    </button>
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-400/35 bg-[#122624] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                      <span className="font-pixel text-[9px] text-emerald-200">
                        FITUR BIO SHINOBI
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        const nextVal = !eventsConfig.bioEnabled;
                        try {
                          await updateGlobalEvents({
                            ...eventsConfig,
                            bioEnabled: nextVal,
                          });
                          flash(
                            'ok',
                            nextVal
                              ? 'Bio Shinobi DIAKTIFKAN untuk semua pemain.'
                              : 'Bio Shinobi DIMATIKAN (hanya tampil di akun GM Utama).'
                          );
                        } catch (e) {
                          flash(
                            'err',
                            e instanceof Error ? e.message : 'Gagal mengubah status bio.'
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className={`cursor-pointer rounded-md border px-2.5 py-1 text-[9px] font-bold transition ${
                        eventsConfig.bioEnabled
                          ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                          : 'border-white/20 bg-[#120820] text-[#b8a5cc]'
                      }`}
                    >
                      {eventsConfig.bioEnabled ? 'BIO: ON' : 'BIO: OFF'}
                    </button>
                  </div>
                  <p className="text-[10px] text-[#b2e2da]">
                    Saat OFF, kolom Bio disembunyikan dari semua pemain biasa dan hanya tampil di akun Game Master Utama.
                  </p>
                </div>
                </>
              ) : (
                <div className="rounded-xl border border-indigo-400/20 bg-[#18122b] px-3 py-2 text-[10px] text-[#b8a5cc]">
                  🔒 Pengaturan musik latar global (BGM), tampilan papan skor GM, &amp; pemain bot khusus untuk Game Master Utama.
                </div>
              )}
            </>
          )}

          {/* TAB 2: PURE AI PIXEL-ART SKIN GENERATOR & KONFIRMASI ACC */}
          {tab === 'skins' && (
            <div className="space-y-3">
              {/* AI Prompt Card */}
              <div className="space-y-2.5 rounded-xl border border-amber-400/40 bg-gradient-to-br from-[#2a1448] to-[#1a0d2e] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Wand2 className="h-4 w-4 text-[#ffd43b]" />
                    <span className="font-pixel text-[9px] text-[#ffe066]">
                      AI SKIN GENERATOR
                    </span>
                  </div>
                  <span className="rounded-md border border-emerald-400/35 bg-emerald-950/60 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                    Secret Server · GEMINI_API_KEY
                  </span>
                </div>

                <p className="text-[10px] leading-relaxed text-[#d9c7f0]">
                  Deskripsikan karakter apapun (helm, motif loreng, rompi, senjata punggung, robot,
                  bajak laut, astronot, hewan, dll). AI akan menggambar{' '}
                  <strong>pixel-art baru dari nol</strong> di atas rangka karakter agar tangan &amp;
                  kaki tetap <strong>memegang pohon dengan rapi</strong>.
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Tentara Loreng dengan helm & ransel radio',
                    'Robot Mecha Biru dengan visor neon & jetpack',
                    'Bajak Laut Topi Besar dengan jubah merah',
                    'Astronot Bulan putih dengan kubah kaca & tangki oksigen',
                  ].map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      disabled={aiGenerating}
                      onClick={() => setAiPrompt(idea)}
                      className="rounded-md border border-[#ffd43b]/35 bg-[#351b5a] px-2 py-1 text-[10px] font-bold text-[#ffe066] hover:bg-[#462575] cursor-pointer disabled:opacity-50"
                    >
                      {idea.split(' dengan ')[0]}
                    </button>
                  ))}
                </div>

                <div className="space-y-1">
                  <textarea
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value.slice(0, 300))}
                    rows={2}
                    placeholder="Contoh: Tentara loreng hijau tua dengan helm tempur, kacamata taktis, rompi kantong peluru, ransel radio berantena, harga 15000 QRIS..."
                    className="w-full resize-none rounded-lg border border-white/15 bg-[#120820] px-2.5 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#ffd43b]/60 focus:outline-none"
                  />
                  <div className="flex items-center justify-between text-[9px] text-[#b9a3d6]">
                    <span>API key diatur lewat Pengaturan &gt; Secrets (bukan di dalam game).</span>
                    <span>{aiPrompt.length}/300</span>
                  </div>
                </div>

                {aiError && (
                  <div className="rounded-lg border border-red-400/50 bg-red-950/70 px-2.5 py-2 text-[10px] font-medium text-red-200">
                    {aiError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={aiGenerating || busy}
                  onClick={() => void handleGenerateAiSkin()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 py-2.5 font-pixel text-[9px] text-[#1a0b24] shadow-lg cursor-pointer disabled:opacity-50"
                >
                  {aiGenerating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>MENGGAMBAR PIXEL ART AI...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>BUAT DENGAN AI</span>
                    </>
                  )}
                </button>
              </div>

              {/* Dual-Pose Preview & ACC Review Card (only shown after AI draws a bespoke skin) */}
              {aiDraft && (() => {
                const pa = aiDraft.pixelArt;
                const totalRects = pa
                  ? pa.backOps.length +
                    pa.headOps.length +
                    pa.faceOps.length +
                    pa.torsoOps.length +
                    pa.legOps.length
                  : 0;
                return (
                  <div className="space-y-2.5 rounded-xl border border-emerald-400/70 bg-[#172336] p-3 shadow-lg shadow-emerald-950/40">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-pixel text-[9px] text-[#fff9db]">
                        KONFIRMASI SKIN AI (ACC)
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {pa && (
                          <span className="rounded bg-indigo-500/30 px-1.5 py-0.5 text-[9px] font-bold text-indigo-200 uppercase">
                            {pa.pattern !== 'none' ? `POLA ${pa.pattern}` : 'CUSTOM'} · {totalRects} PIXEL
                          </span>
                        )}
                        <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                          MENUNGGU ACC
                        </span>
                      </div>
                    </div>

                    <LiveDraftSkinPreview draft={aiDraft} />

                    <div className="space-y-1.5">
                      <input
                        value={aiDraft.name}
                        onChange={(e) => setAiDraft({ ...aiDraft, name: e.target.value })}
                        placeholder="Nama Skin"
                        className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-xs font-bold text-[#fff9db]"
                      />
                      <input
                        value={aiDraft.description}
                        onChange={(e) => setAiDraft({ ...aiDraft, description: e.target.value })}
                        placeholder="Deskripsi singkat skin"
                        className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-[11px] text-[#e5dbff]"
                      />
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                        <select
                          value={aiDraft.rarity}
                          onChange={(e) => {
                            const r = e.target.value as SkinRarity;
                            setAiDraft({
                              ...aiDraft,
                              rarity: r,
                              rarityLabel: RARITY_META[r].label,
                              rarityColor: RARITY_META[r].color,
                            });
                          }}
                          className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-[11px]"
                        >
                          <option value="rare">Langka</option>
                          <option value="epic">Epic · Event</option>
                          <option value="legend">Legend</option>
                        </select>
                        <input
                          value={aiDraft.yearBadge || ''}
                          onChange={(e) => setAiDraft({ ...aiDraft, yearBadge: e.target.value })}
                          placeholder="2026"
                          maxLength={6}
                          className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-[11px]"
                        />
                        <select
                          value={aiDraft.currency}
                          onChange={(e) =>
                            setAiDraft({ ...aiDraft, currency: e.target.value as SkinCurrency })
                          }
                          className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-[11px]"
                        >
                          {(
                            ['idr', 'coins', 'crystals', 'snowflakes', 'souls', 'event_tokens'] as SkinCurrency[]
                          ).map((c) => (
                            <option key={c} value={c}>
                              {CURRENCY_LABELS[c]}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={0}
                          value={aiDraft.price}
                          onChange={(e) =>
                            setAiDraft({
                              ...aiDraft,
                              price: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-[11px]"
                        />
                      </div>
                    </div>

                    {/* ACC Action Buttons */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <button
                        type="button"
                        disabled={busy || aiGenerating}
                        onClick={handleDiscardAiDraft}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-400/40 bg-red-950/50 py-2.5 font-pixel text-[8px] text-red-200 hover:bg-red-900/60 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>BATAL</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy || aiGenerating}
                        onClick={() => void handlePublishSkin(false)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#d0bfff]/45 bg-[#2a1746] py-2.5 font-pixel text-[8px] text-[#e5dbff] hover:bg-[#3a2161] cursor-pointer disabled:opacity-50"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        <span>ACC → GUDANG</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy || aiGenerating}
                        onClick={() => void handlePublishSkin(true)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 py-2.5 font-pixel text-[8px] text-[#091c18] shadow-lg cursor-pointer disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>ACC → RILIS TOKO</span>
                      </button>
                    </div>
                  </div>
                );
              })()}

              {!aiDraft && (
                <div className="rounded-xl border border-dashed border-white/15 bg-[#1a0d2e]/60 px-3 py-4 text-center text-[10px] leading-relaxed text-[#cbb6e2]">
                  Belum ada hasil AI. Tulis deskripsi di atas lalu klik{' '}
                  <strong className="text-[#ffe066]">BUAT DENGAN AI</strong> untuk melihat
                  karakter baru (pose diam &amp; manjat pohon) sebelum di-<strong>ACC</strong>.
                </div>
              )}

              <p className="text-[10px] leading-relaxed text-[#cbb6e2]">
                Tip: Skin belum masuk ke toko sampai kamu klik <strong>ACC</strong>. Simpan ke{' '}
                <strong>Gudang</strong> untuk stok eksklusif — kapan mau dirilis (atau dimasukkan ke{' '}
                <strong>Penawaran Terbatas</strong> jika QRIS), cukup klik <strong>Rilis</strong>.
              </p>

              {customSkins.length > 0 && (
                <div className="space-y-2 border-t border-white/10 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="font-pixel text-[9px] text-[#cbb6e2]">
                      GUDANG &amp; SKIN KUSTOM
                    </span>
                    <span className="text-[10px] text-[#ffd43b]">
                      {customSkins.filter((c) => c.active === false).length} di gudang ·{' '}
                      {customSkins.filter((c) => c.active !== false).length} di toko
                    </span>
                  </div>
                  {customSkins.map((cs) => (
                    <div
                      key={cs.id}
                      className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-[#221138] p-2"
                    >
                      <div className="w-12 shrink-0">
                        <SkinStudioPreview skin={cs} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-bold text-[#fff9db]">{cs.name}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[8px] font-bold ${
                              cs.active !== false
                                ? 'bg-emerald-600/80 text-white'
                                : 'bg-indigo-900/90 text-indigo-200'
                            }`}
                          >
                            {cs.active !== false ? 'DI TOKO' : 'DI GUDANG'}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#cbb6e2]">
                          {cs.currency === 'idr'
                            ? formatRupiah(cs.price)
                            : `${cs.price} ${CURRENCY_LABELS[cs.currency]}`}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void toggleCustomSkinActive(cs.id, cs.active === false)
                        }
                        className={`rounded-md border px-2 py-1 text-[10px] font-bold cursor-pointer ${
                          cs.active !== false
                            ? 'border-white/20 text-[#ffd8a8] hover:bg-white/10'
                            : 'border-emerald-400/50 bg-emerald-700/60 text-white hover:bg-emerald-600'
                        }`}
                      >
                        {cs.active !== false ? 'Masuk Gudang' : 'Rilis'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteCustomSkin(cs.id)}
                        className="rounded-md bg-red-950/70 p-1.5 text-red-300 cursor-pointer"
                        aria-label="Hapus skin"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2A: PROFILE WALLPAPER STUDIO & AI GENERATOR (Owner GM Utama Only) */}
          {tab === 'wallpapers' && !isCoGmOnly && (
            <div className="space-y-3">
              <div className="rounded-xl border border-cyan-400/40 bg-gradient-to-br from-[#0e2230] via-[#1a1330] to-[#120920] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-cyan-200 font-bold text-xs">
                    <ImageIcon className="h-3.5 w-3.5" />
                    AI Wallpaper Profil Generator
                  </div>
                  <span className="text-[9px] text-cyan-200/75">Khusus Kotak 1 Profil</span>
                </div>
                <p className="text-[10px] leading-relaxed text-cyan-100/75">
                  Tulis suasana yang kamu mau — AI akan merancang gradasi langit, motif pixel, dan partikel ringan yang mulus di HP. Bisa juga langsung klik <strong>Jadikan Wallpaper</strong> di menu <strong>AI Tema</strong>!
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Malam bunga sakura dan bulan biru lembut',
                    'Kuil bambu mistis penuh kunang-kunang hijau',
                    'Gunung es salju aurora ungu tenang',
                    'Istana senja emas dengan bara api',
                  ].map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      onClick={() => setWpPrompt(idea)}
                      className="rounded border border-white/15 bg-white/5 px-2 py-1 text-[9px] text-cyan-100/85 hover:bg-white/10 cursor-pointer"
                    >
                      {idea}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={wpPrompt}
                  onChange={(e) => setWpPrompt(e.target.value)}
                  placeholder="Contoh: hutan roh biru neon dengan gerbang torii dan kabut lembut..."
                  className="w-full rounded-lg border border-white/15 bg-[#0c0716] px-2.5 py-2 text-xs text-white placeholder:text-white/35"
                />
                <button
                  type="button"
                  disabled={wpGenerating || busy}
                  onClick={() => void handleGenerateAiWallpaper()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-500 py-2 text-xs font-bold text-white hover:brightness-110 disabled:opacity-50 cursor-pointer"
                >
                  {wpGenerating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Merancang Wallpaper AI...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      Buat Wallpaper dengan AI
                    </>
                  )}
                </button>
                {wpError && (
                  <p className="rounded-lg border border-rose-400/40 bg-rose-950/60 px-2.5 py-1.5 text-[10px] text-rose-200">
                    {wpError}
                  </p>
                )}

                {wpDraft && (
                  <div className="space-y-2.5 rounded-xl border border-[#ffd43b]/45 bg-[#120d22] p-2.5">
                    <div
                      className="relative flex h-[86px] w-full items-center gap-3 overflow-hidden rounded-lg border px-3"
                      style={{ borderColor: `${wpDraft.borderColor}88` }}
                    >
                      <ProfileWallpaperBackdrop wallpaper={wpDraft} />
                      <div className="relative z-10 flex w-full items-center gap-3">
                        <div className="h-12 w-12 shrink-0 rounded-md border border-white/25 bg-[#140b24]/70" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-pixel text-[10px] text-[#fff9db]">
                            Shinobi Kamu
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-[9px] text-white/80">
                            <span
                              className="rounded px-1.5 py-0.5 font-bold"
                              style={{
                                backgroundColor: `${wpDraft.rarityColor}26`,
                                color: wpDraft.rarityColor,
                              }}
                            >
                              {wpDraft.rarityLabel}
                            </span>
                            <span>{wpDraft.name}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-0.5 text-[9px] text-[#cbb6e2]">
                        <span>Nama Wallpaper</span>
                        <input
                          value={wpDraft.name}
                          onChange={(e) =>
                            setWpDraft({ ...wpDraft, name: e.target.value.slice(0, 32) })
                          }
                          className="w-full rounded border border-white/15 bg-[#0c0716] px-2 py-1 text-xs text-white"
                        />
                      </label>
                      <label className="space-y-0.5 text-[9px] text-[#cbb6e2]">
                        <span>Kelangkaan</span>
                        <select
                          value={wpDraft.rarity}
                          onChange={(e) => {
                            const rarity = e.target.value as ProfileWallpaperRarity;
                            const meta = WALLPAPER_RARITY_META[rarity];
                            setWpDraft({
                              ...wpDraft,
                              rarity,
                              rarityLabel: meta.label,
                              rarityColor: meta.color,
                            });
                          }}
                          className="w-full rounded border border-white/15 bg-[#0c0716] px-2 py-1 text-xs text-white"
                        >
                          <option value="common">Umum</option>
                          <option value="rare">Langka</option>
                          <option value="epic">Epik</option>
                          <option value="legendary">Legendaris</option>
                        </select>
                      </label>
                    </div>

                    <input
                      value={wpDraft.description}
                      onChange={(e) =>
                        setWpDraft({ ...wpDraft, description: e.target.value.slice(0, 120) })
                      }
                      placeholder="Deskripsi singkat..."
                      className="w-full rounded border border-white/15 bg-[#0c0716] px-2 py-1 text-[11px] text-white"
                    />

                    <div className="grid grid-cols-3 gap-2">
                      <label className="space-y-0.5 text-[9px] text-[#cbb6e2]">
                        <span>Mata Uang</span>
                        <select
                          value={wpDraft.currency}
                          onChange={(e) => {
                            const currency = e.target.value as ProfileWallpaperCurrency;
                            setWpDraft({
                              ...wpDraft,
                              currency,
                              price: currency === 'free' ? 0 : currency === 'souls' ? 100 : 15000,
                            });
                          }}
                          className="w-full rounded border border-white/15 bg-[#0c0716] px-1.5 py-1 text-[11px] text-white"
                        >
                          <option value="idr">QRIS / Stars</option>
                          <option value="souls">Soul</option>
                          <option value="free">Gratis</option>
                        </select>
                      </label>
                      <label className="space-y-0.5 text-[9px] text-[#cbb6e2]">
                        <span>{wpDraft.currency === 'souls' ? 'Harga Soul' : 'Harga Rp'}</span>
                        <input
                          type="number"
                          min={0}
                          disabled={wpDraft.currency === 'free'}
                          value={wpDraft.price}
                          onChange={(e) =>
                            setWpDraft({
                              ...wpDraft,
                              price: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                            })
                          }
                          className="w-full rounded border border-white/15 bg-[#0c0716] px-2 py-1 text-[11px] text-white disabled:opacity-45"
                        />
                      </label>
                      <label className="space-y-0.5 text-[9px] text-[#ffd43b]">
                        <span>Stars (Opsional)</span>
                        <input
                          type="number"
                          min={1}
                          disabled={wpDraft.currency !== 'idr'}
                          value={wpDraft.priceStars ?? ''}
                          onChange={(e) =>
                            setWpDraft({
                              ...wpDraft,
                              priceStars: clampStarsPrice(e.target.value),
                            })
                          }
                          placeholder="Auto"
                          className="w-full rounded border border-white/15 bg-[#0c0716] px-2 py-1 text-[11px] text-[#ffd43b] disabled:opacity-45"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <label className="space-y-0.5 text-[9px] text-[#cbb6e2]">
                        <span>Motif</span>
                        <select
                          value={wpDraft.motif}
                          onChange={(e) =>
                            setWpDraft({
                              ...wpDraft,
                              motif: e.target.value as ProfileWallpaperMotif,
                            })
                          }
                          className="w-full rounded border border-white/15 bg-[#0c0716] px-1.5 py-1 text-[10px] text-white"
                        >
                          {VALID_WALLPAPER_MOTIFS.map((m) => (
                            <option key={m} value={m}>
                              {WALLPAPER_MOTIF_LABELS[m]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-0.5 text-[9px] text-[#cbb6e2]">
                        <span>Partikel</span>
                        <select
                          value={wpDraft.particle}
                          onChange={(e) =>
                            setWpDraft({
                              ...wpDraft,
                              particle: e.target.value as ProfileWallpaperParticle,
                            })
                          }
                          className="w-full rounded border border-white/15 bg-[#0c0716] px-1.5 py-1 text-[10px] text-white"
                        >
                          {VALID_WALLPAPER_PARTICLES.map((p) => (
                            <option key={p} value={p}>
                              {WALLPAPER_PARTICLE_LABELS[p]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-0.5 text-[9px] text-[#cbb6e2]">
                        <span>Gelap Teks ({Math.round(wpDraft.scrimOpacity * 100)}%)</span>
                        <input
                          type="range"
                          min={0.25}
                          max={0.72}
                          step={0.02}
                          value={wpDraft.scrimOpacity}
                          onChange={(e) =>
                            setWpDraft({
                              ...wpDraft,
                              scrimOpacity: Number(e.target.value),
                            })
                          }
                          className="mt-1.5 w-full accent-cyan-400"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveWallpaperDraft(true)}
                        className="flex-1 rounded-lg bg-emerald-500 py-1.5 text-xs font-bold text-[#092017] hover:bg-emerald-400 cursor-pointer"
                      >
                        Rilis ke Toko
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveWallpaperDraft(false)}
                        className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-[11px] font-bold text-amber-200 cursor-pointer"
                      >
                        Simpan Gudang
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setWpDraft(null)}
                        className="rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-white/80 cursor-pointer"
                      >
                        Buang
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* GM-Exclusive Luxury Wallpaper */}
              {PROFILE_WALLPAPERS.filter((w) => w.gmOnly).map((gmWp) => (
                <div
                  key={gmWp.id}
                  className="rounded-xl border border-[#ffd43b]/55 bg-gradient-to-br from-[#2a173d] via-[#1c0f2b] to-[#2e1a12] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-[#ffd43b]">
                      👑 Wallpaper Mewah Khusus GM Utama
                    </span>
                    <span className="rounded bg-[#ffd43b]/20 px-1.5 py-0.5 text-[8px] font-bold text-[#fff3bf]">
                      TAK TERJUAL
                    </span>
                  </div>
                  <div
                    className="relative flex h-[76px] w-full items-center gap-3 overflow-hidden rounded-lg border px-3"
                    style={{ borderColor: `${gmWp.borderColor}aa` }}
                  >
                    <ProfileWallpaperBackdrop wallpaper={gmWp} />
                    <div className="relative z-10 flex items-center gap-2.5">
                      <div className="h-11 w-11 shrink-0 rounded-md border border-[#ffd43b]/50 bg-[#12081f]/75" />
                      <div>
                        <div className="font-pixel text-[10px] text-[#fff3bf]">{gmWp.name}</div>
                        <div className="mt-0.5 text-[10px] text-[#f3e5ab]">
                          Otomatis terbuka di tab <strong>WALL</strong> Shop khusus akun GM Utama.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {/* 5 Built-in Featured Wallpapers */}
              <div className="rounded-xl border border-white/10 bg-[#180d28] p-3 space-y-2">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-[#fff3bf]">
                    5 Wallpaper Pemain (2 Soul · 3 QRIS/Stars)
                  </span>
                  <span className="text-[#b8a5cc]">Harga Stars atur di tab Harga</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {PROFILE_WALLPAPERS.filter((w) => w.id !== 'default' && !w.gmOnly).map((wp) => (
                    <div
                      key={wp.id}
                      className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-[#221238] p-2"
                    >
                      <div
                        className="relative h-11 w-16 shrink-0 overflow-hidden rounded border"
                        style={{ borderColor: `${wp.borderColor}88` }}
                      >
                        <ProfileWallpaperBackdrop wallpaper={wp} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] font-bold text-[#fff9db]">{wp.name}</div>
                        <div className="text-[10px] text-[#cbb6e2]">
                          {wp.currency === 'souls' ? `👻 ${wp.price} Soul` : formatRupiah(wp.price)}
                          {wp.rarity === 'legendary' ? ' · ✨ Kilau' : ''}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Custom / AI Wallpapers List */}
              {customWallpapers.length > 0 && (
                <div className="space-y-2 rounded-xl border border-white/10 bg-[#180d28] p-3">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-[#e5dbff]">
                      Wallpaper Buatan GM &amp; AI ({customWallpapers.length})
                    </span>
                    <span className="text-[#b8a5cc]">
                      {customWallpapers.filter((w) => w.active === false).length} gudang ·{' '}
                      {customWallpapers.filter((w) => w.active !== false).length} di toko
                    </span>
                  </div>
                  {customWallpapers.map((cw) => (
                    <div
                      key={cw.id}
                      className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-[#221238] p-2"
                    >
                      <div
                        className="relative h-10 w-14 shrink-0 overflow-hidden rounded border"
                        style={{ borderColor: `${cw.borderColor}88` }}
                      >
                        <ProfileWallpaperBackdrop wallpaper={cw} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[11px] font-bold text-[#fff9db]">
                            {cw.name}
                          </span>
                          <span
                            className={`rounded px-1 text-[8px] font-bold ${
                              cw.active !== false
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-200'
                            }`}
                          >
                            {cw.active !== false ? 'TOKO' : 'GUDANG'}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#b8a5cc]">
                          {cw.currency === 'free'
                            ? 'Gratis'
                            : cw.currency === 'souls'
                              ? `👻 ${cw.price} Soul`
                              : formatRupiah(cw.price)}
                          {cw.currency === 'idr' && cw.priceStars ? ` · ${cw.priceStars} ⭐` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setWpDraft({ ...cw })}
                        className="rounded-md border border-cyan-400/35 px-2 py-1 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/15 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void toggleCustomWallpaperActive(cw.id, cw.active === false)
                        }
                        className={`rounded-md border px-2 py-1 text-[10px] font-bold cursor-pointer ${
                          cw.active !== false
                            ? 'border-white/20 text-[#ffd8a8] hover:bg-white/10'
                            : 'border-emerald-400/50 bg-emerald-700/60 text-white hover:bg-emerald-600'
                        }`}
                      >
                        {cw.active !== false ? 'Gudang' : 'Rilis'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteCustomWallpaper(cw.id)}
                        className="rounded-md bg-red-950/70 p-1.5 text-red-300 cursor-pointer"
                        aria-label="Hapus wallpaper"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2B: DYNAMIC PRICING, DISCOUNTS & BUNDLES (Owner GM Utama Only) */}
          {tab === 'harga' && !isCoGmOnly && (() => {
            const editableSkins = getAllSkins(true, false).filter(
              (s) => !s.gmOnly && !s.unlockLevel && s.id !== 'default'
            );
            const saveAllPricing = async (nextPricing: Record<string, SkinPriceOverride> | null) => {
              setBusy(true);
              try {
                await updateGlobalEvents({
                  ...eventsConfig,
                  skinPricing: nextPricing,
                });
                flash('ok', nextPricing ? 'Harga & diskon skin disimpan!' : 'Harga direset ke bawaan.');
              } catch (e) {
                flash('err', e instanceof Error ? e.message : 'Gagal menyimpan harga.');
              } finally {
                setBusy(false);
              }
            };
            const saveAllBundles = async (nextBundles: ShopBundleDef[]) => {
              setBusy(true);
              try {
                await updateGlobalEvents({
                  ...eventsConfig,
                  shopBundles: nextBundles,
                });
                setBundlesDraft(nextBundles);
                flash('ok', 'Daftar paket bundel disimpan!');
              } catch (e) {
                flash('err', e instanceof Error ? e.message : 'Gagal menyimpan bundel.');
              } finally {
                setBusy(false);
              }
            };
            const updateDraftField = (skinId: string, patch: Partial<SkinPriceOverride>) => {
              setPriceDrafts((prev) => ({
                ...prev,
                [skinId]: { ...(prev[skinId] || {}), ...patch },
              }));
            };
            const qrisEligibleSkins = editableSkins.filter(
              (s) =>
                s.currency === 'idr' ||
                resolveSkinPricing(s, eventsConfig.skinPricing).currency === 'idr'
            );
            const effectiveLimSkinId = qrisEligibleSkins.some((s) => s.id === limSkinId)
              ? limSkinId
              : qrisEligibleSkins[0]?.id || '';
            const limitedSkins = qrisEligibleSkins.filter((s) =>
              isSkinLimitedOffer(s, eventsConfig.skinPricing)
            );
            const resetLimForm = () => {
              setLimEditing(false);
              setLimBadge('LIMITED');
              setLimSubtitle('');
              setLimPrice(15000);
              setLimDiscEnabled(false);
              setLimDiscPrice('');
            };
            const loadSkinIntoLimForm = (skin: NinjaSkinDef) => {
              const resolved = resolveSkinPricing(skin, eventsConfig.skinPricing);
              const ov = eventsConfig.skinPricing?.[skin.id];
              setLimSkinId(skin.id);
              setLimBadge(resolved.limitedBadge || skin.yearBadge || 'LIMITED');
              setLimSubtitle(resolved.limitedSubtitle || '');
              setLimPrice(resolved.originalPrice > 0 ? resolved.originalPrice : skin.price || 15000);
              const discActive = Boolean(
                ov?.discountEnabled !== undefined ? ov.discountEnabled : resolved.hasDiscount
              );
              setLimDiscEnabled(discActive);
              setLimDiscPrice(
                ov?.discountPrice && ov.discountPrice > 0
                  ? String(ov.discountPrice)
                  : resolved.hasDiscount
                    ? String(resolved.finalPrice)
                    : ''
              );
              setLimEditing(true);
            };
            const handleSaveLimitedOffer = async () => {
              const target = qrisEligibleSkins.find((s) => s.id === effectiveLimSkinId);
              if (!target) {
                flash('err', 'Pilih skin QRIS yang valid.');
                return;
              }
              const cleanPrice = Math.max(0, Math.floor(Number(limPrice) || 0));
              const parsedDisc = limDiscPrice.trim()
                ? Math.max(0, Math.floor(Number(limDiscPrice) || 0))
                : null;
              if (limDiscEnabled && (!parsedDisc || parsedDisc <= 0 || parsedDisc >= cleanPrice)) {
                flash('err', 'Harga diskon harus lebih besar dari 0 dan lebih murah dari harga asli.');
                return;
              }
              const nextEntry: SkinPriceOverride = {
                ...(eventsConfig.skinPricing?.[target.id] || {}),
                limitedOffer: true,
                limitedBadge: limBadge.trim().slice(0, 20) || 'LIMITED',
                limitedSubtitle: limSubtitle.trim().slice(0, 120),
                currency: 'idr',
                price: cleanPrice,
                discountEnabled: Boolean(limDiscEnabled && parsedDisc),
                discountPrice: limDiscEnabled && parsedDisc ? parsedDisc : null,
                active: true,
              };
              const nextPricing: Record<string, SkinPriceOverride> = {
                ...(eventsConfig.skinPricing || {}),
                [target.id]: nextEntry,
              };
              setPriceDrafts(nextPricing);
              await saveAllPricing(nextPricing);
              resetLimForm();
            };
            const handleSaveStarsSettings = async () => {
              setBusy(true);
              try {
                const emotePrices: Record<string, number> = {};
                for (const [k, v] of Object.entries(starsEmoteDraft)) {
                  const clamped = clampStarsPrice(v);
                  if (clamped !== null) emotePrices[k] = clamped;
                }
                const nickStylePrices: Record<string, number> = {};
                for (const [k, v] of Object.entries(starsNickDraft)) {
                  const clamped = clampStarsPrice(v);
                  if (clamped !== null) nickStylePrices[k] = clamped;
                }
                const wallpaperPrices: Record<string, number> = {};
                for (const [k, v] of Object.entries(starsWallpaperDraft)) {
                  const clamped = clampStarsPrice(v);
                  if (clamped !== null) wallpaperPrices[k] = clamped;
                }
                const nextStarsConfig = sanitizeStarsConfig({
                  enabled: starsEnabledDraft,
                  idrPerStar: clampIdrPerStar(starsRateDraft),
                  emotePrices,
                  nickStylePrices,
                  wallpaperPrices,
                });

                // Merge optional per-skin priceStars into skinPricing without wiping existing fields
                const nextPricing: Record<string, SkinPriceOverride> = {
                  ...(eventsConfig.skinPricing || {}),
                };
                for (const skin of qrisEligibleSkins) {
                  const clamped = clampStarsPrice(starsSkinDraft[skin.id]);
                  const prev = nextPricing[skin.id] || {};
                  if (clamped !== null) {
                    nextPricing[skin.id] = { ...prev, priceStars: clamped };
                  } else if ('priceStars' in prev) {
                    const rest = { ...prev };
                    delete rest.priceStars;
                    nextPricing[skin.id] = rest;
                  }
                }

                // Merge optional per-bundle priceStars into shopBundles
                const nextBundles = bundlesDraft.map((b) => {
                  const clamped = clampStarsPrice(starsBundleDraft[b.id]);
                  if (clamped !== null) {
                    return { ...b, priceStars: clamped };
                  }
                  const rest = { ...b };
                  delete rest.priceStars;
                  return rest;
                });

                await updateGlobalEvents({
                  ...eventsConfig,
                  starsConfig: nextStarsConfig,
                  skinPricing: Object.keys(nextPricing).length > 0 ? nextPricing : null,
                  shopBundles: nextBundles,
                });
                setBundlesDraft(nextBundles);
                flash('ok', 'Pengaturan & harga Telegram Stars berhasil disimpan!');
              } catch (e) {
                const raw = e instanceof Error ? e.message : '';
                const isPerm = /permission|insufficient|ditolak/i.test(raw);
                flash(
                  'err',
                  isPerm
                    ? 'Izin Firestore ditolak (missing permission). Pastikan isi file firestore.rules terbaru (yang sudah berisi starsConfig & stars_orders) sudah disalin dan di-Publish di Firebase Console → Firestore → Rules, lalu coba simpan lagi.'
                    : raw || 'Gagal menyimpan pengaturan Stars. Pastikan firestore.rules terbaru sudah di-Publish.'
                );
              } finally {
                setBusy(false);
              }
            };
            const previewRate = clampIdrPerStar(starsRateDraft);
            const paidEmotes = EMOTES.filter((e) => e.priceIdr > 0);
            const paidNickStyles = NICK_STYLES.filter((n) => n.currency === 'idr' && n.price > 0);
            const paidWallpapers = getAllWallpapers(true).filter(
              (w) => w.currency === 'idr' && w.price > 0
            );
            const previewStarsCfg = sanitizeStarsConfig({
              enabled: starsEnabledDraft,
              idrPerStar: previewRate,
              emotePrices: Object.fromEntries(
                Object.entries(starsEmoteDraft)
                  .map(([k, v]) => [k, clampStarsPrice(v)])
                  .filter((entry): entry is [string, number] => entry[1] !== null)
              ),
              nickStylePrices: Object.fromEntries(
                Object.entries(starsNickDraft)
                  .map(([k, v]) => [k, clampStarsPrice(v)])
                  .filter((entry): entry is [string, number] => entry[1] !== null)
              ),
              wallpaperPrices: Object.fromEntries(
                Object.entries(starsWallpaperDraft)
                  .map(([k, v]) => [k, clampStarsPrice(v)])
                  .filter((entry): entry is [string, number] => entry[1] !== null)
              ),
            });
            return (
              <div className="space-y-4">
                {/* Section -1: Telegram Stars (Mini App Instant Payment & Pricing) */}
                <div className="rounded-xl border border-[#ffd43b]/60 bg-gradient-to-br from-[#342310] via-[#241438] to-[#1a1026] p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Star className="h-3.5 w-3.5 text-[#ffd43b] fill-[#ffd43b]" />
                      <span className="font-pixel text-[9px] text-[#fff3bf]">
                        TELEGRAM STARS (MINI APP)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStarsEnabledDraft((v) => !v)}
                      className={`rounded-md px-2.5 py-1 font-pixel text-[8px] cursor-pointer ${
                        starsEnabledDraft
                          ? 'bg-emerald-600 text-white'
                          : 'bg-red-900/80 text-red-200'
                      }`}
                    >
                      {starsEnabledDraft ? 'STARS ON' : 'STARS OFF'}
                    </button>
                  </div>
                  <p className="text-[10px] leading-relaxed text-[#f3e5ab]">
                    Pemain di Telegram Mini App otomatis mendapat 2 pilihan: <strong>Stars</strong>{' '}
                    (instan, tanpa ACC manual) atau <strong>QRIS</strong>. Kosongkan kolom harga
                    Stars di bawah bila ingin pakai hitungan otomatis dari kurs.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#ffd43b]/30 bg-[#140b24]/90 px-3 py-2">
                    <span className="text-[10px] font-bold text-[#ffd43b]">Kurs Otomatis: 1 ⭐ = Rp</span>
                    <input
                      type="number"
                      min={50}
                      max={5000}
                      step={50}
                      value={starsRateDraft}
                      onChange={(e) => setStarsRateDraft(e.target.value)}
                      className="w-24 rounded border border-white/20 bg-[#0d0717] px-2 py-1 text-xs font-bold text-[#fff3bf]"
                    />
                    <span className="text-[10px] text-[#cbb6e2]">
                      (contoh Rp 15.000 → <strong>{Math.ceil(15000 / previewRate)} ⭐</strong>)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {/* Override Emote */}
                    <div className="space-y-1 rounded-lg border border-white/10 bg-[#140b24]/80 p-2">
                      <div className="text-[9px] font-bold text-[#ffd43b]">HARGA STARS · EMOTE</div>
                      {paidEmotes.map((em) => {
                        const autoVal = resolveItemStarsPrice({
                          itemType: 'emote',
                          itemId: em.id,
                          priceIdr: em.priceIdr,
                          starsConfig: previewStarsCfg,
                        });
                        return (
                          <div key={em.id} className="flex items-center justify-between gap-2 text-[10px]">
                            <span className="truncate text-[#e9d8fd]">
                              {em.icon} {em.shortLabel}{' '}
                              <span className="text-[#9e8bb8]">({formatRupiah(em.priceIdr)})</span>
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={100000}
                              value={starsEmoteDraft[em.id] ?? ''}
                              onChange={(e) =>
                                setStarsEmoteDraft((prev) => ({ ...prev, [em.id]: e.target.value }))
                              }
                              placeholder={`${autoVal} ⭐`}
                              className="w-20 rounded border border-white/15 bg-[#0d0717] px-1.5 py-1 text-right text-[10px] text-[#ffd43b]"
                            />
                          </div>
                        );
                      })}
                    </div>

                    {/* Override Gaya Nick */}
                    <div className="space-y-1 rounded-lg border border-white/10 bg-[#140b24]/80 p-2">
                      <div className="text-[9px] font-bold text-[#ffd43b]">HARGA STARS · GAYA NICK</div>
                      {paidNickStyles.map((st) => {
                        const autoVal = resolveItemStarsPrice({
                          itemType: 'nick_style',
                          itemId: st.id,
                          priceIdr: st.price,
                          starsConfig: previewStarsCfg,
                        });
                        return (
                          <div key={st.id} className="flex items-center justify-between gap-2 text-[10px]">
                            <span className="truncate text-[#e9d8fd]">
                              {st.name}{' '}
                              <span className="text-[#9e8bb8]">({formatRupiah(st.price)})</span>
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={100000}
                              value={starsNickDraft[st.id] ?? ''}
                              onChange={(e) =>
                                setStarsNickDraft((prev) => ({ ...prev, [st.id]: e.target.value }))
                              }
                              placeholder={`${autoVal} ⭐`}
                              className="w-20 rounded border border-white/15 bg-[#0d0717] px-1.5 py-1 text-right text-[10px] text-[#ffd43b]"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Override Wallpaper Profil */}
                  {paidWallpapers.length > 0 && (
                    <div className="space-y-1 rounded-lg border border-cyan-400/25 bg-[#101c28]/85 p-2">
                      <div className="text-[9px] font-bold text-[#66d9e8]">
                        HARGA STARS · WALLPAPER PROFIL
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {paidWallpapers.map((wp) => {
                          const autoVal = resolveItemStarsPrice({
                            itemType: 'wallpaper',
                            itemId: wp.id,
                            priceIdr: wp.price,
                            starsConfig: previewStarsCfg,
                            explicitStars: wp.priceStars ?? null,
                          });
                          return (
                            <div
                              key={wp.id}
                              className="flex items-center justify-between gap-2 text-[10px]"
                            >
                              <span className="truncate text-[#e3fafc]">
                                {wp.name}{' '}
                                <span className="text-[#9e8bb8]">({formatRupiah(wp.price)})</span>
                              </span>
                              <input
                                type="number"
                                min={1}
                                max={100000}
                                value={starsWallpaperDraft[wp.id] ?? ''}
                                onChange={(e) =>
                                  setStarsWallpaperDraft((prev) => ({
                                    ...prev,
                                    [wp.id]: e.target.value,
                                  }))
                                }
                                placeholder={`${autoVal} ⭐`}
                                className="w-20 rounded border border-white/15 bg-[#0d0717] px-1.5 py-1 text-right text-[10px] text-[#ffd43b]"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Override Skin QRIS & Bundel */}
                  {(qrisEligibleSkins.length > 0 || bundlesDraft.length > 0) && (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {qrisEligibleSkins.length > 0 && (
                        <div className="space-y-1 rounded-lg border border-white/10 bg-[#140b24]/80 p-2">
                          <div className="text-[9px] font-bold text-[#ffd43b]">HARGA STARS · SKIN QRIS</div>
                          {qrisEligibleSkins.map((sk) => {
                            const r = resolveSkinPricing(sk, eventsConfig.skinPricing);
                            const autoVal = resolveItemStarsPrice({
                              itemType: 'skin',
                              itemId: sk.id,
                              priceIdr: r.finalPrice,
                              starsConfig: previewStarsCfg,
                              explicitStars: clampStarsPrice(starsSkinDraft[sk.id]),
                            });
                            return (
                              <div key={sk.id} className="flex items-center justify-between gap-2 text-[10px]">
                                <span className="truncate text-[#e9d8fd]">
                                  {sk.name}{' '}
                                  <span className="text-[#9e8bb8]">({formatRupiah(r.finalPrice)})</span>
                                </span>
                                <input
                                  type="number"
                                  min={1}
                                  max={100000}
                                  value={starsSkinDraft[sk.id] ?? ''}
                                  onChange={(e) =>
                                    setStarsSkinDraft((prev) => ({ ...prev, [sk.id]: e.target.value }))
                                  }
                                  placeholder={`${autoVal} ⭐`}
                                  className="w-20 rounded border border-white/15 bg-[#0d0717] px-1.5 py-1 text-right text-[10px] text-[#ffd43b]"
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {bundlesDraft.length > 0 && (
                        <div className="space-y-1 rounded-lg border border-white/10 bg-[#140b24]/80 p-2">
                          <div className="text-[9px] font-bold text-[#ffd43b]">HARGA STARS · BUNDEL</div>
                          {bundlesDraft.map((bd) => {
                            const pr = resolveBundlePricing(bd);
                            const autoVal = resolveItemStarsPrice({
                              itemType: 'bundle',
                              itemId: bd.id,
                              priceIdr: pr.finalPrice,
                              starsConfig: previewStarsCfg,
                              explicitStars: clampStarsPrice(starsBundleDraft[bd.id]),
                            });
                            return (
                              <div key={bd.id} className="flex items-center justify-between gap-2 text-[10px]">
                                <span className="truncate text-[#e9d8fd]">
                                  {bd.name}{' '}
                                  <span className="text-[#9e8bb8]">({formatRupiah(pr.finalPrice)})</span>
                                </span>
                                <input
                                  type="number"
                                  min={1}
                                  max={100000}
                                  value={starsBundleDraft[bd.id] ?? ''}
                                  onChange={(e) =>
                                    setStarsBundleDraft((prev) => ({ ...prev, [bd.id]: e.target.value }))
                                  }
                                  placeholder={`${autoVal} ⭐`}
                                  className="w-20 rounded border border-white/15 bg-[#0d0717] px-1.5 py-1 text-right text-[10px] text-[#ffd43b]"
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[9px] text-[#cbb6e2]">
                      Preview: {formatStars(resolveItemStarsPrice({ itemType: 'skin', itemId: 'demo', priceIdr: 15000, starsConfig: previewStarsCfg }))} per Rp 15.000
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSaveStarsSettings()}
                      className="rounded-lg bg-[#ffd43b] px-3 py-1.5 font-pixel text-[8px] text-[#1a0b24] hover:bg-[#fcc419] cursor-pointer disabled:opacity-50"
                    >
                      SIMPAN PENGATURAN STARS
                    </button>
                  </div>
                </div>

                {/* Section 0: Penawaran Terbatas (QRIS Only — Add / Edit / Discount / Takedown / Lepas) */}
                <div className="rounded-xl border border-[#ff87b2]/55 bg-gradient-to-br from-[#3b1530] to-[#1e102b] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-pixel text-[9px] text-[#ff87b2]">
                      ♥ PENAWARAN TERBATAS (KHUSUS QRIS)
                    </span>
                    <span className="text-[10px] text-[#ffc2d7]">{limitedSkins.length} item</span>
                  </div>
                  <p className="text-[10px] leading-relaxed text-[#f8d7e6]">
                    Khusus skin <strong>QRIS (Rp)</strong>. Atur harga, diskon, badge, subjudul promo,
                    takedown, atau lepas kembali ke toko biasa kapan saja. Skin eksklusif lain dari
                    <strong> Gudang</strong> bertipe QRIS juga otomatis muncul di pilihan ini.
                  </p>

                  {/* Form Tambah / Edit Penawaran Terbatas (QRIS Only) */}
                  <div className="rounded-lg border border-[#ffc2d7]/30 bg-[#180a20]/85 p-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-[#ffc2d7]">
                        {limEditing
                          ? 'Edit Penawaran Terbatas QRIS'
                          : '+ Tambah Skin QRIS ke Penawaran Terbatas'}
                      </span>
                      {limEditing && (
                        <button
                          type="button"
                          onClick={resetLimForm}
                          className="text-[10px] text-[#b8a5cc] underline cursor-pointer"
                        >
                          Batal edit
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      <select
                        value={effectiveLimSkinId}
                        disabled={limEditing || qrisEligibleSkins.length === 0}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setLimSkinId(nextId);
                          const found = qrisEligibleSkins.find((s) => s.id === nextId);
                          if (found) {
                            const r = resolveSkinPricing(found, eventsConfig.skinPricing);
                            setLimBadge(r.limitedBadge || found.yearBadge || 'LIMITED');
                            setLimSubtitle(r.limitedSubtitle || '');
                            setLimPrice(r.originalPrice > 0 ? r.originalPrice : found.price || 15000);
                            setLimDiscEnabled(r.hasDiscount);
                            setLimDiscPrice(r.hasDiscount ? String(r.finalPrice) : '');
                          }
                        }}
                        className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-[11px] disabled:opacity-60"
                      >
                        {qrisEligibleSkins.length === 0 ? (
                          <option value="">Belum ada skin QRIS</option>
                        ) : (
                          qrisEligibleSkins.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                              {isSkinLimitedOffer(s, eventsConfig.skinPricing) ? ' (Terbatas)' : ''}
                            </option>
                          ))
                        )}
                      </select>
                      <input
                        value={limBadge}
                        onChange={(e) => setLimBadge(e.target.value)}
                        placeholder="Badge (cth: LIMITED / FLASH SALE)"
                        maxLength={20}
                        className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-[11px]"
                      />
                    </div>
                    <input
                      value={limSubtitle}
                      onChange={(e) => setLimSubtitle(e.target.value)}
                      placeholder="Subjudul promo opsional (kosong = deskripsi default skin)"
                      maxLength={120}
                      className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-[11px]"
                    />
                    <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                      <div className="flex items-center justify-center rounded-lg border border-[#63e6be]/35 bg-[#120820] px-2 py-1.5 font-bold text-[#63e6be]">
                        QRIS (Rp)
                      </div>
                      <input
                        type="number"
                        min={0}
                        value={limPrice}
                        onChange={(e) => setLimPrice(Math.max(0, Number(e.target.value) || 0))}
                        placeholder="Harga Asli"
                        title="Harga asli"
                        className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5"
                      />
                      <input
                        type="number"
                        min={0}
                        value={limDiscPrice}
                        onChange={(e) => {
                          setLimDiscPrice(e.target.value);
                          if (e.target.value && Number(e.target.value) > 0) {
                            setLimDiscEnabled(true);
                          }
                        }}
                        placeholder="Harga Diskon"
                        title="Harga diskon (opsional)"
                        className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-[#63e6be]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setLimDiscEnabled((v) => !v)}
                        className={`rounded-md px-2.5 py-1 text-[9px] font-bold cursor-pointer ${
                          limDiscEnabled
                            ? 'bg-red-600 text-white'
                            : 'bg-white/10 text-[#b8a5cc]'
                        }`}
                      >
                        {limDiscEnabled ? 'DISKON ON' : 'DISKON OFF'}
                      </button>
                      <button
                        type="button"
                        disabled={busy || qrisEligibleSkins.length === 0}
                        onClick={() => void handleSaveLimitedOffer()}
                        className="rounded-lg bg-[#ff6b9d] px-3 py-1.5 font-pixel text-[8px] text-[#1a0918] hover:bg-[#ff87b2] cursor-pointer disabled:opacity-50"
                      >
                        {limEditing ? 'SIMPAN PERUBAHAN' : '+ TAMBAH KE TERBATAS'}
                      </button>
                    </div>
                  </div>

                  {/* Daftar Item Penawaran Terbatas */}
                  {limitedSkins.length === 0 ? (
                    <p className="rounded-lg border border-white/10 bg-black/20 px-2.5 py-2 text-[10px] text-[#cbb6e2]">
                      Belum ada skin penawaran terbatas. Gunakan form di atas untuk menambahkan.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {limitedSkins.map((skin) => {
                        const resolved = resolveSkinPricing(skin, eventsConfig.skinPricing);
                        const isShown = resolved.active;
                        return (
                          <div
                            key={skin.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#ffc2d7]/35 bg-[#180a20]/90 px-3 py-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold text-[#fff0f6]">{skin.name}</span>
                                <span className="rounded bg-[#ff6b9d]/85 px-1.5 py-0.5 text-[8px] font-bold text-[#1a0918]">
                                  {resolved.limitedBadge || skin.yearBadge || 'LIMITED'}
                                </span>
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[8px] font-bold ${
                                    isShown
                                      ? 'bg-emerald-600/80 text-white'
                                      : 'bg-red-900/80 text-red-200'
                                  }`}
                                >
                                  {isShown ? 'AKTIF DI TOKO' : 'DI-TAKEDOWN'}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[10px] text-[#ffc2d7]">
                                {resolved.hasDiscount && (
                                  <span className="mr-1.5 line-through opacity-65">
                                    {resolved.currency === 'idr'
                                      ? formatRupiah(resolved.originalPrice)
                                      : `${resolved.originalPrice} ${CURRENCY_LABELS[resolved.currency]}`}
                                  </span>
                                )}
                                <span className="font-bold text-[#fff0f6]">
                                  {resolved.currency === 'idr'
                                    ? formatRupiah(resolved.finalPrice)
                                    : `${resolved.finalPrice} ${CURRENCY_LABELS[resolved.currency]}`}
                                </span>
                                {resolved.hasDiscount && (
                                  <span className="ml-1.5 text-[#ff8787]">
                                    (Diskon -{resolved.discountPercent}%)
                                  </span>
                                )}
                              </div>
                              {resolved.limitedSubtitle && (
                                <p className="mt-0.5 truncate text-[10px] text-[#cbb6e2]">
                                  {resolved.limitedSubtitle}
                                </p>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => loadSkinIntoLimForm(skin)}
                                className="rounded-lg border border-[#ffc2d7]/40 bg-white/10 px-2.5 py-1.5 text-[10px] font-bold text-[#fff0f6] hover:bg-white/20 cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  const nextPricing: Record<string, SkinPriceOverride> = {
                                    ...(eventsConfig.skinPricing || {}),
                                    [skin.id]: {
                                      ...(eventsConfig.skinPricing?.[skin.id] || {}),
                                      active: !isShown,
                                    },
                                  };
                                  setPriceDrafts(nextPricing);
                                  void saveAllPricing(nextPricing);
                                }}
                                className={`rounded-lg px-2.5 py-1.5 font-pixel text-[8px] cursor-pointer ${
                                  isShown
                                    ? 'bg-[#c92a2a] text-white hover:bg-[#e03131]'
                                    : 'bg-[#2b8a3e] text-white hover:bg-[#37b24d]'
                                }`}
                              >
                                {isShown ? 'TAKEDOWN' : 'AKTIFKAN'}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                title="Lepas dari Penawaran Terbatas (skin tetap ada di toko biasa)"
                                onClick={() => {
                                  const nextPricing: Record<string, SkinPriceOverride> = {
                                    ...(eventsConfig.skinPricing || {}),
                                    [skin.id]: {
                                      ...(eventsConfig.skinPricing?.[skin.id] || {}),
                                      limitedOffer: false,
                                    },
                                  };
                                  setPriceDrafts(nextPricing);
                                  void saveAllPricing(nextPricing);
                                }}
                                className="rounded-lg border border-white/20 bg-black/35 px-2.5 py-1.5 text-[10px] font-bold text-[#ffd8a8] hover:bg-white/15 cursor-pointer"
                              >
                                Lepas
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Section A: Bundle Manager */}
                <div className="rounded-xl border border-[#ffd43b]/40 bg-[#241335] p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-pixel text-[9px] text-[#ffd43b]">
                      PAKET BUNDEL (SKIN + EMOTE)
                    </span>
                    <span className="text-[10px] text-[#cbb6e2]">{bundlesDraft.length} paket</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    <input
                      value={bundleFormName}
                      onChange={(e) => setBundleFormName(e.target.value)}
                      placeholder="Nama Bundel (cth: Iblis + Ngejek)"
                      className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-[11px]"
                    />
                    <input
                      value={bundleFormBadge}
                      onChange={(e) => setBundleFormBadge(e.target.value)}
                      placeholder="Label Promo (cth: BEST DEAL)"
                      maxLength={16}
                      className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-[11px]"
                    />
                    <select
                      value={bundleFormSkin}
                      onChange={(e) => setBundleFormSkin(e.target.value)}
                      className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-[11px]"
                    >
                      {editableSkins.map((s) => (
                        <option key={s.id} value={s.id}>
                          Skin: {s.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={bundleFormEmote}
                      onChange={(e) => setBundleFormEmote(e.target.value)}
                      className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-[11px]"
                    >
                      {EMOTES.filter((e) => e.id !== 'wave').map((e) => (
                        <option key={e.id} value={e.id}>
                          Emote: {e.icon} {e.name}
                        </option>
                      ))}
                    </select>
                    <label className="space-y-0.5 text-[10px]">
                      <span className="text-[#ff8787]">Harga Asli (Rp, dicoret)</span>
                      <input
                        type="number"
                        min={1000}
                        step={1000}
                        value={bundleFormOrig}
                        onChange={(e) => setBundleFormOrig(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-[11px]"
                      />
                    </label>
                    <label className="space-y-0.5 text-[10px]">
                      <span className="text-[#63e6be]">Harga Promo (Rp)</span>
                      <input
                        type="number"
                        min={1000}
                        step={500}
                        value={bundleFormFinal}
                        onChange={(e) => setBundleFormFinal(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-[11px]"
                      />
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const skin = getNinjaSkin(bundleFormSkin);
                        const emote = getEmoteDef(bundleFormEmote);
                        const id = bundleFormId || `bundle_${Date.now()}`;
                        const nextItem: ShopBundleDef = {
                          id,
                          name: bundleFormName.trim() || `Bundel ${skin.name} + ${emote.shortLabel}`,
                          skinId: bundleFormSkin,
                          emoteId: bundleFormEmote,
                          currency: 'idr',
                          originalPrice: Math.max(bundleFormFinal, bundleFormOrig),
                          finalPrice: Math.max(1000, bundleFormFinal),
                          badge: bundleFormBadge.trim() || 'HEMAT',
                          description: `Skin ${skin.name} + Emote ${emote.name}`,
                          active: true,
                        };
                        const exists = bundlesDraft.some((b) => b.id === id);
                        const updated = exists
                          ? bundlesDraft.map((b) => (b.id === id ? nextItem : b))
                          : [nextItem, ...bundlesDraft];
                        void saveAllBundles(updated);
                        setBundleFormId('');
                        setBundleFormName('');
                      }}
                      className="flex-1 rounded-lg bg-[#ffd43b] py-1.5 font-pixel text-[8px] text-[#1a0b24]"
                    >
                      {bundleFormId ? 'UPDATE BUNDEL' : '+ TAMBAH BUNDEL'}
                    </button>
                    {bundleFormId && (
                      <button
                        type="button"
                        onClick={() => {
                          setBundleFormId('');
                          setBundleFormName('');
                        }}
                        className="rounded-lg border border-white/20 px-3 py-1.5 text-[10px] font-bold"
                      >
                        Batal
                      </button>
                    )}
                  </div>

                  {/* Active bundle list */}
                  <div className="space-y-1.5 pt-1">
                    {bundlesDraft.map((b) => {
                      const pr = resolveBundlePricing(b);
                      return (
                        <div
                          key={b.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#140b24] px-2.5 py-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[11px] font-bold text-[#fff3bf]">
                              {b.name}{' '}
                              {pr.hasDiscount && (
                                <span className="ml-1 rounded bg-red-600 px-1 text-[8px] text-white">
                                  -{pr.discountPercent}%
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-[#cbb6e2]">
                              <span className="line-through text-[#ff8787]">
                                {formatRupiah(pr.originalPrice)}
                              </span>{' '}
                              → <span className="text-[#63e6be]">{formatRupiah(pr.finalPrice)}</span> ·{' '}
                              {b.active !== false ? 'Aktif' : 'Nonaktif'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setBundleFormId(b.id);
                              setBundleFormName(b.name);
                              setBundleFormSkin(b.skinId);
                              setBundleFormEmote(b.emoteId);
                              setBundleFormOrig(b.originalPrice);
                              setBundleFormFinal(b.finalPrice);
                              setBundleFormBadge(b.badge || '');
                            }}
                            className="rounded border border-white/20 px-2 py-1 text-[9px] font-bold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void saveAllBundles(
                                bundlesDraft.map((x) =>
                                  x.id === b.id ? { ...x, active: x.active === false } : x
                                )
                              )
                            }
                            className="rounded border border-white/20 px-2 py-1 text-[9px] font-bold"
                          >
                            {b.active !== false ? 'Hide' : 'Show'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void saveAllBundles(bundlesDraft.filter((x) => x.id !== b.id))
                            }
                            className="rounded bg-red-950/70 p-1 text-red-300"
                            aria-label="Hapus bundel"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Section B: Skin Pricing & Discounts */}
                <div className="rounded-xl border border-emerald-400/30 bg-[#181633] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-pixel text-[9px] text-emerald-300">
                      HARGA &amp; DISKON SKIN
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void saveAllPricing(priceDrafts)}
                        className="rounded-lg bg-emerald-500 px-3 py-1 text-[10px] font-bold text-[#092017]"
                      >
                        Simpan Semua
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setPriceDrafts({});
                          void saveAllPricing(null);
                        }}
                        className="rounded-lg border border-white/20 px-2.5 py-1 text-[10px] font-bold text-[#d6c2ea]"
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                  <p className="text-[10px] text-[#b8a5cc]">
                    Ubah harga, mata uang, atau aktifkan diskon persen langsung tanpa edit kode.
                    Harga dicoret otomatis tampil di toko bila Diskon ON &amp; lebih murah dari harga asli.
                  </p>
                  <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {editableSkins.map((skin) => {
                      const ov = priceDrafts[skin.id] || {};
                      const resolved = resolveSkinPricing(skin, priceDrafts);
                      const discEnabled =
                        ov.discountEnabled !== undefined
                          ? ov.discountEnabled
                          : typeof skin.defaultDiscountPrice === 'number' && skin.defaultDiscountPrice > 0;
                      const discVal =
                        ov.discountPrice !== undefined && ov.discountPrice !== null
                          ? ov.discountPrice
                          : skin.defaultDiscountPrice ?? '';
                      return (
                        <div
                          key={skin.id}
                          className="rounded-lg border border-white/10 bg-[#120820] p-2 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-[#fff3bf]">
                              {skin.name}
                              {resolved.hasDiscount && (
                                <span className="ml-1.5 rounded bg-red-600 px-1 py-0.5 text-[8px] text-white">
                                  -{resolved.discountPercent}%
                                </span>
                              )}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updateDraftField(skin.id, { discountEnabled: !discEnabled })
                                }
                                className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                                  discEnabled
                                    ? 'bg-red-600 text-white'
                                    : 'bg-white/10 text-[#b8a5cc]'
                                }`}
                              >
                                {discEnabled ? 'DISKON ON' : 'DISKON OFF'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateDraftField(skin.id, { active: !resolved.active })
                                }
                                className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                                  resolved.active
                                    ? 'bg-emerald-700/70 text-emerald-100'
                                    : 'bg-white/10 text-[#ff8787]'
                                }`}
                              >
                                {resolved.active ? 'TAMPIL' : 'HIDE'}
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                            <select
                              value={resolved.currency}
                              onChange={(e) =>
                                updateDraftField(skin.id, {
                                  currency: e.target.value as SkinCurrency,
                                })
                              }
                              className="rounded border border-white/15 bg-[#1b102d] px-1.5 py-1"
                            >
                              {(['coins', 'crystals', 'souls', 'snowflakes', 'event_tokens', 'idr'] as SkinCurrency[]).map(
                                (c) => (
                                  <option key={c} value={c}>
                                    {CURRENCY_LABELS[c]}
                                  </option>
                                )
                              )}
                            </select>
                            <input
                              type="number"
                              min={0}
                              value={resolved.originalPrice}
                              onChange={(e) =>
                                updateDraftField(skin.id, {
                                  price: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              title="Harga asli"
                              placeholder="Asli"
                              className="rounded border border-white/15 bg-[#1b102d] px-1.5 py-1"
                            />
                            <input
                              type="number"
                              min={0}
                              value={discVal}
                              onChange={(e) =>
                                updateDraftField(skin.id, {
                                  discountPrice: e.target.value
                                    ? Math.max(0, Number(e.target.value) || 0)
                                    : null,
                                  discountEnabled: Boolean(e.target.value && Number(e.target.value) > 0),
                                })
                              }
                              title="Harga setelah diskon"
                              placeholder="Promo"
                              className="rounded border border-white/15 bg-[#1b102d] px-1.5 py-1 text-[#63e6be]"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB 3: QRIS ORDERS APPROVAL (Co-GM Read-Only) */}
          {tab === 'qris' && (
            <div className="space-y-2">
              {isCoGmOnly && (
                <div className="rounded-lg border border-sky-400/35 bg-sky-950/35 px-3 py-2 text-[10px] text-sky-200">
                  👁 Mode Executive: Kamu hanya bisa memantau antrean QRIS. Persetujuan akhir khusus GM Utama.
                </div>
              )}
              {qrisOrders.length === 0 ? (
                <p className="py-8 text-center text-[#b8a5cc]">
                  Belum ada permintaan pembayaran QRIS.
                </p>
              ) : (
                qrisOrders.map((o) => {
                  const typeLabel =
                    o.itemType === 'bundle'
                      ? 'BUNDEL'
                      : o.itemType === 'skin'
                        ? 'SKIN'
                        : o.itemType === 'nick_style'
                          ? 'GAYA NICK'
                          : o.itemType === 'wallpaper'
                            ? 'WALLPAPER'
                            : 'EMOTE';
                  const typeBadgeCls =
                    o.itemType === 'bundle'
                      ? 'bg-emerald-400/20 text-emerald-300'
                      : o.itemType === 'skin'
                        ? 'bg-[#ffd43b]/20 text-[#ffd43b]'
                        : o.itemType === 'nick_style'
                          ? 'bg-pink-400/20 text-pink-200'
                          : o.itemType === 'wallpaper'
                            ? 'bg-cyan-400/20 text-cyan-200'
                            : 'bg-purple-400/20 text-purple-200';
                  const displayItemName = o.itemName || o.emoteName || o.itemId;
                  const targetLabel =
                    o.isGift && o.recipientUsername
                      ? `🎁 GIFT dari ${o.username} → ${o.recipientUsername}`
                      : o.username;
                  return (
                    <div
                      key={o.id}
                      className={`rounded-xl border p-3 ${
                        o.status === 'pending'
                          ? 'border-amber-400/50 bg-amber-950/25'
                          : 'border-white/10 bg-[#221138]/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[8px] font-bold uppercase ${typeBadgeCls}`}
                            >
                              {typeLabel}
                            </span>
                            <span className="font-bold text-[#fff9db]">
                              {targetLabel} — {displayItemName}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#63e6be]">
                            {formatRupiah(o.amountIdr)} · Catatan: {o.senderNote}
                          </div>
                        </div>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                            o.status === 'pending'
                              ? 'bg-amber-400/20 text-amber-300'
                              : o.status === 'approved'
                                ? 'bg-emerald-400/20 text-emerald-300'
                                : 'bg-red-400/20 text-red-300'
                          }`}
                        >
                          {o.status}
                        </span>
                      </div>
                      {o.status === 'pending' && !isCoGmOnly && (
                        <div className="mt-2 flex gap-2">
                          <button
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await approveQrisOrder(o);
                                const dest = o.isGift && o.recipientUsername ? o.recipientUsername : o.username;
                                flash(
                                  'ok',
                                  `${typeLabel} ${displayItemName} dibuka untuk ${dest}!`
                                );
                              } catch (e) {
                                flash(
                                  'err',
                                  e instanceof Error ? e.message : 'Gagal menyetujui.'
                                );
                              } finally {
                                setBusy(false);
                              }
                            }}
                            className="flex-1 rounded-lg bg-emerald-500 py-1.5 font-bold text-[#092017]"
                          >
                            Setujui &amp; Buka
                          </button>
                          <button
                            onClick={() => void rejectQrisOrder(o.id)}
                            className="rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-1.5 font-bold text-red-200"
                          >
                            Tolak
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 4: SEASON RESET & REDEEM CODES */}
          {tab === 'season' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#ffd43b]/35 bg-[#221138] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-pixel text-[9px] text-[#ffd43b]">
                    RESET MINGGUAN (JUMAT 15:00 WIB)
                  </span>
                  {resetDue && (
                    <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                      SIAP RESET
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#d6c2ea]">
                  Musim aktif: <strong>{seasonLabel}</strong> ({seasonKey}). Tombol di bawah akan
                  membagikan hadiah Top 10 Klasik &amp; Kilat Puncak, mencatat riwayat juara, lalu
                  mereset papan skor.
                </p>
                <div className="grid grid-cols-1 gap-1 rounded-lg bg-[#120820] p-2 text-[10px]">
                  {SEASON_REWARD_SUMMARY_ROWS.map((r) => (
                    <div key={r.label} className="flex justify-between text-[#e5dbff]">
                      <span>{r.label}</span>
                      <span className="text-[#ffd43b]">
                        +{r.trophies} Trofi · +{r.coins} Koin · +{r.crystals} Crystal · +{r.exp} EXP
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  disabled={busy}
                  onClick={() => void handleSeasonReset()}
                  className="w-full rounded-lg bg-gradient-to-r from-[#9775fa] to-[#ffd43b] py-2 font-pixel text-[9px] text-[#1a0b24]"
                >
                  {busy ? 'MEMPROSES...' : 'RESET MUSIM & BAGIKAN HADIAH'}
                </button>
              </div>

              <div className="rounded-xl border border-emerald-400/30 bg-[#17222d] p-3 space-y-2">
                <div className="flex items-center gap-1.5 font-pixel text-[9px] text-emerald-300">
                  <Gift className="h-3.5 w-3.5" />
                  <span>BUAT KODE REDEEM</span>
                </div>
                <input
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  placeholder="KODE (cth: LEBARAN26)"
                  className="w-full rounded-lg border border-white/15 bg-[#0f1722] px-2.5 py-1.5 text-xs font-bold uppercase"
                />
                <div className="grid grid-cols-3 gap-1.5 text-[10px] sm:grid-cols-5">
                  <label>
                    Koin
                    <input
                      type="number"
                      value={codeCoins}
                      onChange={(e) => setCodeCoins(Number(e.target.value) || 0)}
                      className="mt-0.5 w-full rounded border border-white/15 bg-[#0f1722] px-1.5 py-1"
                    />
                  </label>
                  <label>
                    Crystal
                    <input
                      type="number"
                      value={codeCrystals}
                      onChange={(e) => setCodeCrystals(Number(e.target.value) || 0)}
                      className="mt-0.5 w-full rounded border border-white/15 bg-[#0f1722] px-1.5 py-1"
                    />
                  </label>
                  <label>
                    Salju
                    <input
                      type="number"
                      value={codeSnow}
                      onChange={(e) => setCodeSnow(Number(e.target.value) || 0)}
                      className="mt-0.5 w-full rounded border border-white/15 bg-[#0f1722] px-1.5 py-1"
                    />
                  </label>
                  <label>
                    Soul
                    <input
                      type="number"
                      value={codeSouls}
                      onChange={(e) => setCodeSouls(Number(e.target.value) || 0)}
                      className="mt-0.5 w-full rounded border border-white/15 bg-[#0f1722] px-1.5 py-1"
                    />
                  </label>
                  <label>
                    Token
                    <input
                      type="number"
                      value={codeTokens}
                      onChange={(e) => setCodeTokens(Number(e.target.value) || 0)}
                      className="mt-0.5 w-full rounded border border-white/15 bg-[#0f1722] px-1.5 py-1"
                    />
                  </label>
                </div>
                <label className="block text-[10px]">
                  <span className="font-semibold text-emerald-200">
                    Hadiah Skin (opsional — pilih skin bawaan atau kustom)
                  </span>
                  <select
                    value={codeSkinId}
                    onChange={(e) => setCodeSkinId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0f1722] px-2.5 py-1.5 text-[11px] text-white"
                  >
                    <option value="">-- Tanpa hadiah skin --</option>
                    <optgroup label="Skin Bawaan">
                      {getAllSkins(true, false)
                        .filter((s) => s.id !== 'default' && !s.isCustom)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            [{s.rarityLabel}] {s.name} ({s.id})
                          </option>
                        ))}
                    </optgroup>
                    {customSkins.length > 0 && (
                      <optgroup label="Skin Kustom GM">
                        {customSkins.map((s) => (
                          <option key={s.id} value={s.id}>
                            [{s.rarityLabel}] {s.name} {s.active === false ? '(Gudang)' : ''} ({s.id})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </label>
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await createRedeemCode({
                        code: newCode,
                        coins: codeCoins,
                        crystals: codeCrystals,
                        snowflakes: codeSnow,
                        souls: codeSouls,
                        eventTokens: codeTokens,
                        skinId: codeSkinId || null,
                      });
                      const skinNote = codeSkinId ? ` + Skin ${getNinjaSkin(codeSkinId).name}` : '';
                      flash('ok', `Kode ${newCode.toUpperCase()}${skinNote} siap dipakai!`);
                      setNewCode('');
                      setCodeSkinId('');
                    } catch (e) {
                      flash('err', e instanceof Error ? e.message : 'Gagal membuat kode.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full rounded-lg bg-emerald-500 py-1.5 font-bold text-[#092017]"
                >
                  Terbitkan Kode
                </button>

                {redeemCodes.length > 0 && (
                  <div className="space-y-1 pt-1">
                    {redeemCodes.map((c) => (
                      <div
                        key={c.code}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#0f1722] px-2.5 py-1.5 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-[#ffd43b]">{c.code}</span>
                          <span className="ml-2 text-[10px] text-[#b8a5cc]">
                            {c.coins}K · {c.crystals}C · {c.snowflakes}S · {c.souls || 0}So · {c.eventTokens}T
                          </span>
                          {c.skinId && (
                            <span className="ml-1.5 inline-block rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                              +Skin {getNinjaSkin(c.skinId).name}
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => void deleteRedeemCode(c.code)}
                          className="shrink-0 text-red-300 hover:text-red-200"
                          aria-label="Hapus kode"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: BAN & SCORE MODERATION */}
          {tab === 'ban' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-red-400/35 bg-red-950/25 p-3 space-y-2">
                <span className="font-pixel text-[9px] text-red-300">
                  {isCoGmOnly ? 'BAN SEMENTARA (MAKS 24 JAM)' : 'BLOKIR / BAN PEMAIN'}
                </span>
                <input
                  value={banId}
                  onChange={(e) => setBanId(e.target.value)}
                  placeholder="ID Ninja target"
                  className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-xs"
                />
                <input
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="Alasan ban"
                  className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-xs"
                />
                <select
                  value={banHours}
                  onChange={(e) => setBanHours(Number(e.target.value))}
                  className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-xs"
                >
                  {isCoGmOnly ? (
                    <>
                      <option value={1}>1 Jam</option>
                      <option value={6}>6 Jam</option>
                      <option value={12}>12 Jam</option>
                      <option value={24}>24 Jam (Maks)</option>
                    </>
                  ) : (
                    <>
                      <option value={0}>Permanen</option>
                      <option value={1}>1 Jam</option>
                      <option value={6}>6 Jam</option>
                      <option value={24}>24 Jam</option>
                      <option value={72}>3 Hari</option>
                      <option value={168}>7 Hari</option>
                    </>
                  )}
                </select>
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const rec = await banPlayerByNinjaId(
                        banId,
                        banReason,
                        banHours > 0 ? banHours * 3600 * 1000 : null,
                        { asCoGm: isCoGmOnly, actorUid }
                      );
                      flash('ok', `${rec.username} diblokir.`);
                      setBanId('');
                    } catch (e) {
                      flash('err', e instanceof Error ? e.message : 'Gagal memblokir.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full rounded-lg bg-red-600 py-1.5 font-bold text-white"
                >
                  {isCoGmOnly ? 'Ban Sementara' : 'Ban Pemain'}
                </button>
              </div>

              {!isCoGmOnly && (
                <div className="rounded-xl border border-amber-400/30 bg-[#221138] p-3 space-y-2">
                  <span className="font-pixel text-[9px] text-amber-300">
                    RESET SKOR PEMAIN (CHEATER)
                  </span>
                  <div className="flex gap-2">
                    <input
                      value={resetScoreId}
                      onChange={(e) => setResetScoreId(e.target.value)}
                      placeholder="ID Ninja"
                      className="flex-1 rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-xs"
                    />
                    <button
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const u = await gmResetPlayerScoresByNinjaId(resetScoreId);
                          flash('ok', `Skor Klasik & Kilat ${u} telah dihapus.`);
                          setResetScoreId('');
                        } catch (e) {
                          flash('err', e instanceof Error ? e.message : 'Gagal reset skor.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="rounded-lg bg-amber-500 px-3 py-1.5 font-bold text-[#1a0b24]"
                    >
                      Hapus Skor
                    </button>
                  </div>
                </div>
              )}

              {bans.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-pixel text-[9px] text-[#cbb6e2]">DAFTAR BAN</div>
                  {bans.map((b) => {
                    const isPerm = b.untilMs === null;
                    return (
                      <div
                        key={b.uid}
                        className="flex items-center justify-between rounded-lg border border-red-400/25 bg-[#221138] px-3 py-2"
                      >
                        <div>
                          <div className="font-bold text-red-200">{b.username}</div>
                          <div className="text-[10px] text-[#b8a5cc]">
                            {b.reason} ·{' '}
                            {b.untilMs ? formatRemainingDuration(b.untilMs - Date.now()) : 'Permanen'}
                          </div>
                        </div>
                        {(!isCoGmOnly || !isPerm) && (
                          <button
                            onClick={() => void unbanPlayer(b.uid)}
                            className="rounded-md bg-emerald-600/80 px-2.5 py-1 text-[10px] font-bold text-white"
                          >
                            Buka Ban
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: SPECIAL COSMETIC TITLES */}
          {tab === 'titles' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#ffd43b]/30 bg-[#221138] p-3 space-y-2">
                <span className="font-pixel text-[9px] text-[#ffd43b]">
                  ANGKAT GELAR KOSMETIK
                </span>
                <input
                  value={titleTargetId}
                  onChange={(e) => setTitleTargetId(e.target.value)}
                  placeholder="ID Ninja tujuan"
                  className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-xs"
                />
                <div className="flex gap-2">
                  {(['vip', 'chairman'] as SpecialTitleId[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setTitleType(st)}
                      className={`flex-1 rounded-lg border py-1.5 text-[11px] font-bold uppercase ${
                        titleType === st
                          ? 'border-[#ffd43b] bg-[#ffd43b]/20 text-[#fff3bf]'
                          : 'border-white/15 bg-black/20 text-[#cbb6e2]'
                      }`}
                    >
                      {st === 'vip' ? 'V.I.P' : 'Chairman'}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-[#b8a5cc]">
                  Gelar <strong>Executive</strong> diberikan otomatis saat pemain diangkat lewat tab <strong>Executive</strong>.
                </p>
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const rec = await assignSpecialTitleByNinjaId(titleTargetId, titleType);
                      flash('ok', `${rec.username} kini bergelar ${titleType.toUpperCase()}!`);
                      setTitleTargetId('');
                    } catch (e) {
                      flash('err', e instanceof Error ? e.message : 'Gagal memberi gelar.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full rounded-lg bg-[#ffd43b] py-1.5 font-bold text-[#1a0b24]"
                >
                  Berikan Gelar
                </button>
              </div>

              <div className="space-y-1.5">
                {titles.map((t) => (
                  <div
                    key={t.uid}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-[#221138] px-3 py-2"
                  >
                    <div>
                      <span className="font-bold text-[#fff9db]">{t.username}</span>
                      <span className="ml-2 rounded bg-[#ffd43b]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#ffd43b]">
                        {t.title}
                      </span>
                    </div>
                    <button
                      onClick={() => void revokeSpecialTitle(t.uid)}
                      className="rounded-md bg-red-950/70 px-2.5 py-1 text-[10px] font-bold text-red-200"
                    >
                      Cabut
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 7: EXECUTIVE STAFF MANAGEMENT (Owner GM Utama Only) */}
          {tab === 'cogm' && !isCoGmOnly && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#74c0fc]/35 bg-[#13223b] p-3 space-y-2">
                <div className="flex items-center gap-1.5">
                  <Shield className="h-4 w-4 text-[#74c0fc]" />
                  <span className="font-pixel text-[9px] text-[#d0ebff]">
                    ANGKAT / KELOLA EXECUTIVE
                  </span>
                </div>
                <p className="text-[10px] leading-relaxed text-[#c5dcf7]">
                  Executive dapat mengatur event rutin (Coin Raid, Salju, Soul, Musiman, Misi Guild),
                  banner siaran lobi, memantau antrean QRIS (lihat saja), dan ban sementara maksimal
                  24 jam. Musik global, Studio Skin, Kode Redeem, Reset Musim, Gelar, Ban Permanen,
                  dan persetujuan akhir QRIS tetap khusus GM Utama.
                </p>
                <div className="flex gap-2">
                  <input
                    value={coGmTargetId}
                    onChange={(e) => setCoGmTargetId(e.target.value)}
                    placeholder="ID Ninja yang diangkat Executive"
                    className="min-w-0 flex-1 rounded-lg border border-[#74c0fc]/35 bg-[#0f1726] px-2.5 py-1.5 text-xs text-white placeholder:text-white/40"
                  />
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const rec = await appointCoGmByNinjaId(coGmTargetId, actorUid);
                        flash('ok', `${rec.username} resmi diangkat sebagai Executive!`);
                        setCoGmTargetId('');
                      } catch (e) {
                        flash('err', e instanceof Error ? e.message : 'Gagal mengangkat Executive.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="shrink-0 rounded-lg bg-[#339af0] px-3 py-1.5 text-[11px] font-bold text-[#0b1929] hover:bg-[#4dabf7]"
                  >
                    Angkat
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-pixel text-[9px] text-[#cbb6e2]">
                  DAFTAR EXECUTIVE AKTIF ({coGms.length})
                </div>
                {coGms.length === 0 ? (
                  <p className="rounded-lg border border-white/10 bg-[#221138]/60 py-6 text-center text-[11px] text-[#b8a5cc]">
                    Belum ada Executive yang diangkat.
                  </p>
                ) : (
                  coGms.map((cg) => (
                    <div
                      key={cg.uid}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#74c0fc]/30 bg-[#181633] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Shield className="h-3.5 w-3.5 shrink-0 text-[#74c0fc]" />
                          <span className="truncate font-bold text-[#e7f5ff]">{cg.username}</span>
                        </div>
                        <div className="text-[10px] text-[#9fb8d6]">
                          Diangkat{' '}
                          {new Date(cg.appointedAtMs).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                      </div>
                      <button
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await revokeCoGm(cg.uid);
                            flash('ok', `Akses Executive ${cg.username} telah dicabut.`);
                          } catch (e) {
                            flash('err', e instanceof Error ? e.message : 'Gagal mencabut Executive.');
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="shrink-0 rounded-md bg-red-950/75 px-2.5 py-1 text-[10px] font-bold text-red-200 hover:bg-red-900"
                      >
                        Berhentikan
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
          {/* TAB 8: DIRECT STATS EDITOR & REAL PLAYER ACTIVITY OVERVIEW */}
          {tab === 'stats' && !isCoGmOnly && (
            <div className="space-y-3">
              {/* Real Player Count & Last Active List */}
              {(() => {
                const nowMs = Date.now();
                const entries = Object.entries(gmPresenceMap).sort(
                  (a, b) => b[1].lastSeenAtMs - a[1].lastSeenAtMs
                );
                const onlineCount = entries.filter(([, e]) =>
                  isPlayerOnline(e.lastSeenAtMs, nowMs, e.isOnline)
                ).length;
                return (
                  <div className="rounded-xl border border-[#74c0fc]/40 bg-[#171d33] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Users className="h-4 w-4 text-[#74c0fc]" />
                        <span className="font-pixel text-[9px] text-[#d0ebff]">
                          STATISTIK PEMAIN ASLI
                        </span>
                      </div>
                      <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-[#69db7c]">
                        Online: {onlineCount}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-center">
                      <div className="rounded-lg border border-white/10 bg-[#0e1426] p-2">
                        <div className="text-[10px] text-[#b8a5cc]">Total Pemain</div>
                        <div className="font-pixel mt-1 text-base text-[#ffd43b]">
                          {Math.max(gmTotalPlayers, entries.length)}
                        </div>
                      </div>
                      <div className="rounded-lg border border-white/10 bg-[#0e1426] p-2">
                        <div className="text-[10px] text-[#b8a5cc]">Aktif Sekarang</div>
                        <div className="font-pixel mt-1 text-base text-[#69db7c]">
                          {onlineCount}
                        </div>
                      </div>
                    </div>
                    <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-white/10 bg-[#0e1426] p-2">
                      {entries.length === 0 ? (
                        <p className="py-3 text-center text-[10px] text-[#a795b8]">
                          Belum ada data aktivitas pemain tercatat.
                        </p>
                      ) : (
                        entries.slice(0, 35).map(([uid, entry]) => {
                          const online = isPlayerOnline(entry.lastSeenAtMs, nowMs, entry.isOnline);
                          const displayName = gmPresenceNames[uid] || `${uid.slice(0, 10)}...`;
                          return (
                            <div
                              key={uid}
                              className="flex items-center justify-between gap-2 border-b border-white/5 py-1 text-[10px] last:border-b-0"
                            >
                              <span className="flex min-w-0 items-center gap-1.5 font-semibold text-[#f8efd4]">
                                <span
                                  className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
                                    online ? 'bg-[#69db7c]' : 'bg-[#6c6278]'
                                  }`}
                                />
                                <span className="truncate">{displayName}</span>
                              </span>
                              <span
                                className={`shrink-0 text-[9px] font-medium ${
                                  online ? 'text-[#69db7c]' : 'text-[#a795b8]'
                                }`}
                              >
                                {formatLastSeen(entry.lastSeenAtMs, nowMs, entry.isOnline)}
                              </span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Player Stats Editor */}
              <div className="rounded-xl border border-[#ffd43b]/40 bg-[#221138] p-3 space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal className="h-4 w-4 text-[#ffd43b]" />
                  <span className="font-pixel text-[9px] text-[#fff3bf]">
                    ATUR STATS PEMAIN
                  </span>
                </div>
                <p className="text-[10px] text-[#cbb6e2]">
                  Ubah Trofi, Level, Skor Bayangan, dan Waktu Kilat Puncak langsung dari panel GM tanpa buka Firebase.
                </p>
                <div className="flex gap-2">
                  <input
                    value={editPlayerQuery}
                    onChange={(e) => setEditPlayerQuery(e.target.value)}
                    placeholder="ID Ninja pemain (cth: Kage_99)"
                    className="min-w-0 flex-1 rounded-lg border border-[#ffd43b]/35 bg-[#120820] px-2.5 py-1.5 text-xs text-white placeholder:text-white/40"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const loaded = await gmLoadPlayerForEdit(editPlayerQuery);
                        setEditPlayerData(loaded);
                        setEditTrophies(String(loaded.trophies));
                        setEditLevel(String(loaded.level));
                        setEditClassicScore(loaded.classicScore !== null ? String(loaded.classicScore) : '');
                        setEditRushSec(
                          loaded.rushTimeMs !== null ? (loaded.rushTimeMs / 1000).toFixed(2) : ''
                        );
                        flash('ok', `Data ${loaded.username} dimuat!`);
                      } catch (e) {
                        setEditPlayerData(null);
                        flash('err', e instanceof Error ? e.message : 'Gagal memuat pemain.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="shrink-0 cursor-pointer rounded-lg bg-[#ffd43b] px-3 py-1.5 text-[11px] font-bold text-[#1a0b24]"
                  >
                    Cari
                  </button>
                </div>

                {editPlayerData && (
                  <div className="space-y-2 rounded-lg border border-white/15 bg-[#140a24] p-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#fff3bf]">{editPlayerData.username}</span>
                      <span className="text-[9px] text-[#b8a5cc] truncate max-w-[140px]">
                        UID: {editPlayerData.uid.slice(0, 10)}...
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                      <label className="space-y-0.5">
                        <span className="text-[#ffd43b]">Trofi Duel</span>
                        <input
                          type="number"
                          min={0}
                          max={1000000}
                          value={editTrophies}
                          onChange={(e) => setEditTrophies(e.target.value)}
                          className="w-full rounded border border-white/20 bg-[#0d0718] px-2 py-1 text-xs text-white"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[#63e6be]">Level Akun</span>
                        <input
                          type="number"
                          min={1}
                          max={1000}
                          value={editLevel}
                          onChange={(e) => setEditLevel(e.target.value)}
                          className="w-full rounded border border-white/20 bg-[#0d0718] px-2 py-1 text-xs text-white"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[#ff8787]">Skor Bayangan (kosong = skip)</span>
                        <input
                          type="number"
                          min={1}
                          max={500000}
                          placeholder="mis. 4500"
                          value={editClassicScore}
                          onChange={(e) => setEditClassicScore(e.target.value)}
                          className="w-full rounded border border-white/20 bg-[#0d0718] px-2 py-1 text-xs text-white placeholder:text-white/30"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[#74c0fc]">Kilat Puncak (detik)</span>
                        <input
                          type="number"
                          step="0.01"
                          min={1}
                          max={600}
                          placeholder="mis. 15.25"
                          value={editRushSec}
                          onChange={(e) => setEditRushSec(e.target.value)}
                          className="w-full rounded border border-white/20 bg-[#0d0718] px-2 py-1 text-xs text-white placeholder:text-white/30"
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const classicVal = editClassicScore.trim()
                            ? Math.floor(Number(editClassicScore))
                            : null;
                          const rushVal = editRushSec.trim()
                            ? Math.round(Number(editRushSec) * 1000)
                            : null;
                          await gmUpdatePlayerStats({
                            uid: editPlayerData.uid,
                            username: editPlayerData.username,
                            trophies: Number(editTrophies) || 0,
                            level: Number(editLevel) || 1,
                            classicScore: classicVal && classicVal > 0 ? classicVal : null,
                            rushTimeMs: rushVal && rushVal > 0 ? rushVal : null,
                            isGameMaster: editPlayerData.isGameMaster,
                            specialTitle: editPlayerData.specialTitle,
                          });
                          flash('ok', `Stats ${editPlayerData.username} berhasil disimpan!`);
                        } catch (e) {
                          flash('err', e instanceof Error ? e.message : 'Gagal menyimpan stats pemain.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="pixel-btn font-pixel w-full cursor-pointer bg-[#2b8a3e] py-2 text-[9px] text-white"
                    >
                      SIMPAN STATS PEMAIN
                    </button>
                  </div>
                )}
              </div>

              {/* Guild Stats Editor */}
              <div className="rounded-xl border border-[#63e6be]/40 bg-[#122624] p-3 space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <Shield className="h-4 w-4 text-[#63e6be]" />
                  <span className="font-pixel text-[9px] text-[#96f2d7]">
                    ATUR LEVEL GUILD
                  </span>
                </div>
                <p className="text-[10px] text-[#b2e2da]">
                  Cari guild asli berdasarkan nama atau tag 5 karakter, lalu atur Level (EXP otomatis disesuaikan), Menang, dan Kalah.
                </p>
                <div className="flex gap-2">
                  <input
                    value={editGuildQuery}
                    onChange={(e) => setEditGuildQuery(e.target.value)}
                    placeholder="Nama atau tag guild (cth: K87JH)"
                    className="min-w-0 flex-1 rounded-lg border border-[#63e6be]/35 bg-[#0c1a19] px-2.5 py-1.5 text-xs text-white placeholder:text-white/40"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const found = await gmFindGuildForEdit(editGuildQuery);
                        setEditGuildData(found);
                        setEditGuildLevel(String(found.level));
                        setEditGuildWins(String(found.wins));
                        setEditGuildLosses(String(found.losses));
                        flash('ok', `Guild ${found.name} (#${found.tag}) dimuat!`);
                      } catch (e) {
                        setEditGuildData(null);
                        flash('err', e instanceof Error ? e.message : 'Gagal memuat guild.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="shrink-0 cursor-pointer rounded-lg bg-[#63e6be] px-3 py-1.5 text-[11px] font-bold text-[#09211d]"
                  >
                    Cari
                  </button>
                </div>

                {editGuildData && (
                  <div className="space-y-2 rounded-lg border border-white/15 bg-[#0a1716] p-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#96f2d7]">
                        {editGuildData.name} <span className="text-[#ffd43b]">#{editGuildData.tag}</span>
                      </span>
                      <span className="text-[10px] text-[#b2e2da]">
                        {editGuildData.memberCount}/25 anggota
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[10px]">
                      <label className="space-y-0.5">
                        <span className="text-[#ffd43b]">Level</span>
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={editGuildLevel}
                          onChange={(e) => setEditGuildLevel(e.target.value)}
                          className="w-full rounded border border-white/20 bg-[#06100f] px-2 py-1 text-xs text-white"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-emerald-300">Menang</span>
                        <input
                          type="number"
                          min={0}
                          max={100000}
                          value={editGuildWins}
                          onChange={(e) => setEditGuildWins(e.target.value)}
                          className="w-full rounded border border-white/20 bg-[#06100f] px-2 py-1 text-xs text-white"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-red-300">Kalah</span>
                        <input
                          type="number"
                          min={0}
                          max={100000}
                          value={editGuildLosses}
                          onChange={(e) => setEditGuildLosses(e.target.value)}
                          className="w-full rounded border border-white/20 bg-[#06100f] px-2 py-1 text-xs text-white"
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const saved = await gmUpdateGuildStats({
                            guildId: editGuildData.guildId,
                            level: Number(editGuildLevel) || 1,
                            wins: Number(editGuildWins) || 0,
                            losses: Number(editGuildLosses) || 0,
                          });
                          setEditGuildData((prev) => (prev ? { ...prev, ...saved } : prev));
                          flash(
                            'ok',
                            `Guild ${editGuildData.name} diatur ke Lv.${saved.level} (${saved.exp.toLocaleString('id-ID')} EXP)!`
                          );
                        } catch (e) {
                          flash('err', e instanceof Error ? e.message : 'Gagal menyimpan stats guild.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="pixel-btn font-pixel w-full cursor-pointer bg-[#0ca678] py-2 text-[9px] text-white"
                    >
                      SIMPAN STATS GUILD
                    </button>
                  </div>
                )}
              </div>

              {/* Direct GM Gift (includes archived / hidden / seasonal items like Santa Rusa) */}
              {(() => {
                const giftSkins = getAllSkins(true, false).filter((s) => s.id !== 'default' && !s.gmOnly);
                const giftWalls = getAllWallpapers(true, false).filter((w) => w.id !== 'default' && !w.gmOnly);
                const giftNicks = NICK_STYLES.filter((n) => n.id !== 'default');
                const giftEmotes = EMOTES.filter((e) => e.id !== 'wave');
                return (
                  <div className="space-y-2 rounded-xl border border-pink-400/35 bg-[#241328] p-3">
                    <div className="flex items-center gap-1.5">
                      <Gift className="h-3.5 w-3.5 text-pink-300" />
                      <span className="font-pixel text-[9px] text-pink-200">
                        KIRIM HADIAH GM (TERMASUK ARSIP / GUDANG)
                      </span>
                    </div>
                    <p className="text-[10px] text-pink-100/80">
                      Skin event/arsip seperti <strong>Santa Rusa</strong> yang disembunyikan dari Shop tetap bisa dikirim langsung ke inventori pemain di sini.
                    </p>
                    <input
                      value={gmGiftNinjaId}
                      onChange={(e) => setGmGiftNinjaId(e.target.value)}
                      maxLength={20}
                      placeholder="ID Ninja penerima (tanpa @)..."
                      className="w-full rounded-lg border border-white/15 bg-[#120816] px-2.5 py-1.5 text-xs text-white"
                    />
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <select
                        value={gmGiftType}
                        onChange={(e) => {
                          const next = e.target.value as 'skin' | 'wallpaper' | 'nick_style' | 'emote';
                          setGmGiftType(next);
                          if (next === 'skin') setGmGiftItemId(giftSkins[0]?.id ?? '');
                          else if (next === 'wallpaper') setGmGiftItemId(giftWalls[0]?.id ?? '');
                          else if (next === 'nick_style') setGmGiftItemId(giftNicks[0]?.id ?? '');
                          else setGmGiftItemId(giftEmotes[0]?.id ?? '');
                        }}
                        className="w-full rounded-lg border border-white/15 bg-[#120816] px-2 py-1.5 text-xs text-white"
                      >
                        <option value="skin">Skin Ninja</option>
                        <option value="wallpaper">Wallpaper Profil</option>
                        <option value="nick_style">Gaya Nick</option>
                        <option value="emote">Emote</option>
                      </select>
                      <select
                        value={gmGiftItemId}
                        onChange={(e) => setGmGiftItemId(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-[#120816] px-2 py-1.5 text-xs text-white"
                      >
                        {gmGiftType === 'skin' &&
                          giftSkins.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} {s.active === false ? '(Gudang)' : ''}
                            </option>
                          ))}
                        {gmGiftType === 'wallpaper' &&
                          giftWalls.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name} {w.active === false ? '(Gudang)' : ''}
                            </option>
                          ))}
                        {gmGiftType === 'nick_style' &&
                          giftNicks.map((n) => (
                            <option key={n.id} value={n.id}>
                              {n.name}
                            </option>
                          ))}
                        {gmGiftType === 'emote' &&
                          giftEmotes.map((em) => (
                            <option key={em.id} value={em.id}>
                              {em.shortLabel}
                            </option>
                          ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        if (!gmGiftNinjaId.trim() || !gmGiftItemId) {
                          flash('err', 'Isi ID Ninja penerima dan pilih item dulu.');
                          return;
                        }
                        setBusy(true);
                        try {
                          const target = await lookupPlayerByNinjaId(gmGiftNinjaId.trim());
                          await gmDirectGiftItem(target, {
                            itemType: gmGiftType,
                            itemId: gmGiftItemId,
                          });
                          flash(
                            'ok',
                            `Hadiah berhasil dikirim langsung ke inventori @${target.username}!`
                          );
                          setGmGiftNinjaId('');
                        } catch (e) {
                          flash(
                            'err',
                            e instanceof Error ? e.message : 'Gagal mengirim hadiah.'
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="pixel-btn font-pixel w-full cursor-pointer bg-pink-600 py-2 text-[9px] text-white hover:bg-pink-500"
                    >
                      KIRIM KE INVENTORI PEMAIN
                    </button>
                  </div>
                );
              })()}

              {/* Database Cleanup (Owner only, zero Firebase Console needed) */}
              <div className="space-y-2 rounded-xl border border-amber-400/35 bg-[#231b10] p-3">
                <div className="flex items-center gap-1.5">
                  <Trash2 className="h-3.5 w-3.5 text-amber-300" />
                  <span className="font-pixel text-[9px] text-amber-200">
                    BERSIHKAN DATA LAMA DATABASE
                  </span>
                </div>
                <p className="text-[10px] text-amber-100/80">
                  Hapus otomatis arsip lama yang sudah tidak terpakai (berita kedaluwarsa, order QRIS selesai &gt;30 hari, hadiah sudah diklaim &gt;14 hari, &amp; klaim musim &gt;60 hari) langsung dari sini tanpa buka Firebase Console. Log kode redeem tetap disimpan agar kode lama tidak bisa diklaim dua kali.
                </p>
                {cleanupSummary && (
                  <div className="rounded-lg border border-amber-300/25 bg-black/30 px-2.5 py-1.5 text-[10px] text-amber-100">
                    {cleanupSummary}
                  </div>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setCleanupSummary(null);
                    try {
                      const res = await gmCleanupOldRecords();
                      const skipNote =
                        res.skipped.length > 0 ? ` (Dilewati: ${res.skipped.join(', ')})` : '';
                      const text =
                        res.totalDeleted === 0
                          ? `Database sudah rapi — tidak ada data lama yang perlu dihapus saat ini.${skipNote}`
                          : `Berhasil hapus ${res.totalDeleted} data lama (Berita: ${res.expiredNews}, QRIS: ${res.oldQrisOrders}, Gift: ${res.claimedGifts}, Klaim Musim: ${res.claimedSeasonClaims}).${skipNote}`;
                      setCleanupSummary(text);
                      flash('ok', text);
                    } catch (e) {
                      flash(
                        'err',
                        e instanceof Error ? e.message : 'Gagal membersihkan data lama.'
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="pixel-btn font-pixel w-full cursor-pointer bg-amber-600 py-2 text-[9px] text-white hover:bg-amber-500"
                >
                  BERSIHKAN SEKARANG
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
