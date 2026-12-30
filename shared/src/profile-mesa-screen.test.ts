import * as React from 'react';
import * as Renderer from 'react-test-renderer';
import { expect, it, vi } from 'vitest';

const services = vi.hoisted(() => ({
  auth: {}, supabase: {}, profile: { id: 'ana', mesa_id: 1 as number | null },
}));
vi.mock('./app/services.js', () => ({ useAppServices: () => services }));
vi.mock('./app/data/profile-mesa.js', () => ({ fetchProfileMesaName: vi.fn() }));
vi.mock('react-native', () => ({
  Platform: { OS: 'web' }, StyleSheet: { create: (s: unknown) => s },
  ScrollView: 'ScrollView', View: 'View', Text: 'Text',
}));
vi.mock('./index.js', async () => ({
  PerfilCard: 'PerfilCard', FeedbackModal: 'FeedbackModal', theme: (await import('./ui/theme.js')).theme,
}));

const { PerfilScreen } = await import('./app/features/perfil/PerfilScreen.js');
const { fetchProfileMesaName } = await import('./app/data/profile-mesa.js');
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

it('el perfil descarta respuestas tardías y limpia la dependencia al cambiar de mesa o cuenta', async () => {
  let resolveLate!: (name: string) => void;
  vi.mocked(fetchProfileMesaName)
    .mockResolvedValueOnce('TIC')
    .mockImplementationOnce(() => new Promise(resolve => { resolveLate = resolve; }))
    .mockResolvedValueOnce('Comunicaciones')
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce('TIC')
    .mockRejectedValueOnce(new Error('Sin conexión'));
  let root!: Renderer.ReactTestRenderer;
  const nombre = () => root.root.findByType('PerfilCard' as never).props.mesaNombre;
  async function cambiar(mesa_id: number | null, id = 'ana') {
    services.profile = { id, mesa_id };
    await Renderer.act(async () => { root.update(React.createElement(PerfilScreen)); });
  }
  try {
    await Renderer.act(async () => { root = Renderer.create(React.createElement(PerfilScreen)); });
    expect(nombre()).toBe('TIC');
    await cambiar(2);
    expect(nombre()).toBeNull();
    await cambiar(3);
    await Renderer.act(async () => { resolveLate('Mesa anterior'); });
    expect(nombre()).toBe('Comunicaciones');
    await cambiar(3, 'bea');
    expect(nombre()).toBeNull();
    await cambiar(1);
    expect(nombre()).toBe('TIC');
    await cambiar(4);
    expect(nombre()).toBeNull();
    await cambiar(null);
    expect(nombre()).toBeNull();
    expect(fetchProfileMesaName).toHaveBeenCalledTimes(6);
  } finally {
    Renderer.act(() => { root?.unmount(); });
  }
});
