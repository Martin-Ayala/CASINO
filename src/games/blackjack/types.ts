export type Suit = "spades" | "hearts" | "diamonds" | "clubs";

export type Rank =
  | "A"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "10"
  | "J"
  | "Q"
  | "K";

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
  faceUp: boolean;
}

export type HandOutcome =
  | "pending"
  | "blackjack"
  | "win"
  | "lose"
  | "push"
  | "bust";

export type SideBetOutcome =
  | "none"
  | "lose"
  | "mixed_pair" // 6:1
  | "colored_pair" // 12:1
  | "perfect_pair"; // 25:1

export interface BlackjackHand {
  id: string;
  cards: Card[];
  bet: number;
  sideBet: number;
  sideBetOutcome: SideBetOutcome;
  sideBetPayout: number;
  insuranceBet: number;
  insurancePayout: number;
  isDoubled: boolean;
  isSplit: boolean;
  isStood: boolean;
  isBust: boolean;
  isBlackjack: boolean;
  outcome: HandOutcome;
  payout: number; // total returned to player (including original bet on win/push)
}

export interface PlayerSeat {
  seatIndex: number; // 0..4
  playerId: string;
  name: string;
  avatar: string;
  chips: number;
  sessionNet: number;
  isBot?: boolean;
  isHost?: boolean;
  hands: BlackjackHand[];
  activeHandIndex: number;
  betReady: boolean;
  pendingBet: number;
  pendingSideBet: number;
  stats: {
    handsPlayed: number;
    wins: number;
    blackjacks: number;
    biggestWin: number;
  };
}

export type RoundPhase =
  | "betting"
  | "insurance"
  | "playing"
  | "dealer_turn"
  | "settlement";

export type BlackjackGameMode = "dealer" | "pvp";

export interface TableSettings {
  gameMode: BlackjackGameMode;
  maxSeats: number;
  minBet: number;
  maxBet: number;
  dealerHitsSoft17: boolean;
  deckCount: number;
  allowSideBet: boolean;
  startingChips: number;
}

export interface BlackjackPublicState {
  roomCode: string;
  roomName: string;
  hostId: string;
  closed?: boolean;
  phase: RoundPhase;
  roundNumber: number;
  pot: number;
  settings: TableSettings;
  dealerCards: Card[]; // hole card is masked (rank/suit hidden or omitted) when faceUp=false
  dealerValue: number;
  dealerSoft: boolean;
  dealerBlackjack: boolean;
  dealerBust: boolean;
  seats: (PlayerSeat | null)[];
  activeSeatIndex: number | null;
  turnStartedAt: string | null;
  shoeRemaining: number;
  shoeTotal: number;
  lastMessage: string;
  updatedAt: string;
}

export interface BlackjackServerSecrets {
  shoe: Card[];
  dealerHoleCard: Card | null;
}

export type BlackjackActionType =
  | "place_bet"
  | "clear_bet"
  | "toggle_ready"
  | "start_round"
  | "hit"
  | "stand"
  | "double"
  | "split"
  | "insurance_accept"
  | "insurance_decline"
  | "next_round"
  | "rebuy";

export interface TableEmoteEvent {
  id: string;
  playerId: string;
  playerName: string;
  seatIndex: number | null;
  emoji: string;
  text?: string;
  timestamp: number;
}
