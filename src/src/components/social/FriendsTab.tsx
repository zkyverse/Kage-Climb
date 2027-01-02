import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getBotOnlineCount } from '../../game/bots';
import { GlobalEventsConfig } from '../../game/events';
import {
  PresenceEntry,
  computeChatTimestampVisibility,
  formatChatTime,
  formatDuelInviteText,
  formatLastSeen,
  isPlayerOnline,
  isSameSenderAsPrevious,
  parseDuelInviteText,
} from '../../game/guild';
import { PlayerProfile } from '../../services/authService';
import {
  DuelRoomData,
  cancelDuelRoom,
  createDuelRoom,
  declineDuelRoom,
  joinDuelRoomByCode,
  subscribeDuelRoom,
} from '../../services/gameCloudService';
import {
  ChatMessageItem,
  FriendRequestItem,
  FriendshipItem,
  markChatReadNow,
  removeFriendship,
  respondFriendRequest,
  sendFriendMessage,
  sendFriendRequestByNinjaId,
  subscribeFriendMessages,
  subscribeFriendships,
  subscribeIncomingFriendRequests,
  subscribePresenceMap,
} from '../../services/socialService';
import { StyledNickname } from '../StyledNickname';

const DECLINED_INVITES_KEY_PREFIX = 'kage_declined_invites_v1_';

function loadDeclinedInviteIds(uid: string): Record<string, boolean> {
  if (!uid) return {};
  try {
    const raw = window.localStorage.getItem(`${DECLINED_INVITES_KEY_PREFIX}${uid}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return {};
    const map: Record<string, boolean> = {};
    for (const id of parsed) {
      if (typeof id === 'string' && id) map[id] = true;
    }
    return map;
  } catch {
    return {};
  }
}

function saveDeclinedInviteIds(uid: string, map: Record<string, boolean>): void {
  if (!uid) return;
  try {
    const ids = Object.keys(map).filter((k) => map[k]).slice(-80);
    window.localStorage.setItem(`${DECLINED_INVITES_KEY_PREFIX}${uid}`, JSON.stringify(ids));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

interface FriendDuelInviteCardProps {
  roomId: string;
  mine: boolean;
  profile: PlayerProfile;
  friendName: string;
  declined: boolean;
  onDeclineLocal: () => void;
  onEnterDuel?: (room: DuelRoomData) => void;
}

const FriendDuelInviteCard: React.FC<FriendDuelInviteCardProps> = ({
  roomId,
  mine,
  profile,
  friendName,
  declined,
  onDeclineLocal,
  onEnterDuel,
}) => {
  const [room, setRoom] = useState<DuelRoomData | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionErr, setActionErr] = useState('');
  const autoEnteredRef = useRef(false);
  const sawWaitingRef = useRef(false);

  useEffect(() => {
    const unsub = subscribeDuelRoom(roomId, (next) => {
      setLoaded(true);
      setRoom(next);
      if (next?.status === 'waiting') {
        sawWaitingRef.current = true;
      }
      if (
        next &&
        (next.status === 'countdown' || next.status === 'playing') &&
        sawWaitingRef.current &&
        !autoEnteredRef.current &&
        (next.hostUid === profile.uid || next.guestUid === profile.uid) &&
        onEnterDuel
      ) {
        autoEnteredRef.current = true;
        onEnterDuel(next);
      }
    });
    return unsub;
  }, [roomId, profile.uid, onEnterDuel]);

  const handleCancel = async () => {
    setActionErr('');
    setActionBusy(true);
    try {
      await cancelDuelRoom(roomId);
    } catch {
      setActionErr('Gagal membatalkan tantangan.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAccept = async () => {
    setActionErr('');
    setActionBusy(true);
    try {
      const joined = await joinDuelRoomByCode(
        roomId,
        profile.uid,
        profile.username,
        profile.equippedSkin ?? 'default'
      );
      autoEnteredRef.current = true;
      onEnterDuel?.(joined);
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Tantangan sudah tidak aktif.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDecline = async () => {
    setActionErr('');
    setActionBusy(true);
    onDeclineLocal();
    try {
      await declineDuelRoom(roomId, profile.uid);
    } finally {
      setActionBusy(false);
    }
  };

  const isDeclined = declined || Boolean(room?.declinedByUid);
  const isWaiting = room?.status === 'waiting' && !isDeclined;
  const isActive = room && (room.status === 'countdown' || room.status === 'playing');
  const isFinished = room?.status === 'finished';
  const isCancelled = !loaded ? false : !room || room.status === 'cancelled' || isDeclined;

  return (
    <div
      className={`w-full max-w-[260px] border-2 px-3 py-2.5 text-left ${
        isWaiting
          ? 'border-[#ffd43b] bg-[#2a1d36]'
          : isActive
            ? 'border-[#69db7c] bg-[#162d24]'
            : 'border-[#3f3159] bg-[#1c142b]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-pixel text-[9px] text-[#ffd43b]">⚔️ DUEL SAHABAT</span>
        <span className="text-[9px] font-bold text-[#9be9a8]">Tanpa Trofi · +EXP</span>
      </div>
      <p className="mt-1 text-[11px] font-semibold text-[#f8efd4]">
        {mine ? `Kamu menantang ${friendName}` : `${friendName} menantangmu duel!`}
      </p>

      {!loaded ? (
        <p className="mt-1.5 text-[10px] text-[#b8a5cc]">Memuat status tantangan...</p>
      ) : isWaiting ? (
        <div className="mt-2 flex flex-col gap-1.5">
          {mine ? (
            <>
              <span className="text-[10px] text-[#ffe066]">Menunggu {friendName} menerima...</span>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleCancel()}
                className="pixel-btn font-pixel w-full cursor-pointer bg-[#5c222e] py-1.5 text-[9px] text-[#ffc9c9]"
              >
                {actionBusy ? '...' : 'BATALKAN TANTANGAN'}
              </button>
            </>
          ) : (
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleAccept()}
                className="pixel-btn font-pixel flex-1 cursor-pointer bg-[#2b8a3e] py-1.5 text-[9px] text-white"
              >
                {actionBusy ? '...' : 'TERIMA & MAIN'}
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleDecline()}
                className="cursor-pointer border border-[#5c222e] bg-[#2a1622] px-2.5 py-1.5 text-[10px] font-bold text-[#ff8787]"
              >
                TOLAK
              </button>
            </div>
          )}
        </div>
      ) : isActive && room ? (
        <div className="mt-2 flex flex-col gap-1.5">
          <span className="text-[10px] font-bold text-[#8ce99a]">Pertandingan dimulai!</span>
          <button
            type="button"
            onClick={() => onEnterDuel?.(room)}
            className="pixel-btn font-pixel w-full cursor-pointer bg-[#2b8a3e] py-1.5 text-[9px] text-white"
          >
            MASUK ARENA
          </button>
        </div>
      ) : isFinished ? (
        <p className="mt-1.5 text-[10px] font-semibold text-[#a795b8]">Duel selesai.</p>
      ) : isCancelled ? (
        <p className="mt-1.5 text-[10px] font-semibold text-[#ff8787]">
          {isDeclined ? 'Tantangan ditolak.' : 'Tantangan dibatalkan.'}
        </p>
      ) : null}

      {actionErr && <p className="mt-1 text-[10px] font-semibold text-[#ff8787]">{actionErr}</p>}
    </div>
  );
};

