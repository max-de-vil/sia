import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/db";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const SUPABASE_ENABLED =
  (import.meta.env.VITE_USE_SUPABASE as string | undefined) === "true" &&
  Boolean(url) &&
  Boolean(anonKey);

let _client: SupabaseClient<Database> | null = null;

/**
 * Devuelve el cliente Supabase tipado. Lanza error si las variables
 * VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY no están configuradas.
 *
 * Uso:
 *   import { supabase } from "@/lib/supabase";
 *   const { data, error } = await supabase().from("students").select("*");
 */
export function supabase(): SupabaseClient<Database> {
  if (_client) return _client;
  if (!url || !anonKey) {
    throw new Error(
      "Supabase no configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en tu .env",
    );
  }
  _client = createClient<Database>(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storageKey: "uni.attn.sb.auth",
    },
  });
  return _client;
}
