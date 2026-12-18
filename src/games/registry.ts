export type GameStatus = "live" | "coming_soon";

export interface CasinoGameDefinition {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  status: GameStatus;
  minPlayers: number;
  maxPlayers: number;
  minBet: number;
  maxBet: number;
  accentColor: string;
  badge?: string;
  href: string;
  features: string[];
}

export const CASINO_GAMES: CasinoGameDefinition[] = [
  {
    id: "blackjack",
    slug: "blackjack",
    name: "Blackjack 21",
    tagline: "Clásico de Las Vegas · Multijugador",
    description:
      "Juega hasta 5 amigos en la misma mesa contra el crupier. Incluye Doblar, Dividir pares, Seguro, apuesta lateral Perfect Pairs y reacciones en vivo.",
    status: "live",
    minPlayers: 1,
    maxPlayers: 5,
    minBet: 10,
    maxBet: 2000,
    accentColor: "emerald",
    badge: "Disponible",
    href: "/games/blackjack",
    features: [
      "Hasta 5 asientos",
      "Pago 3:2 en Blackjack",
      "Split, Double e Insurance",
      "Perfect Pairs (25:1)",
    ],
  },
  {
    id: "roulette",
    slug: "roulette",
    name: "Ruleta Europea",
    tagline: "Un solo cero · Apuestas compartidas",
    description:
      "Apuesta a plenos, colores, docenas y vecinos con tus amigos en tiempo real mientras gira la rueda.",
    status: "coming_soon",
    minPlayers: 1,
    maxPlayers: 10,
    minBet: 5,
    maxBet: 5000,
    accentColor: "rose",
    badge: "Próximamente",
    href: "/games/roulette",
    features: ["Ruleta 0 único", "Historial de rachas", "Apuestas rápidas"],
  },
  {
    id: "poker",
    slug: "poker",
    name: "Texas Hold'em",
    tagline: "Mesas privadas · No-Limit",
    description:
      "Crea torneos o mesas cash privadas con ciegas configurables, temporizador de turno y mano oculta segura.",
    status: "coming_soon",
    minPlayers: 2,
    maxPlayers: 8,
    minBet: 20,
    maxBet: 10000,
    accentColor: "amber",
    badge: "Próximamente",
    href: "/games/poker",
    features: ["Ciegas configurables", "All-in showdown", "Historial de manos"],
  },
  {
    id: "crash",
    slug: "crash",
    name: "Rocket Crash",
    tagline: "Multiplicador en vivo · Retira a tiempo",
    description:
      "Observa subir el multiplicador junto a tus amigos y retira antes de que explote para llevarte el bote.",
    status: "coming_soon",
    minPlayers: 1,
    maxPlayers: 20,
    minBet: 10,
    maxBet: 1000,
    accentColor: "violet",
    badge: "Próximamente",
    href: "/games/crash",
    features: ["Auto-cashout", "Rondas rápidas", "Tabla en vivo"],
  },
];

export function getGameBySlug(slug: string): CasinoGameDefinition | undefined {
  return CASINO_GAMES.find((game) => game.slug === slug);
}
