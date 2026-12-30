import { getMesaNombrePorDominio } from './ia.js';
import { normalizarNombre } from './types.js';

export function matchesDashboardMesa(
  dominio: string, mesaIds: number[], mesas: { id: number; nombre: string }[],
): boolean {
  if (!mesaIds.length) return true;
  const name = getMesaNombrePorDominio(dominio);
  return name !== null && mesas.some(m =>
    mesaIds.includes(m.id) && normalizarNombre(m.nombre) === normalizarNombre(name));
}
