import { NextResponse } from "next/server";
import { getCasinoSettings } from "@/lib/casino-settings";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getCasinoSettings();
    return NextResponse.json(settings);
  } catch {
    return NextResponse.json({
      isActive: true,
      maintenanceTitle: "Casino temporalmente desactivado",
      maintenanceMessage: "Contáctame para abrir el casino.",
      contactInfo: "Escríbeme por WhatsApp o Discord.",
      updatedAt: new Date().toISOString(),
    });
  }
}
