// RF-09 — Identificación, estado actual y edición de la solicitud.
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Badge, formatEstado, theme, type EstadoTicket, type Ticket } from '../../../../index.js';

type Props = {
  ticket: Ticket;
  editing: boolean;
  editAsunto: string;
  editDesc: string;
  editSaving: boolean;
  editError: string | null;
  onBack: () => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onEditAsunto: (value: string) => void;
  onEditDesc: (value: string) => void;
};

const statusTone: Record<EstadoTicket, Parameters<typeof Badge>[0]['tone']> = {
  abierto: 'muted',
  en_proceso: 'info',
  programado: 'info',
  solucionado: 'success',
  cerrado: 'ink',
  devuelto: 'warning',
};

export function TicketIdentity({ ticket, hideTitle = false, onBack }: {
  ticket: Ticket;
  hideTitle?: boolean;
  onBack?: () => void;
}) {
  return (
    <View style={s.header}>
      <View style={s.topRow}>
        {onBack ? (
          <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Volver a bandeja" style={s.back}>
            <Text style={s.link}>← Volver a bandeja</Text>
          </Pressable>
        ) : null}
        <Text style={s.number}>#{String(ticket.numero).padStart(4, '0')}</Text>
      </View>
      {!hideTitle ? <Text accessibilityRole="header" style={s.title}>{ticket.asunto}</Text> : null}
      <View style={s.status} testID="ticket-detail-status">
        <Badge label={formatEstado(ticket.estado)} tone={statusTone[ticket.estado]} />
      </View>
    </View>
  );
}

export function TicketHeader({
  ticket, editing, editAsunto, editDesc, editSaving, editError,
  onBack, onSaveEdit, onCancelEdit, onEditAsunto, onEditDesc,
}: Props) {
  return (
    <View style={s.header}>
      <TicketIdentity ticket={ticket} hideTitle={editing} onBack={onBack} />
      {editing ? (
        <View style={s.edit}>
          <TextInput
            accessibilityLabel="Asunto"
            value={editAsunto}
            onChangeText={onEditAsunto}
            style={s.input}
            maxLength={200}
          />
          <TextInput
            accessibilityLabel="Descripción"
            value={editDesc}
            onChangeText={onEditDesc}
            style={[s.input, s.textarea]}
            multiline
            maxLength={5000}
          />
          {editError ? <Text accessibilityRole="alert" style={s.error}>{editError}</Text> : null}
          <View style={s.actions}>
            <Pressable onPress={onCancelEdit} accessibilityRole="button" style={s.back}>
              <Text style={s.link}>Cancelar</Text>
            </Pressable>
            <Pressable onPress={onSaveEdit} disabled={editSaving} accessibilityRole="button" style={[s.back, s.save]}>
              <Text style={s.saveText}>{editSaving ? 'Guardando…' : 'Guardar'}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  header: { gap: 8 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, justifyContent: 'space-between' },
  back: { minHeight: 44, justifyContent: 'center' },
  link: { color: theme.colors.primaryDark, fontSize: 13, fontWeight: '700' },
  number: { color: theme.colors.muted, fontSize: 12, fontFamily: theme.font.mono },
  title: { color: theme.colors.text, fontSize: 24, fontWeight: '700', lineHeight: 31 },
  status: { alignSelf: 'flex-start' },
  edit: { gap: 8 },
  input: {
    minHeight: 44, padding: 12, borderWidth: 1, borderColor: theme.colors.borderStrong,
    borderRadius: 10, color: theme.colors.text, backgroundColor: theme.colors.surface, fontSize: 14,
  },
  textarea: { minHeight: 100, textAlignVertical: 'top' },
  error: { color: theme.colors.danger, fontSize: 12, fontWeight: '600' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 16 },
  save: { backgroundColor: theme.colors.primaryDark, borderRadius: 10, paddingHorizontal: 16 },
  saveText: { color: '#fff', fontWeight: '700' },
});