interface FriendsTabProps {
  profile: PlayerProfile;
  eventsConfig?: GlobalEventsConfig;
  unreadByPair?: Record<string, number>;
  initialFriendUid?: string | null;
  onInitialFriendHandled?: () => void;
  onStartFriendDuel?: (room: DuelRoomData, friendUid?: string) => void;
  onInspectPlayer?: (target: { uid?: string; ninjaId?: string }) => void;
}

export const FriendsTab: React.FC<FriendsTabProps> = ({
  profile,
  eventsConfig,
  unreadByPair = {},
  initialFriendUid = null,
  onInitialFriendHandled,
  onStartFriendDuel,
  onInspectPlayer,
}) => {
  const [targetId, setTargetId] = useState('');
  const [requests, setRequests] = useState<FriendRequestItem[]>([]);
  const [friends, setFriends] = useState<FriendshipItem[]>([]);
  const [activeFriend, setActiveFriend] = useState<FriendshipItem | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [challengeBusy, setChallengeBusy] = useState(false);
  const [declinedInviteIds, setDeclinedInviteIds] = useState<Record<string, boolean>>(() =>
    loadDeclinedInviteIds(profile.uid)
  );
  const [infoMsg, setInfoMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [presenceMap, setPresenceMap] = useState<Record<string, PresenceEntry>>({});
  const [totalPlayers, setTotalPlayers] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const endRef = useRef<HTMLDivElement | null>(null);
  const autoOpenedFriendRef = useRef<string | null>(null);

  useEffect(() => {
    setDeclinedInviteIds(loadDeclinedInviteIds(profile.uid));
  }, [profile.uid]);

  useEffect(() => {
    if (!initialFriendUid) {
      autoOpenedFriendRef.current = null;
      return;
    }
    if (autoOpenedFriendRef.current === initialFriendUid) return;
    const match = friends.find((f) => f.friendUid === initialFriendUid);
    if (match) {
      autoOpenedFriendRef.current = initialFriendUid;
      setActiveFriend(match);
      onInitialFriendHandled?.();
    }
  }, [initialFriendUid, friends, onInitialFriendHandled]);

  useEffect(() => {
    const unsubReq = subscribeIncomingFriendRequests(profile.uid, setRequests);
    const unsubFriends = subscribeFriendships(profile.uid, (list) => {
      setFriends(list);
      setActiveFriend((prev) =>
        prev ? list.find((f) => f.pairId === prev.pairId) || null : null
      );
    });
    const unsubPresence = subscribePresenceMap((map, total) => {
      setPresenceMap(map);
      setTotalPlayers(total);
    });
    const ticker = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => {
      unsubReq();
      unsubFriends();
      unsubPresence();
      window.clearInterval(ticker);
    };
  }, [profile.uid]);

  const realOnlineCount = useMemo(() => {
    let count = 0;
    for (const entry of Object.values(presenceMap)) {
      if (isPlayerOnline(entry.lastSeenAtMs, nowMs, entry.isOnline)) count++;
    }
    return Math.max(1, count); // Current viewer is online
  }, [presenceMap, nowMs]);

  const botOnlineCount = useMemo(
    () => getBotOnlineCount(eventsConfig?.botConfig, nowMs),
    [eventsConfig?.botConfig, nowMs]
  );

  // GM Utama always sees exact real online count; other accounts see lively real + bot count
  const displayedOnlineCount = profile.isGameMaster
    ? realOnlineCount
    : realOnlineCount + botOnlineCount;
  const totalCountDisplay = Math.max(totalPlayers, realOnlineCount);

  useEffect(() => {
    if (!activeFriend) {
      setMessages([]);
      return;
    }
    markChatReadNow(profile.uid, `dm_${activeFriend.pairId}`);
    const unsub = subscribeFriendMessages(activeFriend.pairId, (msgs) => {
      setMessages(msgs);
      const latestMs = msgs.length > 0 ? msgs[msgs.length - 1].createdAtMs : Date.now();
      markChatReadNow(profile.uid, `dm_${activeFriend.pairId}`, latestMs);
    });
    return unsub;
  }, [activeFriend, profile.uid]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!targetId.trim()) return;
    setBusy(true);
    try {
      const sentTo = await sendFriendRequestByNinjaId(profile, targetId);
      setTargetId('');
      setInfoMsg(`Permintaan teman terkirim ke ${sentTo}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim permintaan.');
    } finally {
      setBusy(false);
    }
  };

  const handleRespond = async (req: FriendRequestItem, accept: boolean) => {
    setErrorMsg('');
    setInfoMsg('');
    try {
      await respondFriendRequest(req, profile, accept);
      setInfoMsg(accept ? `${req.fromName} sekarang menjadi temanmu!` : 'Permintaan ditolak.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses permintaan.');
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFriend || !draft.trim()) return;
    const text = draft;
    setDraft('');
    try {
      await sendFriendMessage(activeFriend.pairId, profile, text);
    } catch {
      setErrorMsg('Gagal mengirim pesan.');
    }
  };

  const handleSendChallenge = async () => {
    if (!activeFriend || challengeBusy) return;
    setErrorMsg('');
    setChallengeBusy(true);
    try {
      const room = await createDuelRoom(
        profile.uid,
        profile.username,
        false,
        profile.equippedSkin ?? 'default'
      );
      await sendFriendMessage(activeFriend.pairId, profile, formatDuelInviteText(room.roomId));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim tantangan duel.');
    } finally {
      setChallengeBusy(false);
    }
  };

  if (activeFriend) {
    const friendEntry = presenceMap[activeFriend.friendUid];
    const friendOnline = isPlayerOnline(
      friendEntry?.lastSeenAtMs,
      nowMs,
      friendEntry?.isOnline
    );
    const friendStatusText = formatLastSeen(
      friendEntry?.lastSeenAtMs,
      nowMs,
      friendEntry?.isOnline
    );

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-[#3b242e] pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setActiveFriend(null)}
              className="pixel-btn font-pixel cursor-pointer bg-[#2a213d] px-2.5 py-1.5 text-[9px] text-[#f8efd4]"
            >
              ←
            </button>
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => onInspectPlayer?.({ uid: activeFriend.friendUid })}
                className="truncate font-pixel text-[11px] text-[#ffd43b] hover:underline cursor-pointer"
              >
                {activeFriend.friendName}
              </button>
              <div
                className={`mt-0.5 flex items-center gap-1 text-[10px] font-semibold ${
                  friendOnline ? 'text-[#69db7c]' : 'text-[#a795b8]'
                }`}
              >
                <span
                  className={`inline-block h-1.5 w-1.5 rounded-full ${
                    friendOnline ? 'bg-[#69db7c]' : 'bg-[#6c6278]'
                  }`}
                />
                <span>{friendStatusText}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={challengeBusy}
            onClick={() => void handleSendChallenge()}
            className="pixel-btn font-pixel shrink-0 cursor-pointer bg-[#2b8a3e] px-2.5 py-1.5 text-[9px] text-white whitespace-nowrap"
          >
            {challengeBusy ? '...' : '⚔ TANTANG'}
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-2 border-[#3b242e] bg-[#140e21] p-2.5">
          {messages.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#9c8ab0]">
              Belum ada pesan. Mulai sapa {activeFriend.friendName}!
            </p>
          ) : (
            <div className="flex flex-col">
              {(() => {
                const showTimestampFlags = computeChatTimestampVisibility(messages);
                return messages.map((m, idx) => {
                  const mine = m.senderUid === profile.uid;
                  const showTime = showTimestampFlags[idx];
                  const sameAsPrev = !showTime && isSameSenderAsPrevious(messages, idx);
                  const inviteRoomId = parseDuelInviteText(m.text);
                  const timeLabel = showTime ? formatChatTime(m.createdAtMs, nowMs) : '';
                  return (
                    <React.Fragment key={m.id}>
                      {timeLabel && (
                        <div
                          className={`flex justify-center ${idx === 0 ? 'mb-1.5' : 'my-2.5'}`}
                        >
                          <span className="border border-[#3b242e] bg-[#1e1530] px-2 py-0.5 text-[9px] font-semibold text-[#b8a5cc] tabular-nums">
                            {timeLabel}
                          </span>
                        </div>
                      )}
                      <div
                        className={`flex flex-col ${mine ? 'items-end' : 'items-start'} ${
                          idx === 0 || showTime ? '' : sameAsPrev ? 'mt-0.5' : 'mt-2.5'
                        }`}
                      >
                        {!sameAsPrev && (
                          <span className="mb-0.5 text-[10px] font-semibold text-[#b8a5cc]">
                            {mine ? (
                              'Kamu'
                            ) : (
                              <StyledNickname
                                name={m.senderName}
                                nickStyleId={m.senderNickStyle}
                                isGameMaster={Boolean(m.senderIsGameMaster)}
                                className="font-semibold"
                                wingClassName="h-3 w-3"
                              />
                            )}
                          </span>
                        )}
                        {inviteRoomId ? (
                          <FriendDuelInviteCard
                            roomId={inviteRoomId}
                            mine={mine}
                            profile={profile}
                            friendName={activeFriend.friendName}
                            declined={Boolean(declinedInviteIds[inviteRoomId])}
                            onDeclineLocal={() => {
                              setDeclinedInviteIds((prev) => {
                                const next = { ...prev, [inviteRoomId]: true };
                                saveDeclinedInviteIds(profile.uid, next);
                                return next;
                              });
                            }}
                            onEnterDuel={
                              onStartFriendDuel
                                ? (room) => onStartFriendDuel(room, activeFriend.friendUid)
                                : undefined
                            }
                          />
                        ) : (
                          <div
                            className={`max-w-[82%] break-words px-2.5 py-1.5 text-xs ${
                              mine
                                ? 'border border-[#d4a359] bg-[#4a2634] text-[#fff9e6]'
                                : 'border border-[#3f3159] bg-[#241a38] text-[#f1e9fa]'
                            }`}
                          >
                            {m.text}
                          </div>
                        )}
                      </div>
                    </React.Fragment>
                  );
                });
              })()}
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form onSubmit={handleSendChat} className="flex shrink-0 gap-2 pt-0.5">
          <input
            type="text"
            maxLength={300}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Tulis pesan..."
            className="min-w-0 flex-1 border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-xs text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
          />
          <button
            type="submit"
            className="pixel-btn font-pixel cursor-pointer bg-[#d93829] px-3 py-2 text-[9px] text-white shrink-0"
          >
            KIRIM
          </button>
        </form>
        {errorMsg && <p className="shrink-0 text-xs font-semibold text-[#ff8787]">{errorMsg}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-3 overflow-y-auto pr-0.5">
      {/* Add friend form */}
      <form onSubmit={handleAddFriend} className="flex gap-2">
        <input
          type="text"
          maxLength={16}
          value={targetId}
          onChange={(e) => {
            setTargetId(e.target.value);
            if (errorMsg) setErrorMsg('');
          }}
          placeholder="Cari ID Ninja teman..."
          className="min-w-0 flex-1 border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-xs text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy}
          className="pixel-btn font-pixel cursor-pointer bg-[#2b8a3e] px-3 py-2 text-[9px] text-white whitespace-nowrap shrink-0"
        >
          {busy ? '...' : 'TAMBAH'}
        </button>
      </form>

      {infoMsg && <p className="text-xs font-semibold text-[#8ce99a]">{infoMsg}</p>}
      {errorMsg && <p className="text-xs font-semibold text-[#ff8787]">{errorMsg}</p>}

      {/* Incoming friend requests */}
      {requests.length > 0 && (
        <div className="flex flex-col gap-1.5 border-2 border-[#d4a359]/60 bg-[#231738] p-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#ffd43b]">
            Permintaan Masuk ({requests.length})
          </div>
          {requests.map((req) => (
            <div key={req.reqId} className="flex items-center justify-between gap-2 bg-[#160f24] px-2.5 py-2">
              <span className="truncate text-xs font-bold text-[#fff9e6]">{req.fromName}</span>
              <div className="flex gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleRespond(req, true)}
                  className="cursor-pointer bg-[#2b8a3e] px-2.5 py-1 text-[10px] font-bold text-white"
                >
                  TERIMA
                </button>
                <button
                  type="button"
                  onClick={() => void handleRespond(req, false)}
                  className="cursor-pointer bg-[#5c222e] px-2 py-1 text-[10px] font-bold text-[#ffc9c9]"
                >
                  TOLAK
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Friends list */}
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5 border border-[#3b242e] bg-[#160f24] px-2.5 py-1.5 text-[10px] font-bold">
          <span className="flex items-center gap-1.5 text-[#69db7c]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#69db7c]" />
            Kage Online: {displayedOnlineCount}
            {profile.isGameMaster && botOnlineCount > 0 && (
              <span className="text-[9px] font-normal text-[#74c0fc]">
                (Asli · Bot +{botOnlineCount})
              </span>
            )}
          </span>
          {profile.isGameMaster && (
            <span className="text-[#ffd43b]">
              Total Ninja: {totalCountDisplay}
            </span>
          )}
        </div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-[#d4a359]">
          Daftar Teman ({friends.length})
        </div>
        {friends.length === 0 ? (
          <div className="border-2 border-[#3b242e] bg-[#160f24]/80 py-6 px-3 text-center text-xs text-[#a795b8]">
            Belum ada teman. Tambahkan ninja lain menggunakan ID Ninja mereka!
          </div>
        ) : (
          friends.map((f) => {
            const entry = presenceMap[f.friendUid];
            const online = isPlayerOnline(entry?.lastSeenAtMs, nowMs, entry?.isOnline);
            const statusText = formatLastSeen(entry?.lastSeenAtMs, nowMs, entry?.isOnline);
            const unread = unreadByPair[f.pairId] || 0;
            return (
              <div
                key={f.pairId}
                className="flex items-center justify-between gap-2 border-2 border-[#3b242e] bg-[#181124] px-3 py-2"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onInspectPlayer?.({ uid: f.friendUid })}
                    className="truncate text-xs font-bold text-[#fff9e6] hover:text-[#ffd43b] hover:underline cursor-pointer text-left"
                  >
                    {f.friendName}
                  </button>
                  <div
                    className={`mt-0.5 flex items-center gap-1 text-[10px] font-semibold ${
                      online ? 'text-[#69db7c]' : 'text-[#a795b8]'
                    }`}
                  >
                    <span
                      className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
                        online ? 'bg-[#69db7c]' : 'bg-[#6c6278]'
                      }`}
                    />
                    <span className="truncate">{statusText}</span>
                  </div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveFriend(f)}
                    className="pixel-btn relative cursor-pointer bg-[#d93829] px-2.5 py-1 text-[10px] font-bold text-white"
                  >
                    CHAT
                    {unread > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex min-w-[16px] items-center justify-center rounded-full border border-[#1a0b24] bg-[#ffd43b] px-1 text-[8px] font-extrabold text-[#1a0b24]">
                        {unread > 9 ? '9+' : unread}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeFriendship(f.pairId)}
                    className="cursor-pointer border border-[#5c222e] bg-[#2a1622] px-2 py-1 text-[10px] font-semibold text-[#ff8787]"
                  >
                    HAPUS
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
