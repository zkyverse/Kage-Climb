import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COIN_BONUS_POINTS,
  COIN_MIN_HEIGHT,
  LOOT_MIN_HEIGHT,
  SAFE_OPENING_SEGMENTS,
  SOUL_MIN_HEIGHT,
  attemptClimb,
  createInitialGameState,
  createInitialTree,
  createSeededRng,
  getBiomeForHeight,
  getComboMultiplier,
  getDifficultyParams,
  insertLeaderboardEntry,
  qualifiesForLeaderboard,
  rankLeaderboard,
  rankRushLeaderboard,
  sanitizePlayerName,
  tickComboTimer,
} from './logic';
import {
  DUEL_STUN_SECONDS,
  LEADERBOARD_LIMIT,
  LeaderboardEntry,
  RushLeaderboardEntry,
} from './types';
import {
  convertIdrToStars,
  formatStars,
  isValidStarsItemId,
  isValidStarsItemType,
  resolveItemStarsPrice,
  sanitizeStarsConfig,
} from './stars';
import {
  PROFILE_WALLPAPERS,
  buildWallpaperFromCustomTheme,
  canAffordWallpaper,
  getAllWallpapers,
  isWallpaperUnlocked,
  sanitizeWallpaperBlueprint,
} from './wallpapers';
import {
  DEFAULT_WEEKLY_MISSION,
  WEEKLY_MISSION_MAX_EXP,
  createEmptyWeeklyProgress,
  evaluateWeeklyMission,
  normalizeWeeklyProgress,
  recordWeeklyRankedDuel,
  recordWeeklySoloRun,
  sanitizeWeeklyMissionConfig,
} from './weeklyMission';
import {
  CO_GM_MAX_BAN_HOURS,
  CO_GM_MAX_BAN_MS,
  DECAY_FLOOR_TROPHIES,
  LEGEND_RANK_MIN_TROPHIES,
  applyDuelTrophyDelta,
  computeInactivityDecay,
  deriveUsernameSlug,
  getTitleRank,
  isGameMasterAccount,
  isValidGmNickname,
  isValidNicknameForRole,
  isValidSpecialTitle,
  normalizeNicknameForRole,
  sanitizeGmNickname,
} from './ranks';
import {
  DEFAULT_GLOBAL_EVENTS,
  getEffectiveCoinRainState,
  getEffectiveSeasonalEvent,
  isGuildMissionActive,
  isSnowEventActive,
  isSoulEventActive,
} from './events';
import {
  DEFAULT_CUSTOM_THEME,
  applyCustomThemeToPalette,
  getPickupBadgeSymbol,
  sanitizeCustomThemeBlueprint,
} from './themeBlueprint';
import {
  DEFAULT_SHOP_BUNDLES,
  NINJA_SKINS,
  canAffordSkin,
  getAllSkins,
  getEffectiveBundles,
  getNinjaSkin,
  isSkinLimitedOffer,
  isSkinUnlocked,
  registerCustomSkins,
  resolveBundlePricing,
  resolveSkinPricing,
  sortSkinsByRarity,
} from './skins';
import { BGM_TRACKS, getBgmTrackById } from './audio';
import {
  NICK_STYLES,
  canAffordNickStyle,
  isNickStyleUnlocked,
} from './nickStyles';
import {
  SeasonArchiveDoc,
  deriveSeasonalHistoryFromArchives,
  formatSeasonDateShort,
  getCurrentSeasonKey,
  getSeasonRewardForRank,
  shouldReplaceSeasonalRecord,
  toPositiveNumber,
} from './seasons';
import { getEmoteDef, isEmoteUnlocked } from './emotes';
import {
  MAX_ACCOUNT_LEVEL,
  POST_100_STEP_EXP,
  calculateRunAccountExp,
  expRequiredForAccountLevel,
  getAccountLevelInfo,
  getAccountLevelTier,
} from './levels';
import {
  SKIN_AURA_IDS,
  SKIN_FACE_IDS,
  SKIN_HEADGEAR_IDS,
  SKIN_PATTERN_IDS,
  SKIN_SCARF_IDS,
  sanitizeCustomPixelArt,
  sanitizeGeneratedSkinBlueprint,
  sanitizeHexColor,
} from './skinBlueprint';
import {
  BOT_ROSTER,
  buildDynamicBotRoster,
  clampBotMaxClassicScore,
  clampBotMaxGuildLevel,
  clampBotMaxLevel,
  clampBotMaxTrophies,
  clampBotMinRushTimeMs,
  createBotDuelState,
  getBotClassicEntries,
  getBotGuilds,
  getBotLevelEntries,
  getBotOnlineCount,
  getBotRushEntries,
  getBotTrophyEntries,
  getDuelSkillForTrophies,
  isBotGuildId,
  isBotUid,
  pickDuelBot,
  rollDuelBotWait,
  stepBotDuel,
} from './bots';
import {
  GUILD_EMBLEM_COLORS,
  GUILD_EMBLEM_ICONS,
  buildGuildEmblemDataUrl,
} from './guildEmblems';

function seededRng(seed: number): () => number {
  return createSeededRng(seed);
}

test('initial tree has safe opening segments with no branches', () => {
  const { segments } = createInitialTree(30, seededRng(42));
  for (let i = 0; i < SAFE_OPENING_SEGMENTS; i++) {
    assert.equal(segments[i].branch, 'none', `segment ${i} must be branch-free`);
  }
});

test('two duel trees built from the same seed are strictly identical', () => {
  const a = createInitialTree(40, createSeededRng(99999), 100);
  const b = createInitialTree(40, createSeededRng(99999), 100);
  assert.deepEqual(
    a.segments.map((s) => s.branch),
    b.segments.map((s) => s.branch)
  );
});

test('generated tree is always solvable over 1,000 segments', () => {
  const rng = seededRng(1337);
  let state = createInitialGameState('playing', rng, 'classic');

  for (let step = 0; step < 1000; step++) {
    const nextSeg = state.segments.find((s) => s.index === state.playerIndex + 1);
    assert.ok(nextSeg, `next segment ${state.playerIndex + 1} must exist`);
    const safeSide = nextSeg.branch === 'left' ? 'right' : 'left';
    const result = attemptClimb(state, safeSide, rng);
    assert.equal(result.hitBranch, false);
    assert.equal(result.nextState.phase, 'playing');
    assert.equal(result.nextState.height, step + 1);
    state = result.nextState;
  }

  assert.equal(state.height, 1000);
  assert.ok(state.score >= 1000);
});

test('hitting a branch triggers gameover in classic mode', () => {
  const rng = seededRng(7);
  let state = createInitialGameState('playing', rng, 'classic');
  while (true) {
    const nextSeg = state.segments.find((s) => s.index === state.playerIndex + 1)!;
    if (nextSeg.branch === 'left' || nextSeg.branch === 'right') {
      const hitResult = attemptClimb(state, nextSeg.branch, rng);
      assert.equal(hitResult.hitBranch, true);
      assert.equal(hitResult.stunned, false);
      assert.equal(hitResult.nextState.phase, 'gameover');
      assert.equal(hitResult.nextState.hitBranchSide, nextSeg.branch);
      break;
    }
    state = attemptClimb(state, 'left', rng).nextState;
  }
});

test('hitting a branch in DUEL mode stuns for 1 second instead of gameover and blocks climbing while dizzy', () => {
  const rng = seededRng(123);
  let state = createInitialGameState('playing', rng, 'duel', 100);
  while (true) {
    const nextSeg = state.segments.find((s) => s.index === state.playerIndex + 1)!;
    if (nextSeg.branch === 'left' || nextSeg.branch === 'right') {
      const hitResult = attemptClimb(state, nextSeg.branch, rng);
      assert.equal(hitResult.hitBranch, true);
      assert.equal(hitResult.stunned, true);
      assert.equal(hitResult.nextState.phase, 'playing');
      assert.equal(hitResult.nextState.stunRemaining, DUEL_STUN_SECONDS);
      assert.equal(hitResult.nextState.hitsTaken, 1);

      // Blocked during stun
      const blocked = attemptClimb(hitResult.nextState, nextSeg.branch === 'left' ? 'right' : 'left', rng);
      assert.equal(blocked.nextState.height, hitResult.nextState.height);

      // Recovers after 1.0s
      const recovered = tickComboTimer(hitResult.nextState, 1.05);
      assert.equal(recovered.stunRemaining, 0);
      const safe = attemptClimb(recovered, nextSeg.branch === 'left' ? 'right' : 'left', rng);
      assert.equal(safe.nextState.height, hitResult.nextState.height + 1);
      break;
    }
    state = attemptClimb(state, 'left', rng).nextState;
  }
});

test('Kilat Puncak rush mode triggers victory on reaching summit height', () => {
  const rng = seededRng(55);
  let state = createInitialGameState('playing', rng, 'rush', 10);
  for (let i = 0; i < 10; i++) {
    const nextSeg = state.segments.find((s) => s.index === state.playerIndex + 1)!;
    const safeSide = nextSeg.branch === 'left' ? 'right' : 'left';
    const res = attemptClimb(state, safeSide, rng);
    state = res.nextState;
    if (i === 9) {
      assert.equal(res.reachedSummit, true);
      assert.equal(state.phase, 'victory');
    }
  }
});

test('Kilat Puncak countdown ticks after first move, adds bonus time on pickup, and ends on timeout', () => {
  const rng = seededRng(9);
  let state = createInitialGameState('playing', rng, 'rush', 80);
  const startRemaining = state.timeRemaining;
  assert.ok(startRemaining > 0);

  // Before first step, countdown stays paused
  const idle = tickComboTimer(state, 2);
  assert.equal(idle.timeRemaining, startRemaining);

  // Place a timeBonus pickup on segment 1 safe lane
  const seg1 = state.segments.find((s) => s.index === 1)!;
  seg1.branch = 'none';
  seg1.timeBonus = 'right';

  const res = attemptClimb(state, 'right', rng);
  assert.equal(res.collectedTimeBonus, true);
  assert.ok(res.nextState.timeRemaining > startRemaining);
  state = res.nextState;

  // Countdown ticks down once moving
  const ticked = tickComboTimer(state, 3);
  assert.ok(ticked.timeRemaining < state.timeRemaining);
  assert.equal(ticked.phase, 'playing');

  // Exhausting timer triggers timeout gameover
  const expired = tickComboTimer(ticked, 100);
  assert.equal(expired.timeRemaining, 0);
  assert.equal(expired.timedOut, true);
  assert.equal(expired.phase, 'gameover');
});

test('collecting a coin awards bonus points and increments coin counter', () => {
  const state = createInitialGameState('playing', seededRng(1));
  const target = state.segments.find((s) => s.index === 1)!;
  target.branch = 'none';
  target.coin = 'right';

  const result = attemptClimb(state, 'right', seededRng(2));
  assert.equal(result.collectedCoin, true);
  assert.equal(result.nextState.coins, 1);
  assert.equal(result.pointsEarned, 1 + COIN_BONUS_POINTS);
});

test('combo multiplier scales and decays on timer without killing the player', () => {
  assert.equal(getComboMultiplier(0), 1);
  assert.equal(getComboMultiplier(6), 2);
  assert.equal(getComboMultiplier(12), 3);
  assert.equal(getComboMultiplier(20), 4);
  assert.equal(getComboMultiplier(32), 5);

  let state = createInitialGameState('playing', seededRng(1));
  for (let i = 0; i < 6; i++) {
    const nextSeg = state.segments.find((s) => s.index === state.playerIndex + 1)!;
    const safeSide = nextSeg.branch === 'left' ? 'right' : 'left';
    state = attemptClimb(state, safeSide, seededRng(i + 10)).nextState;
  }
  assert.equal(state.comboMultiplier, 2);
  const decayed = tickComboTimer(state, 5);
  assert.equal(decayed.phase, 'playing');
  assert.equal(decayed.comboCount, 0);
});

test('biome progression and rush leaderboard ranking work accurately', () => {
  assert.equal(getBiomeForHeight(0), 'dusk');
  assert.equal(getBiomeForHeight(50), 'moonlit');
  assert.equal(getBiomeForHeight(120), 'crimson');
  assert.ok(getDifficultyParams(150).branchChance > getDifficultyParams(0).branchChance);

  const rush: RushLeaderboardEntry[] = [
    { id: 'slow', name: 'A', timeMs: 32500, height: 80, bestCombo: 10, createdAt: 1 },
    { id: 'fast', name: 'B', timeMs: 18200, height: 80, bestCombo: 35, createdAt: 2 },
  ];
  const rankedRush = rankRushLeaderboard(rush);
  assert.equal(rankedRush[0].id, 'fast');

  const classic: LeaderboardEntry[] = Array.from({ length: 12 }, (_, idx) => ({
    id: `id-${idx}`,
    name: `N${idx}`,
    score: idx === 11 ? 500 : idx * 20,
    height: idx * 5,
    bestCombo: idx,
    biome: 'dusk',
    createdAt: 1000 + idx,
  }));
  const ranked = rankLeaderboard(classic, 10);
  assert.equal(ranked.length, 10);
  assert.equal(ranked[0].score, 500);
  assert.equal(qualifiesForLeaderboard(ranked, 999), true);
  assert.equal(insertLeaderboardEntry(ranked, { id: 'x', name: 'X', score: 999, height: 100, bestCombo: 10, biome: 'crimson', createdAt: 9999 })[0].id, 'x');
});

test('sanitizePlayerName strips unsafe symbols and trims', () => {
  assert.equal(sanitizePlayerName('  kage!@#  '), 'KAGE');
  assert.equal(sanitizePlayerName('   '), '');
});

test('Duel Kembar trophies (+21 win / -11 loss, min 0), title tiers, and Game Master email', () => {
  assert.equal(applyDuelTrophyDelta(0, true), 21);
  assert.equal(applyDuelTrophyDelta(21, true), 42);
  assert.equal(applyDuelTrophyDelta(21, false), 10);
  assert.equal(applyDuelTrophyDelta(5, false), 0);

  assert.equal(getTitleRank(0).label, 'Pemula Bayangan');
  assert.equal(getTitleRank(40).label, 'Pendaki Bambu');
  assert.equal(getTitleRank(100).label, 'Ninja Kilat');
  assert.equal(getTitleRank(180).label, 'Master Dahan');
  assert.equal(getTitleRank(320).label, 'Shogun Puncak');
  assert.equal(getTitleRank(599).label, 'Shogun Puncak');
  assert.equal(getTitleRank(600).label, 'Legenda Rembulan');
  assert.equal(getTitleRank(850).label, 'Legenda Rembulan');

  assert.equal(isGameMasterAccount('pandurizky377@gmail.com'), true);
  assert.equal(isGameMasterAccount('PANDURIZKY377@GMAIL.COM'), true);
  assert.equal(isGameMasterAccount('other@gmail.com'), false);
  assert.equal(getTitleRank(0, true).label, 'Game Master');
  assert.equal(getTitleRank(0, true).isGameMaster, true);
});

