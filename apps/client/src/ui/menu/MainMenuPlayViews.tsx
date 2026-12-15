import { useMemo, useState, type FormEvent } from "react";
import type { PublicRoomListing } from "@hgw/shared";
import { playSfxCue } from "../../audio/soundEngine.js";
import type { RecentRoomSession } from "../../net/roomClient.js";
import {
  CreateRoomIcon,
  GrailCupIcon,
  IgwBackButton,
  IgwLaurelTitle,
  IgwOrnateFrame,
  IgwTitleLogo,
  JoinLinkIcon,
  ReconnectArrowsIcon,
} from "../MainMenuBackdrop.js";

export type PlayHubMode = "create" | "join" | "reconnect";

export interface PlayHubViewProps {
  onBack: () => void;
  onSelectMode: (mode: PlayHubMode) => void;
}

export interface CreateRoomViewProps {
  roomName: string;
  setRoomName: (value: string) => void;
  roomCode: string;
  setRoomCode: (value: string) => void;
  onGenerateCode: () => void;
  isPublic: boolean;
  setIsPublic: (value: boolean) => void;
  onBack: () => void;
  onSubmit: (e: FormEvent) => void;
  isConnecting: boolean;
  error: string | null;
}

export interface UnifiedJoinRoomViewProps {
  roomCode: string;
  setRoomCode: (value: string) => void;
  publicRooms: PublicRoomListing[];
  loadingRooms: boolean;
  onRefreshRooms: () => void;
  onJoinByCode: (e: FormEvent) => void;
  onJoinPublicRoom: (listing: PublicRoomListing) => void;
  onBack: () => void;
  isConnecting: boolean;
  error: string | null;
}

export interface ReconnectViewProps {
  recentSessions: RecentRoomSession[];
  onRemoveRecentSession: (roomCode: string, reconnectToken: string) => void;
  onResumeSession: (session: RecentRoomSession) => void;
  roomCode: string;
  setRoomCode: (value: string) => void;
  token: string;
  setToken: (value: string) => void;
  onManualReconnect: (e: FormEvent) => void;
  onBack: () => void;
  isConnecting: boolean;
  error: string | null;
}

type RoomFilterMode = "all" | "open" | "seven";
type RoomSortMode = "newest" | "most" | "fewest";

const PUBLIC_ROOMS_PAGE_SIZE = 5;

