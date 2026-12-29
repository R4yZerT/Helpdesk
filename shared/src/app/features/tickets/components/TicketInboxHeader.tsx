import { useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '../../../../index.js';

export function TicketInboxHeader({ title, subtitle, action }: {
  title: string; subtitle: string; action?: ReactNode;
}) {
  return <View style={s.header}>
    <View style={s.heading}>
      <Text accessibilityRole="header" style={s.title}>{title}</Text>
      <Text style={s.subtitle}>{subtitle}</Text>
    </View>
    {action}
  </View>;
}

type Format = 'CSV' | 'PNG' | 'PDF';
type Exports = Record<Format, () => void | Promise<void>>;
const formats: { id: Format; description: string }[] = [
  { id: 'CSV', description: 'Datos para hojas de cálculo' },
  { id: 'PNG', description: 'Imagen para compartir' },
  { id: 'PDF', description: 'Documento para leer o imprimir' },
];

function Glyph({ type }: { type: 'download' | 'select' }) {
  return type === 'download' ? <View accessible={false} style={s.glyph}>
    <View style={s.arrowStem} /><View style={s.arrowHead} /><View style={s.tray} />
  </View> : <View accessible={false} style={s.glyph}>
    <View style={s.checkBox}><View style={s.checkMark} /></View>
  </View>;
}

function ActionButton({ label, type, active, onPress }: {
  label: string; type: 'download' | 'select'; active?: boolean; onPress: () => void;
}) {
  const [focused, setFocused] = useState(false);
  return <Pressable accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={type === 'select' ? { selected: !!active } : undefined}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onPress={onPress}
    style={({ pressed }) => [s.button, active && s.activeButton, focused && s.focus, pressed && s.pressed]}>
    <Glyph type={type} /><Text style={[s.buttonText, active && s.activeText]}>{label}</Text>
    {type === 'download' ? <View accessible={false} style={s.chevronBox}>
      <View style={s.chevronMark} />
    </View> : null}
  </Pressable>;
}

export function TicketListActions({ exports, selectionMode, onToggleSelection, hasVisible, allVisibleSelected, onSelectVisible }: {
  exports?: Exports; selectionMode: boolean; onToggleSelection: () => void;
  hasVisible: boolean; allVisibleSelected: boolean; onSelectVisible: () => void;
}) {
  const [open, setOpen] = useState(false);
  return <View style={s.actions}>
    {exports && !selectionMode ? <ActionButton label="Exportar" type="download" onPress={() => setOpen(true)} /> : null}
    {selectionMode && hasVisible ? <Pressable accessibilityRole="button" onPress={onSelectVisible} style={s.selectVisible}>
      <Text style={s.selectVisibleText}>{allVisibleSelected ? 'Quitar visibles' : 'Seleccionar visibles'}</Text>
    </Pressable> : null}
    <ActionButton label={selectionMode ? 'Cancelar selección' : 'Seleccionar tickets'} type="select"
      active={selectionMode} onPress={onToggleSelection} />
    {exports ? <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
      <View style={s.overlay}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Cerrar exportación" onPress={() => setOpen(false)} />
        <View style={s.dialog} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={s.dialogTitle}>Exportar tickets</Text>
          <Text style={s.subtitle}>Elige el formato para los resultados filtrados.</Text>
          {formats.map(format => <Pressable key={format.id} accessibilityRole="button"
            accessibilityLabel={`Exportar ${format.id}`} onPress={() => { setOpen(false); void exports[format.id](); }}
            style={({ pressed }) => [s.format, pressed && s.pressed]}>
            <View style={s.formatTag}><Text style={s.formatTagText}>{format.id}</Text></View>
            <Text style={s.formatDescription}>{format.description}</Text>
          </Pressable>)}
          <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={s.close}>
            <Text style={s.buttonText}>Cancelar</Text>
          </Pressable>
        </View>
      </View>
    </Modal> : null}
  </View>;
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 4, gap: 12, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  heading: { gap: 4, flexShrink: 1 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700', color: theme.colors.text },
  subtitle: { fontSize: 14, lineHeight: 20, color: theme.colors.textSoft },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  button: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surface },
  selectVisible: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 },
  selectVisibleText: { color: theme.colors.primaryDark, fontSize: 14, fontWeight: '700' },
  buttonText: { fontSize: 14, fontWeight: '700', color: theme.colors.text },
  activeButton: { backgroundColor: theme.colors.primarySoft, borderColor: theme.colors.primaryDark },
  activeText: { color: theme.colors.primaryDark },
  focus: { borderColor: theme.colors.primaryDark, borderWidth: 2 },
  pressed: { backgroundColor: theme.colors.surfaceAlt },
  chevronBox: { width: 16, height: 20, alignItems: 'center', justifyContent: 'center' },
  chevronMark: { width: 8, height: 8, borderRightWidth: 2, borderBottomWidth: 2, borderColor: theme.colors.textSoft, transform: [{ translateY: -2 }, { rotate: '45deg' }] },
  glyph: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  arrowStem: { position: 'absolute', top: 2, width: 2, height: 10, backgroundColor: theme.colors.primaryDark, borderRadius: 1 },
  arrowHead: { position: 'absolute', top: 6, width: 8, height: 8, borderRightWidth: 2, borderBottomWidth: 2, borderColor: theme.colors.primaryDark, transform: [{ rotate: '45deg' }] },
  tray: { position: 'absolute', bottom: 2, width: 16, height: 5, borderWidth: 2, borderTopWidth: 0, borderColor: theme.colors.primaryDark, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  checkBox: { width: 16, height: 16, borderWidth: 2, borderColor: theme.colors.primaryDark, borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  checkMark: { width: 7, height: 4, borderLeftWidth: 2, borderBottomWidth: 2, borderColor: theme.colors.primaryDark, transform: [{ rotate: '-45deg' }] },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(15,23,42,0.45)' },
  dialog: { width: '100%', maxWidth: 420, backgroundColor: theme.colors.surface, borderRadius: 18, padding: 20, gap: 10 },
  dialogTitle: { fontSize: 22, lineHeight: 28, fontWeight: '700', color: theme.colors.text },
  format: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 10 },
  formatTag: { backgroundColor: theme.colors.primarySoft, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 6 },
  formatTagText: { fontSize: 13, fontWeight: '700', color: theme.colors.primaryDark },
  formatDescription: { flex: 1, fontSize: 14, color: theme.colors.textSoft },
  close: { minHeight: 44, alignSelf: 'flex-end', justifyContent: 'center', paddingHorizontal: 12 },
});
