import { NextResponse } from "next/server";
import {
  createInitialMonopolyState,
  DEFAULT_MONOPOLY_SETTINGS,
  joinMonopolyRoom,
} from "@/games/monopoly/engine";
import type { MonopolySettings } from "@/games/monopoly/types";
import { getCasinoSettings } from "@/lib/casino-settings";
import {
  createMonopolyRoom,
  getMonopolyRoomByCode,
  getMonopolyStorageMode,
  listOpenMonopolyRooms,
} from "@/lib/monopoly-store";
import { generateRoomCode } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const cfg = await getCasinoSettings();
    if (!cfg.isActive) {
      return NextResponse.json(
        { error: cfg.maintenanceMessage, disabled: true },
        { status: 503 }
      );
    }
    const rooms = await listOpenMonopolyRooms();
    return NextResponse.json({
      rooms,
      storageMode: getMonopolyStorageMode(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error listando salas." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const cfg = await getCasinoSettings();
    if (!cfg.isActive) {
      return NextResponse.json(
        { error: cfg.maintenanceMessage, disabled: true },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      roomName?: string;
      hostId?: string;
      hostName?: string;
      hostAvatar?: string;
      withBots?: number;
      settings?: Partial<MonopolySettings>;
    };

    const hostId = (body.hostId || "").trim();
    const hostName = (body.hostName || "Anfitrión").trim().slice(0, 24);
    const hostAvatar = (body.hostAvatar || "👑").slice(0, 4);
    const roomName = (body.roomName || `Monopoly de ${hostName}`)
      .trim()
      .slice(0, 40);

    if (!hostId) {
      return NextResponse.json(
        { error: "Se requiere hostId para crear una sala." },
        { status: 400 }
      );
    }

    let code = generateRoomCode(6);
    for (let i = 0; i < 5; i++) {
      const exists = await getMonopolyRoomByCode(code);
      if (!exists) break;
      code = generateRoomCode(6);
    }

    const sanitizedSettings: Partial<MonopolySettings> = {
      ...DEFAULT_MONOPOLY_SETTINGS,
      startingCash: Math.max(
        800,
        Math.min(5000, Number(body.settings?.startingCash ?? 1500))
      ),
      winTarget: Math.max(0, Math.min(10000, Number(body.settings?.winTarget ?? 0))),
      goBonus: 200,
      maxPlayers: 5,
    };

    const state = createInitialMonopolyState({
      roomCode: code,
      roomName,
      hostId,
      settings: sanitizedSettings,
    });

    joinMonopolyRoom(state, {
      playerId: hostId,
      name: hostName,
      avatar: hostAvatar,
    });

    const botCount = Math.max(0, Math.min(3, Number(body.withBots ?? 0)));
    const botRoster = [
      { id: `mbot_${code}_1`, name: "Pochutla (Bot)", avatar: "🦊" },
      { id: `mbot_${code}_2`, name: "Mérida (Bot)", avatar: "🕶️" },
      { id: `mbot_${code}_3`, name: "CDMX (Bot)", avatar: "🦁" },
    ];
    for (let i = 0; i < botCount; i++) {
      joinMonopolyRoom(state, {
        playerId: botRoster[i].id,
        name: botRoster[i].name,
        avatar: botRoster[i].avatar,
        isBot: true,
      });
    }

    const stored = await createMonopolyRoom({
      code,
      name: roomName,
      hostId,
      status: "open",
      publicState: state,
    });

    return NextResponse.json(
      {
        roomCode: stored.code,
        state: stored.publicState,
        storageMode: getMonopolyStorageMode(),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error creando sala." },
      { status: 500 }
    );
  }
}
