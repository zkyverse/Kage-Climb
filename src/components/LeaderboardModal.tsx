import React, { useState } from 'react';
import { SpecialTitleId, TITLE_TIERS } from '../game/ranks';
import {
  LeaderboardEntry,
  LevelLeaderboardEntry,
  RushLeaderboardEntry,
  TrophyLeaderboardEntry,
  formatRaceTime,
} from '../game/types';
import { LevelBadge } from './LevelBadge';
import { StyledNickname } from './StyledNickname';
import { TitleCrestBadge } from './TitleCrestBadge';

export type LeaderboardTab = 'rush' | 'classic' | 'level' | 'trophies';

function resolveTitleProps(entry: {
  title?: string;
  trophies?: number;
  specialTitle?: SpecialTitleId | null;
  isGameMaster?: boolean;
}): { trophies: number; isGameMaster: boolean; specialTitle: SpecialTitleId | null } {
  const isGM = Boolean(entry.isGameMaster || entry.title === 'Game Master');
  if (isGM) {
    return { trophies: entry.trophies ?? 0, isGameMaster: true, specialTitle: null };
  }
  if (entry.specialTitle) {
    return { trophies: entry.trophies ?? 0, isGameMaster: false, specialTitle: entry.specialTitle };
  }
  const label = entry.title?.trim();
  if (label === 'Executive') return { trophies: entry.trophies ?? 0, isGameMaster: false, specialTitle: 'executive' };
  if (label === 'Chairman') return { trophies: entry.trophies ?? 0, isGameMaster: false, specialTitle: 'chairman' };
  if (label === 'V.I.P') return { trophies: entry.trophies ?? 0, isGameMaster: false, specialTitle: 'vip' };
  if (typeof entry.trophies === 'number') {
    return { trophies: entry.trophies, isGameMaster: false, specialTitle: null };
  }
  const matchedTier = TITLE_TIERS.find((t) => t.label === label);
  return { trophies: matchedTier ? matchedTier.minTrophies : 0, isGameMaster: false, specialTitle: null };
}

function renderPlayerTitle(entry: {
  title?: string;
  trophies?: number;
  specialTitle?: SpecialTitleId | null;
  isGameMaster?: boolean;
}) {
  const resolved = resolveTitleProps(entry);
  return (
    <div className="mt-1 origin-left scale-[0.86]">
      <TitleCrestBadge
        trophies={resolved.trophies}
        isGameMaster={resolved.isGameMaster}
        specialTitle={resolved.specialTitle}
        compact
        showTrophies={false}
        lite
      />
    </div>
  );
}

