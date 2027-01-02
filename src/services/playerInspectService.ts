import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { getAccountLevelInfo } from '../game/levels';
import { SpecialTitleId, isValidSpecialTitle } from '../game/ranks';
import {
  SeasonArchiveDoc,
  SeasonArchiveWinner,
  deriveSeasonalHistoryFromArchives,
  shouldReplaceSeasonalRecord,
  toPositiveNumber,
} from '../game/seasons';

const SEASON_ARCHIVES_CACHE_TTL_MS = 60_000;
let cachedArchives: { fetchedAtMs: number; docs: SeasonArchiveDoc[] } | null = null;

export function invalidateSeasonArchivesCache(): void {
  cachedArchives = null;
}

async function loadRecentSeasonArchives(): Promise<SeasonArchiveDoc[]> {
  const now = Date.now();
  if (cachedArchives && now - cachedArchives.fetchedAtMs < SEASON_ARCHIVES_CACHE_TTL_MS) {
    return cachedArchives.docs;
  }
  try {
    // Query without orderBy so Firestore never silently omits docs missing resetAtMs
    const snap = await getDocs(query(collection(db, 'season_archives'), limit(50)));
    const docs: SeasonArchiveDoc[] = snap.docs
      .map((d) => {
        const data = d.data();
        const rawClassic = data.classicWinners;
        const rawRush = data.rushWinners;
        return {
          seasonKey: String(data.seasonKey || d.id),
          label: String(data.label || data.seasonLabel || ''),
          resetAtMs: Number(data.resetAtMs || 0),
          classicWinners: Array.isArray(rawClassic)
            ? rawClassic
            : rawClassic && typeof rawClassic === 'object'
              ? (Object.values(rawClassic) as SeasonArchiveWinner[])
              : [],
          rushWinners: Array.isArray(rawRush)
            ? rawRush
            : rawRush && typeof rawRush === 'object'
              ? (Object.values(rawRush) as SeasonArchiveWinner[])
              : [],
        };
      })
      .sort((a, b) => b.resetAtMs - a.resetAtMs);
    cachedArchives = { fetchedAtMs: now, docs };
    return docs;
  } catch {
    return cachedArchives?.docs ?? [];
  }
}

async function loadOwnSeasonClaimArchives(uid: string): Promise<SeasonArchiveDoc[]> {
  if (!uid || auth.currentUser?.uid !== uid) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'season_claims'), where('uid', '==', uid), limit(50))
    );
    const bySeason = new Map<string, SeasonArchiveDoc>();
    for (const d of snap.docs) {
      const data = d.data();
      const seasonKey = String(data.seasonKey || d.id);
      const mode = data.mode === 'rush' ? 'rush' : 'classic';
      const rank = toPositiveNumber(data.rank, 1);
      const value = toPositiveNumber(data.value, 1) ?? 0;
      if (rank === null || rank > 10) continue;
      let arch = bySeason.get(seasonKey);
      if (!arch) {
        arch = {
          seasonKey,
          label: String(data.seasonLabel || ''),
          resetAtMs: Number(data.createdAtMs || 0),
          classicWinners: [],
          rushWinners: [],
        };
        bySeason.set(seasonKey, arch);
      }
      const winner: SeasonArchiveWinner = {
        uid,
        name: '',
        rank,
        value,
        mode,
        trophiesAwarded: Number(data.trophies || 0),
        coinsAwarded: Number(data.coins || 0),
        crystalsAwarded: Number(data.crystals || 0),
        expAwarded: Number(data.exp || 0),
      };
      if (mode === 'rush') arch.rushWinners.push(winner);
      else arch.classicWinners.push(winner);
    }
    return Array.from(bySeason.values());
  } catch {
    return [];
  }
}

export interface PlayerInspectData {
  uid: string;
  username: string;
  bio: string;
  createdAtMs: number | null;
  trophies: number;
  accountExp: number;
  accountLevel: number;
  isGameMaster: boolean;
  specialTitle: SpecialTitleId | null;
  equippedSkin: string;
  equippedNickStyle: string | null;
  equippedWallpaper: string;
  guildId: string | null;
  guildName: string | null;
  classicBestScore: number | null;
  classicBestHeight: number | null;
  classicBestCombo: number | null;
  rushBestTimeMs: number | null;
  rushBestCombo: number | null;
  topBestRank: number | null;
  top10Count: number;
  top10ClassicCount: number;
  top10RushCount: number;
  lastSeasonLabel: string | null;
  topClassicBestRank: number | null;
  topClassicBestScore: number | null;
  topClassicBestHeight: number | null;
  topClassicBestCombo: number | null;
  topClassicBestDate: string | null;
  topRushBestRank: number | null;
  topRushBestTimeMs: number | null;
  topRushBestCombo: number | null;
  topRushBestDate: string | null;
  allTimeClassicScore: number | null;
  allTimeClassicHeight: number | null;
  allTimeClassicCombo: number | null;
  allTimeRushTimeMs: number | null;
  lastSeenAtMs: number | null;
  isOnline?: boolean;
}

