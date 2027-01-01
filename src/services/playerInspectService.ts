import { collection, doc, getDoc, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';
import { getAccountLevelInfo } from '../game/levels';
import { SpecialTitleId, isValidSpecialTitle } from '../game/ranks';
import {
  SeasonArchiveDoc,
  deriveSeasonalHistoryFromArchives,
  shouldReplaceSeasonalRecord,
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
    let snap;
    try {
      snap = await getDocs(
        query(collection(db, 'season_archives'), orderBy('resetAtMs', 'desc'), limit(24))
      );
    } catch {
      snap = await getDocs(query(collection(db, 'season_archives'), limit(24)));
    }
    const docs: SeasonArchiveDoc[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        seasonKey: String(data.seasonKey || d.id),
        label: String(data.label || ''),
        resetAtMs: Number(data.resetAtMs || 0),
        classicWinners: Array.isArray(data.classicWinners) ? data.classicWinners : [],
        rushWinners: Array.isArray(data.rushWinners) ? data.rushWinners : [],
      };
    });
    cachedArchives = { fetchedAtMs: now, docs };
    return docs;
  } catch {
    return cachedArchives?.docs ?? [];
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
  guildId: string | null;
  guildName: string | null;
  classicBestScore: number | null;
  classicBestHeight: number | null;
  classicBestCombo: number | null;
  rushBestTimeMs: number | null;
  topBestRank: number | null;
  top10Count: number;
  top10ClassicCount: number;
  top10RushCount: number;
  lastSeasonLabel: string | null;
  topClassicBestRank: number | null;
  topClassicBestScore: number | null;
  topClassicBestDate: string | null;
  topRushBestRank: number | null;
  topRushBestTimeMs: number | null;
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

  const [guildSnap, classicSnap, rushSnap, presenceSnap, archives] = await Promise.all([
    guildId ? getDoc(doc(db, 'guilds', guildId)).catch(() => null) : Promise.resolve(null),
    getDoc(doc(db, 'scores_classic', uid)).catch(() => null),
    getDoc(doc(db, 'scores_rush', uid)).catch(() => null),
    getDoc(doc(db, 'presence', uid)).catch(() => null),
    loadRecentSeasonArchives(),
  ]);

  const classicData = classicSnap && classicSnap.exists() ? classicSnap.data() : null;
  const rushData = rushSnap && rushSnap.exists() ? rushSnap.data() : null;
  const presenceData = presenceSnap && presenceSnap.exists() ? presenceSnap.data({ serverTimestamps: 'estimate' }) : null;
  const guildData = guildSnap && guildSnap.exists() ? guildSnap.data() : null;

  const archHist = deriveSeasonalHistoryFromArchives(uid, archives);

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

  // Merge stored profile seasonal best with real `season_archives` winners
  let topClassicBestRank =
    typeof d.topClassicBestRank === 'number' && d.topClassicBestRank >= 1
      ? Math.floor(d.topClassicBestRank)
      : null;
  let topClassicBestScore =
    typeof d.topClassicBestScore === 'number' && d.topClassicBestScore > 0
      ? Math.floor(d.topClassicBestScore)
      : null;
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
        topClassicBestScore === null &&
        archHist.topClassicBestScore !== null))
  ) {
    topClassicBestRank = archHist.topClassicBestRank;
    topClassicBestScore = archHist.topClassicBestScore;
    topClassicBestDate = archHist.topClassicBestDate;
  }

  let topRushBestRank =
    typeof d.topRushBestRank === 'number' && d.topRushBestRank >= 1
      ? Math.floor(d.topRushBestRank)
      : null;
  let topRushBestTimeMs =
    typeof d.topRushBestTimeMs === 'number' && d.topRushBestTimeMs >= 1000
      ? Math.floor(d.topRushBestTimeMs)
      : null;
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
        topRushBestTimeMs === null &&
        archHist.topRushBestTimeMs !== null))
  ) {
    topRushBestRank = archHist.topRushBestRank;
    topRushBestTimeMs = archHist.topRushBestTimeMs;
    topRushBestDate = archHist.topRushBestDate;
  }

  const storedBestRank =
    typeof d.topBestRank === 'number' && d.topBestRank >= 1 ? Math.floor(d.topBestRank) : null;
  const topBestRank =
    storedBestRank !== null && archHist.topBestRank !== null
      ? Math.min(storedBestRank, archHist.topBestRank)
      : (storedBestRank ?? archHist.topBestRank);

  const top10ClassicCount = Math.max(
    Math.max(0, Math.floor(Number(d.top10ClassicCount || 0))),
    archHist.top10ClassicCount
  );
  const top10RushCount = Math.max(
    Math.max(0, Math.floor(Number(d.top10RushCount || 0))),
    archHist.top10RushCount
  );
  const top10Count = Math.max(
    Math.max(0, Math.floor(Number(d.top10Count || 0))),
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
    guildId,
    guildName: guildData && typeof guildData.name === 'string' ? guildData.name : null,
    classicBestScore: curClassicScore,
    classicBestHeight: curClassicHeight,
    classicBestCombo: curClassicCombo,
    rushBestTimeMs: curRushTimeMs,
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
    topClassicBestDate,
    topRushBestRank,
    topRushBestTimeMs,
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
