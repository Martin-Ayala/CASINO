import { NextResponse } from "next/server";
import {
  buildHouse,
  buyPendingProperty,
  endTurn,
  payBail,
  resolveMonopolyBotTurns,
  rollDice,
  skipPendingPurchase,
  startMonopolyGame,
} from "@/games/monopoly/engine";
import type { MonopolyActionType } from "@/games/monopoly/types";
import { getCasinoSettings } from "@/lib/casino-settings";
import {
  getMonopolyRoomByCode,
  getMonopolyStorageMode,
  updateMonopolyRoom,
} from "@/lib/monopoly-store";

export const dynamic = "force-dynamic";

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
      action: MonopolyActionType;
      playerId: string;
      tileIndex?: number;
    };

    const state = room.publicState;
    let res: { ok: boolean; error?: string } = {
      ok: false,
      error: "Acción desconocida.",
    };

    switch (body.action) {
      case "start_game":
        res = startMonopolyGame(state, body.playerId);
        if (res.ok) resolveMonopolyBotTurns(state);
        break;
      case "roll_dice":
        res = rollDice(state, body.playerId);
        if (res.ok) resolveMonopolyBotTurns(state);
        break;
      case "buy_property":
        res = buyPendingProperty(state, body.playerId);
        break;
      case "skip_purchase":
        res = skipPendingPurchase(state, body.playerId);
        break;
      case "build_house":
        res = buildHouse(state, body.playerId, Number(body.tileIndex ?? -1));
        break;
      case "pay_bail":
        res = payBail(state, body.playerId);
        break;
      case "end_turn":
        res = endTurn(state, body.playerId);
        if (res.ok) resolveMonopolyBotTurns(state);
        break;
      default:
        res = { ok: false, error: "Acción no soportada." };
    }

    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }

    room.status =
      state.phase === "lobby"
        ? "open"
        : state.phase === "finished"
        ? "closed"
        : "playing";

    await updateMonopolyRoom(room);
    return NextResponse.json({
      state: room.publicState,
      storageMode: getMonopolyStorageMode(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error ejecutando acción." },
      { status: 500 }
    );
  }
}
