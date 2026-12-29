// RF-08/RF-12 — Fila compartida de tickets.
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Badge, formatEstado, formatPrioridad, formatSlaRestante, getSlaEstado, getSlaMinutosRestantes,
  getSlaVencimiento, theme, type EstadoTicket, type Ticket,
} from '../../../../index.js';

type Props = {
  ticket: Ticket;
  dependency: string;
  isWide: boolean;
  technician?: boolean;
  selected?: boolean;
  onPress: () => void;
};

const statusTone: Record<EstadoTicket, Parameters<typeof Badge>[0]['tone']> = {
  abierto: 'muted', en_proceso: 'info', programado: 'info',
  solucionado: 'success', cerrado: 'ink', devuelto: 'warning',
};

function ticketDeadline(ticket: Ticket) {
  if (ticket.estado === 'cerrado' || ticket.estado === 'solucionado') return null;
  const deadline = ticket.slaVenceEn ?? getSlaVencimiento(ticket.creadoEn, ticket.prioridad).toISOString();
  const now = new Date();
  const state = getSlaEstado({ ...ticket, venceEn: deadline, ahora: now });
  const minutes = getSlaMinutosRestantes(deadline, now);
  const label = minutes === 0 ? 'Menos de 1 min' : formatSlaRestante(minutes);
  return { state, label };
}

export function TicketListHeader({ technician = false, dependencyLabel = 'Dependencia' }: { technician?: boolean; dependencyLabel?: string }) {
  return (
    <View style={s.header} testID="ticket-inbox-columns">
      <Text style={[s.heading, s.subject]}>Ticket</Text>
      <Text style={[s.heading, s.dependency]}>{dependencyLabel}</Text>
      <Text style={[s.heading, s.state]}>Estado</Text>
      <Text style={[s.heading, s.priority]}>Prioridad</Text>
      {technician ? <Text style={[s.heading, s.deadline]}>Plazo</Text> : null}
    </View>
  );
}

export function TicketListFooter({ loadingMore, hasMore, failed, onEndReached, onRefresh }: {
  loadingMore: boolean;
  hasMore: boolean;
  failed: boolean;
  onEndReached: () => void;
  onRefresh: () => void;
}) {
  if (loadingMore) return <ActivityIndicator color={theme.colors.primary} accessibilityLabel="Cargando más tickets" />;
  if (!hasMore && !failed) return null;
  return (
    <Pressable onPress={failed ? onRefresh : onEndReached} accessibilityRole="button" style={s.more}>
      <Text style={s.moreText}>{failed ? 'Volver a cargar' : 'Cargar más'}</Text>
    </Pressable>
  );
}

export function TicketRow({ ticket, dependency, isWide, technician = false, selected, onPress }: Props) {
  const status = formatEstado(ticket.estado);
  const priority = formatPrioridad(ticket.prioridad);
  const deadline = technician ? ticketDeadline(ticket) : null;
  const displayDeadline = deadline && (isWide || deadline.state !== 'vigente');
  const deadlineText = displayDeadline ? deadline.label : null;
  const deadlineStyle = deadline?.state === 'vencido' ? s.overdue : deadline?.state === 'por_vencer' ? s.warning : s.meta;
  const statusBadge = (
    <View style={isWide ? s.state : s.compactStatus} testID="ticket-inbox-status">
      <Badge label={status} tone={statusTone[ticket.estado]} />
    </View>
  );

  return (
    <Pressable onPress={onPress} accessibilityRole={selected === undefined ? 'button' : 'checkbox'}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      aria-checked={selected}
      accessibilityLabel={selected === undefined ? `Ticket ${ticket.numero} ${ticket.asunto}` : `Seleccionar ticket #${ticket.numero} ${ticket.asunto}`}
      accessibilityHint={[status, dependency, technician ? priority : null, deadlineText].filter(Boolean).join(' · ')}
      style={({ pressed }) => [s.row, isWide && s.rowWide, selected && s.selected, pressed && s.pressed]}
      testID="ticket-inbox-row">
      <View style={[s.titleBlock, isWide && s.subject]}>
        {selected !== undefined ? <Text accessible={false} style={s.checkbox}>{selected ? '☑' : '☐'}</Text> : null}
        <View style={s.titleText}>
          <Text style={s.number}>#{String(ticket.numero).padStart(4, '0')}</Text>
          <Text numberOfLines={2} style={s.title}>{ticket.asunto}</Text>
        </View>
        {!isWide ? statusBadge : null}
      </View>
      {isWide ? <Text style={[s.meta, s.dependency]} numberOfLines={2}>{dependency}</Text> : null}
      {isWide ? statusBadge : null}
      {isWide ? (
        <>
          <Text style={[s.priorityText, s.priority, (ticket.prioridad === 'alta' || ticket.prioridad === 'critica') && s.urgent]}>{priority}</Text>
          {technician ? <Text style={[deadlineStyle, s.deadline]} testID="ticket-inbox-deadline">{deadlineText ?? '—'}</Text> : null}
        </>
      ) : (
        <View style={s.context}>
          <Text style={s.meta}>{dependency}</Text>
          <Text style={[s.priorityText, (ticket.prioridad === 'alta' || ticket.prioridad === 'critica') && s.urgent]}>Prioridad: {priority}</Text>
          {deadlineText ? <Text style={deadlineStyle} testID="ticket-inbox-deadline">{deadlineText}</Text> : null}
        </View>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  heading: { fontSize: 12, fontWeight: '700', color: theme.colors.muted },
  row: {
    paddingHorizontal: 14, paddingVertical: 12, gap: 8, borderWidth: 1, borderRadius: 12,
    borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surface,
  },
  rowWide: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  subject: { flex: 1, minWidth: 0 },
  dependency: { width: 124 },
  state: { width: 102, alignItems: 'flex-start' },
  priority: { width: 84 },
  deadline: { width: 116 },
  selected: { backgroundColor: theme.colors.primarySoft },
  pressed: { backgroundColor: theme.colors.surfaceAlt },
  titleBlock: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleText: { flex: 1, minWidth: 0, gap: 2 },
  checkbox: { fontSize: 19, color: theme.colors.primaryDark },
  number: { fontSize: 11, color: theme.colors.muted, fontFamily: theme.font.mono },
  title: { fontSize: 14, lineHeight: 19, fontWeight: '700', color: theme.colors.text },
  compactStatus: { alignSelf: 'center' },
  context: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 4 },
  meta: { fontSize: 12, color: theme.colors.textSoft, lineHeight: 17 },
  priorityText: { fontSize: 12, fontWeight: '700', color: theme.colors.textSoft },
  urgent: { color: '#92400E' },
  warning: { fontSize: 12, color: theme.colors.accentStrong, fontWeight: '700' },
  overdue: { fontSize: 12, color: theme.colors.danger, fontWeight: '700' },
  more: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  moreText: { color: theme.colors.primaryDark, fontSize: 13, fontWeight: '700' },
});
