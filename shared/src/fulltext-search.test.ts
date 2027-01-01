// H9 — Búsqueda full-text español con fallback a ILIKE.
import { describe, expect, it, vi } from 'vitest';
import { listAssignedTickets, listMyTickets } from './tickets.js';

const fila = {
  id: 't1', numero: 7, usuario_id: 'u1', mesa_id: 1, categoria_id: 2,
  asunto: 'Wifi caído', descripcion: 'Se cae cada 10 min', prioridad: 'alta',
  estado: 'abierto', tecnico_asignado_id: null, fecha_resolucion: null,
  solucion_aplicada: null, creado_en: new Date().toISOString(),
  actualizado_en: new Date().toISOString(), sla_vence_en: null,
};

type SearchResult = {
  data: (typeof fila)[] | null;
  error: { message: string } | null;
  count: number | null;
};

function mockClient(firstError?: string) {
  const responses: SearchResult[] = [];
  if (firstError) responses.push({ data: null, error: { message: firstError }, count: null });
  const success: SearchResult = { data: [fila], error: null, count: 1 };
  const chain = () => vi.fn().mockReturnThis();
  const q = {
    eq: chain(), ilike: chain(), or: chain(), textSearch: chain(), order: chain(),
    range: chain(), is: chain(), not: chain(), select: chain(),
    then(resolve: (value: SearchResult) => void, reject: (error: unknown) => void) {
      return Promise.resolve(responses.shift() ?? success).then(resolve, reject);
    },
  };
  const client = {
    from: vi.fn(() => q),
    auth: { getUser: vi.fn(async () => ({ data: { user: { id: 'u1' } } })) },
  };
  return { client: client as unknown as Parameters<typeof listMyTickets>[0], q };
}

describe('listMyTickets con full-text', () => {
  it('usa textSearch español ante q de texto', async () => {
    const { client, q } = mockClient();
    const r = await listMyTickets(client, { q: 'wifi caido', page: 0, pageSize: 20 });
    expect(q.textSearch).toHaveBeenCalledWith('search_vector', 'wifi caido', {
      type: 'websearch', config: 'spanish',
    });
    expect(r.data).toHaveLength(1);
  });

  it('cae a ILIKE si la columna search_vector aún no existe', async () => {
    const { client, q } = mockClient('column "search_vector" does not exist');
    const r = await listMyTickets(client, { q: 'impresora', page: 0, pageSize: 20 });
    expect(q.ilike).toHaveBeenCalledWith('asunto', '%impresora%');
    expect(r.data).toHaveLength(1);
  });

  it('q numérico mantiene búsqueda por número sin textSearch', async () => {
    const { client, q } = mockClient();
    await listMyTickets(client, { q: '#7', page: 0, pageSize: 20 });
    expect(q.or.mock.calls[0][0]).toContain('numero.eq.7');
    expect(q.textSearch).not.toHaveBeenCalled();
  });

  it('avisa vía onFallbackFulltext al caer a ILIKE', async () => {
    const { client } = mockClient('column "search_vector" does not exist');
    const avisos: { consulta: string; motivo: string }[] = [];
    await listMyTickets(client, { q: 'impresora', onFallbackFulltext: (i) => avisos.push(i) });
    expect(avisos).toHaveLength(1);
    expect(avisos[0].consulta).toBe('impresora');
    expect(avisos[0].motivo).toContain('search_vector');
  });
});

describe('listAssignedTickets con full-text', () => {
  it('usa textSearch y cae a ILIKE ante error de columna', async () => {
    const { client, q } = mockClient('search_vector missing');
    const r = await listAssignedTickets(client, { q: 'wifi', page: 0, pageSize: 20 });
    expect(q.textSearch).toHaveBeenCalledWith('search_vector', 'wifi', { type: 'websearch', config: 'spanish' });
    expect(q.ilike).toHaveBeenCalledWith('asunto', '%wifi%');
    expect(r.data).toHaveLength(1);
  });
});
