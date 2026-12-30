import type { SupabaseClient } from '@supabase/supabase-js';
import { expect, it, vi } from 'vitest';
import { fetchProfileMesaName } from './profile-mesa.js';

it('consulta solo el nombre de la mesa del perfil y admite que no haya fila visible', async () => {
  const maybeSingle = vi.fn().mockResolvedValueOnce({ data: { nombre: 'TIC' } }).mockResolvedValueOnce({ data: null });
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  const client = { from } as unknown as SupabaseClient;
  expect(await fetchProfileMesaName(client, 23)).toBe('TIC');
  expect(from).toHaveBeenCalledWith('mesas');
  expect(select).toHaveBeenCalledWith('nombre');
  expect(eq).toHaveBeenCalledWith('id', 23);
  expect(await fetchProfileMesaName(client, 24)).toBeNull();
});
