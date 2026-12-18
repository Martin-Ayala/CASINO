export type TileKind =
  | "start"
  | "property"
  | "chance"
  | "tax"
  | "jail"
  | "free_parking"
  | "go_to_jail";

export type PropertyGroup =
  | "oaxaca_coast"
  | "southeast"
  | "mexico_heart"
  | "metropolis"
  | "luxury_beach"
  | "casino_capitals"
  | "world_elite"
  | "royal_jewels";

export interface BoardTile {
  index: number; // 0..23
  name: string;
  shortName: string;
  kind: TileKind;
  group?: PropertyGroup;
  colorClass?: string;
  price?: number;
  baseRent?: number;
  houseCost?: number;
  taxAmount?: number;
  icon: string;
}

export interface PropertyState {
  ownerId: string | null;
  level: number; // 0 = base, 1..3 = houses, 4 = hotel
}

export interface MonopolyPlayer {
  playerId: string;
  name: string;
  avatar: string;
  color: string;
  cash: number;
  position: number; // 0..23
  inJail: boolean;
  jailTurns: number;
  isBot?: boolean;
  isHost?: boolean;
  isBankrupt: boolean;
}

export type MonopolyPhase = "lobby" | "rolling" | "decision" | "finished";

export interface MonopolySettings {
  startingCash: number;
  goBonus: number;
  maxPlayers: number;
  winTarget: number; // 0 = last standing, or e.g. 4000 for fast express mode
}

export interface MonopolyLogEntry {
  id: string;
  text: string;
  tone: "info" | "money" | "chance" | "alert" | "win";
  timestamp: number;
}

export interface MonopolyPublicState {
  roomCode: string;
  roomName: string;
  hostId: string;
  closed?: boolean;
  phase: MonopolyPhase;
  turnNumber: number;
  settings: MonopolySettings;
  players: MonopolyPlayer[];
  activePlayerIndex: number;
  properties: Record<number, PropertyState>;
  freeParkingPot: number;
  lastDice: [number, number] | null;
  doublesStreak: number;
  canRollAgain: boolean;
  pendingPurchaseTile: number | null;
  lastChanceCard: { title: string; description: string; tone: "good" | "bad" } | null;
  winnerId: string | null;
  lastMessage: string;
  logs: MonopolyLogEntry[];
  updatedAt: string;
}

export type MonopolyActionType =
  | "start_game"
  | "roll_dice"
  | "buy_property"
  | "skip_purchase"
  | "build_house"
  | "pay_bail"
  | "end_turn";
