import React, { useEffect, useRef, useState } from 'react';
import { Award, Calendar, Settings, Shield, Swords, Timer, Trophy, X } from 'lucide-react';
import { BotConfig, findBotByUid, isBotUid } from '../game/bots';
import { formatRaceTime } from '../game/types';
import { getNinjaSkin } from '../game/skins';
import { drawNinjaSprite } from '../game/sprites';
import { formatLastSeen, isPlayerOnline } from '../game/guild';
import { getAccountLevelInfo, getAccountLevelTier } from '../game/levels';
import { updateProfileBio } from '../services/authService';
import {
  PlayerInspectData,
  fetchPlayerInspectByNinjaId,
  fetchPlayerInspectByUid,
} from '../services/playerInspectService';
import { getProfileWallpaper } from '../game/wallpapers';
import { LevelBadge } from './LevelBadge';
import { ProfileWallpaperBackdrop } from './ProfileWallpaperBackdrop';
import { SeasonCrestCard } from './SeasonCrestCard';
import { StyledNickname } from './StyledNickname';
import { TitleCrestBadge } from './TitleCrestBadge';

interface PlayerInspectModalProps {
  open: boolean;
  targetUid?: string | null;
  targetNinjaId?: string | null;
  isSelf?: boolean;
  isFriend?: boolean;
  bioEnabled?: boolean;
  botConfig?: BotConfig | null;
  onBioSaved?: (bio: string) => void;
  onOpenAccountSettings?: () => void;
  onClose: () => void;
}

