import { AVATAR_OPTIONS } from "./utils";

export interface LocalPlayerProfile {
  playerId: string;
  name: string;
  avatar: string;
  soundMuted: boolean;
  hasChosenNickname?: boolean;
}

const STORAGE_KEY = "casino_royale_profile_v1";

function createPlayerId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `p_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function loadPlayerProfile(): LocalPlayerProfile {
  if (typeof window === "undefined") {
    return {
      playerId: "p_server",
      name: "Jugador",
      avatar: "🎩",
      soundMuted: false,
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalPlayerProfile>;
      if (parsed.playerId && parsed.name) {
        return {
          playerId: parsed.playerId,
          name: parsed.name,
          avatar: parsed.avatar || AVATAR_OPTIONS[0],
          soundMuted: Boolean(parsed.soundMuted),
          hasChosenNickname: Boolean(parsed.hasChosenNickname),
        };
      }
    }
  } catch {
    // ignore storage errors
  }

  const profile: LocalPlayerProfile = {
    playerId: createPlayerId(),
    name: `VIP-${Math.floor(100 + Math.random() * 900)}`,
    avatar: AVATAR_OPTIONS[Math.floor(Math.random() * AVATAR_OPTIONS.length)],
    soundMuted: false,
    hasChosenNickname: false,
  };
  savePlayerProfile(profile);
  return profile;
}

export function savePlayerProfile(profile: LocalPlayerProfile): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}
