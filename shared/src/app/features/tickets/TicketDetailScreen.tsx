import { useTicketDetail } from '../../logic/useTicketDetail.js';
// RF-09/10/11/13/14/15 — Detalle compartido de una solicitud
import { ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,useWindowDimensions,View } from 'react-native';
import {
Card,
ESTADOS,
formatFechaHora,
formatPrioridad,
formatSlaRestante,
getSlaEstado,
getSlaMinutosRestantes,
getSlaVencimiento,
nextEstadosParaRol,
slaEstadoLabel,
theme,
TicketSatisfactionCard,
} from '../../../index.js';
import { FsmActions } from './components/FsmActions';
import { TicketHeader } from './components/TicketHeader';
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
  const slaVence = ticket.slaVenceEn ?? getSlaVencimiento(ticket.creadoEn, ticket.prioridad).toISOString();
  const slaEstado = getSlaEstado({
    creadoEn: ticket.creadoEn, prioridad: ticket.prioridad, estado: ticket.estado,
    venceEn: slaVence, fechaResolucion: ticket.fechaResolucion,
  });
  const slaRestante = getSlaMinutosRestantes(slaVence);
  let slaText = `Vence el ${formatFechaHora(slaVence)}`;
  if (slaEstado === 'cumplido' || slaEstado === 'vencido_tarde') {
    slaText = ticket.fechaResolucion ? slaEstadoLabel(slaEstado) : 'Plazo finalizado';
  } else if (slaEstado === 'por_vencer' || slaEstado === 'vencido') {
    slaText = slaEstado === 'por_vencer' && slaRestante === 0 ? 'Vence en menos de 1 min' : formatSlaRestante(slaRestante);
  }

  const mesaNombre = ticket.mesaId == null ? 'Sin asignar' : (mesas[ticket.mesaId] ?? 'Sin nombre disponible');
  const categoriaNombre = categorias[ticket.categoriaId];
  const isRequesterActions = isSolicitante || (isOwner && ticket.estado === 'cerrado');
  const canShowActions = !isRequesterActions || nextEstados.length > 0;
  const summary = (
    <View style={s.summaryColumn} testID="ticket-detail-summary">
      <Card style={s.summary}>
        <Text accessibilityRole="header" style={s.heading}>Detalles</Text>
        <Text style={s.detailText} testID="ticket-detail-dependency">
          <Text style={s.detailLabel}>Dependencia</Text>{` · ${mesaNombre}`}
        </Text>
        {categoriaNombre ? (
          <Text style={s.detailText}><Text style={s.detailLabel}>Categoría</Text>{` · ${categoriaNombre}`}</Text>
        ) : null}
        <Text style={s.detailText}><Text style={s.detailLabel}>Prioridad</Text>{` · ${formatPrioridad(ticket.prioridad)}`}</Text>
        <Text style={s.detailText}>
          <Text style={s.detailLabel}>Técnico</Text>{` · ${ticket.tecnicoAsignadoId ? (tecnicoNombres[ticket.tecnicoAsignadoId] ?? 'Asignado') : 'Sin asignar'}`}
        </Text>
        <Text style={[s.detailText, slaEstado === 'vencido' && s.overdue]} testID="ticket-detail-sla">
          <Text style={s.detailLabel}>Plazo</Text>{` · ${slaText}`}
        </Text>
      </Card>
      {canShowActions ? (
        <Card style={s.summary}>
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
            isSolicitante={isRequesterActions}
            nextEstados={nextEstados}
            onTransition={onTransition}
            onReassign={onReassign}
            onSetShowTrans={setShowTrans}
            onSetShowReassign={setShowReassign}
            onSolucion={setSolucion}
            onReassignTecnico={setReassignTecnico}
            onReassignMesa={setReassignMesa}
          />
        </Card>
      ) : null}
      {isOwner && ticket.estado === 'cerrado' ? <TicketSatisfactionCard client={supabase} ticketId={ticket.id} /> : null}
    </View>
  );

  return (
    <ScrollView contentContainerStyle={[s.container, isWide && s.containerWide]} keyboardShouldPersistTaps="handled" style={{ backgroundColor: theme.colors.bg }}>
      <TicketHeader
        ticket={ticket}
        editing={editing}
        editAsunto={editAsunto}
        editDesc={editDesc}
        editSaving={editSaving}
        editError={editError}
        onBack={handleBack}
        onSaveEdit={onSaveEdit}
        onCancelEdit={() => setEditing(false)}
        onEditAsunto={setEditAsunto}
        onEditDesc={setEditDesc}
      />

      <View style={[s.layout, isWide && s.layoutWide]} testID="ticket-detail-layout">
        <View style={[s.conversation, isWide && s.conversationWide]}>
          {!editing ? (
            <Card style={s.summary}>
              <Text accessibilityRole="header" style={s.heading}>Descripción</Text>
              <Text style={s.description}>{ticket.descripcion}</Text>
              {ticket.solucionAplicada ? (
                <View style={s.solution}>
                  <Text accessibilityRole="header" style={s.heading}>Solución</Text>
                  <Text style={s.description}>{ticket.solucionAplicada}</Text>
                </View>
              ) : null}
              {canCancel ? (
                <View style={s.actions}>
                  {canEdit ? (
                    <Pressable onPress={startEdit} accessibilityRole="button" style={s.action}>
                      <Text style={s.editAction}>Editar</Text>
                    </Pressable>
                  ) : null}
                  <Pressable onPress={onCancelTicket} accessibilityRole="button" style={s.action}>
                    <Text style={s.cancelAction}>Cancelar solicitud</Text>
                  </Pressable>
                </View>
              ) : null}
            </Card>
          ) : null}
          {!isWide ? summary : null}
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

        {isWide ? <View style={s.sidebar}>{summary}</View> : null}
      </View>
      {fb.modal}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24, backgroundColor: theme.colors.bg },
  loadingDot: { width: 36, height: 3, borderRadius: 999, backgroundColor: theme.colors.accent },
  muted: { color: theme.colors.muted, fontSize: 12 },
  error: { color: theme.colors.danger, fontSize: 12, fontWeight: '600' },
  retryBtn: { marginTop: 10, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: theme.colors.primary },
  retryText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  container: { width: '100%', maxWidth: 1200, alignSelf: 'center', padding: 16, gap: 16, paddingBottom: 28 },
  containerWide: { paddingHorizontal: 24 },
  layout: { gap: 16 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  conversation: { gap: 16, minWidth: 0 },
  conversationWide: { flex: 1 },
  sidebar: { width: 280 },
  summaryColumn: { gap: 12 },
  summary: { padding: 16, gap: 10 },
  heading: { fontSize: 15, fontWeight: '700', color: theme.colors.text },
  description: { fontSize: 14, lineHeight: 21, color: theme.colors.text },
  detailText: { fontSize: 13, lineHeight: 18, color: theme.colors.textSoft },
  detailLabel: { fontWeight: '700' },
  overdue: { color: theme.colors.danger },
  solution: { borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 10, gap: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  action: { minHeight: 44, justifyContent: 'center' },
  editAction: { color: theme.colors.primaryDark, fontSize: 13, fontWeight: '700' },
  cancelAction: { color: theme.colors.danger, fontSize: 13, fontWeight: '700' },
});
