import * as React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { expect, it, vi } from 'vitest';
import { MesaEquipoModal } from './app/features/admin/MesaEquipoModal.js';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
const api = vi.hoisted(() => ({
  listUsers: vi.fn(), listTecnicosPorMesa: vi.fn().mockResolvedValue([{ id: 'u1' }]),
}));
vi.mock('./index.js', async () => ({ ...api, theme: (await import('./ui/theme.js')).theme }));
vi.mock('./app/services.js', () => {
  const supabase = {};
  return { useAppServices: () => ({ supabase }) };
});
vi.mock('react-native', () => ({
  View: 'View', Text: 'Text', FlatList: 'FlatList', Modal: 'Modal',
  Pressable: 'Pressable', ActivityIndicator: 'ActivityIndicator',
  StyleSheet: { create: (styles: unknown) => styles },
}));

it('RF-31 incluye los candidatos de la segunda página y excluye al equipo actual', async () => {
  const rows = Array.from({ length: 101 }, (_, i) => ({ id: 'u' + i, fullName: 'Técnico ' + i }));
  api.listUsers.mockResolvedValueOnce({ count: 101, data: rows.slice(0, 100) })
    .mockResolvedValueOnce({ count: 101, data: rows.slice(100) });
  let root!: ReactTestRenderer;
  try {
    await act(async () => {
      root = create(React.createElement(MesaEquipoModal, {
        mesa: { id: 23, nombre: 'TIC', activa: true }, onClose: vi.fn(),
      }));
    });
    expect(api.listUsers).toHaveBeenLastCalledWith(expect.anything(), {
      rol: 'tecnico', activo: true, page: 2, pageSize: 100,
    });
    const candidates = root.root.findAllByType('FlatList' as never)[1].props.data;
    expect(candidates).toHaveLength(100);
    expect(candidates).toContainEqual(expect.objectContaining({ value: 'u100' }));
    expect(candidates).not.toContainEqual(expect.objectContaining({ value: 'u1' }));
  } finally { act(() => { root?.unmount(); }); }
});
