import { NextResponse } from "next/server";
import { decideBotAction } from "@/games/blackjack/bot";
import {
  clearBet,
  handleInsurance,
  placeBet,
  playerAction,
  rebuyChips,
  resetForNextRound,
  startRound,
  toggleBetReady,
} from "@/games/blackjack/engine";
import type {
  BlackjackActionType,
  BlackjackPublicState,
  BlackjackServerSecrets,
} from "@/games/blackjack/types";
import { getCasinoSettings } from "@/lib/casino-settings";
import {
  getStorageMode,
  getStoredRoomByCode,
  updateStoredRoom,
} from "@/lib/room-store";

export const dynamic = "force-dynamic";

function resolveBotTurns(
  state: BlackjackPublicState,
  secrets: BlackjackServerSecrets
) {
  let safety = 0;
  while (safety < 24) {
    safety++;
    if (state.phase === "insurance" && state.activeSeatIndex !== null) {
      const seat = state.seats[state.activeSeatIndex];
      if (!seat || !seat.isBot) break;
      handleInsurance(state, secrets, seat.playerId, false);
      continue;
    }
    if (state.phase === "playing" && state.activeSeatIndex !== null) {
      const seat = state.seats[state.activeSeatIndex];
      if (!seat || !seat.isBot) break;
      const hand = seat.hands[seat.activeHandIndex];
      if (!hand) break;
      const decision = decideBotAction(hand, seat, state.dealerCards[0]);
      const res = playerAction(state, secrets, seat.playerId, decision);
      if (!res.ok) {
        // Fallback to stand if action wasn't legal
        playerAction(state, secrets, seat.playerId, "stand");
      }
      continue;
    }
    break;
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
      action: BlackjackActionType;
      playerId: string;
      amount?: number;
      isSideBet?: boolean;
      force?: boolean;
    };

    const state = room.publicState;
    const secrets = room.secrets;

    let result: { ok: boolean; error?: string } = {
      ok: false,
      error: "Acción desconocida.",
    };

    switch (body.action) {
      case "place_bet":
        result = placeBet(
          state,
          body.playerId,
          Number(body.amount ?? 0),
          Boolean(body.isSideBet)
        );
        break;
      case "clear_bet":
        result = clearBet(state, body.playerId);
        break;
      case "toggle_ready": {
        result = toggleBetReady(state, body.playerId);
        // If ALL seated humans are now ready (2+ players or 1 player who confirmed), auto-start the round!
        if (result.ok) {
          const humans = state.seats.filter((s) => s !== null && !s.isBot);
          const allReady =
            humans.length > 0 &&
            humans.every(
              (s) => s !== null && s.betReady && s.pendingBet >= state.settings.minBet
            );
          if (allReady) {
            for (const seat of state.seats) {
              if (seat && seat.isBot) {
                if (seat.chips < state.settings.minBet) {
                  seat.chips += state.settings.startingChips;
                }
                if (seat.pendingBet < state.settings.minBet) {
                  seat.pendingBet = Math.min(
                    seat.chips,
                    Math.max(state.settings.minBet, 50)
                  );
                  seat.betReady = true;
                }
              }
            }
            const started = startRound(state, secrets, {
              requesterId: body.playerId,
            });
            if (started.ok) {
              resolveBotTurns(state, secrets);
            }
          }
        }
        break;
      }
      case "rebuy":
        result = rebuyChips(state, body.playerId, Number(body.amount ?? 1000));
        break;
      case "start_round": {
        // Auto-place reasonable bets for any seated bots before dealing
        for (const seat of state.seats) {
          if (seat && seat.isBot) {
            if (seat.chips < state.settings.minBet) {
              seat.chips += state.settings.startingChips;
            }
            if (seat.pendingBet < state.settings.minBet) {
              const botBet = Math.min(
                seat.chips,
                Math.max(state.settings.minBet, 50)
              );
              seat.pendingBet = botBet;
              seat.betReady = true;
            }
          }
        }
        result = startRound(state, secrets, {
          requesterId: body.playerId,
          force: Boolean(body.force),
        });
        if (result.ok) {
          resolveBotTurns(state, secrets);
        }
        break;
      }
      case "hit":
      case "stand":
      case "double":
      case "split":
        result = playerAction(state, secrets, body.playerId, body.action);
        if (result.ok) {
          resolveBotTurns(state, secrets);
        }
        break;
      case "insurance_accept":
        result = handleInsurance(state, secrets, body.playerId, true);
        if (result.ok) {
          resolveBotTurns(state, secrets);
        }
        break;
      case "insurance_decline":
        result = handleInsurance(state, secrets, body.playerId, false);
        if (result.ok) {
          resolveBotTurns(state, secrets);
        }
        break;
      case "next_round":
        result = resetForNextRound(state);
        break;
      default:
        result = { ok: false, error: "Acción no soportada." };
    }

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    room.status = state.phase === "betting" ? "open" : "playing";
    await updateStoredRoom(room);

    return NextResponse.json({
      state: room.publicState,
      storageMode: getStorageMode(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Error ejecutando acción.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
