import { describe, expect, it, vi } from 'vitest';
import {
  corregirClasificacion,
  confirmarClasificacion,
  esAptoEntrenamiento,
  type TicketIaFeedback,
} from './ia-feedback.js';

function clienteMock(handlers: Record<string, (arg?: unknown) => unknown>) {
  // Cadena mínima from().select/update/insert/eq/single/maybeSingle
  const api: Record<string, unknown> = {};
  api.from = vi.fn((_tabla: string) => api);
  api.select = vi.fn((_cols?: string) => api);
  api.update = vi.fn((_payload: unknown) => api);
  api.insert = vi.fn((_payload: unknown) => api);
  api.eq = vi.fn((_col: string, _val: unknown) => api);
  api.maybeSingle = vi.fn(async () => handlers.maybeSingle?.());
  api.single = vi.fn(async () => handlers.single?.());
  return api as never;
}

const base: TicketIaFeedback = {
  ticketId: 't1',
  sugeridoMesaId: 11,
  sugeridoCategoriaId: 101,
  confianza: 0.9,
  fuente: 'beto',
  estado: 'pendiente',
  finalMesaId: null,
  finalCategoriaId: null,
  validadoPor: null,
  validadoEn: null,
};

describe('esAptoEntrenamiento', () => {
  it('solo confirmada/corregida es apta', () => {
    expect(esAptoEntrenamiento({ ...base, estado: 'pendiente' })).toBe(false);
    expect(esAptoEntrenamiento({ ...base, estado: 'confirmada' })).toBe(true);
    expect(esAptoEntrenamiento({ ...base, estado: 'corregida' })).toBe(true);
    expect(esAptoEntrenamiento(null)).toBe(false);
  });
});

describe('confirmarClasificacion', () => {
  it('confirma con una sola RPC y usa el autor devuelto por PostgreSQL', async () => {
    const rpc = vi.fn(async () => ({
      data: { ticket_id: 't1', estado: 'confirmada', validado_por: 'u1', final_mesa_id: 11 },
      error: null,
    }));
    await expect(confirmarClasificacion({ rpc } as never, 't1')).resolves.toMatchObject({
      estado: 'confirmada', validadoPor: 'u1', finalMesaId: 11,
    });
    expect(rpc).toHaveBeenCalledExactlyOnceWith('validate_ticket_ai_feedback', {
      p_ticket_id: 't1', p_resultado: 'confirmada',
    });
  });
});

describe('corregirClasificacion', () => {
  it('rechaza una mesa inválida antes de llamar al servidor', async () => {
    const rpc = vi.fn();
    await expect(corregirClasificacion({ rpc } as never, 't1', { mesaId: 0, categoriaId: 101 }))
      .rejects.toThrow('dependencia');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('envía ambas correcciones en una sola RPC', async () => {
    const rpc = vi.fn(async () => ({
      data: { ticket_id: 't1', estado: 'corregida', final_mesa_id: 33, final_categoria_id: 112 },
      error: null,
    }));
    const fb = await corregirClasificacion({ rpc } as never, 't1', { mesaId: 33, categoriaId: 112 });
    expect(rpc).toHaveBeenCalledExactlyOnceWith('validate_ticket_ai_feedback', {
      p_ticket_id: 't1', p_resultado: 'corregida', p_mesa_id: 33, p_categoria_id: 112,
    });
    expect(fb).toMatchObject({ estado: 'corregida', finalMesaId: 33, finalCategoriaId: 112 });
    expect(esAptoEntrenamiento(fb)).toBe(true);
  });
});
