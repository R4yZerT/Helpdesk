// RF-08/RF-12 — Búsqueda y filtros compartidos de tickets.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ESTADO_OPTIONS, FilterDropdown, PRIORIDAD_OPTIONS, theme, type EstadoTicket, type PrioridadTicket } from '../../../../index.js';

type Props = {
  isWide: boolean;
  q: string;
  setQ: (value: string) => void;
  estado: EstadoTicket | '';
  setEstado: (value: EstadoTicket | '') => void;
  prioridad: PrioridadTicket | '';
  setPrioridad: (value: PrioridadTicket | '') => void;
  total: number | null;
  clearSearch: () => void;
  clearFilters: () => void;
};

export function TicketFilters({ isWide, q, setQ, estado, setEstado, prioridad, setPrioridad, total, clearSearch, clearFilters }: Props) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeCount = Number(!!estado) + Number(!!prioridad);
  const showFilters = isWide || filtersOpen;

  return (
    <View style={s.toolbar} testID="ticket-inbox-filters">
      <View style={[s.controls, isWide && s.controlsWide]}>
        <View style={s.searchRow}>
          <View style={s.search}>
            <TextInput value={q} onChangeText={setQ} placeholder="Buscar tickets"
              placeholderTextColor={theme.colors.muted} style={s.input} returnKeyType="search"
              accessibilityLabel="Buscar solicitudes" />
            {q ? (
              <Pressable onPress={clearSearch} style={s.clearSearch} accessibilityRole="button" accessibilityLabel="Limpiar búsqueda">
                <Text style={s.clearText}>×</Text>
              </Pressable>
            ) : null}
          </View>
          {!isWide ? (
            <Pressable onPress={() => setFiltersOpen(!filtersOpen)} style={s.filterButton}
              accessibilityRole="button" accessibilityState={{ expanded: filtersOpen }} aria-expanded={filtersOpen}>
              <Text style={s.link}>{activeCount ? `Filtros (${activeCount})` : 'Filtros'}</Text>
            </Pressable>
          ) : null}
        </View>
        {showFilters ? (
          <View style={s.options} testID="ticket-inbox-options">
            <FilterDropdown<EstadoTicket> label="Estado" value={estado} options={ESTADO_OPTIONS}
              onSelect={value => setEstado(value === 'todos' ? '' : value)} placeholder="Todos" />
            <FilterDropdown<PrioridadTicket> label="Prioridad" value={prioridad} options={PRIORIDAD_OPTIONS}
              onSelect={value => setPrioridad(value === 'todos' ? '' : value)} placeholder="Todas" />
          </View>
        ) : null}
      </View>
      <View style={s.meta}>
        {total != null ? (
          <Text style={s.count} accessibilityLiveRegion="polite" testID="ticket-inbox-total">
            {total} {total === 1 ? 'ticket' : 'tickets'}
          </Text>
        ) : null}
        {activeCount > 0 ? (
          <Pressable onPress={clearFilters} accessibilityRole="button" style={s.reset}>
            <Text style={s.link}>Limpiar filtros</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  toolbar: { paddingHorizontal: 16, paddingTop: 12, gap: 2 },
  controls: { gap: 10 },
  controlsWide: { flexDirection: 'row', gap: 16, alignItems: 'flex-end' },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  search: {
    flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.surface,
    borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 10,
  },
  input: { flex: 1, minHeight: 44, paddingHorizontal: 12, color: theme.colors.text, fontSize: 14 },
  clearSearch: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  clearText: { color: theme.colors.textSoft, fontSize: 22 },
  filterButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 10, backgroundColor: theme.colors.surface },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  count: { color: theme.colors.textSoft, fontSize: 12 },
  reset: { minHeight: 44, justifyContent: 'center' },
  link: { color: theme.colors.primaryDark, fontSize: 13, fontWeight: '700' },
});
