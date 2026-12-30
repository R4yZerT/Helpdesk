import type { SupabaseClient } from '@supabase/supabase-js';

export async function fetchProfileMesaName(client: SupabaseClient, mesaId: number): Promise<string | null> {
  const { data } = await client.from('mesas').select('nombre').eq('id', mesaId).maybeSingle();
  return data?.nombre ?? null;
}
