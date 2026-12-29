import { useAppServices } from '../../services.js';
// RF-12 — Bandeja técnico asignados orden prioridad/antigüedad + Realtime
import { useCallback,useEffect,useState } from 'react';
import { ActivityIndicator,FlatList,Pressable,RefreshControl,StyleSheet,Text,View,useWindowDimensions } from 'react-native';
import { BulkPanel,ejecutarBulk,fetchCategorias,fetchMesas,listAssignedTickets,theme,type BulkAccion,type BulkResultado } from '../../../index.js';
import { TicketInboxHeader, TicketListActions } from '../tickets/components/TicketInboxHeader';
import { TicketFilters } from '../tickets/components/TicketFilters';
import { TicketListFooter, TicketListHeader, TicketRow } from '../tickets/components/TicketRow';

import { useTicketInbox } from '../../logic/useTicketInbox.js';

type Props = { navigation: {
  navigate(name: 'DetalleTicket', params: { id: string }): void;
  navigate(name: 'CrearTicket'): void;
} };

export function BandejaTecnicoScreen({ navigation }: Props) {
  const { supabase, reportError } = useAppServices();
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
  const inbox = useTicketInbox('bandeja-tecnico', listAssignedTickets);

  const [categorias, setCategorias] = useState<import('../../../index.js').TicketCategoria[]>([]);
  useEffect(() => { void fetchCategorias(supabase).then(setCategorias).catch(() => {}); }, [supabase]);
  const [mesas, setMesas] = useState<{ id: number; nombre: string }[]>([]);
  useEffect(() => { void fetchMesas(supabase).then(setMesas).catch(() => {}); }, [supabase]);
  const mesaName = useCallback((id: number | null) => mesas.find((m) => m.id === id)?.nombre ?? (id ? `Mesa ${id}` : '—'), [mesas]);
  // H10 — selección en lote
  const [modoBulk, setModoBulk] = useState(false);
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [ejecutandoBulk, setEjecutandoBulk] = useState(false);
  const [resultadoBulk, setResultadoBulk] = useState<BulkResultado | null>(null);

  const toggleSeleccion = useCallback((id: string) => {
    setSeleccion((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const { onRefresh } = inbox;
  const onEjecutarBulk = useCallback(async (accion: BulkAccion, args: { solucion?: string; mesaId?: number }) => {
    setEjecutandoBulk(true);
    try {
      const r = await ejecutarBulk(supabase, {
        ids: seleccion,
        operacion: accion === 'cerrar' ? 'cerrar' : 'reasignar',
        solucion: args.solucion,
        mesaId: args.mesaId,
      });
      setResultadoBulk(r);
      setSeleccion([]);
      onRefresh();
    } catch (e) {
      reportError(e, { flujo: 'bandeja-bulk' });
    } finally {
      setEjecutandoBulk(false);
    }
  }, [seleccion, onRefresh, supabase, reportError]);

  return (
    <View style={s.wrap} testID="technician-inbox">
      <TicketInboxHeader title="Bandeja asignada" subtitle="Consulta y gestiona los tickets asignados a tu cuenta." />
      <TicketFilters {...inbox} isWide={isWide} categorias={categorias}
        listActions={<TicketListActions selectionMode={modoBulk}
          hasVisible={inbox.tickets.length > 0} allVisibleSelected={inbox.tickets.length > 0 && inbox.tickets.every(t => seleccion.includes(t.id))}
          onSelectVisible={() => setSeleccion(previous => {
            const visible = inbox.tickets.map(t => t.id);
            return visible.every(id => previous.includes(id))
              ? previous.filter(id => !visible.includes(id))
              : [...new Set([...previous, ...visible])];
          })} onToggleSelection={() => {
          setModoBulk(v => !v); setSeleccion([]); setResultadoBulk(null);
        }} />} />
      <FlatList
        data={inbox.tickets}
        keyExtractor={ticket => ticket.id}
        renderItem={({ item }) => (
          <TicketRow ticket={item} isWide={isWide} technician dependency={mesaName(item.mesaId)}
            selected={modoBulk ? seleccion.includes(item.id) : undefined}
            onPress={() => modoBulk ? toggleSeleccion(item.id) : navigation.navigate('DetalleTicket', { id: item.id })} />
        )}
        ListHeaderComponent={isWide && inbox.tickets.length > 0 ? <TicketListHeader technician /> : null}
        ListEmptyComponent={
          <View style={s.empty}>
            {inbox.loading || inbox.refreshing ? <ActivityIndicator color={theme.colors.primary} accessibilityLabel="Cargando bandeja" />
            : inbox.failed ? (
              <>
                <Text style={s.muted}>No se pudo cargar la bandeja.</Text>
                <Pressable onPress={inbox.onRefresh} accessibilityRole="button" style={s.action}><Text style={s.link}>Reintentar</Text></Pressable>
              </>
            ) : <Text style={s.muted}>{inbox.hasCriteria ? 'Sin resultados' : 'Sin tickets asignados'}</Text>}
          </View>
        }
        ListFooterComponent={inbox.tickets.length ? <TicketListFooter {...inbox} /> : null}
        onEndReached={inbox.onEndReached}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={inbox.refreshing} onRefresh={inbox.onRefresh} tintColor={theme.colors.primary} />}
        contentContainerStyle={s.list}
      />
      {modoBulk || resultadoBulk ? (
        <BulkPanel
          seleccionados={seleccion.length}
          acciones={['cerrar', 'mesa']}
          mesas={mesas}
          ejecutando={ejecutandoBulk}
          resultado={resultadoBulk}
          onLimpiar={() => setSeleccion([])}
          onEjecutar={onEjecutarBulk}
          onCerrarResultado={() => setResultadoBulk(null)}
        />
      ) : null}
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
