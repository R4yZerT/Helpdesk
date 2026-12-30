import * as React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { expect, it, vi } from 'vitest';
import { matchesDashboardMesa } from './dashboard-category.js';
import { exportResult } from './app/logic/export-result.js';
import { useAdminUsuarios } from './app/logic/useAdminUsuarios.js';
import { useDashboard } from './app/logic/useDashboard.js';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const api = vi.hoisted(() => {
  const empty = async () => [];
  return {
    getDashboardSnapshot: vi.fn(), listUsers: vi.fn(), setUserActivo: vi.fn(),
    fetchMesas: empty, getPicosPrediccion: empty, getPicosResumen: empty,
    getPatronesCategoria: empty, listAlertasIA: vi.fn(empty), getPronosticoSemanal: empty,
    getMetricasIaFeedback: empty, listMesas: empty, useFeedback: () => ({}),
    isEstadoTicket: () => true, explainUserError: String,
  };
});
vi.mock('./index.js', () => api);
vi.mock('./app/services.js', () => {
  const query = {
    select: () => query, eq: () => query, in: () => query,
    order: async () => ({ data: [] }), on: () => query, subscribe: () => query,
  };
  const services = {
    supabase: { from: () => query, channel: () => query, removeChannel: vi.fn() },
    profile: { rol: 'administrador' }, exports: {}, reportError: vi.fn(),
    withPerformanceSpan: (_name: string, _op: string, run: () => Promise<void>) => run(),
  };
  return { useAppServices: () => services };
});

async function mount<T>(hook: () => T) {
  let current!: T;
  let root!: ReactTestRenderer;
  function Probe() { current = hook(); return null; }
  await act(async () => { root = create(React.createElement(Probe)); });
  return { read: () => current, close: () => act(() => root.unmount()) };
}

it('RF-16/17 descarta KPI tardíos y distingue un error del valor cero', async () => {
  let finish!: (result: unknown) => void;
  api.getDashboardSnapshot.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce({ kpis: { total: 3 } })
    .mockRejectedValueOnce(new Error('Sin conexión'))
    .mockResolvedValueOnce({ kpis: { total: 0 } });
  const view = await mount(() => useDashboard(false));
  try {
    await act(async () => { view.read().setEstado('cerrado'); });
    await act(async () => { finish({ kpis: { total: 40 } }); });
    expect(view.read().snapshot?.kpis.total).toBe(3);
    await act(async () => { view.read().setEstado('abierto'); });
    expect(view.read().loadFailed).toBe(true);
    await act(async () => { await view.read().load(); });
    expect(view.read().loadFailed).toBe(false);
    expect(view.read().snapshot?.kpis.total).toBe(0);
  } finally { view.close(); }
});

it('RF-16/24 carga y actualiza indicadores sin depender de la lectura de alertas', async () => {
  api.listAlertasIA.mockClear();
  api.getDashboardSnapshot.mockResolvedValue({ kpis: { total: 7 } });
  const view = await mount(() => useDashboard(false));
  try {
    expect(api.listAlertasIA).not.toHaveBeenCalled();
    expect(view.read().snapshot?.kpis.total).toBe(7);
    expect(view.read().loadFailed).toBe(false);
    await act(async () => { await view.read().load(); });
    expect(api.listAlertasIA).not.toHaveBeenCalled();
  } finally { view.close(); }
});

it('RF-17 resuelve la categoría por nombre del catálogo y no por posición en el seed', () => {
  const mesas = [{ id: 23, nombre: 'TIC' }, { id: 1, nombre: 'Comunicaciones' }];
  expect(matchesDashboardMesa('tic', [23], mesas)).toBe(true);
  expect(matchesDashboardMesa('tic', [1], mesas)).toBe(false);
  expect(matchesDashboardMesa('comunicaciones', [1], mesas)).toBe(true);
});

it('RF-18 avisa si la consulta o el formato recortan el resultado', () => {
  expect(exportResult(120, 178)).toContain('120 de 178');
  expect(exportResult(2000, 2001, false)).toContain('quedan más resultados');
  expect(exportResult(2000, 2000, false)).not.toContain('parcial');
});

it('RF-27 mantiene el filtro activo al desactivar y descarta la lista anterior', async () => {
  let finish!: (result: unknown) => void;
  api.listUsers.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce({ data: [{ id: 'u', fullName: 'Ana', activo: true }], count: 1 })
    .mockResolvedValueOnce({ data: [], count: 0 });
  const view = await mount(useAdminUsuarios);
  try {
    await act(async () => { view.read().setActivo(true); });
    await act(async () => { finish({ data: [], count: 99 }); });
    expect(view.read().total).toBe(1);
    act(() => { view.read().toggleActivo(view.read().users[0]); });
    await act(async () => { await view.read().doToggleActivo(); });
    expect(api.setUserActivo).toHaveBeenCalledWith(expect.anything(), 'u', false);
    expect(api.listUsers).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({
      page: 1, pageSize: 20, activo: true,
    }));
    expect(view.read().users).toEqual([]);
    expect(view.read().total).toBe(0);
  } finally { view.close(); }
});