function GoldDivider() {
  return (
    <div className="my-5 flex items-center gap-3">
      <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#d4af6a]/50 to-[#d4af6a]/20" />
      <span className="h-2 w-2 rotate-45 border border-[#f6d77d]/80 bg-rose-700/75 shadow-[0_0_8px_rgba(246,215,125,0.45)]" />
      <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-[#d4af6a]/50 to-[#d4af6a]/20" />
    </div>
  );
}

function ErrorNotice({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="rounded-lg border border-rose-500/60 bg-rose-950/65 px-4 py-2.5 text-xs font-medium text-rose-200 shadow-[0_0_16px_rgba(225,29,72,0.25)]"
    >
      {error}
    </div>
  );
}

function SignalBars({ updatedAt }: { updatedAt: number }) {
  const ageMs = Math.max(0, Date.now() - updatedAt);
  const strength = ageMs < 30_000 ? 4 : ageMs < 90_000 ? 3 : 2;
  const barColor = strength >= 4 ? "bg-emerald-400" : strength === 3 ? "bg-amber-400" : "bg-rose-400";

  return (
    <div className="inline-flex items-end gap-0.5" title="Room signal freshness">
      {[1, 2, 3, 4].map((level) => (
        <span
          key={level}
          className={`w-1 rounded-xs ${level <= strength ? barColor : "bg-[#d4af6a]/20"}`}
          style={{ height: `${level * 3 + 3}px` }}
        />
      ))}
    </div>
  );
}

function formatSavedTime(savedAt: number): string {
  try {
    return new Date(savedAt).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "Saved recently";
  }
}

export function PlayHubView({ onBack, onSelectMode }: PlayHubViewProps) {
  const cards: Array<{
    mode: PlayHubMode;
    title: string;
    subtitle: string;
    badge: string;
    featured?: boolean;
    Icon: typeof CreateRoomIcon;
  }> = [
    {
      mode: "create",
      title: "CREATE ROOM",
      subtitle: "Host a new 7-Slot Grail War lobby and configure room visibility.",
      badge: "HOST RITUAL",
      featured: true,
      Icon: CreateRoomIcon,
    },
    {
      mode: "join",
      title: "JOIN ROOM",
      subtitle: "Enter a room code directly or browse active public Grail Wars.",
      badge: "CODE & PUBLIC",
      Icon: JoinLinkIcon,
    },
    {
      mode: "reconnect",
      title: "RECONNECT",
      subtitle: "Resume a saved browser session or reclaim a slot via token.",
      badge: "RESUME SLOT",
      Icon: ReconnectArrowsIcon,
    },
  ];

  return (
    <div className="igw-view-enter mx-auto flex h-full w-full max-w-5xl flex-col px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex items-center justify-between">
        <IgwBackButton onClick={onBack} />
        <IgwTitleLogo compact />
      </div>

      <div className="mt-4 flex flex-col items-center">
        <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full border border-[#f6d77d]/65 bg-gradient-to-b from-[#33131d]/90 to-[#0e1326]/95 text-[#f6d77d] shadow-[0_0_24px_rgba(245,196,104,0.3)]">
          <GrailCupIcon className="h-6 w-6" />
        </div>
        <IgwLaurelTitle title="PLAY" subtitle="Choose how you enter the Fifth Holy Grail War" />
      </div>

      <div className="my-auto grid grid-cols-1 gap-5 pt-6 sm:grid-cols-3 sm:gap-6">
        {cards.map(({ mode, title, subtitle, badge, featured, Icon }) => (
          <button
            key={mode}
            type="button"
            onClick={() => {
              playSfxCue("ui_click");
              onSelectMode(mode);
            }}
            className={`${
              featured ? "igw-emblem-card-featured" : "igw-emblem-card"
            } group flex min-h-[230px] cursor-pointer flex-col items-center justify-between rounded-xl p-6 text-center sm:aspect-square`}
          >
            <span className="rounded-full border border-[#d4af6a]/45 bg-[#090c1a]/80 px-3 py-0.5 text-[10px] font-semibold tracking-[0.22em] text-[#e8cf91] uppercase">
              {badge}
            </span>

            <div className="flex flex-col items-center gap-3">
              <div
                className={`flex h-16 w-16 items-center justify-center rounded-full border transition duration-200 group-hover:scale-105 ${
                  featured
                    ? "border-[#f6d77d]/75 bg-gradient-to-b from-rose-900/70 to-[#180d18]/90 text-[#ffe69d] shadow-[0_0_24px_rgba(225,29,72,0.42)]"
                    : "border-[#d4af6a]/50 bg-[#10162d]/90 text-[#f2cf7e] shadow-[0_0_18px_rgba(212,175,106,0.2)]"
                }`}
              >
                <Icon className="h-8 w-8" />
              </div>

              <h3 className="font-fate-serif text-lg font-bold tracking-[0.16em] text-[#f7e2aa] uppercase group-hover:text-[#fff3cc]">
                {title}
              </h3>
            </div>

            <p className="text-xs leading-relaxed text-[#cfc3a3]/85">{subtitle}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

export function CreateRoomView({
  roomName,
  setRoomName,
  roomCode,
  setRoomCode,
  onGenerateCode,
  isPublic,
  setIsPublic,
  onBack,
  onSubmit,
  isConnecting,
  error,
}: CreateRoomViewProps) {
  return (
    <div className="igw-view-enter mx-auto flex h-full w-full max-w-5xl flex-col px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <IgwBackButton onClick={onBack} />
        <IgwLaurelTitle title="CREATE ROOM" />
        <div className="hidden sm:block">
          <IgwTitleLogo compact />
        </div>
      </div>

      <div className="my-auto pt-5">
        <IgwOrnateFrame className="p-5 sm:p-7">
          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
            {/* Left Arched Scenic Preview */}
            <div className="lg:col-span-5">
              <div className="relative flex h-full min-h-[240px] flex-col justify-end overflow-hidden rounded-t-[999px] rounded-b-xl border border-[#d4af6a]/50 bg-[#070a14] shadow-[inset_0_0_32px_rgba(0,0,0,0.85)]">
                <img
                  src="/assets/main-menu-bg.jpg"
                  alt="Fuyuki War Chamber"
                  className="absolute inset-0 h-full w-full object-cover object-center opacity-70"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070914] via-[#070914]/55 to-rose-950/25" />
                <div className="relative z-10 p-5 text-center">
                  <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#f6d77d]/50 bg-[#0b0f20]/85 px-3 py-0.5 text-[10px] font-semibold tracking-[0.2em] text-[#f6d77d] uppercase">
                    <span>7-Slot Ritual</span>
                  </div>
                  <div className="font-fate-serif truncate text-base font-bold tracking-[0.12em] text-[#fff1c7] uppercase">
                    {roomName.trim() || "Fuyuki Grail War"}
                  </div>
                  <div className="mt-1 font-mono text-xs tracking-[0.18em] text-[#d4af6a]">
                    {roomCode.trim() || "CODE PENDING"} · {isPublic ? "PUBLIC" : "PRIVATE"}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Form */}
            <form onSubmit={onSubmit} className="flex flex-col justify-between gap-4 lg:col-span-7">
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="igw-create-room-name"
                    className="mb-1.5 block text-xs font-semibold tracking-[0.16em] text-[#e7d4a5] uppercase"
                  >
                    Room Name
                  </label>
                  <input
                    id="igw-create-room-name"
                    type="text"
                    maxLength={40}
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="e.g. Fuyuki Midnight Accord"
                    className="w-full rounded-lg border border-[#d4af6a]/35 bg-[#080b18]/90 px-3.5 py-2.5 text-sm text-[#f7eed3] placeholder-[#948a72]/70 outline-none transition focus:border-[#f6d77d]/80 focus:shadow-[0_0_12px_rgba(246,215,125,0.2)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="igw-create-room-code"
                    className="mb-1.5 block text-xs font-semibold tracking-[0.16em] text-[#e7d4a5] uppercase"
                  >
                    Room Code
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="igw-create-room-code"
                      type="text"
                      maxLength={16}
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                      placeholder="HGW-XXXX"
                      className="flex-1 rounded-lg border border-[#d4af6a]/35 bg-[#080b18]/90 px-3.5 py-2.5 font-mono text-sm tracking-[0.14em] text-[#f7eed3] uppercase placeholder-[#948a72]/70 outline-none transition focus:border-[#f6d77d]/80"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        playSfxCue("ui_click");
                        onGenerateCode();
                      }}
                      className="cursor-pointer rounded-lg border border-[#d4af6a]/45 bg-[#12172f]/90 px-4 py-2 text-xs font-semibold tracking-[0.14em] text-[#f0d592] uppercase transition hover:border-[#f6d77d]/85 hover:bg-[#1a2242]"
                    >
                      Generate
                    </button>
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-semibold tracking-[0.16em] text-[#e7d4a5] uppercase">
                    Room Visibility
                  </span>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        playSfxCue("ui_click");
                        setIsPublic(true);
                      }}
                      className={`cursor-pointer rounded-lg border p-3 text-left transition ${
                        isPublic
                          ? "border-[#f6d77d]/85 bg-gradient-to-b from-[#2b1721]/90 to-[#12162b]/95 shadow-[0_0_16px_rgba(245,196,104,0.22)]"
                          : "border-[#d4af6a]/25 bg-[#090d1c]/80 hover:border-[#d4af6a]/55"
                      }`}
                    >
                      <div className="font-fate-serif text-xs font-bold tracking-[0.14em] text-[#f6dfa4] uppercase">
                        Public Room
                      </div>
                      <p className="mt-1 text-[11px] text-[#c5b999]/80">
                        Listed in the Public Rooms directory for any Master to join.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playSfxCue("ui_click");
                        setIsPublic(false);
                      }}
                      className={`cursor-pointer rounded-lg border p-3 text-left transition ${
                        !isPublic
                          ? "border-[#f6d77d]/85 bg-gradient-to-b from-[#2b1721]/90 to-[#12162b]/95 shadow-[0_0_16px_rgba(245,196,104,0.22)]"
                          : "border-[#d4af6a]/25 bg-[#090d1c]/80 hover:border-[#d4af6a]/55"
                      }`}
                    >
                      <div className="font-fate-serif text-xs font-bold tracking-[0.14em] text-[#f6dfa4] uppercase">
                        Private Room
                      </div>
                      <p className="mt-1 text-[11px] text-[#c5b999]/80">
                        Hidden from directory; Masters join using the Room Code only.
                      </p>
                    </button>
                  </div>
                </div>

                <div className="rounded-lg border border-[#d4af6a]/25 bg-[#090d1b]/80 px-3.5 py-2.5 text-xs text-[#dfd1ad]/90">
                  Servant Rule: Random Class &amp; True Name assigned at match start.
                </div>

                <ErrorNotice error={error} />
              </div>

              <button
                type="submit"
                disabled={isConnecting || !roomCode.trim()}
                className="igw-btn-gold font-fate-serif w-full cursor-pointer rounded-lg px-5 py-3 text-sm font-bold tracking-[0.18em] uppercase"
              >
                {isConnecting ? "SUMMONING CHAMBER..." : "CREATE 7-SLOT ROOM"}
              </button>
            </form>
          </div>
        </IgwOrnateFrame>
      </div>
    </div>
  );
}

export function UnifiedJoinRoomView({
  roomCode,
  setRoomCode,
  publicRooms,
  loadingRooms,
  onRefreshRooms,
  onJoinByCode,
  onJoinPublicRoom,
  onBack,
  isConnecting,
  error,
}: UnifiedJoinRoomViewProps) {
  const [filterMode, setFilterMode] = useState<RoomFilterMode>("all");
  const [sortMode, setSortMode] = useState<RoomSortMode>("newest");
  const [page, setPage] = useState(1);

  const filteredRooms = useMemo(() => {
    const filtered = publicRooms.filter((room) => {
      if (filterMode === "open") return room.playerCount < room.maxPlayers && room.status === "LOBBY";
      if (filterMode === "seven") return room.maxPlayers === 7;
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortMode === "most") return b.playerCount - a.playerCount || b.updatedAt - a.updatedAt;
      if (sortMode === "fewest") return a.playerCount - b.playerCount || b.updatedAt - a.updatedAt;
      return b.updatedAt - a.updatedAt;
    });
    return sorted;
  }, [publicRooms, filterMode, sortMode]);

  const totalPages = Math.max(1, Math.ceil(filteredRooms.length / PUBLIC_ROOMS_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRooms = filteredRooms.slice(
    (safePage - 1) * PUBLIC_ROOMS_PAGE_SIZE,
    safePage * PUBLIC_ROOMS_PAGE_SIZE
  );

  return (
    <div className="igw-view-enter mx-auto flex h-full w-full max-w-6xl flex-col px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <IgwBackButton onClick={onBack} />
        <IgwLaurelTitle title="JOIN ROOM" />
        <div className="hidden sm:block">
          <IgwTitleLogo compact />
        </div>
      </div>

      <div className="my-auto pt-4">
        <IgwOrnateFrame className="p-5 sm:p-6">
          {/* Top Strip: Join by Room Code */}
          <form onSubmit={onJoinByCode} className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-[#f0d696] uppercase">
              <JoinLinkIcon className="h-4 w-4 text-[#f6d77d]" />
              <span>Join by Room Code</span>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                maxLength={16}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="Enter Room Code (e.g. HGW-X6RG)"
                className="flex-1 rounded-lg border border-[#d4af6a]/40 bg-[#080b18]/90 px-4 py-2.5 font-mono text-sm tracking-[0.14em] text-[#f7eed3] uppercase placeholder-[#948a72]/70 outline-none transition focus:border-[#f6d77d]/85"
              />
              <button
                type="submit"
                disabled={isConnecting || !roomCode.trim()}
                className="igw-btn-gold font-fate-serif cursor-pointer rounded-lg px-7 py-2.5 text-xs font-bold tracking-[0.2em] uppercase"
              >
                {isConnecting ? "JOINING..." : "JOIN"}
              </button>
            </div>

            <ErrorNotice error={error} />
          </form>

          <GoldDivider />

          {/* Lower Section: Public Rooms Directory */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-fate-serif text-sm font-bold tracking-[0.16em] text-[#f6dfa4] uppercase">
                Public Rooms
              </h3>

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.1em] text-[#cfc3a3] uppercase">
                  <span>Filter</span>
                  <select
                    value={filterMode}
                    onChange={(e) => {
                      setFilterMode(e.target.value as RoomFilterMode);
                      setPage(1);
                    }}
                    className="rounded-md border border-[#d4af6a]/35 bg-[#090d1c] px-2.5 py-1.5 text-xs text-[#f4e9cb] outline-none focus:border-[#f6d77d]"
                  >
                    <option value="all">All Matches</option>
                    <option value="open">Open Slots</option>
                    <option value="seven">7-Slot Match</option>
                  </select>
                </label>

                <label className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.1em] text-[#cfc3a3] uppercase">
                  <span>Sort</span>
                  <select
                    value={sortMode}
                    onChange={(e) => {
                      setSortMode(e.target.value as RoomSortMode);
                      setPage(1);
                    }}
                    className="rounded-md border border-[#d4af6a]/35 bg-[#090d1c] px-2.5 py-1.5 text-xs text-[#f4e9cb] outline-none focus:border-[#f6d77d]"
                  >
                    <option value="newest">Newest</option>
                    <option value="most">Most Players</option>
                    <option value="fewest">Fewest Players</option>
                  </select>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    playSfxCue("ui_click");
                    onRefreshRooms();
                  }}
                  disabled={loadingRooms}
                  className="cursor-pointer rounded-md border border-[#d4af6a]/45 bg-[#12172f]/90 px-3 py-1.5 text-xs font-semibold tracking-[0.12em] text-[#f0d592] uppercase transition hover:border-[#f6d77d]/85 hover:bg-[#1a2242] disabled:opacity-50"
                >
                  {loadingRooms ? "Refreshing..." : "Refresh"}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-[#d4af6a]/25 bg-[#070a16]/85">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#d4af6a]/25 bg-[#0d1226]/90 text-[10px] font-semibold tracking-[0.16em] text-[#d4af6a] uppercase">
                    <th className="px-3.5 py-2.5">ROOM NAME</th>
                    <th className="px-3.5 py-2.5">HOST</th>
                    <th className="px-3.5 py-2.5">SLOTS</th>
                    <th className="px-3.5 py-2.5">MATCH TYPE</th>
                    <th className="px-3.5 py-2.5">VISIBILITY</th>
                    <th className="px-3.5 py-2.5">PING</th>
                    <th className="px-3.5 py-2.5 text-right">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d4af6a]/15">
                  {loadingRooms && pageRooms.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#cfc3a3]/75">
                        Scanning Fuyuki ley lines for open public lobbies...
                      </td>
                    </tr>
                  ) : pageRooms.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#cfc3a3]/75">
                        No public rooms match the current filter. Create one or join directly by code.
                      </td>
                    </tr>
                  ) : (
                    pageRooms.map((room) => {
                      const isFull = room.playerCount >= room.maxPlayers;
                      const isLobby = room.status === "LOBBY";
                      const canJoin = !isConnecting && !isFull && isLobby;

                      return (
                        <tr key={room.roomCode} className="transition hover:bg-[#121833]/55">
                          <td className="px-3.5 py-2.5">
                            <div className="font-semibold text-[#f7eccd]">{room.roomName || room.roomCode}</div>
                            <div className="font-mono text-[10px] tracking-[0.12em] text-[#b8aa88]">
                              {room.roomCode}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 text-[#dfd3b2]">{room.hostName || "Host"}</td>
                          <td className="px-3.5 py-2.5 font-mono text-[#f6dfa4]">
                            {room.playerCount}/{room.maxPlayers}
                          </td>
                          <td className="px-3.5 py-2.5 text-[#cfc3a3]">
                            {room.maxPlayers}-Slot · {room.status}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <span className="rounded border border-[#d4af6a]/30 bg-[#121831]/80 px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-[#edd8a3] uppercase">
                              {room.isPublic ? "Public" : "Private"}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5">
                            <SignalBars updatedAt={room.updatedAt} />
                          </td>
                          <td className="px-3.5 py-2.5 text-right">
                            <button
                              type="button"
                              disabled={!canJoin}
                              onClick={() => {
                                playSfxCue("ui_click");
                                onJoinPublicRoom(room);
                              }}
                              className="igw-btn-gold font-fate-serif cursor-pointer rounded-md px-3.5 py-1.5 text-[11px] font-bold tracking-[0.14em] uppercase"
                            >
                              {isFull ? "FULL" : !isLobby ? room.status : "JOIN"}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between pt-1 text-xs text-[#cfc3a3]">
              <span>
                Showing {pageRooms.length} of {filteredRooms.length} public rooms
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage(1)}
                  className="cursor-pointer rounded border border-[#d4af6a]/30 bg-[#0b1022] px-2 py-1 text-xs hover:border-[#f6d77d] disabled:opacity-40"
                  aria-label="First page"
                >
                  &laquo;
                </button>
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="cursor-pointer rounded border border-[#d4af6a]/30 bg-[#0b1022] px-2 py-1 text-xs hover:border-[#f6d77d] disabled:opacity-40"
                  aria-label="Previous page"
                >
                  &lsaquo;
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                  .slice(Math.max(0, safePage - 2), Math.min(totalPages, safePage + 1))
                  .map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setPage(num)}
                      className={`cursor-pointer rounded border px-2.5 py-1 text-xs font-semibold ${
                        num === safePage
                          ? "border-[#f6d77d] bg-[#2a1922] text-[#fff0c2]"
                          : "border-[#d4af6a]/25 bg-[#0b1022] text-[#cfc3a3] hover:border-[#d4af6a]/60"
                      }`}
                    >
                      {num}
                    </button>
                  ))}

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="cursor-pointer rounded border border-[#d4af6a]/30 bg-[#0b1022] px-2 py-1 text-xs hover:border-[#f6d77d] disabled:opacity-40"
                  aria-label="Next page"
                >
                  &rsaquo;
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage(totalPages)}
                  className="cursor-pointer rounded border border-[#d4af6a]/30 bg-[#0b1022] px-2 py-1 text-xs hover:border-[#f6d77d] disabled:opacity-40"
                  aria-label="Last page"
                >
                  &raquo;
                </button>
              </div>
            </div>
          </div>
        </IgwOrnateFrame>
      </div>
    </div>
  );
}

export function ReconnectView({
  recentSessions,
  onRemoveRecentSession,
  onResumeSession,
  roomCode,
  setRoomCode,
  token,
  setToken,
  onManualReconnect,
  onBack,
  isConnecting,
  error,
}: ReconnectViewProps) {
  return (
    <div className="igw-view-enter mx-auto flex h-full w-full max-w-5xl flex-col px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <IgwBackButton onClick={onBack} />
        <IgwLaurelTitle title="RECONNECT" />
        <div className="hidden sm:block">
          <IgwTitleLogo compact />
        </div>
      </div>

      <div className="my-auto pt-4">
        <IgwOrnateFrame className="space-y-5 p-5 sm:p-7">
          {/* Hero Banner */}
          <div className="rounded-lg border border-[#d4af6a]/35 bg-gradient-to-r from-[#26111c]/85 via-[#11152a]/90 to-[#0c1020]/90 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#f6d77d]/60 bg-[#1a0e19] text-[#f6d77d]">
                <ReconnectArrowsIcon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-fate-serif text-sm font-bold tracking-[0.14em] text-[#f7e2aa] uppercase">
                  Reconnect to an Existing Master Slot
                </h3>
                <p className="mt-0.5 text-xs text-[#cfc3a3]/85">
                  Reclaim your active or disconnected slot using a saved browser session or your Room Code and Reconnect Token.
                </p>
              </div>
            </div>
          </div>

          <ErrorNotice error={error} />

          {/* Recent Saved Sessions */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold tracking-[0.16em] text-[#e7d4a5] uppercase">
              Recent Saved Sessions on This Browser
            </h4>

            {recentSessions.length === 0 ? (
              <div className="rounded-lg border border-[#d4af6a]/20 bg-[#080b18]/75 px-4 py-5 text-center text-xs text-[#cfc3a3]/75">
                No saved Master sessions found on this browser. Use Manual Token Recovery below.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {recentSessions.map((session) => (
                  <div
                    key={`${session.roomCode}-${session.reconnectToken}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#d4af6a]/45 bg-gradient-to-b from-[#151b35]/90 to-[#0b0f1f]/95 p-3.5 shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-sm text-[#fff0c7]">
                        {session.roomCode} — {session.displayName}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] font-medium tracking-[0.08em] text-[#d4af6a] uppercase">
                        {session.masterId} / {session.servantId}
                      </div>
                      <div className="mt-1 text-[10px] text-[#afa386]">{formatSavedTime(session.savedAt)}</div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={isConnecting}
                        onClick={() => {
                          playSfxCue("ui_click");
                          onResumeSession(session);
                        }}
                        className="igw-btn-gold font-fate-serif cursor-pointer rounded-md px-3.5 py-1.5 text-[11px] font-bold tracking-[0.14em] uppercase"
                      >
                        RESUME
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSfxCue("ui_click");
                          onRemoveRecentSession(session.roomCode, session.reconnectToken);
                        }}
                        title="Remove saved session"
                        aria-label={`Remove session ${session.roomCode}`}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#d4af6a]/30 bg-[#0a0e1d] text-sm text-[#cfc3a3] transition hover:border-rose-400/70 hover:text-rose-300"
                      >
                        &times;
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <GoldDivider />

          {/* Manual Token Recovery */}
          <form onSubmit={onManualReconnect} className="space-y-4">
            <h4 className="text-xs font-semibold tracking-[0.16em] text-[#e7d4a5] uppercase">
              Manual Token Recovery
            </h4>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="igw-reconnect-room-code"
                  className="mb-1.5 block text-[11px] font-semibold tracking-[0.14em] text-[#cfc3a3] uppercase"
                >
                  Room Code
                </label>
                <input
                  id="igw-reconnect-room-code"
                  type="text"
                  maxLength={16}
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  placeholder="HGW-XXXX"
                  className="w-full rounded-lg border border-[#d4af6a]/35 bg-[#080b18]/90 px-3.5 py-2.5 font-mono text-sm tracking-[0.14em] text-[#f7eed3] uppercase placeholder-[#948a72]/70 outline-none transition focus:border-[#f6d77d]/80"
                />
              </div>

              <div>
                <label
                  htmlFor="igw-reconnect-token"
                  className="mb-1.5 block text-[11px] font-semibold tracking-[0.14em] text-[#cfc3a3] uppercase"
                >
                  Reconnect Token
                </label>
                <input
                  id="igw-reconnect-token"
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste your saved reconnect token..."
                  className="w-full rounded-lg border border-[#d4af6a]/35 bg-[#080b18]/90 px-3.5 py-2.5 font-mono text-sm text-[#f7eed3] placeholder-[#948a72]/70 outline-none transition focus:border-[#f6d77d]/80"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isConnecting || !roomCode.trim() || !token.trim()}
              className="igw-btn-gold font-fate-serif w-full cursor-pointer rounded-lg px-5 py-3 text-xs font-bold tracking-[0.18em] uppercase"
            >
              {isConnecting ? "RECONNECTING..." : "RECONNECT TO SLOT"}
            </button>
          </form>
        </IgwOrnateFrame>
      </div>
    </div>
  );
}
