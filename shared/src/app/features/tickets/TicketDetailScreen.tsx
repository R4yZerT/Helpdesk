import { useTicketDetail } from '../../logic/useTicketDetail.js';
// RF-09/10/11/13/14/15 — Detalle Stitch: split 8+4, FSM naranja, SLA 35m, Timeline 5 nodos
import { ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,useWindowDimensions,View } from 'react-native';
import {
Card,
ESTADOS,
formatSlaRestante,
getSlaEstado,
getSlaMinutosRestantes,
getSlaProgreso,
getSlaVencimiento,
nextEstadosParaRol,
slaEstadoLabel,
theme,
TicketSatisfactionCard,
} from '../../../index.js';
import { FsmActions } from './components/FsmActions';
import { TicketHeader } from './components/TicketHeader';
import { TicketProgress } from './components/TicketProgress';
import { TicketTabs } from './components/TicketTabs';

type Props = {
  route: { params: { id: string } };
  navigation?: { goBack?: () => void; canGoBack?: () => boolean; navigate?: (name: string, params?: object) => void };
};

export function TicketDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const handleBack = () => {
    const nav = navigation as { canGoBack?: () => boolean; goBack?: () => void; navigate?: (name: string) => void } | undefined;
    if (nav?.canGoBack?.()) nav.goBack?.();
    else if (nav?.goBack) nav.goBack();
    else nav?.navigate?.('MisSolicitudes');
  };
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
  
  const {
    supabase, profile, fb, canComment, canInternal, isSolicitante, detail, loading, error,
    mensaje, setMensaje, interno, setInterno, sending, sendError, editing, setEditing,
    editAsunto, setEditAsunto, editDesc, setEditDesc, editSaving, editError, showTrans,
    setShowTrans, solucion, setSolucion, transLoading, transError, showReassign,
    setShowReassign, reassignTecnico, setReassignTecnico, reassignMesa, setReassignMesa,
    reassignError, activeTab, setActiveTab, mesas, categorias, tecnicoNombres, load,
    onSend, startEdit, onSaveEdit, onCancelTicket, onTransition, onReassign,
  } = useTicketDetail(id);

  if (loading && !detail) {
    return <View style={s.center}><View style={s.loadingDot} /><ActivityIndicator color={theme.colors.primary} /><Text style={s.muted}>Cargando expediente…</Text></View>;
  }
  if (error) {
    return <View style={s.center}><Card><Text style={s.error}>{error}</Text><Pressable onPress={load} style={s.retryBtn}><Text style={s.retryText}>Reintentar</Text></Pressable></Card></View>;
  }
  if (!detail) return <View style={s.center}><Text style={s.muted}>Sin datos</Text></View>;

  const { ticket } = detail;
  const isOwner = profile?.id === ticket.usuarioId;
  // El ticket se autoasigna al crearse: cancelar no puede depender del técnico.
  const canCancel = isOwner && ticket.estado === 'abierto';
  const canEdit = canCancel && !ticket.tecnicoAsignadoId;
  const isTecnicoLike = profile && ['tecnico','jefe','administrador'].includes(profile.rol);
  const isJefeAdmin = profile && ['jefe','administrador'].includes(profile.rol);
  const canReassign = !!isJefeAdmin || (!!isTecnicoLike && ticket.tecnicoAsignadoId === profile?.id);
  const nextEstados = nextEstadosParaRol(profile?.rol, ticket.estado, ESTADOS, profile?.id === ticket.usuarioId);
  const slaVence = (ticket as any).slaVenceEn ? new Date((ticket as any).slaVenceEn) : getSlaVencimiento(ticket.creadoEn, ticket.prioridad as any);
  const slaEstado = getSlaEstado({ creadoEn: ticket.creadoEn, prioridad: ticket.prioridad as any, estado: ticket.estado, venceEn: slaVence.toISOString(), fechaResolucion: ticket.fechaResolucion });
  const slaPct = Math.round(Math.min(100, getSlaProgreso(ticket.creadoEn, slaVence.toISOString())));
  const slaRest = formatSlaRestante(getSlaMinutosRestantes(slaVence));
  const slaFillColor = slaEstado === 'vencido' || slaEstado === 'vencido_tarde' ? theme.colors.danger : slaEstado === 'por_vencer' ? theme.colors.accent : slaEstado === 'cumplido' || slaEstado === 'vigente' ? theme.colors.success : theme.colors.muted;
  const slaBigLabel = ticket.estado === 'cerrado' || ticket.estado === 'solucionado' ? slaEstadoLabel(slaEstado) : slaRest;

  return (
    <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled" style={{ backgroundColor: theme.colors.bg }}>
      <TicketHeader
        detail={detail}
        tecnicoNombres={tecnicoNombres}
        mesas={mesas}
        categorias={categorias}
        editing={editing}
        editAsunto={editAsunto}
        editDesc={editDesc}
        editSaving={editSaving}
        editError={editError}
        isWide={isWide}
        onBack={handleBack}
        onEdit={startEdit}
        onSaveEdit={onSaveEdit}
        onCancelEdit={() => setEditing(false)}
        onEditAsunto={setEditAsunto}
        onEditDesc={setEditDesc}
      />

      <View style={isWide ? { flexDirection: 'row', gap: 16, alignItems: 'flex-start' } : { gap: 12 }}>
        {/* Left column */}
        <View style={{ gap: 12, flex: isWide ? 8 : undefined }}>
          <Card style={{ gap: 12 }}>
            {/* Description / edit handled in TicketHeader */}
            {canCancel && !editing ? (
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                {canEdit ? (
                  <Pressable onPress={startEdit} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 13, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface }}><Text style={{ color: theme.colors.textSoft, fontWeight: '700', fontSize: 12 }}>Editar</Text></Pressable>
                ) : null}
                <Pressable onPress={onCancelTicket} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 13, borderRadius: 12, backgroundColor: theme.colors.danger, borderWidth: 1, borderColor: '#FECACA' }}><Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>Cancelar solicitud</Text></Pressable>
              </View>
            ) : null}
          </Card>
          <TicketTabs
            detail={detail}
            activeTab={activeTab}
            tecnicoNombres={tecnicoNombres}
            mesas={mesas}
            categorias={categorias}
            profileId={profile?.id}
            canComment={canComment}
            canInternal={canInternal}
            interno={interno}
            mensaje={mensaje}
            sending={sending}
            sendError={sendError}
            onTabChange={setActiveTab}
            onMensajeChange={setMensaje}
            onInternoChange={setInterno}
            onSend={onSend}
          />
        </View>

        {/* Right column */}
        <View style={{ gap: 12, flex: isWide ? 4 : undefined }}>
          <FsmActions
            detail={detail}
            tecnicoNombres={tecnicoNombres}
            profileRol={profile?.rol}
            canReassign={canReassign}
            showTrans={showTrans}
            showReassign={showReassign}
            solucion={solucion}
            reassignTecnico={reassignTecnico}
            reassignMesa={reassignMesa}
            transLoading={transLoading}
            transError={transError}
            reassignError={reassignError}
            isSolicitante={isSolicitante || (isOwner && ticket.estado === 'cerrado')}
            nextEstados={nextEstados}
            onTransition={onTransition}
            onReassign={onReassign}
            onSetShowTrans={setShowTrans}
            onSetShowReassign={setShowReassign}
            onSolucion={setSolucion}
            onReassignTecnico={setReassignTecnico}
            onReassignMesa={setReassignMesa}
          />
          <TicketProgress
            detail={detail}
            tecnicoNombres={tecnicoNombres}
            slaEstado={slaEstado}
            slaPct={slaPct}
            slaRest={slaRest}
            slaBigLabel={slaBigLabel}
            slaFillColor={slaFillColor}
            slaVence={slaVence}
            isWide={isWide}
          />
          {isOwner && ticket.estado === 'cerrado' ? <TicketSatisfactionCard client={supabase} ticketId={ticket.id} /> : null}
        </View>
      </View>
      {fb.modal}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24, backgroundColor: theme.colors.bg },
  loadingDot: { width: 36, height: 3, borderRadius: 999, backgroundColor: theme.colors.primary, opacity: 0.9 },
  muted: { color: theme.colors.muted, fontSize: 12, lineHeight: 16 },
  error: { color: theme.colors.danger, fontSize: 12, fontWeight: '600' },
  retryBtn: { marginTop: 10, backgroundColor: theme.colors.primary, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 12, alignSelf: 'flex-start' },
  retryText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  container: { padding: 16, gap: 16, paddingBottom: 28 },
  header: { gap: 10, paddingHorizontal: 2 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kickerDot: { width: 4, height: 4, borderRadius: 999, backgroundColor: theme.colors.primary },
  kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2, color: theme.colors.muted, textTransform: 'uppercase' },
  backLink: { fontSize: 11, fontWeight: '700', color: theme.colors.primary },
  pillsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  slaBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  slaBadgeText: { fontSize: 10, fontWeight: '800', color: '#991B1B', textTransform: 'uppercase', letterSpacing: 0.6 },
  asunto: { fontSize: 20, fontWeight: '800', color: theme.colors.text, lineHeight: 26, letterSpacing: -0.3 },
  desc: { fontSize: 13, color: theme.colors.textSoft, lineHeight: 19 },
  section: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', color: theme.colors.text, marginBottom: 2 },
  composer: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: 14, borderWidth: 1, borderColor: theme.colors.border, gap: 10 },
  input: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, fontSize: 13, color: theme.colors.text, minHeight: 44, textAlignVertical: 'top', backgroundColor: theme.colors.surfaceAlt },
  editInput: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: theme.colors.text, backgroundColor: theme.colors.surfaceAlt },
  solBox: { backgroundColor: theme.colors.surfaceAlt, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: theme.colors.border, gap: 4 },
  solLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', color: theme.colors.primary },
  solText: { fontSize: 12, color: theme.colors.textSoft, lineHeight: 16 },
  solTextMuted: { fontSize: 12, color: theme.colors.mutedSoft, lineHeight: 16, fontStyle: 'italic' },
  hint: { fontSize: 10, color: theme.colors.mutedSoft, textAlign: 'right' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.bg, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: theme.colors.border },
  switchLabel: { fontSize: 12, color: theme.colors.primary, fontWeight: '600' },
  sendBtn: { backgroundColor: theme.colors.primary, paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
  sendText: { color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 0.2 },
  btn: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  btnPrimary: { backgroundColor: theme.colors.primary },
  btnPrimaryText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  btnAccent: { backgroundColor: theme.colors.accent, borderWidth: 1, borderColor: '#FED7AA' },
  btnAccentText: { color: theme.colors.inkOnAccent, fontWeight: '800', fontSize: 12 },
  btnGhost: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border },
  btnGhostText: { color: theme.colors.textSoft, fontWeight: '700', fontSize: 12 },
  btnDanger: { backgroundColor: theme.colors.danger },
  btnDangerText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  actionRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  ghostStack: { gap: 8, marginTop: 4 },
  progressWrap: { gap: 2, position: 'relative', paddingLeft: 6 },
  progressRow: { flexDirection: 'row', gap: 10, paddingVertical: 6 },
  progressDotCol: { alignItems: 'center', width: 12 },
  progressDot: { width: 10, height: 10, borderRadius: 999, borderWidth: 2, marginTop: 2 },
  progressDotDone: { backgroundColor: theme.colors.success, borderColor: theme.colors.success },
  progressDotTodo: { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderStrong },
  progressDotPulse: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primary },
  progressLine: { flex: 1, width: 1, backgroundColor: theme.colors.border, marginTop: 4, opacity: 0.6 },
  progressLabel: { fontSize: 12, fontWeight: '700', color: theme.colors.text },
  emptyFiles: { alignItems: 'center', padding: 12 },
  slaBig: { fontSize: 18, fontWeight: '800', color: theme.colors.danger, letterSpacing: -0.3 },
  slaBar: { height: 8, borderRadius: 999, backgroundColor: theme.colors.surfaceAlt, borderWidth: 1, borderColor: theme.colors.border, overflow: 'hidden' },
  slaFill: { height: '100%', borderRadius: 999 },
  slaAlert: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 10, padding: 8 },
  slaAlertText: { fontSize: 11, color: '#7F1D1D', fontWeight: '600', textAlign: 'center' },
  attrGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4, borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 8 },
  attrLabel: { fontSize: 10, color: theme.colors.mutedSoft, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, width: 90 },
  attrValue: { fontSize: 11, color: theme.colors.textSoft, fontWeight: '600', flex: 1 },
  adjRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.colors.surfaceAlt, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 10, padding: 8 },
  adjThumb: { width: 56, height: 56, borderRadius: 8, backgroundColor: theme.colors.border },
  adjBadge: { width: 56, height: 56, borderRadius: 8, backgroundColor: theme.colors.surfaceAlt, borderWidth: 1, borderColor: theme.colors.border, alignItems: 'center', justifyContent: 'center' },
  adjBadgeText: { fontSize: 11, fontWeight: '800', color: theme.colors.primary },
  adjName: { fontSize: 12, fontWeight: '700', color: theme.colors.text, flex: 1 },
  adjLink: { fontSize: 11, fontWeight: '800', color: theme.colors.primary },
});