test('leaderboards deduplicate per player and retain only personal best (400->300 stays 400, 400->405 updates)', () => {
  const classicEntries: LeaderboardEntry[] = [
    { id: 'a1', uid: 'uid-a', name: 'SI A', score: 400, height: 80, bestCombo: 10, biome: 'moonlit', title: 'Ninja Kilat', createdAt: 1 },
    { id: 'a2', uid: 'uid-a', name: 'SI A', score: 300, height: 60, bestCombo: 8, biome: 'dusk', title: 'Ninja Kilat', createdAt: 2 },
    { id: 'b1', uid: 'uid-b', name: 'SI B', score: 250, height: 50, bestCombo: 5, biome: 'dusk', title: 'Pemula Bayangan', createdAt: 3 },
    { id: 'b2', name: 'si b', score: 210, height: 42, bestCombo: 4, biome: 'dusk', createdAt: 4 },
  ];
  const ranked1 = rankLeaderboard(classicEntries, 10);
  // SI A keeps 400; SI B has uid-b and a legacy entry without uid
  assert.equal(ranked1.filter((e) => e.uid === 'uid-a').length, 1);
  assert.equal(ranked1[0].score, 400);

  // Now SI A scores 405 -> replaces 400 with 405
  const updated = insertLeaderboardEntry(ranked1, {
    id: 'a3',
    uid: 'uid-a',
    name: 'SI A',
    score: 405,
    height: 82,
    bestCombo: 12,
    biome: 'moonlit',
    title: 'Master Dahan',
    createdAt: 5,
  });
  assert.equal(updated.filter((e) => e.uid === 'uid-a').length, 1);
  assert.equal(updated[0].score, 405);
  assert.equal(updated[0].title, 'Master Dahan');

  // Rush keeps only fastest timeMs per player
  const rushEntries: RushLeaderboardEntry[] = [
    { id: 'r1', uid: 'uid-x', name: 'X', timeMs: 25000, height: 80, bestCombo: 10, createdAt: 1 },
    { id: 'r2', uid: 'uid-x', name: 'X', timeMs: 31000, height: 80, bestCombo: 9, createdAt: 2 },
    { id: 'r3', uid: 'uid-x', name: 'X', timeMs: 21500, height: 80, bestCombo: 15, createdAt: 3 },
    { id: 'r4', name: 'LEGACY', timeMs: 28000, height: 80, bestCombo: 8, createdAt: 4 },
    { id: 'r5', name: 'legacy', timeMs: 24000, height: 80, bestCombo: 11, createdAt: 5 },
  ];
  const rankedRush = rankRushLeaderboard(rushEntries, 10);
  assert.equal(rankedRush.length, 2);
  assert.equal(rankedRush[0].timeMs, 21500);
  assert.equal(rankedRush[1].timeMs, 24000);
});

import {
  GUILD_WAR_WIN_EXP,
  HELP_REQUEST_COOLDOWN_MS,
  HELP_REQUEST_LIMITS,
  checkGuildJoinEligibility,
  computeGuildWarScore,
  countUnreadMessages,
  createEmptyWarRounds,
  expRequiredForGuildLevel,
  formatGuildTag,
  formatLastSeen,
  generateDeterministicGuildTag,
  generateRandomGuildTag,
  getExpiredChatMessageIds,
  getGuildLevelInfo,
  getGuildLevelTier,
  isGuildOfficer,
  isPlayerOnline,
  isSameSenderAsPrevious,
  isValidRandomGuildTag,
  makeFriendPairId,
  matchesGuildSearch,
  normalizeGuildJoinMode,
  sanitizeGuildTag,
} from './guild';

test('guild EXP level curve, war 3-0 / 2-1 scoring, and helpers work accurately', () => {
  const lv1 = getGuildLevelInfo(0);
  assert.equal(lv1.level, 1);
  assert.equal(lv1.nextLevelExp, 100);

  const lv2 = getGuildLevelInfo(GUILD_WAR_WIN_EXP); // 120 EXP -> Lv.2 with 20/160
  assert.equal(lv2.level, 2);
  assert.equal(lv2.currentExp, 20);
  assert.equal(lv2.nextLevelExp, 160);

  const lv3 = getGuildLevelInfo(270); // 100 + 160 = 260 -> Lv.3 with 10/220
  assert.equal(lv3.level, 3);
  assert.equal(lv3.currentExp, 10);
  assert.equal(lv3.nextLevelExp, 220);

  assert.equal(isGuildOfficer('leader'), true);
  assert.equal(isGuildOfficer('co_leader'), true);
  assert.equal(isGuildOfficer('member'), false);
  assert.equal(makeFriendPairId('uidB', 'uidA'), 'uidA_uidB');
  assert.equal(sanitizeGuildTag(' kage!#1 '), 'KAGE1');

  const r30 = createEmptyWarRounds().map((r) => ({ ...r, winnerGuildId: 'gA' }));
  const sum30 = computeGuildWarScore(r30, 'gA', 'gB');
  assert.equal(sum30.scoreA, 3);
  assert.equal(sum30.scoreB, 0);
  assert.equal(sum30.isComplete, true);
  assert.equal(sum30.winnerSide, 'A');

  const r21 = createEmptyWarRounds().map((r, i) => ({
    ...r,
    winnerGuildId: i === 1 ? 'gB' : 'gA',
  }));
  const sum21 = computeGuildWarScore(r21, 'gA', 'gB');
  assert.equal(sum21.scoreA, 2);
  assert.equal(sum21.scoreB, 1);
  assert.equal(sum21.isComplete, true);
  assert.equal(sum21.winnerSide, 'A');
});

test('random 5-char alphanumeric guild tags, deterministic fallback, search, chat grouping, and 100-message pruning', () => {
  // Legacy format helper stays valid
  assert.equal(formatGuildTag(1), '#001');

  // New random 5-char alphanumeric tags (e.g. K87JH)
  const rng = createSeededRng(4242);
  const generated = new Set<string>();
  for (let i = 0; i < 20; i++) {
    const tag = generateRandomGuildTag(generated, rng);
    assert.equal(tag.length, 5);
    assert.match(tag, /^[A-Z0-9]{5}$/);
    assert.match(tag, /[A-Z]/, 'tag must contain at least one letter');
    assert.match(tag, /[0-9]/, 'tag must contain at least one digit');
    assert.equal(generated.has(tag), false, 'tag must avoid collisions');
    assert.equal(isValidRandomGuildTag(tag), true);
    generated.add(tag);
  }
  assert.equal(isValidRandomGuildTag('#001'), false);
  assert.equal(isValidRandomGuildTag('12345'), false);

  // Deterministic legacy fallback stays stable for the same guildId
  const det1 = generateDeterministicGuildTag('GLD_LEGACY_A');
  const det2 = generateDeterministicGuildTag('GLD_LEGACY_A');
  const det3 = generateDeterministicGuildTag('GLD_LEGACY_B');
  assert.equal(det1, det2);
  assert.equal(det1.length, 5);
  assert.notEqual(det1, det3);

  const g = { name: 'Bayangan Utara', tag: 'K87JH' };
  assert.equal(matchesGuildSearch(g, ''), true);
  assert.equal(matchesGuildSearch(g, 'bayang'), true);
  assert.equal(matchesGuildSearch(g, 'K87JH'), true);
  assert.equal(matchesGuildSearch(g, '#k87jh'), true);
  assert.equal(matchesGuildSearch(g, '87J'), true);
  assert.equal(matchesGuildSearch(g, 'ZZ999'), false);

  // Leaderboard limit is Top 20, season rewards only Top 10
  assert.equal(LEADERBOARD_LIMIT, 20);
  const manyScores: LeaderboardEntry[] = Array.from({ length: 25 }, (_, i) => ({
    id: `p-${i}`,
    uid: `u-${i}`,
    name: `N${i}`,
    score: (i + 1) * 10,
    height: i + 1,
    bestCombo: i,
    biome: 'dusk',
    createdAt: i + 1,
  }));
  const ranked20 = rankLeaderboard(manyScores);
  assert.equal(ranked20.length, 20);
  assert.equal(ranked20[0].score, 250);
  assert.ok(getSeasonRewardForRank(10).coins > 0);
  assert.equal(getSeasonRewardForRank(11).coins, 0);
  assert.equal(getSeasonRewardForRank(11).trophies, 0);
  assert.equal(getSeasonRewardForRank(11).crystals, 0);
  assert.equal(getSeasonRewardForRank(11).exp, 0);

  const msgs = [
    { id: '1', senderUid: 'a', createdAtMs: 1 },
    { id: '2', senderUid: 'a', createdAtMs: 2 },
    { id: '3', senderUid: 'b', createdAtMs: 3 },
    { id: '4', senderUid: 'b', createdAtMs: 4 },
    { id: '5', senderUid: 'a', createdAtMs: 5 },
  ];
  assert.equal(isSameSenderAsPrevious(msgs, 0), false);
  assert.equal(isSameSenderAsPrevious(msgs, 1), true);
  assert.equal(isSameSenderAsPrevious(msgs, 2), false);
  assert.equal(isSameSenderAsPrevious(msgs, 3), true);
  assert.equal(isSameSenderAsPrevious(msgs, 4), false);

  const many = Array.from({ length: 105 }, (_, idx) => ({
    id: `m-${idx + 1}`,
    createdAtMs: idx + 1,
  }));
  const expired = getExpiredChatMessageIds(many, 100);
  assert.equal(expired.length, 5);
  assert.deepEqual(expired.sort(), ['m-1', 'm-2', 'm-3', 'm-4', 'm-5']);
});

test('skins unlock logic (GM unlocks all), affordability, and Santa Rusa 2026 metadata', () => {
  assert.equal(NINJA_SKINS.length, 26);
  assert.equal(NINJA_SKINS.filter((s) => !s.gmOnly).length, 25);
  assert.equal(NINJA_SKINS.filter((s) => s.rarity === 'legend').length, 12);

  const panda = getNinjaSkin('panda_gemoy');
  assert.equal(panda.rarity, 'legend');
  assert.equal(panda.currency, 'idr');
  assert.equal(panda.price, 15000);
  assert.equal(panda.limitedOffer, true);
  assert.equal(panda.specialFeature, 'panda_gemoy');
  assert.equal(panda.parts?.aura, 'love_hearts');
  const pandaDefaultPricing = resolveSkinPricing(panda, null);
  assert.equal(pandaDefaultPricing.hasDiscount, false);
  assert.equal(pandaDefaultPricing.finalPrice, 15000);
  const pandaGmPromo = resolveSkinPricing(panda, {
    panda_gemoy: { discountEnabled: true, discountPrice: 12000 },
  });
  assert.equal(pandaGmPromo.hasDiscount, true);
  assert.equal(pandaGmPromo.finalPrice, 12000);
  assert.equal(pandaGmPromo.discountPercent, 20);

  const sutra = getNinjaSkin('sutra_noir');
  assert.equal(sutra.currency, 'souls');
  assert.equal(sutra.price, 190);
  assert.equal(sutra.rarity, 'legend');

  // Verify rarity & currency breakdown after swapping Iblis Merah/Hitam to QRIS and Sutra Noir to Soul
  const newRareCoinIds = ['midnight', 'rubah_bayangan', 'samurai_baja'];
  for (const id of newRareCoinIds) {
    const s = getNinjaSkin(id);
    assert.equal(s.rarity, 'rare');
    assert.equal(s.currency, 'coins');
  }
  const newEpicSoulIds = ['roh_biru', 'pemburu_jiwa'];
  for (const id of newEpicSoulIds) {
    const s = getNinjaSkin(id);
    assert.equal(s.rarity, 'epic');
    assert.equal(s.currency, 'souls');
  }
  assert.equal(getNinjaSkin('petir_ungu').rarity, 'epic');
  assert.equal(getNinjaSkin('petir_ungu').currency, 'crystals');

  for (const id of ['iblis_merah', 'iblis_hitam']) {
    const s = getNinjaSkin(id);
    assert.equal(s.rarity, 'legend');
    assert.equal(s.currency, 'idr');
    assert.equal(s.price, 15000);
  }
  assert.equal(getNinjaSkin('malaikat_cahaya').rarity, 'legend');
  assert.equal(getNinjaSkin('malaikat_cahaya').currency, 'souls');
  assert.equal(getNinjaSkin('raja_kematian').rarity, 'legend');
  assert.equal(getNinjaSkin('raja_kematian').currency, 'crystals');

  const santa = getNinjaSkin('natal2026');
  assert.equal(santa.yearBadge, '2026');
  assert.equal(santa.currency, 'snowflakes');
  assert.equal(santa.specialFeature, 'antlers');

  assert.equal(isSkinUnlocked('default', [], false), true);
  assert.equal(isSkinUnlocked('shogun_celestial', [], false), false);
  assert.equal(isSkinUnlocked('shogun_celestial', ['shogun_celestial'], false), true);
  assert.equal(isSkinUnlocked('shogun_celestial', [], true), true);
  assert.equal(isSkinUnlocked('natal2026', [], true), true);

  assert.equal(canAffordSkin(santa, { coins: 0, crystals: 0, snowflakes: 179 }), false);
  assert.equal(canAffordSkin(santa, { coins: 0, crystals: 0, snowflakes: 180 }), true);

  assert.equal(canAffordSkin(sutra, { coins: 9999, crystals: 999, snowflakes: 999, souls: 189 }), false);
  assert.equal(canAffordSkin(sutra, { coins: 0, crystals: 0, snowflakes: 0, souls: 190 }), true);
  assert.equal(canAffordSkin(getNinjaSkin('iblis_merah'), { coins: 999999, crystals: 9999, snowflakes: 9999, souls: 9999 }), false);
});

