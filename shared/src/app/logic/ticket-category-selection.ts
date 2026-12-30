import { getPrioridadPorCategoria, resolverMesaId } from '../../ia.js';
import type { CreateTicketInput, Mesa, TicketCategoria } from '../../tickets.js';

export function ticketCategorySelection(
  categoria: TicketCategoria,
  categorias: TicketCategoria[],
  mesas: Mesa[],
): Pick<CreateTicketInput, 'categoriaId' | 'prioridad' | 'mesaId'> {
  return {
    categoriaId: categoria.id,
    prioridad: getPrioridadPorCategoria(categoria.id, categorias),
    mesaId: resolverMesaId(categoria.dominio, mesas),
  };
}

export function categoriesForMesa(mesaId: number | null, categorias: TicketCategoria[], mesas: Mesa[]) {
  return mesaId == null ? [] : categorias.filter(c => resolverMesaId(c.dominio, mesas) === mesaId);
}

export function selectTicketMesa(form: CreateTicketInput, mesaId: number | null): CreateTicketInput {
  const keepsCategory = mesaId != null && mesaId === form.mesaId;
  return { ...form, mesaId, categoriaId: keepsCategory ? form.categoriaId : 0 };
}
