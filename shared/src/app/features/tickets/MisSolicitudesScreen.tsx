// RF-08 — Bandeja del solicitante con filtros y paginación en servidor.
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { fetchCategorias, fetchMesas, listMyTickets, theme, type Mesa, type TicketCategoria } from '../../../index.js';
import { useTicketInbox } from '../../logic/useTicketInbox.js';
import { useAppServices } from '../../services.js';
import { TicketFilters } from './components/TicketFilters';
import { TicketListFooter, TicketListHeader, TicketRow } from './components/TicketRow';

type Props = { navigation: {
  navigate(name: 'DetalleTicket', params: { id: string }): void;
  navigate(name: 'CrearTicket'): void;
} };

export function MisSolicitudesScreen({ navigation }: Props) {
  const { supabase } = useAppServices();
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
  const inbox = useTicketInbox('mis-solicitudes', listMyTickets);
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [categorias, setCategorias] = useState<TicketCategoria[]>([]);

  useEffect(() => {
    void fetchMesas(supabase).then(setMesas).catch(() => {});
    void fetchCategorias(supabase).then(setCategorias).catch(() => {});
  }, [supabase]);

  return (
    <View style={s.screen} testID="requester-inbox">
      <View style={s.pageHeader}>
        <View style={s.titleGroup}>
          <Text accessibilityRole="header" style={s.title}>Mis solicitudes</Text>
          <Text style={s.subtitle}>Consulta el estado y el seguimiento de tus tickets.</Text>
        </View>
      <View style={s.actions}>
        <Pressable onPress={() => navigation.navigate('CrearTicket')} style={s.primary}
          accessibilityRole="button" accessibilityLabel="Crear nueva solicitud">
          <Text style={s.primaryText}>Nueva solicitud</Text>
        </Pressable>
      </View>
      </View>
      <TicketFilters {...inbox} isWide={isWide} mesas={mesas} categorias={categorias} />
      <FlatList
        data={inbox.tickets}
        keyExtractor={ticket => ticket.id}
        renderItem={({ item }) => (
          <TicketRow ticket={item} isWide={isWide}
            dependency={mesas.find(mesa => mesa.id === item.mesaId)?.nombre ?? (item.mesaId ? `Mesa ${item.mesaId}` : 'Sin dependencia')}
            onPress={() => navigation.navigate('DetalleTicket', { id: item.id })} />
        )}
        ListHeaderComponent={isWide && inbox.tickets.length > 0 ? <TicketListHeader /> : null}
        ListEmptyComponent={
          <View style={s.empty}>
            {inbox.loading || inbox.refreshing ? <ActivityIndicator color={theme.colors.primary} accessibilityLabel="Cargando solicitudes" />
            : inbox.failed ? (
              <>
                <Text style={s.muted}>No se pudieron cargar las solicitudes.</Text>
                <Pressable onPress={inbox.onRefresh} accessibilityRole="button" style={s.action}><Text style={s.link}>Reintentar</Text></Pressable>
              </>
            ) : <Text style={s.muted}>{inbox.hasCriteria ? 'Sin resultados' : 'Aún no tienes solicitudes.'}</Text>}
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
  screen: { flex: 1, width: '100%', maxWidth: 1200, alignSelf: 'center', backgroundColor: theme.colors.bg },
  pageHeader: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 4, gap: 12, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  titleGroup: { gap: 4, flexShrink: 1 },
  title: { fontSize: 26, fontWeight: '700', color: theme.colors.text },
  subtitle: { fontSize: 14, color: theme.colors.textSoft },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, alignItems: 'center', paddingHorizontal: 0, paddingTop: 0 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  link: { color: theme.colors.primaryDark, fontWeight: '700', fontSize: 13 },
  primary: { minHeight: 44, justifyContent: 'center', backgroundColor: theme.colors.primaryDark, paddingHorizontal: 14, borderRadius: 10 },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  list: { paddingHorizontal: 16, paddingBottom: 24, gap: 8 },
  ticketCard: { borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 12, overflow: 'hidden', backgroundColor: theme.colors.surface },
  empty: { alignItems: 'center', padding: 24, gap: 8 },
  muted: { color: theme.colors.textSoft, fontSize: 13 },
});
