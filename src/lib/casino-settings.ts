import { getSupabaseAdminClient } from "./supabase/admin";

export interface CasinoGlobalSettings {
  isActive: boolean;
  maintenanceTitle: string;
  maintenanceMessage: string;
  contactInfo: string;
  updatedAt: string;
}

const DEFAULT_SETTINGS: CasinoGlobalSettings = {
  isActive: true,
  maintenanceTitle: "Casino temporalmente desactivado",
  maintenanceMessage:
    "Las mesas están cerradas en este momento para cuidar la base de datos. Contáctame cuando quieran jugar para volver a encenderlo.",
  contactInfo: "Escríbeme por WhatsApp o Discord para abrir el casino.",
  updatedAt: new Date().toISOString(),
};

const globalCache = globalThis as unknown as {
  __casinoSettingsCache?: { data: CasinoGlobalSettings; expiresAt: number };
  __casinoMemorySettings?: CasinoGlobalSettings;
};

export function invalidateSettingsCache() {
  globalCache.__casinoSettingsCache = undefined;
}

export async function getCasinoSettings(
  bypassCache = false
): Promise<CasinoGlobalSettings> {
  if (
    !bypassCache &&
    globalCache.__casinoSettingsCache &&
    Date.now() < globalCache.__casinoSettingsCache.expiresAt
  ) {
    return globalCache.__casinoSettingsCache.data;
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    const mem = globalCache.__casinoMemorySettings || DEFAULT_SETTINGS;
    return mem;
  }

  const { data, error } = await supabase
    .from("casino_settings")
    .select(
      "is_active, maintenance_title, maintenance_message, contact_info, updated_at"
    )
    .eq("id", "global")
    .maybeSingle();

  if (error || !data) {
    return DEFAULT_SETTINGS;
  }

  const mapped: CasinoGlobalSettings = {
    isActive: Boolean(data.is_active),
    maintenanceTitle:
      data.maintenance_title || DEFAULT_SETTINGS.maintenanceTitle,
    maintenanceMessage:
      data.maintenance_message || DEFAULT_SETTINGS.maintenanceMessage,
    contactInfo: data.contact_info || DEFAULT_SETTINGS.contactInfo,
    updatedAt: data.updated_at || new Date().toISOString(),
  };

  globalCache.__casinoSettingsCache = {
    data: mapped,
    expiresAt: Date.now() + 4000,
  };

  return mapped;
}

export async function updateCasinoSettings(
  patch: Partial<Omit<CasinoGlobalSettings, "updatedAt">>
): Promise<CasinoGlobalSettings> {
  const current = await getCasinoSettings(true);
  const next: CasinoGlobalSettings = {
    isActive: patch.isActive ?? current.isActive,
    maintenanceTitle: (
      patch.maintenanceTitle ?? current.maintenanceTitle
    ).slice(0, 80),
    maintenanceMessage: (
      patch.maintenanceMessage ?? current.maintenanceMessage
    ).slice(0, 300),
    contactInfo: (patch.contactInfo ?? current.contactInfo).slice(0, 160),
    updatedAt: new Date().toISOString(),
  };

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    globalCache.__casinoMemorySettings = next;
    invalidateSettingsCache();
    return next;
  }

  const { error } = await supabase.from("casino_settings").upsert({
    id: "global",
    is_active: next.isActive,
    maintenance_title: next.maintenanceTitle,
    maintenance_message: next.maintenanceMessage,
    contact_info: next.contactInfo,
  });

  if (error) {
    throw new Error(error.message);
  }

  invalidateSettingsCache();
  return next;
}

export function verifyAdminPin(pin: string): boolean {
  const expected = (process.env.CASINO_ADMIN_PIN || "2121").trim();
  return pin.trim() === expected;
}
