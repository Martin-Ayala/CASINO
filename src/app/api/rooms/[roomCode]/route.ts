import { NextResponse } from "next/server";
import { kickSeat, leaveSeat, seatPlayer } from "@/games/blackjack/engine";
import { getCasinoSettings } from "@/lib/casino-settings";
import {
  getStorageMode,
  getStoredRoomByCode,
  updateStoredRoom,
} from "@/lib/room-store";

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
    const room = await getStoredRoomByCode(roomCode);
    if (!room) {
      return NextResponse.json(
        { error: "Sala no encontrada. Verifica el código." },
        { status: 404 }
      );
    }
    return NextResponse.json({
      state: room.publicState,
      storageMode: getStorageMode(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Error cargando la sala.";
    return NextResponse.json({ error: message }, { status: 500 });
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
    const room = await getStoredRoomByCode(roomCode);
    if (!room) {
      return NextResponse.json(
        { error: "Sala no encontrada." },
        { status: 404 }
      );
    }

    const body = (await request.json()) as {
      type: "sit" | "leave" | "add_bot" | "remove_bot" | "kick" | "close_room";
      seatIndex?: number;
      playerId: string;
      name?: string;
      avatar?: string;
    };

    const state = room.publicState;

    if (body.type === "sit") {
      if (typeof body.seatIndex !== "number") {
        return NextResponse.json(
          { error: "Falta el número de asiento." },
          { status: 400 }
        );
      }
      const res = seatPlayer(state, {
        seatIndex: body.seatIndex,
        playerId: body.playerId,
        name: (body.name || "Jugador").trim().slice(0, 24),
        avatar: (body.avatar || "🎩").slice(0, 4),
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
    } else if (body.type === "leave") {
      const res = leaveSeat(state, body.playerId);
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
    } else if (body.type === "add_bot") {
      const emptyIdx =
        typeof body.seatIndex === "number" && state.seats[body.seatIndex] === null
          ? body.seatIndex
          : state.seats.findIndex((s) => s === null);
      if (emptyIdx === -1) {
        return NextResponse.json(
          { error: "No hay asientos libres para añadir un bot." },
          { status: 400 }
        );
      }
      const botNames = ["Sofía", "Mateo", "Valentina", "Lucas", "Elena"];
      const botAvatars = ["🦊", "🕶️", "💎", "🦁", "🎲"];
      const res = seatPlayer(state, {
        seatIndex: emptyIdx,
        playerId: `bot_${room.code}_${emptyIdx}_${Date.now().toString(36)}`,
        name: `${botNames[emptyIdx % botNames.length]} (Bot)`,
        avatar: botAvatars[emptyIdx % botAvatars.length],
        isBot: true,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
    } else if (body.type === "remove_bot") {
      if (typeof body.seatIndex !== "number") {
        return NextResponse.json({ error: "Asiento inválido." }, { status: 400 });
      }
      const target = state.seats[body.seatIndex];
      if (!target || !target.isBot) {
        return NextResponse.json(
          { error: "Ese asiento no contiene un bot." },
          { status: 400 }
        );
      }
      const res = leaveSeat(state, target.playerId);
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
    } else if (body.type === "kick") {
      if (typeof body.seatIndex !== "number") {
        return NextResponse.json({ error: "Asiento inválido." }, { status: 400 });
      }
      const res = kickSeat(state, body.playerId, body.seatIndex);
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
    } else if (body.type === "close_room") {
      if (body.playerId !== state.hostId) {
        return NextResponse.json(
          { error: "Solo el anfitrión puede cerrar la mesa." },
          { status: 403 }
        );
      }
      state.closed = true;
      state.lastMessage = "La mesa fue cerrada por el anfitrión.";
      state.updatedAt = new Date().toISOString();
      room.status = "closed";
    } else {
      return NextResponse.json({ error: "Acción inválida." }, { status: 400 });
    }

    await updateStoredRoom(room);
    return NextResponse.json({
      state: room.publicState,
      storageMode: getStorageMode(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Error actualizando el asiento.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
