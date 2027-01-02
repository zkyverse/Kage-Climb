import React, { useEffect, useState } from 'react';
import { BotConfig, pickDuelBot, rollDuelBotWait } from '../game/bots';
import { DUEL_SUMMIT_TARGET } from '../game/types';
import { PlayerProfile } from '../services/authService';
import {
  DuelRoomData,
  cancelDuelRoom,
  createDuelRoom,
  findOrCreateQuickDuel,
  joinDuelRoomByCode,
  subscribeDuelRoom,
} from '../services/gameCloudService';

interface DuelLobbyModalProps {
  profile: PlayerProfile | null;
  botConfig?: BotConfig | null;
  onRequireLogin: () => void;
  onOpenFriendChat: () => void;
  onEnterDuel: (room: DuelRoomData) => void;
  onClose: () => void;
}

export const DuelLobbyModal: React.FC<DuelLobbyModalProps> = ({
  profile,
  botConfig,
  onRequireLogin,
  onOpenFriendChat,
  onEnterDuel,
  onClose,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [waitingRoom, setWaitingRoom] = useState<DuelRoomData | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [searchSecondsLeft, setSearchSecondsLeft] = useState(20);

  // Listen for opponent joining while waiting in a room
  useEffect(() => {
    if (!waitingRoom) return;
    let entered = false;
    setSearchSecondsLeft(20);
    const unsub = subscribeDuelRoom(waitingRoom.roomId, (nextRoom) => {
      if (!nextRoom || entered) return;
      if (nextRoom.status === 'countdown' || nextRoom.status === 'playing') {
        entered = true;
        onEnterDuel(nextRoom);
      } else if (nextRoom.status === 'cancelled') {
        setWaitingRoom(null);
      }
    });

    // Real waiting humans ALWAYS connect immediately above via findOrCreateQuickDuel / subscribeDuelRoom.
    // If nobody joins yet and GM bots are ON, wait an unpredictable human-feeling duration (5-15s)
    // with an occasional "no match found" timeout so it feels like a real matchmaking queue!
    let botTimer: number | null = null;
    if (waitingRoom.isPublicMatchmaking && botConfig?.enabled && profile) {
      const waitPlan = rollDuelBotWait();
      botTimer = window.setTimeout(() => {
        if (entered) return;
        entered = true;
        const roomToCancel = waitingRoom.roomId;
        void cancelDuelRoom(roomToCancel).catch(() => undefined);

        if (waitPlan.outcome === 'timeout') {
          setWaitingRoom(null);
          setErrorMsg('Belum ada lawan ditemukan saat ini. Tutup lalu coba cari lagi!');
          return;
        }

        const bot = pickDuelBot(botConfig, profile.trophies || 0);
        const botRoom: DuelRoomData = {
          roomId: `BOT_${Date.now().toString(36).toUpperCase()}`,
          status: 'countdown',
          isPublicMatchmaking: true,
          seed: waitingRoom.seed,
          summitHeight: waitingRoom.summitHeight,
          hostUid: profile.uid,
          hostName: profile.username,
          guestUid: bot.uid,
          guestName: bot.username,
          winnerUid: null,
          startedAtMs: Date.now() + 3400,
          isBotMatch: true,
          botMeta: {
            skin: bot.skin,
            trophies: bot.trophies,
            skill: bot.duelSkill,
          },
        };
        onEnterDuel(botRoom);
      }, waitPlan.delayMs);
    }

    let countdownInterval: number | null = null;
    if (waitingRoom.isPublicMatchmaking) {
      const deadlineMs = Date.now() + 20_000;
      countdownInterval = window.setInterval(() => {
        if (entered) return;
        const left = Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000));
        setSearchSecondsLeft(left);
        if (left <= 0) {
          entered = true;
          if (botTimer !== null) window.clearTimeout(botTimer);
          void cancelDuelRoom(waitingRoom.roomId).catch(() => undefined);
          setWaitingRoom(null);
          setErrorMsg('Belum ada lawan ditemukan saat ini. Tutup lalu coba cari lagi!');
        }
      }, 250);
    }

    return () => {
      unsub();
      if (botTimer !== null) window.clearTimeout(botTimer);
      if (countdownInterval !== null) window.clearInterval(countdownInterval);
    };
  }, [waitingRoom, botConfig, profile, onEnterDuel]);

  const handleQuickMatch = async () => {
    if (!profile) {
      onRequireLogin();
      return;
    }
    setErrorMsg('');
    setBusy(true);
    try {
      const { room, joinedExisting } = await findOrCreateQuickDuel(
        profile.uid,
        profile.username,
        profile.equippedSkin ?? 'default'
      );
      if (joinedExisting || room.status === 'countdown' || room.status === 'playing') {
        onEnterDuel(room);
      } else {
        setWaitingRoom(room);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencari lawan.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async () => {
    if (!profile) {
      onRequireLogin();
      return;
    }
    setErrorMsg('');
    setBusy(true);
    try {
      const room = await createDuelRoom(
        profile.uid,
        profile.username,
        false,
        profile.equippedSkin ?? 'default'
      );
      setWaitingRoom(room);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireLogin();
      return;
    }
    if (!joinCode.trim()) {
      setErrorMsg('Masukkan kode room.');
      return;
    }
    setErrorMsg('');
    setBusy(true);
    try {
      const room = await joinDuelRoomByCode(
        joinCode,
        profile.uid,
        profile.username,
        profile.equippedSkin ?? 'default'
      );
      onEnterDuel(room);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk ke room.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelWaiting = async () => {
    if (!waitingRoom) return;
    await cancelDuelRoom(waitingRoom.roomId);
    setWaitingRoom(null);
  };

  const handleCopyCode = async () => {
    if (!waitingRoom) return;
    try {
      await navigator.clipboard.writeText(waitingRoom.roomId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0816]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="duel-lobby-title"
    >
      <div className="pixel-panel flex w-full max-w-md flex-col gap-4 p-5 sm:p-6">
        <div className="flex items-center justify-between border-b-2 border-[#3b242e] pb-3">
          <div>
            <h2 id="duel-lobby-title" className="font-pixel text-sm sm:text-base text-[#ffd43b]">
              RANK LIGA
            </h2>
            <p className="mt-1 text-xs text-[#cbb9d9]">
              Balapan ke {DUEL_SUMMIT_TARGET}m · Kena dahan pusing 1 detik
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (waitingRoom) void handleCancelWaiting();
              onClose();
            }}
            className="pixel-btn font-pixel cursor-pointer bg-[#2a213d] px-3 py-1.5 text-[10px] text-[#f8efd4]"
          >
            TUTUP
          </button>
        </div>

        {!profile ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <p className="text-sm font-semibold text-[#f8efd4]">
              Masuk terlebih dahulu untuk bermain Rank Liga online!
            </p>
            <button
              type="button"
              onClick={onRequireLogin}
              className="pixel-btn font-pixel cursor-pointer bg-[#d93829] px-6 py-3 text-xs text-[#fff9e6]"
            >
              MASUK / DAFTAR
            </button>
          </div>
        ) : waitingRoom ? (
          waitingRoom.isPublicMatchmaking ? (
            <div className="flex flex-col items-center gap-4 py-5 text-center">
              <p className="text-sm font-semibold text-[#f8efd4]">
                Mencari lawan Rank Liga...
              </p>
              <div className="flex h-24 w-24 flex-col items-center justify-center border-2 border-[#ffd43b] bg-[#160f24]">
                <span className="font-pixel text-3xl tabular-nums text-[#ffd43b]">
                  {searchSecondsLeft}
                </span>
                <span className="mt-1 text-[10px] font-bold uppercase text-[#cbb9d9]">
                  detik
                </span>
              </div>
              <div className="h-2 w-full max-w-[240px] overflow-hidden border border-[#d4a359] bg-[#160f24]">
                <div
                  className="h-full bg-[#ffd43b] transition-all duration-200"
                  style={{ width: `${Math.max(0, Math.min(100, (searchSecondsLeft / 20) * 100))}%` }}
                />
              </div>
              <p className="text-[11px] text-[#a795b8]">
                Menang +21 Trofi &amp; +3 Crystal · Kalah -11 Trofi
              </p>
              <button
                type="button"
                onClick={handleCancelWaiting}
                className="cursor-pointer text-xs font-semibold text-[#ff8787] underline underline-offset-4"
              >
                Batalkan &amp; kembali
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 py-4 text-center">
              <p className="text-sm font-semibold text-[#f8efd4]">
                Menunggu teman bergabung ke room:
              </p>
              <span className="border border-[#69db7c]/60 bg-[#162d24] px-2.5 py-0.5 text-[10px] font-bold text-[#8ce99a]">
                Duel Sahabat · Tanpa Trofi · +EXP
              </span>
              <div className="flex items-center gap-2 border-2 border-[#d4a359] bg-[#160f24] px-5 py-3">
                <span className="font-pixel text-2xl tracking-[0.22em] text-[#ffd43b]">
                  {waitingRoom.roomId}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="pixel-btn cursor-pointer bg-[#2a213d] px-4 py-2 text-xs font-bold text-[#ffe066]"
                >
                  {copied ? 'Kode disalin!' : 'Salin Kode Room'}
                </button>
                <button
                  type="button"
                  onClick={onOpenFriendChat}
                  className="pixel-btn cursor-pointer bg-[#2e1e47] px-4 py-2 text-xs font-bold text-[#e5dbff]"
                >
                  Chat Teman
                </button>
              </div>
              <button
                type="button"
                onClick={handleCancelWaiting}
                className="cursor-pointer text-xs font-semibold text-[#ff8787] underline underline-offset-4"
              >
                Batalkan &amp; kembali
              </button>
            </div>
          )
        ) : (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleQuickMatch}
              className="pixel-btn font-pixel w-full cursor-pointer bg-[#d93829] py-3.5 text-xs text-[#fff9e6]"
            >
              {busy ? 'MENCARI...' : 'CARI LAWAN (RANK LIGA)'}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleCreateRoom}
              className="pixel-btn font-pixel w-full cursor-pointer bg-[#2b8a3e] py-3 text-xs text-white"
            >
              BUAT ROOM (TANPA TROFI)
            </button>

            <div className="flex items-center gap-2 text-[11px] text-[#a795b8]">
              <span className="h-px flex-1 bg-[#3b242e]" />
              <span>atau gabung room teman</span>
              <span className="h-px flex-1 bg-[#3b242e]" />
            </div>

            <form onSubmit={handleJoinRoom} className="flex gap-2">
              <input
                type="text"
                maxLength={10}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="KODE ROOM"
                className="font-pixel flex-1 border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-xs uppercase tracking-widest text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="pixel-btn font-pixel cursor-pointer bg-[#2a213d] px-4 py-2 text-[10px] text-[#ffd43b]"
              >
                GABUNG
              </button>
            </form>

            <button
              type="button"
              onClick={onOpenFriendChat}
              className="pixel-btn font-pixel w-full cursor-pointer bg-[#2e1e47] py-2.5 text-[10px] text-[#e5dbff]"
            >
              CHAT TEMAN (KIRIM / MINTA KODE)
            </button>

            {errorMsg && <p className="text-xs font-semibold text-[#ff8787]">{errorMsg}</p>}
          </div>
        )}
      </div>
    </div>
  );
};