test('Friday 15:00-16:00 WIB automatic 2x Coin Rain vs GM 3x override, snow event, and special title priority', () => {
  // Friday 2026-12-25 15:30 WIB == 2026-12-25 08:30 UTC
  const fri1530Wib = Date.UTC(2026, 11, 25, 8, 30, 0);
  // Friday 2026-12-25 16:05 WIB == 2026-12-25 09:05 UTC
  const fri1605Wib = Date.UTC(2026, 11, 25, 9, 5, 0);

  const autoOn = getEffectiveCoinRainState(DEFAULT_GLOBAL_EVENTS, fri1530Wib);
  assert.equal(autoOn.active, true);
  assert.equal(autoOn.multiplier, 2);
  assert.equal(autoOn.source, 'friday_auto');

  const autoOff = getEffectiveCoinRainState(DEFAULT_GLOBAL_EVENTS, fri1605Wib);
  assert.equal(autoOff.active, false);
  assert.equal(autoOff.multiplier, 1);

  const gmConfig = {
    ...DEFAULT_GLOBAL_EVENTS,
    coinRainEnabled: true,
    coinRainUntilMs: fri1530Wib + 60000,
    snowEnabled: true,
    snowUntilMs: null,
  };
  const gmOverride = getEffectiveCoinRainState(gmConfig, fri1530Wib);
  assert.equal(gmOverride.multiplier, 4);
  assert.equal(gmOverride.source, 'gm');
  assert.equal(isSnowEventActive(gmConfig, fri1530Wib), true);

  const gm5x = getEffectiveCoinRainState(
    { ...gmConfig, coinRaidMultiplier: 5 },
    fri1530Wib
  );
  assert.equal(gm5x.multiplier, 5);

  // 3x coin multiplier produces noticeably more coins than 1x over 200 segments
  const normalTree = createInitialTree(200, seededRng(77), null, 'classic', 1, false);
  const rainTree = createInitialTree(200, seededRng(77), null, 'classic', 3, false);
  const normalCoins = normalTree.segments.filter((s) => s.coin !== null).length;
  const rainCoins = rainTree.segments.filter((s) => s.coin !== null).length;
  assert.ok(rainCoins > normalCoins, `expected rainCoins (${rainCoins}) > normalCoins (${normalCoins})`);

  // Snowflakes spawn and collect cleanly during snow event
  const snowTree = createInitialTree(200, seededRng(88), null, 'classic', 1, true);
  assert.ok(snowTree.segments.some((s) => s.snowflake !== null));

  const state = createInitialGameState('playing', seededRng(1), 'classic', null, 1, true);
  const seg1 = state.segments.find((s) => s.index === 1)!;
  seg1.branch = 'none';
  seg1.snowflake = 'left';
  const picked = attemptClimb(state, 'left', seededRng(2), 1, true);
  assert.equal(picked.collectedSnowflake, true);
  assert.equal(picked.nextState.snowflakes, 1);

  // Title priority: Game Master > Executive/Chairman/V.I.P > trophy rank (CEO removed)
  assert.equal(getTitleRank(500, true, 'executive').label, 'Game Master');
  assert.equal(getTitleRank(0, false, 'executive').label, 'Executive');
  assert.equal(getTitleRank(0, false, 'chairman').label, 'Chairman');
  assert.equal(getTitleRank(0, false, 'vip').label, 'V.I.P');
  assert.equal(getTitleRank(100, false, null).label, 'Ninja Kilat');
  assert.equal(isValidSpecialTitle('ceo' as never), false);
  assert.equal(isValidSpecialTitle('executive'), true);
});

test('duel branch layouts stay 100% identical even when coinMultiplier, snowActive, or soulActive differ', () => {
  const treeA = createInitialTree(120, createSeededRng(54321), 100, 'duel', 1, false, false);
  const treeB = createInitialTree(120, createSeededRng(54321), 100, 'duel', 3, true, true);
  assert.deepEqual(
    treeA.segments.map((s) => s.branch),
    treeB.segments.map((s) => s.branch)
  );
  assert.deepEqual(
    treeA.segments.map((s) => s.branchStyle),
    treeB.segments.map((s) => s.branchStyle)
  );
});

test('Soul event timer, Soul orb spawn/collection, and shocked face emote icon work accurately', () => {
  const now = 1_800_000_000_000;
  assert.equal(isSoulEventActive(DEFAULT_GLOBAL_EVENTS, now), false);
  assert.equal(
    isSoulEventActive({ ...DEFAULT_GLOBAL_EVENTS, soulEnabled: true, soulUntilMs: null }, now),
    true
  );
  assert.equal(
    isSoulEventActive(
      { ...DEFAULT_GLOBAL_EVENTS, soulEnabled: true, soulUntilMs: now + 60_000 },
      now
    ),
    true
  );
  assert.equal(
    isSoulEventActive(
      { ...DEFAULT_GLOBAL_EVENTS, soulEnabled: true, soulUntilMs: now - 1_000 },
      now
    ),
    false
  );

  const soulTree = createInitialTree(200, seededRng(99), null, 'classic', 1, false, true);
  assert.ok(soulTree.segments.some((s) => s.soul !== null));

  const state = createInitialGameState('playing', seededRng(1), 'classic', null, 1, false, true);
  const seg1 = state.segments.find((s) => s.index === 1)!;
  seg1.branch = 'none';
  seg1.soul = 'right';
  const picked = attemptClimb(state, 'right', seededRng(2), 1, false, true);
  assert.equal(picked.collectedSoul, true);
  assert.equal(picked.nextState.souls, 1);

  const shockEmote = getEmoteDef('sweat');
  assert.equal(shockEmote.icon, '😱');
});

test('presence helpers format online and offline last-seen durations accurately', () => {
  const now = 1_700_000_000_000;
  assert.equal(isPlayerOnline(now - 30_000, now), true);
  assert.equal(isPlayerOnline(now - 180_000, now), false);
  // Explicit offline flag immediately marks user offline even if timestamp is fresh
  assert.equal(isPlayerOnline(now - 5_000, now, false), false);
  // Tolerates minor device clock skew (friend clock slightly ahead)
  assert.equal(isPlayerOnline(now + 45_000, now, true), true);

  assert.equal(formatLastSeen(now - 10_000, now), 'Online');
  assert.match(formatLastSeen(now - 5 * 60_000, now), /^Terakhir online 5 mnt lalu \(\d{2}:\d{2}\)$/);
  assert.match(formatLastSeen(now - 3 * 3600_000, now), /^Terakhir online 3 jam lalu \(\d{2}:\d{2}\)$/);
  assert.match(formatLastSeen(now - 2 * 86400_000, now), /^Terakhir online \d+ \w+ · \d{2}:\d{2}$/);
  assert.equal(formatLastSeen(null, now), 'Offline · Belum tercatat');
});

test('BGM track lookup, skin rarity sorting, nick styles, and unread message counting work accurately', () => {
  // BGM tracks (default + 2 GM-selectable MP3s)
  assert.equal(BGM_TRACKS.length, 3);
  assert.equal(getBgmTrackById('unknown').id, 'default');
  assert.equal(getBgmTrackById('mice_on_venus').id, 'default');
  assert.equal(getBgmTrackById('victory').id, 'victory');
  assert.equal(getBgmTrackById('dhurke').id, 'dhurke');

  // Skin rarity order: common -> rare -> epic -> legend (IDR luxury skin at end of legend)
  const sorted = sortSkinsByRarity(NINJA_SKINS);
  const rankMap = { common: 0, rare: 1, epic: 2, legend: 3 };
  for (let i = 1; i < sorted.length; i++) {
    assert.ok(rankMap[sorted[i].rarity] >= rankMap[sorted[i - 1].rarity]);
  }
  assert.equal(sorted[0].id, 'default');
  assert.equal(sorted[sorted.length - 1].currency, 'idr');
  assert.equal(sorted[sorted.length - 2].currency, 'idr');

  // Nick styles (free, coin solid, coin 3-color gradient, QRIS IDR 3-color gradient)
  assert.equal(isNickStyleUnlocked('default', [], false), true);
  assert.equal(isNickStyleUnlocked('grad_imperial', [], false), false);
  assert.equal(isNickStyleUnlocked('grad_imperial', ['grad_imperial'], false), true);
  assert.equal(isNickStyleUnlocked('grad_imperial', [], true), true);
  const gradCoin = NICK_STYLES.find((s) => s.id === 'grad_senja')!;
  assert.equal(canAffordNickStyle(gradCoin, gradCoin.price - 1), false);
  assert.equal(canAffordNickStyle(gradCoin, gradCoin.price), true);
  const gradIdr = NICK_STYLES.find((s) => s.id === 'grad_royal_gold')!;
  assert.equal(canAffordNickStyle(gradIdr, 999999), false);

  // Unread counter skips own messages and counts only messages newer than lastReadMs
  const sampleMsgs = [
    { senderUid: 'friend', createdAtMs: 1000 },
    { senderUid: 'me', createdAtMs: 2500 },
    { senderUid: 'friend', createdAtMs: 3000 },
    { senderUid: 'friend', createdAtMs: 4000 },
  ];
  assert.equal(countUnreadMessages(sampleMsgs, 'me', 1500), 2);
  assert.equal(countUnreadMessages(sampleMsgs, 'me', 4000), 0);
});

test('Legenda Rembulan inactivity decay floors cleanly at 590 trophies', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const now = 1_800_000_000_000;

  assert.equal(LEGEND_RANK_MIN_TROPHIES, 600);
  assert.equal(DECAY_FLOOR_TROPHIES, 590);

  // Below 600: never decays
  assert.equal(computeInactivityDecay(595, now - 5 * dayMs, now).newTrophies, 595);
  // Less than 24h inactive: no decay
  assert.equal(computeInactivityDecay(650, now - dayMs + 60_000, now).newTrophies, 650);
  // 2 full days inactive from 640 -> -30 = 610
  const d2 = computeInactivityDecay(640, now - 2 * dayMs, now);
  assert.equal(d2.daysMissed, 2);
  assert.equal(d2.newTrophies, 610);
  // Heavy inactivity floors at 590 (never below 590)
  const floorRes = computeInactivityDecay(605, now - 10 * dayMs, now);
  assert.equal(floorRes.newTrophies, 590);
});

test('weekly season reward curve and Friday 15:00 WIB season key rollover work accurately', () => {
  assert.deepEqual(getSeasonRewardForRank(1), { rank: 1, trophies: 45, coins: 80, crystals: 8, exp: 500 });
  assert.deepEqual(getSeasonRewardForRank(2), { rank: 2, trophies: 32, coins: 55, crystals: 6, exp: 400 });
  assert.deepEqual(getSeasonRewardForRank(3), { rank: 3, trophies: 24, coins: 40, crystals: 4, exp: 350 });
  assert.deepEqual(getSeasonRewardForRank(5), { rank: 5, trophies: 16, coins: 25, crystals: 3, exp: 250 });
  assert.deepEqual(getSeasonRewardForRank(10), { rank: 10, trophies: 10, coins: 15, crystals: 2, exp: 150 });
  assert.deepEqual(getSeasonRewardForRank(11), { rank: 11, trophies: 0, coins: 0, crystals: 0, exp: 0 });

  // Friday 2026-12-25 14:55 WIB (07:55 UTC) vs 15:05 WIB (08:05 UTC)
  const beforeReset = Date.UTC(2026, 11, 25, 7, 55, 0);
  const afterReset = Date.UTC(2026, 11, 25, 8, 5, 0);
  assert.notEqual(getCurrentSeasonKey(beforeReset), getCurrentSeasonKey(afterReset));
});

test('custom skins registry and emote unlock helpers work accurately', () => {
  registerCustomSkins([
    {
      id: 'idul_fitri_test',
      name: 'Pendekar Ketupat',
      rarity: 'epic',
      rarityLabel: 'Epic',
      rarityColor: '#b197fc',
      currency: 'event_tokens',
      price: 60,
      description: 'Test skin',
      parts: { headgear: 'peci', face: 'classic', scarf: 'cape', aura: 'lantern_gold' },
      palette: {
        suitDark: '#0b3d24',
        suitMid: '#1f7a4c',
        suitRim: '#51cf66',
        skin: '#f1c27d',
        eye: '#fff9db',
        band: '#1f7a4c',
        bandLight: '#51cf66',
        belt: '#ffd43b',
        steel: '#e9ecef',
        trim: '#ffd43b',
        boots: '#0b3d24',
        scarfA: '#ffd43b',
        scarfB: '#fff3bf',
      },
      isCustom: true,
      active: true,
    },
  ]);
  const loaded = getNinjaSkin('idul_fitri_test');
  assert.equal(loaded.id, 'idul_fitri_test');
  assert.equal(loaded.parts?.headgear, 'peci');
  assert.equal(canAffordSkin(loaded, { coins: 0, crystals: 0, snowflakes: 0, eventTokens: 59 }), false);
  assert.equal(canAffordSkin(loaded, { coins: 0, crystals: 0, snowflakes: 0, eventTokens: 60 }), true);
  registerCustomSkins([]);

  assert.equal(isEmoteUnlocked('wave', [], false), true);
  assert.equal(isEmoteUnlocked('joget', [], false), false);
  assert.equal(isEmoteUnlocked('joget', ['joget'], false), true);
  assert.equal(isEmoteUnlocked('taunt_laugh', [], true), true);
});

test('GM-exclusive avatar skin is hidden from non-GM shops and blocked from non-GM unlock', () => {
  const gmSkin = getNinjaSkin('gm_creator');
  assert.equal(gmSkin.id, 'gm_creator');
  assert.equal(gmSkin.gmOnly, true);
  assert.equal(gmSkin.specialFeature, 'gm_avatar');

  const playerShop = getAllSkins(false, false);
  const gmShop = getAllSkins(false, true);
  assert.equal(playerShop.some((s) => s.id === 'gm_creator'), false);
  assert.equal(gmShop.some((s) => s.id === 'gm_creator'), true);

  assert.equal(isSkinUnlocked('gm_creator', ['gm_creator'], false), false);
  assert.equal(isSkinUnlocked('gm_creator', [], false), false);
  assert.equal(isSkinUnlocked('gm_creator', [], true), true);
});

test('loot altitude gates: coins start at 15m, snowflakes at 50m, and souls in crimson zone (120m+)', () => {
  assert.equal(COIN_MIN_HEIGHT, 15);
  assert.equal(LOOT_MIN_HEIGHT, 50);
  assert.equal(SOUL_MIN_HEIGHT, 120);
  assert.equal(getBiomeForHeight(SOUL_MIN_HEIGHT - 1) === 'crimson', false);
  assert.equal(getBiomeForHeight(SOUL_MIN_HEIGHT), 'crimson');

  const tree = createInitialTree(300, seededRng(2026), null, 'classic', 3, true, true);
  for (const seg of tree.segments) {
    if (seg.index < COIN_MIN_HEIGHT) {
      assert.equal(seg.coin, null, `coin must not spawn at ${seg.index}m`);
    }
    if (seg.index < LOOT_MIN_HEIGHT) {
      assert.equal(seg.snowflake, null, `snowflake must not spawn at ${seg.index}m`);
    }
    if (seg.index < SOUL_MIN_HEIGHT) {
      assert.equal(seg.soul, null, `soul must not spawn below crimson zone at ${seg.index}m`);
    }
  }
  assert.ok(tree.segments.some((s) => s.index >= COIN_MIN_HEIGHT && s.coin !== null));
  assert.ok(tree.segments.some((s) => s.index >= LOOT_MIN_HEIGHT && s.snowflake !== null));
  assert.ok(tree.segments.some((s) => s.index >= SOUL_MIN_HEIGHT && s.soul !== null));
});

