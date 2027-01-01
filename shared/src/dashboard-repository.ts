import type { SupabaseClient } from '@supabase/supabase-js';
import type { DashboardKpiRow } from './dashboard-analytics.js';
import type { EstadoTicket, PrioridadTicket } from './types.js';

export type DashboardQueryFilters = {
  desde?: string;
  hasta?: string;
  mesaIds?: number[];
  categoriaId?: number;
  estado?: string;
  prioridad?: string;
  tecnicoId?: string;
};

type Projection = {
  estado: { estado: EstadoTicket };
  prioridad: { prioridad: PrioridadTicket };
  creado_en: { creado_en: string };
  categoria_id: { categoria_id: number };
  'creado_en,mesa_id': { creado_en: string; mesa_id: number | null };
  'estado,prioridad,creado_en,sla_vence_en,fecha_resolucion': DashboardKpiRow;
};

const EXPORT_COLUMNS = 'numero,asunto,estado,prioridad,mesa_id,categoria_id,creado_en,actualizado_en';
type ExportTicket = Projection['creado_en,mesa_id'] & Projection['categoria_id'] &
  Projection['estado'] & Projection['prioridad'] & {
    numero: number; asunto: string; actualizado_en: string;
  };

const DASHBOARD_PAGE_SIZE = 1000;

type Filterable<T> = {
  gte(column: string, value: string): T;
  lte(column: string, value: string): T;
  in(column: string, values: number[]): T;
  eq(column: string, value: string | number): T;
};

function applyFilters<T extends Filterable<T>>(query: T, filters: DashboardQueryFilters) {
  if (filters.desde) query = query.gte('creado_en', filters.desde);
  if (filters.hasta) query = query.lte('creado_en', filters.hasta);
  if (filters.mesaIds?.length) query = query.in('mesa_id', filters.mesaIds);
  if (filters.categoriaId) query = query.eq('categoria_id', filters.categoriaId);
  if (filters.estado) query = query.eq('estado', filters.estado);
  if (filters.prioridad) query = query.eq('prioridad', filters.prioridad);
  if (filters.tecnicoId) query = query.eq('tecnico_asignado_id', filters.tecnicoId);
  return query;
}

export async function fetchDashboardTicketRows<C extends keyof Projection>(
  client: SupabaseClient,
  columns: C,
  filters: DashboardQueryFilters,
): Promise<Projection[C][]> {
  const rows: Projection[C][] = [];
  for (let offset = 0; ; offset += DASHBOARD_PAGE_SIZE) {
    let query = client.from('tickets').select<C, Projection[C]>(columns)
      .order('id', { ascending: true })
      .range(offset, offset + DASHBOARD_PAGE_SIZE - 1);
    query = applyFilters(query, filters);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    const page = (data ?? []);
    rows.push(...page);
    if (page.length < DASHBOARD_PAGE_SIZE) return rows;
  }
}

export async function fetchTicketsFiltrados(
  client: SupabaseClient,
  filters: DashboardQueryFilters,
  limit = 2000,
): Promise<ExportTicket[]> {
  const maxRows = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 0;
  const rows: ExportTicket[] = [];
  for (let offset = 0; offset < maxRows; offset += DASHBOARD_PAGE_SIZE) {
    const pageSize = Math.min(DASHBOARD_PAGE_SIZE, maxRows - offset);
    let query = client.from('tickets')
      .select<typeof EXPORT_COLUMNS, ExportTicket>(EXPORT_COLUMNS)
      .order('creado_en', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + pageSize - 1);
    query = applyFilters(query, filters);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    const page = (data ?? []);
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
}