export async function fetchPlayerInspectByUid(uid: string): Promise<PlayerInspectData | null> {
  if (!uid) return null;
  const profileSnap = await getDoc(doc(db, 'users', uid, 'public', 'profile'));
  if (!profileSnap.exists()) return null;
  const d = profileSnap.data();

  const guildId = typeof d.guildId === 'string' && d.guildId ? d.guildId : null;

  const [guildSnap, classicSnap, rushSnap, presenceSnap, archives, ownClaimArchives] =
    await Promise.all([
      guildId ? getDoc(doc(db, 'guilds', guildId)).catch(() => null) : Promise.resolve(null),
      getDoc(doc(db, 'scores_classic', uid)).catch(() => null),
      getDoc(doc(db, 'scores_rush', uid)).catch(() => null),
      getDoc(doc(db, 'presence', uid)).catch(() => null),
      loadRecentSeasonArchives(),
      loadOwnSeasonClaimArchives(uid),
    ]);

  const classicData = classicSnap && classicSnap.exists() ? classicSnap.data() : null;
  const rushData = rushSnap && rushSnap.exists() ? rushSnap.data() : null;
  const presenceData = presenceSnap && presenceSnap.exists() ? presenceSnap.data({ serverTimestamps: 'estimate' }) : null;
  const guildData = guildSnap && guildSnap.exists() ? guildSnap.data() : null;

  // Merge archives with own season_claims per (seasonKey, mode, rank) so neither source erases the other
  const mergedArchiveMap = new Map<string, SeasonArchiveDoc>();
  const addArchiveToMap = (a: SeasonArchiveDoc) => {
    const existing = mergedArchiveMap.get(a.seasonKey);
    if (!existing) {
      mergedArchiveMap.set(a.seasonKey, {
        ...a,
        classicWinners: [...a.classicWinners],
        rushWinners: [...a.rushWinners],
      });
      return;
    }
    const pushUnique = (target: SeasonArchiveWinner[], incoming: SeasonArchiveWinner[]) => {
      for (const w of incoming) {
        if (!w) continue;
        const wUid = String(w.uid || '').trim();
        const wRank = toPositiveNumber(w.rank, 1);
        const dup = target.some(
          (t) =>
            String(t.uid || '').trim() === wUid &&
            toPositiveNumber(t.rank, 1) === wRank
        );
        if (!dup) target.push(w);
      }
    };
    pushUnique(existing.classicWinners, a.classicWinners);
    pushUnique(existing.rushWinners, a.rushWinners);
    if (!existing.label && a.label) existing.label = a.label;
    if (!existing.resetAtMs && a.resetAtMs) existing.resetAtMs = a.resetAtMs;
  };
  for (const a of archives) addArchiveToMap(a);
  for (const a of ownClaimArchives) addArchiveToMap(a);
  const archHist = deriveSeasonalHistoryFromArchives(uid, Array.from(mergedArchiveMap.values()));

  const rawCreated = d.createdAt as { toMillis?: () => number } | undefined;
  const createdAtMs =
    rawCreated && typeof rawCreated.toMillis === 'function' ? rawCreated.toMillis() : null;

  const serverPresenceMs =
    presenceData &&
    presenceData.updatedAt &&
    typeof presenceData.updatedAt === 'object' &&
    'toMillis' in presenceData.updatedAt &&
    typeof (presenceData.updatedAt as { toMillis?: unknown }).toMillis === 'function'
      ? (presenceData.updatedAt as { toMillis: () => number }).toMillis()
      : 0;
  const clientPresenceMs =
    presenceData && typeof presenceData.lastSeenAtMs === 'number'
      ? presenceData.lastSeenAtMs
      : 0;

  const curClassicScore = classicData ? Number(classicData.score || 0) : null;
  const curClassicHeight = classicData ? Number(classicData.height || 0) : null;
  const curClassicCombo = classicData ? Number(classicData.bestCombo || 0) : null;
  const curRushTimeMs = rushData ? Number(rushData.timeMs || 0) : null;
  const curRushCombo =
    rushData && rushData.bestCombo !== undefined && rushData.bestCombo !== null
      ? Math.max(0, Math.floor(Number(rushData.bestCombo)))
      : null;

  const storedClassicScore =
    typeof d.allTimeClassicScore === 'number' && d.allTimeClassicScore > 0
      ? Math.floor(d.allTimeClassicScore)
      : null;
  const storedClassicHeight =
    typeof d.allTimeClassicHeight === 'number' && d.allTimeClassicHeight > 0
      ? Math.floor(d.allTimeClassicHeight)
      : null;
  const storedClassicCombo =
    typeof d.allTimeClassicCombo === 'number' && d.allTimeClassicCombo >= 0
      ? Math.floor(d.allTimeClassicCombo)
      : null;
  const storedRushTimeMs =
    typeof d.allTimeRushTimeMs === 'number' && d.allTimeRushTimeMs >= 1000
      ? Math.floor(d.allTimeRushTimeMs)
      : null;

  const baseClassicScore =
    storedClassicScore !== null && archHist.bestClassicScore !== null
      ? Math.max(storedClassicScore, archHist.bestClassicScore)
      : (storedClassicScore ?? archHist.bestClassicScore);
  const useCurClassic =
    curClassicScore !== null && (baseClassicScore === null || curClassicScore >= baseClassicScore);
  const allTimeClassicScore = useCurClassic ? curClassicScore : baseClassicScore;
  const allTimeClassicHeight = useCurClassic ? curClassicHeight : storedClassicHeight;
  const allTimeClassicCombo = useCurClassic ? curClassicCombo : storedClassicCombo;

  const baseRushTimeMs =
    storedRushTimeMs !== null && archHist.bestRushTimeMs !== null
      ? Math.min(storedRushTimeMs, archHist.bestRushTimeMs)
      : (storedRushTimeMs ?? archHist.bestRushTimeMs);
  const allTimeRushTimeMs =
    curRushTimeMs !== null && curRushTimeMs >= 1000
      ? baseRushTimeMs === null
        ? curRushTimeMs
        : Math.min(baseRushTimeMs, curRushTimeMs)
      : baseRushTimeMs;

  // Merge stored profile seasonal best with real `season_archives` / `season_claims` winners
  let topClassicBestRank = toPositiveNumber(d.topClassicBestRank, 1);
  let topClassicBestScore = toPositiveNumber(d.topClassicBestScore, 1);
  let topClassicBestHeight = toPositiveNumber(d.topClassicBestHeight, 1);
  let topClassicBestCombo = toPositiveNumber(d.topClassicBestCombo, 0);
  let topClassicBestDate =
    typeof d.topClassicBestDate === 'string' && d.topClassicBestDate.trim()
      ? d.topClassicBestDate.trim()
      : null;

  if (
    archHist.topClassicBestRank !== null &&
    (shouldReplaceSeasonalRecord({
      mode: 'classic',
      prevRank: topClassicBestRank,
      prevValue: topClassicBestScore,
      newRank: archHist.topClassicBestRank,
      newValue: archHist.topClassicBestScore,
    }) ||
      (topClassicBestRank === archHist.topClassicBestRank &&
        ((topClassicBestScore === null && archHist.topClassicBestScore !== null) ||
          (topClassicBestHeight === null && archHist.topClassicBestHeight !== null) ||
          (topClassicBestCombo === null && archHist.topClassicBestCombo !== null))))
  ) {
    topClassicBestRank = archHist.topClassicBestRank;
    topClassicBestScore = archHist.topClassicBestScore;
    topClassicBestHeight = archHist.topClassicBestHeight ?? topClassicBestHeight;
    topClassicBestCombo = archHist.topClassicBestCombo ?? topClassicBestCombo;
    topClassicBestDate = archHist.topClassicBestDate;
  }

  let topRushBestRank = toPositiveNumber(d.topRushBestRank, 1);
  let topRushBestTimeMs = toPositiveNumber(d.topRushBestTimeMs, 1000);
  let topRushBestCombo = toPositiveNumber(d.topRushBestCombo, 0);
  let topRushBestDate =
    typeof d.topRushBestDate === 'string' && d.topRushBestDate.trim()
      ? d.topRushBestDate.trim()
      : null;

  if (
    archHist.topRushBestRank !== null &&
    (shouldReplaceSeasonalRecord({
      mode: 'rush',
      prevRank: topRushBestRank,
      prevValue: topRushBestTimeMs,
      newRank: archHist.topRushBestRank,
      newValue: archHist.topRushBestTimeMs,
    }) ||
      (topRushBestRank === archHist.topRushBestRank &&
        ((topRushBestTimeMs === null && archHist.topRushBestTimeMs !== null) ||
          (topRushBestCombo === null && archHist.topRushBestCombo !== null))))
  ) {
    topRushBestRank = archHist.topRushBestRank;
    topRushBestTimeMs = archHist.topRushBestTimeMs;
    topRushBestCombo = archHist.topRushBestCombo ?? topRushBestCombo;
    topRushBestDate = archHist.topRushBestDate;
  }

  const storedBestRank = toPositiveNumber(d.topBestRank, 1);
  const topBestRank =
    storedBestRank !== null && archHist.topBestRank !== null
      ? Math.min(storedBestRank, archHist.topBestRank)
      : (storedBestRank ?? archHist.topBestRank);

  const top10ClassicCount = Math.max(
    toPositiveNumber(d.top10ClassicCount, 0) ?? 0,
    archHist.top10ClassicCount
  );
  const top10RushCount = Math.max(
    toPositiveNumber(d.top10RushCount, 0) ?? 0,
    archHist.top10RushCount
  );
  const top10Count = Math.max(
    toPositiveNumber(d.top10Count, 0) ?? 0,
    archHist.top10Count,
    top10ClassicCount + top10RushCount
  );

  return {
    uid,
    username: String(d.username || d.displayName || 'Ninja'),
    bio: typeof d.bio === 'string' ? d.bio : '',
    createdAtMs,
    trophies: Math.max(0, Math.floor(Number(d.trophies || 0))),
    accountExp: Math.max(0, Math.floor(Number(d.accountExp || 0))),
    accountLevel: getAccountLevelInfo(Math.max(0, Math.floor(Number(d.accountExp || 0)))).level,
    isGameMaster: Boolean(d.isGameMaster),
    specialTitle: isValidSpecialTitle(d.specialTitle) ? d.specialTitle : null,
    equippedSkin: typeof d.equippedSkin === 'string' && d.equippedSkin ? d.equippedSkin : 'default',
    equippedNickStyle: typeof d.equippedNickStyle === 'string' ? d.equippedNickStyle : null,
    equippedWallpaper:
      typeof d.equippedWallpaper === 'string' && d.equippedWallpaper
        ? d.equippedWallpaper
        : 'default',
    guildId,
    guildName: guildData && typeof guildData.name === 'string' ? guildData.name : null,
    classicBestScore: curClassicScore,
    classicBestHeight: curClassicHeight,
    classicBestCombo: curClassicCombo,
    rushBestTimeMs: curRushTimeMs,
    rushBestCombo: curRushCombo,
    topBestRank,
    top10Count,
    top10ClassicCount,
    top10RushCount,
    lastSeasonLabel:
      typeof d.lastSeasonLabel === 'string' && d.lastSeasonLabel
        ? d.lastSeasonLabel
        : archHist.lastSeasonLabel,
    topClassicBestRank,
    topClassicBestScore,
    topClassicBestHeight,
    topClassicBestCombo,
    topClassicBestDate,
    topRushBestRank,
    topRushBestTimeMs,
    topRushBestCombo,
    topRushBestDate,
    allTimeClassicScore,
    allTimeClassicHeight,
    allTimeClassicCombo,
    allTimeRushTimeMs,
    lastSeenAtMs:
      serverPresenceMs > 0 ? serverPresenceMs : clientPresenceMs > 0 ? clientPresenceMs : null,
    isOnline:
      presenceData && typeof presenceData.isOnline === 'boolean'
        ? presenceData.isOnline
        : undefined,
  };
}

export async function fetchPlayerInspectByNinjaId(
  rawNinjaId: string
): Promise<PlayerInspectData | null> {
  const cleanLower = rawNinjaId.trim().replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
  if (cleanLower.length < 3) return null;
  const nameSnap = await getDoc(doc(db, 'usernames', cleanLower));
  if (!nameSnap.exists()) return null;
  const uid = String(nameSnap.data().uid || '');
  if (!uid) return null;
  return fetchPlayerInspectByUid(uid);
}
