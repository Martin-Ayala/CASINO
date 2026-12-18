import { NextResponse } from "next/server";
import {
  createInitialRoomState,
  DEFAULT_TABLE_SETTINGS,
  seatPlayer,
} from "@/games/blackjack/engine";
import type { TableSettings } from "@/games/blackjack/types";
import { getCasinoSettings } from "@/lib/casino-settings";
import {
  createStoredRoom,
  getStorageMode,
  getStoredRoomByCode,
  listOpenRooms,
} from "@/lib/room-store";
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
    const rooms = await listOpenRooms();
    return NextResponse.json({
      rooms,
      storageMode: getStorageMode(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Error listando salas.";
    return NextResponse.json({ error: message }, { status: 500 });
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
      autoSeatHost?: boolean;
      withBots?: number;
      settings?: Partial<TableSettings>;
    };

    const hostId = (body.hostId || "").trim();
    const hostName = (body.hostName || "Anfitrión").trim().slice(0, 24);
    const hostAvatar = (body.hostAvatar || "👑").slice(0, 4);
    const roomName = (body.roomName || `Mesa de ${hostName}`)
      .trim()
      .slice(0, 40);

    if (!hostId) {
      return NextResponse.json(
        { error: "Se requiere hostId para crear una sala." },
        { status: 400 }
      );
    }

    // Generate unique room code
    let code = generateRoomCode(6);
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await getStoredRoomByCode(code);
      if (!existing) break;
      code = generateRoomCode(6);
    }

    const sanitizedSettings: Partial<TableSettings> = {
      ...DEFAULT_TABLE_SETTINGS,
      gameMode: body.settings?.gameMode === "pvp" ? "pvp" : "dealer",
      minBet: Math.max(5, Math.min(500, Number(body.settings?.minBet ?? 10))),
      maxBet: Math.max(
        100,
        Math.min(10000, Number(body.settings?.maxBet ?? 2000))
      ),
      startingChips: Math.max(
        200,
        Math.min(50000, Number(body.settings?.startingChips ?? 1000))
      ),
      dealerHitsSoft17: Boolean(body.settings?.dealerHitsSoft17 ?? false),
      allowSideBet: false,
      maxSeats: 5,
      deckCount: 6,
    };

    const { state, secrets } = createInitialRoomState({
      roomCode: code,
      roomName,
      hostId,
      settings: sanitizedSettings,
    });

    if (body.autoSeatHost !== false) {
      seatPlayer(state, {
        seatIndex: 2, // Center seat
        playerId: hostId,
        name: hostName,
        avatar: hostAvatar,
      });
    }

    const botCount = Math.max(0, Math.min(2, Number(body.withBots ?? 0)));
    const botRoster = [
      { seatIndex: 1, id: `bot_${code}_1`, name: "Sofía (Bot)", avatar: "🦊" },
      { seatIndex: 3, id: `bot_${code}_2`, name: "Mateo (Bot)", avatar: "🕶️" },
    ];
    for (let i = 0; i < botCount; i++) {
      const b = botRoster[i];
      seatPlayer(state, {
        seatIndex: b.seatIndex,
        playerId: b.id,
        name: b.name,
        avatar: b.avatar,
        isBot: true,
      });
    }

    const stored = await createStoredRoom({
      code,
      gameType: "blackjack",
      name: roomName,
      hostId,
      status: "open",
      publicState: state,
      secrets,
    });

    return NextResponse.json(
      {
        roomCode: stored.code,
        state: stored.publicState,
        storageMode: getStorageMode(),
      },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "No se pudo crear la sala.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
