import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/db";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!url || !anonKey) {
  // eslint-disable-next-line no-console
  console.warn(
    "[supabase] Falta VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. " +
      "Define ambas en .env.local para que la aplicación funcione.",
  );
}

export const supabase: SupabaseClient<Database> = createClient<Database>(
  url ?? "https://invalid.supabase.co",
  anonKey ?? "invalid",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
      storageKey: "scaa.sb.auth",
    },
  },
);
