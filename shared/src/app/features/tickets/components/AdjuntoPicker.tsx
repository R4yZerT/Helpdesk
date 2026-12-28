// RF-07 — Selector de adjuntos (web: input file, nativo: DocumentPicker) — sub-componente de CreateTicketScreen
import { Platform,Pressable,Text,View } from 'react-native';
import { theme } from '../../../../ui/theme.js';

type Props = {
  adjuntos: { name: string; size: number; type: string; file: Blob }[];
  adjuntoError: string | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onPickFiles: (files: FileList | null) => void;
  onPickNative: () => Promise<void>;
  onRemove: (index: number) => void;
  onAdjuntoError: (msg: string | null) => void;
};

export function AdjuntoPicker({ adjuntos, adjuntoError, fileInputRef, onPickFiles, onPickNative, onRemove, onAdjuntoError }: Props) {
  return (
    <View style={{ gap: 8 }}>
      <Pressable
        onPress={() => { if (Platform.OS === 'web') { fileInputRef.current?.click?.(); } else { void onPickNative(); } }}
        style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 12, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 10 }}
        accessibilityRole="button" accessibilityLabel="Seleccionar adjuntos"
      >
        <Text style={{ fontSize: 13, fontWeight: '700', color: theme.colors.primaryDark }}>Adjuntar archivos</Text>
      </Pressable>
      <Text style={{ fontSize: 12, color: theme.colors.textSoft }}>Imágenes, PDF o Word · hasta 5 archivos de 10 MB</Text>
      {Platform.OS === 'web' ? (
        <View style={{ display: 'none' } as unknown as object}>
          <input
            ref={fileInputRef as unknown as never}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.pdf,.doc,.docx"
            multiple
            onChange={(e: { target: { files: FileList | null; value: string } }) => { onPickFiles(e.target.files); (e.target as HTMLInputElement).value = ''; }}
          />
        </View>
      ) : null}
      {adjuntoError ? <Text style={{ fontSize: 11, color: '#DC2626', fontWeight: '600' }}>{adjuntoError}</Text> : null}
      {adjuntos.length ? (
        <View style={{ gap: 6 }}>
          {adjuntos.map((a, i) => (
            <View key={`${a.name}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 }}>
              <Text style={{ fontSize: 11, color: '#334155', flex: 1, fontWeight: '600' }} numberOfLines={1}>{a.name} · {(a.size / 1024).toFixed(0)} KB</Text>
              <Pressable onPress={() => onRemove(i)} style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1' }}>
                <Text style={{ fontSize: 10, color: '#DC2626', fontWeight: '700' }}>Quitar</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
