import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { PublicRoomListing } from "@hgw/shared";
import {
  fetchPublicRooms,
  type ConnectOptions,
  type ConnectionStatus,
  type RecentRoomSession,
} from "../net/roomClient.js";
import { playHoverSfx, playSfxCue } from "../audio/soundEngine.js";
import { getCompletedTutorialSteps } from "../tutorial/tutorialSteps.js";
import {
  CompendiumBookIcon,
  GrailCupIcon,
  GrailSwordIcon,
  IgwTitleLogo,
  IgwTopNavBar,
  MainMenuBackdrop,
  SettingsGearIcon,
  TutorialCapIcon,
  type IgwNavSection,
} from "./MainMenuBackdrop.js";
import {
  CreateRoomView,
  PlayHubView,
  ReconnectView,
  UnifiedJoinRoomView,
  type PlayHubMode,
} from "./menu/MainMenuPlayViews.js";
import {
  IndexCompendiumView,
  PlayableTutorialHubView,
  SettingsView,
} from "./menu/MainMenuCompendiumViews.js";

export type MainMenuSection = "home" | "play" | "index" | "settings" | "tutorial";
export type PlaySubTab = "hub" | "create" | "join" | "public" | "reconnect";

export interface UserSettings {
  animationQuality: "high" | "reduced";
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  cameraPanSpeed: number;
  edgePanning: boolean;
  autoCenterOnTurn: boolean;
}

const USER_SETTINGS_KEY = "hgw_user_settings_v1";

export const DEFAULT_USER_SETTINGS: UserSettings = {
  animationQuality: "high",
  masterVolume: 80,
  musicVolume: 65,
  sfxVolume: 85,
  muted: false,
  cameraPanSpeed: 1.0,
  edgePanning: true,
  autoCenterOnTurn: true,
};

export function loadUserSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(USER_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_USER_SETTINGS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      animationQuality:
        parsed.animationQuality === "reduced" || parsed.animationQuality === "high"
          ? parsed.animationQuality
          : DEFAULT_USER_SETTINGS.animationQuality,
      masterVolume:
        typeof parsed.masterVolume === "number"
          ? Math.max(0, Math.min(100, parsed.masterVolume))
          : DEFAULT_USER_SETTINGS.masterVolume,
      musicVolume:
        typeof parsed.musicVolume === "number"
          ? Math.max(0, Math.min(100, parsed.musicVolume))
          : DEFAULT_USER_SETTINGS.musicVolume,
      sfxVolume:
        typeof parsed.sfxVolume === "number"
          ? Math.max(0, Math.min(100, parsed.sfxVolume))
          : DEFAULT_USER_SETTINGS.sfxVolume,
      muted:
        typeof parsed.muted === "boolean" ? parsed.muted : DEFAULT_USER_SETTINGS.muted,
      cameraPanSpeed:
        typeof parsed.cameraPanSpeed === "number"
          ? Math.max(0.5, Math.min(2.0, parsed.cameraPanSpeed))
          : DEFAULT_USER_SETTINGS.cameraPanSpeed,
      edgePanning:
        typeof parsed.edgePanning === "boolean"
          ? parsed.edgePanning
          : DEFAULT_USER_SETTINGS.edgePanning,
      autoCenterOnTurn:
        typeof parsed.autoCenterOnTurn === "boolean"
          ? parsed.autoCenterOnTurn
          : DEFAULT_USER_SETTINGS.autoCenterOnTurn,
    };
  } catch {
    return { ...DEFAULT_USER_SETTINGS };
  }
}

export function resetUserSettings(): UserSettings {
  try {
    localStorage.removeItem(USER_SETTINGS_KEY);
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_USER_SETTINGS };
}

