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
    tagline: "Vs. Crupier o Entre Amigos (Pozo 21)",
    description:
      "Juega hasta 5 amigos en la misma mesa contra el crupier o en modo Pozo 21 entre ustedes donde el más cercano a 21 se lleva todo.",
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
      "Modo Clásico 3:2",
      "Modo Entre Amigos (Pozo 21)",
      "Split, Double e Insurance",
    ],
  },
  {
    id: "monopoly",
    slug: "monopoly",
    name: "Monopoly Royale · México & VIP",
    tagline: "Tablero rápido de 24 casillas · 2 a 5 amigos",
    description:
      "Compra Pochutla VIP, Mérida, Oaxaca, CDMX, Cancún, Las Vegas y Montecarlo. Cobra rentas, construye casas y hoteles, saca cartas de suerte y llévate el Pozo Libre.",
    status: "live",
    minPlayers: 2,
    maxPlayers: 5,
    minBet: 100,
    maxBet: 1500,
    accentColor: "amber",
    badge: "Nuevo · Disponible",
    href: "/games/monopoly",
    features: [
      "Ciudades de México & Casino VIP",
      "Casas, Hoteles y Dobles",
      "Cartas de Suerte y Pozo Libre",
      "Bots opcionales",
    ],
  },
  {
    id: "fnf",
    slug: "fnf",
    name: "Funkin' Royale 4K",
    tagline: "Ritmo estilo FNF · 3 Semanas & Ranking de Amigos",
    description:
      "Batalla musical de 4 flechas (← ↓ ↑ → / DFJK / táctil) con beats sintetizados en vivo, barra de vida estilo FNF, combos SICK!! y Top 10 global entre tus amigos.",
    status: "live",
    minPlayers: 1,
    maxPlayers: 1,
    minBet: 0,
    maxBet: 0,
    accentColor: "fuchsia",
    badge: "Nuevo · Estilo FNF",
    href: "/games/fnf",
    features: [
      "3 pistas (Fácil, Normal, Difícil)",
      "Flechas, DFJK y táctil móvil",
      "Beats + voces synth en vivo",
      "Top 10 Amigos en Supabase",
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
