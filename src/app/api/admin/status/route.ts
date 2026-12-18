import { NextResponse } from "next/server";
import {
  getCasinoSettings,
  updateCasinoSettings,
  verifyAdminPin,
} from "@/lib/casino-settings";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      pin?: string;
      verifyOnly?: boolean;
      isActive?: boolean;
      maintenanceTitle?: string;
      maintenanceMessage?: string;
      contactInfo?: string;
    };

    if (!body.pin || !verifyAdminPin(body.pin)) {
      return NextResponse.json(
        { error: "PIN de administrador incorrecto." },
        { status: 401 }
      );
    }

    if (body.verifyOnly) {
      const current = await getCasinoSettings(true);
      return NextResponse.json({ ok: true, settings: current });
    }

    const updated = await updateCasinoSettings({
      isActive: body.isActive,
      maintenanceTitle: body.maintenanceTitle,
      maintenanceMessage: body.maintenanceMessage,
      contactInfo: body.contactInfo,
    });

    return NextResponse.json({ ok: true, settings: updated });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Error actualizando el estado.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
