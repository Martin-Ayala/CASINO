import type { Metadata } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { CasinoGuard } from "@/components/CasinoGuard";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Casino Royale · Blackjack 21 Multijugador",
  description:
    "Sala privada de Blackjack 21 multijugador para amigos y hub de futuros minijuegos de casino con Next.js, Tailwind y Supabase.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${plusJakarta.variable} ${playfair.variable}`}>
      <body className="min-h-screen bg-[#070b0a] text-zinc-100 antialiased selection:bg-amber-400/30 selection:text-amber-100">
        <CasinoGuard>{children}</CasinoGuard>
      </body>
    </html>
  );
}
