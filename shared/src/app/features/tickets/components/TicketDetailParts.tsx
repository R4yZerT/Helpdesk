import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Card, formatFechaHora, formatPrioridad, formatSlaRestante, getSlaEstado,
  getSlaMinutosRestantes, getSlaProgreso, getSlaVencimiento, slaEstadoLabel, theme,
  type Ticket,
} from '../../../../index.js';

export function DetailButton({ label, onPress, variant = 'secondary', disabled = false, expanded }: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean; expanded?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled, ...(expanded === undefined ? {} : { expanded }) }}
      disabled={disabled} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={({ pressed }) => [s.button, s[variant], focused && s.focus, pressed && s.pressed, disabled && s.disabled]}>
      <Text style={[s.buttonText, variant === 'primary' && s.primaryText, variant === 'danger' && s.dangerText]}>{label}</Text>
    </Pressable>
  );
}

export function TicketSummary({ ticket, mesa, categoria, tecnico, compact = false }: {
  ticket: Ticket; mesa: string; categoria?: string; tecnico: string; compact?: boolean;
}) {
  const deadline = ticket.slaVenceEn ?? getSlaVencimiento(ticket.creadoEn, ticket.prioridad).toISOString();
  const status = getSlaEstado({ creadoEn: ticket.creadoEn, prioridad: ticket.prioridad,
    estado: ticket.estado, venceEn: deadline, fechaResolucion: ticket.fechaResolucion });
  const remaining = getSlaMinutosRestantes(deadline);
  let sla = `Vence el ${formatFechaHora(deadline)}`;
  if (status === 'cumplido' || status === 'vencido_tarde') {
    sla = ticket.fechaResolucion ? slaEstadoLabel(status) : 'Plazo finalizado';
  } else if (status === 'por_vencer' || status === 'vencido') {
    sla = status === 'vencido' ? formatSlaRestante(remaining) : remaining <= 0 ? 'Vence en menos de 1 min' : `Vence en ${formatSlaRestante(remaining).replace(/ restantes$/, '')}`;
  }
  if (status !== 'cumplido' && status !== 'vencido_tarde') {
    const progress = getSlaProgreso(ticket.creadoEn, deadline);
    if (Number.isFinite(progress)) sla += ` · ${Math.floor(Math.min(100, progress))}% del plazo consumido`;
  }
  const urgent = ticket.prioridad === 'alta' || ticket.prioridad === 'critica';
  return (
    <Card style={s.summary}>
      <Text accessibilityRole="header" style={s.heading}>Resumen del ticket</Text>
      <View style={[s.fields, compact && s.fieldsCompact]}>
        <Field compact={compact} label="Dependencia" value={mesa} testID="ticket-detail-dependency" />
        {categoria ? <Field compact={compact} label="Categoría" value={categoria} /> : null}
        <Field label="Prioridad" value={formatPrioridad(ticket.prioridad)} tone={urgent ? 'urgent' : undefined} compact={compact} />
        <Field compact={compact} label="Técnico" value={tecnico} testID="ticket-detail-technician" />
        <Field compact={compact} label="SLA" value={sla} tone={status === 'vencido' || status === 'vencido_tarde' ? 'danger' : status === 'por_vencer' ? 'urgent' : undefined} testID="ticket-detail-sla" />
      </View>
    </Card>
  );
}

function Field({ label, value, tone, testID, compact }: { label: string; value: string; tone?: 'urgent' | 'danger'; testID?: string; compact?: boolean }) {
  return <View style={[s.field, compact && s.fieldCompact]} testID={testID}>
    <Text style={s.label}>{label}</Text>
    <Text style={[s.value, tone === 'urgent' && s.urgent, tone === 'danger' && s.overdue]}>{value}</Text>
  </View>;
}

export function TicketDetailLayout({ wide, description, summary, actions, conversation }: {
  wide: boolean; description: ReactNode; summary: ReactNode; actions: ReactNode; conversation: ReactNode;
}) {
  return <View style={[s.layout, wide && s.wide]} testID="ticket-detail-layout">
    <View style={[s.main, wide && s.mainWide]}>
      {description}
      {!wide ? <View style={s.side}>{actions}{summary}</View> : null}
      {conversation}
    </View>
    {wide ? <View style={[s.side, s.sideWide]}>{actions}{summary}</View> : null}
  </View>;
}

export function TicketDescription({ description, solution }: { description: string; solution?: string | null }) {
  return <Card style={s.description}>
    <Text accessibilityRole="header" style={s.heading}>Descripción</Text>
    <Text style={s.body}>{description}</Text>
    {solution ? <View style={s.solution}>
      <Text accessibilityRole="header" style={s.heading}>Solución aplicada</Text>
      <Text style={s.body}>{solution}</Text>
    </View> : null}
  </Card>;
}

const s = StyleSheet.create({
  button: { minHeight: 46, borderWidth: 2, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: '#0A5CB8', borderColor: '#0A5CB8' },
  secondary: { backgroundColor: theme.colors.surface, borderColor: '#9BAFC5' },
  danger: { backgroundColor: '#FFF1F2', borderColor: '#BE123C' },
  focus: { borderColor: '#0F172A' },
  pressed: { opacity: 0.82 },
  disabled: { backgroundColor: '#E2E8F0', borderColor: '#94A3B8' },
  buttonText: { color: '#174877', fontSize: 14, fontWeight: '700' },
  primaryText: { color: '#fff' },
  dangerText: { color: '#9F1239' },
  summary: { padding: 18, gap: 14 },
  heading: { fontSize: 18, fontWeight: '700', color: theme.colors.text, lineHeight: 24 },
  fields: { gap: 0 },
  fieldsCompact: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  fieldCompact: { width: '47%', paddingVertical: 7 },
  field: { paddingVertical: 9, borderTopWidth: 1, borderTopColor: theme.colors.border, gap: 3 },
  label: { fontSize: 12, fontWeight: '600', color: '#475569' },
  value: { fontSize: 15, fontWeight: '600', color: theme.colors.text, lineHeight: 21 },
  urgent: { color: '#92400E' },
  overdue: { color: '#991B1B' },
  layout: { gap: 20 },
  wide: { flexDirection: 'row', alignItems: 'flex-start', gap: 28 },
  main: { gap: 20, minWidth: 0 },
  mainWide: { flex: 1 },
  side: { gap: 14, width: '100%' },
  sideWide: { width: 320 },
  description: { padding: 20, gap: 10 },
  body: { color: theme.colors.textSoft, fontSize: 15, lineHeight: 23 },
  solution: { borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 14, gap: 8 },
});