test('guild level tiers (1-10, 11-13, 14-15, 16-17, 18-19, 20+), steeper EXP curve, mission active, and help limits', () => {
  assert.equal(getGuildLevelTier(1).id, 'pemula');
  assert.equal(getGuildLevelTier(10).id, 'pemula');
  assert.equal(getGuildLevelTier(11).id, 'baja');
  assert.equal(getGuildLevelTier(13).id, 'baja');
  assert.equal(getGuildLevelTier(14).id, 'giok');
  assert.equal(getGuildLevelTier(15).id, 'giok');
  assert.equal(getGuildLevelTier(16).id, 'kristal');
  assert.equal(getGuildLevelTier(17).id, 'kristal');
  assert.equal(getGuildLevelTier(18).id, 'shogun');
  assert.equal(getGuildLevelTier(19).id, 'shogun');
  assert.equal(getGuildLevelTier(20).id, 'legenda');
  assert.equal(getGuildLevelTier(30).id, 'legenda');
  assert.equal(getGuildLevelTier(20).animated, true);

  // EXP requirement strictly rises across every tier boundary
  assert.ok(expRequiredForGuildLevel(11) > expRequiredForGuildLevel(10));
  assert.ok(expRequiredForGuildLevel(14) > expRequiredForGuildLevel(13));
  assert.ok(expRequiredForGuildLevel(16) > expRequiredForGuildLevel(15));
  assert.ok(expRequiredForGuildLevel(18) > expRequiredForGuildLevel(17));
  assert.ok(expRequiredForGuildLevel(20) > expRequiredForGuildLevel(19));

  const now = 1_800_000_000_000;
  assert.equal(isGuildMissionActive(DEFAULT_GLOBAL_EVENTS, now), false);
  const activeCfg = {
    ...DEFAULT_GLOBAL_EVENTS,
    guildMission: {
      id: 'gm_1',
      active: true,
      title: 'Panjat 5.000m',
      targetMeters: 5000,
      rewardCoins: 300,
      rewardCrystals: 10,
      rewardGuildExp: 200,
      untilMs: null,
    },
  };
  assert.equal(isGuildMissionActive(activeCfg, now), true);
  assert.equal(
    isGuildMissionActive(
      { ...activeCfg, guildMission: { ...activeCfg.guildMission, untilMs: now - 1 } },
      now
    ),
    false
  );

  // Balanced help request limits & 6-hour cooldown
  assert.equal(HELP_REQUEST_COOLDOWN_MS, 6 * 60 * 60 * 1000);
  assert.equal(HELP_REQUEST_LIMITS.coins.maxAmount, 100);
  assert.equal(HELP_REQUEST_LIMITS.coins.donateStep, 25);
  assert.equal(HELP_REQUEST_LIMITS.souls.maxAmount, 5);
  assert.equal(HELP_REQUEST_LIMITS.souls.donateStep, 1);
});

test('account level curve (Lv.1-100), cap, and run EXP calculation work accurately', () => {
  assert.equal(MAX_ACCOUNT_LEVEL, 100);
  // Strictly monotonic across all 100 levels (covering 1-5, 6-10, 11-15, 16-25, 26-50, 51-100)
  for (let lv = 2; lv <= MAX_ACCOUNT_LEVEL; lv++) {
    assert.ok(
      expRequiredForAccountLevel(lv) > expRequiredForAccountLevel(lv - 1),
      `expected EXP at Lv.${lv} (${expRequiredForAccountLevel(lv)}) > Lv.${lv - 1} (${expRequiredForAccountLevel(lv - 1)})`
    );
  }
  // Exact band anchors
  assert.equal(expRequiredForAccountLevel(1), 100);
  assert.equal(expRequiredForAccountLevel(5), 300);
  assert.equal(expRequiredForAccountLevel(6), 380);
  assert.equal(expRequiredForAccountLevel(10), 700);
  assert.equal(expRequiredForAccountLevel(11), 820);
  assert.equal(expRequiredForAccountLevel(15), 1300);
  assert.equal(expRequiredForAccountLevel(16), 1450);
  assert.equal(expRequiredForAccountLevel(25), 2710);
  assert.equal(expRequiredForAccountLevel(26), 2900);
  assert.equal(expRequiredForAccountLevel(50), 6740);
  assert.equal(expRequiredForAccountLevel(51), 7000);
  assert.equal(expRequiredForAccountLevel(100), 16800);

  // Progression and Lv.100 cap
  const lv1 = getAccountLevelInfo(0);
  assert.equal(lv1.level, 1);
  assert.equal(lv1.currentExp, 0);
  assert.equal(lv1.nextLevelExp, 100);
  assert.equal(lv1.isMax, false);

  const lv2 = getAccountLevelInfo(125);
  assert.equal(lv2.level, 2);
  assert.equal(lv2.currentExp, 25);
  assert.equal(lv2.nextLevelExp, 150);

  // Unlimited progression past Lv.100 using constant Lv.100 step cost (16,800 EXP)
  assert.equal(POST_100_STEP_EXP, 16800);
  assert.equal(expRequiredForAccountLevel(101), 16800);
  assert.equal(expRequiredForAccountLevel(150), 16800);
  const lv100Exact = getAccountLevelInfo(728_500);
  assert.equal(lv100Exact.level, 100);
  assert.equal(lv100Exact.currentExp, 0);
  assert.equal(lv100Exact.nextLevelExp, 16800);
  assert.equal(lv100Exact.isMax, false);
  const lv102 = getAccountLevelInfo(728_500 + 16_800 * 2 + 4_200);
  assert.equal(lv102.level, 102);
  assert.equal(lv102.currentExp, 4_200);
  assert.equal(lv102.nextLevelExp, 16800);
  assert.equal(lv102.isMax, false);
  assert.equal(getAccountLevelTier(102).id, 'grandmaster');

  // Run EXP calculation (0 at 0m, 5 EXP under 20m, full formula at 20m+)
  assert.equal(calculateRunAccountExp({ mode: 'classic', height: 0, bestCombo: 0 }), 0);
  assert.equal(calculateRunAccountExp({ mode: 'classic', height: 5, bestCombo: 3 }), 5);
  assert.equal(calculateRunAccountExp({ mode: 'classic', height: 19, bestCombo: 10 }), 5);
  assert.equal(calculateRunAccountExp({ mode: 'classic', height: 20, bestCombo: 0 }), 31);
  assert.equal(calculateRunAccountExp({ mode: 'classic', height: 50, bestCombo: 10 }), 60);
  assert.equal(calculateRunAccountExp({ mode: 'classic', height: 1000, bestCombo: 100 }), 250);
  assert.equal(calculateRunAccountExp({ mode: 'rush', height: 80, bestCombo: 20, victory: true }), 80);
  assert.equal(calculateRunAccountExp({ mode: 'rush', height: 0, bestCombo: 0, victory: false }), 0);
  assert.equal(calculateRunAccountExp({ mode: 'rush', height: 8, bestCombo: 2, victory: false }), 5);
  assert.equal(calculateRunAccountExp({ mode: 'rush', height: 19, bestCombo: 4, victory: false }), 5);
  assert.equal(calculateRunAccountExp({ mode: 'rush', height: 40, bestCombo: 5, victory: false }), 32);
  assert.equal(calculateRunAccountExp({ mode: 'duel', height: 100, bestCombo: 15, victory: true }), 90);
  assert.equal(calculateRunAccountExp({ mode: 'duel', height: 80, bestCombo: 10, victory: false }), 35);
});

test('guild join eligibility enforces mode, trophy/level gates, member cap, and invite bypass', () => {
  assert.equal(normalizeGuildJoinMode('open'), 'open');
  assert.equal(normalizeGuildJoinMode('invite_only'), 'invite_only');
  assert.equal(normalizeGuildJoinMode('closed'), 'closed');
  assert.equal(normalizeGuildJoinMode('invalid'), 'open');

  // Open guild within requirements
  const openOk = checkGuildJoinEligibility(
    { joinMode: 'open', minTrophies: 100, minLevel: 5, memberCount: 10 },
    { trophies: 150, level: 6 }
  );
  assert.equal(openOk.canJoinDirectly, true);
  assert.equal(openOk.canRequestJoin, false);
  assert.equal(openOk.reason, null);

  // Already in a guild
  const inGuild = checkGuildJoinEligibility(
    { joinMode: 'open', minTrophies: 0, minLevel: 1, memberCount: 5 },
    { trophies: 500, level: 20, alreadyInGuild: true }
  );
  assert.equal(inGuild.canJoinDirectly, false);
  assert.equal(inGuild.canRequestJoin, false);
  assert.ok(inGuild.reason);

  // Full guild (25/25)
  const full = checkGuildJoinEligibility(
    { joinMode: 'open', minTrophies: 0, minLevel: 1, memberCount: 25 },
    { trophies: 500, level: 20 }
  );
  assert.equal(full.canJoinDirectly, false);
  assert.equal(full.canRequestJoin, false);

  // Closed guild blocks non-invited, allows invited bypass
  const closedBlocked = checkGuildJoinEligibility(
    { joinMode: 'closed', minTrophies: 0, minLevel: 1, memberCount: 5 },
    { trophies: 500, level: 20 },
    false
  );
  assert.equal(closedBlocked.canJoinDirectly, false);
  assert.equal(closedBlocked.canRequestJoin, false);

  const closedInvited = checkGuildJoinEligibility(
    { joinMode: 'closed', minTrophies: 500, minLevel: 30, memberCount: 5 },
    { trophies: 10, level: 1 },
    true
  );
  assert.equal(closedInvited.canJoinDirectly, true);

  // Trophy and level gates
  const lowTrophy = checkGuildJoinEligibility(
    { joinMode: 'open', minTrophies: 200, minLevel: 5, memberCount: 5 },
    { trophies: 150, level: 10 }
  );
  assert.equal(lowTrophy.canJoinDirectly, false);
  assert.match(lowTrophy.reason || '', /200 trofi/);

  const lowLevel = checkGuildJoinEligibility(
    { joinMode: 'open', minTrophies: 100, minLevel: 12, memberCount: 5 },
    { trophies: 300, level: 8 }
  );
  assert.equal(lowLevel.canJoinDirectly, false);
  assert.match(lowLevel.reason || '', /Lv\.12/);

  // Invite-only guild allows request when meeting requirements, direct join when invited
  const inviteReq = checkGuildJoinEligibility(
    { joinMode: 'invite_only', minTrophies: 100, minLevel: 5, memberCount: 5 },
    { trophies: 120, level: 5 },
    false
  );
  assert.equal(inviteReq.canJoinDirectly, false);
  assert.equal(inviteReq.canRequestJoin, true);

  const inviteBypass = checkGuildJoinEligibility(
    { joinMode: 'invite_only', minTrophies: 500, minLevel: 20, memberCount: 5 },
    { trophies: 50, level: 2 },
    true
  );
  assert.equal(inviteBypass.canJoinDirectly, true);
  assert.equal(inviteBypass.canRequestJoin, false);
});

test('account level crest tiers escalate cleanly from bronze to grandmaster Lv.100', () => {
  const cases = [
    { lv: 1, id: 'bronze', engraved: false, hasCrown: false, hasWings: false, shimmer: false },
    { lv: 9, id: 'bronze', engraved: false, hasCrown: false, hasWings: false, shimmer: false },
    { lv: 10, id: 'jade', engraved: false, hasCrown: false, hasWings: false, shimmer: false },
    { lv: 19, id: 'jade', engraved: false, hasCrown: false, hasWings: false, shimmer: false },
    { lv: 20, id: 'sapphire', engraved: false, hasCrown: false, hasWings: false, shimmer: false },
    { lv: 29, id: 'sapphire', engraved: false, hasCrown: false, hasWings: false, shimmer: false },
    { lv: 30, id: 'amethyst', engraved: true, hasCrown: false, hasWings: false, shimmer: false },
    { lv: 49, id: 'amethyst', engraved: true, hasCrown: false, hasWings: false, shimmer: false },
    { lv: 50, id: 'gold_elite', engraved: true, hasCrown: true, hasWings: false, shimmer: true },
    { lv: 74, id: 'gold_elite', engraved: true, hasCrown: true, hasWings: false, shimmer: true },
    { lv: 75, id: 'crimson_legend', engraved: true, hasCrown: true, hasWings: true, shimmer: true },
    { lv: 99, id: 'crimson_legend', engraved: true, hasCrown: true, hasWings: true, shimmer: true },
    { lv: 100, id: 'grandmaster', engraved: true, hasCrown: true, hasWings: true, shimmer: true },
    { lv: 150, id: 'grandmaster', engraved: true, hasCrown: true, hasWings: true, shimmer: true },
  ] as const;

  for (const c of cases) {
    const tier = getAccountLevelTier(c.lv);
    assert.equal(tier.id, c.id, `Lv.${c.lv} tier id mismatch`);
    assert.equal(tier.engraved, c.engraved, `Lv.${c.lv} engraved mismatch`);
    assert.equal(tier.hasCrown, c.hasCrown, `Lv.${c.lv} hasCrown mismatch`);
    assert.equal(tier.hasWings, c.hasWings, `Lv.${c.lv} hasWings mismatch`);
    assert.equal(tier.shimmer, c.shimmer, `Lv.${c.lv} shimmer mismatch`);
  }
});

