// Loop de validación IA — clasificación mesa/categoría (RF IA validación)
// La IA sugiere al crear; el técnico asignado confirma o corrige en el detalle.
// Solo los registros confirmada/corregida alimentan el dataset de reentrenamiento.

import type { SupabaseClient } from '@supabase/supabase-js';

export type FuenteIa = 'beto' | 'reglas' | 'manual' | 'desconocida';
export type EstadoIa = 'pendiente' | 'confirmada' | 'corregida';

export type TicketIaFeedback = {
  ticketId: string;
  sugeridoMesaId: number | null;
  sugeridoCategoriaId: number | null;
  confianza: number | null;
  fuente: FuenteIa;
  estado: EstadoIa;
  finalMesaId: number | null;
  finalCategoriaId: number | null;
  validadoPor: string | null;
  validadoEn: string | null;
};

const FUENTES: readonly string[] = ['beto', 'reglas', 'manual', 'desconocida'];
const ESTADOS: readonly string[] = ['pendiente', 'confirmada', 'corregida'];

function esFuenteIa(v: unknown): v is FuenteIa {
  return typeof v === 'string' && (FUENTES as readonly string[]).includes(v);
}

function esEstadoIa(v: unknown): v is EstadoIa {
  return typeof v === 'string' && (ESTADOS as readonly string[]).includes(v);
}

function mapRow(row: Record<string, unknown>): TicketIaFeedback {
  return {
    ticketId: String(row.ticket_id ?? ''),
    sugeridoMesaId: (row.sugerido_mesa_id as number | null) ?? null,
    sugeridoCategoriaId: (row.sugerido_categoria_id as number | null) ?? null,
    confianza: typeof row.confianza === 'number' ? (row.confianza as number) : null,
    fuente: esFuenteIa(row.fuente) ? (row.fuente as FuenteIa) : 'desconocida',
    estado: esEstadoIa(row.estado) ? (row.estado as EstadoIa) : 'pendiente',
    finalMesaId: (row.final_mesa_id as number | null) ?? null,
    finalCategoriaId: (row.final_categoria_id as number | null) ?? null,
    validadoPor: (row.validado_por as string | null) ?? null,
    validadoEn: (row.validado_en as string | null) ?? null,
  };
}

// Solo confirmada/corregida es apta para entrenamiento.
export function esAptoEntrenamiento(fb: TicketIaFeedback | null | undefined): boolean {
  return fb?.estado === 'confirmada' || fb?.estado === 'corregida';
}

export async function getIaFeedback(
  client: SupabaseClient,
  ticketId: string,
): Promise<TicketIaFeedback | null> {
  const { data, error } = await client
    .from('ticket_ia_feedback')
    .select('*')
    .eq('ticket_id', ticketId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapRow(data as Record<string, unknown>);
}

async function validarClasificacion(
  client: SupabaseClient,
  ticketId: string,
  resultado: 'confirmada' | 'corregida',
  final?: { mesaId: number; categoriaId: number },
): Promise<TicketIaFeedback> {
  const { data, error } = await client.rpc('validate_ticket_ai_feedback', {
    p_ticket_id: ticketId,
    p_resultado: resultado,
    ...(final ? { p_mesa_id: final.mesaId, p_categoria_id: final.categoriaId } : {}),
  });
  if (error) throw new Error(error.message);
  return mapRow(data as Record<string, unknown>);
}

export function confirmarClasificacion(
  client: SupabaseClient,
  ticketId: string,
): Promise<TicketIaFeedback> {
  return validarClasificacion(client, ticketId, 'confirmada');
}

export async function corregirClasificacion(
  client: SupabaseClient,
  ticketId: string,
  final: { mesaId: number; categoriaId: number },
): Promise<TicketIaFeedback> {
  if (!Number.isInteger(final.mesaId) || final.mesaId <= 0) {
    throw new Error('Selecciona la dependencia correcta');
  }
  if (!Number.isInteger(final.categoriaId) || final.categoriaId <= 0) {
    throw new Error('Selecciona la categoría correcta');
  }
  return validarClasificacion(client, ticketId, 'corregida', final);
}
