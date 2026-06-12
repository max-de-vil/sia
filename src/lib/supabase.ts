import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!url || !anonKey) {
  if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.warn(
      "[supabase] Falta VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. " +
        "Define ambas en .env.local para que la aplicación funcione.",
    );
  }
}

// Cliente sin tipar (genérico) para evitar fricción de tipos generados.
// Los servicios casean explícitamente los resultados a los tipos en src/types/db.ts.
export const supabase: SupabaseClient = createClient(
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