test('GM decorative nickname helpers, slug derivation, and Co-GM 24h ban limit work accurately', () => {
  assert.equal(CO_GM_MAX_BAN_HOURS, 24);
  assert.equal(CO_GM_MAX_BAN_MS, 24 * 60 * 60 * 1000);

  // GM can use brackets, spaces, and tasteful ASCII symbols (max 20 chars)
  assert.equal(sanitizeGmNickname('  [GM]   Pandu* ★  '), '[GM] Pandu*');
  assert.equal(isValidGmNickname('[GM] Pandu*'), true);
  assert.equal(isValidGmNickname('(Kage)-01!'), true);
  assert.equal(isValidGmNickname('[]'), false);
  assert.equal(isValidGmNickname('[1]'), false);
  assert.equal(isValidGmNickname('a'.repeat(21)), false);

  // Role-aware normalization & validation
  assert.equal(normalizeNicknameForRole('[GM] Pandu!', true), '[GM] Pandu!');
  assert.equal(normalizeNicknameForRole('[GM] Pandu!', false), 'GMPandu');
  assert.equal(isValidNicknameForRole('[GM] Pandu*', true), true);
  assert.equal(isValidNicknameForRole('[GM] Pandu*', false), false);
  assert.equal(isValidNicknameForRole('Kage_99', false), true);
  assert.equal(isValidNicknameForRole('Kage_99_123456789', false), false);

  // Firestore lookup slug stays strictly lowercase alphanumeric/underscore (3-16 chars)
  assert.equal(deriveUsernameSlug('[GM] Pandu*'), 'gmpandu');
  assert.equal(deriveUsernameSlug('[]', 'gm'), 'ninja');
  assert.equal(deriveUsernameSlug('[]', 'gmuser'), 'gmuser');
  assert.match(deriveUsernameSlug('A!'), /^[a-z0-9_]{3,16}$/);
});

test('new Crystal/Soul skins, Lv.50 Kaisar Emas reward, dynamic pricing discounts, and bundles', () => {
  // 6 recommended Crystal/Soul skins
  const expectedNew: Array<[string, string, string, number]> = [
    ['ksatria_es', 'epic', 'crystals', 65],
    ['phoenix_bara', 'epic', 'souls', 130],
    ['viper_racun', 'epic', 'souls', 120],
    ['kaisar_naga_emas', 'legend', 'crystals', 170],
    ['samurai_bulan_darah', 'legend', 'crystals', 160],
    ['malaikat_jatuh', 'legend', 'souls', 240],
  ];
  for (const [id, rarity, currency, price] of expectedNew) {
    const s = getNinjaSkin(id);
    assert.equal(s.id, id);
    assert.equal(s.rarity, rarity);
    assert.equal(s.currency, currency);
    assert.equal(s.price, price);
  }

  // Exclusive Lv.50 reward skin
  const lv50 = getNinjaSkin('kaisar_emas_50');
  assert.equal(lv50.unlockLevel, 50);
  assert.equal(lv50.currency, 'free');
  assert.equal(isSkinUnlocked('kaisar_emas_50', [], false, 49), false);
  assert.equal(isSkinUnlocked('kaisar_emas_50', [], false, 50), true);
  assert.equal(isSkinUnlocked('kaisar_emas_50', [], false, 120), true);
  assert.equal(isSkinUnlocked('kaisar_emas_50', [], true, 1), true);

  // Default 33% promo on Iblis Merah & Iblis Hitam (15k -> 10k)
  const merahDefault = resolveSkinPricing(getNinjaSkin('iblis_merah'), null);
  assert.equal(merahDefault.currency, 'idr');
  assert.equal(merahDefault.originalPrice, 15000);
  assert.equal(merahDefault.finalPrice, 10000);
  assert.equal(merahDefault.hasDiscount, true);
  assert.equal(merahDefault.discountPercent, 33);

  // GM override: turn discount off & raise base price
  const gmOff = resolveSkinPricing(getNinjaSkin('iblis_merah'), {
    iblis_merah: { price: 20000, discountEnabled: false, discountPrice: 12000 },
  });
  assert.equal(gmOff.hasDiscount, false);
  assert.equal(gmOff.finalPrice, 20000);

  // GM override: invalid discount (>= base) ignored cleanly
  const gmInvalid = resolveSkinPricing(getNinjaSkin('ksatria_es'), {
    ksatria_es: { price: 65, discountEnabled: true, discountPrice: 80 },
  });
  assert.equal(gmInvalid.hasDiscount, false);
  assert.equal(gmInvalid.finalPrice, 65);

  // GM discount affects affordability check on currency skins
  const discountedIce = { ksatria_es: { discountEnabled: true, discountPrice: 40 } };
  assert.equal(canAffordSkin(getNinjaSkin('ksatria_es'), { coins: 0, crystals: 39, snowflakes: 0 }, discountedIce), false);
  assert.equal(canAffordSkin(getNinjaSkin('ksatria_es'), { coins: 0, crystals: 40, snowflakes: 0 }, discountedIce), true);

  // Default bundles & discount % calculation
  const bundles = getEffectiveBundles(null, false);
  assert.equal(bundles.length, DEFAULT_SHOP_BUNDLES.length);
  assert.equal(bundles.length, 2);

  const b1 = resolveBundlePricing(bundles[0]);
  assert.equal(b1.originalPrice, 22000);
  assert.equal(b1.finalPrice, 10000);
  assert.equal(b1.hasDiscount, true);
  assert.equal(b1.discountPercent, 55);

  const b2 = resolveBundlePricing(bundles[1]);
  assert.equal(b2.originalPrice, 20000);
  assert.equal(b2.finalPrice, 10000);
  assert.equal(b2.hasDiscount, true);
  assert.equal(b2.discountPercent, 50);

  // Filtering inactive bundles
  const mixed = [
    { ...bundles[0], active: false },
    { ...bundles[1], active: true },
  ];
  assert.equal(getEffectiveBundles(mixed, false).length, 1);
  assert.equal(getEffectiveBundles(mixed, true).length, 2);

  // Dynamic Limited Offer overrides (add, remove, custom badge/subtitle & discount)
  assert.equal(isSkinLimitedOffer(getNinjaSkin('panda_gemoy'), null), true);
  assert.equal(
    isSkinLimitedOffer(getNinjaSkin('panda_gemoy'), { panda_gemoy: { limitedOffer: false } }),
    false
  );
  assert.equal(isSkinLimitedOffer(getNinjaSkin('kaisar_naga_emas'), null), false);
  const promoOverrides = {
    kaisar_naga_emas: {
      limitedOffer: true,
      limitedBadge: 'FLASH SALE',
      limitedSubtitle: 'Promo naga emas spesial akhir pekan!',
      currency: 'idr' as const,
      price: 25000,
      discountEnabled: true,
      discountPrice: 15000,
      active: true,
    },
  };
  assert.equal(isSkinLimitedOffer(getNinjaSkin('kaisar_naga_emas'), promoOverrides), true);
  const resolvedPromo = resolveSkinPricing(getNinjaSkin('kaisar_naga_emas'), promoOverrides);
  assert.equal(resolvedPromo.limitedOffer, true);
  assert.equal(resolvedPromo.limitedBadge, 'FLASH SALE');
  assert.equal(resolvedPromo.limitedSubtitle, 'Promo naga emas spesial akhir pekan!');
  assert.equal(resolvedPromo.currency, 'idr');
  assert.equal(resolvedPromo.originalPrice, 25000);
  assert.equal(resolvedPromo.finalPrice, 15000);
  assert.equal(resolvedPromo.hasDiscount, true);
  assert.equal(resolvedPromo.discountPercent, 40);
});

test('active Executive (Co-GM) temporarily unlocks all non-GM shop skins, nick styles, and emotes', () => {
  // Paid skins unlock for active Executive, stay locked once revoked
  assert.equal(isSkinUnlocked('panda_gemoy', ['default'], false, 1, false), false);
  assert.equal(isSkinUnlocked('panda_gemoy', ['default'], false, 1, true), true);
  assert.equal(isSkinUnlocked('kaisar_emas_50', ['default'], false, 1, true), true);
  assert.equal(isSkinUnlocked('shogun_celestial', ['default'], false, 1, true), true);
  // GM-exclusive creator avatar stays strictly restricted to GM Utama
  assert.equal(isSkinUnlocked('gm_creator', ['default'], false, 100, true), false);
  assert.equal(isSkinUnlocked('gm_creator', ['default'], true, 1, false), true);

  // Paid nick styles unlock while Executive
  assert.equal(isNickStyleUnlocked('grad_imperial', ['default'], false, false), false);
  assert.equal(isNickStyleUnlocked('grad_imperial', ['default'], false, true), true);

  // Paid emotes unlock while Executive
  assert.equal(isEmoteUnlocked('taunt_laugh', ['wave'], false, false), false);
  assert.equal(isEmoteUnlocked('taunt_laugh', ['wave'], false, true), true);
  assert.equal(isEmoteUnlocked('shocked_face', ['wave'], false, true), true);
});

