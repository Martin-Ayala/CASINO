import { NextResponse } from "next/server";
import {
  joinMonopolyRoom,
  removeMonopolyPlayer,
} from "@/games/monopoly/engine";
import { getCasinoSettings } from "@/lib/casino-settings";
import {
  getMonopolyRoomByCode,
  getMonopolyStorageMode,
  updateMonopolyRoom,
} from "@/lib/monopoly-store";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ roomCode: string }> }
) {
  try {
    const cfg = await getCasinoSettings();
    if (!cfg.isActive) {
      return NextResponse.json(
        { error: cfg.maintenanceMessage, disabled: true },
        { status: 503 }
      );
    }
    const { roomCode } = await context.params;
    const room = await getMonopolyRoomByCode(roomCode);
    if (!room) {
      return NextResponse.json(
        { error: "Sala de Monopoly no encontrada." },
        { status: 404 }
      );
    }
    return NextResponse.json({
      state: room.publicState,
      storageMode: getMonopolyStorageMode(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cargando la sala." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ roomCode: string }> }
) {
  try {
    const cfg = await getCasinoSettings();
    if (!cfg.isActive) {
      return NextResponse.json(
        { error: cfg.maintenanceMessage, disabled: true },
        { status: 503 }
      );
    }
    const { roomCode } = await context.params;
    const room = await getMonopolyRoomByCode(roomCode);
    if (!room) {
      return NextResponse.json({ error: "Sala no encontrada." }, { status: 404 });
    }

    const body = (await request.json()) as {
      type: "join" | "leave" | "add_bot" | "kick" | "close_room";
      playerId: string;
      targetPlayerId?: string;
      name?: string;
      avatar?: string;
    };

    const state = room.publicState;

    if (body.type === "join") {
      const res = joinMonopolyRoom(state, {
        playerId: body.playerId,
        name: (body.name || "Jugador").trim().slice(0, 24),
        avatar: (body.avatar || "🎩").slice(0, 4),
      });
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
    } else if (body.type === "leave") {
      const res = removeMonopolyPlayer(state, body.playerId, body.playerId);
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
    } else if (body.type === "kick") {
      if (!body.targetPlayerId) {
        return NextResponse.json({ error: "Falta targetPlayerId." }, { status: 400 });
      }
      const res = removeMonopolyPlayer(
        state,
        body.playerId,
        body.targetPlayerId
      );
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
    } else if (body.type === "add_bot") {
      const botNames = ["Oaxaca", "Yucatán", "Cancún", "Vegas", "Monterrey"];
      const botAvatars = ["🦊", "🕶️", "💎", "🦁", "🎲"];
      const idx = state.players.length;
      const res = joinMonopolyRoom(state, {
        playerId: `mbot_${room.code}_${Date.now().toString(36)}`,
        name: `${botNames[idx % botNames.length]} (Bot)`,
        avatar: botAvatars[idx % botAvatars.length],
        isBot: true,
      });
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
    } else if (body.type === "close_room") {
      if (body.playerId !== state.hostId) {
        return NextResponse.json(
          { error: "Solo el anfitrión puede cerrar la sala." },
          { status: 403 }
        );
      }
      state.closed = true;
      state.lastMessage = "La partida fue cerrada por el anfitrión.";
      state.updatedAt = new Date().toISOString();
      room.status = "closed";
    } else {
      return NextResponse.json({ error: "Acción inválida." }, { status: 400 });
    }

    await updateMonopolyRoom(room);
    return NextResponse.json({
      state: room.publicState,
      storageMode: getMonopolyStorageMode(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error actualizando sala." },
      { status: 500 }
    );
  }
}
