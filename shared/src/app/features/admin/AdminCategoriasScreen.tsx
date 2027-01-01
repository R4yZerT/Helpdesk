import { useEffect, useState } from 'react';
import { useAppServices } from '../../services.js';
import { getMesaById } from '../../../mesas.js';
import { useAdminCategorias } from '../../logic/useAdminCategorias.js';
// RF-32 — Admin: categorías maestras ticket_categories
import { ActivityIndicator,FlatList,Modal,Pressable,RefreshControl,StyleSheet,Text,TextInput,View } from 'react-native';
import { Card,DOMINIOS,FeedbackModal,FilterDropdown,FilterToolbar,formatDominio,theme,type DominioCategoria,type TicketCategoria } from '../../../index.js';


function pillDominio(d: string) {
  if (d === 'tic') return { bg: '#EFF6FF', border: '#BFDBFE', fg: '#1E40AF', label: 'TIC' };
  if (d === 'comunicaciones') return { bg: '#F0FDF4', border: '#BBF7D0', fg: '#15803D', label: 'Comunic.' };
  if (d === 'infraestructura') return { bg: '#FEF3C7', border: '#FDE68A', fg: '#92400E', label: 'Infra.' };
  return { bg: '#F1F5F9', border: '#E2E8F0', fg: '#475569', label: 'General' };
}

export function AdminCategoriasScreen() {
  const { profile } = useAppServices();
  if (!profile?.activo || profile.rol !== 'administrador') return <Text>Acceso restringido</Text>;
  const key = [profile.id, profile.mesa_id].join('/');
  return profile.mesa_id === null
    ? <Catalogo key={key} dominioForMesa={null} />
    : <CatalogoAsignado key={key} mesaId={profile.mesa_id} />;
}

function CatalogoAsignado({ mesaId }: { mesaId: number }) {
  const { supabase } = useAppServices();
  const [revision, setRevision] = useState(0);
  const [scope, setScope] = useState<{ dominio: DominioCategoria } | { error: string } | null>(null);
  useEffect(() => {
    let active = true;
    getMesaById(supabase, mesaId).then(mesa => {
      if (!active) return;
      setScope(mesa?.activa && mesa.dominio_categoria
        ? { dominio: mesa.dominio_categoria }
        : { error: 'Tu dependencia no tiene un catálogo activo. Consulta al administrador general.' });
    }).catch(() => {
      if (active) setScope({ error: 'No se pudo consultar tu dependencia.' });
    });
    return () => { active = false; };
  }, [mesaId, supabase, revision]);

  if (!scope) return <View style={s.center}><ActivityIndicator /><Text>Consultando dependencia…</Text></View>;
  if ('error' in scope) return (
    <View style={s.center}>
      <Text accessibilityRole="alert" style={s.error}>{scope.error}</Text>
      <Pressable accessibilityRole="button" onPress={() => { setScope(null); setRevision(n => n + 1); }}>
        <Text style={s.clearText}>Reintentar</Text>
      </Pressable>
    </View>
  );
  return <Catalogo dominioForMesa={scope.dominio} />;
}

