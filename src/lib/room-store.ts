import fs from "node:fs";
import os from "node:os";
import path from "node:path";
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

// Local dev fallback when Supabase keys are not yet configured.
// Persists both in globalThis AND a temp JSON file so Next.js HMR / multiple workers share rooms reliably.
const LOCAL_STORE_FILE = path.join(os.tmpdir(), "casino-royale-rooms-v1.json");

const globalStore = globalThis as unknown as {
  __casinoMemoryRooms?: Map<string, StoredRoomRecord>;
};

function readDiskRooms(): Map<string, StoredRoomRecord> {
  const map = new Map<string, StoredRoomRecord>();
  try {
    if (fs.existsSync(LOCAL_STORE_FILE)) {
      const raw = fs.readFileSync(LOCAL_STORE_FILE, "utf8");
      const parsed = JSON.parse(raw) as Record<string, StoredRoomRecord>;
      for (const [k, v] of Object.entries(parsed)) {
        map.set(k.toUpperCase(), v);
      }
    }
  } catch {
    // Ignore disk errors in restricted serverless environments
  }
  return map;
}

function writeDiskRooms(map: Map<string, StoredRoomRecord>): void {
  try {
    const obj: Record<string, StoredRoomRecord> = {};
    for (const [k, v] of map.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(LOCAL_STORE_FILE, JSON.stringify(obj), "utf8");
  } catch {
    // Ignore disk errors in restricted serverless environments
  }
}

function getMemoryStore(syncFromDisk = false): Map<string, StoredRoomRecord> {
  if (!globalStore.__casinoMemoryRooms) {
    globalStore.__casinoMemoryRooms = readDiskRooms();
  } else if (syncFromDisk) {
    const disk = readDiskRooms();
    for (const [k, v] of disk.entries()) {
      const existing = globalStore.__casinoMemoryRooms.get(k);
      if (!existing || v.updatedAt > existing.updatedAt) {
        globalStore.__casinoMemoryRooms.set(k, v);
      }
    }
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
    const store = getMemoryStore(true);
    store.set(normalizedCode, full);
    writeDiskRooms(store);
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
    return getMemoryStore(true).get(normalizedCode) ?? null;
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
    const store = getMemoryStore(true);
    store.set(normalizedCode, updated);
    writeDiskRooms(store);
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
    gameMode: "dealer" | "pvp";
    playersCount: number;
    maxSeats: number;
    minBet: number;
    phase: string;
    updatedAt: string;
  }>
> {
  const supabase = getSupabaseAdminClient();
  const cutoffIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

  if (!supabase) {
    return Array.from(getMemoryStore(true).values())
      .filter((r) => r.status !== "closed" && !r.publicState.closed && r.updatedAt >= cutoffIso)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 12)
      .map((r) => ({
        code: r.code,
        name: r.name,
        gameType: r.gameType,
        gameMode: r.publicState.settings.gameMode || "dealer",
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
    .gte("updated_at", cutoffIso)
    .order("updated_at", { ascending: false })
    .limit(12);

  if (error || !data) return [];

  return data.map((row) => {
    const ps = row.public_state as BlackjackPublicState;
    return {
      code: row.code,
      name: row.name,
      gameType: row.game_type,
      gameMode: ps?.settings?.gameMode || "dealer",
      playersCount: ps?.seats?.filter(Boolean).length ?? 0,
      maxSeats: ps?.settings?.maxSeats ?? 5,
      minBet: ps?.settings?.minBet ?? 10,
      phase: ps?.phase ?? "betting",
      updatedAt: row.updated_at,
    };
  });
}
