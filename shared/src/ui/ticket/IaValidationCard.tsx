// Valida la clasificación IA sugerida al crear (RF IA validación).
// El técnico asignado confirma (sí) o reclasifica (no, obligatorio).
// Sin respuesta el registro queda pendiente y NO es apto para entrenamiento.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  confirmarClasificacion,
  corregirClasificacion,
  getIaFeedback,
  type TicketIaFeedback,
} from '../../ia-feedback.js';
import { theme } from '../theme.js';
import { FilterDropdown } from '../FilterDropdown.js';

type Props = {
  supabase: SupabaseClient;
  ticketId: string;
  ticketMesaId: number | null;
  ticketCategoriaId: number | null;
  ticketTecnicoAsignadoId: string | null;
  validadorId: string | null;
  mesas: { id: number; nombre: string }[];
  categorias: { id: number; dominio: string; subcategoria: string }[];
  onValidated?: (fb: TicketIaFeedback) => void;
};

// Fuentes reales de una sugerencia; 'desconocida' = fila creada sin sugerencia.
const FUENTE_LABEL: Record<string, string> = {
  beto: 'BETO',
  reglas: 'reglas locales',
};

export function IaValidationCard({ supabase, ticketId, ticketMesaId, ticketCategoriaId, ticketTecnicoAsignadoId, validadorId, mesas, categorias, onValidated }: Props) {
  const [fb, setFb] = useState<TicketIaFeedback | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modoCorregir, setModoCorregir] = useState(false);
  const [nuevaMesa, setNuevaMesa] = useState<number | ''>('');
  const [nuevaCategoria, setNuevaCategoria] = useState<number | ''>('');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getIaFeedback(supabase, ticketId)
      .then((r) => { if (alive) setFb(r); })
      .catch((e) => { if (alive) setError(e instanceof Error ? e.message : String(e)); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [supabase, ticketId]);

  if (loading) return null;
  // Sin fila (tickets legacy) o ya validada → no bloquear.
  if (!fb || fb.estado !== 'pendiente') return null;
  // Solo valida el técnico al que se asignó automáticamente este ticket.
  if (!validadorId || validadorId !== ticketTecnicoAsignadoId) return null;
  // No presentar como IA una clasificación manual o de origen desconocido.
  if (!(fb.fuente in FUENTE_LABEL)) return null;
  // El trigger crea una fila vacía por ticket: sin sugerencia no hay nada que validar.
  const haySugerencia = fb.sugeridoCategoriaId != null;
  if (!haySugerencia) return null;

  const mesaDifiere = fb.sugeridoMesaId !== null && fb.sugeridoMesaId !== ticketMesaId;
  const categoriaDifiere = fb.sugeridoCategoriaId !== ticketCategoriaId;
  const coincideConSugerencia = !mesaDifiere && !categoriaDifiere;
  const mesaSug = mesas.find((m) => m.id === fb.sugeridoMesaId)?.nombre;
  const catSug = categorias.find((c) => c.id === fb.sugeridoCategoriaId);
  const fuente = FUENTE_LABEL[fb.fuente];
  const confianza = fb.confianza != null ? ` · ${Math.round(fb.confianza * 100)}% de confianza` : '';

  const onSi = async () => {
    setSaving(true);
    setError(null);
    try {
      const r = await confirmarClasificacion(supabase, ticketId);
      setFb(r);
      onValidated?.(r);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setSaving(false); }
  };

  const onNoGuardar = async () => {
    if (nuevaMesa === '' || nuevaCategoria === '') {
      setError('Reclasifica: elige dependencia y categoría correctas (obligatorio)');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const r = await corregirClasificacion(supabase, ticketId, { mesaId: Number(nuevaMesa), categoriaId: Number(nuevaCategoria) });
      setFb(r);
      onValidated?.(r);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setSaving(false); }
  };

  const catOptions = categorias.map((c) => ({ value: c.id, label: `${c.dominio} · ${c.subcategoria}` }));

  return (
    <View style={s.card}>
      <Text accessibilityRole="header" style={s.title}>Validar clasificación sugerida</Text>
      <Text style={s.detail}>{fuente}{confianza}</Text>
      {coincideConSugerencia ? (
        <Text style={s.detail}>La sugerencia coincide con los detalles del ticket.</Text>
      ) : (
        <View style={s.col}>
          {categoriaDifiere ? (
            <Text style={s.detail}>Categoría sugerida · {catSug ? `${catSug.dominio} · ${catSug.subcategoria}` : 'No disponible'}</Text>
          ) : null}
          {mesaDifiere ? <Text style={s.detail}>Dependencia sugerida · {mesaSug ?? 'No disponible'}</Text> : null}
        </View>
      )}
      {!modoCorregir ? (
        <View style={s.row}>
          <Pressable onPress={onSi} disabled={saving || !coincideConSugerencia} style={[s.btn, s.btnYes, !coincideConSugerencia && { opacity: 0.5 }]} accessibilityRole="button" accessibilityLabel="Sí, clasificación correcta">
            <Text style={s.btnYesText}>{saving ? 'Guardando…' : 'Sí, está bien'}</Text>
          </Pressable>
          <Pressable onPress={() => setModoCorregir(true)} disabled={saving} style={[s.btn, s.btnNo]} accessibilityRole="button" accessibilityLabel="No, reclasificar">
            <Text style={s.btnNoText}>No, reclasificar</Text>
          </Pressable>
        </View>
      ) : (
        <View style={s.col}>
          <FilterDropdown<number>
            label="Dependencia correcta *"
            value={nuevaMesa}
            options={mesas.map((m) => ({ value: m.id, label: m.nombre }))}
            placeholder="Seleccionar dependencia"
            onSelect={(v) => setNuevaMesa(v === '' ? '' : Number(v))}
          />
          <FilterDropdown<number>
            label="Categoría correcta *"
            value={nuevaCategoria}
            options={catOptions}
            placeholder="Seleccionar categoría"
            onSelect={(v) => setNuevaCategoria(v === '' ? '' : Number(v))}
          />
          <View style={s.row}>
            <Pressable onPress={() => setModoCorregir(false)} disabled={saving} style={[s.btn, s.btnGhost]}>
              <Text style={s.btnGhostText}>Volver</Text>
            </Pressable>
            <Pressable onPress={onNoGuardar} disabled={saving} style={[s.btn, s.btnYes]}>
              <Text style={s.btnYesText}>{saving ? 'Guardando…' : 'Guardar corrección'}</Text>
            </Pressable>
          </View>
        </View>
      )}
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderLeftWidth: 4, borderLeftColor: theme.colors.primary, borderRadius: 12, padding: 14, gap: 12, ...theme.shadow.soft },
  title: { fontSize: 14, fontWeight: '800', color: theme.colors.text },
  detail: { fontSize: 11, color: theme.colors.textSoft },
  row: { flexDirection: 'row', gap: 8 },
  col: { gap: 8 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', borderWidth: 1 },
  btnYes: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  btnYesText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  btnNo: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
  btnNoText: { color: theme.colors.textSoft, fontWeight: '800', fontSize: 12 },
  btnGhost: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
  btnGhostText: { color: theme.colors.textSoft, fontWeight: '700', fontSize: 12 },
  error: { fontSize: 11, color: theme.colors.danger, fontWeight: '700' },
});
