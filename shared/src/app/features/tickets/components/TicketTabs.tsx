// Navegación compartida del detalle y contenido de cada sección.
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { TicketCommentComposer, TicketCommentList, TicketHistoryList, theme, type TicketDetail } from '../../../../index.js';
import { useAppServices } from '../../../services.js';

type Tab = 'comentarios' | 'historial' | 'archivos';
type Props = {
  detail: TicketDetail; activeTab: Tab; tecnicoNombres: Record<string, string>;
  mesas: Record<number, string>; categorias: Record<number, string>; profileId: string | undefined;
  canComment: boolean; canInternal: boolean; interno: boolean; mensaje: string;
  sending: boolean; sendError: string | null; onTabChange: (t: Tab) => void;
  onMensajeChange: (v: string) => void; onInternoChange: (v: boolean) => void; onSend: () => void;
};

function fileType(mime?: string | null) {
  const m = String(mime ?? '').toLowerCase();
  if (m === 'application/pdf') return 'PDF';
  if (m.startsWith('image/')) return 'Imagen';
  if (m.includes('word')) return 'Documento';
  if (m.includes('sheet') || m.includes('excel')) return 'Hoja de cálculo';
  if (m === 'text/plain') return 'Texto';
  return 'Archivo';
}

function TabButton({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return <Pressable accessibilityRole="tab" accessibilityState={{ selected }} onPress={onPress}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={[s.tab, selected && s.active, focused && s.focus]}>
    <Text style={[s.tabText, selected && s.activeText]}>{label}</Text>
  </Pressable>;
}

export function TicketTabs({ detail, activeTab, tecnicoNombres, mesas, categorias, profileId, canComment, canInternal, interno, mensaje, sending, sendError, onTabChange, onMensajeChange, onInternoChange, onSend }: Props) {
  const { supabase, reportError } = useAppServices();
  const [fileError, setFileError] = useState<string | null>(null);
  const [opening, setOpening] = useState<number | null>(null);
  const { ticket, estados, comentarios, adjuntos = [] } = detail;
  const openFile = async (file: typeof adjuntos[number]) => {
    setOpening(file.id);
    setFileError(null);
    try {
      const { data, error } = await supabase.storage.from('ticket-adjuntos').createSignedUrl(file.storagePath, 60);
      if (error) throw error;
      const url = data?.signedUrl ?? supabase.storage.from('ticket-adjuntos').getPublicUrl(file.storagePath).data.publicUrl;
      if (!url) throw new Error('No se pudo obtener el enlace.');
      await Linking.openURL(url);
    } catch (e) {
      reportError(e, { flujo: 'ticket-adjunto-abrir' });
      setFileError('No se pudo abrir el archivo. Inténtalo de nuevo.');
    } finally { setOpening(null); }
  };
  return <View style={s.surface}>
    <Text accessibilityRole="header" style={s.heading}>Actividad del ticket</Text>
    <View style={s.tabRow}>
      <TabButton label={`Conversación (${comentarios.length})`} selected={activeTab === 'comentarios'} onPress={() => onTabChange('comentarios')} />
      <TabButton label={`Adjuntos (${adjuntos.length})`} selected={activeTab === 'archivos'} onPress={() => onTabChange('archivos')} />
      <TabButton label={`Historial (${estados.length + 1})`} selected={activeTab === 'historial'} onPress={() => onTabChange('historial')} />
    </View>
    <View style={s.content}>
      {activeTab === 'comentarios' ? <>
        <Text accessibilityRole="header" style={s.subheading}>Conversación</Text>
        <TicketCommentList comentarios={comentarios} nombres={tecnicoNombres} currentUserId={profileId} />
        <View style={s.composer}>
          <TicketCommentComposer mensaje={mensaje} onChange={onMensajeChange} interno={interno}
            onInternoChange={onInternoChange} canInternal={canInternal} sending={sending}
            error={sendError} onSend={onSend} canComment={canComment} label="Escribir comentario" />
        </View>
      </> : activeTab === 'historial' ? <>
        <Text accessibilityRole="header" style={s.subheading}>Historial del ticket</Text>
        <TicketHistoryList creadoEn={ticket.creadoEn} creadorId={ticket.usuarioId} estados={estados}
          nombres={{ usuarios: tecnicoNombres, mesas, categorias }} currentUserId={profileId} />
      </> : <>
        <Text accessibilityRole="header" style={s.subheading}>Archivos adjuntos</Text>
        {adjuntos.length === 0 ? <Text style={s.muted}>Este ticket no tiene archivos adjuntos.</Text> : adjuntos.map(a => (
          <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={`Abrir ${a.nombre}, ${fileType(a.mime)}`}
            accessibilityState={{ disabled: opening !== null }} disabled={opening !== null} onPress={() => void openFile(a)}
            style={({ pressed }) => [s.file, pressed && s.pressed]}>
            <View style={s.fileType}><Text style={s.typeText}>{fileType(a.mime)}</Text></View>
            <View style={s.fileInfo}><Text style={s.fileName}>{a.nombre}</Text>
              <Text style={s.muted}>{Math.max(1, Math.round(a.size / 1024))} KB · {a.mime || 'Tipo desconocido'}</Text></View>
            <Text style={s.open}>{opening === a.id ? 'Abriendo…' : 'Abrir'}</Text>
          </Pressable>
        ))}
        {fileError ? <Text accessibilityRole="alert" style={s.error}>{fileError}</Text> : null}
      </>}
    </View>
  </View>;
}
const s = StyleSheet.create({
  surface: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 18, padding: 18, gap: 12 },
  heading: { fontSize: 21, lineHeight: 28, fontWeight: '700', color: theme.colors.text },
  tabRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  tab: { minHeight: 44, flexGrow: 1, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  active: { borderBottomColor: '#0A5CB8', backgroundColor: theme.colors.primarySoft },
  focus: { borderBottomColor: '#0F172A' },
  tabText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  activeText: { color: '#0A5CB8' },
  content: { gap: 14 },
  subheading: { fontSize: 16, fontWeight: '700', color: theme.colors.text },
  composer: { borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 16, gap: 10 },
  muted: { color: '#475569', fontSize: 13, lineHeight: 19 },
  file: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surfaceAlt },
  fileType: { padding: 8, borderRadius: 8, backgroundColor: theme.colors.primarySoft },
  typeText: { color: '#0A5CB8', fontSize: 12, fontWeight: '700' },
  fileInfo: { flex: 1, minWidth: 0, gap: 3 },
  fileName: { color: theme.colors.text, fontSize: 15, fontWeight: '700' },
  open: { color: '#0A5CB8', fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.75 },
  error: { color: '#991B1B', fontSize: 13 },
});
