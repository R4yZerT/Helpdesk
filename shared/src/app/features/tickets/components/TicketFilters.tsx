import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CalendarDatePicker, ESTADO_OPTIONS, FilterDropdown, PRIORIDAD_OPTIONS, theme, type EstadoTicket, type PrioridadTicket, type Mesa, type TicketCategoria } from '../../../../index.js';

type Props = {
  isWide: boolean; q: string; setQ: (value: string) => void;
  estado: EstadoTicket | ''; setEstado: (value: EstadoTicket | '') => void;
  prioridad: PrioridadTicket | ''; setPrioridad: (value: PrioridadTicket | '') => void;
  total: number | null; clearSearch: () => void; clearFilters: () => void;
  mesaId?: number | ''; setMesaId?: (v: number | '') => void;
  categoriaId?: number | ''; setCategoriaId?: (v: number | '') => void;
  mesas?: Mesa[]; categorias?: TicketCategoria[];
  desde?: string; hasta?: string; setDesde?: (v: string) => void; setHasta?: (v: string) => void;
  children?: ReactNode; listActions?: ReactNode; extraFilterCount?: number;
};

export function TicketFilters({ isWide, q, setQ, estado, setEstado, prioridad, setPrioridad, total,
  clearSearch, clearFilters, mesaId, setMesaId, categoriaId, setCategoriaId, mesas, categorias, desde, hasta, setDesde, setHasta, children, listActions, extraFilterCount = 0 }: Props) {
  const [open, setOpen] = useState(false);
  const count = Number(!!estado) + Number(!!prioridad) + Number(!!mesaId) + Number(!!categoriaId) + Number(!!desde || !!hasta) + extraFilterCount;
  return <View style={s.toolbar} testID="ticket-inbox-filters">
    <View style={s.panel}>
      <Text accessibilityRole="header" style={s.heading}>Buscar y filtrar</Text>
      <View style={s.searchRow}>
        <View style={s.search}>
          <TextInput value={q} onChangeText={setQ} placeholder="Buscar por asunto o número"
            placeholderTextColor={theme.colors.muted} style={s.input} returnKeyType="search"
            accessibilityLabel="Buscar solicitudes" />
          {q ? <Pressable onPress={clearSearch} style={s.reset} accessibilityRole="button" accessibilityLabel="Limpiar búsqueda"><Text style={s.link}>Limpiar</Text></Pressable> : null}
        </View>
        {!isWide ? <Pressable onPress={() => setOpen(!open)} style={s.filterButton}
          accessibilityRole="button" accessibilityState={{ expanded: open }}>
          <Text style={s.link}>{count ? `Filtros (${count})` : 'Filtros'}</Text>
        </Pressable> : null}
      </View>
      {isWide || open ? <View style={s.options} testID="ticket-inbox-options">
        <FilterDropdown<EstadoTicket> label="Estado" value={estado} options={[{ value: '', label: 'Todos' }, ...ESTADO_OPTIONS]}
          onSelect={v => setEstado(v === 'todos' ? '' : v)} placeholder="Todos" />
        <FilterDropdown<PrioridadTicket> label="Prioridad" value={prioridad} options={[{ value: '', label: 'Todas' }, ...PRIORIDAD_OPTIONS]}
          onSelect={v => setPrioridad(v === 'todos' ? '' : v)} placeholder="Todas" />
        {mesas && setMesaId ? <FilterDropdown<number> label="Dependencia" value={mesaId ?? ''}
          options={[{ value: '', label: 'Todas' }, ...mesas.map(m => ({ value: m.id, label: m.nombre }))]} placeholder="Todas"
          onSelect={v => setMesaId(v === 'todos' ? '' : v)} /> : null}
        {categorias && setCategoriaId ? <FilterDropdown<number> label="Categoría" value={categoriaId ?? ''}
          options={[{ value: '', label: 'Todas' }, ...categorias.map(c => ({ value: c.id, label: c.subcategoria }))]} placeholder="Todas"
          onSelect={v => setCategoriaId(v === 'todos' ? '' : v)} /> : null}
      </View> : null}
      {(isWide || open) && children}
      {(isWide || open) && setDesde && setHasta ? <View style={s.dateSection}>
        <Text style={s.count}>Fecha de creación</Text>
        <View style={s.options}>
          <CalendarDatePicker label="Desde" value={desde} maxDate={hasta || undefined} onChange={setDesde} style={s.dateField} />
          <CalendarDatePicker label="Hasta" value={hasta} minDate={desde || undefined} onChange={setHasta} style={s.dateField} />
        </View>
      </View> : null}
    </View>
    <View style={s.meta}>
      <View style={s.resultMeta}>
      {total != null ? <Text style={s.count} accessibilityLiveRegion="polite" testID="ticket-inbox-total">
        {total} {total === 1 ? 'ticket' : 'tickets'}{count ? ` · ${count} filtros activos` : ''}
      </Text> : null}
      {count > 0 ? <Pressable onPress={clearFilters} accessibilityRole="button" style={s.reset}><Text style={s.link}>Limpiar filtros</Text></Pressable> : null}
      </View>
      {listActions}
    </View>
  </View>;
}

const s = StyleSheet.create({
  toolbar: { paddingHorizontal: 16, paddingTop: 12 },
  panel: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 16, padding: 14, gap: 12 },
  heading: { fontSize: 17, fontWeight: '700', color: theme.colors.text },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  search: { flex: 1, minWidth: 0, minHeight: 46, flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 10 },
  input: { flex: 1, minHeight: 44, paddingHorizontal: 12, color: theme.colors.text, fontSize: 15 },
  filterButton: { minHeight: 46, justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1, borderColor: theme.colors.primaryDark, borderRadius: 10, backgroundColor: theme.colors.primarySoft },
  dateSection: { gap: 6, borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 10 },
  dateField: { flex: 1, minWidth: 130 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8, minHeight: 44 },
  resultMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  count: { color: theme.colors.textSoft, fontSize: 13, fontWeight: '600' },
  reset: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  link: { color: theme.colors.primaryDark, fontSize: 13, fontWeight: '700' },
});
