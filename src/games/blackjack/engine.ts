import type {
  BlackjackHand,
  BlackjackPublicState,
  BlackjackServerSecrets,
  Card,
  PlayerSeat,
  Rank,
  SideBetOutcome,
  Suit,
  TableSettings,
} from "./types";

const SUITS: Suit[] = ["spades", "hearts", "diamonds", "clubs"];
const RANKS: Rank[] = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
];

export const DEFAULT_TABLE_SETTINGS: TableSettings = {
  gameMode: "dealer",
  maxSeats: 5,
  minBet: 10,
  maxBet: 2000,
  dealerHitsSoft17: false,
  deckCount: 6,
  allowSideBet: false,
  startingChips: 1000,
};

function randomUint32(): number {
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return arr[0];
  }
  return Math.floor(Math.random() * 0xffffffff);
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${randomUint32().toString(36)}`;
}

export function createShoe(deckCount = 6): Card[] {
  const shoe: Card[] = [];
  let seq = 0;
  for (let d = 0; d < deckCount; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        seq++;
        shoe.push({
          id: `c_${d}_${seq}_${rank}_${suit}`,
          suit,
          rank,
          faceUp: true,
        });
      }
    }
  }
  // Fisher-Yates cryptographic shuffle
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = randomUint32() % (i + 1);
    const tmp = shoe[i];
    shoe[i] = shoe[j];
    shoe[j] = tmp;
  }
  return shoe;
}

export function cardNumericValue(rank: Rank): number {
  if (rank === "A") return 11;
  if (rank === "K" || rank === "Q" || rank === "J") return 10;
  return parseInt(rank, 10);
}

export function isRedSuit(suit: Suit): boolean {
  return suit === "hearts" || suit === "diamonds";
}

export function evaluateCards(
  cards: Card[],
  options?: { onlyFaceUp?: boolean; isSplitHand?: boolean }
): {
  total: number;
  isSoft: boolean;
  isBlackjack: boolean;
  isBust: boolean;
} {
  const counted = options?.onlyFaceUp ? cards.filter((c) => c.faceUp) : cards;
  let total = 0;
  let aces = 0;

  for (const card of counted) {
    if (card.rank === "A") {
      aces++;
      total += 11;
    } else {
      total += cardNumericValue(card.rank);
    }
  }

  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }

  const isSoft = aces > 0 && total <= 21;
  const isBlackjack =
    !options?.isSplitHand && counted.length === 2 && total === 21;
  const isBust = total > 21;

  return { total, isSoft, isBlackjack, isBust };
}

export function evaluatePerfectPairs(
  c1: Card,
  c2: Card,
  sideBet: number
): { outcome: SideBetOutcome; payout: number } {
  if (sideBet <= 0) return { outcome: "none", payout: 0 };
  if (c1.rank !== c2.rank) return { outcome: "lose", payout: 0 };

  if (c1.suit === c2.suit) {
    return { outcome: "perfect_pair", payout: sideBet * 26 }; // 25:1 + original bet
  }
  if (isRedSuit(c1.suit) === isRedSuit(c2.suit)) {
    return { outcome: "colored_pair", payout: sideBet * 13 }; // 12:1 + original bet
  }
  return { outcome: "mixed_pair", payout: sideBet * 7 }; // 6:1 + original bet
}

export function canSplitHand(hand: BlackjackHand, seat: PlayerSeat): boolean {
  if (hand.cards.length !== 2) return false;
  if (seat.hands.length >= 2) return false;
  if (seat.chips < hand.bet) return false;
  return (
    cardNumericValue(hand.cards[0].rank) ===
    cardNumericValue(hand.cards[1].rank)
  );
}

export function canDoubleHand(hand: BlackjackHand, seat: PlayerSeat): boolean {
  if (hand.cards.length !== 2) return false;
  if (hand.isDoubled) return false;
  if (seat.chips < hand.bet) return false;
  return true;
}

export function createInitialRoomState(params: {
  roomCode: string;
  roomName: string;
  hostId: string;
  settings?: Partial<TableSettings>;
}): { state: BlackjackPublicState; secrets: BlackjackServerSecrets } {
  const settings: TableSettings = {
    ...DEFAULT_TABLE_SETTINGS,
    ...params.settings,
  };
  const shoe = createShoe(settings.deckCount);
  const state: BlackjackPublicState = {
    roomCode: params.roomCode,
    roomName: params.roomName,
    hostId: params.hostId,
    closed: false,
    phase: "betting",
    roundNumber: 0,
    pot: 0,
    settings,
    dealerCards: [],
    dealerValue: 0,
    dealerSoft: false,
    dealerBlackjack: false,
    dealerBust: false,
    seats: Array.from({ length: settings.maxSeats }, () => null),
    activeSeatIndex: null,
    turnStartedAt: null,
    shoeRemaining: shoe.length,
    shoeTotal: settings.deckCount * 52,
    lastMessage: "Mesa abierta. Toma un asiento y coloca tus fichas.",
    updatedAt: new Date().toISOString(),
  };

  return {
    state,
    secrets: {
      shoe,
      dealerHoleCard: null,
    },
  };
}

function drawCard(
  state: BlackjackPublicState,
  secrets: BlackjackServerSecrets,
  faceUp = true
): Card {
  if (secrets.shoe.length < 20) {
    secrets.shoe = createShoe(state.settings.deckCount);
  }
  const card = secrets.shoe.pop()!;
  state.shoeRemaining = secrets.shoe.length;
  return { ...card, faceUp };
}

export function seatPlayer(
  state: BlackjackPublicState,
  params: {
    seatIndex: number;
    playerId: string;
    name: string;
    avatar: string;
    chips?: number;
    isBot?: boolean;
  }
): { ok: boolean; error?: string } {
  if (params.seatIndex < 0 || params.seatIndex >= state.settings.maxSeats) {
    return { ok: false, error: "Asiento inválido." };
  }
  if (state.seats[params.seatIndex] !== null) {
    return { ok: false, error: "Ese asiento ya está ocupado." };
  }
  const existingIdx = state.seats.findIndex(
    (s) => s && s.playerId === params.playerId
  );
  if (existingIdx !== -1) {
    return { ok: false, error: "Ya estás sentado en esta mesa." };
  }

  state.seats[params.seatIndex] = {
    seatIndex: params.seatIndex,
    playerId: params.playerId,
    name: params.name,
    avatar: params.avatar,
    chips: params.chips ?? state.settings.startingChips,
    sessionNet: 0,
    isBot: params.isBot ?? false,
    isHost: params.playerId === state.hostId,
    hands: [],
    activeHandIndex: 0,
    betReady: false,
    pendingBet: 0,
    pendingSideBet: 0,
    stats: {
      handsPlayed: 0,
      wins: 0,
      blackjacks: 0,
      biggestWin: 0,
    },
  };
  state.lastMessage = `${params.name} se sentó en el asiento ${params.seatIndex + 1}.`;
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function leaveSeat(
  state: BlackjackPublicState,
  playerId: string
): { ok: boolean; error?: string } {
  const idx = state.seats.findIndex((s) => s && s.playerId === playerId);
  if (idx === -1) return { ok: false, error: "No estás sentado en esta mesa." };

  if (state.phase !== "betting" && state.phase !== "settlement") {
    return {
      ok: false,
      error: "Espera a que termine la ronda actual para levantarte.",
    };
  }

  const seat = state.seats[idx]!;
  // Refund pending bets if leaving during betting
  if (state.phase === "betting") {
    seat.pendingBet = 0;
    seat.pendingSideBet = 0;
  }

  state.seats[idx] = null;
  state.lastMessage = `${seat.name} dejó la mesa.`;
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function kickSeat(
  state: BlackjackPublicState,
  requesterId: string,
  seatIndex: number
): { ok: boolean; error?: string } {
  if (requesterId !== state.hostId) {
    return { ok: false, error: "Solo el anfitrión puede expulsar jugadores." };
  }
  if (state.phase !== "betting" && state.phase !== "settlement") {
    return {
      ok: false,
      error: "Espera a que termine la ronda actual para liberar ese asiento.",
    };
  }
  const target = state.seats[seatIndex];
  if (!target) return { ok: false, error: "Ese asiento ya está vacío." };
  if (target.playerId === state.hostId) {
    return { ok: false, error: "No puedes expulsarte a ti mismo." };
  }
  state.seats[seatIndex] = null;
  state.lastMessage = `${target.name} fue retirado de la mesa por el anfitrión.`;
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function placeBet(
  state: BlackjackPublicState,
  playerId: string,
  amount: number,
  isSideBet = false
): { ok: boolean; error?: string } {
  if (state.phase !== "betting") {
    return { ok: false, error: "Solo puedes apostar antes de repartir." };
  }
  const seat = state.seats.find((s) => s && s.playerId === playerId);
  if (!seat) return { ok: false, error: "Debes sentarte primero." };

  if (amount <= 0 || !Number.isFinite(amount)) {
    return { ok: false, error: "Monto de apuesta inválido." };
  }

  if (isSideBet) {
    if (!state.settings.allowSideBet) {
      return { ok: false, error: "Las apuestas laterales están desactivadas." };
    }
    if (seat.pendingBet <= 0) {
      return {
        ok: false,
        error: "Coloca primero tu apuesta principal antes de Perfect Pairs.",
      };
    }
    const maxSide = Math.min(200, seat.pendingBet);
    if (seat.pendingSideBet + amount > maxSide) {
      return {
        ok: false,
        error: `Perfect Pairs máximo: $${maxSide} (hasta tu apuesta principal).`,
      };
    }
    if (seat.chips < seat.pendingBet + seat.pendingSideBet + amount) {
      return { ok: false, error: "No tienes suficientes fichas." };
    }
    seat.pendingSideBet += amount;
  } else {
    if (seat.pendingBet + amount > state.settings.maxBet) {
      return {
        ok: false,
        error: `Apuesta máxima de la mesa: $${state.settings.maxBet}.`,
      };
    }
    if (seat.chips < seat.pendingBet + seat.pendingSideBet + amount) {
      return { ok: false, error: "No tienes suficientes fichas." };
    }
    seat.pendingBet += amount;
  }

  // Placing/editing chips resets ready confirmation so nobody gets rushed mid-bet
  seat.betReady = false;
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function toggleBetReady(
  state: BlackjackPublicState,
  playerId: string
): { ok: boolean; error?: string } {
  if (state.phase !== "betting") {
    return { ok: false, error: "Solo puedes confirmar apuesta antes de repartir." };
  }
  const seat = state.seats.find((s) => s && s.playerId === playerId);
  if (!seat) return { ok: false, error: "Debes sentarte primero." };

  if (!seat.betReady && seat.pendingBet < state.settings.minBet) {
    return {
      ok: false,
      error: `Coloca al menos $${state.settings.minBet} antes de confirmar.`,
    };
  }

  seat.betReady = !seat.betReady;
  state.lastMessage = seat.betReady
    ? `${seat.name} confirmó su apuesta (${seat.pendingBet}$).`
    : `${seat.name} está ajustando su apuesta.`;
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function clearBet(
  state: BlackjackPublicState,
  playerId: string
): { ok: boolean; error?: string } {
  if (state.phase !== "betting") {
    return { ok: false, error: "No puedes limpiar apuestas en juego." };
  }
  const seat = state.seats.find((s) => s && s.playerId === playerId);
  if (!seat) return { ok: false, error: "Asiento no encontrado." };
  seat.pendingBet = 0;
  seat.pendingSideBet = 0;
  seat.betReady = false;
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function rebuyChips(
  state: BlackjackPublicState,
  playerId: string,
  amount = 1000
): { ok: boolean; error?: string } {
  const seat = state.seats.find((s) => s && s.playerId === playerId);
  if (!seat) return { ok: false, error: "Asiento no encontrado." };
  if (seat.chips >= state.settings.minBet) {
    return { ok: false, error: "Aún tienes fichas para jugar." };
  }
  seat.chips += amount;
  state.lastMessage = `${seat.name} recargó $${amount} en fichas de cortesía.`;
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

function findNextPlayableSeat(
  state: BlackjackPublicState,
  startSeatIndex: number,
  wrap = false
): number | null {
  const len = state.seats.length;
  if (wrap) {
    for (let offset = 0; offset < len; offset++) {
      const i = (startSeatIndex + offset) % len;
      const seat = state.seats[i];
      if (!seat || seat.hands.length === 0) continue;
      const nextHandIdx = seat.hands.findIndex(
        (h) => !h.isStood && !h.isBust && !h.isBlackjack
      );
      if (nextHandIdx !== -1) {
        seat.activeHandIndex = nextHandIdx;
        return i;
      }
    }
    return null;
  }

  for (let i = startSeatIndex; i < len; i++) {
    const seat = state.seats[i];
    if (!seat || seat.hands.length === 0) continue;
    const nextHandIdx = seat.hands.findIndex(
      (h) => !h.isStood && !h.isBust && !h.isBlackjack
    );
    if (nextHandIdx !== -1) {
      seat.activeHandIndex = nextHandIdx;
      return i;
    }
  }
  return null;
}

export function startRound(
  state: BlackjackPublicState,
  secrets: BlackjackServerSecrets,
  options?: { requesterId?: string; force?: boolean }
): { ok: boolean; error?: string } {
  if (state.phase !== "betting") {
    return { ok: false, error: "Ya hay una ronda en progreso." };
  }

  const seatedHumans = state.seats.filter(
    (s): s is PlayerSeat => s !== null && !s.isBot
  );

  // When 2+ friends are seated, wait until everyone confirms their bet unless the Host forces start
  if (seatedHumans.length > 1 && !options?.force) {
    const waiting = seatedHumans.filter(
      (s) => s.pendingBet < state.settings.minBet || !s.betReady
    );
    if (waiting.length > 0) {
      const names = waiting.map((w) => w.name).join(", ");
      return {
        ok: false,
        error: `Esperando apuesta confirmada de: ${names}.`,
      };
    }
  }

  if (options?.force && options.requesterId !== state.hostId) {
    return {
      ok: false,
      error: "Solo el anfitrión de la mesa puede forzar el inicio.",
    };
  }

  const bettingSeats = state.seats.filter(
    (s): s is PlayerSeat => s !== null && s.pendingBet >= state.settings.minBet
  );
  const isPvP = state.settings.gameMode === "pvp";

  if (isPvP && bettingSeats.length < 2) {
    return {
      ok: false,
      error:
        "En modo Entre Amigos (Pozo 21) se necesitan al menos 2 jugadores con apuesta (o añade un Bot).",
    };
  }
  if (bettingSeats.length === 0) {
    return {
      ok: false,
      error: `Al menos un jugador debe apostar mínimo $${state.settings.minBet}.`,
    };
  }

  // Reshuffle if penetration > 75%
  if (secrets.shoe.length < state.shoeTotal * 0.25) {
    secrets.shoe = createShoe(state.settings.deckCount);
    state.shoeRemaining = secrets.shoe.length;
  }

  state.roundNumber += 1;
  state.pot = 0;
  state.dealerCards = [];
  state.dealerValue = 0;
  state.dealerSoft = false;
  state.dealerBlackjack = false;
  state.dealerBust = false;
  secrets.dealerHoleCard = null;

  // Deduct bets & initialize hands
  for (const seat of state.seats) {
    if (!seat) continue;
    if (seat.pendingBet >= state.settings.minBet) {
      const totalWager = seat.pendingBet + seat.pendingSideBet;
      seat.chips -= totalWager;
      seat.sessionNet -= totalWager;
      if (isPvP) {
        state.pot += seat.pendingBet;
      }
      seat.hands = [
        {
          id: makeId("hand"),
          cards: [],
          bet: seat.pendingBet,
          sideBet: seat.pendingSideBet,
          sideBetOutcome: "none",
          sideBetPayout: 0,
          insuranceBet: 0,
          insurancePayout: 0,
          isDoubled: false,
          isSplit: false,
          isStood: false,
          isBust: false,
          isBlackjack: false,
          outcome: "pending",
          payout: 0,
        },
      ];
      seat.activeHandIndex = 0;
    } else {
      seat.hands = [];
      seat.activeHandIndex = 0;
    }
  }

  // Deal first card to each active player, then dealer upcard (dealer mode only)
  for (const seat of bettingSeats) {
    seat.hands[0].cards.push(drawCard(state, secrets, true));
  }
  let dealerUp: Card | null = null;
  let realHole: Card | null = null;

  if (!isPvP) {
    dealerUp = drawCard(state, secrets, true);
    state.dealerCards.push(dealerUp);
  }

  // Deal second card to each active player, then dealer hole card (dealer mode only)
  for (const seat of bettingSeats) {
    seat.hands[0].cards.push(drawCard(state, secrets, true));
  }
  if (!isPvP) {
    realHole = drawCard(state, secrets, false);
    secrets.dealerHoleCard = realHole;
    // Push masked placeholder to public state so clients NEVER see the real hole card
    state.dealerCards.push({
      id: "dealer-hole-hidden",
      suit: "spades",
      rank: "A",
      faceUp: false,
    });

    const dealerVisible = evaluateCards(state.dealerCards, {
      onlyFaceUp: true,
    });
    state.dealerValue = dealerVisible.total;
    state.dealerSoft = dealerVisible.isSoft;
  }

  // Evaluate initial hands
  const sideBetWinners: string[] = [];
  for (const seat of bettingSeats) {
    const hand = seat.hands[0];
    const evalRes = evaluateCards(hand.cards);
    hand.isBlackjack = evalRes.isBlackjack;
    if (hand.isBlackjack) {
      hand.isStood = true;
    }
    if (hand.sideBet > 0) {
      const pp = evaluatePerfectPairs(
        hand.cards[0],
        hand.cards[1],
        hand.sideBet
      );
      hand.sideBetOutcome = pp.outcome;
      hand.sideBetPayout = pp.payout;
      if (pp.payout > 0) {
        seat.chips += pp.payout;
        seat.sessionNet += pp.payout;
        sideBetWinners.push(`${seat.name} (+$${pp.payout} Perfect Pairs!)`);
      }
    }
  }

  // Dealer-mode only: Insurance & dealer natural Blackjack check
  if (!isPvP && dealerUp && realHole) {
    const realDealerFull = evaluateCards([dealerUp, realHole]);
    if (dealerUp.rank === "A") {
      const anyCanInsure = bettingSeats.some(
        (s) => s.chips >= Math.floor(s.hands[0].bet / 2)
      );
      if (anyCanInsure) {
        state.phase = "insurance";
        state.activeSeatIndex = bettingSeats[0].seatIndex;
        state.turnStartedAt = new Date().toISOString();
        state.lastMessage =
          "El crupier muestra un As. ¿Deseas tomar Seguro (paga 2:1)?";
        state.updatedAt = new Date().toISOString();
        return { ok: true };
      }
    }

    if (realDealerFull.isBlackjack) {
      revealAndSettle(state, secrets);
      return { ok: true };
    }
  }

  const nextSeat = findNextPlayableSeat(state, 0);
  if (nextSeat === null) {
    // All players got natural Blackjack!
    revealAndSettle(state, secrets);
    return { ok: true };
  }

  state.phase = "playing";
  state.activeSeatIndex = nextSeat;
  state.turnStartedAt = new Date().toISOString();
  const activeName = state.seats[nextSeat]!.name;
  state.lastMessage =
    sideBetWinners.length > 0
      ? `${sideBetWinners.join(" · ")} — Turno de ${activeName}.`
      : `Ronda #${state.roundNumber} iniciada. Turno de ${activeName}.`;
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function handleInsurance(
  state: BlackjackPublicState,
  secrets: BlackjackServerSecrets,
  playerId: string,
  accept: boolean
): { ok: boolean; error?: string } {
  if (state.phase !== "insurance") {
    return { ok: false, error: "No estamos en fase de seguro." };
  }
  if (state.activeSeatIndex === null) {
    return { ok: false, error: "No hay turno activo." };
  }
  const seat = state.seats[state.activeSeatIndex];
  if (!seat || seat.playerId !== playerId) {
    return { ok: false, error: "No es tu turno para decidir seguro." };
  }

  const hand = seat.hands[0];
  if (accept) {
    const cost = Math.floor(hand.bet / 2);
    if (seat.chips < cost) {
      return { ok: false, error: "No tienes suficientes fichas para el seguro." };
    }
    seat.chips -= cost;
    seat.sessionNet -= cost;
    hand.insuranceBet = cost;
  }

  // Find next seated player with a hand
  let nextInsureIdx: number | null = null;
  for (let i = state.activeSeatIndex + 1; i < state.seats.length; i++) {
    const s = state.seats[i];
    if (s && s.hands.length > 0) {
      nextInsureIdx = i;
      break;
    }
  }

  if (nextInsureIdx !== null) {
    state.activeSeatIndex = nextInsureIdx;
    state.lastMessage = `Turno de ${state.seats[nextInsureIdx]!.name} para decidir Seguro.`;
    state.updatedAt = new Date().toISOString();
    return { ok: true };
  }

  // All insurance decisions made — check dealer Blackjack
  const dealerUp = state.dealerCards[0];
  const realHole = secrets.dealerHoleCard!;
  const dealerEval = evaluateCards([dealerUp, realHole]);

  if (dealerEval.isBlackjack) {
    revealAndSettle(state, secrets);
    return { ok: true };
  }

  // Dealer does NOT have Blackjack -> insurance bets are lost, proceed to play
  const nextSeat = findNextPlayableSeat(state, 0);
  if (nextSeat === null) {
    revealAndSettle(state, secrets);
    return { ok: true };
  }

  state.phase = "playing";
  state.activeSeatIndex = nextSeat;
  state.lastMessage = `El crupier no tiene Blackjack. Turno de ${state.seats[nextSeat]!.name}.`;
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

function advanceTurn(
  state: BlackjackPublicState,
  secrets: BlackjackServerSecrets,
  customPrefix?: string
): void {
  if (state.activeSeatIndex === null) {
    revealAndSettle(state, secrets);
    return;
  }

  const isPvP = state.settings.gameMode === "pvp";

  if (!isPvP) {
    const currentSeat = state.seats[state.activeSeatIndex];
    if (currentSeat) {
      const nextHandInSeat = currentSeat.hands.findIndex(
        (h, idx) =>
          idx > currentSeat.activeHandIndex &&
          !h.isStood &&
          !h.isBust &&
          !h.isBlackjack
      );
      if (nextHandInSeat !== -1) {
        currentSeat.activeHandIndex = nextHandInSeat;
        state.lastMessage = `${currentSeat.name} juega su mano #${nextHandInSeat + 1}.`;
        state.updatedAt = new Date().toISOString();
        return;
      }
    }
  }

  const nextSeat = findNextPlayableSeat(
    state,
    state.activeSeatIndex + 1,
    isPvP
  );
  if (nextSeat !== null) {
    state.activeSeatIndex = nextSeat;
    state.turnStartedAt = new Date().toISOString();
    const nextName = state.seats[nextSeat]!.name;
    state.lastMessage = customPrefix
      ? `${customPrefix} · Turno de ${nextName}.`
      : `Turno de ${nextName}.`;
    state.updatedAt = new Date().toISOString();
    return;
  }

  // No more players left -> Showdown / Dealer's turn and settlement
  revealAndSettle(state, secrets);
}

export function playerAction(
  state: BlackjackPublicState,
  secrets: BlackjackServerSecrets,
  playerId: string,
  action: "hit" | "stand" | "double" | "split"
): { ok: boolean; error?: string } {
  if (state.phase !== "playing" || state.activeSeatIndex === null) {
    return { ok: false, error: "No hay una mano activa en juego." };
  }

  const seat = state.seats[state.activeSeatIndex];
  if (!seat || seat.playerId !== playerId) {
    return { ok: false, error: "No es tu turno." };
  }

  const hand = seat.hands[seat.activeHandIndex];
  if (!hand || hand.isStood || hand.isBust || hand.isBlackjack) {
    return { ok: false, error: "Esta mano ya finalizó." };
  }

  const isPvP = state.settings.gameMode === "pvp";

  if (action === "hit") {
    hand.cards.push(drawCard(state, secrets, true));
    const res = evaluateCards(hand.cards, { isSplitHand: hand.isSplit });
    if (res.isBust) {
      hand.isBust = true;
      hand.isStood = true;
      hand.outcome = "bust";
      if (isPvP) {
        // Keep outcome secret until Showdown!
        advanceTurn(state, secrets, `${seat.name} tomó carta`);
      } else {
        state.lastMessage = `${seat.name} se pasó (${res.total}).`;
        advanceTurn(state, secrets);
      }
    } else if (res.total === 21) {
      hand.isStood = true;
      if (isPvP) {
        advanceTurn(state, secrets, `${seat.name} tomó carta`);
      } else {
        state.lastMessage = `${seat.name} llegó a 21!`;
        advanceTurn(state, secrets);
      }
    } else if (isPvP) {
      // In PvP round-robin mode: 1 card per turn, then pass turn immediately!
      advanceTurn(state, secrets, `${seat.name} tomó una carta`);
    } else {
      state.lastMessage = `${seat.name} pidió carta (${res.total}).`;
      state.updatedAt = new Date().toISOString();
    }
    return { ok: true };
  }

  if (action === "stand") {
    hand.isStood = true;
    const res = evaluateCards(hand.cards, { isSplitHand: hand.isSplit });
    if (isPvP) {
      advanceTurn(
        state,
        secrets,
        `${seat.name} se plantó y bajó sus cartas 🔒`
      );
    } else {
      state.lastMessage = `${seat.name} se plantó en ${res.total}.`;
      advanceTurn(state, secrets);
    }
    return { ok: true };
  }

  if (action === "double") {
    if (!canDoubleHand(hand, seat)) {
      return { ok: false, error: "No puedes doblar en esta mano." };
    }
    seat.chips -= hand.bet;
    seat.sessionNet -= hand.bet;
    if (state.settings.gameMode === "pvp") {
      state.pot += hand.bet;
    }
    hand.bet *= 2;
    hand.isDoubled = true;
    hand.cards.push(drawCard(state, secrets, true));
    const res = evaluateCards(hand.cards, { isSplitHand: hand.isSplit });
    if (res.isBust) {
      hand.isBust = true;
      hand.outcome = "bust";
      state.lastMessage = `${seat.name} dobló y se pasó (${res.total}).`;
    } else {
      state.lastMessage = `${seat.name} dobló y se plantó en ${res.total}.`;
    }
    hand.isStood = true;
    advanceTurn(state, secrets);
    return { ok: true };
  }

  if (action === "split") {
    if (!canSplitHand(hand, seat)) {
      return { ok: false, error: "No puedes dividir esta mano." };
    }
    seat.chips -= hand.bet;
    seat.sessionNet -= hand.bet;
    if (state.settings.gameMode === "pvp") {
      state.pot += hand.bet;
    }

    const secondCard = hand.cards.pop()!;
    hand.isSplit = true;
    const newHand: BlackjackHand = {
      id: makeId("hand"),
      cards: [secondCard],
      bet: hand.bet,
      sideBet: 0,
      sideBetOutcome: "none",
      sideBetPayout: 0,
      insuranceBet: 0,
      insurancePayout: 0,
      isDoubled: false,
      isSplit: true,
      isStood: false,
      isBust: false,
      isBlackjack: false,
      outcome: "pending",
      payout: 0,
    };

    hand.cards.push(drawCard(state, secrets, true));
    newHand.cards.push(drawCard(state, secrets, true));
    seat.hands.splice(seat.activeHandIndex + 1, 0, newHand);

    const firstEval = evaluateCards(hand.cards, { isSplitHand: true });
    if (firstEval.total === 21) {
      hand.isStood = true;
      advanceTurn(state, secrets);
    } else {
      state.lastMessage = `${seat.name} dividió su par en 2 manos.`;
      state.updatedAt = new Date().toISOString();
    }
    return { ok: true };
  }

  return { ok: false, error: "Acción desconocida." };
}

function revealAndSettle(
  state: BlackjackPublicState,
  secrets: BlackjackServerSecrets
): void {
  state.phase = "dealer_turn";
  state.activeSeatIndex = null;
  state.turnStartedAt = null;

  // PvP Mode ("Entre Amigos — El más cercano a 21 gana el pozo")
  if (state.settings.gameMode === "pvp") {
    const contenders: Array<{
      seat: PlayerSeat;
      hand: BlackjackHand;
      total: number;
      rankScore: number;
    }> = [];

    for (const seat of state.seats) {
      if (!seat || seat.hands.length === 0) continue;
      for (const hand of seat.hands) {
        seat.stats.handsPlayed += 1;
        const pEval = evaluateCards(hand.cards, { isSplitHand: hand.isSplit });
        if (hand.isBust || pEval.isBust) {
          hand.outcome = "bust";
          hand.payout = 0;
        } else {
          contenders.push({
            seat,
            hand,
            total: pEval.total,
            rankScore: hand.isBlackjack ? 21.5 : pEval.total,
          });
        }
      }
    }

    if (contenders.length === 0) {
      // Everyone busted -> refund original bets
      for (const seat of state.seats) {
        if (!seat) continue;
        for (const hand of seat.hands) {
          hand.outcome = "push";
          hand.payout = hand.bet;
          seat.chips += hand.bet;
          seat.sessionNet += hand.bet;
        }
      }
      state.phase = "settlement";
      state.lastMessage =
        "¡Todos se pasaron de 21! Se devuelven las apuestas.";
      state.updatedAt = new Date().toISOString();
      return;
    }

    const bestScore = Math.max(...contenders.map((c) => c.rankScore));
    const winners = contenders.filter((c) => c.rankScore === bestScore);
    const share = Math.floor(state.pot / winners.length);
    const remainder = state.pot - share * winners.length;

    for (const item of contenders) {
      const winIdx = winners.indexOf(item);
      if (winIdx !== -1) {
        const prize = share + (winIdx === 0 ? remainder : 0);
        item.hand.outcome = item.hand.isBlackjack ? "blackjack" : "win";
        item.hand.payout = prize;
        item.seat.chips += prize;
        item.seat.sessionNet += prize;
        item.seat.stats.wins += 1;
        if (item.hand.isBlackjack) item.seat.stats.blackjacks += 1;
        const profit = prize - item.hand.bet;
        if (profit > item.seat.stats.biggestWin) {
          item.seat.stats.biggestWin = profit;
        }
      } else {
        item.hand.outcome = "lose";
        item.hand.payout = 0;
      }
    }

    state.phase = "settlement";
    const winningTotalLabel = bestScore === 21.5 ? "Blackjack 21" : `${bestScore}`;
    if (winners.length === 1) {
      state.lastMessage = `🏆 ¡${winners[0].seat.name} gana el pozo de $${state.pot} con ${winningTotalLabel}!`;
    } else {
      const names = winners.map((w) => w.seat.name).join(" y ");
      state.lastMessage = `🤝 Empate en ${winningTotalLabel} entre ${names} — se reparten $${state.pot}.`;
    }
    state.updatedAt = new Date().toISOString();
    return;
  }

  // Reveal dealer's real hole card
  if (secrets.dealerHoleCard) {
    const revealed: Card = { ...secrets.dealerHoleCard, faceUp: true };
    if (state.dealerCards.length >= 2) {
      state.dealerCards[1] = revealed;
    } else {
      state.dealerCards.push(revealed);
    }
    secrets.dealerHoleCard = null;
  }

  let dealerEval = evaluateCards(state.dealerCards);
  state.dealerBlackjack = dealerEval.isBlackjack;

  // Dealer only draws if at least one player hand is alive (not bust & not natural BJ)
  const hasLivePlayerHand = state.seats.some(
    (seat) =>
      seat !== null &&
      seat.hands.some((h) => !h.isBust && !h.isBlackjack)
  );

  if (!dealerEval.isBlackjack && hasLivePlayerHand) {
    while (
      dealerEval.total < 17 ||
      (state.settings.dealerHitsSoft17 &&
        dealerEval.total === 17 &&
        dealerEval.isSoft)
    ) {
      state.dealerCards.push(drawCard(state, secrets, true));
      dealerEval = evaluateCards(state.dealerCards);
    }
  }

  state.dealerValue = dealerEval.total;
  state.dealerSoft = dealerEval.isSoft;
  state.dealerBust = dealerEval.isBust;

  // Settle every hand
  for (const seat of state.seats) {
    if (!seat || seat.hands.length === 0) continue;

    for (const hand of seat.hands) {
      seat.stats.handsPlayed += 1;

      // Insurance payout if dealer has Blackjack
      if (hand.insuranceBet > 0 && dealerEval.isBlackjack) {
        hand.insurancePayout = hand.insuranceBet * 3; // 2:1 + original insurance bet
        seat.chips += hand.insurancePayout;
        seat.sessionNet += hand.insurancePayout;
      }

      const pEval = evaluateCards(hand.cards, { isSplitHand: hand.isSplit });

      if (hand.isBust || pEval.isBust) {
        hand.outcome = "bust";
        hand.payout = 0;
      } else if (hand.isBlackjack && !dealerEval.isBlackjack) {
        hand.outcome = "blackjack";
        hand.payout = hand.bet + Math.floor(hand.bet * 1.5); // 3:2
        seat.chips += hand.payout;
        seat.sessionNet += hand.payout;
        seat.stats.wins += 1;
        seat.stats.blackjacks += 1;
        const profit = hand.payout - hand.bet;
        if (profit > seat.stats.biggestWin) seat.stats.biggestWin = profit;
      } else if (dealerEval.isBlackjack && !hand.isBlackjack) {
        hand.outcome = "lose";
        hand.payout = 0;
      } else if (hand.isBlackjack && dealerEval.isBlackjack) {
        hand.outcome = "push";
        hand.payout = hand.bet;
        seat.chips += hand.payout;
        seat.sessionNet += hand.payout;
      } else if (dealerEval.isBust || pEval.total > dealerEval.total) {
        hand.outcome = "win";
        hand.payout = hand.bet * 2;
        seat.chips += hand.payout;
        seat.sessionNet += hand.payout;
        seat.stats.wins += 1;
        const profit = hand.payout - hand.bet;
        if (profit > seat.stats.biggestWin) seat.stats.biggestWin = profit;
      } else if (pEval.total === dealerEval.total) {
        hand.outcome = "push";
        hand.payout = hand.bet;
        seat.chips += hand.payout;
        seat.sessionNet += hand.payout;
      } else {
        hand.outcome = "lose";
        hand.payout = 0;
      }
    }
  }

  state.phase = "settlement";
  if (dealerEval.isBlackjack) {
    state.lastMessage = "El crupier tiene Blackjack 21.";
  } else if (dealerEval.isBust) {
    state.lastMessage = `¡El crupier se pasó con ${dealerEval.total}! Pagan todas las manos activas.`;
  } else {
    state.lastMessage = `El crupier cerró en ${dealerEval.total}.`;
  }
  state.updatedAt = new Date().toISOString();
}

export function resetForNextRound(state: BlackjackPublicState): {
  ok: boolean;
  error?: string;
} {
  if (state.phase !== "settlement") {
    return { ok: false, error: "La ronda actual aún no termina." };
  }
  state.phase = "betting";
  state.pot = 0;
  state.dealerCards = [];
  state.dealerValue = 0;
  state.dealerSoft = false;
  state.dealerBlackjack = false;
  state.dealerBust = false;
  state.activeSeatIndex = null;
  state.turnStartedAt = null;

  for (const seat of state.seats) {
    if (!seat) continue;
    seat.hands = [];
    seat.activeHandIndex = 0;
    // Keep previous bet amount pre-filled if player can still afford it (nice UX!)
    if (seat.chips < seat.pendingBet) {
      seat.pendingBet = 0;
    }
    seat.pendingSideBet = 0;
    // Require explicit confirmation each round so nobody misses out on adjusting their bet
    seat.betReady = false;
  }

  state.lastMessage = "Nueva ronda abierta. Ajusta tu apuesta y presiona Repartir.";
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}
