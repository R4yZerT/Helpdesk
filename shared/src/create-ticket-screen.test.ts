import * as React from 'react';
import * as Renderer from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const categoria = { id: 7, dominio: 'TIC', subcategoria: 'Conectividad y redes', orden: 1, activa: true };
  const correo = { ...categoria, id: 8, subcategoria: 'Correo electrónico' };
  const mesa = { id: 23, nombre: 'TIC', activa: true };
  const single = vi.fn().mockResolvedValue({ data: { id: 'ticket-1', numero: 42 }, error: null });
  const rpc = vi.fn(() => ({ single }));
  const supabase = {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'usuario-1' } } }) },
    from: vi.fn((table: string) => ({
      select: () => ({
        eq: () => ({
          single: () => Promise.resolve({ data: categoria, error: null }),
          order: (column: string) => column === 'dominio'
            ? { order: () => Promise.resolve({ data: [categoria, correo], error: null }) }
            : Promise.resolve({ data: table === 'mesas' ? [mesa] : [], error: null }),
        }),
      }),
    })),
    rpc,
  };
  const createRequestId = vi.fn().mockReturnValueOnce('00000000-0000-4000-8000-000000000001').mockReturnValue('otra-clave');
  return { createRequestId, rpc, supabase, show: vi.fn(), reportError: vi.fn() };
});

vi.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator', Pressable: 'Pressable', ScrollView: 'ScrollView',
  TextInput: 'TextInput', Text: 'Text', View: 'View', StyleSheet: { create: (styles: unknown) => styles },
  useWindowDimensions: () => ({ width: 1200 }),
}));
vi.mock('./index.js', async () => ({
  Card: 'Card', FilterDropdown: 'Dropdown',
  formatPrioridad: (await import('./filters.js')).formatPrioridad,
  theme: (await import('./ui/theme.js')).theme,
}));
vi.mock('./ia.js', async importOriginal => ({
  ...await importOriginal<typeof import('./ia.js')>(),
  predecirCategoria: vi.fn().mockResolvedValue({
    categoriaId: 8, mesaId: 23, prioridad: 'media', confianza: 0.9, fuente: 'reglas',
  }),
}));
vi.mock('./ui/useFeedback.js', () => ({ useFeedback: () => ({ show: mocks.show, modal: null }) }));
vi.mock('./app/services.js', () => ({
  useAppServices: () => ({
    supabase: mocks.supabase, reportError: mocks.reportError,
    createRequestId: mocks.createRequestId,
    pickDocuments: vi.fn(),
  }),
}));

vi.mock('./app/features/tickets/components/AdjuntoPicker.js', () => ({ AdjuntoPicker: () => null }));

const { CreateTicketScreen } = await import('./app/features/tickets/CreateTicketScreen.js');
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

describe('alta desde la pantalla compartida', () => {
  it('selecciona categoría, valida y envía la RPC con la prioridad del catálogo', async () => {
    vi.useFakeTimers();
    let root!: Renderer.ReactTestRenderer;
    await Renderer.act(async () => { root = Renderer.create(React.createElement(CreateTicketScreen)); });
    const dropdown = (label: string) => root.root.findByProps({ label });
    const submit = () => root.root.findByProps({ accessibilityLabel: 'Crear solicitud' }).props.onPress();
    try {
      await Renderer.act(async () => { await submit(); });
      expect(mocks.rpc).not.toHaveBeenCalled();
      expect(dropdown('Categoría *').props.disabled).toBe(true);
      Renderer.act(() => dropdown('Dependencia *').props.onSelect(23));
      expect(dropdown('Categoría *').props.options).toEqual([
        { value: 7, label: 'Conectividad y redes' }, { value: 8, label: 'Correo electrónico' },
      ]);
      Renderer.act(() => dropdown('Categoría *').props.onSelect(7));
      Renderer.act(() => dropdown('Dependencia *').props.onSelect(23));
      expect(dropdown('Categoría *').props.value).toBe(7);
      Renderer.act(() => dropdown('Dependencia *').props.onSelect(''));
      expect(dropdown('Categoría *').props.value).toBe('');
      Renderer.act(() => dropdown('Dependencia *').props.onSelect(23));
      Renderer.act(() => dropdown('Categoría *').props.onSelect(7));
      Renderer.act(() => root.root.findByProps({ accessibilityLabel: 'Asunto' }).props.onChangeText('Red caída'));
      Renderer.act(() => root.root.findByProps({ accessibilityLabel: 'Descripción' }).props.onChangeText('Sin señal.'));
      await Renderer.act(async () => { await vi.advanceTimersByTimeAsync(800); });
      expect(dropdown('Categoría *').props.value).toBe(7);
      const suggestion = root.root.findByProps({ testID: 'ticket-create-suggestion' });
      expect(suggestion.findAllByType('Text' as never)[0].children.join('')).toContain('reglas locales · 90% de confianza · Correo electrónico');
      mocks.rpc.mockReturnValueOnce({ single: vi.fn().mockResolvedValue({ error: { message: 'Sin respuesta' } }) });
      await Renderer.act(async () => { await submit(); });
      expect(mocks.reportError).toHaveBeenCalledOnce();
      await Renderer.act(async () => { await submit(); });
      const payload = {
        p_clave: '00000000-0000-4000-8000-000000000001',
        p_categoria_id: 7, p_mesa_id: 23, p_asunto: 'Red caída',
        p_descripcion: 'Sin señal.', p_prioridad: 'critica',
        p_sugerido_categoria_id: 8, p_sugerido_mesa_id: 23, p_confianza: 0.9, p_fuente: 'reglas',
      };
      expect(mocks.createRequestId).toHaveBeenCalledOnce();
      expect(mocks.rpc.mock.calls).toEqual([['create_ticket_once', payload], ['create_ticket_once', payload]]);
      expect(mocks.show).toHaveBeenCalledWith('Solicitud creada', 'Ticket #42 creado correctamente', 'success', expect.any(Object));
    } finally {
      vi.useRealTimers();
      Renderer.act(() => { root.unmount(); });
    }
  });

  it('identifica BETO cuando se aplica su sugerencia y la oculta al borrar el texto', async () => {
    const { predecirCategoria } = await import('./ia.js');
    vi.mocked(predecirCategoria).mockResolvedValueOnce({
      categoriaId: 7, dominio: 'TIC', subcategoria: 'Conectividad y redes',
      mesaId: 23, prioridad: 'critica', confianza: 0.856, fuente: 'beto',
    });
    vi.useFakeTimers();
    let root!: Renderer.ReactTestRenderer;
    try {
      await Renderer.act(async () => { root = Renderer.create(React.createElement(CreateTicketScreen)); });
      const input = root.root.findByProps({ accessibilityLabel: 'Asunto' });
      Renderer.act(() => input.props.onChangeText('Sin conexión en la oficina'));
      await Renderer.act(async () => { await vi.advanceTimersByTimeAsync(800); });
      const label = root.root.findByProps({ testID: 'ticket-create-suggestion' });
      expect(label.children.join('')).toContain('modelo BETO · 86% de confianza');
      Renderer.act(() => input.props.onChangeText(''));
      expect(root.root.findAllByProps({ testID: 'ticket-create-suggestion' })).toHaveLength(0);
    } finally {
      vi.useRealTimers();
      Renderer.act(() => { root?.unmount(); });
    }
  });
});