test('AI skin blueprint sanitizer enforces allowlists, hex colors, safe prices, and vault default', () => {
  // Valid AI output preserved cleanly, defaults active: false (vault first until ACC)
  const valid = sanitizeGeneratedSkinBlueprint(
    {
      name: 'Naga Api Emas',
      description: 'Ninja naga emas dengan sayap phoenix membara.',
      rarity: 'legend',
      currency: 'idr',
      price: 15000,
      yearBadge: '2026',
      parts: {
        headgear: 'dragon_horns_gold',
        face: 'glow_eyes',
        scarf: 'phoenix_wings',
        aura: 'imperial_gold',
      },
      palette: {
        suitDark: '#1A0B0E',
        suitMid: '#7F1D1D',
        suitRim: '#F59E0B',
        skin: '#F2C9A0',
        eye: '#FEF08A',
        band: '#D97706',
        bandLight: '#FDE68A',
        belt: '#92400E',
        steel: '#FCD34D',
        trim: '#FBBF24',
        boots: '#110C1C',
        scarfA: '#EF4444',
        scarfB: '#F59E0B',
      },
    },
    2026
  );
  assert.equal(valid.name, 'Naga Api Emas');
  assert.equal(valid.rarity, 'legend');
  assert.equal(valid.currency, 'idr');
  assert.equal(valid.price, 15000);
  assert.equal(valid.parts.headgear, 'dragon_horns_gold');
  assert.equal(valid.parts.scarf, 'phoenix_wings');
  assert.equal(valid.palette.suitDark, '#1a0b0e');
  assert.equal(valid.active, false);
  assert.equal(valid.isCustom, true);

  // Invalid / injected values safely clamped and defaulted
  const dirty = sanitizeGeneratedSkinBlueprint(
    {
      name: '<b>Hacker Skin</b>',
      description: 'A'.repeat(250),
      rarity: 'mythic_fake',
      currency: 'free',
      price: -999999,
      yearBadge: '2026!!',
      parts: {
        headgear: 'laser_hat_999',
        face: 'unknown_face',
        scarf: 'jetpack',
        aura: 'rainbow_boom',
      },
      palette: {
        suitDark: 'javascript:alert(1)',
        suitMid: '#123',
        eye: 'red',
      },
    },
    2026
  );
  assert.equal(dirty.name.includes('<'), false);
  assert.ok(dirty.description.length <= 140);
  assert.equal(dirty.rarity, 'epic');
  assert.equal(dirty.currency, 'idr');
  assert.equal(dirty.price, 1000);
  assert.equal(dirty.yearBadge, '2026');
  assert.ok((SKIN_HEADGEAR_IDS as readonly string[]).includes(dirty.parts.headgear));
  assert.ok((SKIN_FACE_IDS as readonly string[]).includes(dirty.parts.face));
  assert.ok((SKIN_SCARF_IDS as readonly string[]).includes(dirty.parts.scarf));
  assert.ok((SKIN_AURA_IDS as readonly string[]).includes(dirty.parts.aura));
  assert.match(dirty.palette.suitDark, /^#[0-9a-f]{6}$/);
  assert.match(dirty.palette.suitMid, /^#[0-9a-f]{6}$/);
  assert.match(dirty.palette.eye, /^#[0-9a-f]{6}$/);
  assert.equal(dirty.active, false);
  assert.equal(sanitizeHexColor('#AABBCC', '#000000'), '#aabbcc');
  assert.equal(sanitizeHexColor('bad', '#123456'), '#123456');

  // Bespoke AI pixel-art camo soldier preserved with flags and pattern colors
  const soldier = sanitizeGeneratedSkinBlueprint(
    {
      name: 'Tentara Loreng',
      description: 'Prajurit loreng lengkap dengan helm tempur dan ransel radio.',
      rarity: 'epic',
      currency: 'idr',
      price: 15000,
      yearBadge: '2026',
      palette: {
        suitDark: '#2d3a1f',
        suitMid: '#4d5e36',
        suitRim: '#788d55',
        skin: '#e0b088',
        eye: '#9fd67a',
        band: '#3f522a',
        bandLight: '#6d8048',
        belt: '#1b1f16',
        steel: '#363c38',
        trim: '#c4a45c',
        boots: '#1f1b16',
        scarfA: '#4d5e36',
        scarfB: '#2d3a1f',
      },
      pixelArt: {
        pattern: 'camo',
        patternColors: ['#243018', '#8f7a4b', '#5c4a2d'],
        hideHeadband: true,
        hideKatana: true,
        useScarf: false,
        aura: 'none',
        backOps: [{ x: -12, y: -6, w: 5, h: 10, c: '#4e442c' }],
        headOps: [{ x: -9, y: -14, w: 18, h: 6, c: '#3f522a' }],
        faceOps: [{ x: -4, y: -5, w: 10, h: 3, c: '#1a2016' }],
        torsoOps: [{ x: -5, y: 1, w: 10, h: 6, c: '#2d3920' }],
        legOps: [{ x: -5, y: 12, w: 3, h: 2, c: '#27331a' }],
      },
    },
    2026
  );
  assert.ok(soldier.pixelArt);
  assert.equal(soldier.pixelArt.pattern, 'camo');
  assert.equal(soldier.pixelArt.hideHeadband, true);
  assert.equal(soldier.pixelArt.hideKatana, true);
  assert.equal(soldier.pixelArt.useScarf, false);
  assert.equal(soldier.pixelArt.headOps.length, 1);
  assert.ok((SKIN_PATTERN_IDS as readonly string[]).includes(soldier.pixelArt.pattern));

  // Out-of-bounds rects and invalid colors clamped safely
  const clamped = sanitizeCustomPixelArt({
    pattern: 'not_a_pattern',
    patternColors: ['bad', '#ABCDEF', 'nope'],
    hideHeadband: 1,
    hideKatana: 1,
    useScarf: 'yes',
    aura: 'invalid',
    headOps: [
      { x: -999, y: 999, w: 999, h: -5, c: 'url(evil)' },
    ],
  });
  assert.ok(clamped);
  assert.equal(clamped.pattern, 'none');
  assert.equal(clamped.patternColors[1], '#abcdef');
  assert.equal(clamped.useScarf, false);
  assert.equal(clamped.headOps[0].x, -12);
  assert.equal(clamped.headOps[0].y, 2);
  assert.equal(clamped.headOps[0].w, 22);
  assert.equal(clamped.headOps[0].h, 1);
  assert.match(clamped.headOps[0].c, /^#[0-9a-f]{6}$/);
});

test('dynamic 200+ bot pool has monotonic season scores, Lv.20 range, Trofi, and 14 varied emblem guilds', () => {
  assert.equal(getBotClassicEntries({ enabled: false, count: 20 }).length, 0);
  assert.equal(getBotRushEntries({ enabled: false, count: 20 }).length, 0);
  assert.equal(getBotLevelEntries({ enabled: false, count: 20 }).length, 0);
  assert.equal(getBotTrophyEntries({ enabled: false, count: 20 }).length, 0);
  assert.equal(getBotGuilds({ enabled: false, count: 20 }).length, 0);
  assert.equal(getBotOnlineCount({ enabled: false, count: 20 }), 0);

  // 211 unique realistic gamer nicknames (including all user-requested handles)
  assert.ok(BOT_ROSTER.length >= 200, `expected >= 200 bots, got ${BOT_ROSTER.length}`);
  assert.equal(new Set(BOT_ROSTER.map((b) => b.username)).size, BOT_ROSTER.length);
  const names = new Set(BOT_ROSTER.map((b) => b.username));
  for (const required of [
    'F2B_Aryo',
    'VoidXtream',
    'scrtpy_21',
    'NoirALX',
    'VLT_Morrow',
    'ARC_Halcyon',
    'Lazuardi_EX',
    'Rimba_MK2',
    'AryoVex',
    'ColdTrace',
    'AshVanguard',
  ]) {
    assert.ok(names.has(required), `missing expected username: ${required}`);
  }

  // Keep usernames varied & natural (avoid excessive underscores)
  const underscoreCount = BOT_ROSTER.filter((b) => b.username.includes('_')).length;
  assert.ok(underscoreCount <= 12, `too many underscore usernames: ${underscoreCount}/${BOT_ROSTER.length}`);

  // Guild emblem generator works for every icon + color pair
  for (const icon of GUILD_EMBLEM_ICONS) {
    for (const color of GUILD_EMBLEM_COLORS) {
      const url = buildGuildEmblemDataUrl(icon.id, color.id);
      assert.ok(url.startsWith('data:image/svg+xml;utf8,'), `invalid SVG data URL for ${icon.id}/${color.id}`);
    }
  }

  const day10 = Date.UTC(2026, 11, 11, 0, 0, 0);
  const day24 = Date.UTC(2026, 11, 25, 0, 0, 0);
  const rosterA = buildDynamicBotRoster(day10);
  const rosterB = buildDynamicBotRoster(day24);

  // Levels reach realistic range up to Lv.25 with gentle weekly growth
  const day180 = Date.UTC(2027, 5, 1, 0, 0, 0);
  const rosterFar = buildDynamicBotRoster(day180);
  assert.ok(Math.max(...rosterA.map((b) => b.level)) >= 16);
  assert.ok(Math.max(...rosterB.map((b) => b.level)) <= 25);
  assert.ok(Math.max(...rosterFar.map((b) => b.level)) >= 20 && Math.max(...rosterFar.map((b) => b.level)) <= 25);
  assert.ok(rosterB.some((b, i) => b.level > rosterA[i].level || b.trophies !== rosterA[i].trophies));

  // Skin rotation changes over time for at least some players
  assert.ok(rosterB.some((b, i) => b.skin !== rosterA[i].skin));

  // Leaderboards return top `count` sorted by each board's independent metric
  const classicTop = getBotClassicEntries({ enabled: true, count: 40 }, day10);
  const rushTop = getBotRushEntries({ enabled: true, count: 40 }, day10);
  const trophyTop = getBotTrophyEntries({ enabled: true, count: 40 }, day10);
  const levelTop = getBotLevelEntries({ enabled: true, count: 40 }, day10);
  assert.equal(classicTop.length, 40);
  assert.equal(rushTop.length, 40);
  assert.equal(trophyTop.length, 40);
  assert.equal(levelTop.length, 40);
  assert.ok(classicTop.every((e) => e.score >= 260 && e.score <= 7200 && isBotUid(e.uid)));
  assert.ok(rushTop.every((e) => e.timeMs >= 14000 && e.timeMs <= 34000));
  for (let i = 1; i < classicTop.length; i++) {
    assert.ok(classicTop[i - 1].score >= classicTop[i].score);
    assert.ok(rushTop[i - 1].timeMs <= rushTop[i].timeMs);
    assert.ok(trophyTop[i - 1].trophies >= trophyTop[i].trophies);
  }

  // Strict monotonicity inside the same Friday 15:00 WIB season:
  // Classic score NEVER drops, Rush time NEVER gets slower!
  const seasonMidA = Date.UTC(2026, 11, 14, 0, 0, 0); // Monday 07:00 WIB
  const seasonMidB = Date.UTC(2026, 11, 16, 12, 0, 0); // Wednesday 19:00 WIB (same Friday season)
  const rMidA = buildDynamicBotRoster(seasonMidA);
  const rMidB = buildDynamicBotRoster(seasonMidB);
  for (let i = 0; i < rMidA.length; i++) {
    assert.ok(
      rMidB[i].classicScore >= rMidA[i].classicScore,
      `${rMidA[i].username} classicScore dropped from ${rMidA[i].classicScore} to ${rMidB[i].classicScore}`
    );
    assert.ok(
      rMidB[i].rushTimeMs <= rMidA[i].rushTimeMs,
      `${rMidA[i].username} rushTimeMs slowed from ${rMidA[i].rushTimeMs} to ${rMidB[i].rushTimeMs}`
    );
  }
  // At least several players actually climb / chase higher scores between midA and midB
  assert.ok(rMidB.some((b, i) => b.classicScore > rMidA[i].classicScore));
  assert.ok(rMidB.some((b, i) => b.rushTimeMs < rMidA[i].rushTimeMs));

  // 14 virtual bot guilds with varied member counts (not all identical!), SVG logos & random 5-char tags
  const guildsA = getBotGuilds({ enabled: true, count: 20 }, day10);
  const guildsB = getBotGuilds({ enabled: true, count: 20 }, day24);
  assert.equal(guildsA.length, 14);
  const memberSizes = new Set(guildsA.map((g) => g.memberCount));
  assert.ok(memberSizes.size >= 10, `expected varied guild member counts, got ${memberSizes.size} unique sizes`);
  assert.ok(
    guildsA.every(
      (g) =>
        isBotGuildId(g.guildId) &&
        g.memberCount >= 6 &&
        g.memberCount <= 25 &&
        g.members.length === g.memberCount &&
        g.logoDataUrl.startsWith('data:image/svg+xml') &&
        /^[A-Z0-9]{5}$/.test(g.tag)
    )
  );
  assert.ok(guildsB[0].exp > guildsA[0].exp);
  const guildsFar = getBotGuilds({ enabled: true, count: 20 }, Date.UTC(2027, 5, 1, 0, 0, 0));
  for (const list of [guildsA, guildsB, guildsFar]) {
    assert.ok(
      list.every((g) => {
        const lvl = getGuildLevelInfo(g.exp).level;
        return g.exp >= 760 && g.exp <= 3650 && lvl >= 5 && lvl <= 10;
      }),
      'expected every bot guild to stay capped in Lv. 5–10'
    );
  }

  // Slow cumulative trophy walk: consecutive 3-hour windows never jump wildly (max +/-20 per window)
  const t0 = Date.UTC(2026, 11, 14, 0, 0, 0);
  const t1 = t0 + 3 * 60 * 60 * 1000;
  const r0 = buildDynamicBotRoster(t0);
  const r1 = buildDynamicBotRoster(t1);
  for (let i = 0; i < r0.length; i++) {
    const diff = Math.abs(r1[i].trophies - r0[i].trophies);
    assert.ok(diff <= 40, `bot ${r0[i].username} jumped ${diff} trophies in 3h!`);
  }
  // Realistic mix of online and offline players, empty bios, and join dates starting Dec 23, 2026
  assert.ok(r0.some((b) => b.isOnline) && r0.some((b) => !b.isOnline));
  const dec23 = Date.UTC(2026, 11, 23, 0, 0, 0);
  const dec30 = Date.UTC(2026, 11, 30, 0, 0, 0);
  const rDec30 = buildDynamicBotRoster(Date.UTC(2026, 11, 30, 8, 0, 0));
  assert.ok(rDec30.every((b) => b.bio === ''));
  assert.ok(rDec30.every((b) => b.joinedAtMs >= dec23 && b.joinedAtMs < dec30));
  assert.ok(new Set(rDec30.map((b) => new Date(b.joinedAtMs).toISOString().slice(0, 10))).size >= 4);

  // Friday 15:00 WIB season reset makes early Friday classic scores fresher than mid-week
  const earlyFriday = Date.UTC(2026, 11, 18, 9, 0, 0); // 16:00 WIB Friday (1h after reset)
  const lateThursday = Date.UTC(2026, 11, 17, 12, 0, 0); // 19:00 WIB Thursday (6d after reset)
  const avgEarly =
    buildDynamicBotRoster(earlyFriday).reduce((s, b) => s + b.classicScore, 0) / BOT_ROSTER.length;
  const avgLate =
    buildDynamicBotRoster(lateThursday).reduce((s, b) => s + b.classicScore, 0) / BOT_ROSTER.length;
  assert.ok(avgEarly < avgLate, `expected early Friday avg (${avgEarly.toFixed(0)}) < late week avg (${avgLate.toFixed(0)})`);

  const online = getBotOnlineCount({ enabled: true, count: 20 }, day10);
  assert.ok(online >= 1 && online <= 20);

  // Realistic bot combos: ~7k classic score late in the week has height ~1,200-1,500m and combo >= 500 (never tens!)
  const jan1PostReset = Date.UTC(2027, 0, 1, 10, 40, 0); // Friday 1 Jan 2027 17:40 WIB (fresh after reset)
  const jan6LateSeason = Date.UTC(2027, 0, 6, 12, 0, 0); // Wednesday 6 Jan 2027 19:00 WIB (late season)
  const rJan1 = buildDynamicBotRoster(jan1PostReset);
  const rJan6 = buildDynamicBotRoster(jan6LateSeason);
  const topClassicBot = [...rJan6].sort((a, b) => b.classicScore - a.classicScore)[0];
  assert.ok(topClassicBot.classicScore >= 5000, `expected >= 5000, got ${topClassicBot.classicScore}`);
  assert.ok(topClassicBot.classicHeight >= 900, `expected height >= 900, got ${topClassicBot.classicHeight}`);
  assert.ok(
    topClassicBot.classicBestCombo >= 450 && topClassicBot.classicBestCombo <= topClassicBot.classicHeight,
    `expected realistic high combo, got ${topClassicBot.classicBestCombo} / ${topClassicBot.classicHeight}`
  );
  const topRushBot = [...rJan6].sort((a, b) => a.rushTimeMs - b.rushTimeMs)[0];
  assert.ok(topRushBot.rushBestCombo >= 45 && topRushBot.rushBestCombo <= 80);

  // Post-reset seasonal Top 10 history: bots that placed Top 10 in "Musim 25 Des 2026" show real badges & breakdown
  const botsWithHistory = rJan1.filter((b) => b.top10Count > 0 && b.topBestRank !== null);
  assert.ok(botsWithHistory.length >= 10 && botsWithHistory.length <= 20);
  assert.ok(botsWithHistory.some((b) => b.topBestRank === 1 && b.lastSeasonLabel === 'Musim 25 Des 2026'));
  assert.ok(
    botsWithHistory.every((b) => b.top10ClassicCount + b.top10RushCount === b.top10Count)
  );
  assert.ok(
    rJan1.some(
      (b) =>
        b.topClassicBestRank !== null &&
        b.topClassicBestScore !== null &&
        b.topClassicBestScore > 0 &&
        b.topClassicBestDate === '25 Des 2026'
    ),
    'expected at least one bot to have topClassicBest* populated for 25 Des 2026'
  );
  assert.ok(
    rJan1.some(
      (b) =>
        b.topRushBestRank !== null &&
        b.topRushBestTimeMs !== null &&
        b.topRushBestTimeMs >= 1000 &&
        b.topRushBestDate === '25 Des 2026'
    ),
    'expected at least one bot to have topRushBest* populated for 25 Des 2026'
  );
  assert.ok(rJan1.some((b) => b.top10Count === 0 && b.topBestRank === null));
  // All-time records survive Friday reset even when fresh-season current scores are lower
  assert.ok(
    rJan1.some((b) => b.allTimeClassicScore > b.classicScore && b.allTimeClassicScore >= 5000),
    'expected at least one bot to retain a higher all-time Classic score right after reset'
  );
  assert.ok(
    rJan1.some((b) => b.allTimeRushTimeMs < b.rushTimeMs),
    'expected at least one bot to retain a faster all-time Rush time right after reset'
  );
});

test('seasonal best date formatting and rank-first replacement rules work accurately', () => {
  assert.equal(formatSeasonDateShort('Musim 25 Des 2026'), '25 Des 2026');
  assert.equal(formatSeasonDateShort('25 Des 2026'), '25 Des 2026');

  // First record always replaces
  assert.equal(
    shouldReplaceSeasonalRecord({
      mode: 'classic',
      prevRank: null,
      prevValue: null,
      newRank: 5,
      newValue: 3200,
    }),
    true
  );
  // Better (smaller) rank replaces even if score was lower in another week
  assert.equal(
    shouldReplaceSeasonalRecord({
      mode: 'classic',
      prevRank: 3,
      prevValue: 9000,
      newRank: 1,
      newValue: 7500,
    }),
    true
  );
  // Worse (larger) rank never replaces
  assert.equal(
    shouldReplaceSeasonalRecord({
      mode: 'classic',
      prevRank: 2,
      prevValue: 5000,
      newRank: 4,
      newValue: 9999,
    }),
    false
  );
  // Tie rank on Classic: higher score replaces, lower/equal does not
  assert.equal(
    shouldReplaceSeasonalRecord({
      mode: 'classic',
      prevRank: 1,
      prevValue: 10000,
      newRank: 1,
      newValue: 10123,
    }),
    true
  );
  assert.equal(
    shouldReplaceSeasonalRecord({
      mode: 'classic',
      prevRank: 1,
      prevValue: 10123,
      newRank: 1,
      newValue: 9900,
    }),
    false
  );
  // Tie rank on Rush: faster (lower) timeMs replaces, slower does not
  assert.equal(
    shouldReplaceSeasonalRecord({
      mode: 'rush',
      prevRank: 2,
      prevValue: 15200,
      newRank: 2,
      newValue: 14520,
    }),
    true
  );
  assert.equal(
    shouldReplaceSeasonalRecord({
      mode: 'rush',
      prevRank: 2,
      prevValue: 14520,
      newRank: 2,
      newValue: 16000,
    }),
    false
  );

  // Backfilling real-player plaques directly from season_archives
  const archives: SeasonArchiveDoc[] = [
    {
      seasonKey: 'S20261225',
      label: 'Musim 25 Des 2026',
      resetAtMs: Date.UTC(2026, 11, 25, 8, 5, 0),
      classicWinners: [
        { uid: 'u1', name: 'SCFTIE', rank: 1, value: 10123, mode: 'classic', trophiesAwarded: 45, coinsAwarded: 80, crystalsAwarded: 8 },
        { uid: 'u2', name: 'AKU', rank: 3, value: 6500, mode: 'classic', trophiesAwarded: 24, coinsAwarded: 40, crystalsAwarded: 4 },
      ],
      rushWinners: [
        { uid: 'u2', name: 'AKU', rank: 1, value: 14520, mode: 'rush', trophiesAwarded: 45, coinsAwarded: 80, crystalsAwarded: 8 },
      ],
    },
    {
      seasonKey: 'S20270101',
      label: 'Musim 1 Jan 2027',
      resetAtMs: Date.UTC(2027, 0, 1, 8, 5, 0),
      classicWinners: [
        // Worse rank (#2) with higher score (12000) must NOT overwrite #1 in topClassicBest*,
        // while all-time bestClassicScore DOES update to 12000.
        { uid: 'u1', name: 'SCFTIE', rank: 2, value: 12000, mode: 'classic', trophiesAwarded: 32, coinsAwarded: 55, crystalsAwarded: 6 },
      ],
      rushWinners: [
        // Tie rank (#1) with faster time (13900ms) DOES overwrite 14520ms.
        { uid: 'u2', name: 'AKU', rank: 1, value: 13900, mode: 'rush', trophiesAwarded: 45, coinsAwarded: 80, crystalsAwarded: 8 },
      ],
    },
  ];
  const u1Hist = deriveSeasonalHistoryFromArchives('u1', archives);
  assert.equal(u1Hist.topClassicBestRank, 1);
  assert.equal(u1Hist.topClassicBestScore, 10123);
  assert.equal(u1Hist.topClassicBestDate, '25 Des 2026');
  assert.equal(u1Hist.bestClassicScore, 12000);
  assert.equal(u1Hist.topRushBestRank, null);
  assert.equal(u1Hist.top10Count, 2);
  assert.equal(u1Hist.top10ClassicCount, 2);
  assert.equal(u1Hist.top10RushCount, 0);
  assert.equal(u1Hist.lastSeasonLabel, 'Musim 1 Jan 2027');

  const u2Hist = deriveSeasonalHistoryFromArchives('u2', archives);
  assert.equal(u2Hist.topBestRank, 1);
  assert.equal(u2Hist.topClassicBestRank, 3);
  assert.equal(u2Hist.topClassicBestScore, 6500);
  assert.equal(u2Hist.topClassicBestDate, '25 Des 2026');
  assert.equal(u2Hist.topRushBestRank, 1);
  assert.equal(u2Hist.topRushBestTimeMs, 13900);
  assert.equal(u2Hist.topRushBestDate, '1 Jan 2027');
  assert.equal(u2Hist.top10Count, 3);
  assert.equal(u2Hist.top10ClassicCount, 1);
  assert.equal(u2Hist.top10RushCount, 2);
});

test('abstract duel matchmaking wait varies and AI skill scales by trophy tier', () => {
  const rng = seededRng(2026);
  let sawMatch = false;
  let sawTimeout = false;
  const matchDelays = new Set<number>();
  for (let i = 0; i < 80; i++) {
    const plan = rollDuelBotWait(rng);
    if (plan.outcome === 'timeout') {
      sawTimeout = true;
      assert.ok(plan.delayMs >= 12000 && plan.delayMs <= 19000);
    } else {
      sawMatch = true;
      matchDelays.add(Math.round(plan.delayMs / 1000));
      assert.ok(plan.delayMs >= 4500 && plan.delayMs <= 16000);
    }
  }
  assert.ok(sawMatch && sawTimeout, 'expected both match and occasional timeout outcomes');
  assert.ok(matchDelays.size >= 4, 'expected varied non-constant wait times');

  // Tier-based skill scaling
  const pemulaSkill = getDuelSkillForTrophies(15, 0.5);
  const masterSkill = getDuelSkillForTrophies(220, 0.5);
  const legendaSkill = getDuelSkillForTrophies(640, 0.5);
  assert.ok(pemulaSkill < masterSkill && masterSkill < legendaSkill);

  const bot = pickDuelBot({ enabled: true, count: 20 }, 120, seededRng(7));
  assert.ok(isBotUid(bot.uid));

  const runBot = (skill: number, seed: number) => {
    const r = seededRng(seed);
    let st = createBotDuelState(424242, 40, skill);
    let sec = 0;
    for (let i = 0; i < 800 && !st.finished; i++) {
      sec += 0.05;
      st = stepBotDuel(st, 0.05, 40, r).nextState;
    }
    return { finished: st.finished, sec };
  };

  const slowRun = runBot(pemulaSkill, 1234);
  const fastRun = runBot(legendaSkill, 1234);
  assert.ok(slowRun.finished && fastRun.finished);
  assert.ok(slowRun.sec > fastRun.sec, `expected Pemula (${slowRun.sec.toFixed(2)}s) slower than Legenda (${fastRun.sec.toFixed(2)}s)`);
});

test('chat timestamps, 5-minute grouping, friend duel invite tags, and GM bot max caps clamp properly', async () => {
  const {
    CHAT_TIMESTAMP_MIN_GAP_MS,
    computeChatTimestampVisibility,
    formatChatTime,
    formatDuelInviteText,
    parseDuelInviteText,
  } = await import('./guild');
  const baseNow = new Date(2026, 11, 31, 15, 30, 0).getTime();
  const sameDay = new Date(2026, 11, 31, 9, 5, 0).getTime();
  const yesterday = new Date(2026, 11, 30, 21, 12, 0).getTime();
  const older = new Date(2026, 11, 25, 8, 4, 0).getTime();
  assert.equal(formatChatTime(sameDay, baseNow), '09:05');
  assert.equal(formatChatTime(yesterday, baseNow), 'Kemarin 21:12');
  assert.equal(formatChatTime(older, baseNow), '25/12 08:04');
  assert.equal(formatChatTime(0, baseNow), '');

  assert.equal(CHAT_TIMESTAMP_MIN_GAP_MS, 5 * 60 * 1000);
  const grouped = computeChatTimestampVisibility([
    { createdAtMs: 0 }, // invalid -> false
    { createdAtMs: new Date(2026, 11, 30, 22, 40, 10).getTime() }, // first valid -> true (22:40)
    { createdAtMs: new Date(2026, 11, 30, 22, 40, 45).getTime() }, // same minute -> false
    { createdAtMs: new Date(2026, 11, 30, 22, 42, 0).getTime() }, // +1m50s < 5m -> false
    { createdAtMs: new Date(2026, 11, 30, 22, 44, 59).getTime() }, // +4m49s < 5m -> false
    { createdAtMs: new Date(2026, 11, 30, 22, 50, 0).getTime() }, // +9m50s >= 5m -> true (22:50)
    { createdAtMs: new Date(2026, 11, 30, 22, 53, 0).getTime() }, // +3m < 5m -> false
    { createdAtMs: new Date(2026, 11, 30, 22, 55, 10).getTime() }, // +5m10s >= 5m -> true (22:55)
    { createdAtMs: new Date(2026, 11, 31, 0, 1, 0).getTime() }, // next day -> true
  ]);
  assert.deepEqual(grouped, [false, true, false, false, false, true, false, true, true]);
  assert.deepEqual(computeChatTimestampVisibility([]), []);

  const { shouldReauthTelegramAccount } = await import('./telegram');
  assert.equal(shouldReauthTelegramAccount(null, 'tg_111'), true);
  assert.equal(shouldReauthTelegramAccount('tg_111', 'tg_111'), false);
  assert.equal(shouldReauthTelegramAccount('tg_111', 'tg_222'), true);
  assert.equal(shouldReauthTelegramAccount('google_uid_abc', 'tg_222'), false);
  assert.equal(shouldReauthTelegramAccount('tg_111', null), false);

  const { isSeasonResetDue } = await import('./seasons');
  const fri1459Wib = Date.UTC(2027, 0, 1, 7, 59, 0);
  const fri1501Wib = Date.UTC(2027, 0, 1, 8, 1, 0);
  const prevKey = getCurrentSeasonKey(fri1459Wib);
  assert.equal(isSeasonResetDue(fri1459Wib, prevKey), false);
  assert.equal(isSeasonResetDue(fri1501Wib, prevKey), true);
  assert.equal(isSeasonResetDue(fri1501Wib, getCurrentSeasonKey(fri1501Wib)), false);

  const invite = formatDuelInviteText('ab12cd');
  assert.equal(invite, '[[DUEL_INVITE:AB12CD]]');
  assert.equal(parseDuelInviteText(invite), 'AB12CD');
  assert.equal(parseDuelInviteText('halo bro'), null);

  assert.equal(clampBotMaxClassicScore(100), 500);
  assert.equal(clampBotMaxClassicScore(7234), 7234);
  assert.equal(clampBotMaxLevel(120), 100);
  assert.equal(clampBotMaxTrophies(50), 100);
  assert.equal(clampBotMaxGuildLevel(40), 25);
  assert.equal(clampBotMinRushTimeMs(5000), 10000);
  assert.equal(clampBotMinRushTimeMs(16500), 16500);
  assert.equal(clampBotMinRushTimeMs(99999), 60000);

  const far = Date.UTC(2027, 5, 1, 0, 0, 0);
  const lowCfg = {
    enabled: true,
    count: 20,
    maxClassicScore: 2500,
    minRushTimeMs: 17500,
    maxLevel: 12,
    maxTrophies: 240,
    maxGuildLevel: 6,
  };
  const lowClassic = getBotClassicEntries(lowCfg, far);
  const lowRush = getBotRushEntries(lowCfg, far);
  const lowLevels = getBotLevelEntries(lowCfg, far);
  const lowTrophies = getBotTrophyEntries(lowCfg, far);
  const lowGuilds = getBotGuilds(lowCfg, far);
  assert.ok(lowClassic.every((e) => e.score <= 2500));
  assert.ok(lowRush.every((e) => e.timeMs >= 17500));
  assert.ok(Math.min(...lowRush.map((e) => e.timeMs)) < 19500);
  assert.ok(lowLevels.every((e) => e.level <= 12));
  assert.ok(lowTrophies.every((e) => e.trophies <= 240));
  assert.ok(lowGuilds.every((g) => getGuildLevelInfo(g.exp).level <= 6));

  const highCfg = {
    enabled: true,
    count: 20,
    maxClassicScore: 9500,
    minRushTimeMs: 12500,
    maxLevel: 35,
    maxTrophies: 1200,
    maxGuildLevel: 15,
  };
  const highClassic = getBotClassicEntries(highCfg, far);
  const highRush = getBotRushEntries(highCfg, far);
  assert.ok(highClassic.every((e) => e.score <= 9500));
  assert.ok(Math.max(...highClassic.map((e) => e.score)) > 7200);
  assert.ok(highRush.every((e) => e.timeMs >= 12500));
  assert.ok(Math.min(...highRush.map((e) => e.timeMs)) < 14000);
});

test('AI custom monthly theme sanitizer, palette override, and pickupEnabled gating work properly', () => {
  const dirty = sanitizeCustomThemeBlueprint({
    title: '   Kerajaan    Air    Bawah   Laut   Sangat   Panjang   Sekali   Bro   ',
    description: 'Istana karang bercahaya.',
    tokenName: 'Mutiara Super Panjang',
    pickupEnabled: false,
    particle: 'bubbles',
    prop: 'coral_castle',
    garland: 'bubbles',
    pickupShape: 'invalid_shape',
    skyTop: '#0A2540',
    skyMid: 'not-a-hex',
    skyBottom: '#1ca3ec',
    accentPrimary: '#00f5d4',
    branchTintEnabled: true,
    branchTint: '#66d9e8',
  });
  assert.ok(dirty.title.length <= 42);
  assert.ok(dirty.tokenName.length <= 18);
  assert.equal(dirty.pickupEnabled, false);
  assert.equal(dirty.particle, 'bubbles');
  assert.equal(dirty.prop, 'coral_castle');
  assert.equal(dirty.garland, 'bubbles');
  assert.equal(dirty.pickupShape, DEFAULT_CUSTOM_THEME.pickupShape);
  assert.equal(dirty.skyTop, '#0a2540');
  assert.equal(dirty.skyMid, DEFAULT_CUSTOM_THEME.skyMid);
  assert.equal(dirty.skyBottom, '#1ca3ec');
  assert.equal(getPickupBadgeSymbol('heart'), '♥');
  assert.equal(getPickupBadgeSymbol('pearl'), '●');

  // Wallpaper-only custom theme sets pickupEnabled: false in getEffectiveSeasonalEvent
  const now = Date.UTC(2027, 1, 14, 10, 0, 0);
  const wallpaperEvent = getEffectiveSeasonalEvent(
    {
      ...DEFAULT_GLOBAL_EVENTS,
      seasonalEvent: {
        active: true,
        theme: 'ai_custom',
        title: dirty.title,
        tokenName: dirty.tokenName,
        untilMs: null,
        customTheme: dirty,
      },
    },
    now
  );
  assert.equal(wallpaperEvent.active, true);
  assert.equal(wallpaperEvent.theme, 'ai_custom');
  assert.equal(wallpaperEvent.pickupEnabled, false);
  assert.ok(wallpaperEvent.customTheme);

  // Collectible Valentine theme enables pickups
  const loveTheme = sanitizeCustomThemeBlueprint({
    ...DEFAULT_CUSTOM_THEME,
    title: 'Festival Valentine',
    tokenName: 'Love',
    pickupEnabled: true,
    particle: 'hearts',
    prop: 'heart_arch',
    garland: 'hearts',
    pickupShape: 'heart',
  });
  const loveEvent = getEffectiveSeasonalEvent(
    {
      ...DEFAULT_GLOBAL_EVENTS,
      seasonalEvent: {
        active: true,
        theme: 'ai_custom',
        title: loveTheme.title,
        tokenName: loveTheme.tokenName,
        untilMs: null,
        customTheme: loveTheme,
      },
    },
    now
  );
  assert.equal(loveEvent.active, true);
  assert.equal(loveEvent.pickupEnabled, true);
  assert.equal(loveEvent.tokenName, 'Love');

  // Palette override replaces sky/ground/mountain colors without mutating base
  const basePalette = {
    skyTop: '#111111',
    skyMid: '#222222',
    skyBottom: '#333333',
    sunCore: '#444444',
    sunRim: '#555555',
    cloud: '#666666',
    mountainFar: '#777777',
    mountainNear: '#888888',
    bambooFar: '#999999',
    bambooNear: '#aaaaaa',
    barkBase: '#553322',
    barkMid: '#442211',
    barkDark: '#221100',
    barkHighlight: '#775544',
    barkMoss: '#336633',
    leafDark: '#114411',
    leafMid: '#226622',
    leafLight: '#33aa33',
    earthDark: '#110000',
    earthMid: '#220000',
    petal: '#ff99cc',
    star: '#ffffcc',
    fog: 'rgba(0,0,0,0.1)',
  };
  const swapped = applyCustomThemeToPalette(basePalette, dirty);
  assert.equal(swapped.skyTop, '#0a2540');
  assert.equal(swapped.skyBottom, '#1ca3ec');
  assert.equal(swapped.leafLight, '#66d9e8');
  assert.equal(basePalette.skyTop, '#111111');
});

test('deriveSeasonalHistoryFromArchives tolerates numeric strings, trimmed UIDs, and map winner lists', () => {
  assert.equal(toPositiveNumber('1', 1), 1);
  assert.equal(toPositiveNumber('10.234', 1), 10);
  assert.equal(toPositiveNumber('10234', 1), 10234);
  assert.equal(toPositiveNumber('12310', 1000), 12310);
  assert.equal(toPositiveNumber('', 1), null);
  assert.equal(toPositiveNumber(null, 1), null);

  const hist = deriveSeasonalHistoryFromArchives('u1', [
    {
      seasonKey: 'S20261225',
      label: 'Musim 25 Des 2026',
      resetAtMs: 0,
      classicWinners: {
        '0': {
          uid: ' u1 ',
          name: 'Hero',
          rank: '1' as unknown as number,
          value: '10500' as unknown as number,
          mode: 'classic',
          height: '185' as unknown as number,
          bestCombo: '64' as unknown as number,
          trophiesAwarded: 45,
          coinsAwarded: 80,
          crystalsAwarded: 8,
        },
      } as unknown as SeasonArchiveDoc['classicWinners'],
      rushWinners: {
        '0': {
          uid: 'u1',
          name: 'Hero',
          rank: '2' as unknown as number,
          value: '12310' as unknown as number,
          mode: 'rush',
          bestCombo: '52' as unknown as number,
          trophiesAwarded: 32,
          coinsAwarded: 55,
          crystalsAwarded: 6,
        },
      } as unknown as SeasonArchiveDoc['rushWinners'],
    },
  ]);

  assert.equal(hist.topBestRank, 1);
  assert.equal(hist.top10Count, 2);
  assert.equal(hist.topClassicBestRank, 1);
  assert.equal(hist.topClassicBestScore, 10500);
  assert.equal(hist.topClassicBestHeight, 185);
  assert.equal(hist.topClassicBestCombo, 64);
  assert.equal(hist.topClassicBestDate, '25 Des 2026');
  assert.equal(hist.topRushBestRank, 2);
  assert.equal(hist.topRushBestTimeMs, 12310);
  assert.equal(hist.topRushBestCombo, 52);
  assert.equal(hist.topRushBestDate, '25 Des 2026');
});

test('Telegram Stars config sanitization, rate conversion, and price override priority work cleanly', () => {
  const cfg = sanitizeStarsConfig({
    enabled: true,
    idrPerStar: 10, // clamped to min 50
    emotePrices: { joget: 25, bad$key: 99, clap: -5 },
    nickStylePrices: { grad_royal_gold: 40 },
  });
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.idrPerStar, 50);
  assert.deepEqual(cfg.emotePrices, { joget: 25 });
  assert.deepEqual(cfg.nickStylePrices, { grad_royal_gold: 40 });

  assert.equal(convertIdrToStars(15000, 300), 50);
  assert.equal(convertIdrToStars(5000, 300), 17);
  assert.equal(convertIdrToStars(0, 300), 0);

  // Explicit override wins over emote map & auto conversion
  assert.equal(
    resolveItemStarsPrice({
      itemType: 'emote',
      itemId: 'joget',
      priceIdr: 5000,
      starsConfig: cfg,
      explicitStars: 99,
    }),
    99
  );
  // Emote override map wins over auto conversion
  assert.equal(
    resolveItemStarsPrice({
      itemType: 'emote',
      itemId: 'joget',
      priceIdr: 5000,
      starsConfig: cfg,
    }),
    25
  );
  // Auto conversion fallback when no override is configured
  assert.equal(
    resolveItemStarsPrice({
      itemType: 'skin',
      itemId: 'iblis_merah',
      priceIdr: 15000,
      starsConfig: { enabled: true, idrPerStar: 300, emotePrices: {}, nickStylePrices: {} },
    }),
    50
  );
  assert.equal(formatStars(50), '50 ⭐');
  assert.equal(isValidStarsItemId('iblis_merah'), true);
  assert.equal(isValidStarsItemId('../evil'), false);
  assert.equal(isValidStarsItemType('bundle'), true);
  assert.equal(isValidStarsItemType('wallpaper'), true);
  assert.equal(isValidStarsItemType('coins'), false);
});

test('profile wallpaper catalog has 5 featured player items (2 Soul + 3 QRIS/Stars) plus 1 GM-exclusive luxury wallpaper', () => {
  const featured = PROFILE_WALLPAPERS.filter((w) => w.id !== 'default' && !w.gmOnly);
  assert.equal(featured.length, 5);
  const soulWps = featured.filter((w) => w.currency === 'souls');
  const idrWps = featured.filter((w) => w.currency === 'idr');
  assert.equal(soulWps.length, 2);
  assert.equal(idrWps.length, 3);

  // GM-exclusive luxury wallpaper hidden from player shop & blocked from non-GM/Executive unlock
  const gmWps = PROFILE_WALLPAPERS.filter((w) => w.gmOnly);
  assert.equal(gmWps.length, 1);
  assert.equal(gmWps[0].id, 'gm_sovereign');
  assert.equal(gmWps[0].rarity, 'legendary');
  assert.equal(getAllWallpapers(false, false).some((w) => w.id === 'gm_sovereign'), false);
  assert.equal(getAllWallpapers(false, true).some((w) => w.id === 'gm_sovereign'), true);
  assert.equal(isWallpaperUnlocked('gm_sovereign', ['default', 'gm_sovereign'], false, false), false);
  assert.equal(isWallpaperUnlocked('gm_sovereign', ['default'], false, true), false);
  assert.equal(isWallpaperUnlocked('gm_sovereign', ['default'], true, false), true);

  // Unlock & afford helpers
  assert.equal(isWallpaperUnlocked('default', [], false, false), true);
  assert.equal(isWallpaperUnlocked('soul_mist', ['default'], false, false), false);
  assert.equal(isWallpaperUnlocked('soul_mist', ['default', 'soul_mist'], false, false), true);
  assert.equal(isWallpaperUnlocked('sakura_moon', ['default'], true, false), true);
  assert.equal(isWallpaperUnlocked('sakura_moon', ['default'], false, true), true);

  assert.equal(canAffordWallpaper(soulWps[0], { souls: soulWps[0].price - 1 }), false);
  assert.equal(canAffordWallpaper(soulWps[0], { souls: soulWps[0].price }), true);
  assert.equal(canAffordWallpaper(idrWps[0], { souls: 99999 }), false);

  // Sanitizer clamps scrimOpacity, rejects bad hex, preserves valid motif/particle/currency
  const sanitized = sanitizeWallpaperBlueprint({
    name: 'Aurora Roh',
    description: 'Malam dingin berkilau.',
    rarity: 'epic',
    currency: 'souls',
    price: 120,
    skyTop: 'not-a-hex',
    skyMid: '#123456',
    skyBottom: '#654321',
    accent: '#66d9e8',
    borderColor: 'bad',
    scrimOpacity: 0.99,
    motif: 'spirit_torii',
    particle: 'wisps',
  });
  assert.equal(sanitized.name, 'Aurora Roh');
  assert.equal(sanitized.currency, 'souls');
  assert.equal(sanitized.price, 120);
  assert.equal(sanitized.skyMid, '#123456');
  assert.equal(sanitized.skyBottom, '#654321');
  assert.match(sanitized.skyTop, /^#[0-9a-f]{6}$/);
  assert.match(sanitized.borderColor, /^#[0-9a-f]{6}$/);
  assert.ok(sanitized.scrimOpacity <= 0.72);
  assert.equal(sanitized.motif, 'spirit_torii');
  assert.equal(sanitized.particle, 'wisps');

  // Theme -> Wallpaper conversion keeps colors & creates valid blueprint
  const fromTheme = buildWallpaperFromCustomTheme({
    title: 'Festival Lentera',
    description: 'Lentera emas terbang di malam hangat.',
    skyTop: '#1a0b2e',
    skyMid: '#4c1d57',
    skyBottom: '#9b3d4a',
    accent: '#ffd43b',
    particle: 'embers',
  });
  assert.ok(fromTheme.name.length > 0);
  assert.equal(fromTheme.skyTop, '#1a0b2e');
  assert.equal(fromTheme.skyMid, '#4c1d57');
  assert.equal(fromTheme.skyBottom, '#9b3d4a');
  assert.equal(fromTheme.accent, '#ffd43b');
  assert.equal(fromTheme.particle, 'embers');
  assert.equal(fromTheme.sourceThemeTitle, 'Festival Lentera');

  // Telegram Stars wallpaper override priority
  const starsCfg = sanitizeStarsConfig({
    enabled: true,
    idrPerStar: 300,
    emotePrices: {},
    nickStylePrices: {},
    wallpaperPrices: { sakura_moon: 35 },
  });
  assert.equal(
    resolveItemStarsPrice({
      itemType: 'wallpaper',
      itemId: 'sakura_moon',
      priceIdr: 12000,
      starsConfig: starsCfg,
    }),
    35
  );
  assert.equal(
    resolveItemStarsPrice({
      itemType: 'wallpaper',
      itemId: 'golden_pagoda',
      priceIdr: 15000,
      starsConfig: starsCfg,
    }),
    50
  );
});

test('weekly mission config sanitizer clamps EXP cap, validates reward items, and handles progress/rollover', () => {
  // Clamps rewardExp to Firestore Owner single-write limit (2000) and invalid item clears rewardItemType
  const sanitized = sanitizeWeeklyMissionConfig({
    enabled: true,
    type: 'total_meters',
    targetValue: 1000,
    rewardExp: 99999,
    rewardSouls: 150,
    rewardItemType: 'wallpaper',
    rewardItemId: 'bad id with spaces',
  });
  assert.equal(sanitized.rewardExp, WEEKLY_MISSION_MAX_EXP);
  assert.equal(sanitized.rewardItemType, 'none');
  assert.equal(sanitized.rewardItemId, null);

  // Valid bonus item stays intact
  const withEmote = sanitizeWeeklyMissionConfig({
    ...DEFAULT_WEEKLY_MISSION,
    rewardItemType: 'emote',
    rewardItemId: 'laugh',
  });
  assert.equal(withEmote.rewardItemType, 'emote');
  assert.equal(withEmote.rewardItemId, 'laugh');

  // Cumulative meters across multiple runs (500 + 500 = 1000)
  const season = '2026-W52';
  let p = createEmptyWeeklyProgress(season, sanitized, 1000);
  p = recordWeeklySoloRun(p, sanitized, season, { mode: 'classic', height: 500, timeMs: 12000, outcome: 'gameover' }, 2000);
  assert.equal(p.totalMeters, 500);
  assert.equal(evaluateWeeklyMission(p, sanitized).completed, false);
  p = recordWeeklySoloRun(p, sanitized, season, { mode: 'classic', height: 500, timeMs: 15000, outcome: 'gameover' }, 3000);
  assert.equal(p.totalMeters, 1000);
  assert.equal(evaluateWeeklyMission(p, sanitized).completed, true);

  // Season rollover resets progress cleanly
  const rolled = normalizeWeeklyProgress(p, '2027-W01', sanitized, 4000);
  assert.equal(rolled.totalMeters, 0);
  assert.equal(rolled.claimed, false);
  assert.equal(rolled.seasonKey, '2027-W01');

  // Ranked win streak increments on win, resets currentStreak on loss, keeps bestStreak
  const streakCfg = sanitizeWeeklyMissionConfig({
    enabled: true,
    type: 'ranked_win_streak',
    targetValue: 3,
    rewardExp: 800,
    rewardSouls: 50,
  });
  let sp = createEmptyWeeklyProgress(season, streakCfg, 1000);
  sp = recordWeeklyRankedDuel(sp, streakCfg, season, true, 1100);
  sp = recordWeeklyRankedDuel(sp, streakCfg, season, true, 1200);
  sp = recordWeeklyRankedDuel(sp, streakCfg, season, false, 1300);
  assert.equal(sp.currentStreak, 0);
  assert.equal(sp.bestStreak, 2);
  assert.equal(evaluateWeeklyMission(sp, streakCfg).completed, false);
  sp = recordWeeklyRankedDuel(sp, streakCfg, season, true, 1400);
  sp = recordWeeklyRankedDuel(sp, streakCfg, season, true, 1500);
  sp = recordWeeklyRankedDuel(sp, streakCfg, season, true, 1600);
  assert.equal(sp.bestStreak, 3);
  assert.equal(evaluateWeeklyMission(sp, streakCfg).completed, true);

  // Kilat rush target time mission
  const rushCfg = sanitizeWeeklyMissionConfig({
    enabled: true,
    type: 'rush_target_time',
    targetValue: 22,
    rewardExp: 500,
    rewardSouls: 30,
  });
  let rp = createEmptyWeeklyProgress(season, rushCfg, 1000);
  rp = recordWeeklySoloRun(rp, rushCfg, season, { mode: 'rush', height: 200, timeMs: 25000, outcome: 'victory' }, 1100);
  assert.equal(evaluateWeeklyMission(rp, rushCfg).completed, false);
  rp = recordWeeklySoloRun(rp, rushCfg, season, { mode: 'rush', height: 200, timeMs: 21400, outcome: 'victory' }, 1200);
  assert.equal(evaluateWeeklyMission(rp, rushCfg).completed, true);
});

