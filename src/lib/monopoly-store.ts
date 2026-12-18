import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { MonopolyPublicState } from "@/games/monopoly/types";
import { getSupabaseAdminClient } from "./supabase/admin";

export interface StoredMonopolyRoom {
  id: string;
  code: string;
  name: string;
  hostId: string;
  status: "open" | "playing" | "closed";
  publicState: MonopolyPublicState;
  updatedAt: string;
}

const LOCAL_FILE = path.join(os.tmpdir(), "casino-royale-monopoly-v1.json");

const globalStore = globalThis as unknown as {
  __monopolyMemoryRooms?: Map<string, StoredMonopolyRoom>;
};

function readDisk(): Map<string, StoredMonopolyRoom> {
  const map = new Map<string, StoredMonopolyRoom>();
  try {
    if (fs.existsSync(LOCAL_FILE)) {
      const parsed = JSON.parse(
        fs.readFileSync(LOCAL_FILE, "utf8")
      ) as Record<string, StoredMonopolyRoom>;
      for (const [k, v] of Object.entries(parsed)) {
        map.set(k.toUpperCase(), v);
      }
    }
  } catch {
    // ignore disk errors
  }
  return map;
}

function writeDisk(map: Map<string, StoredMonopolyRoom>) {
  try {
    const obj: Record<string, StoredMonopolyRoom> = {};
    for (const [k, v] of map.entries()) obj[k] = v;
    fs.writeFileSync(LOCAL_FILE, JSON.stringify(obj), "utf8");
  } catch {
    // ignore disk errors
  }
}

function getMemStore(syncFromDisk = false): Map<string, StoredMonopolyRoom> {
  if (!globalStore.__monopolyMemoryRooms) {
    globalStore.__monopolyMemoryRooms = readDisk();
  } else if (syncFromDisk) {
    const disk = readDisk();
    for (const [k, v] of disk.entries()) {
      const existing = globalStore.__monopolyMemoryRooms.get(k);
      if (!existing || v.updatedAt > existing.updatedAt) {
        globalStore.__monopolyMemoryRooms.set(k, v);
      }
    }
  }
  return globalStore.__monopolyMemoryRooms;
}

export function getMonopolyStorageMode(): "supabase" | "memory" {
  return getSupabaseAdminClient() ? "supabase" : "memory";
}

export async function createMonopolyRoom(
  record: Omit<StoredMonopolyRoom, "id" | "updatedAt">
): Promise<StoredMonopolyRoom> {
  const supabase = getSupabaseAdminClient();
  const normalizedCode = record.code.toUpperCase();

  if (!supabase) {
    const full: StoredMonopolyRoom = {
      ...record,
      id: `mem_m_${Date.now().toString(36)}`,
      code: normalizedCode,
      updatedAt: new Date().toISOString(),
    };
    const store = getMemStore(true);
    store.set(normalizedCode, full);
    writeDisk(store);
    return full;
  }

  const { data, error } = await supabase
    .from("casino_rooms")
    .insert({
      code: normalizedCode,
      game_type: "monopoly",
      name: record.name,
      host_id: record.hostId,
      status: record.status,
      public_state: record.publicState,
    })
    .select("id, code, name, host_id, status, public_state, updated_at")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "No se pudo crear la sala de Monopoly.");
  }

  return {
    id: data.id,
    code: data.code,
    name: data.name,
    hostId: data.host_id,
    status: data.status,
    publicState: data.public_state as MonopolyPublicState,
    updatedAt: data.updated_at,
  };
}

export async function getMonopolyRoomByCode(
  code: string
): Promise<StoredMonopolyRoom | null> {
  const supabase = getSupabaseAdminClient();
  const normalizedCode = code.trim().toUpperCase();

  if (!supabase) {
    return getMemStore(true).get(normalizedCode) ?? null;
  }

  const { data, error } = await supabase
    .from("casino_rooms")
    .select("id, code, name, host_id, status, public_state, updated_at")
    .eq("code", normalizedCode)
    .eq("game_type", "monopoly")
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: data.id,
    code: data.code,
    name: data.name,
    hostId: data.host_id,
    status: data.status,
    publicState: data.public_state as MonopolyPublicState,
    updatedAt: data.updated_at,
  };
}

export async function updateMonopolyRoom(
  record: StoredMonopolyRoom
): Promise<StoredMonopolyRoom> {
  const supabase = getSupabaseAdminClient();
  const normalizedCode = record.code.toUpperCase();

  if (!supabase) {
    const updated: StoredMonopolyRoom = {
      ...record,
      updatedAt: new Date().toISOString(),
    };
    const store = getMemStore(true);
    store.set(normalizedCode, updated);
    writeDisk(store);
    return updated;
  }

  const { error } = await supabase
    .from("casino_rooms")
    .update({
      status: record.status,
      public_state: record.publicState,
    })
    .eq("id", record.id);

  if (error) throw new Error(error.message);

  return {
    ...record,
    updatedAt: new Date().toISOString(),
  };
}

export async function listOpenMonopolyRooms(): Promise<
  Array<{
    code: string;
    name: string;
    playersCount: number;
    maxPlayers: number;
    phase: string;
    startingCash: number;
    updatedAt: string;
  }>
> {
  const supabase = getSupabaseAdminClient();
  const cutoffIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

  if (!supabase) {
    return Array.from(getMemStore(true).values())
      .filter(
        (r) =>
          r.status !== "closed" &&
          !r.publicState.closed &&
          r.updatedAt >= cutoffIso
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 12)
      .map((r) => ({
        code: r.code,
        name: r.name,
        playersCount: r.publicState.players.length,
        maxPlayers: r.publicState.settings.maxPlayers,
        phase: r.publicState.phase,
        startingCash: r.publicState.settings.startingCash,
        updatedAt: r.updatedAt,
      }));
  }

  const { data, error } = await supabase
    .from("casino_rooms")
    .select("code, name, public_state, updated_at")
    .eq("game_type", "monopoly")
    .neq("status", "closed")
    .gte("updated_at", cutoffIso)
    .order("updated_at", { ascending: false })
    .limit(12);

  if (error || !data) return [];

  return data.map((row) => {
    const ps = row.public_state as MonopolyPublicState;
    return {
      code: row.code,
      name: row.name,
      playersCount: ps?.players?.length ?? 0,
      maxPlayers: ps?.settings?.maxPlayers ?? 5,
      phase: ps?.phase ?? "lobby",
      startingCash: ps?.settings?.startingCash ?? 1500,
      updatedAt: row.updated_at,
    };
  });
}
