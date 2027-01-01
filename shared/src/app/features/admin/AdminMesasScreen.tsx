import { useAppServices } from '../../services.js';
import { PAGE_SIZE,useAdminMesas } from '../../logic/useAdminMesas.js';
// RF-29 / RF-30 — Admin: crear y gestionar DEPENDENCIAS (antes mesas)
// Módulo Dependencias: CRUD de dependencias. RLS mesa:write.
// Stitch tokens: #0E87E2 / #FD7C06 / bg #F6F8FB / surface #FFF / border #E2E8F0
import { FlatList,Modal,Pressable,RefreshControl,StyleSheet,Text,TextInput,View } from 'react-native';
import { Card,formatDominio,EmptyState,FeedbackModal,FilterDropdown,FilterToolbar,ListFooter,ListLoading,ScreenHeader,theme,type Mesa } from '../../../index.js';
import { MesaEquipoModal } from './MesaEquipoModal';



export function AdminMesasScreen() {
  const { profile } = useAppServices();
  if (!profile?.activo || profile.rol !== 'administrador') return <Text>Acceso restringido</Text>;
  return <Dependencias key={[profile.id, profile.mesa_id].join('/')} canManage={profile.mesa_id === null} />;
}

function Dependencias({ canManage }: { canManage: boolean }) {
  const {
    q,
    setQ,
    activa,
    setActiva,
    mesas,
    total,
    page,
    hasMore,
    loading,
    loadingMore,
    refreshing,
    errorMsg,
    createOpen,
    setCreateOpen,
    editMesa,
    setEditMesa,
    nombreNew,
    setNombreNew,
    nombreEdit,
    setNombreEdit,
    formError,
    setFormError,
    saving,
    feedback,
    setFeedback,
    confirmToggle,
    setConfirmToggle,
    equipoMesa,
    setEquipoMesa,
    toggleLoading,
    fetchPage,
    onRefresh,
    onEndReached,
    hasActiveFilters,
    clearFilters,
    onExportCsv,
    onExportPng,
    onExportPdf,
    toggleActiva,
    doToggleActiva,
    submitCreate,
    openEdit,
    submitEdit,
  } = useAdminMesas();
  const renderItem = ({ item }: { item: Mesa }) => (
    <Card style={s.card}>
      <View style={s.cardTop}>
        <Text style={s.cardId}>#{item.id}</Text>
        <View style={[s.activaPill, item.activa ? s.activaOn : s.activaOff]}>
          <Text style={[s.activaText, item.activa ? s.activaTextOn : s.activaTextOff]}>{item.activa ? 'Activa' : 'Inactiva'}</Text>
        </View>
      </View>
      <Text style={s.name} numberOfLines={2}>{item.nombre}</Text>
      <Text style={s.filterCount}>Catálogo: {item.dominio_categoria ? formatDominio(item.dominio_categoria) : 'Sin asignar'}</Text>
      {canManage && <View style={s.actions}>
        <Pressable onPress={() => openEdit(item)} style={s.btnGhost} accessibilityRole="button"><Text style={s.btnGhostText}>EDITAR</Text></Pressable>
        <Pressable onPress={() => setEquipoMesa(item)} style={s.btnGhost} accessibilityRole="button" accessibilityLabel={`Equipo de ${item.nombre}`}><Text style={s.btnGhostText}>EQUIPO</Text></Pressable>
        <Pressable onPress={() => toggleActiva(item)} style={[s.btnGhost, !item.activa && s.btnGhostAccent]} accessibilityRole="button">
          <Text style={[s.btnGhostText, !item.activa && { color: theme.colors.primary }]}>{item.activa ? 'DESACTIVAR' : 'ACTIVAR'}</Text>
        </Pressable>
      </View>}
    </Card>
  );

  if (loading && mesas.length === 0) {
    return <ListLoading label="CARGANDO DEPENDENCIAS…" fullScreen>{errorMsg ? <Text style={s.error}>{errorMsg}</Text> : null}</ListLoading>;
  }

  return (
    <View style={s.wrap}>
      <ScreenHeader
        kicker="Administrador"
        kickerDot
        title="Dependencias"
        subtitle={canManage ? 'Crea y gestiona dependencias.' : 'Consulta de dependencias · Solo lectura'}
        actions={canManage ? <Pressable onPress={() => { setCreateOpen(true); setFormError(null); }} style={s.btnPrimary} accessibilityRole="button" accessibilityLabel="Crear mesa"><Text style={s.btnPrimaryText}>+ NUEVA DEPENDENCIA</Text></Pressable> : undefined}
      >
        {errorMsg ? <Text style={s.error}>{errorMsg}</Text> : null}
      </ScreenHeader>

      <View style={s.filterCard}>
        <FilterToolbar value={q} onChangeText={setQ} placeholder="Buscar por nombre" accessibilityLabel="Buscar mesas">
          <FilterDropdown label="Estado" value={activa as never} onSelect={(v) => setActiva(v as never)} options={[{ value: 'todos' as const, label: 'Todas' }, { value: true as const, label: 'Activas' }, { value: false as const, label: 'Inactivas' }]} />
        </FilterToolbar>
        <View style={s.filterFooter}>
          <Text style={s.filterCount}>{total} resultados{hasActiveFilters ? ' · filtrado' : ''} · Pág. {page + 1} / {Math.max(1, Math.ceil(total / PAGE_SIZE))}</Text>
          {hasActiveFilters ? <Pressable onPress={clearFilters} style={s.linkBtn}><Text style={s.linkText}>Limpiar filtros</Text></Pressable> : null}
        </View>
        <View style={s.paginationRow}>
          <Pressable disabled={page === 0} onPress={() => fetchPage(page - 1, { reset: true })} style={[s.pageBtn, page === 0 && s.pageBtnDisabled]}><Text style={s.pageBtnText}>← Anterior</Text></Pressable>
          <Text style={s.pageInfo}>Página {page + 1} de {Math.max(1, Math.ceil(total / PAGE_SIZE))} · {total} total</Text>
          <Pressable disabled={!hasMore} onPress={() => fetchPage(page + 1)} style={[s.pageBtn, !hasMore && s.pageBtnDisabled]}><Text style={s.pageBtnText}>Siguiente →</Text></Pressable>
        </View>
      </View>

      {/* Export row — mismo patrón Dashboard RF-18 */}
      <View style={s.exportRow}>
        <Pressable onPress={onExportCsv} style={s.exportBtn} accessibilityRole="button"><Text style={s.exportBtnText}>CSV</Text></Pressable>
        <Pressable onPress={onExportPng} style={[s.exportBtn, s.exportBtnGhost]} accessibilityRole="button"><Text style={[s.exportBtnText, { color: theme.colors.text }]}>PNG</Text></Pressable>
        <Pressable onPress={onExportPdf} style={[s.exportBtn, s.exportBtnGhost]} accessibilityRole="button"><Text style={[s.exportBtnText, { color: theme.colors.text }]}>PDF</Text></Pressable>
      </View>
      <View nativeID="admin-export-root" style={{ flex: 1 }}>
      <FlatList
        data={mesas}
        keyExtractor={(m) => String(m.id)}
        renderItem={renderItem}
        numColumns={1}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
        ListEmptyComponent={<EmptyState title="SIN DEPENDENCIAS" description="AJUSTA LOS FILTROS DE BÚSQUEDA." surface style={{ marginTop: theme.space[2], padding: theme.space[8] }} />}
        ListFooterComponent={<ListFooter loading={loadingMore} style={{ padding: 16 }} />}
        contentContainerStyle={s.listContent}
      />
      </View>

      {canManage && <>
      <Modal visible={createOpen} transparent animationType="fade" onRequestClose={() => setCreateOpen(false)}>
        <View style={s.modalBackdrop}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>NUEVA DEPENDENCIA</Text>
            <Text style={s.modalHint}>NOMBRE ÚNICO, 3–60 CARACTERES. RLS: SOLO ADMINISTRADOR.</Text>
            <TextInput value={nombreNew} onChangeText={setNombreNew} placeholder="Nombre (Ej: oficina TIC)" style={s.input} placeholderTextColor={theme.colors.mutedSoft} autoFocus />
            {formError ? <Text style={s.error}>{formError}</Text> : null}
            <View style={s.modalActions}>
              <Pressable onPress={() => setCreateOpen(false)} style={s.btnGhost}><Text style={s.btnGhostText}>CANCELAR</Text></Pressable>
              <Pressable onPress={submitCreate} style={[s.btnPrimary, saving && { opacity: 0.6 }]} disabled={saving}><Text style={s.btnPrimaryText}>{saving ? 'GUARDANDO…' : 'CREAR'}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!editMesa} transparent animationType="fade" onRequestClose={() => setEditMesa(null)}>
        <View style={s.modalBackdrop}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>EDITAR · #{editMesa?.id}</Text>
            <TextInput value={nombreEdit} onChangeText={setNombreEdit} placeholder="Nombre" style={s.input} placeholderTextColor={theme.colors.mutedSoft} />
            {formError ? <Text style={s.error}>{formError}</Text> : null}
            <View style={s.modalActions}>
              <Pressable onPress={() => setEditMesa(null)} style={s.btnGhost}><Text style={s.btnGhostText}>CANCELAR</Text></Pressable>
              <Pressable onPress={submitEdit} style={[s.btnPrimary, saving && { opacity: 0.6 }]} disabled={saving}><Text style={s.btnPrimaryText}>{saving ? 'GUARDANDO…' : 'GUARDAR'}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
      </>}
      {feedback ? <FeedbackModal visible={feedback.visible} variant={feedback.variant as never} title={feedback.title} message={feedback.message} onClose={() => setFeedback(null)} onConfirm={() => setFeedback(null)} /> : null}
      {canManage && <>
      <MesaEquipoModal key={equipoMesa?.id} mesa={equipoMesa} onClose={() => setEquipoMesa(null)} />
      <FeedbackModal visible={!!confirmToggle} variant="confirm" title={confirmToggle?.activa ? 'Desactivar mesa' : 'Activar mesa'} message={confirmToggle ? `¿${confirmToggle.activa ? 'Desactivar' : 'Activar'} "${confirmToggle.nombre}"?` : undefined} confirmText={confirmToggle?.activa ? 'Desactivar' : 'Activar'} cancelText="Cancelar" loading={toggleLoading} onConfirm={doToggleActiva} onClose={() => setConfirmToggle(null)} onCancel={() => setConfirmToggle(null)} />
      </>}
    </View>
  );
}

