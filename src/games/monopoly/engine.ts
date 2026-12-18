import { getGroupTileIndices, MONOPOLY_BOARD, PLAYER_COLORS } from "./board";
import type {
  MonopolyLogEntry,
  MonopolyPlayer,
  MonopolyPublicState,
  MonopolySettings,
} from "./types";

export const DEFAULT_MONOPOLY_SETTINGS: MonopolySettings = {
  startingCash: 1500,
  goBonus: 200,
  maxPlayers: 5,
  winTarget: 0, // 0 = last standing, or e.g. 3500 for fast express mode
};

function randInt(min: number, max: number): number {
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return min + (arr[0] % (max - min + 1));
  }
  return min + Math.floor(Math.random() * (max - min + 1));
}

function addLog(
  state: MonopolyPublicState,
  text: string,
  tone: MonopolyLogEntry["tone"] = "info"
) {
  state.logs = [
    {
      id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      text,
      tone,
      timestamp: Date.now(),
    },
    ...state.logs,
  ].slice(0, 20);
  state.lastMessage = text;
}

export function createInitialMonopolyState(params: {
  roomCode: string;
  roomName: string;
  hostId: string;
  settings?: Partial<MonopolySettings>;
}): MonopolyPublicState {
  const settings: MonopolySettings = {
    ...DEFAULT_MONOPOLY_SETTINGS,
    ...params.settings,
  };

  const properties: MonopolyPublicState["properties"] = {};
  for (const tile of MONOPOLY_BOARD) {
    if (tile.kind === "property") {
      properties[tile.index] = { ownerId: null, level: 0 };
    }
  }

  return {
    roomCode: params.roomCode,
    roomName: params.roomName,
    hostId: params.hostId,
    closed: false,
    phase: "lobby",
    turnNumber: 0,
    settings,
    players: [],
    activePlayerIndex: 0,
    properties,
    freeParkingPot: 100, // Small starter jackpot!
    lastDice: null,
    doublesStreak: 0,
    canRollAgain: false,
    pendingPurchaseTile: null,
    lastChanceCard: null,
    winnerId: null,
    lastMessage: "Sala creada. Esperando a tus amigos para iniciar Monopoly Royale.",
    logs: [],
    updatedAt: new Date().toISOString(),
  };
}

