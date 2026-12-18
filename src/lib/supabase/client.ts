import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

export function getSupabaseBrowserEnv(): {
  url: string | undefined;
  key: string | undefined;
} {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}

export function isSupabaseBrowserConfigured(): boolean {
  const { url, key } = getSupabaseBrowserEnv();
  return Boolean(url && key && !url.includes("tu-proyecto"));
}

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabaseBrowserConfigured()) return null;
  if (!browserClient) {
    const { url, key } = getSupabaseBrowserEnv();
    browserClient = createBrowserClient(url!, key!);
  }
  return browserClient;
}