const s = StyleSheet.create({
  exportRow: { flexDirection: 'row', gap: 8, marginHorizontal: theme.space[3], marginBottom: 8, justifyContent: 'flex-end' },
  exportBtn: { backgroundColor: theme.colors.primary, paddingHorizontal: 12, height: 32, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.colors.primary },
  exportBtnGhost: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
  exportBtnText: { color: '#fff', fontWeight: '800', fontSize: 11 },
  wrap: { flex: 1, backgroundColor: theme.colors.bg },
  error: { color: theme.colors.danger, fontSize: 11, fontWeight: '600' },
  btnPrimary: { backgroundColor: theme.colors.primary, paddingHorizontal: 16, height: 40, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center' },
  btnPrimaryText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  filterCard: { marginHorizontal: theme.space[3], marginBottom: theme.space[3], gap: theme.space[3], backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.space[4], borderWidth: 1, borderColor: theme.colors.border, ...theme.shadow.soft },
  chipsBlock: { gap: 6 },
  chipsLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', color: theme.colors.mutedSoft },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 6, height: 32, justifyContent: 'center', borderRadius: theme.radius.full, backgroundColor: theme.colors.surfaceAlt, borderWidth: 1, borderColor: theme.colors.border },
  chipActive: { backgroundColor: theme.colors.primarySoft, borderColor: theme.colors.primary },
  chipText: { fontSize: 11, fontWeight: '600', color: theme.colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  chipTextActive: { color: theme.colors.primaryDark, fontWeight: '700' },
  filterFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: theme.space[2], borderTopWidth: 1, borderTopColor: theme.colors.border },
  paginationRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: theme.colors.border, marginTop: 4 },
  pageBtn: { paddingHorizontal: 12, height: 32, borderRadius: 999, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  pageBtnDisabled: { opacity: 0.45 },
  pageBtnText: { fontSize: 11, fontWeight: '700', color: theme.colors.textSoft },
  pageInfo: { fontSize: 11, fontWeight: '600', color: theme.colors.muted },
  filterCount: { fontSize: 11, fontWeight: '600', color: theme.colors.muted },
  linkBtn: { paddingVertical: 4, paddingHorizontal: 8 },
  linkText: { fontSize: 11, fontWeight: '700', color: theme.colors.primary },
  listContent: { padding: theme.space[3], gap: 10, paddingBottom: theme.space[6] },
  card: { gap: 8, flex: 1 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardId: { fontSize: 10, fontWeight: '700', color: theme.colors.mutedSoft },
  activaPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  activaOn: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  activaOff: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  activaText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  activaTextOn: { color: '#15803D' },
  activaTextOff: { color: '#991B1B' },
  name: { fontSize: 14, fontWeight: '800', color: theme.colors.text },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  btnGhost: { flex: 1, height: 36, borderRadius: theme.radius.sm, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  btnGhostAccent: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
  btnGhostText: { fontSize: 11, fontWeight: '700', color: theme.colors.text },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  modalCard: { width: '100%', maxWidth: 520, backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.space[4], gap: 12, borderWidth: 1, borderColor: theme.colors.border, ...theme.shadow.soft },
  modalTitle: { fontSize: 16, fontWeight: '800', color: theme.colors.text },
  modalHint: { fontSize: 11, color: theme.colors.muted, lineHeight: 14 },
  input: { borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceAlt, borderRadius: theme.radius.sm, paddingHorizontal: 12, height: 44, fontSize: 13, color: theme.colors.text },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
});