export function saveUserSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(USER_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export interface MainMenuOverlayProps {
  isOpen?: boolean;
  onClose?: () => void;
  status: ConnectionStatus;
  lastError: string | null;
  onClearError?: () => void;
  recentSessions?: RecentRoomSession[];
  onRemoveRecentSession?: (roomCode: string, token: string) => void;
  initialMasterId: string;
  initialServantId: string;
  initialSection?: MainMenuSection;
  sectionRequestNonce?: number;
  initialPlayTab?: PlaySubTab;
  onConnect: (opts: ConnectOptions) => void;
  onSettingsChange?: (settings: UserSettings) => void;
  onStartInteractiveTutorial?: (startStepIndex?: number) => void;
  tutorialCompleted?: boolean;
}

function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "HGW-";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function normalizePlayTab(tab: PlaySubTab | undefined): PlaySubTab | undefined {
  if (!tab) return undefined;
  return tab === "public" ? "join" : tab;
}

/**
 * Full-screen Infinite Grail War Front-End Shell:
 * - Home Title Screen (Mockup 1) with 4 ornate square emblem cards
 * - Play Hub -> Create Room, Unified Join (Code + Public Rooms), and Reconnect
 * - Index Compendium, Client Settings, and 5-Act Playable Tutorial Hub
 */
export function MainMenuOverlay({
  isOpen = true,
  onClose,
  status,
  lastError,
  onClearError,
  recentSessions = [],
  onRemoveRecentSession,
  initialMasterId,
  initialServantId,
  initialSection,
  sectionRequestNonce,
  initialPlayTab,
  onConnect,
  onSettingsChange,
  onStartInteractiveTutorial,
  tutorialCompleted,
}: MainMenuOverlayProps) {
  const urlRoom = useMemo(
    () => (new URLSearchParams(window.location.search).get("room") ?? "").trim().toUpperCase(),
    [],
  );

  const [section, setSection] = useState<MainMenuSection>(() => {
    if (initialSection) return initialSection;
    return urlRoom ? "play" : "home";
  });

  const [playTab, setPlayTab] = useState<PlaySubTab>(() => {
    const normalized = normalizePlayTab(initialPlayTab);
    if (normalized) return normalized;
    return urlRoom ? "join" : "hub";
  });

  // Create Room state
  const [createRoomName, setCreateRoomName] = useState("Fourth Holy Grail War");
  const [createRoomCode, setCreateRoomCode] = useState(() => generateRoomCode());
  const [createIsPublic, setCreateIsPublic] = useState(true);

  // Unified Join Room state
  const [joinRoomCode, setJoinRoomCode] = useState(urlRoom);
  const [publicRooms, setPublicRooms] = useState<PublicRoomListing[]>([]);
  const [publicLoading, setPublicLoading] = useState(false);

  // Reconnect state
  const [reconnectRoomCode, setReconnectRoomCode] = useState(urlRoom);
  const [reconnectTokenInput, setReconnectTokenInput] = useState("");

  // Settings state
  const [settings, setSettings] = useState<UserSettings>(() => loadUserSettings());

  useEffect(() => {
    if (isOpen) {
      setSettings(loadUserSettings());
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialSection) {
      setSection(initialSection);
    } else if (sectionRequestNonce !== undefined) {
      setSection(urlRoom ? "play" : "home");
    }
  }, [isOpen, initialSection, sectionRequestNonce, urlRoom]);

  const launchInteractiveTutorial = useCallback(
    (stepIndex = 0) => {
      if (onStartInteractiveTutorial) {
        onStartInteractiveTutorial(stepIndex);
        return;
      }
      window.dispatchEvent(
        new CustomEvent("hgw:start-interactive-tutorial", { detail: { stepIndex } }),
      );
    },
    [onStartInteractiveTutorial],
  );

  const refreshPublicRooms = useCallback(async () => {
    setPublicLoading(true);
    try {
      const list = await fetchPublicRooms();
      setPublicRooms(list);
    } finally {
      setPublicLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen || section !== "play" || (playTab !== "join" && playTab !== "public")) return;
    void refreshPublicRooms();
  }, [isOpen, section, playTab, refreshPublicRooms]);

  const handleBackAction = useCallback(() => {
    onClearError?.();
    if (section === "play") {
      if (playTab !== "hub") {
        setPlayTab("hub");
        return;
      }
      setSection("home");
      return;
    }
    if (section !== "home") {
      setSection("home");
      return;
    }
    onClose?.();
  }, [onClearError, onClose, playTab, section]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      playSfxCue("ui_click");
      handleBackAction();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleBackAction, isOpen]);

  if (!isOpen) return null;

  const isConnecting = status === "CONNECTING";
  const effectiveMasterId = initialMasterId || "kiritsugu";
  const effectiveServantId = initialServantId || "artoria";
  const completedSteps = getCompletedTutorialSteps();
  const completedCount = completedSteps.size;
  const isTutorialDone = Boolean(tutorialCompleted) || completedCount > 0;

  const handleSelectNavSection = (next: IgwNavSection) => {
    onClearError?.();
    if (next === "play") {
      setPlayTab("hub");
    }
    setSection(next);
  };

  const handleGoHome = () => {
    onClearError?.();
    setSection("home");
  };

  const handleSelectPlayMode = (mode: PlayHubMode) => {
    playSfxCue("transition_screen");
    onClearError?.();
    setPlayTab(mode);
  };

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isConnecting) return;
    onClearError?.();
    const cleanCode = createRoomCode.trim().toUpperCase() || generateRoomCode();
    setCreateRoomCode(cleanCode);
    onConnect({
      roomName: createRoomName.trim() || "Fourth Holy Grail War",
      roomCode: cleanCode,
      isPublic: createIsPublic,
      displayName: "Master",
      masterId: effectiveMasterId,
      servantId: effectiveServantId,
    });
  };

  const handleJoinByCode = (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = joinRoomCode.trim().toUpperCase();
    if (!cleanCode || isConnecting) return;
    onClearError?.();
    onConnect({
      roomCode: cleanCode,
      displayName: "Master",
      masterId: effectiveMasterId,
      servantId: effectiveServantId,
    });
  };

  const handleJoinPublicRoom = (listing: PublicRoomListing) => {
    if (isConnecting) return;
    onClearError?.();
    onConnect({
      roomCode: listing.roomCode,
      displayName: "Master",
      masterId: effectiveMasterId,
      servantId: effectiveServantId,
    });
  };

  const handleResumeSession = (session: RecentRoomSession) => {
    if (isConnecting) return;
    onClearError?.();
    onConnect({
      roomCode: session.roomCode,
      displayName: session.displayName || "Master",
      masterId: session.masterId || effectiveMasterId,
      servantId: session.servantId || effectiveServantId,
      reconnectToken: session.reconnectToken,
    });
  };

  const handleManualReconnect = (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = reconnectRoomCode.trim().toUpperCase();
    const cleanToken = reconnectTokenInput.trim();
    if (!cleanCode || !cleanToken || isConnecting) return;
    onClearError?.();
    onConnect({
      roomCode: cleanCode,
      displayName: "Master",
      masterId: effectiveMasterId,
      servantId: effectiveServantId,
      reconnectToken: cleanToken,
    });
  };

  const handleApplySettings = (next: UserSettings) => {
    saveUserSettings(next);
    setSettings(next);
    onSettingsChange?.(next);
  };

  const handleResetSettings = () => {
    const defaults = resetUserSettings();
    saveUserSettings(defaults);
    setSettings(defaults);
    onSettingsChange?.(defaults);
  };

  const homeCards: Array<{
    id: Exclude<MainMenuSection, "home">;
    title: string;
    subtitle: string;
    badge: string;
    featured?: boolean;
    Icon: typeof GrailSwordIcon;
  }> = [
    {
      id: "play",
      title: "PLAY",
      subtitle: "Host, join, or resume a 7-Master Holy Grail War.",
      badge: "ENTER WAR",
      featured: true,
      Icon: GrailSwordIcon,
    },
    {
      id: "index",
      title: "INDEX",
      subtitle: "Masters, Servants, Noble Phantasms, items & rules.",
      badge: "COMPENDIUM",
      Icon: CompendiumBookIcon,
    },
    {
      id: "tutorial",
      title: "TUTORIAL",
      subtitle: isTutorialDone
        ? `5-Act Academy (${completedCount} lessons cleared).`
        : "5-Act playable academy on WEGO, vision & combat.",
      badge: "5-ACT TRIAL",
      Icon: TutorialCapIcon,
    },
    {
      id: "settings",
      title: "SETTINGS",
      subtitle: "Graphics, audio channels, camera & hotkeys.",
      badge: "PREFERENCES",
      Icon: SettingsGearIcon,
    },
  ];

  const activePlayTab: PlaySubTab = playTab === "public" ? "join" : playTab;

  return (
    <MainMenuBackdrop
      animationQuality={settings.animationQuality}
      dimStrength={section === "home" ? "light" : "medium"}
    >
      {section === "home" ? (
        <div className="igw-view-enter relative mx-auto flex h-full w-full max-w-6xl flex-col justify-between overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
          {/* Top Bar with subtle Return to Match button when applicable */}
          <div className="flex min-h-[34px] items-center justify-end">
            {onClose ? (
              <button
                type="button"
                onClick={() => {
                  playSfxCue("ui_click");
                  onClose();
                }}
                className="font-fate-serif cursor-pointer rounded-full border border-[#d4af6a]/40 bg-[#0b0f20]/80 px-4 py-1.5 text-[11px] font-semibold tracking-[0.16em] text-[#e7d4a5] uppercase shadow-[0_4px_16px_rgba(0,0,0,0.55)] transition hover:border-[#f6d77d]/80 hover:bg-[#161c36]/90 hover:text-[#fff3cc]"
              >
                Return to Match
              </button>
            ) : null}
          </div>

          {/* Centered Title & 4 Ornate Square Emblem Cards */}
          <div className="my-auto flex flex-col items-center py-4">
            <IgwTitleLogo />

            <div className="mt-8 grid w-full max-w-4xl grid-cols-2 gap-4 sm:mt-10 sm:gap-5 lg:grid-cols-4">
              {homeCards.map(({ id, title, subtitle, badge, featured, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onMouseEnter={() => playHoverSfx()}
                  onClick={() => {
                    playSfxCue("transition_screen");
                    if (id === "play") {
                      setPlayTab("hub");
                    }
                    onClearError?.();
                    setSection(id);
                  }}
                  className={`igw-emblem-card group relative flex aspect-square cursor-pointer flex-col items-center justify-between rounded-xl p-4 text-center sm:p-5 ${
                    featured ? "igw-emblem-card-featured" : ""
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-1 -left-1 h-2.5 w-2.5 rotate-45 border border-[#f6d77d]/70 bg-[#0b0e1d]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-1 -right-1 h-2.5 w-2.5 rotate-45 border border-[#f6d77d]/70 bg-[#0b0e1d]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-1 -left-1 h-2.5 w-2.5 rotate-45 border border-[#f6d77d]/70 bg-[#0b0e1d]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-1 -bottom-1 h-2.5 w-2.5 rotate-45 border border-[#f6d77d]/70 bg-[#0b0e1d]"
                  />

                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[9px] font-bold tracking-[0.2em] uppercase ${
                      featured
                        ? "border-rose-400/60 bg-rose-950/75 text-rose-200"
                        : "border-[#d4af6a]/35 bg-[#090d1b]/85 text-[#d4af6a]"
                    }`}
                  >
                    {badge}
                  </span>

                  <div
                    className={`flex h-14 w-14 items-center justify-center rounded-full border transition duration-300 group-hover:scale-105 sm:h-16 sm:w-16 ${
                      featured
                        ? "border-[#f6d77d]/75 bg-gradient-to-b from-[#331320] to-[#12162b] text-[#fde68a] shadow-[0_0_24px_rgba(245,196,104,0.3)]"
                        : "border-[#d4af6a]/45 bg-[#0d1226]/90 text-[#e7cf96] group-hover:border-[#f6d77d]/75 group-hover:text-[#fde68a]"
                    }`}
                  >
                    <Icon className="h-7 w-7 sm:h-8 sm:w-8" />
                  </div>

                  <div>
                    <h2 className="font-fate-serif text-base font-bold tracking-[0.18em] text-[#fff0c7] uppercase sm:text-lg">
                      {title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#cfc3a3]/85">
                      {subtitle}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Glowing Grail Cup Accent at Bottom */}
          <div className="flex flex-col items-center pt-2 pb-1">
            <div className="relative flex h-11 w-11 items-center justify-center rounded-full border border-[#d4af6a]/45 bg-[#0c1021]/80 text-[#f6d77d] shadow-[0_0_26px_rgba(245,196,104,0.32),0_0_14px_rgba(225,29,72,0.22)]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-2 rounded-full bg-radial from-amber-400/20 via-rose-600/10 to-transparent blur-sm"
              />
              <GrailCupIcon className="relative h-5 w-5" />
            </div>
            <div className="mt-2 flex items-center gap-3 text-[10px] font-semibold tracking-[0.26em] text-[#cbbd98]/70 uppercase">
              <span className="h-[1px] w-10 bg-gradient-to-r from-transparent to-[#d4af6a]/50" />
              <span>Fuyuki City · 7 Masters · 14 Days</span>
              <span className="h-[1px] w-10 bg-gradient-to-l from-transparent to-[#d4af6a]/50" />
            </div>
          </div>
        </div>
      ) : section === "play" ? (
        <div className="flex-1 overflow-y-auto">
          {activePlayTab === "hub" ? (
            <PlayHubView
              onBack={() => {
                onClearError?.();
                setSection("home");
              }}
              onSelectMode={handleSelectPlayMode}
            />
          ) : activePlayTab === "create" ? (
            <CreateRoomView
              roomName={createRoomName}
              setRoomName={setCreateRoomName}
              roomCode={createRoomCode}
              setRoomCode={setCreateRoomCode}
              onGenerateCode={() => setCreateRoomCode(generateRoomCode())}
              isPublic={createIsPublic}
              setIsPublic={setCreateIsPublic}
              onBack={() => {
                onClearError?.();
                setPlayTab("hub");
              }}
              onSubmit={handleCreateSubmit}
              isConnecting={isConnecting}
              error={lastError}
            />
          ) : activePlayTab === "join" ? (
            <UnifiedJoinRoomView
              roomCode={joinRoomCode}
              setRoomCode={setJoinRoomCode}
              publicRooms={publicRooms}
              loadingRooms={publicLoading}
              onRefreshRooms={() => void refreshPublicRooms()}
              onJoinByCode={handleJoinByCode}
              onJoinPublicRoom={handleJoinPublicRoom}
              onBack={() => {
                onClearError?.();
                setPlayTab("hub");
              }}
              isConnecting={isConnecting}
              error={lastError}
            />
          ) : (
            <ReconnectView
              recentSessions={recentSessions}
              onRemoveRecentSession={(code, token) => {
                onRemoveRecentSession?.(code, token);
              }}
              onResumeSession={handleResumeSession}
              roomCode={reconnectRoomCode}
              setRoomCode={setReconnectRoomCode}
              token={reconnectTokenInput}
              setToken={setReconnectTokenInput}
              onManualReconnect={handleManualReconnect}
              onBack={() => {
                onClearError?.();
                setPlayTab("hub");
              }}
              isConnecting={isConnecting}
              error={lastError}
            />
          )}
        </div>
      ) : (
        <>
          <IgwTopNavBar
            activeSection={section}
            onSelectSection={handleSelectNavSection}
            onGoHome={handleGoHome}
          />
          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            {section === "index" ? (
              <IndexCompendiumView />
            ) : section === "settings" ? (
              <SettingsView
                settings={settings}
                onApplySettings={handleApplySettings}
                onResetSettings={handleResetSettings}
                onCancel={handleGoHome}
              />
            ) : (
              <PlayableTutorialHubView
                completedSteps={completedSteps}
                onStartLesson={(idx) => launchInteractiveTutorial(idx)}
              />
            )}
          </div>
        </>
      )}
    </MainMenuBackdrop>
  );
}
