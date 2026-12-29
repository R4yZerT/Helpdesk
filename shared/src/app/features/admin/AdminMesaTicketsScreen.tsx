import { useWindowDimensions } from 'react-native';
import { TicketListHeader, TicketRow } from '../tickets/components/TicketRow';
import { TicketFilters } from '../tickets/components/TicketFilters';
import { useAdminMesaTickets } from '../../logic/useAdminMesaTickets.js';
// RF replanteo — Admin: tickets de su dependencia (mesa) con asignación a técnico de la misma dependencia
// Scoping: admin ve solo tickets donde mesa_id == profile.mesa_id (TIC solo TIC). Si admin sin mesa -> vacio + aviso.
import { ActivityIndicator,FlatList,Pressable,StyleSheet,Text,View } from 'react-native';
import { BulkPanel,FeedbackModal,FilterDropdown,theme } from '../../../index.js';


type TecnicoOpt = { id: string; full_name: string | null; email: string | null };

type Props = { navigation?: { navigate: (name: 'DetalleTicket', params: { id: string }) => void } };

export function AdminMesaTicketsScreen({ navigation }: Props) {
  const { width } = useWindowDimensions();
  const {
    estado, setEstado, categoriaId, setCategoriaId, categorias, desde, setDesde, hasta, setHasta, total, page, setPage, clearSearch, clearFilters,
    mesaId,
    q,
    setQ,
    tecnicoFilter,
    setTecnicoFilter,
    asignacionFilter,
    setAsignacionFilter,
    prioridadFilter,
    setPrioridadFilter,
    tickets,
    loading,
    errorMsg,
    feedback,
    setFeedback,
    tecnicos,
    tecnicoNombres,
    modoBulk,
    setModoBulk,
    seleccion,
    setSeleccion,
    ejecutandoBulk,
    resultadoBulk,
    setResultadoBulk,
    toggleSeleccion,
    onEjecutarBulk,
    onExportCsv,
    onExportPng,
    onExportPdf,
  } = useAdminMesaTickets();
  if (mesaId == null) {
    return <View style={s.center}><Text style={s.emptyTitle}>Sin dependencia asignada</Text><Text style={s.mutedCenter}>Tu perfil no tiene mesa asignada. Contacta a un administrador.</Text></View>;
  }


  return (
    <View style={s.wrap}>
      {errorMsg? <View style={s.header}><Text style={s.error}>{errorMsg}</Text></View>:null}
      <View style={s.header}>
        <Text accessibilityRole="header" style={s.h1}>Tickets de la dependencia</Text>
        <Text style={s.subtitle}>Consulta y gestiona las solicitudes de tu mesa.</Text>
      </View>
      <TicketFilters isWide={width >= 1024} q={q} setQ={setQ} estado={estado} setEstado={setEstado}
        prioridad={(prioridadFilter as never) || ''} setPrioridad={setPrioridadFilter}
        categoriaId={categoriaId} setCategoriaId={setCategoriaId} categorias={categorias}
        desde={desde} setDesde={setDesde} hasta={hasta} setHasta={setHasta}
        total={total} clearSearch={clearSearch} clearFilters={clearFilters}
        extraFilterCount={Number(!!tecnicoFilter) + Number(!!asignacionFilter)}>
        <View style={s.adminFilters}>
          <FilterDropdown label="Técnico" value={tecnicoFilter as never} options={[{ value: '' as never, label: 'Todos' }, ...tecnicos.map(t=> ({ value: t.id as never, label: (t.full_name ?? t.email ?? t.id) }))]} onSelect={v=> { setTecnicoFilter(v as string); if (v) setAsignacionFilter(''); }} placeholder="Todos" />
          <FilterDropdown label="Asignación" value={asignacionFilter as never} options={[{ value: '' as never, label: 'Todas' }, { value: 'asignadas' as never, label: 'Asignadas' }, { value: 'no_asignadas' as never, label: 'Sin asignar' }]} onSelect={v=> { setAsignacionFilter(v as string); if (v) setTecnicoFilter(''); }} placeholder="Todas" />
        </View>
      </TicketFilters>
      <View style={s.exportRow}>
        <Pressable onPress={onExportCsv} style={[s.exportBtn, s.exportBtnGhost]} accessibilityRole="button" accessibilityLabel="Exportar CSV tickets de mi dependencia"><Text style={s.linkText}>Exportar CSV</Text></Pressable>
        <Pressable onPress={onExportPng} style={[s.exportBtn, s.exportBtnGhost]} accessibilityRole="button"><Text style={[s.exportBtnText, { color: theme.colors.text }]}>Exportar PNG</Text></Pressable>
        <Pressable onPress={onExportPdf} style={[s.exportBtn, s.exportBtnGhost]} accessibilityRole="button"><Text style={[s.exportBtnText, { color: theme.colors.text }]}>Exportar PDF</Text></Pressable>
        <Pressable onPress={() => { setModoBulk((v) => !v); setSeleccion([]); setResultadoBulk(null); }} style={[s.exportBtn, s.exportBtnGhost]} accessibilityRole="button" accessibilityLabel={modoBulk ? 'Cancelar selección' : 'Selección en lote'}><Text style={[s.exportBtnText, { color: theme.colors.text }]}>{modoBulk ? 'Cancelar selección' : 'Selección en lote'}</Text></Pressable>
      </View>
      <View nativeID="admin-export-root" style={{ flex: 1 }}>
      <FlatList data={tickets} keyExtractor={t=>t.id} contentContainerStyle={s.listContent}
        ListEmptyComponent={loading ? <ActivityIndicator color={theme.colors.primary} accessibilityLabel="Cargando tickets" /> : <View style={s.empty}><Text style={s.emptyTitle}>Sin tickets</Text><Text style={s.mutedCenter}>No hay tickets para esta dependencia.</Text></View>}
        ListHeaderComponent={width >= 1024 && tickets.length > 0 ? <TicketListHeader technician dependencyLabel="Técnico" /> : null}
        renderItem={({item})=> (
          <TicketRow ticket={item} isWide={width >= 1024} technician
            dependency={item.tecnicoAsignadoId ? (tecnicoNombres[item.tecnicoAsignadoId] ?? 'Técnico asignado') : 'Sin asignar'}
            selected={modoBulk ? seleccion.includes(item.id) : undefined}
            onPress={() => modoBulk ? toggleSeleccion(item.id) : (navigation as unknown as { navigate?: (name: string, params?: object) => void })?.navigate?.('DetalleTicket', { id: item.id })} />
        )}
        ListFooterComponent={total > 20 ? <View style={s.exportRow}>
          <Pressable accessibilityRole="button" disabled={page === 0} onPress={() => setPage(p => p - 1)} style={[s.exportBtn, s.exportBtnGhost, page === 0 && { opacity: 0.4 }]}><Text style={s.linkText}>Anterior</Text></Pressable>
          <Text style={s.muted}>Página {page + 1}</Text>
          <Pressable accessibilityRole="button" disabled={(page + 1) * 20 >= total} onPress={() => setPage(p => p + 1)} style={[s.exportBtn, s.exportBtnGhost, (page + 1) * 20 >= total && { opacity: 0.4 }]}><Text style={s.linkText}>Siguiente</Text></Pressable>
        </View> : null}
      />
      </View>
      {feedback? <FeedbackModal visible={feedback.visible} variant={feedback.variant as never} title={feedback.title} message={feedback.message} onClose={()=>setFeedback(null)} onConfirm={()=>setFeedback(null)}/>:null}
      {modoBulk || resultadoBulk ? (
        <BulkPanel
          seleccionados={seleccion.length}
          acciones={['prioridad']}
          mesas={[]}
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
  adminFilters:{flexDirection:'row', flexWrap:'wrap', gap:10},
  linkText:{color:theme.colors.text, fontWeight:'700', fontSize:12},
  exportRow:{flexDirection:'row', flexWrap:'wrap', alignItems:'center', gap:8, marginHorizontal:12, marginBottom:8, justifyContent:'flex-end'},
  exportBtn:{backgroundColor:theme.colors.primary, paddingHorizontal:12, minHeight:44, borderRadius:theme.radius.sm, alignItems:'center', justifyContent:'center', borderWidth:1, borderColor:theme.colors.primary},
  exportBtnGhost:{backgroundColor:theme.colors.surface, borderColor:theme.colors.border},
  exportBtnText:{color:'#fff', fontWeight:'800', fontSize:11},
  wrap:{flex:1, width:'100%', maxWidth:1200, alignSelf:'center', backgroundColor:theme.colors.bg},
  center:{flex:1, alignItems:'center', justifyContent:'center', gap:10, backgroundColor:theme.colors.bg, padding:24},
  muted:{color:theme.colors.muted, fontSize:12},
  mutedCenter:{color:theme.colors.muted, fontSize:12, textAlign:'center'},
  error:{color:theme.colors.danger, fontSize:11, fontWeight:'600'},
  header:{paddingHorizontal:theme.space[4], paddingTop:theme.space[4], paddingBottom:theme.space[3], gap:8},
  kickerRow:{flexDirection:'row', alignItems:'center', gap:8},
  kickerDot:{width:6, height:6, borderRadius:999, backgroundColor:theme.colors.primary},
  kicker:{fontSize:10, fontWeight:'800', letterSpacing:1.1, color:theme.colors.muted},
  h1:{fontSize:22, fontWeight:'800', color:theme.colors.text},
  subtitle:{fontSize:12, color:theme.colors.muted, lineHeight:16},
  filterCard:{marginHorizontal:12, marginBottom:12, gap:12, backgroundColor:theme.colors.surface, borderRadius:theme.radius.lg, padding:16, borderWidth:1, borderColor:theme.colors.border},
  btnPrimary:{backgroundColor:theme.colors.primary, paddingHorizontal:16, height:40, borderRadius:theme.radius.sm, alignItems:'center', justifyContent:'center'},
  btnPrimaryText:{color:'#fff', fontWeight:'800', fontSize:12},
  listContent:{padding:12, gap:10, paddingBottom:24},
  cardPress:{flex:1},
  card:{gap:8, flex:1},
  badges:{flexDirection:'row', gap:6, alignItems:'center'},
  metaRow:{flexDirection:'row', alignItems:'center', marginTop:2},
  check:{width:26, height:26, borderRadius:13, borderWidth:2, borderColor:theme.colors.border, backgroundColor:theme.colors.surface, alignItems:'center', justifyContent:'center'},
  checkActive:{backgroundColor:theme.colors.primary, borderColor:theme.colors.primary},
  checkText:{fontSize:14, fontWeight:'800', color:'transparent'},
  checkTextActive:{color:'#fff'},
  cardTop:{flexDirection:'row', justifyContent:'space-between'},
  cardId:{fontSize:10, fontWeight:'700', color:theme.colors.mutedSoft},
  priority:{fontSize:10, fontWeight:'800', color:theme.colors.primaryDark},
  name:{fontSize:14, fontWeight:'800', color:theme.colors.text},
  empty:{alignItems:'center', padding:32, gap:10, backgroundColor:theme.colors.surface, borderRadius:theme.radius.lg, borderWidth:1, borderColor:theme.colors.border},
  emptyTitle:{fontSize:14, fontWeight:'700', color:theme.colors.text},
});
