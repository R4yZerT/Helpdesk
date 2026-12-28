// RF-17 — Filtros y exportación del tablero.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ESTADO_OPTIONS, PRIORIDAD_OPTIONS } from '../../filters.js';
import { CalendarDatePicker } from '../CalendarDatePicker.js';
import { FilterDropdown } from '../FilterDropdown.js';
import { theme } from '../theme.js';

export type FilterRange = 'hoy' | '7d' | '30d' | 'custom';

const ranges: { value: FilterRange; label: string }[] = [
  { value: 'hoy', label: 'Hoy' },
  { value: '7d', label: 'Últimos 7 días' },
  { value: '30d', label: 'Últimos 30 días' },
  { value: 'custom', label: 'Personalizado' },
];

export function FilterBar({
  range, onRangeChange, mesaId, onMesaChange, mesas, fixedMesaId, disabled,
  estado, onEstadoChange, prioridad, onPrioridadChange, categoriaId, onCategoriaChange, categorias,
  tecnicoId, onTecnicoChange, tecnicos, customDesde, customHasta, onCustomDesdeChange,
  onCustomHastaChange, onReset, onExport, onExportPng, onExportPdf,
}: {
  range: FilterRange;
  onRangeChange: (value: FilterRange) => void;
  mesaId: number | '';
  onMesaChange: (value: number | '') => void;
  mesas: { id: number; nombre: string }[];
  fixedMesaId: number | null;
  disabled: boolean;
  estado: string;
  onEstadoChange: (value: string) => void;
  prioridad: string;
  onPrioridadChange: (value: string) => void;
  categoriaId: number | '';
  onCategoriaChange: (value: number | '') => void;
  categorias: { id: number; nombre: string }[];
  tecnicoId: string;
  onTecnicoChange: (value: string) => void;
  tecnicos: { id: string; nombre: string }[];
  customDesde: string;
  customHasta: string;
  onCustomDesdeChange: (value: string) => void;
  onCustomHastaChange: (value: string) => void;
  onReset: () => void;
  onExport: () => void;
  onExportPng?: () => void;
  onExportPdf?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const additional = [estado, prioridad, categoriaId, tecnicoId].filter(Boolean).length;
  const active = additional > 0 || mesaId !== '' || range !== '30d';
  const menu = [{ value: 'csv', label: 'CSV' }, ...(onExportPng ? [{ value: 'png', label: 'PNG' }] : []), ...(onExportPdf ? [{ value: 'pdf', label: 'PDF' }] : [])];

  return (
    <View style={s.wrap} testID="dashboard-filters">
      <View style={s.row}>
        <FilterDropdown<FilterRange> label="Periodo" value={range} options={ranges}
          onSelect={(value) => { if (value && value !== 'todos') onRangeChange(value); }} />
        {fixedMesaId == null ? (
          <FilterDropdown<number> label="Dependencia" value={mesaId} placeholder="Todas"
            options={[{ value: '', label: 'Todas' }, ...mesas.map(({ id, nombre }) => ({ value: id, label: nombre }))]}
            onSelect={(value) => { if (value !== 'todos') onMesaChange(value); }} />
        ) : (
          <Text style={s.scope} testID="dashboard-fixed-dependency">Dependencia · {mesas.find((mesa) => mesa.id === fixedMesaId)?.nombre ?? 'Asignada'}</Text>
        )}
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }} style={s.button} onPress={() => setExpanded(!expanded)}>
          <Text style={s.link}>Más filtros{additional ? ` (${additional})` : ''}</Text>
        </Pressable>
        <FilterDropdown<string> label="Exportar" value="" placeholder="Formato" options={menu} disabled={disabled}
          onSelect={(value) => {
            if (value === 'csv') onExport();
            if (value === 'png') onExportPng?.();
            if (value === 'pdf') onExportPdf?.();
          }} />
        {active ? <Pressable accessibilityRole="button" accessibilityLabel="Restablecer filtros" style={s.button} onPress={onReset}><Text style={s.link}>Restablecer</Text></Pressable> : null}
      </View>
      {range === 'custom' ? (
        <View style={s.row}>
          <CalendarDatePicker label="Desde" value={customDesde} maxDate={customHasta} onChange={onCustomDesdeChange} />
          <CalendarDatePicker label="Hasta" value={customHasta} minDate={customDesde} onChange={onCustomHastaChange} />
        </View>
      ) : null}
      {expanded ? (
        <View style={s.additional} testID="dashboard-more-filters">
          <FilterDropdown label="Estado" value={estado} onSelect={(value) => onEstadoChange(String(value))} options={ESTADO_OPTIONS} />
          <FilterDropdown label="Prioridad" value={prioridad} onSelect={(value) => onPrioridadChange(String(value))} options={PRIORIDAD_OPTIONS} />
          <FilterDropdown<number> label="Categoría" value={categoriaId}
            options={[{ value: '', label: 'Todas las categorías' }, ...categorias.map(({ id, nombre }) => ({ value: id, label: nombre }))]}
            onSelect={(value) => { if (value !== 'todos') onCategoriaChange(value); }} />
          <FilterDropdown<string> label="Técnico" value={tecnicoId}
            options={[{ value: '', label: 'Todos los técnicos' }, ...tecnicos.map(({ id, nombre }) => ({ value: id, label: nombre }))]}
            onSelect={onTecnicoChange} />
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, padding: 12, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  additional: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', paddingTop: 10, borderTopWidth: 1, borderColor: theme.colors.border },
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  link: { color: theme.colors.primaryDark, fontWeight: '700', fontSize: 13 },
  scope: { color: theme.colors.textSoft, fontSize: 13, flexShrink: 1 },
});
