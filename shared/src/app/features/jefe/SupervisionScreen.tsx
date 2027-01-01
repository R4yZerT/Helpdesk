import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchCategorias, fetchMesas, fetchTecnicoNombres, FilterDropdown, listMyTickets, theme,
  type ListMyTicketsParams, type Mesa, type TicketCategoria } from '../../../index.js';
import { useAppServices } from '../../services.js';
import { useTicketInbox } from '../../logic/useTicketInbox.js';
import { TicketInboxHeader } from '../tickets/components/TicketInboxHeader';
import { TicketFilters } from '../tickets/components/TicketFilters';
import { TicketListFooter, TicketListHeader, TicketRow } from '../tickets/components/TicketRow';

type Props = { navigation: { navigate(name: 'DetalleSupervision', params: { id: string }): void } };
type Assignment = 'assigned' | 'unassigned';

export function SupervisionScreen({ navigation }: Props) {
  const { profile } = useAppServices();
  if (profile?.rol !== 'jefe' || !profile.activo ||
    (profile.mesa_id !== null && (!Number.isInteger(profile.mesa_id) || profile.mesa_id <= 0))) {
    return <Text style={s.muted}>Supervisión no disponible para este perfil.</Text>;
  }
  return <SupervisionInbox key={profile.id + ':' + profile.mesa_id} fixedMesa={profile.mesa_id} navigation={navigation} />;
}

function SupervisionInbox({ navigation, fixedMesa }: Props & { fixedMesa: number | null }) {
  const { supabase, reportError } = useAppServices();
  const isWide = useWindowDimensions().width >= 1024;
  const [assignment, setAssignment] = useState<Assignment | ''>('');
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [categorias, setCategorias] = useState<TicketCategoria[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});

  // RLS también permite leer solicitudes propias fuera de la mesa supervisada.
  const list = useCallback((client: SupabaseClient, options: ListMyTicketsParams) =>
    listMyTickets(client, {
      ...options,
      mesaId: fixedMesa ?? options.mesaId,
      tecnicoId: assignment === 'assigned' ? '__assigned' : assignment === 'unassigned' ? null : undefined,
    }), [fixedMesa, assignment]);
  const inbox = useTicketInbox('supervision', list);
  useEffect(() => {
    const failed = (error: unknown) => reportError(error, { flujo: 'supervision-catalogos' });
    void fetchMesas(supabase).then(setMesas).catch(failed);
    void fetchCategorias(supabase).then(setCategorias).catch(failed);
  }, [supabase, reportError]);
  const { tickets } = inbox;
  useEffect(() => {
    if (!tickets.length) return;
    let active = true;
    void fetchTecnicoNombres(supabase, tickets.map(t => t.tecnicoAsignadoId)).then(result => {
      if (active) setNames(result);
    });
    return () => { active = false; };
  }, [supabase, tickets]);
  const mesaName = (id: number | null) => mesas.find(m => m.id === id)?.nombre ?? (id ? 'Mesa ' + id : 'Sin dependencia');

  return (
    <View style={s.wrap} testID="supervision-inbox">
      <FlatList
        keyboardShouldPersistTaps="handled"
        data={tickets}
        keyExtractor={ticket => ticket.id}
        ListHeaderComponent={<>
          <TicketInboxHeader title="Supervisión de tickets"
            subtitle={fixedMesa === null ? 'Todas las dependencias' : mesaName(fixedMesa)}
            action={<Pressable onPress={inbox.onRefresh} accessibilityRole="button" style={s.action}>
              <Text style={s.link}>Actualizar</Text>
            </Pressable>} />
          <TicketFilters {...inbox} isWide={isWide} categorias={categorias} mesas={fixedMesa === null ? mesas : undefined}
            extraFilterCount={Number(!!assignment)} clearFilters={() => { setAssignment(''); inbox.clearFilters(); }}>
            <FilterDropdown<Assignment> label="Asignación" value={assignment} placeholder="Todas"
              options={[{ value: '', label: 'Todas' }, { value: 'assigned', label: 'Asignados' }, { value: 'unassigned', label: 'Sin asignar' }]}
              onSelect={value => setAssignment(value === 'todos' ? '' : value)} />
          </TicketFilters>
          {isWide && tickets.length > 0 ? <TicketListHeader technician dependencyLabel={fixedMesa === null ? 'Mesa / Técnico' : 'Técnico'} /> : null}
        </>}
        renderItem={({ item }) => {
          const technician = item.tecnicoAsignadoId ? names[item.tecnicoAsignadoId] ?? 'Asignado' : 'Sin asignar';
          return <TicketRow ticket={item} isWide={isWide} technician
            dependency={fixedMesa === null ? mesaName(item.mesaId) + ' · ' + technician : technician}
            onPress={() => navigation.navigate('DetalleSupervision', { id: item.id })} />;
        }}
        ListEmptyComponent={
          <View style={s.empty}>
            {inbox.loading || inbox.refreshing ? <ActivityIndicator color={theme.colors.primary} accessibilityLabel="Cargando bandeja" />
            : inbox.failed ? (
              <>
                <Text style={s.muted}>No se pudo cargar la bandeja.</Text>
                <Pressable onPress={inbox.onRefresh} accessibilityRole="button" style={s.action}><Text style={s.link}>Reintentar</Text></Pressable>
              </>
            ) : <Text style={s.muted}>{inbox.hasCriteria || assignment ? 'Sin resultados' : 'Sin tickets para supervisar'}</Text>}
          </View>
        }
        ListFooterComponent={inbox.tickets.length ? <TicketListFooter {...inbox} /> : null}
        onEndReached={inbox.onEndReached}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={inbox.refreshing} onRefresh={inbox.onRefresh} tintColor={theme.colors.primary} />}
        contentContainerStyle={s.list}
      />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, width: '100%', maxWidth: 1200, alignSelf: 'center', backgroundColor: theme.colors.bg },
  action: { minHeight: 44, justifyContent: 'center' },
  link: { color: theme.colors.primaryDark, fontWeight: '700', fontSize: 13 },
  list: { paddingHorizontal: 16, paddingBottom: 24, gap: 8 },
  empty: { alignItems: 'center', padding: 24, gap: 8 },
  muted: { color: theme.colors.textSoft, fontSize: 13 },
});