const NinjaInspectPreview: React.FC<{ skinId: string }> = ({ skinId }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();
    const render = (now: number) => {
      const t = (now - start) / 1000;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Soft ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(26, 70, 32, 6);

      ctx.save();
      ctx.scale(1.65, 1.65);
      drawNinjaSprite(ctx, 25.5, 29, 'left', 1, 1, 0, 'idle', false, t, skinId);
      ctx.restore();
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [skinId]);

  return (
    <canvas
      ref={canvasRef}
      width={84}
      height={84}
      className="mx-auto block rounded-lg border border-[#ffd43b]/30 bg-[#140b24]/90"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

function formatJoinDate(ms?: number | null): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return 'Belum tercatat';
  try {
    return new Date(ms).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Belum tercatat';
  }
}

export const PlayerInspectModal: React.FC<PlayerInspectModalProps> = ({
  open,
  targetUid,
  targetNinjaId,
  isSelf = false,
  isFriend = false,
  bioEnabled = false,
  botConfig = null,
  onBioSaved,
  onOpenAccountSettings,
  onClose,
}) => {
  const [data, setData] = useState<PlayerInspectData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [bioDraft, setBioDraft] = useState('');
  const [editingBio, setEditingBio] = useState(false);
  const [savingBio, setSavingBio] = useState(false);
  const [bioNotice, setBioNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!open || (!targetUid && !targetNinjaId)) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    setData(null);
    setEditingBio(false);
    setBioNotice(null);

    const run = async () => {
      try {
        if (isBotUid(targetUid)) {
          const bot = findBotByUid(targetUid, Date.now(), botConfig);
          if (cancelled) return;
          if (!bot) {
            setError('Profil pemain tidak ditemukan.');
          } else {
            setData({
              uid: bot.uid,
              username: bot.username,
              bio: '',
              createdAtMs: bot.joinedAtMs,
              trophies: bot.trophies,
              accountExp: bot.accountExp,
              accountLevel: bot.level,
              isGameMaster: false,
              specialTitle: null,
              equippedSkin: bot.skin,
              equippedNickStyle: null,
              equippedWallpaper: 'default',
              guildId: bot.guildId,
              guildName: bot.guildName,
              classicBestScore: bot.classicScore,
              classicBestHeight: bot.classicHeight,
              classicBestCombo: bot.classicBestCombo,
              rushBestTimeMs: bot.rushTimeMs,
              rushBestCombo: bot.rushBestCombo,
              topBestRank: bot.topBestRank,
              top10Count: bot.top10Count,
              top10ClassicCount: bot.top10ClassicCount,
              top10RushCount: bot.top10RushCount,
              lastSeasonLabel: bot.lastSeasonLabel,
              topClassicBestRank: bot.topClassicBestRank,
              topClassicBestScore: bot.topClassicBestScore,
              topClassicBestHeight: bot.topClassicBestHeight,
              topClassicBestCombo: bot.topClassicBestCombo,
              topClassicBestDate: bot.topClassicBestDate,
              topRushBestRank: bot.topRushBestRank,
              topRushBestTimeMs: bot.topRushBestTimeMs,
              topRushBestCombo: bot.topRushBestCombo,
              topRushBestDate: bot.topRushBestDate,
              allTimeClassicScore: bot.allTimeClassicScore,
              allTimeClassicHeight: bot.allTimeClassicHeight,
              allTimeClassicCombo: bot.allTimeClassicCombo,
              allTimeRushTimeMs: bot.allTimeRushTimeMs,
              lastSeenAtMs: bot.lastSeenAtMs,
              isOnline: bot.isOnline,
            });
            setBioDraft('');
          }
          return;
        }
        const res = targetUid
          ? await fetchPlayerInspectByUid(targetUid)
          : await fetchPlayerInspectByNinjaId(targetNinjaId || '');
        if (cancelled) return;
        if (!res) {
          setError('Profil pemain tidak ditemukan.');
        } else {
          setData(res);
          setBioDraft(res.bio || '');
        }
      } catch {
        if (!cancelled) setError('Gagal memuat profil pemain.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [open, targetUid, targetNinjaId, botConfig]);

  if (!open) return null;

  const skin = data ? getNinjaSkin(data.equippedSkin) : null;
  const wallpaper = data ? getProfileWallpaper(data.equippedWallpaper) : getProfileWallpaper('default');
  const now = Date.now();
  const online = data
    ? isSelf || isPlayerOnline(data.lastSeenAtMs, now, data.isOnline)
    : false;
  const levelInfo = data ? getAccountLevelInfo(data.accountExp || 0) : null;
  const levelTier = levelInfo ? getAccountLevelTier(levelInfo.level) : null;

  const handleSaveBio = async () => {
    if (!data || !isSelf) return;
    setSavingBio(true);
    setBioNotice(null);
    try {
      const cleaned = await updateProfileBio(data.uid, bioDraft);
      setData((prev) => (prev ? { ...prev, bio: cleaned } : prev));
      setBioDraft(cleaned);
      setEditingBio(false);
      setBioNotice({ type: 'ok', text: 'Bio tersimpan!' });
      onBioSaved?.(cleaned);
    } catch (e) {
      setBioNotice({
        type: 'err',
        text: e instanceof Error ? e.message : 'Gagal menyimpan bio.',
      });
    } finally {
      setSavingBio(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[360px] overflow-hidden rounded-xl border-2 border-[#ffd43b]/60 bg-[#180d29] shadow-[0_0_40px_rgba(124,58,237,0.35)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#ffd43b]/25 bg-[#24133d] px-3.5 py-2.5">
          <div className="flex items-center gap-1.5">
            <Award className="h-3.5 w-3.5 text-[#ffd43b]" />
            <span className="font-pixel text-[10px] tracking-wider text-[#fff3bf]">
              {isSelf ? 'PROFIL SAYA' : 'PROFIL SHINOBI'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-white/5 p-1 text-white/80 hover:bg-white/15"
            aria-label="Tutup profil"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-[82vh] overflow-y-auto p-3">
          {loading && (
            <div className="py-10 text-center text-xs text-[#d6c2ea]">Memuat profil...</div>
          )}

          {!loading && error && (
            <div className="rounded-lg border border-red-400/35 bg-red-950/40 px-3 py-4 text-center text-xs text-red-200">
              {error}
            </div>
          )}

          {!loading && data && (
            <div className="space-y-2">
              {/* Top hero card (wallpaper applies ONLY to this first box) */}
              <div
                className="relative overflow-hidden rounded-xl border bg-[#221238] p-2.5"
                style={{
                  borderColor:
                    wallpaper.id !== 'default'
                      ? `${wallpaper.borderColor}88`
                      : 'rgba(255,212,59,0.25)',
                }}
              >
                <ProfileWallpaperBackdrop wallpaper={wallpaper} />
                <div className="relative z-10 flex items-center gap-2.5">
                <div className="shrink-0">
                  <NinjaInspectPreview skinId={data.equippedSkin} />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-1">
                    <StyledNickname
                      name={data.username}
                      nickStyleId={data.equippedNickStyle}
                      isGameMaster={data.isGameMaster}
                      className="font-pixel text-[11px]"
                      wingClassName="h-3.5 w-4"
                    />
                  </div>
                  {(isSelf || isFriend) && (
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span
                        className={`inline-block h-2 w-2 rounded-full ${
                          online ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-slate-400'
                        }`}
                      />
                      <span className={online ? 'text-emerald-300' : 'text-[#b8a5cc]'}>
                        {online ? 'Online' : formatLastSeen(data.lastSeenAtMs, now, data.isOnline)}
                      </span>
                    </div>
                  )}
                  <TitleCrestBadge
                    trophies={data.trophies}
                    isGameMaster={data.isGameMaster}
                    specialTitle={data.specialTitle}
                    compact
                    showTrophies={!data.isGameMaster}
                  />
                  {skin && (
                    <div className="text-[10px] text-[#e5dbff]">
                      Skin:{' '}
                      <span className="font-semibold" style={{ color: skin.rarityColor }}>
                        {skin.name}
                      </span>
                      {skin.yearBadge && (
                        <span className="ml-1 rounded bg-[#ffd43b]/20 px-1 text-[9px] text-[#ffd43b]">
                          {skin.yearBadge}
                        </span>
                      )}
                    </div>
                  )}
                  {levelInfo && levelTier && (
                    <div className="pt-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                        <LevelBadge level={levelInfo.level} size="sm" />
                        {isSelf && (
                          <span
                            className="tabular-nums text-[9px] font-bold"
                            style={{ color: levelTier.accent }}
                          >
                            {levelInfo.isMax
                              ? 'EXP MAKS'
                              : `${levelInfo.currentExp.toLocaleString('id-ID')} / ${levelInfo.nextLevelExp.toLocaleString('id-ID')} EXP`}
                          </span>
                        )}
                      </div>
                      {isSelf && (
                        <div
                          className="h-2 w-full overflow-hidden rounded-sm bg-[#0f091b]"
                          style={{ border: `1px solid ${levelTier.borderStart}80` }}
                        >
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${levelInfo.progressPct}%`,
                              background: levelTier.barGradient,
                              boxShadow: `0 0 8px ${levelTier.glow}`,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
                </div>
              </div>

              {/* Account Created Date (Bio Shinobi controlled by GM bioEnabled toggle; GM Utama always ON) */}
              <div className="rounded-xl border border-white/15 bg-[#221238]/85 p-3 space-y-2">
                {(data.isGameMaster || bioEnabled) && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#d4a359]">
                        Bio Shinobi
                      </span>
                      {isSelf && !editingBio && (
                        <button
                          type="button"
                          onClick={() => {
                            setBioDraft(data.bio || '');
                            setBioNotice(null);
                            setEditingBio(true);
                          }}
                          className="cursor-pointer rounded border border-[#ffd43b]/40 bg-[#2f2045] px-2 py-0.5 text-[9px] font-bold text-[#ffd43b]"
                        >
                          Ubah Bio
                        </button>
                      )}
                    </div>

                    {editingBio ? (
                      <div className="space-y-1.5">
                        <textarea
                          rows={3}
                          maxLength={140}
                          value={bioDraft}
                          onChange={(e) => setBioDraft(e.target.value)}
                          placeholder="Tulis bio singkatmu (maks 140 karakter)..."
                          className="w-full resize-none rounded-lg border border-[#d4a359] bg-[#120920] px-2.5 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#ffd43b] focus:outline-none"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[9px] text-[#b8a5cc]">{bioDraft.length}/140</span>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingBio(false)}
                              className="cursor-pointer rounded bg-white/10 px-2.5 py-1 text-[10px] font-bold text-[#cbb6e2]"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              disabled={savingBio}
                              onClick={() => void handleSaveBio()}
                              className="cursor-pointer rounded bg-emerald-600 px-3 py-1 text-[10px] font-bold text-white disabled:opacity-50"
                            >
                              {savingBio ? 'Menyimpan...' : 'Simpan'}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-[#f1e9fa]">
                        {data.bio?.trim()
                          ? data.bio
                          : isSelf
                            ? 'Belum ada bio. Klik "Ubah Bio" untuk menambahkan!'
                            : 'Belum menambahkan bio.'}
                      </p>
                    )}

                    {bioNotice && (
                      <p
                        className={`text-[10px] font-semibold ${
                          bioNotice.type === 'ok' ? 'text-emerald-300' : 'text-red-300'
                        }`}
                      >
                        {bioNotice.text}
                      </p>
                    )}
                  </>
                )}

                <div
                  className={`flex items-center gap-1.5 text-[10px] text-[#cbb6e2] ${
                    data.isGameMaster || bioEnabled ? 'border-t border-white/10 pt-2' : ''
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5 text-[#ffd43b]" />
                  <span>Bergabung:</span>
                  <strong className="text-[#fff9db]">{formatJoinDate(data.createdAtMs)}</strong>
                </div>
              </div>

              {data.isGameMaster ? (
                <>
                  {/* Guild Info Only for GM */}
                  <div className="rounded-lg border border-[#63e6be]/30 bg-[#221238]/85 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] text-[#cbb6e2]">
                      <Shield className="h-3.5 w-3.5 text-[#63e6be]" />
                      <span>Guild</span>
                    </div>
                    <div className="mt-1 truncate text-xs font-bold text-[#96f2d7]">
                      {data.guildName || 'Belum Bergabung'}
                    </div>
                  </div>

                  {/* GM Social Media Links */}
                  <div className="rounded-xl border border-[#ffd43b]/35 bg-gradient-to-br from-[#2b1742] to-[#190e2b] p-3 space-y-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#ffe066]">
                      <Award className="h-3.5 w-3.5 text-[#ffd43b]" />
                      <span>Media Sosial GM</span>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      <a
                        href="https://www.instagram.com/pandurizkyprasistyo"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 rounded-lg border border-pink-400/25 bg-[#1a0f2e] px-2.5 py-2 transition hover:border-pink-400/60"
                      >
                        <span className="font-semibold text-pink-200">Instagram</span>
                        <span className="truncate font-bold text-[#fff3bf]">
                          @pandurizkyprasistyo
                        </span>
                      </a>
                      <a
                        href="https://www.tiktok.com/@justmyside"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 rounded-lg border border-cyan-400/25 bg-[#1a0f2e] px-2.5 py-2 transition hover:border-cyan-400/60"
                      >
                        <span className="font-semibold text-cyan-200">TikTok</span>
                        <span className="truncate font-bold text-[#fff3bf]">@justmyside</span>
                      </a>
                      <a
                        href="https://t.me/zkydev"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 rounded-lg border border-sky-400/25 bg-[#1a0f2e] px-2.5 py-2 transition hover:border-sky-400/60"
                      >
                        <span className="font-semibold text-sky-200">Telegram</span>
                        <span className="truncate font-bold text-[#fff3bf]">@zkydev</span>
                      </a>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Quick Stats Grid */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="rounded-lg border border-[#ffd43b]/20 bg-[#221238]/80 px-2.5 py-2">
                      <div className="flex items-center gap-1 text-[9.5px] text-[#cbb6e2]">
                        <Trophy className="h-3 w-3 text-[#ffd43b]" />
                        <span>Trofi Duel</span>
                      </div>
                      <div className="mt-0.5 font-pixel text-[11px] text-[#ffd43b]">
                        {data.trophies}
                      </div>
                    </div>

                    <div className="rounded-lg border border-[#63e6be]/20 bg-[#221238]/80 px-2.5 py-2">
                      <div className="flex items-center gap-1 text-[9.5px] text-[#cbb6e2]">
                        <Shield className="h-3 w-3 text-[#63e6be]" />
                        <span>Guild</span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] font-bold text-[#96f2d7]">
                        {data.guildName || 'Belum Bergabung'}
                      </div>
                    </div>

                    <div className="rounded-lg border border-[#ff8787]/20 bg-[#221238]/80 px-2.5 py-2">
                      <div className="flex items-center gap-1 text-[9.5px] text-[#cbb6e2]">
                        <Swords className="h-3 w-3 text-[#ff8787]" />
                        <span>Rekor Bayangan</span>
                      </div>
                      <div className="mt-0.5 font-pixel text-[10.5px] text-[#ffe3e3]">
                        {data.classicBestScore !== null && data.classicBestScore > 0
                          ? data.classicBestScore.toLocaleString('id-ID')
                          : '—'}
                      </div>
                      {data.classicBestScore !== null &&
                        data.classicBestScore > 0 &&
                        (data.classicBestHeight !== null || data.classicBestCombo !== null) && (
                          <div className="mt-0.5 text-[8.5px] text-[#cbb6e2]">
                            {[
                              data.classicBestHeight !== null && data.classicBestHeight > 0
                                ? `${data.classicBestHeight}m`
                                : null,
                              data.classicBestCombo !== null
                                ? `Kombo ${data.classicBestCombo}`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                    </div>

                    <div className="rounded-lg border border-[#74c0fc]/20 bg-[#221238]/80 px-2.5 py-2">
                      <div className="flex items-center gap-1 text-[9.5px] text-[#cbb6e2]">
                        <Timer className="h-3 w-3 text-[#74c0fc]" />
                        <span>Rekor Kilat</span>
                      </div>
                      <div className="mt-0.5 font-pixel text-[10.5px] text-[#d0ebff]">
                        {data.rushBestTimeMs !== null && data.rushBestTimeMs > 0
                          ? formatRaceTime(data.rushBestTimeMs)
                          : '—'}
                      </div>
                      {data.rushBestTimeMs !== null &&
                        data.rushBestTimeMs > 0 &&
                        data.rushBestCombo !== null && (
                          <div className="mt-0.5 text-[8.5px] text-[#a5d8ff]/90">
                            Kombo {data.rushBestCombo}
                          </div>
                        )}
                    </div>
                  </div>

                  {/* Season Top 10 History — Engraved 2-column plaques */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between px-0.5">
                      <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-[#d0bfff]">
                        <Award className="h-3 w-3 text-[#ffd43b]" />
                        <span>Prestasi Musiman Terbaik</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[9px] font-semibold text-[#b197fc]">
                        {data.topBestRank !== null &&
                          data.topClassicBestRank === null &&
                          data.topRushBestRank === null && (
                            <span className="rounded bg-[#ffd43b]/15 px-1.5 py-0.5 text-[#ffe066]">
                              Terbaik #{data.topBestRank}
                            </span>
                          )}
                        {data.top10Count > 0 && <span>{data.top10Count}× Top 10</span>}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <SeasonCrestCard
                        mode="classic"
                        rank={data.topClassicBestRank}
                        value={data.topClassicBestScore}
                        height={data.topClassicBestHeight}
                        bestCombo={data.topClassicBestCombo}
                        dateLabel={data.topClassicBestDate}
                      />
                      <SeasonCrestCard
                        mode="rush"
                        rank={data.topRushBestRank}
                        value={data.topRushBestTimeMs}
                        bestCombo={data.topRushBestCombo}
                        dateLabel={data.topRushBestDate}
                      />
                    </div>
                  </div>
                </>
              )}

              {isSelf && onOpenAccountSettings && (
                <button
                  type="button"
                  onClick={onOpenAccountSettings}
                  className="pixel-btn font-pixel flex w-full cursor-pointer items-center justify-center gap-2 bg-[#2a213d] py-2.5 text-[9px] text-[#ffe066]"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>KELOLA AKUN / GANTI ID</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
