// RF-09/10/13/14/15 — Detalle técnico compartido.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  addComentario, Card, ESTADOS, fetchCategorias, fetchMesas, fetchTecnicoNombres, formatFechaHora,
  formatPrioridad, formatSlaRestante, getSlaEstado, getSlaMinutosRestantes, getSlaVencimiento,
  getTicketDetail, IaValidationCard, nextEstadosParaRol, theme, validateComentario,
  type Mesa, type Ticket, type TicketCategoria, type TicketDetail,
} from '../../../index.js';
import { useAppServices } from '../../services.js';
import { TicketIdentity } from '../tickets/components/TicketHeader';
import { TicketTabs } from '../tickets/components/TicketTabs';
import { TicketTechActions } from './components/TicketTechActions';

type Props = {
  route: { params: { id: string } };
  navigation?: {
    goBack?: () => void;
    canGoBack?: () => boolean;
    navigate: (name: 'Bandeja') => void;
    popTo?: (name: 'Bandeja') => void;
  };
};

let subscriptionSequence = 0;

function describeSla(ticket: Ticket) {
  const deadline = ticket.slaVenceEn ?? getSlaVencimiento(ticket.creadoEn, ticket.prioridad).toISOString();
  const status = getSlaEstado({
    creadoEn: ticket.creadoEn, prioridad: ticket.prioridad, estado: ticket.estado,
    venceEn: deadline, fechaResolucion: ticket.fechaResolucion,
  });
  const remaining = getSlaMinutosRestantes(deadline);
  switch (status) {
    case 'cumplido':
    case 'vencido_tarde':
      return { label: !ticket.fechaResolucion ? 'Plazo finalizado' : status === 'cumplido' ? 'Cumplido a tiempo' : 'Resuelto fuera de plazo', overdue: status === 'vencido_tarde' && !!ticket.fechaResolucion };
    case 'vencido': return { label: formatSlaRestante(remaining), overdue: true };
    case 'por_vencer': return { label: remaining <= 0 ? 'Vence en menos de 1 min' : `Vence en ${formatSlaRestante(remaining).replace(/ restantes$/, '')}`, overdue: false };
    default: return { label: `Vence el ${formatFechaHora(deadline)}`, overdue: false };
  }
}

export function DetalleTecnicoScreen({ route, navigation }: Props) {
  const { id } = route.params;
  return <DetalleTecnico key={id} id={id} navigation={navigation} />;
}

