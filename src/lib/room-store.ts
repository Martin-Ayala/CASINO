import type {
  BlackjackPublicState,
  BlackjackServerSecrets,
} from "@/games/blackjack/types";
import { getSupabaseAdminClient } from "./supabase/admin";

export interface StoredRoomRecord {
  id: string;
  code: string;
  gameType: "blackjack";
  name: string;
  hostId: string;
  status: "open" | "playing" | "closed";
  publicState: BlackjackPublicState;
  secrets: BlackjackServerSecrets;
  updatedAt: string;
}

// In-memory fallback for local development when Supabase keys are not yet configured.
// Uses globalThis so Next.js HMR preserves active dev rooms.
const globalStore = globalThis as unknown as {
  __casinoMemoryRooms?: Map<string, StoredRoomRecord>;
};

function getMemoryStore(): Map<string, StoredRoomRecord> {
  if (!globalStore.__casinoMemoryRooms) {
    globalStore.__casinoMemoryRooms = new Map();
  }
  return globalStore.__casinoMemoryRooms;
}

export function getStorageMode(): "supabase" | "memory" {
  return getSupabaseAdminClient() ? "supabase" : "memory";
}

export async function createStoredRoom(
  record: Omit<StoredRoomRecord, "id" | "updatedAt">
): Promise<StoredRoomRecord> {
  const supabase = getSupabaseAdminClient();
  const normalizedCode = record.code.toUpperCase();

  if (!supabase) {
    const id = `mem_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const full: StoredRoomRecord = {
      ...record,
      id,
      code: normalizedCode,
      updatedAt: new Date().toISOString(),
    };
    getMemoryStore().set(normalizedCode, full);
    return full;
  }

  const { data: roomRow, error: roomErr } = await supabase
    .from("casino_rooms")
    .insert({
      code: normalizedCode,
      game_type: record.gameType,
      name: record.name,
      host_id: record.hostId,
      status: record.status,
      public_state: record.publicState,
    })
    .select("id, code, game_type, name, host_id, status, public_state, updated_at")
    .single();

  if (roomErr || !roomRow) {
    throw new Error(roomErr?.message || "No se pudo crear la sala en Supabase.");
  }

  const { error: secretErr } = await supabase
    .from("casino_room_secrets")
    .insert({
      room_id: roomRow.id,
      secrets: record.secrets,
    });

  if (secretErr) {
    // Cleanup orphan room
    await supabase.from("casino_rooms").delete().eq("id", roomRow.id);
    throw new Error(secretErr.message);
  }

  return {
    id: roomRow.id,
    code: roomRow.code,
    gameType: "blackjack",
    name: roomRow.name,
    hostId: roomRow.host_id,
    status: roomRow.status,
    publicState: roomRow.public_state as BlackjackPublicState,
    secrets: record.secrets,
    updatedAt: roomRow.updated_at,
  };
}

export async function getStoredRoomByCode(
  code: string
): Promise<StoredRoomRecord | null> {
  const supabase = getSupabaseAdminClient();
  const normalizedCode = code.trim().toUpperCase();

  if (!supabase) {
    return getMemoryStore().get(normalizedCode) ?? null;
  }

  const { data: roomRow, error: roomErr } = await supabase
    .from("casino_rooms")
    .select("id, code, game_type, name, host_id, status, public_state, updated_at")
    .eq("code", normalizedCode)
    .maybeSingle();

  if (roomErr || !roomRow) return null;

  const { data: secretRow, error: secretErr } = await supabase
    .from("casino_room_secrets")
    .select("secrets")
    .eq("room_id", roomRow.id)
    .maybeSingle();

  if (secretErr || !secretRow) return null;

  return {
    id: roomRow.id,
    code: roomRow.code,
    gameType: "blackjack",
    name: roomRow.name,
    hostId: roomRow.host_id,
    status: roomRow.status,
    publicState: roomRow.public_state as BlackjackPublicState,
    secrets: secretRow.secrets as BlackjackServerSecrets,
    updatedAt: roomRow.updated_at,
  };
}

export async function updateStoredRoom(
  record: StoredRoomRecord
): Promise<StoredRoomRecord> {
  const supabase = getSupabaseAdminClient();
  const normalizedCode = record.code.toUpperCase();

  if (!supabase) {
    const updated: StoredRoomRecord = {
      ...record,
      updatedAt: new Date().toISOString(),
    };
    getMemoryStore().set(normalizedCode, updated);
    return updated;
  }

  const { error: roomErr } = await supabase
    .from("casino_rooms")
    .update({
      status: record.status,
      public_state: record.publicState,
    })
    .eq("id", record.id);

  if (roomErr) {
    throw new Error(roomErr.message);
  }

  const { error: secretErr } = await supabase
    .from("casino_room_secrets")
    .update({
      secrets: record.secrets,
    })
    .eq("room_id", record.id);

  if (secretErr) {
    throw new Error(secretErr.message);
  }

  return {
    ...record,
    updatedAt: new Date().toISOString(),
  };
}

export async function listOpenRooms(): Promise<
  Array<{
    code: string;
    name: string;
    gameType: string;
    playersCount: number;
    maxSeats: number;
    minBet: number;
    phase: string;
    updatedAt: string;
  }>
> {
  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return Array.from(getMemoryStore().values())
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 12)
      .map((r) => ({
        code: r.code,
        name: r.name,
        gameType: r.gameType,
        playersCount: r.publicState.seats.filter(Boolean).length,
        maxSeats: r.publicState.settings.maxSeats,
        minBet: r.publicState.settings.minBet,
        phase: r.publicState.phase,
        updatedAt: r.updatedAt,
      }));
  }

  const { data, error } = await supabase
    .from("casino_rooms")
    .select("code, name, game_type, public_state, updated_at")
    .eq("game_type", "blackjack")
    .neq("status", "closed")
    .order("updated_at", { ascending: false })
    .limit(12);

  if (error || !data) return [];

  return data.map((row) => {
    const ps = row.public_state as BlackjackPublicState;
    return {
      code: row.code,
      name: row.name,
      gameType: row.game_type,
      playersCount: ps?.seats?.filter(Boolean).length ?? 0,
      maxSeats: ps?.settings?.maxSeats ?? 5,
      minBet: ps?.settings?.minBet ?? 10,
      phase: ps?.phase ?? "betting",
      updatedAt: row.updated_at,
    };
  });
}