export function joinMonopolyRoom(
  state: MonopolyPublicState,
  params: {
    playerId: string;
    name: string;
    avatar: string;
    isBot?: boolean;
  }
): { ok: boolean; error?: string } {
  if (state.players.some((p) => p.playerId === params.playerId)) {
    return { ok: true };
  }
  if (state.phase !== "lobby") {
    return { ok: false, error: "La partida ya comenzó." };
  }
  if (state.players.length >= state.settings.maxPlayers) {
    return { ok: false, error: "La sala ya está llena (máx. 5 jugadores)." };
  }

  const color = PLAYER_COLORS[state.players.length % PLAYER_COLORS.length];
  state.players.push({
    playerId: params.playerId,
    name: params.name,
    avatar: params.avatar,
    color,
    cash: state.settings.startingCash,
    position: 0,
    inJail: false,
    jailTurns: 0,
    isBot: Boolean(params.isBot),
    isHost: params.playerId === state.hostId,
    isBankrupt: false,
  });

  addLog(state, `${params.avatar} ${params.name} se unió a la partida.`);
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function removeMonopolyPlayer(
  state: MonopolyPublicState,
  requesterId: string,
  targetPlayerId: string
): { ok: boolean; error?: string } {
  const isSelf = requesterId === targetPlayerId;
  const isHost = requesterId === state.hostId;
  if (!isSelf && !isHost) {
    return { ok: false, error: "Solo el anfitrión puede retirar jugadores." };
  }

  const idx = state.players.findIndex((p) => p.playerId === targetPlayerId);
  if (idx === -1) return { ok: false, error: "Jugador no encontrado." };
  const target = state.players[idx];

  if (state.phase === "lobby") {
    state.players.splice(idx, 1);
    addLog(state, `${target.name} salió de la sala.`);
  } else {
    // Mid-game: mark bankrupt and release properties so the game keeps flowing!
    bankruptPlayer(state, target, `${target.name} abandonó la partida.`);
    checkVictory(state);
    if (state.phase !== "finished" && idx === state.activePlayerIndex) {
      advanceToNextPlayer(state);
    }
  }

  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function startMonopolyGame(
  state: MonopolyPublicState,
  requesterId: string
): { ok: boolean; error?: string } {
  if (state.phase !== "lobby") {
    return { ok: false, error: "La partida ya está en curso." };
  }
  if (requesterId !== state.hostId) {
    return { ok: false, error: "Solo el anfitrión puede iniciar la partida." };
  }
  if (state.players.length < 2) {
    return {
      ok: false,
      error: "Se necesitan al menos 2 jugadores (invita a un amigo o añade un Bot).",
    };
  }

  state.phase = "rolling";
  state.turnNumber = 1;
  state.activePlayerIndex = 0;
  state.doublesStreak = 0;
  state.canRollAgain = false;
  state.pendingPurchaseTile = null;
  state.lastChanceCard = null;
  addLog(
    state,
    `🎲 ¡Arranca Monopoly Royale! Turno de ${state.players[0].name}.`,
    "win"
  );
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function calculateRent(
  state: MonopolyPublicState,
  tileIndex: number
): number {
  const tile = MONOPOLY_BOARD[tileIndex];
  const prop = state.properties[tileIndex];
  if (!tile || tile.kind !== "property" || !prop || !prop.ownerId) return 0;

  const base = tile.baseRent || 20;
  const groupIndices = tile.group ? getGroupTileIndices(tile.group) : [];
  const ownsFullSet =
    groupIndices.length > 0 &&
    groupIndices.every((i) => state.properties[i]?.ownerId === prop.ownerId);

  if (prop.level === 0) {
    return ownsFullSet ? base * 2 : base;
  }
  // Level 1..3 houses, 4 = Hotel
  const multipliers = [1, 3, 5, 8, 12];
  return base * (multipliers[Math.min(prop.level, 4)] || 12);
}

export function canBuildHouseOnTile(
  state: MonopolyPublicState,
  playerId: string,
  tileIndex: number
): boolean {
  const tile = MONOPOLY_BOARD[tileIndex];
  const prop = state.properties[tileIndex];
  const player = state.players.find((p) => p.playerId === playerId);
  if (!tile || tile.kind !== "property" || !prop || !player) return false;
  if (prop.ownerId !== playerId || prop.level >= 4) return false;
  const cost = tile.houseCost || 100;
  if (player.cash < cost) return false;
  if (!tile.group) return false;
  const groupIndices = getGroupTileIndices(tile.group);
  return groupIndices.every((i) => state.properties[i]?.ownerId === playerId);
}

export function getPlayerNetWorth(
  state: MonopolyPublicState,
  player: MonopolyPlayer
): number {
  let total = player.cash;
  for (const tile of MONOPOLY_BOARD) {
    if (tile.kind !== "property") continue;
    const prop = state.properties[tile.index];
    if (prop && prop.ownerId === player.playerId) {
      total += tile.price || 0;
      total += prop.level * (tile.houseCost || 0);
    }
  }
  return total;
}

function bankruptPlayer(
  state: MonopolyPublicState,
  player: MonopolyPlayer,
  reason: string
) {
  player.isBankrupt = true;
  player.cash = 0;
  for (const key of Object.keys(state.properties)) {
    const idx = Number(key);
    if (state.properties[idx]?.ownerId === player.playerId) {
      state.properties[idx] = { ownerId: null, level: 0 };
    }
  }
  addLog(state, `💀 ${reason} Sus propiedades vuelven al mercado.`, "alert");
}

function checkVictory(state: MonopolyPublicState): boolean {
  const alive = state.players.filter((p) => !p.isBankrupt);
  if (alive.length === 1) {
    state.phase = "finished";
    state.winnerId = alive[0].playerId;
    addLog(
      state,
      `👑 ¡${alive[0].name} es el magnate ganador de Monopoly Royale!`,
      "win"
    );
    return true;
  }

  if (state.settings.winTarget > 0) {
    for (const p of alive) {
      const worth = getPlayerNetWorth(state, p);
      if (worth >= state.settings.winTarget) {
        state.phase = "finished";
        state.winnerId = p.playerId;
        addLog(
          state,
          `👑 ¡${p.name} alcanzó $${worth} en patrimonio y ganó la partida!`,
          "win"
        );
        return true;
      }
    }
  }

  return false;
}

function advanceToNextPlayer(state: MonopolyPublicState) {
  const total = state.players.length;
  for (let offset = 1; offset <= total; offset++) {
    const nextIdx = (state.activePlayerIndex + offset) % total;
    if (!state.players[nextIdx].isBankrupt) {
      state.activePlayerIndex = nextIdx;
      state.turnNumber += 1;
      state.phase = "rolling";
      state.doublesStreak = 0;
      state.canRollAgain = false;
      state.pendingPurchaseTile = null;
      return;
    }
  }
}

function resolveChanceCard(
  state: MonopolyPublicState,
  player: MonopolyPlayer
) {
  const cards = [
    {
      title: "Bono de Pochutla VIP 🌴",
      description: "Tu resort tuvo temporada llena. ¡Cobras $150!",
      tone: "good" as const,
      apply: () => {
        player.cash += 150;
      },
    },
    {
      title: "Fiesta en Cancún 🥂",
      description: "Invitaste la ronda en el antro. Pagas $80 al Pozo Libre.",
      tone: "bad" as const,
      apply: () => {
        player.cash -= 80;
        state.freeParkingPot += 80;
      },
    },
    {
      title: "Premio de Casino 🎰",
      description: "Ganaste en la ruleta de Las Vegas. ¡Recibes $120!",
      tone: "good" as const,
      apply: () => {
        player.cash += 120;
      },
    },
    {
      title: "Vuelo directo a SALIDA ✈️",
      description: "Avanzas directo a SALIDA y cobras $200.",
      tone: "good" as const,
      apply: () => {
        player.position = 0;
        player.cash += state.settings.goBonus;
      },
    },
    {
      title: "Cobro entre amigos 🤑",
      description: "Cada jugador activo te paga $35 por apuesta ganada.",
      tone: "good" as const,
      apply: () => {
        for (const other of state.players) {
          if (other.playerId !== player.playerId && !other.isBankrupt) {
            const pay = Math.min(other.cash, 35);
            other.cash -= pay;
            player.cash += pay;
          }
        }
      },
    },
    {
      title: "Multa de Tránsito en CDMX 🚨",
      description: "Pagas $100 al Pozo de Parking Libre.",
      tone: "bad" as const,
      apply: () => {
        player.cash -= 100;
        state.freeParkingPot += 100;
      },
    },
    {
      title: "Directo a la Cárcel 🚔",
      description: "Te atraparon contando cartas. Vas directo a la Cárcel.",
      tone: "bad" as const,
      apply: () => {
        player.position = 6;
        player.inJail = true;
        player.jailTurns = 0;
        state.canRollAgain = false;
      },
    },
  ];

  const picked = cards[randInt(0, cards.length - 1)];
  picked.apply();
  state.lastChanceCard = {
    title: picked.title,
    description: picked.description,
    tone: picked.tone,
  };
  addLog(state, `🍀 ${player.name}: ${picked.title} — ${picked.description}`, "chance");

  if (player.cash < 0) {
    bankruptPlayer(state, player, `${player.name} quebró tras la carta de suerte.`);
  }
}

function handleLanding(state: MonopolyPublicState, player: MonopolyPlayer) {
  const tile = MONOPOLY_BOARD[player.position];
  state.pendingPurchaseTile = null;

  if (tile.kind === "start") {
    addLog(state, `🏁 ${player.name} cayó exactamente en SALIDA.`, "money");
  } else if (tile.kind === "free_parking") {
    if (state.freeParkingPot > 0) {
      const won = state.freeParkingPot;
      player.cash += won;
      state.freeParkingPot = 0;
      addLog(
        state,
        `🅿️ ¡${player.name} se llevó el Pozo Libre de $${won}!`,
        "win"
      );
    } else {
      addLog(state, `🅿️ ${player.name} descansa en Parking Libre.`);
    }
  } else if (tile.kind === "go_to_jail") {
    player.position = 6;
    player.inJail = true;
    player.jailTurns = 0;
    state.canRollAgain = false;
    addLog(state, `🚨 ¡${player.name} fue enviado directo a la Cárcel!`, "alert");
  } else if (tile.kind === "jail") {
    addLog(state, `🚔 ${player.name} solo está de visita en la Cárcel.`);
  } else if (tile.kind === "tax") {
    const tax = tile.taxAmount || 100;
    player.cash -= tax;
    state.freeParkingPot += tax;
    addLog(
      state,
      `💸 ${player.name} pagó $${tax} en ${tile.name} (va al Pozo Libre).`,
      "alert"
    );
    if (player.cash < 0) {
      bankruptPlayer(state, player, `${player.name} quebró pagando impuestos.`);
    }
  } else if (tile.kind === "chance") {
    resolveChanceCard(state, player);
  } else if (tile.kind === "property") {
    const prop = state.properties[tile.index];
    if (!prop.ownerId) {
      state.pendingPurchaseTile = tile.index;
      addLog(
        state,
        `${tile.icon} ${player.name} cayó en ${tile.name} (disponible por $${tile.price}).`
      );
    } else if (prop.ownerId === player.playerId) {
      addLog(state, `${tile.icon} ${player.name} visitó su propia propiedad: ${tile.name}.`);
    } else {
      const owner = state.players.find((p) => p.playerId === prop.ownerId);
      const rent = calculateRent(state, tile.index);
      player.cash -= rent;
      if (owner && !owner.isBankrupt) {
        owner.cash += rent;
      }
      addLog(
        state,
        `💰 ${player.name} pagó $${rent} de renta a ${owner?.name || "el dueño"} por ${tile.name}.`,
        "money"
      );
      if (player.cash < 0) {
        bankruptPlayer(
          state,
          player,
          `${player.name} quebró al no poder pagar la renta de ${tile.name}.`
        );
      }
    }
  }
}

export function payBail(
  state: MonopolyPublicState,
  playerId: string
): { ok: boolean; error?: string } {
  if (state.phase !== "rolling") {
    return { ok: false, error: "Solo puedes pagar fianza al inicio de tu turno." };
  }
  const player = state.players[state.activePlayerIndex];
  if (!player || player.playerId !== playerId) {
    return { ok: false, error: "No es tu turno." };
  }
  if (!player.inJail) {
    return { ok: false, error: "No estás en la Cárcel." };
  }
  if (player.cash < 50) {
    return { ok: false, error: "Necesitas $50 para pagar la fianza." };
  }
  player.cash -= 50;
  state.freeParkingPot += 50;
  player.inJail = false;
  player.jailTurns = 0;
  addLog(state, `🔓 ${player.name} pagó $50 de fianza y salió de la Cárcel.`, "money");
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function rollDice(
  state: MonopolyPublicState,
  playerId: string
): { ok: boolean; error?: string } {
  if (state.phase !== "rolling") {
    return { ok: false, error: "Ahora no es momento de tirar los dados." };
  }
  const player = state.players[state.activePlayerIndex];
  if (!player || player.playerId !== playerId) {
    return { ok: false, error: "No es tu turno." };
  }

  state.lastChanceCard = null;
  const d1 = randInt(1, 6);
  const d2 = randInt(1, 6);
  const sum = d1 + d2;
  const isDoubles = d1 === d2;
  state.lastDice = [d1, d2];

  // Handle Jail roll
  if (player.inJail) {
    if (isDoubles) {
      player.inJail = false;
      player.jailTurns = 0;
      addLog(
        state,
        `🎲 ¡Dobles (${d1}+${d2})! ${player.name} salió libre de la Cárcel.`,
        "win"
      );
    } else {
      player.jailTurns += 1;
      if (player.jailTurns >= 3) {
        player.cash -= 50;
        state.freeParkingPot += 50;
        player.inJail = false;
        player.jailTurns = 0;
        addLog(
          state,
          `🔓 ${player.name} pagó $50 tras 3 turnos y salió de la Cárcel.`,
          "money"
        );
      } else {
        addLog(
          state,
          `🚔 ${player.name} sacó ${d1}+${d2} y sigue en la Cárcel (intento ${player.jailTurns}/3).`
        );
        state.phase = "decision";
        state.canRollAgain = false;
        state.updatedAt = new Date().toISOString();
        return { ok: true };
      }
    }
  } else if (isDoubles) {
    state.doublesStreak += 1;
    if (state.doublesStreak >= 3) {
      player.position = 6;
      player.inJail = true;
      player.jailTurns = 0;
      state.canRollAgain = false;
      state.phase = "decision";
      addLog(
        state,
        `🚨 ¡3 dobles seguidos! ${player.name} va a la Cárcel por exceso de suerte.`,
        "alert"
      );
      state.updatedAt = new Date().toISOString();
      return { ok: true };
    }
    state.canRollAgain = true;
  } else {
    state.canRollAgain = false;
  }

  // Move token around 24-tile board
  const prevPos = player.position;
  const nextPos = (prevPos + sum) % MONOPOLY_BOARD.length;
  if (prevPos + sum >= MONOPOLY_BOARD.length) {
    player.cash += state.settings.goBonus;
    addLog(
      state,
      `🏁 ${player.name} pasó por SALIDA y cobró +$${state.settings.goBonus}!`,
      "money"
    );
  }
  player.position = nextPos;

  handleLanding(state, player);

  if (checkVictory(state)) {
    state.updatedAt = new Date().toISOString();
    return { ok: true };
  }

  if (player.isBankrupt) {
    advanceToNextPlayer(state);
  } else {
    state.phase = "decision";
  }

  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function buyPendingProperty(
  state: MonopolyPublicState,
  playerId: string
): { ok: boolean; error?: string } {
  if (state.phase !== "decision" || state.pendingPurchaseTile === null) {
    return { ok: false, error: "No hay una propiedad disponible para comprar." };
  }
  const player = state.players[state.activePlayerIndex];
  if (!player || player.playerId !== playerId) {
    return { ok: false, error: "No es tu turno." };
  }
  const tile = MONOPOLY_BOARD[state.pendingPurchaseTile];
  const prop = state.properties[state.pendingPurchaseTile];
  if (!tile || !prop || prop.ownerId !== null) {
    return { ok: false, error: "Esta propiedad ya tiene dueño." };
  }
  const price = tile.price || 100;
  if (player.cash < price) {
    return { ok: false, error: "No tienes suficiente dinero." };
  }

  player.cash -= price;
  prop.ownerId = player.playerId;
  prop.level = 0;
  state.pendingPurchaseTile = null;
  addLog(
    state,
    `🏠 ¡${player.name} compró ${tile.name} por $${price}!`,
    "money"
  );
  checkVictory(state);
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function skipPendingPurchase(
  state: MonopolyPublicState,
  playerId: string
): { ok: boolean; error?: string } {
  if (state.phase !== "decision") {
    return { ok: false, error: "Acción no disponible." };
  }
  const player = state.players[state.activePlayerIndex];
  if (!player || player.playerId !== playerId) {
    return { ok: false, error: "No es tu turno." };
  }
  state.pendingPurchaseTile = null;
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function buildHouse(
  state: MonopolyPublicState,
  playerId: string,
  tileIndex: number
): { ok: boolean; error?: string } {
  const player = state.players[state.activePlayerIndex];
  if (!player || player.playerId !== playerId) {
    return { ok: false, error: "Solo puedes construir en tu turno." };
  }
  if (!canBuildHouseOnTile(state, playerId, tileIndex)) {
    return {
      ok: false,
      error: "Necesitas el set completo del color y saldo suficiente.",
    };
  }
  const tile = MONOPOLY_BOARD[tileIndex];
  const prop = state.properties[tileIndex];
  const cost = tile.houseCost || 100;

  player.cash -= cost;
  prop.level += 1;
  const label = prop.level === 4 ? "un Hotel 🏨" : `casa nivel ${prop.level} 🏠`;
  addLog(
    state,
    `🏗️ ${player.name} construyó ${label} en ${tile.name} (-$${cost}).`,
    "money"
  );
  checkVictory(state);
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function endTurn(
  state: MonopolyPublicState,
  playerId: string
): { ok: boolean; error?: string } {
  if (state.phase !== "decision") {
    return { ok: false, error: "Primero debes tirar los dados." };
  }
  const player = state.players[state.activePlayerIndex];
  if (!player || player.playerId !== playerId) {
    return { ok: false, error: "No es tu turno." };
  }

  state.pendingPurchaseTile = null;

  if (state.canRollAgain && !player.inJail && !player.isBankrupt) {
    state.phase = "rolling";
    state.canRollAgain = false;
    addLog(state, `🎲 ¡Dobles! ${player.name} vuelve a tirar.`);
    state.updatedAt = new Date().toISOString();
    return { ok: true };
  }

  advanceToNextPlayer(state);
  const next = state.players[state.activePlayerIndex];
  addLog(state, `Turno de ${next.avatar} ${next.name}.`);
  state.updatedAt = new Date().toISOString();
  return { ok: true };
}

/**
 * Resolves consecutive AI Bot turns automatically so humans never wait on bots.
 */
export function resolveMonopolyBotTurns(state: MonopolyPublicState) {
  let guard = 0;
  while (guard < 16 && state.phase !== "finished" && state.phase !== "lobby") {
    guard++;
    const current = state.players[state.activePlayerIndex];
    if (!current || !current.isBot || current.isBankrupt) break;

    if (state.phase === "rolling") {
      if (current.inJail && current.cash >= 250) {
        payBail(state, current.playerId);
      }
      rollDice(state, current.playerId);
      continue;
    }

    if (state.phase === "decision") {
      if (state.pendingPurchaseTile !== null) {
        const tile = MONOPOLY_BOARD[state.pendingPurchaseTile];
        if (tile?.price && current.cash >= tile.price + 120) {
          buyPendingProperty(state, current.playerId);
        } else {
          skipPendingPurchase(state, current.playerId);
        }
      }
      // Build a house if bot has a full set and plenty of cash
      for (const tile of MONOPOLY_BOARD) {
        if (
          tile.kind === "property" &&
          current.cash >= (tile.houseCost || 100) + 250 &&
          canBuildHouseOnTile(state, current.playerId, tile.index)
        ) {
          buildHouse(state, current.playerId, tile.index);
          break;
        }
      }
      if (state.phase === "decision") {
        endTurn(state, current.playerId);
      }
    }
  }
}
