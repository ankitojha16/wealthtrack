import { createClient } from '@supabase/supabase-js';

function resolveSupabaseAnonKey(): string {
  const pub = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';
  const serverKey = process.env.SUPABASE_ANON_KEY?.trim() ?? '';
  if (pub.startsWith('eyJ')) return pub;
  if (serverKey.startsWith('eyJ')) return serverKey;
  return pub || serverKey || '';
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? '';
const supabaseAnonKey = resolveSupabaseAnonKey();
const explicitFlag = process.env.NEXT_PUBLIC_ENABLE_SUPABASE_AUTH ?? process.env.ENABLE_SUPABASE_AUTH;
const isSupabaseAuthEnabled =
  explicitFlag === 'false'
    ? false
    : explicitFlag === 'true' || Boolean(supabaseUrl && supabaseAnonKey);

export const supabase =
  isSupabaseAuthEnabled && supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;

export const hasSupabaseConfig = () => Boolean(supabase);
export const isLocalOnlyMode = () => !hasSupabaseConfig();