function DetalleTecnico({ id, navigation }: { id: string; navigation: Props['navigation'] }) {
  const { supabase, profile } = useAppServices();
  const isWide = useWindowDimensions().width >= 1024;
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'comentarios' | 'historial' | 'archivos'>('comentarios');
  const [mensaje, setMensaje] = useState('');
  const [interno, setInterno] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [categorias, setCategorias] = useState<TicketCategoria[]>([]);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const latestLoad = useRef(0);

  const canComment = !!profile && ['usuario', 'tecnico', 'jefe'].includes(profile.rol);
  const canInternal = !!profile && ['tecnico', 'jefe', 'administrador'].includes(profile.rol);
  const canManageAll = profile?.rol === 'jefe' || profile?.rol === 'administrador';

  const load = useCallback(async () => {
    const request = ++latestLoad.current;
    setError(null);
    try {
      const next = await getTicketDetail(supabase, id);
      if (request !== latestLoad.current) return;
      setDetail(next);
      const ids = [next.ticket.tecnicoAsignadoId, next.ticket.usuarioId,
        ...next.estados.flatMap((event) => [event.tecnicoDe, event.tecnicoPara, event.usuarioId]),
      ].filter((value): value is string => !!value);
      if (ids.length) {
        const names = await fetchTecnicoNombres(supabase, ids).catch(() => null);
        if (names && request === latestLoad.current) setNombres(names);
      }
    } catch (cause) {
      if (request === latestLoad.current) setError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [supabase, id]);

  useEffect(() => {
    let active = true;
    void fetchMesas(supabase).then((result) => { if (active) setMesas(result); }).catch(() => {});
    void fetchCategorias(supabase).then((result) => { if (active) setCategorias(result); }).catch(() => {});
    return () => { active = false; };
  }, [supabase]);

  useEffect(() => {
    let active = true;
    void load();
    const refresh = () => { if (active) void load(); };
    const channel = supabase.channel(`ticket-tecnico-${++subscriptionSequence}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tickets', filter: `id=eq.${id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ticket_estados', filter: `ticket_id=eq.${id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ticket_comentarios', filter: `ticket_id=eq.${id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ticket_adjuntos', filter: `ticket_id=eq.${id}` }, refresh)
      .subscribe();
    return () => {
      active = false;
      latestLoad.current++;
      void supabase.removeChannel(channel);
    };
  }, [supabase, id, load]);

  const onSend = async () => {
    const invalid = validateComentario(mensaje);
    if (invalid) { setSendError(invalid); return; }
    if (!canComment || (interno && !canInternal)) { setSendError('No autorizado para comentar'); return; }
    setSending(true);
    setSendError(null);
    try {
      await addComentario(supabase, id, mensaje, { interno });
      setMensaje('');
      setInterno(false);
      await load();
    } catch (cause) {
      setSendError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSending(false);
    }
  };

  if (error) return (
    <View style={s.center}>
      <Text accessibilityRole="alert" style={s.error}>{error}</Text>
      <Pressable accessibilityRole="button" onPress={load} style={s.retry}><Text style={s.link}>Reintentar</Text></Pressable>
    </View>
  );
  if (!detail) return <View style={s.center}><ActivityIndicator accessibilityLabel="Cargando ticket" color={theme.colors.primary} /></View>;

  const { ticket } = detail;
  const isOwner = profile?.id === ticket.usuarioId;
  const isAssigned = profile?.rol === 'tecnico' && profile.id === ticket.tecnicoAsignadoId;
  const nextStates = (canManageAll || isAssigned || isOwner)
    ? nextEstadosParaRol(profile?.rol, ticket.estado, ESTADOS, isOwner) : [];
  const sla = describeSla(ticket);
  const mesaNames = Object.fromEntries(mesas.map((mesa) => [mesa.id, mesa.nombre]));
  const categoryNames = Object.fromEntries(categorias.map((category) => [category.id, `${category.dominio} · ${category.subcategoria}`]));
  const mesa = ticket.mesaId == null ? 'Sin asignar' : mesaNames[ticket.mesaId] ?? 'No disponible';
  const tecnico = ticket.tecnicoAsignadoId ? nombres[ticket.tecnicoAsignadoId] ?? 'Asignado' : 'Sin asignar';
  const returnToInbox = () => {
    if (navigation?.popTo) navigation.popTo('Bandeja');
    else navigation?.navigate('Bandeja');
  };
  const handleBack = navigation?.canGoBack?.() ? () => navigation.goBack?.()
    : profile?.rol === 'tecnico' && navigation ? returnToInbox : undefined;
  const onUpdated = (updated: Ticket) => {
    if (profile?.rol === 'tecnico' && profile.id !== updated.usuarioId && profile.id !== updated.tecnicoAsignadoId) {
      returnToInbox();
      return;
    }
    setDetail((current) => current ? { ...current, ticket: updated } : current);
    void load();
  };

  const tabs = (
    <TicketTabs detail={detail} activeTab={activeTab} tecnicoNombres={nombres} mesas={mesaNames} categorias={categoryNames}
      profileId={profile?.id} canComment={canComment} canInternal={canInternal} interno={interno} mensaje={mensaje}
      sending={sending} sendError={sendError} onTabChange={setActiveTab} onMensajeChange={setMensaje}
      onInternoChange={setInterno} onSend={onSend} />
  );

  return (
    <ScrollView contentContainerStyle={[s.container, isWide && s.containerWide]} keyboardShouldPersistTaps="handled" style={s.screen}>
      <TicketIdentity ticket={ticket} onBack={handleBack} />
      <View testID="technician-detail-layout" style={[s.layout, isWide && s.layoutWide]}>
        <View style={[s.main, isWide && s.mainWide]}>
          <Card style={s.card}>
            <Text accessibilityRole="header" style={s.heading}>Descripción</Text>
            <Text style={s.description}>{ticket.descripcion}</Text>
            {ticket.solucionAplicada ? (
              <View style={s.solution}>
                <Text accessibilityRole="header" style={s.heading}>Solución aplicada</Text>
                <Text style={s.description}>{ticket.solucionAplicada}</Text>
              </View>
            ) : null}
          </Card>
          {isWide ? tabs : null}
        </View>
        <View style={[s.summary, isWide && s.summaryWide]} testID="technician-detail-summary">
          <Card style={s.card}>
            <Text accessibilityRole="header" style={s.heading}>Detalles</Text>
            <DetailLine label="Dependencia" value={mesa} testID="ticket-detail-dependency" />
            {categoryNames[ticket.categoriaId] ? <DetailLine label="Categoría" value={categoryNames[ticket.categoriaId]} /> : null}
            <DetailLine label="Prioridad" value={formatPrioridad(ticket.prioridad)} />
            <DetailLine label="Técnico" value={tecnico} />
            <DetailLine label="Plazo" value={sla.label} overdue={sla.overdue} testID="ticket-detail-sla" />
          </Card>
          <TicketTechActions ticket={ticket} mesas={mesas} nextStates={nextStates}
            canReassign={canManageAll || isAssigned} onUpdated={onUpdated} />
          <IaValidationCard supabase={supabase} ticketId={ticket.id} ticketMesaId={ticket.mesaId}
            ticketCategoriaId={ticket.categoriaId} ticketTecnicoAsignadoId={ticket.tecnicoAsignadoId}
            validadorId={profile?.id ?? null} mesas={mesas} categorias={categorias}
            onValidated={(feedback) => {
              if (profile?.rol === 'tecnico' && feedback.finalMesaId !== ticket.mesaId && !isOwner) {
                returnToInbox();
              } else {
                void load();
              }
            }} />
        </View>
      </View>
      {!isWide ? tabs : null}
    </ScrollView>
  );
}

function DetailLine({ label, value, overdue, testID }: { label: string; value: string; overdue?: boolean; testID?: string }) {
  return <Text testID={testID} style={[s.detail, overdue && s.error]}><Text style={s.label}>{label}</Text>{` · ${value}`}</Text>;
}

const s = StyleSheet.create({
  screen: { backgroundColor: theme.colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24, backgroundColor: theme.colors.bg },
  retry: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' },
  link: { color: theme.colors.primaryDark, fontWeight: '700' },
  error: { color: theme.colors.danger },
  container: { width: '100%', maxWidth: 1200, alignSelf: 'center', padding: 16, paddingBottom: 28, gap: 16 },
  containerWide: { paddingHorizontal: 24 },
  layout: { gap: 16 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  main: { gap: 16, minWidth: 0 },
  mainWide: { flex: 1 },
  summary: { gap: 12 },
  summaryWide: { width: 320 },
  card: { gap: 10, padding: 16 },
  heading: { fontSize: 15, fontWeight: '700', color: theme.colors.text },
  description: { fontSize: 14, lineHeight: 21, color: theme.colors.text },
  solution: { borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 10, gap: 6 },
  detail: { fontSize: 13, lineHeight: 18, color: theme.colors.textSoft },
  label: { fontWeight: '700' },
});
