import { ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions } from 'react-native';
import { Card,theme } from '../../../index.js';
import { useCreateTicket } from '../../logic/useCreateTicket.js';
import { AdjuntoPicker } from './components/AdjuntoPicker';
import { TicketForm } from './components/TicketForm';

export function CreateTicketScreen({ navigation }: { navigation?: { goBack: () => void; navigate: (s: string) => void } }) {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
  const {
    load, categorias, mesas, loadingCats, submitting, form, setForm, errors, touched, setTouched,
    sugerencia, iaLoading, submitError, adjuntos, setAdjuntos, adjuntoError, setAdjuntoError,
    fileInputRef, fb, onPickFiles, onPickNative, onSelectCategoria, aplicarSugerencia, onSubmit,
  } = useCreateTicket(() => navigation?.goBack?.());

  if (loadingCats) {
    return (
      <View style={s.center}>
        <Card style={s.loadingCard}>
          <ActivityIndicator color={theme.colors.primary} />
          <Text style={s.muted}>Cargando catálogos…</Text>
        </Card>
      </View>
    );
  }

  if (!categorias.length || !mesas.length) {
    return (
      <View style={s.center} accessible accessibilityRole="alert">
        <Card style={s.emptyCard}>
          <Text style={s.title}>Catálogos no disponibles</Text>
          <Text style={s.mutedCenter}>
            Intenta cargar de nuevo las dependencias y categorías.
          </Text>
          <Pressable onPress={load} accessibilityRole="button" accessibilityLabel="Reintentar cargar catálogos" style={s.btnPrimary}>
            <Text style={s.btnPrimaryText}>Reintentar</Text>
          </Pressable>
        </Card>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled" style={s.bg}>
      <View style={s.formWrap}>
        <Card style={isWide ? [s.formCard, s.formCardWide] : s.formCard}>
          <TicketForm
            isWide={isWide}
            form={form}
            errors={errors}
            touched={touched}
            categorias={categorias}
            mesas={mesas}
            sugerencia={sugerencia}
            iaLoading={iaLoading}
            onChange={setForm}
            onTouched={setTouched}
            onSelectCategoria={onSelectCategoria}
            onApplySugerencia={aplicarSugerencia}
          />

          <AdjuntoPicker
            adjuntos={adjuntos}
            adjuntoError={adjuntoError}
            fileInputRef={fileInputRef}
            onPickFiles={onPickFiles}
            onPickNative={onPickNative}
            onRemove={(i) => setAdjuntos(prev => prev.filter((_, idx) => idx !== i))}
            onAdjuntoError={setAdjuntoError}
          />

          {submitError ? <Text accessibilityRole="alert" style={s.alertErrText}>{submitError}</Text> : null}
          <View style={[s.actions, isWide && s.actionsWide]}>
            {navigation?.goBack ? (
              <Pressable onPress={() => navigation.goBack()} accessibilityRole="button" style={s.btnGhost}><Text style={s.btnGhostText}>Cancelar</Text></Pressable>
            ) : null}
            <Pressable
              onPress={onSubmit}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="Crear solicitud"
              accessibilityState={{ disabled: submitting }}
              style={({ pressed }) => [s.submit, pressed && { opacity: 0.92 }, submitting && { opacity: 0.6 }]}>
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={s.submitText}>Crear solicitud</Text>}
            </Pressable>
          </View>
        </Card>
      </View>
      {fb.modal}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  bg: { backgroundColor: theme.colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: theme.colors.bg },
  loadingCard: { alignItems: 'center', gap: 10, padding: 20 },
  emptyCard: { alignItems: 'center', gap: 10, padding: 20 },
  muted: { color: theme.colors.muted, fontSize: 12 },
  mutedCenter: { color: theme.colors.muted, fontSize: 12, textAlign: 'center', lineHeight: 17 },
  container: { padding: 16, gap: 14, paddingBottom: 28 },
  formWrap: { gap: 16, width: '100%', maxWidth: 880, alignSelf: 'center' },
  formCard: { gap: 20, padding: 16, borderRadius: theme.radius.lg },
  formCardWide: { padding: 24 },
  title: { fontSize: 14, fontWeight: '800', color: theme.colors.primary },
  alertErrText: { color: theme.colors.danger, fontSize: 12, fontWeight: '600' },
  actions: { gap: 8 },
  actionsWide: { flexDirection: 'row', justifyContent: 'flex-end' },
  btnGhost: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnGhostText: { color: theme.colors.textSoft, fontWeight: '700', fontSize: 12 },
  submit: { minHeight: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.primaryDark, paddingHorizontal: 18, borderRadius: 12 },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  btnPrimary: { marginTop: 4, backgroundColor: theme.colors.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: theme.radius.full },
  btnPrimaryText: { color: '#fff', fontWeight: '800', fontSize: 12 },
});
