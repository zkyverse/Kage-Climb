import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { DuelArena } from './components/DuelArena';
import { DuelLobbyModal } from './components/DuelLobbyModal';
import { QrisPurchaseModal, QrisTargetItem } from './components/EmoteBar';
import { EventModal } from './components/EventModal';
import { GameOverModal, PauseModal } from './components/GameModals';
import { GmPanelModal } from './components/GmPanelModal';
import { HudOverlay } from './components/HudOverlay';
import { InventoryModal } from './components/InventoryModal';
import { LeaderboardModal, LeaderboardTab } from './components/LeaderboardModal';
import { PlayerInspectModal } from './components/PlayerInspectModal';
import { ShopModal } from './components/ShopModal';
import { SocialModal, SocialTabId } from './components/SocialModal';
import { ActiveWarDuelContext } from './components/social/GuildWarsTab';
import { TitleOverlay } from './components/TitleOverlay';
import { TitleTiersModal } from './components/TitleTiersModal';
import { setActiveBgmTrack } from './game/audio';
import {
  getBotClassicEntries,
  getBotLevelEntries,
  getBotRushEntries,
  getBotTrophyEntries,
} from './game/bots';
import { EmoteId } from './game/emotes';
import { KageClimbEngine } from './game/engine';
import {
  DEFAULT_GLOBAL_EVENTS,
  GlobalEventsConfig,
  getEffectiveCoinRainState,
  getEffectiveSeasonalEvent,
  isBroadcastBannerActive,
  isGuildMissionActive,
  isSnowEventActive,
  isSoulEventActive,
} from './game/events';
import { calculateRunAccountExp, getAccountLevelInfo } from './game/levels';
import { rankLeaderboard, rankRushLeaderboard } from './game/logic';
import { isNickStyleUnlocked } from './game/nickStyles';
import { getTitleRank, isGameMasterAccount } from './game/ranks';
import { SeasonClaimDoc } from './game/seasons';
import { NinjaSkinDef, isSkinUnlocked, registerCustomSkins } from './game/skins';
import {
  ProfileWallpaperDef,
  isWallpaperUnlocked,
  setCustomWallpapers as registerCustomWallpapers,
} from './game/wallpapers';
import {
  DEFAULT_WEEKLY_MISSION,
  loadWeeklyProgressLocal,
  recordWeeklyRankedDuel,
  recordWeeklySoloRun,
  sanitizeWeeklyMissionConfig,
  saveWeeklyProgressLocal,
} from './game/weeklyMission';
import { loadLeaderboard, loadMuted } from './game/storage';
import {
  LEADERBOARD_LIMIT,
  type GameMode,
  type HudSnapshot,
  type LeaderboardEntry,
  type LevelLeaderboardEntry,
  type RushLeaderboardEntry,
  type Side,
  type TrophyLeaderboardEntry,
} from './game/types';
import {
  getExpectedTelegramUid,
  isTelegramMiniApp,
  shouldReauthTelegramAccount,
} from './game/telegram';
import { auth } from './firebase';
import {
  PlayerProfile,
  addAccountExp,
  ensureUserProfile,
  isExplicitAuthInProgress,
  loginWithTelegramMiniApp,
  logoutAccount,
  resetPlayerSnowflakesForEpoch,
  subscribeAuthState,
  touchLastPlayedAt,
} from './services/authService';
import {
  BanRecord,
  GiftDoc,
  QrisOrderDoc,
  addWalletCurrency,
  checkUserBan,
  claimIncomingGift,
  claimSeasonReward,
  equipNickStyle,
  equipNinjaSkin,
  equipProfileWallpaper,
  executeWeeklySeasonReset,
  subscribeCustomSkins,
  subscribeCustomWallpapers,
  subscribeGlobalEvents,
  subscribeMyCoGmStatus,
  subscribeMyIncomingGifts,
  subscribeMyQrisOrders,
  subscribeMySeasonClaims,
} from './services/economyService';
import { getCurrentSeasonKey, isSeasonResetDue } from './game/seasons';
import {
  DuelRoomData,
  fetchCloudClassicLeaderboard,
  fetchCloudLevelLeaderboard,
  fetchCloudRushLeaderboard,
  submitCloudClassicScore,
  submitCloudRushScore,
  syncCloudLevelEntry,
} from './services/gameCloudService';
import {
  recordGuildMissionClimb,
  recordGuildWarRoundResult,
  subscribeFriendUnreadCount,
  subscribeFriendships,
  subscribeGuildUnreadCount,
  updateMyPresence,
} from './services/socialService';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<KageClimbEngine | null>(null);
  const submittedRunKeyRef = useRef<string | null>(null);

  const [selectedMode, setSelectedMode] = useState<GameMode>('classic');
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showSocialModal, setShowSocialModal] = useState(false);
  const [socialInitialTab, setSocialInitialTab] = useState<SocialTabId>('friends');
  const [socialInitialFriendUid, setSocialInitialFriendUid] = useState<string | null>(null);
  const [activeFriendDuelUid, setActiveFriendDuelUid] = useState<string | null>(null);
  const [socialFromDuelLobby, setSocialFromDuelLobby] = useState(false);
  const [showShopModal, setShowShopModal] = useState(false);
  const [showInventoryModal, setShowInventoryModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showGmPanel, setShowGmPanel] = useState(false);
  const [isCoGm, setIsCoGm] = useState(false);
  const [coGmLoaded, setCoGmLoaded] = useState(false);
  const [showTitleTiersModal, setShowTitleTiersModal] = useState(false);
  const [showDuelLobby, setShowDuelLobby] = useState(false);
  const [inspectTarget, setInspectTarget] = useState<{
    uid?: string | null;
    ninjaId?: string | null;
    isSelf?: boolean;
  } | null>(null);
  const [buyingQrisItem, setBuyingQrisItem] = useState<QrisTargetItem | null>(null);
  const [friendPairIds, setFriendPairIds] = useState<string[]>([]);
  const [friendUids, setFriendUids] = useState<string[]>([]);
  const [friendUnreadTotal, setFriendUnreadTotal] = useState(0);
  const [friendUnreadByPair, setFriendUnreadByPair] = useState<Record<string, number>>({});
  const [guildUnreadCount, setGuildUnreadCount] = useState(0);
  const [activeDuelRoom, setActiveDuelRoom] = useState<DuelRoomData | null>(null);
  const [activeWarContext, setActiveWarContext] = useState<ActiveWarDuelContext | null>(null);
  const [eventsConfig, setEventsConfig] = useState<GlobalEventsConfig>(DEFAULT_GLOBAL_EVENTS);
  const [eventsLoadedFromServer, setEventsLoadedFromServer] = useState(false);
  const [customSkins, setCustomSkins] = useState<NinjaSkinDef[]>([]);
  const [customSkinsLoaded, setCustomSkinsLoaded] = useState(false);
  const [customWallpapers, setCustomWallpapers] = useState<ProfileWallpaperDef[]>([]);
  const [customWallpapersLoaded, setCustomWallpapersLoaded] = useState(false);
  const [myQrisOrders, setMyQrisOrders] = useState<QrisOrderDoc[]>([]);
  const [mySeasonClaims, setMySeasonClaims] = useState<SeasonClaimDoc[]>([]);
  const [myIncomingGifts, setMyIncomingGifts] = useState<GiftDoc[]>([]);
  const [banRecord, setBanRecord] = useState<BanRecord | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [eventTickNow, setEventTickNow] = useState(() => Date.now());
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') !== '1';
  });
  const [splashProgress, setSplashProgress] = useState(14);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const [cloudClassic, setCloudClassic] = useState<LeaderboardEntry[]>([]);
  const [cloudRush, setCloudRush] = useState<RushLeaderboardEntry[]>([]);
  const [cloudLevel, setCloudLevel] = useState<LevelLeaderboardEntry[]>([]);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [leaderboardTab, setLeaderboardTab] = useState<LeaderboardTab>('rush');
  const [highlightEntryId, setHighlightEntryId] = useState<string | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<
    'idle' | 'saving' | 'saved_online' | 'saved_local' | 'login_hint'
  >('idle');

  const [hud, setHud] = useState<HudSnapshot>(() => {
    const initialBoard = loadLeaderboard();
    return {
      mode: 'classic',
      phase: 'title',
      score: 0,
      bestScore: initialBoard.length > 0 ? initialBoard[0].score : 0,
      height: 0,
      targetHeight: null,
      timeElapsedMs: 0,
      timeRemainingMs: 0,
      coins: 0,
      snowflakes: 0,
      souls: 0,
      comboCount: 0,
      comboMultiplier: 1,
      comboTimer: 0,
      stunRemaining: 0,
      biome: 'dusk',
      playerSide: 'left',
      muted: loadMuted(),
      runSummary: null,
    };
  });

  const inDuel = Boolean(activeDuelRoom && profile);

  const tgAutoLoginTriedRef = useRef(false);

  // Subscribe to Firebase Auth state (guarded so registration writes never race)
  useEffect(() => {
    const unsub = subscribeAuthState((user) => {
      const expectedTgUid = getExpectedTelegramUid();
      if (!user) {
        setProfile(null);
        if (isTelegramMiniApp() && !tgAutoLoginTriedRef.current && !isExplicitAuthInProgress()) {
          tgAutoLoginTriedRef.current = true;
          void loginWithTelegramMiniApp()
            .then((p) => {
              setProfile(p);
            })
            .catch(() => {
              // Silent fallback: player can still sign in manually with Ninja ID/email
            });
        }
        return;
      }
      if (isExplicitAuthInProgress()) {
        return;
      }
      // Guard against Telegram WebView reusing a cached Firebase tg_* session after switching Telegram accounts
      if (shouldReauthTelegramAccount(user.uid, expectedTgUid)) {
        if (!tgAutoLoginTriedRef.current) {
          tgAutoLoginTriedRef.current = true;
          setProfile(null);
          void loginWithTelegramMiniApp()
            .then((p) => {
              setProfile(p);
            })
            .catch(() => {
              // Never leave the previous Telegram account's data visible on mismatch
              setProfile(null);
              void logoutAccount().catch(() => undefined);
            });
        }
        return;
      }
      void ensureUserProfile(user)
        .then((p) => {
          setProfile(p);
        })
        .catch(() => {
          const fallbackName = (user.displayName || 'Ninja').trim().slice(0, 16) || 'Ninja';
          setProfile({
            uid: user.uid,
            username: fallbackName,
            usernameLower: fallbackName.toLowerCase(),
            displayName: fallbackName,
            email: user.email || '',
            trophies: 0,
            isGameMaster: isGameMasterAccount(user.email),
            coins: 0,
            crystals: 0,
            snowflakes: 0,
            souls: 0,
            eventTokens: 0,
            ownedSkins: ['default'],
            equippedSkin: 'default',
            ownedEmotes: ['wave'],
            ownedNickStyles: ['default'],
            equippedNickStyle: 'default',
            ownedWallpapers: ['default'],
            equippedWallpaper: 'default',
            bio: '',
            specialTitle: null,
          });
        });
    });
    return unsub;
  }, []);

  // Splash loading bar ("Memuat data...") shown for ~4s on app open
  useEffect(() => {
    if (!showSplash) return;
    const t1 = window.setTimeout(() => setSplashProgress(22), 400);
    const t2 = window.setTimeout(() => setSplashProgress(48), 1200);
    const t3 = window.setTimeout(() => setSplashProgress(74), 2200);
    const t4 = window.setTimeout(() => setSplashProgress(92), 3100);
    const t5 = window.setTimeout(() => setSplashProgress(100), 3600);
    const done = window.setTimeout(() => setShowSplash(false), 4000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      window.clearTimeout(t5);
      window.clearTimeout(done);
    };
  }, [showSplash]);

  // Subscribe to GM global events config, custom skins registry & refresh WIB clock every 30s
  useEffect(() => {
    const unsubEvents = subscribeGlobalEvents(setEventsConfig, (loaded) => {
      setEventsLoadedFromServer(loaded);
    });
    const unsubSkins = subscribeCustomSkins((skins) => {
      registerCustomSkins(skins);
      setCustomSkins(skins);
      setCustomSkinsLoaded(true);
    });
    const unsubWallpapers = subscribeCustomWallpapers((items) => {
      registerCustomWallpapers(items);
      setCustomWallpapers(items);
      setCustomWallpapersLoaded(true);
    });
    const interval = window.setInterval(() => setEventTickNow(Date.now()), 30000);
    return () => {
      unsubEvents();
      unsubSkins();
      unsubWallpapers();
      window.clearInterval(interval);
    };
  }, []);

  // Client-side fallback auto-reset on Friday 15:00 WIB when GM Utama opens the app
  // (skipped cleanly if server cron already archived this seasonKey)
  const autoResetAttemptedKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!eventsLoadedFromServer || !profile?.isGameMaster) return;
    if (!isSeasonResetDue(eventTickNow, eventsConfig.lastResetSeasonKey)) return;
    const seasonKey = getCurrentSeasonKey(eventTickNow);
    if (autoResetAttemptedKeyRef.current === seasonKey) return;
    autoResetAttemptedKeyRef.current = seasonKey;
    void executeWeeklySeasonReset(eventsConfig, { skipIfAlreadyArchived: true })
      .then((res) => {
        if (!res.skipped) {
          showToast(
            `Reset otomatis ${res.seasonLabel} selesai! (${res.classicCount} Klasik & ${res.rushCount} Kilat)`
          );
        }
      })
      .catch(() => {
        // Silent fallback: GM can still retry manually from Panel GM -> Musim
      });
  }, [eventsLoadedFromServer, profile?.isGameMaster, eventTickNow, eventsConfig]);

  // Subscribe to per-user ban status, season reward claims, and QRIS orders
  useEffect(() => {
    if (!profile?.uid) {
      setBanRecord(null);
      setMySeasonClaims([]);
      setMyQrisOrders([]);
      setMyIncomingGifts([]);
      setIsCoGm(false);
      setCoGmLoaded(false);
      return;
    }
    const uid = profile.uid;
    let active = true;
    setCoGmLoaded(false);
    void checkUserBan(uid).then((rec) => {
      if (active) setBanRecord(rec);
    });
    const unsubClaims = subscribeMySeasonClaims(uid, setMySeasonClaims);
    const unsubOrders = subscribeMyQrisOrders(uid, setMyQrisOrders);
    const unsubGifts = subscribeMyIncomingGifts(uid, setMyIncomingGifts);
    const unsubCoGm = subscribeMyCoGmStatus(uid, (flag) => {
      if (!active) return;
      setIsCoGm(flag);
      setCoGmLoaded(true);
    });
    return () => {
      active = false;
      unsubClaims();
      unsubOrders();
      unsubGifts();
      unsubCoGm();
    };
  }, [profile?.uid]);

  // If Executive status is revoked (or absent), gracefully revert unowned shop items to default
  useEffect(() => {
    if (!profile || !coGmLoaded || !customSkinsLoaded || profile.isGameMaster || isCoGm) return;
    const accountLevel =
      profile.accountLevel ?? getAccountLevelInfo(profile.accountExp || 0).level;
    const curSkin = profile.equippedSkin ?? 'default';
    const curNick = profile.equippedNickStyle ?? 'default';
    if (
      curSkin !== 'default' &&
      !isSkinUnlocked(curSkin, profile.ownedSkins ?? ['default'], false, accountLevel, false)
    ) {
      setProfile((prev) => (prev ? { ...prev, equippedSkin: 'default' } : prev));
      void equipNinjaSkin(profile, 'default', false).catch(() => undefined);
    }
    if (
      curNick !== 'default' &&
      !isNickStyleUnlocked(curNick, profile.ownedNickStyles ?? ['default'], false, false)
    ) {
      setProfile((prev) => (prev ? { ...prev, equippedNickStyle: 'default' } : prev));
      void equipNickStyle(profile, 'default', false).catch(() => undefined);
    }
    const curWp = profile.equippedWallpaper ?? 'default';
    if (
      customWallpapersLoaded &&
      curWp !== 'default' &&
      !isWallpaperUnlocked(curWp, profile.ownedWallpapers ?? ['default'], false, false)
    ) {
      setProfile((prev) => (prev ? { ...prev, equippedWallpaper: 'default' } : prev));
      void equipProfileWallpaper(profile, 'default', false).catch(() => undefined);
    }
  }, [
    profile,
    coGmLoaded,
    customSkinsLoaded,
    customWallpapersLoaded,
    isCoGm,
    customSkins,
    customWallpapers,
  ]);

  // Sync GM-selected global BGM track
  useEffect(() => {
    setActiveBgmTrack(eventsConfig.activeBgmId || 'default', false);
  }, [eventsConfig.activeBgmId]);

  // Subscribe to friendships & unread chat notification counts
  useEffect(() => {
    if (!profile?.uid) {
      setFriendPairIds([]);
      setFriendUids([]);
      setFriendUnreadTotal(0);
      setFriendUnreadByPair({});
      setGuildUnreadCount(0);
      return;
    }
    const unsubFriends = subscribeFriendships(profile.uid, (list) => {
      setFriendPairIds(list.map((f) => f.pairId));
      setFriendUids(list.map((f) => f.friendUid).filter(Boolean));
    });
    const unsubGuildUnread = subscribeGuildUnreadCount(
      profile.uid,
      profile.guildId,
      setGuildUnreadCount
    );
    return () => {
      unsubFriends();
      unsubGuildUnread();
    };
  }, [profile?.uid, profile?.guildId]);

  useEffect(() => {
    if (!profile?.uid || friendPairIds.length === 0) {
      setFriendUnreadTotal(0);
      setFriendUnreadByPair({});
      return;
    }
    return subscribeFriendUnreadCount(profile.uid, friendPairIds, (total, byPair) => {
      setFriendUnreadTotal(total);
      setFriendUnreadByPair(byPair);
    });
  }, [profile?.uid, friendPairIds]);

  // Online presence heartbeat (every 25s while visible + focus/online + pagehide offline signal)
  useEffect(() => {
    if (!profile?.uid) return;
    const uid = profile.uid;
    void updateMyPresence(uid, true);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void updateMyPresence(uid, true);
      }
    }, 25_000);
    const onVisChange = () => {
      void updateMyPresence(uid, document.visibilityState === 'visible');
    };
    const onFocusOrOnline = () => {
      void updateMyPresence(uid, true);
    };
    const onPageHide = () => {
      void updateMyPresence(uid, false);
    };
    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('focus', onFocusOrOnline);
    window.addEventListener('online', onFocusOrOnline);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('focus', onFocusOrOnline);
      window.removeEventListener('online', onFocusOrOnline);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [profile?.uid]);

  const refreshLeaderboards = useCallback(async () => {
    try {
      const [classicList, rushList, levelList] = await Promise.all([
        fetchCloudClassicLeaderboard(),
        fetchCloudRushLeaderboard(),
        fetchCloudLevelLeaderboard(),
      ]);
      setCloudClassic(rankLeaderboard(classicList, LEADERBOARD_LIMIT));
      setCloudRush(rankRushLeaderboard(rushList, LEADERBOARD_LIMIT));
      setCloudLevel(levelList);
    } catch {
      // Keep last known online leaderboard cleanly on transient offline errors
    }
  }, []);

  // Keep signed-in player's Level leaderboard entry synced on load/account change
  useEffect(() => {
    if (!profile?.uid || !profile.accountExp || profile.accountExp <= 0) return;
    const rankLabel = getTitleRank(
      profile.trophies,
      profile.isGameMaster,
      profile.specialTitle
    ).label;
    void syncCloudLevelEntry({
      uid: profile.uid,
      playerName: profile.username,
      accountExp: profile.accountExp,
      title: rankLabel,
      isGameMaster: profile.isGameMaster,
    });
  }, [profile?.uid, profile?.accountExp, profile?.username, profile?.trophies, profile?.isGameMaster, profile?.specialTitle]);

  useEffect(() => {
    void refreshLeaderboards();
  }, [refreshLeaderboards]);

  // Mount isolated Canvas2D simulation engine ONCE and NEVER unmount it during Duel
  // (prevents black screen bug when returning from Duel Kembar!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new KageClimbEngine(
      canvas,
      (snapshot) => {
        setHud(snapshot);
      },
      []
    );
    engineRef.current = engine;

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        engine.startGame(false, 'classic');
      }
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Suspend solo simulation loop while DuelArena or blocking modals are open (saves mobile FPS & battery!)
  const overlayBlocksCanvas =
    inDuel ||
    showShopModal ||
    showGmPanel ||
    showLeaderboard ||
    showSocialModal ||
    showEventModal ||
    showTitleTiersModal ||
    Boolean(inspectTarget) ||
    Boolean(buyingQrisItem);
  useEffect(() => {
    engineRef.current?.setSuspended(overlayBlocksCanvas);
  }, [overlayBlocksCanvas]);

  const topClassic = useMemo(() => {
    const filtered = eventsConfig.gmHideClassic
      ? cloudClassic.filter((e) => !e.isGameMaster && e.title !== 'Game Master')
      : cloudClassic;
    const bots = getBotClassicEntries(eventsConfig.botConfig, eventTickNow);
    return rankLeaderboard(bots.length > 0 ? [...filtered, ...bots] : filtered, 100);
  }, [cloudClassic, eventsConfig.gmHideClassic, eventsConfig.botConfig, eventTickNow]);

  const topRush = useMemo(() => {
    const filtered = eventsConfig.gmHideRush
      ? cloudRush.filter((e) => !e.isGameMaster && e.title !== 'Game Master')
      : cloudRush;
    const bots = getBotRushEntries(eventsConfig.botConfig, eventTickNow);
    return rankRushLeaderboard(bots.length > 0 ? [...filtered, ...bots] : filtered, 100);
  }, [cloudRush, eventsConfig.gmHideRush, eventsConfig.botConfig, eventTickNow]);

  const topLevel = useMemo(() => {
    const filtered = eventsConfig.gmHideLevel
      ? cloudLevel.filter((e) => !e.isGameMaster && e.title !== 'Game Master')
      : cloudLevel;
    const bots = getBotLevelEntries(eventsConfig.botConfig, eventTickNow);
    const merged = bots.length > 0 ? [...filtered, ...bots] : filtered;
    return [...merged]
      .sort((a, b) => b.level - a.level || b.accountExp - a.accountExp)
      .slice(0, 100);
  }, [cloudLevel, eventsConfig.gmHideLevel, eventsConfig.botConfig, eventTickNow]);

  const topTrophies = useMemo(() => {
    const byUid = new Map<string, TrophyLeaderboardEntry>();
    const upsertReal = (e: {
      uid?: string;
      name: string;
      trophies?: number;
      title?: string;
      specialTitle?: TrophyLeaderboardEntry['specialTitle'];
      isGameMaster?: boolean;
      nickStyle?: string | null;
      ts: number;
    }) => {
      if (!e.uid || e.uid.startsWith('bot_')) return;
      if (eventsConfig.gmHideLevel && (e.isGameMaster || e.title === 'Game Master')) return;
      const trophies = Math.max(0, Math.floor(Number(e.trophies ?? 0)));
      const prev = byUid.get(e.uid);
      if (prev && prev.trophies >= trophies) return;
      byUid.set(e.uid, {
        id: `trophy_${e.uid}`,
        uid: e.uid,
        name: e.name,
        trophies,
        title: e.title,
        specialTitle: e.specialTitle ?? null,
        isGameMaster: Boolean(e.isGameMaster),
        nickStyle: e.nickStyle ?? null,
        updatedAt: e.ts,
      });
    };
    for (const e of cloudLevel) upsertReal({ ...e, ts: e.updatedAt });
    for (const e of cloudClassic) upsertReal({ ...e, ts: e.createdAt });
    for (const e of cloudRush) upsertReal({ ...e, ts: e.createdAt });
    if (profile?.uid && !(eventsConfig.gmHideLevel && profile.isGameMaster)) {
      const rank = getTitleRank(profile.trophies, profile.isGameMaster, profile.specialTitle ?? null);
      byUid.set(profile.uid, {
        id: `trophy_${profile.uid}`,
        uid: profile.uid,
        name: profile.username,
        trophies: Math.max(0, Math.floor(Number(profile.trophies || 0))),
        title: rank.label,
        specialTitle: profile.specialTitle ?? null,
        isGameMaster: Boolean(profile.isGameMaster),
        nickStyle: profile.equippedNickStyle ?? null,
        updatedAt: Date.now(),
      });
    }
    const real = Array.from(byUid.values());
    const bots = getBotTrophyEntries(eventsConfig.botConfig, eventTickNow);
    return [...real, ...bots]
      .sort((a, b) => b.trophies - a.trophies || a.updatedAt - b.updatedAt)
      .slice(0, 100);
  }, [cloudLevel, cloudClassic, cloudRush, profile, eventsConfig.gmHideLevel, eventsConfig.botConfig, eventTickNow]);

  useEffect(() => {
    engineRef.current?.setLeaderboard(topClassic.slice(0, LEADERBOARD_LIMIT));
  }, [topClassic]);

  const effectiveCoinRain = useMemo(
    () => getEffectiveCoinRainState(eventsConfig, eventTickNow),
    [eventsConfig, eventTickNow]
  );
  const snowActive = useMemo(
    () => isSnowEventActive(eventsConfig, eventTickNow),
    [eventsConfig, eventTickNow]
  );
  const soulActive = useMemo(
    () => isSoulEventActive(eventsConfig, eventTickNow),
    [eventsConfig, eventTickNow]
  );
  const effectiveSeasonal = useMemo(
    () => getEffectiveSeasonalEvent(eventsConfig, eventTickNow),
    [eventsConfig, eventTickNow]
  );
  const broadcastBannerText = useMemo(
    () =>
      isBroadcastBannerActive(eventsConfig, eventTickNow)
        ? eventsConfig.broadcastBanner?.text ?? null
        : null,
    [eventsConfig, eventTickNow]
  );
  const hasActiveEvent =
    effectiveCoinRain.active || snowActive || soulActive || effectiveSeasonal.active;
  const activePickupTheme = effectiveSeasonal.active
    ? effectiveSeasonal.theme
    : snowActive
      ? 'snow'
      : 'none';
  const activeTokenLabel =
    effectiveSeasonal.active && effectiveSeasonal.theme !== 'snow'
      ? effectiveSeasonal.tokenName
      : 'Token Event';

  const seasonalPickupActive =
    snowActive || (effectiveSeasonal.active && effectiveSeasonal.pickupEnabled);

  useEffect(() => {
    engineRef.current?.setSkin(profile?.equippedSkin ?? 'default');
  }, [profile?.equippedSkin]);

  useEffect(() => {
    engineRef.current?.setEventState({
      coinMultiplier: effectiveCoinRain.multiplier,
      snowActive: seasonalPickupActive,
      soulActive,
      seasonalTheme: activePickupTheme,
      customTheme: effectiveSeasonal.customTheme,
    });
  }, [
    effectiveCoinRain.multiplier,
    seasonalPickupActive,
    soulActive,
    activePickupTheme,
    effectiveSeasonal.customTheme,
  ]);

  // Auto-submit completed runs directly to Online Top 10 Leaderboard (no manual Save button!)
  useEffect(() => {
    const summary = hud.runSummary;
    if (!summary) {
      submittedRunKeyRef.current = null;
      setAutoSaveStatus('idle');
      return;
    }

    const scoreEligible =
      (summary.mode === 'classic' && summary.score > 0) ||
      (summary.mode === 'rush' && summary.outcome === 'victory');
    const rewardEligible =
      (summary.mode === 'classic' && summary.height > 0) ||
      (summary.mode === 'rush' && summary.height > 0);

    if (!scoreEligible && !rewardEligible) {
      setAutoSaveStatus('idle');
      return;
    }

    const runKey = `${summary.mode}-${summary.score}-${summary.height}-${summary.timeMs}-${summary.outcome}`;
    if (submittedRunKeyRef.current === runKey) return;
    submittedRunKeyRef.current = runKey;

    if (!profile) {
      setAutoSaveStatus(scoreEligible ? 'login_hint' : 'idle');
      return;
    }

    let cancelled = false;
    setAutoSaveStatus(scoreEligible ? 'saving' : 'idle');

    const submitAuto = async () => {
      // Record activity timestamp to reset Legenda Rembulan decay timer
      void touchLastPlayedAt(profile.uid);

      // Persist collected Coins, Snowflakes / Seasonal Tokens, and +1 Crystal on Kilat Puncak victory!
      const crystalBonus = summary.mode === 'rush' && summary.outcome === 'victory' ? 1 : 0;
      const isCustomToken = effectiveSeasonal.active && effectiveSeasonal.theme !== 'snow';
      if (
        summary.coins > 0 ||
        summary.snowflakes > 0 ||
        summary.souls > 0 ||
        crystalBonus > 0
      ) {
        void addWalletCurrency(profile, {
          coins: summary.coins,
          crystals: crystalBonus,
          snowflakes: isCustomToken ? 0 : summary.snowflakes,
          souls: summary.souls,
          eventTokens: isCustomToken ? summary.snowflakes : 0,
        }).then((nextWallet) => {
          if (!cancelled) {
            setProfile((prev) => (prev ? { ...prev, ...nextWallet } : prev));
          }
        });
      }

      // Award Account EXP for leveling up (displayed only inside Profile modal, never lobby)
      const gainedExp = calculateRunAccountExp({
        mode: summary.mode === 'rush' ? 'rush' : 'classic',
        height: summary.height,
        bestCombo: summary.bestCombo,
        victory: summary.outcome === 'victory',
      });
      if (gainedExp > 0) {
        void addAccountExp(profile, gainedExp).then((res) => {
          if (!cancelled && res.saved) {
            setProfile((prev) =>
              prev
                ? { ...prev, accountExp: res.accountExp, accountLevel: res.accountLevel }
                : prev
            );
          }
        });
      }

      // Record height toward active Guild Mission (if player is in a guild)
      if (
        profile.guildId &&
        summary.height > 0 &&
        eventsConfig.guildMission &&
        isGuildMissionActive(eventsConfig, Date.now())
      ) {
        void recordGuildMissionClimb(
          profile.guildId,
          eventsConfig.guildMission,
          profile.uid,
          profile.username,
          summary.height
        );
      }

      // Record progress toward Weekly Mission (cumulative meters & Kilat completion time)
      const weeklyCfg = sanitizeWeeklyMissionConfig(
        eventsConfig.weeklyMission ?? DEFAULT_WEEKLY_MISSION
      );
      if (weeklyCfg.enabled && (summary.height > 0 || summary.mode === 'rush')) {
        const weekKey = getCurrentSeasonKey(Date.now());
        const curWeekly = loadWeeklyProgressLocal(profile.uid, weekKey, weeklyCfg);
        const nextWeekly = recordWeeklySoloRun(curWeekly, weeklyCfg, weekKey, {
          mode: summary.mode === 'rush' ? 'rush' : 'classic',
          height: summary.height,
          timeMs: summary.timeMs,
          outcome: summary.outcome === 'victory' ? 'victory' : 'gameover',
        });
        saveWeeklyProgressLocal(profile.uid, nextWeekly);
      }

      if (!scoreEligible) {
        return;
      }

      const rank = getTitleRank(profile.trophies, profile.isGameMaster, profile.specialTitle);
      const myNameUpper = profile.username.trim().toUpperCase();
      try {
        if (summary.mode === 'rush') {
          const myBestRush = topRush.find(
            (e) =>
              (e.uid && e.uid === profile.uid) ||
              (!e.uid && e.name.trim().toUpperCase() === myNameUpper)
          );
          if (myBestRush && summary.timeMs >= myBestRush.timeMs) {
            if (!cancelled) setAutoSaveStatus('idle');
            return;
          }
          const result = await submitCloudRushScore({
            uid: profile.uid,
            playerName: profile.username,
            timeMs: summary.timeMs,
            bestCombo: summary.bestCombo,
            title: rank.label,
            isGameMaster: profile.isGameMaster,
          });
          if (!cancelled) {
            if (result.updated) {
              setHighlightEntryId(result.id);
              setAutoSaveStatus('saved_online');
              await refreshLeaderboards();
            } else {
              setAutoSaveStatus('idle');
            }
          }
        } else {
          const myBestClassic = topClassic.find(
            (e) =>
              (e.uid && e.uid === profile.uid) ||
              (!e.uid && e.name.trim().toUpperCase() === myNameUpper)
          );
          if (myBestClassic && summary.score <= myBestClassic.score) {
            if (!cancelled) setAutoSaveStatus('idle');
            return;
          }
          const result = await submitCloudClassicScore({
            uid: profile.uid,
            playerName: profile.username,
            score: summary.score,
            height: summary.height,
            bestCombo: summary.bestCombo,
            biome: summary.biome,
            title: rank.label,
            isGameMaster: profile.isGameMaster,
          });
          if (!cancelled) {
            if (result.updated) {
              setHighlightEntryId(result.id);
              setAutoSaveStatus('saved_online');
              await refreshLeaderboards();
            } else {
              setAutoSaveStatus('idle');
            }
          }
        }
      } catch {
        if (!cancelled) {
          setAutoSaveStatus('idle');
        }
      }
    };

    void submitAuto();
    return () => {
      cancelled = true;
    };
  }, [hud.runSummary, profile, refreshLeaderboards, topClassic, topRush, eventsConfig, effectiveSeasonal]);

  // Close overlays via Escape
  useEffect(() => {
    if (
      !showLeaderboard &&
      !showAuthModal &&
      !showDuelLobby &&
      !showSocialModal &&
      !showShopModal &&
      !showInventoryModal &&
      !showEventModal &&
      !showGmPanel &&
      !showTitleTiersModal &&
      !inspectTarget &&
      !buyingQrisItem
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        if (buyingQrisItem) setBuyingQrisItem(null);
        else if (inspectTarget) setInspectTarget(null);
        else if (showAuthModal) setShowAuthModal(false);
        else if (showGmPanel) setShowGmPanel(false);
        else if (showTitleTiersModal) setShowTitleTiersModal(false);
        else if (showInventoryModal) setShowInventoryModal(false);
        else if (showShopModal) setShowShopModal(false);
        else if (showEventModal) setShowEventModal(false);
        else if (showSocialModal) {
          setShowSocialModal(false);
          setSocialFromDuelLobby(false);
        } else if (showLeaderboard) setShowLeaderboard(false);
        else if (showDuelLobby) setShowDuelLobby(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    showLeaderboard,
    showAuthModal,
    showDuelLobby,
    showSocialModal,
    showShopModal,
    showInventoryModal,
    showEventModal,
    showGmPanel,
    showTitleTiersModal,
    inspectTarget,
    buyingQrisItem,
  ]);

  // Mobile hardware / browser Back button handler:
  // Closes open modal back to lobby first; pressing Back again in lobby asks "Yakin keluar dari game?"
  const allowExitRef = useRef(false);
  const backStateRef = useRef({
    inDuel,
    hudPhase: hud.phase,
    buyingQrisItem: Boolean(buyingQrisItem),
    inspectTarget: Boolean(inspectTarget),
    showAuthModal,
    showGmPanel,
    showTitleTiersModal,
    showShopModal,
    showInventoryModal,
    showEventModal,
    showSocialModal,
    showLeaderboard,
    showDuelLobby,
    showExitConfirm,
  });
  backStateRef.current = {
    inDuel,
    hudPhase: hud.phase,
    buyingQrisItem: Boolean(buyingQrisItem),
    inspectTarget: Boolean(inspectTarget),
    showAuthModal,
    showGmPanel,
    showTitleTiersModal,
    showShopModal,
    showInventoryModal,
    showEventModal,
    showSocialModal,
    showLeaderboard,
    showDuelLobby,
    showExitConfirm,
  };
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.history.state || !window.history.state.kageRoot) {
      window.history.pushState({ kageRoot: true }, '');
    }
    const onPopState = () => {
      if (allowExitRef.current) return;
      const s = backStateRef.current;
      if (s.showExitConfirm) {
        setShowExitConfirm(false);
        window.history.pushState({ kageRoot: true }, '');
        return;
      }
      if (s.buyingQrisItem) {
        setBuyingQrisItem(null);
      } else if (s.inspectTarget) {
        setInspectTarget(null);
      } else if (s.showAuthModal) {
        setShowAuthModal(false);
      } else if (s.showGmPanel) {
        setShowGmPanel(false);
      } else if (s.showTitleTiersModal) {
        setShowTitleTiersModal(false);
      } else if (s.showInventoryModal) {
        setShowInventoryModal(false);
      } else if (s.showShopModal) {
        setShowShopModal(false);
      } else if (s.showEventModal) {
        setShowEventModal(false);
      } else if (s.showSocialModal) {
        setShowSocialModal(false);
        setSocialFromDuelLobby(false);
      } else if (s.showLeaderboard) {
        setShowLeaderboard(false);
      } else if (s.showDuelLobby) {
        setShowDuelLobby(false);
      } else if (s.inDuel) {
        // Ignore raw back while duel active — player uses exit button inside arena
      } else if (s.hudPhase === 'playing') {
        engineRef.current?.togglePause();
      } else if (s.hudPhase === 'paused' || s.hudPhase === 'gameover' || s.hudPhase === 'victory') {
        engineRef.current?.goToTitle();
      } else {
        setShowExitConfirm(true);
      }
      window.history.pushState({ kageRoot: true }, '');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleStart = useCallback(() => {
    if (selectedMode === 'duel') {
      setShowDuelLobby(true);
      return;
    }
    setHighlightEntryId(null);
    submittedRunKeyRef.current = null;
    setAutoSaveStatus('idle');
    setShowLeaderboard(false);
    engineRef.current?.startGame(true, selectedMode);
  }, [selectedMode]);

  const handleRestartSolo = useCallback(() => {
    setHighlightEntryId(null);
    submittedRunKeyRef.current = null;
    setAutoSaveStatus('idle');
    setShowLeaderboard(false);
    engineRef.current?.startGame(true, hud.mode === 'duel' ? 'classic' : hud.mode);
  }, [hud.mode]);

  const handleClimb = useCallback((side: Side) => {
    engineRef.current?.triggerClimb(side);
  }, []);

  const handleTogglePause = useCallback(() => {
    if (showLeaderboard) {
      setShowLeaderboard(false);
      return;
    }
    engineRef.current?.togglePause();
  }, [showLeaderboard]);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleGoToTitle = useCallback(() => {
    setHighlightEntryId(null);
    submittedRunKeyRef.current = null;
    setAutoSaveStatus('idle');
    setShowLeaderboard(false);
    engineRef.current?.goToTitle();
  }, []);

  const handleOpenLeaderboard = useCallback(
    (tab: LeaderboardTab = 'rush') => {
      setLeaderboardTab(tab);
      setShowLeaderboard(true);
      void refreshLeaderboards();
    },
    [refreshLeaderboards]
  );

  const handleTrophiesUpdated = useCallback((nextTrophies: number) => {
    setProfile((prev) => (prev ? { ...prev, trophies: nextTrophies } : prev));
  }, []);

  const handleWalletUpdated = useCallback(
    (wallet: {
      coins: number;
      crystals: number;
      snowflakes: number;
      souls?: number;
      eventTokens?: number;
    }) => {
      setProfile((prev) => (prev ? { ...prev, ...wallet } : prev));
    },
    []
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  const snowResetInFlightRef = useRef<string | null>(null);
  useEffect(() => {
    if (!profile?.uid) return;
    const targetEpoch = Math.max(0, Math.floor(Number(eventsConfig.snowResetEpoch ?? 0)) || 0);
    const currentEpoch = Math.max(0, Math.floor(Number(profile.snowEpoch ?? 0)) || 0);
    if (targetEpoch <= currentEpoch) return;
    const key = `${profile.uid}:${targetEpoch}`;
    if (snowResetInFlightRef.current === key) return;
    snowResetInFlightRef.current = key;
    const hadSnow = profile.snowflakes > 0;
    void resetPlayerSnowflakesForEpoch(profile.uid, targetEpoch).then((ok) => {
      if (!ok) {
        if (snowResetInFlightRef.current === key) snowResetInFlightRef.current = null;
        return;
      }
      setProfile((prev) =>
        prev && prev.uid === profile.uid
          ? { ...prev, snowflakes: 0, snowEpoch: targetEpoch }
          : prev
      );
      if (hadSnow) {
        showToast('❄ Event salju baru dimulai! Keping salju direset ke 0.');
      }
    });
  }, [profile?.uid, profile?.snowEpoch, profile?.snowflakes, eventsConfig.snowResetEpoch, showToast]);

  const autoClaimingSeasonIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!profile || mySeasonClaims.length === 0) return;
    const nextClaim = mySeasonClaims.find((c) => !autoClaimingSeasonIdsRef.current.has(c.id));
    if (!nextClaim) return;
    autoClaimingSeasonIdsRef.current.add(nextClaim.id);

    void claimSeasonReward(profile, nextClaim)
      .then((patch) => {
        setProfile((prev) => (prev && prev.uid === profile.uid ? { ...prev, ...patch } : prev));
        const modeText = nextClaim.mode === 'rush' ? 'Kilat Puncak' : 'Bayangan';
        const expPart = nextClaim.exp > 0 ? `, +${nextClaim.exp} EXP` : '';
        showToast(
          `Hadiah ${nextClaim.seasonLabel} (${modeText} #${nextClaim.rank}) otomatis masuk: +${nextClaim.trophies} Trofi, +${nextClaim.coins} Koin, +${nextClaim.crystals} Crystal${expPart}!`
        );
      })
      .catch(() => {
        // Leave in ref only during this session to prevent tight retry loops
      });
  }, [profile, mySeasonClaims, showToast]);

  const handleClaimGift = useCallback(async () => {
    if (!profile || myIncomingGifts.length === 0) return;
    const gift = myIncomingGifts[0];
    try {
      const patch = await claimIncomingGift(profile, gift);
      setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
      const note = gift.message ? ` ("${gift.message}")` : '';
      showToast(`🎁 Hadiah dari ${gift.senderName}: ${gift.itemName} diterima!${note}`);
    } catch {
      showToast('Gagal mengklaim hadiah.');
    }
  }, [profile, myIncomingGifts, showToast]);

  const handleTriggerLobbyEmote = useCallback((emoteId: EmoteId) => {
    engineRef.current?.triggerEmote(emoteId);
  }, []);

  const handleProfilePatched = useCallback((patch: Partial<PlayerProfile>) => {
    setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const handleGuildIdChanged = useCallback((guildId: string | null) => {
    setProfile((prev) => (prev ? { ...prev, guildId } : prev));
  }, []);

  const handleDuelComplete = useCallback(
    (winnerUid: string) => {
      if (profile) {
        const won = winnerUid === profile.uid;
        const gainedExp = calculateRunAccountExp({
          mode: 'duel',
          height: 100,
          bestCombo: 0,
          victory: won,
        });
        void addAccountExp(profile, gainedExp).then((res) => {
          if (res.saved) {
            setProfile((prev) =>
              prev ? { ...prev, accountExp: res.accountExp, accountLevel: res.accountLevel } : prev
            );
          }
        });
      }
      if (activeWarContext) {
        void recordGuildWarRoundResult(activeWarContext.warId, activeWarContext.slot, winnerUid);
      } else if (profile && activeDuelRoom?.isPublicMatchmaking) {
        const won = winnerUid === profile.uid;
        const weeklyCfg = sanitizeWeeklyMissionConfig(
          eventsConfig.weeklyMission ?? DEFAULT_WEEKLY_MISSION
        );
        if (weeklyCfg.enabled) {
          const weekKey = getCurrentSeasonKey(Date.now());
          const curWeekly = loadWeeklyProgressLocal(profile.uid, weekKey, weeklyCfg);
          const nextWeekly = recordWeeklyRankedDuel(curWeekly, weeklyCfg, weekKey, won);
          saveWeeklyProgressLocal(profile.uid, nextWeekly);
        }
      }
    },
    [activeDuelRoom, activeWarContext, eventsConfig.weeklyMission, profile]
  );

  const bestScore = topClassic.length > 0 ? topClassic[0].score : 0;

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#161124]">
      {/* Isolated full-viewport retro pixel-art canvas — ALWAYS mounted so returning from Duel never shows black! */}
      <div className={`absolute inset-0 ${inDuel ? 'invisible pointer-events-none' : ''}`}>
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          className="pixel-canvas block h-full w-full"
        />
        <div className="scanline-overlay pointer-events-none absolute inset-0" aria-hidden="true" />
      </div>

      {/* Title Screen */}
      {!inDuel &&
        hud.phase === 'title' &&
        !showLeaderboard &&
        !showAuthModal &&
        !showDuelLobby &&
        !showSocialModal &&
        !showShopModal &&
        !showEventModal &&
        !showGmPanel &&
        !showTitleTiersModal && (
          <TitleOverlay
            selectedMode={selectedMode}
            onSelectMode={setSelectedMode}
            bestScore={bestScore}
            profile={profile}
            muted={hud.muted}
            hasActiveEvent={hasActiveEvent}
            socialUnreadCount={friendUnreadTotal + guildUnreadCount}
            broadcastBannerText={broadcastBannerText}
            pendingGiftsCount={myIncomingGifts.length}
            onClaimGift={() => {
              void handleClaimGift();
            }}
            isCoGm={isCoGm}
            onOpenGmPanel={
              profile?.isGameMaster || isCoGm ? () => setShowGmPanel(true) : undefined
            }
            onTriggerEmote={handleTriggerLobbyEmote}
            onBuyEmote={(emote) =>
              setBuyingQrisItem({
                itemType: 'emote',
                itemId: emote.id,
                itemName: emote.name,
                description: emote.description,
                priceIdr: emote.priceIdr,
                icon: emote.icon,
              })
            }
            onToggleMute={handleToggleMute}
            onStart={handleStart}
            onOpenLeaderboard={() => handleOpenLeaderboard(selectedMode === 'rush' ? 'rush' : 'classic')}
            onOpenAuth={() => setShowAuthModal(true)}
            onOpenOwnProfile={
              profile
                ? () => setInspectTarget({ uid: profile.uid, isSelf: true })
                : undefined
            }
            onOpenSocial={() => {
              setSocialInitialTab('friends');
              setSocialFromDuelLobby(false);
              setShowSocialModal(true);
            }}
            onOpenShop={() => setShowShopModal(true)}
            onOpenInventory={() => setShowInventoryModal(true)}
            onOpenEvent={() => setShowEventModal(true)}
            onOpenTitleTiers={() => setShowTitleTiersModal(true)}
          />
        )}

      {/* Active Playing / Paused HUD */}
      {!inDuel && hud.phase !== 'title' && (
        <HudOverlay
          hud={hud}
          onClimb={handleClimb}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onRestart={handleRestartSolo}
          onOpenLeaderboard={() => handleOpenLeaderboard(hud.mode === 'rush' ? 'rush' : 'classic')}
        />
      )}

      {/* Pause Modal */}
      {!inDuel && hud.phase === 'paused' && !showLeaderboard && !showAuthModal && (
        <PauseModal
          score={hud.score}
          height={hud.height}
          onResume={handleTogglePause}
          onRestart={handleRestartSolo}
          onTitle={handleGoToTitle}
          onOpenLeaderboard={() => handleOpenLeaderboard(hud.mode === 'rush' ? 'rush' : 'classic')}
        />
      )}

      {/* Game Over / Victory Modal */}
      {!inDuel &&
        (hud.phase === 'gameover' || hud.phase === 'victory') &&
        hud.runSummary &&
        !showLeaderboard &&
        !showAuthModal && (
          <GameOverModal
            summary={hud.runSummary}
            bestScore={bestScore}
            entries={topClassic}
            highlightEntryId={highlightEntryId}
            autoSaveStatus={autoSaveStatus}
            onRestart={handleRestartSolo}
            onOpenLeaderboard={() =>
              handleOpenLeaderboard(hud.runSummary?.mode === 'rush' ? 'rush' : 'classic')
            }
            onOpenAuth={() => setShowAuthModal(true)}
            onTitle={handleGoToTitle}
          />
        )}

      {/* Dual-Tab Online Top 10 Leaderboards Modal */}
      {!inDuel && showLeaderboard && (
        <LeaderboardModal
          initialTab={leaderboardTab}
          classicEntries={topClassic}
          rushEntries={topRush}
          levelEntries={topLevel}
          trophyEntries={topTrophies}
          currentUid={profile?.uid ?? null}
          highlightId={highlightEntryId}
          onInspectPlayer={(target) => setInspectTarget(target)}
          onClose={() => setShowLeaderboard(false)}
        />
      )}

      {/* Duel Kembar Lobby Modal */}
      {!inDuel && showDuelLobby && (
        <DuelLobbyModal
          profile={profile}
          botConfig={eventsConfig.botConfig}
          onRequireLogin={() => {
            setShowAuthModal(true);
          }}
          onOpenFriendChat={() => {
            setSocialInitialTab('friends');
            setSocialFromDuelLobby(true);
            setShowSocialModal(true);
          }}
          onEnterDuel={(room) => {
            setShowSocialModal(false);
            setSocialFromDuelLobby(false);
            setShowDuelLobby(false);
            setActiveFriendDuelUid(null);
            setActiveDuelRoom(room);
          }}
          onClose={() => {
            setShowSocialModal(false);
            setSocialFromDuelLobby(false);
            setShowDuelLobby(false);
          }}
        />
      )}

      {/* Social Modal (Friends, Private Chat, Guild with Gallery Logo & Chat, Guild Wars 3v3) */}
      {!inDuel && showSocialModal && (
        <SocialModal
          profile={profile}
          initialTab={socialInitialTab}
          initialFriendUid={socialInitialFriendUid}
          onInitialFriendHandled={() => setSocialInitialFriendUid(null)}
          zIndexClass={socialFromDuelLobby ? 'z-[60]' : 'z-50'}
          friendUnreadByPair={friendUnreadByPair}
          friendUnreadCount={friendUnreadTotal}
          guildUnreadCount={guildUnreadCount}
          eventsConfig={eventsConfig}
          onProfilePatched={handleProfilePatched}
          onGuildIdChanged={handleGuildIdChanged}
          onRequireLogin={() => {
            setShowAuthModal(true);
          }}
          onStartWarDuel={(room, ctx) => {
            setShowSocialModal(false);
            setSocialFromDuelLobby(false);
            setActiveFriendDuelUid(null);
            setActiveWarContext(ctx);
            setActiveDuelRoom(room);
          }}
          onStartFriendDuel={(room, friendUid) => {
            setShowSocialModal(false);
            setSocialFromDuelLobby(false);
            setShowDuelLobby(false);
            setActiveWarContext(null);
            setActiveFriendDuelUid(friendUid ?? null);
            setActiveDuelRoom(room);
          }}
          onInspectPlayer={(target) =>
            setInspectTarget({ ...target, isSelf: Boolean(target.uid && target.uid === profile?.uid) })
          }
          onClose={() => {
            setShowSocialModal(false);
            setSocialInitialFriendUid(null);
            setSocialFromDuelLobby(false);
          }}
        />
      )}

      {/* Shop Skin, Gaya Nick & Emote Modal */}
      {!inDuel && showShopModal && (
        <ShopModal
          profile={profile}
          isCoGm={isCoGm}
          customSkins={customSkins}
          customWallpapers={customWallpapers}
          myQrisOrders={myQrisOrders}
          skinPricing={eventsConfig.skinPricing}
          shopBundles={eventsConfig.shopBundles}
          starsConfig={eventsConfig.starsConfig}
          tokenLabel={activeTokenLabel}
          snowActive={snowActive}
          seasonalActive={effectiveSeasonal.active && effectiveSeasonal.theme !== 'snow'}
          onProfilePatched={handleProfilePatched}
          onBuyQrisItem={(item) => setBuyingQrisItem(item)}
          onPreviewEmote={(emoteId) => {
            setShowShopModal(false);
            handleTriggerLobbyEmote(emoteId);
          }}
          onToast={showToast}
          onRequireLogin={() => {
            setShowAuthModal(true);
          }}
          onClose={() => setShowShopModal(false)}
        />
      )}

      {/* Katalog Inventori Modal (all owned items including archived/event skins like Santa Rusa) */}
      {!inDuel && showInventoryModal && (
        <InventoryModal
          profile={profile}
          isCoGm={isCoGm}
          skinPricing={eventsConfig.skinPricing}
          snowActive={snowActive}
          seasonalActive={effectiveSeasonal.active && effectiveSeasonal.theme !== 'snow'}
          onProfilePatched={handleProfilePatched}
          onPreviewEmote={(emoteId) => {
            setShowInventoryModal(false);
            handleTriggerLobbyEmote(emoteId);
          }}
          onToast={showToast}
          onRequireLogin={() => {
            setShowAuthModal(true);
          }}
          onClose={() => setShowInventoryModal(false)}
        />
      )}

      {/* Event & Berita Modal (GM Controls & Cosmetic Titles) */}
      {!inDuel && showEventModal && (
        <EventModal
          profile={profile}
          eventsConfig={eventsConfig}
          onProfilePatched={handleProfilePatched}
          onToast={showToast}
          onClose={() => setShowEventModal(false)}
        />
      )}

      {/* GM Utama / Co-GM Control Panel */}
      {!inDuel && (profile?.isGameMaster || isCoGm) && (
        <GmPanelModal
          open={showGmPanel}
          eventsConfig={eventsConfig}
          customSkins={customSkins}
          customWallpapers={customWallpapers}
          isCoGmOnly={!profile?.isGameMaster && isCoGm}
          actorUid={profile?.uid || ''}
          onClose={() => setShowGmPanel(false)}
        />
      )}

      {/* Player Inspect / Own Profile Modal */}
      {inspectTarget && (
        <PlayerInspectModal
          open={Boolean(inspectTarget)}
          targetUid={inspectTarget.uid}
          targetNinjaId={inspectTarget.ninjaId}
          isSelf={Boolean(
            inspectTarget.isSelf || (inspectTarget.uid && inspectTarget.uid === profile?.uid)
          )}
          isFriend={Boolean(inspectTarget.uid && friendUids.includes(inspectTarget.uid))}
          bioEnabled={Boolean(eventsConfig.bioEnabled)}
          botConfig={eventsConfig.botConfig}
          onBioSaved={(bio) => handleProfilePatched({ bio })}
          onOpenAccountSettings={() => {
            setInspectTarget(null);
            setShowAuthModal(true);
          }}
          onClose={() => setInspectTarget(null)}
        />
      )}

      {/* Unified QRIS Purchase Modal (Emotes, Demon Skins, 3-Color Nick Styles) */}
      {buyingQrisItem && (
        <QrisPurchaseModal
          item={buyingQrisItem}
          profile={profile}
          pendingOrders={myQrisOrders}
          starsConfig={eventsConfig.starsConfig}
          onClose={() => setBuyingQrisItem(null)}
          onSubmitted={() => {
            showToast('Permintaan QRIS terkirim! Tunggu persetujuan Game Master.');
          }}
          onStarsPaid={(paidItem) => {
            showToast(
              paidItem.isGift
                ? `⭐ Pembayaran berhasil! ${paidItem.itemName} sedang dikirim ke ${paidItem.recipientUsername}.`
                : `⭐ Pembayaran berhasil! ${paidItem.itemName} langsung terbuka otomatis.`
            );
            const currentUser = auth.currentUser;
            if (!paidItem.isGift && currentUser) {
              const refresh = (attempt: number) => {
                void ensureUserProfile(currentUser)
                  .then((fresh) => {
                    if (!fresh) return;
                    setProfile(fresh);
                    const unlocked =
                      paidItem.itemType === 'skin'
                        ? fresh.ownedSkins.includes(paidItem.itemId)
                        : paidItem.itemType === 'nick_style'
                          ? Boolean(fresh.ownedNickStyles?.includes(paidItem.itemId))
                          : paidItem.itemType === 'wallpaper'
                            ? Boolean(fresh.ownedWallpapers?.includes(paidItem.itemId))
                            : paidItem.itemType === 'emote'
                              ? fresh.ownedEmotes.includes(paidItem.itemId)
                              : Boolean(
                                  (!paidItem.bundleSkinId ||
                                    fresh.ownedSkins.includes(paidItem.bundleSkinId)) &&
                                    (!paidItem.bundleEmoteId ||
                                      fresh.ownedEmotes.includes(paidItem.bundleEmoteId))
                                );
                    if (!unlocked && attempt < 4) {
                      window.setTimeout(() => refresh(attempt + 1), 900);
                    }
                  })
                  .catch(() => {
                    if (attempt < 4) window.setTimeout(() => refresh(attempt + 1), 900);
                  });
              };
              window.setTimeout(() => refresh(0), 650);
            }
          }}
        />
      )}

      {/* Title Tiers Modal (opened by clicking lobby TitleCrestBadge) */}
      {!inDuel && showTitleTiersModal && (
        <TitleTiersModal
          profile={profile}
          onClose={() => setShowTitleTiersModal(false)}
        />
      )}

      {/* Auth / Account Modal */}
      {!inDuel && showAuthModal && (
        <AuthModal
          profile={profile}
          onAuthenticated={(p) => {
            setProfile(p);
            void refreshLeaderboards();
          }}
          onSignedOut={() => setProfile(null)}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-[90] -translate-x-1/2 rounded-lg border-2 border-[#ffd43b] bg-[#1a0f2b]/95 px-4 py-2 text-center text-xs font-bold text-[#fff3bf] shadow-xl"
        >
          {toastMsg}
        </div>
      )}

      {/* Full-Screen Ban Notice (never blocks GM) */}
      {banRecord && !profile?.isGameMaster && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0d0614]/95 p-4">
          <div className="pixel-panel flex w-full max-w-sm flex-col items-center gap-3 p-6 text-center">
            <h2 className="font-pixel text-base text-[#ff6b6b]">AKUN DIBEKUKAN</h2>
            <p className="text-xs font-semibold text-[#f8efd4]">
              Alasan: {banRecord.reason}
            </p>
            <p className="text-[11px] text-[#cbb6e2]">
              {banRecord.untilMs
                ? `Hingga: ${new Date(banRecord.untilMs).toLocaleString('id-ID')}`
                : 'Durasi: Permanen'}
            </p>
            <button
              type="button"
              onClick={() => {
                void logoutAccount().then(() => {
                  setProfile(null);
                  setBanRecord(null);
                });
              }}
              className="pixel-btn font-pixel mt-2 cursor-pointer bg-[#d93829] px-5 py-2.5 text-[10px] text-white"
            >
              KELUAR AKUN
            </button>
          </div>
        </div>
      )}

      {/* Rank Liga / Duel Sahabat Fullscreen Overlay — solo canvas remains alive underneath */}
      {inDuel && activeDuelRoom && profile && (
        <DuelArena
          room={activeDuelRoom}
          profile={profile}
          coinMultiplier={effectiveCoinRain.multiplier}
          snowActive={seasonalPickupActive}
          soulActive={soulActive}
          seasonalTheme={activePickupTheme}
          customTheme={effectiveSeasonal.customTheme}
          isGuildWar={Boolean(activeWarContext)}
          isCoGm={isCoGm}
          warLabel={activeWarContext?.warLabel}
          onTrophiesUpdated={handleTrophiesUpdated}
          onWalletUpdated={handleWalletUpdated}
          onDuelComplete={handleDuelComplete}
          onLeave={() => {
            const wasWar = Boolean(activeWarContext);
            const wasFriendUid = activeFriendDuelUid;
            setActiveDuelRoom(null);
            setActiveWarContext(null);
            setActiveFriendDuelUid(null);
            setShowDuelLobby(false);
            if (wasWar) {
              setSocialInitialTab('war');
              setSocialInitialFriendUid(null);
              setSocialFromDuelLobby(false);
              setShowSocialModal(true);
            } else if (wasFriendUid) {
              setSocialInitialTab('friends');
              setSocialInitialFriendUid(wasFriendUid);
              setSocialFromDuelLobby(false);
              setShowSocialModal(true);
            }
            engineRef.current?.goToTitle();
          }}
        />
      )}

      {/* Retro Splash Loading Screen */}
      {showSplash && (
        <div
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center gap-5 bg-[#162333] p-6 text-center"
          role="status"
          aria-live="polite"
        >
          <img
            src="/pwa-192x192.png"
            alt="Logo Kage Climb"
            className="h-28 w-28 rounded-2xl border-2 border-[#d4a359] shadow-2xl"
          />
          <div>
            <h1 className="font-pixel text-lg sm:text-xl tracking-wider text-[#ffd43b]">
              KAGE CLIMB
            </h1>
            <p className="mt-2 text-xs font-semibold text-[#e6d5b8]">
              Memuat data permainan...
            </p>
          </div>
          <div className="h-3 w-56 overflow-hidden border-2 border-[#d4a359] bg-[#0e1722] p-0.5">
            <div
              className="h-full bg-[#ffd43b] transition-all duration-300"
              style={{ width: `${splashProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Mobile Back Button Exit Confirmation Dialog */}
      {showExitConfirm && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center bg-[#0d0816]/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-confirm-title"
          onClick={() => {
            allowExitRef.current = false;
            setShowExitConfirm(false);
          }}
        >
          <div
            className="pixel-panel relative z-10 flex w-full max-w-xs flex-col items-center gap-4 p-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src="/pwa-192x192.png"
              alt="Kage Climb"
              className="h-14 w-14 rounded-xl border-2 border-[#d4a359]"
            />
            <h2 id="exit-confirm-title" className="font-pixel text-xs leading-relaxed text-[#ffd43b]">
              Yakin keluar dari game?
            </h2>
            <p className="text-[11px] text-[#cbb9d9]">
              Progres skormu yang sudah tersimpan tetap aman.
            </p>
            <div className="flex w-full gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  allowExitRef.current = false;
                  setShowExitConfirm(false);
                  if (!inDuel && hud.phase !== 'title') {
                    engineRef.current?.goToTitle();
                  }
                }}
                className="pixel-btn font-pixel flex-1 cursor-pointer touch-manipulation bg-[#2b8a3e] py-2.5 text-[10px] text-white"
              >
                BATAL
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  allowExitRef.current = true;
                  setShowExitConfirm(false);
                  const tg = (
                    window as unknown as {
                      Telegram?: {
                        WebApp?: {
                          initData?: string;
                          platform?: string;
                          close?: () => void;
                        };
                      };
                    }
                  ).Telegram?.WebApp;
                  const inRealTelegram = Boolean(
                    tg &&
                      typeof tg.close === 'function' &&
                      ((tg.initData && tg.initData.length > 0) ||
                        (tg.platform && tg.platform !== 'unknown'))
                  );
                  if (inRealTelegram) {
                    tg?.close?.();
                    return;
                  }
                  try {
                    window.close();
                  } catch {
                    // Browser may block closing tabs not opened by script
                  }
                  if (window.history.length > 2) {
                    window.history.go(-2);
                  } else if (window.history.length > 1) {
                    window.history.back();
                  }
                  window.setTimeout(() => {
                    allowExitRef.current = false;
                    setToastMsg('Tekan tombol Home atau tutup tab untuk keluar.');
                  }, 350);
                }}
                className="pixel-btn font-pixel flex-1 cursor-pointer touch-manipulation bg-[#d93829] py-2.5 text-[10px] text-white"
              >
                KELUAR
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