function Catalogo({ dominioForMesa }: { dominioForMesa: DominioCategoria | null }) {
  const {
    isGeneralAdmin,
    q,
    setQ,
    dominio,
    setDominio,
    activa,
    setActiva,
    rows,
    loading,
    loadingMore,
    refreshing,
    errorMsg,
    createOpen,
    setCreateOpen,
    editRow,
    setEditRow,
    formDominio,
    setFormDominio,
    formSub,
    setFormSub,
    formOrden,
    setFormOrden,
    formError,
    setFormError,
    saving,
    feedback,
    setFeedback,
    confirmToggle,
    setConfirmToggle,
    toggleLoading,
    onRefresh,
    onEndReached,
    hasFilters,
    clearFilters,
    onExportCsv,
    onExportPng,
    onExportPdf,
    toggleActiva,
    doToggleActiva,
    submitCreate,
    openEdit,
    submitEdit,
  } = useAdminCategorias(dominioForMesa);
  const renderItem = ({ item }: { item: TicketCategoria }) => {
    const p = pillDominio(item.dominio);
    return (
      <Card style={s.card}>
        <View style={s.cardTop}>
          <Text style={s.cardId}>#{item.id}</Text>
          <View style={[s.domPill, { backgroundColor: p.bg, borderColor: p.border }]}><Text style={[s.domText, { color: p.fg }]}>{p.label}</Text></View>
          <View style={[s.activaPill, item.activa ? s.activaOn : s.activaOff]}><Text style={[s.activaText, item.activa ? s.activaTextOn : s.activaTextOff]}>{item.activa ? 'Activa' : 'Inactiva'}</Text></View>
        </View>
        <Text style={s.name} numberOfLines={2}>{item.subcategoria}</Text>
        <Text style={s.meta}>Orden {item.orden} · {item.dominio}</Text>
        <View style={s.actions}>
          <Pressable onPress={() => openEdit(item)} style={s.btnGhost}><Text style={s.btnGhostText}>Editar</Text></Pressable>
          <Pressable onPress={() => toggleActiva(item)} style={[s.btnGhost, !item.activa && s.btnGhostAccent]}><Text style={[s.btnGhostText, !item.activa && { color: theme.colors.primary }]}>{item.activa ? 'Desactivar' : 'Activar'}</Text></Pressable>
        </View>
      </Card>
    );
  };

  if (loading && rows.length === 0) return <View style={s.center}><ActivityIndicator color={theme.colors.primary} /><Text style={s.muted}>Cargando categorías…</Text>{errorMsg ? <Text style={s.error}>{errorMsg}</Text> : null}</View>;

  return (
    <View style={s.wrap}>
      <View style={s.header}>
        <View style={s.headerRow}>
          <Pressable onPress={() => { if (!isGeneralAdmin && dominioForMesa) setFormDominio(dominioForMesa); setCreateOpen(true); setFormError(null); }} style={s.btnPrimary}><Text style={s.btnPrimaryText}>+ Nueva categoría</Text></Pressable>
        </View>
        {errorMsg ? <Text style={s.error}>{errorMsg}</Text> : null}
        <View style={s.filters}>
          <FilterToolbar value={q} onChangeText={setQ} placeholder="Buscar subcategoría" layout="stack">
            {isGeneralAdmin ? (
              <FilterDropdown label="Dependencia" value={dominio as never} onSelect={(v) => setDominio(v as never)} options={[{ value: 'todos' as const, label: 'Todas' }, ...DOMINIOS.map((d) => ({ value: d as unknown as never, label: formatDominio(d as DominioCategoria) }))]} />
            ) : null}
            <FilterDropdown label="Estado" value={activa as never} onSelect={(v) => setActiva(v as never)} options={[{ value: 'todos' as const, label: 'Todas' }, { value: true as const, label: 'Activas' }, { value: false as const, label: 'Inactivas' }]} />
          </FilterToolbar>
          {hasFilters ? <Pressable onPress={clearFilters} style={[s.clearBtn, { alignSelf: 'flex-start', marginTop: 2 }]}><Text style={s.clearText}>Limpiar filtros</Text></Pressable> : null}
        </View>
      </View>

      <View style={s.exportRow}>
        <Pressable onPress={onExportCsv} style={s.exportBtn} accessibilityRole="button"><Text style={s.exportBtnText}>CSV</Text></Pressable>
        <Pressable onPress={onExportPng} style={[s.exportBtn, s.exportBtnGhost]} accessibilityRole="button"><Text style={[s.exportBtnText, { color: theme.colors.text }]}>PNG</Text></Pressable>
        <Pressable onPress={onExportPdf} style={[s.exportBtn, s.exportBtnGhost]} accessibilityRole="button"><Text style={[s.exportBtnText, { color: theme.colors.text }]}>PDF</Text></Pressable>
      </View>
      <View nativeID="admin-export-root" style={{ flex: 1 }}>
      <FlatList
        data={rows}
        keyExtractor={(x) => String(x.id)}
        renderItem={renderItem}
        numColumns={2}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.colors.primary]} />}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.4}
        ListFooterComponent={loadingMore ? <ActivityIndicator color={theme.colors.primary} /> : hasFilters && rows.length === 0 ? <View style={s.empty}><Text style={s.muted}>Sin resultados</Text></View> : null}
      />
      </View>

      {/* Crear */}
      <Modal visible={createOpen} transparent animationType="fade" onRequestClose={() => setCreateOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setCreateOpen(false)} />
        <View style={s.modalCard}>
          <Text style={s.modalTitle}>Nueva categoría</Text>
          {isGeneralAdmin ? (
            <FilterDropdown label="Dependencia" value={formDominio as never} onSelect={(v) => setFormDominio(v as never)} options={DOMINIOS.map((d) => ({ value: d as unknown as never, label: formatDominio(d as DominioCategoria) }))} />
          ) : (
            <View style={s.lockedPill}><Text style={s.lockedText}>{formatDominio(formDominio)}</Text></View>
          )}
          <Text style={s.label}>Subcategoría *</Text><TextInput value={formSub} onChangeText={setFormSub} placeholder="Ej. Redes y conectividad" placeholderTextColor={theme.colors.mutedSoft} style={s.input} />
          <Text style={s.label}>Orden</Text><TextInput value={formOrden} onChangeText={(t) => setFormOrden(t.replace(/[^0-9-]/g, ''))} placeholder="0" keyboardType="number-pad" style={s.input} />
          {formError ? <Text style={s.error}>{formError}</Text> : null}
          <View style={s.modalActions}>
            <Pressable onPress={() => setCreateOpen(false)} style={[s.btnGhost, s.modalBtn]}><Text style={s.btnGhostText}>Cancelar</Text></Pressable>
            <Pressable onPress={submitCreate} disabled={saving} style={[s.btnPrimary, s.modalBtn, saving && { opacity: 0.6 }]}>{saving ? <ActivityIndicator color="#fff" /> : <Text style={s.btnPrimaryText}>Crear</Text>}</Pressable>
          </View>
        </View>
      </Modal>

      {/* Editar */}
      <Modal visible={!!editRow} transparent animationType="fade" onRequestClose={() => setEditRow(null)}>
        <Pressable style={s.backdrop} onPress={() => setEditRow(null)} />
        <View style={s.modalCard}>
          <Text style={s.modalTitle}>Editar categoría #{editRow?.id}</Text>
          {isGeneralAdmin ? (
            <FilterDropdown label="Dependencia" value={formDominio as never} onSelect={(v) => setFormDominio(v as never)} options={DOMINIOS.map((d) => ({ value: d as unknown as never, label: formatDominio(d as DominioCategoria) }))} />
          ) : (
            <View style={s.lockedPill}><Text style={s.lockedText}>{formatDominio(formDominio)}</Text></View>
          )}
          <Text style={s.label}>Subcategoría *</Text><TextInput value={formSub} onChangeText={setFormSub} style={s.input} />
          <Text style={s.label}>Orden</Text><TextInput value={formOrden} onChangeText={(t) => setFormOrden(t.replace(/[^0-9-]/g, ''))} keyboardType="number-pad" style={s.input} />
          {formError ? <Text style={s.error}>{formError}</Text> : null}
          <View style={s.modalActions}>
            <Pressable onPress={() => setEditRow(null)} style={[s.btnGhost, s.modalBtn]}><Text style={s.btnGhostText}>Cancelar</Text></Pressable>
            <Pressable onPress={submitEdit} disabled={saving} style={[s.btnPrimary, s.modalBtn, saving && { opacity: 0.6 }]}>{saving ? <ActivityIndicator color="#fff" /> : <Text style={s.btnPrimaryText}>Guardar</Text>}</Pressable>
          </View>
        </View>
      </Modal>
      {feedback ? <FeedbackModal visible={feedback.visible} variant={feedback.variant as never} title={feedback.title} message={feedback.message} onClose={() => setFeedback(null)} onConfirm={() => setFeedback(null)} /> : null}
      <FeedbackModal visible={!!confirmToggle} variant="confirm" title={confirmToggle?.activa ? 'Desactivar categoría' : 'Activar categoría'} message={confirmToggle ? `¿${confirmToggle.activa ? 'Desactivar' : 'Activar'} "${confirmToggle.subcategoria}"?` : undefined} confirmText={confirmToggle?.activa ? 'Desactivar' : 'Activar'} cancelText="Cancelar" loading={toggleLoading} onConfirm={doToggleActiva} onClose={() => setConfirmToggle(null)} onCancel={() => setConfirmToggle(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  exportRow: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginBottom: 8, justifyContent: 'flex-end' },
  exportBtn: { backgroundColor: theme.colors.primary, paddingHorizontal: 12, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.colors.primary },
  exportBtnGhost: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
  exportBtnText: { color: '#fff', fontWeight: '800', fontSize: 11 },
  wrap: { flex: 1, backgroundColor: theme.colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  muted: { color: theme.colors.muted, fontSize: 12 },
  error: { color: theme.colors.danger, fontSize: 11, backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1, borderRadius: 8, padding: 8 },
  header: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderBottomColor: theme.colors.border, gap: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  h1: { fontSize: 18, fontWeight: '800', color: theme.colors.text },
  subtitle: { fontSize: 11, color: theme.colors.muted, lineHeight: 15 },
  btnPrimary: { backgroundColor: theme.colors.primary, paddingHorizontal: 14, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  btnPrimaryText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  filters: { gap: 8, marginTop: 4 },
  lockedPill: { borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceAlt, borderRadius: 8, paddingHorizontal: 12, height: 36, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  lockedText: { fontSize: 12, fontWeight: '700', color: theme.colors.text },
  chipsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 10, height: 28, borderRadius: 999, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center' },
  chipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { fontSize: 11, color: theme.colors.textSoft, fontWeight: '700' },
  chipTextActive: { color: '#fff' },
  clearBtn: { paddingHorizontal: 10, height: 28, borderRadius: 999, backgroundColor: theme.colors.bg, borderWidth: 1, borderColor: theme.colors.border, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontSize: 11, color: theme.colors.muted, fontWeight: '700' },
  card: { flex: 1, maxWidth: '49%', padding: 12, borderRadius: 14, gap: 8 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardId: { fontSize: 10, color: theme.colors.mutedSoft, fontWeight: '700' },
  domPill: { paddingHorizontal: 7, height: 20, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  domText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.3 },
  activaPill: { marginLeft: 'auto', paddingHorizontal: 7, height: 18, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  activaOn: { backgroundColor: '#E6F4FF', borderColor: '#B9D9FF' },
  activaOff: { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' },
  activaText: { fontSize: 9, fontWeight: '800' },
  activaTextOn: { color: theme.colors.primary },
  activaTextOff: { color: theme.colors.muted },
  name: { fontSize: 13, fontWeight: '800', color: theme.colors.text, lineHeight: 16 },
  meta: { fontSize: 11, color: theme.colors.muted, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 2 },
  btnGhost: { flex: 1, height: 32, borderRadius: 9, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center' },
  btnGhostAccent: { borderColor: theme.colors.primary, backgroundColor: '#E6F4FF' },
  btnGhostText: { fontSize: 11, fontWeight: '700', color: theme.colors.textSoft },
  empty: { padding: 20, alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15,23,42,0.45)' } as never,
  modalCard: { marginHorizontal: 16, marginTop: 90, backgroundColor: theme.colors.surface, borderRadius: 16, padding: 16, gap: 10, borderWidth: 1, borderColor: theme.colors.border, shadowColor: '#0F172A', shadowOpacity: 0.12, shadowRadius: 16, elevation: 8 },
  modalTitle: { fontSize: 15, fontWeight: '800', color: theme.colors.text },
  label: { fontSize: 11, fontWeight: '700', color: theme.colors.textSoft },
  input: { borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, borderRadius: 10, paddingHorizontal: 12, height: 42, fontSize: 13, color: theme.colors.text },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalBtn: { flex: 1, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