interface LeaderboardModalProps {
  initialTab?: LeaderboardTab;
  classicEntries: LeaderboardEntry[];
  rushEntries: RushLeaderboardEntry[];
  levelEntries: LevelLeaderboardEntry[];
  trophyEntries?: TrophyLeaderboardEntry[];
  currentUid?: string | null;
  highlightId?: string | null;
  onInspectPlayer?: (target: { uid?: string; ninjaId?: string }) => void;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  initialTab = 'rush',
  classicEntries,
  rushEntries,
  levelEntries,
  trophyEntries = [],
  currentUid = null,
  highlightId = null,
  onInspectPlayer,
  onClose,
}) => {
  const [tab, setTab] = useState<LeaderboardTab>(initialTab);

  const myRushIdx = currentUid ? rushEntries.findIndex((e) => e.uid === currentUid) : -1;
  const myClassicIdx = currentUid ? classicEntries.findIndex((e) => e.uid === currentUid) : -1;
  const myLevelIdx = currentUid ? levelEntries.findIndex((e) => e.uid === currentUid) : -1;
  const myTrophyIdx = currentUid ? trophyEntries.findIndex((e) => e.uid === currentUid) : -1;

  const countText =
    tab === 'rush'
      ? `${rushEntries.slice(0, 20).length} / 20`
      : tab === 'classic'
        ? `${classicEntries.slice(0, 20).length} / 20`
        : tab === 'level'
          ? `${levelEntries.slice(0, 20).length} / 20`
          : `${trophyEntries.slice(0, 20).length} / 20`;

  const footerNote =
    tab === 'level'
      ? 'Peringkat level tertinggi Shinobi'
      : tab === 'trophies'
        ? 'Peringkat trofi Rank Liga'
        : 'Top 10 dapat hadiah mingguan';

  const renderMyRankStrip = (
    rank: number,
    entry: {
      uid?: string;
      name: string;
      title?: string;
      trophies?: number;
      specialTitle?: SpecialTitleId | null;
      isGameMaster?: boolean;
      nickStyle?: string | null;
    },
    rightContent: React.ReactNode
  ) => (
    <div className="shrink-0 flex items-center justify-between gap-2 border-2 border-[#ffd43b]/70 bg-[#2c1a36] px-3 py-2">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="font-pixel tabular-nums text-[11px] text-[#ffd43b] whitespace-nowrap">
          #{rank}
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-xs font-bold text-[#fff9e6]">{entry.name}</span>
            <span className="text-[9px] font-bold uppercase text-[#ffd43b]">(Kamu)</span>
          </div>
          {renderPlayerTitle(entry)}
        </div>
      </div>
      <div className="shrink-0 text-right">{rightContent}</div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0816]/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-title"
    >
      <div className="pixel-panel flex max-h-[88vh] w-full max-w-lg flex-col gap-3.5 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 border-b-2 border-[#3b242e] pb-3">
          <h2
            id="leaderboard-title"
            className="font-pixel text-sm sm:text-base tracking-wide text-[#ffd43b]"
          >
            PAPAN SKOR
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup papan skor"
            className="pixel-btn font-pixel cursor-pointer bg-[#2a213d] px-3 py-2 text-[10px] text-[#f8efd4]"
          >
            TUTUP
          </button>
        </div>

        {/* 4-Tab Switcher: Kilat Puncak, Bayangan, Level, Trofi */}
        <div className="grid grid-cols-4 gap-1 bg-[#160f24] p-1 border-2 border-[#3b242e]">
          <button
            type="button"
            onClick={() => setTab('rush')}
            className={`cursor-pointer px-1 py-2 text-[10px] sm:text-[11px] font-bold transition-colors whitespace-nowrap ${
              tab === 'rush' ? 'bg-[#d93829] text-[#fff9e6]' : 'text-[#cbb9d9] hover:text-white'
            }`}
          >
            Kilat
          </button>
          <button
            type="button"
            onClick={() => setTab('classic')}
            className={`cursor-pointer px-1 py-2 text-[10px] sm:text-[11px] font-bold transition-colors whitespace-nowrap ${
              tab === 'classic' ? 'bg-[#d93829] text-[#fff9e6]' : 'text-[#cbb9d9] hover:text-white'
            }`}
          >
            Bayangan
          </button>
          <button
            type="button"
            onClick={() => setTab('level')}
            className={`cursor-pointer px-1 py-2 text-[10px] sm:text-[11px] font-bold transition-colors whitespace-nowrap ${
              tab === 'level' ? 'bg-[#d93829] text-[#fff9e6]' : 'text-[#cbb9d9] hover:text-white'
            }`}
          >
            Level
          </button>
          <button
            type="button"
            onClick={() => setTab('trophies')}
            className={`cursor-pointer px-1 py-2 text-[10px] sm:text-[11px] font-bold transition-colors whitespace-nowrap ${
              tab === 'trophies' ? 'bg-[#d93829] text-[#fff9e6]' : 'text-[#cbb9d9] hover:text-white'
            }`}
          >
            Trofi
          </button>
        </div>

        {tab === 'rush' && (
          rushEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <p className="text-sm font-semibold text-[#f8efd4]">
                Belum ada rekor Kilat Puncak.
              </p>
              <p className="max-w-xs text-xs text-[#cbb9d9]">
                Taklukkan puncak 80m secepat mungkin untuk mengukir namamu di papan skor waktu!
              </p>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto overscroll-contain pr-1" style={{ contain: 'layout style' }}>
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b-2 border-[#3b242e] text-[10px] uppercase tracking-wider text-[#d4a359]">
                      <th className="py-2 pr-2 font-bold">#</th>
                      <th className="py-2 pr-2 font-bold">Ninja</th>
                      <th className="py-2 pr-2 font-bold text-right">Waktu</th>
                      <th className="py-2 pl-2 font-bold text-right">Kombo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rushEntries.slice(0, 20).map((entry, idx) => (
                      <React.Fragment key={entry.id}>
                        {idx === 10 && (
                          <tr className="border-y border-[#ffd43b]/40 bg-[#2c1c12]/70">
                            <td
                              colSpan={4}
                              className="py-1.5 text-center text-[9px] font-bold uppercase tracking-wider text-[#ffe066]"
                            >
                              ▲ Top 10 dapat hadiah musim · #11–20 non-hadiah ▼
                            </td>
                          </tr>
                        )}
                        <tr
                          className={`border-b border-[#2e2038] ${
                            highlightId === entry.id || (currentUid && entry.uid === currentUid)
                              ? 'bg-[#5c222e]/65'
                              : idx % 2 === 0
                                ? 'bg-[#1e152c]/50'
                                : ''
                          }`}
                        >
                          <td
                            className={`font-pixel tabular-nums py-2.5 pr-2 text-[11px] ${
                              idx === 0
                                ? 'text-[#ffd43b]'
                                : idx === 1
                                  ? 'text-[#e2e8f0]'
                                  : idx === 2
                                    ? 'text-[#f09d51]'
                                    : idx < 10
                                      ? 'text-[#cbb9d9]'
                                      : 'text-[#7c6a92]'
                            }`}
                          >
                            {idx + 1}
                          </td>
                          <td className="py-2.5 pr-2">
                            <button
                              type="button"
                              onClick={() =>
                                onInspectPlayer?.({ uid: entry.uid, ninjaId: entry.name })
                              }
                              className="cursor-pointer text-left font-semibold text-[#fff9e6] underline decoration-[#ffd43b]/40 underline-offset-2 hover:text-[#ffd43b]"
                            >
                              <StyledNickname
                                name={entry.name}
                                nickStyleId={entry.nickStyle}
                                isGameMaster={Boolean(
                                  entry.isGameMaster || entry.title === 'Game Master'
                                )}
                                className="font-semibold"
                                wingClassName="h-3 w-3.5"
                              />
                            </button>
                            {renderPlayerTitle(entry)}
                          </td>
                          <td className="font-pixel tabular-nums py-2.5 pr-2 text-right text-[11px] text-[#8ce99a]">
                            {formatRaceTime(entry.timeMs)}
                          </td>
                          <td className="tabular-nums py-2.5 pl-2 text-right text-[#ff922b]">
                            {entry.bestCombo}
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
              {myRushIdx >= 20 &&
                renderMyRankStrip(
                  myRushIdx + 1,
                  rushEntries[myRushIdx],
                  <div className="flex flex-col items-end">
                    <span className="font-pixel tabular-nums text-[11px] text-[#8ce99a]">
                      {formatRaceTime(rushEntries[myRushIdx].timeMs)}
                    </span>
                    <span className="text-[10px] text-[#ff922b]">
                      Kombo {rushEntries[myRushIdx].bestCombo}
                    </span>
                  </div>
                )}
            </>
          )
        )}

        {tab === 'classic' && (
          classicEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <p className="text-sm font-semibold text-[#f8efd4]">
                Belum ada rekor Bayangan Tanpa Batas.
              </p>
              <p className="max-w-xs text-xs text-[#cbb9d9]">
                Mainkan mode endless — skor terbaik otomatis masuk papan skor online (Top 10 dapat hadiah musim)!
              </p>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto overscroll-contain pr-1" style={{ contain: 'layout style' }}>
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b-2 border-[#3b242e] text-[10px] uppercase tracking-wider text-[#d4a359]">
                      <th className="py-2 pr-2 font-bold">#</th>
                      <th className="py-2 pr-2 font-bold">Ninja</th>
                      <th className="py-2 pr-2 font-bold text-right">Skor</th>
                      <th className="py-2 pl-2 font-bold text-right">Kombo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classicEntries.slice(0, 20).map((entry, idx) => (
                      <React.Fragment key={entry.id}>
                        {idx === 10 && (
                          <tr className="border-y border-[#ffd43b]/40 bg-[#2c1c12]/70">
                            <td
                              colSpan={4}
                              className="py-1.5 text-center text-[9px] font-bold uppercase tracking-wider text-[#ffe066]"
                            >
                              ▲ Top 10 dapat hadiah musim · #11–20 non-hadiah ▼
                            </td>
                          </tr>
                        )}
                        <tr
                          className={`border-b border-[#2e2038] ${
                            highlightId === entry.id || (currentUid && entry.uid === currentUid)
                              ? 'bg-[#5c222e]/65'
                              : idx % 2 === 0
                                ? 'bg-[#1e152c]/50'
                                : ''
                          }`}
                        >
                          <td
                            className={`font-pixel tabular-nums py-2.5 pr-2 text-[11px] ${
                              idx === 0
                                ? 'text-[#ffd43b]'
                                : idx === 1
                                  ? 'text-[#e2e8f0]'
                                  : idx === 2
                                    ? 'text-[#f09d51]'
                                    : idx < 10
                                      ? 'text-[#cbb9d9]'
                                      : 'text-[#7c6a92]'
                            }`}
                          >
                            {idx + 1}
                          </td>
                          <td className="py-2.5 pr-2">
                            <button
                              type="button"
                              onClick={() =>
                                onInspectPlayer?.({ uid: entry.uid, ninjaId: entry.name })
                              }
                              className="cursor-pointer text-left font-semibold text-[#fff9e6] underline decoration-[#ffd43b]/40 underline-offset-2 hover:text-[#ffd43b]"
                            >
                              <StyledNickname
                                name={entry.name}
                                nickStyleId={entry.nickStyle}
                                isGameMaster={Boolean(
                                  entry.isGameMaster || entry.title === 'Game Master'
                                )}
                                className="font-semibold"
                                wingClassName="h-3 w-3.5"
                              />
                            </button>
                            {renderPlayerTitle(entry)}
                          </td>
                          <td className="tabular-nums py-2.5 pr-2 text-right">
                            <div className="font-pixel text-[11px] text-[#ffe066]">
                              {entry.score}
                            </div>
                            <div className="text-[9px] font-semibold text-[#cbb9d9]">
                              {entry.height}m
                            </div>
                          </td>
                          <td className="tabular-nums py-2.5 pl-2 text-right text-[#ff922b]">
                            {entry.bestCombo}
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
              {myClassicIdx >= 20 &&
                renderMyRankStrip(
                  myClassicIdx + 1,
                  classicEntries[myClassicIdx],
                  <div className="flex flex-col items-end">
                    <span className="font-pixel tabular-nums text-[11px] text-[#ffe066]">
                      {classicEntries[myClassicIdx].score}
                    </span>
                    <span className="text-[9.5px] text-[#cbb9d9]">
                      {classicEntries[myClassicIdx].height}m ·{' '}
                      <span className="text-[#ff922b]">
                        Kombo {classicEntries[myClassicIdx].bestCombo}
                      </span>
                    </span>
                  </div>
                )}
            </>
          )
        )}

        {tab === 'level' && (
          levelEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <p className="text-sm font-semibold text-[#f8efd4]">
                Belum ada peringkat level tercatat.
              </p>
              <p className="max-w-xs text-xs text-[#cbb9d9]">
                Terus main dan tingkatkan level Shinobi kamu untuk tampil di daftar ini!
              </p>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto overscroll-contain pr-1" style={{ contain: 'layout style' }}>
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b-2 border-[#3b242e] text-[10px] uppercase tracking-wider text-[#d4a359]">
                      <th className="py-2 pr-2 font-bold">#</th>
                      <th className="py-2 pr-2 font-bold">Ninja</th>
                      <th className="py-2 pl-2 font-bold text-right">Level</th>
                    </tr>
                  </thead>
                  <tbody>
                    {levelEntries.slice(0, 20).map((entry, idx) => (
                      <tr
                        key={entry.id}
                        className={`border-b border-[#2e2038] ${
                          currentUid && entry.uid === currentUid
                            ? 'bg-[#5c222e]/65'
                            : idx % 2 === 0
                              ? 'bg-[#1e152c]/50'
                              : ''
                        }`}
                      >
                        <td
                          className={`font-pixel tabular-nums py-2.5 pr-2 text-[11px] ${
                            idx === 0
                              ? 'text-[#ffd43b]'
                              : idx === 1
                                ? 'text-[#e2e8f0]'
                                : idx === 2
                                  ? 'text-[#f09d51]'
                                  : idx < 10
                                    ? 'text-[#cbb9d9]'
                                    : 'text-[#7c6a92]'
                          }`}
                        >
                          {idx + 1}
                        </td>
                        <td className="py-2.5 pr-2">
                          <button
                            type="button"
                            onClick={() =>
                              onInspectPlayer?.({ uid: entry.uid, ninjaId: entry.name })
                            }
                            className="cursor-pointer text-left font-semibold text-[#fff9e6] underline decoration-[#ffd43b]/40 underline-offset-2 hover:text-[#ffd43b]"
                          >
                            <StyledNickname
                              name={entry.name}
                              nickStyleId={entry.nickStyle}
                              isGameMaster={Boolean(
                                entry.isGameMaster || entry.title === 'Game Master'
                              )}
                              className="font-semibold"
                              wingClassName="h-3 w-3.5"
                            />
                          </button>
                          {renderPlayerTitle(entry)}
                        </td>
                        <td className="py-2.5 pl-2 text-right align-middle">
                          <LevelBadge level={entry.level} size="sm" lite />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {myLevelIdx >= 20 &&
                renderMyRankStrip(
                  myLevelIdx + 1,
                  levelEntries[myLevelIdx],
                  <LevelBadge level={levelEntries[myLevelIdx].level} size="sm" lite />
                )}
            </>
          )
        )}

        {tab === 'trophies' && (
          trophyEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <p className="text-sm font-semibold text-[#f8efd4]">
                Belum ada peringkat trofi Rank Liga.
              </p>
              <p className="max-w-xs text-xs text-[#cbb9d9]">
                Menangkan pertandingan Rank Liga untuk mengumpulkan trofi dan naik gelar!
              </p>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto overscroll-contain pr-1" style={{ contain: 'layout style' }}>
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b-2 border-[#3b242e] text-[10px] uppercase tracking-wider text-[#d4a359]">
                      <th className="py-2 pr-2 font-bold">#</th>
                      <th className="py-2 pr-2 font-bold">Ninja</th>
                      <th className="py-2 pl-2 font-bold text-right">Trofi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trophyEntries.slice(0, 20).map((entry, idx) => (
                      <tr
                        key={entry.id}
                        className={`border-b border-[#2e2038] ${
                          currentUid && entry.uid === currentUid
                            ? 'bg-[#5c222e]/65'
                            : idx % 2 === 0
                              ? 'bg-[#1e152c]/50'
                              : ''
                        }`}
                      >
                        <td
                          className={`font-pixel tabular-nums py-2.5 pr-2 text-[11px] ${
                            idx === 0
                              ? 'text-[#ffd43b]'
                              : idx === 1
                                ? 'text-[#e2e8f0]'
                                : idx === 2
                                  ? 'text-[#f09d51]'
                                  : idx < 10
                                    ? 'text-[#cbb9d9]'
                                    : 'text-[#7c6a92]'
                          }`}
                        >
                          {idx + 1}
                        </td>
                        <td className="py-2.5 pr-2">
                          <button
                            type="button"
                            onClick={() =>
                              onInspectPlayer?.({ uid: entry.uid, ninjaId: entry.name })
                            }
                            className="cursor-pointer text-left font-semibold text-[#fff9e6] underline decoration-[#ffd43b]/40 underline-offset-2 hover:text-[#ffd43b]"
                          >
                            <StyledNickname
                              name={entry.name}
                              nickStyleId={entry.nickStyle}
                              isGameMaster={Boolean(
                                entry.isGameMaster || entry.title === 'Game Master'
                              )}
                              className="font-semibold"
                              wingClassName="h-3 w-3.5"
                            />
                          </button>
                          {renderPlayerTitle(entry)}
                        </td>
                        <td className="font-pixel tabular-nums py-2.5 pl-2 text-right text-[11px] text-[#ffd43b]">
                          🏆 {entry.trophies}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {myTrophyIdx >= 20 &&
                renderMyRankStrip(
                  myTrophyIdx + 1,
                  trophyEntries[myTrophyIdx],
                  <span className="font-pixel tabular-nums text-[11px] text-[#ffd43b]">
                    🏆 {trophyEntries[myTrophyIdx].trophies}
                  </span>
                )}
            </>
          )
        )}

        <div className="flex items-center justify-between gap-3 border-t-2 border-[#3b242e] pt-3">
          <span className="text-[11px] text-[#9c8ab0]">{footerNote}</span>
          <span className="text-xs tabular-nums text-[#d4a359]">{countText}</span>
        </div>
      </div>
    </div>
  );
};
