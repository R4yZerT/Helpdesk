import { resolverMesaId } from './ia.js';
import type { Mesa } from './tickets.js';

export function matchesDashboardMesa(
  dominio: string, mesaIds: number[], mesas: Pick<Mesa, 'id' | 'nombre' | 'dominio_categoria'>[],
): boolean {
  if (!mesaIds.length) return true;
  const id = resolverMesaId(dominio, mesas);
  return id !== null && mesaIds.includes(id);
}
