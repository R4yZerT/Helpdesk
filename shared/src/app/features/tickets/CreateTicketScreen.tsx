import { ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions } from 'react-native';
import { Card,Divider,theme } from '../../../index.js';
import { useCreateTicket } from '../../logic/useCreateTicket.js';
import { AdjuntoPicker } from './components/AdjuntoPicker';
import { IaSugerenciaPanel } from './components/IaSugerenciaPanel';
import { TicketForm } from './components/TicketForm';

export function CreateTicketScreen({ navigation }: { navigation?: { goBack: () => void; navigate: (s: string) => void } }) {
  const { width } = useWindowDimensions();
  const isWide = width >= 700;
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
            {!categorias.length && !mesas.length ? 'Categorías y dependencias vacías' : !categorias.length ? 'Categorías vacías' : 'Dependencias vacías'} — verifica RLS/seed.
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
      <View style={s.breadcrumb}><Text style={s.breadcrumbText}>Inicio / Mis Solicitudes / Nueva</Text></View>

      <View style={[s.formWrap, isWide && { maxWidth: 680, alignSelf: 'center', width: '100%' }]}>
        <Card style={s.formCard}>
          <TicketForm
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

          <IaSugerenciaPanel
            sugerencia={sugerencia}
            iaLoading={iaLoading}
            sugerenciaCat={sugerencia ? categorias.find(c => c.id === sugerencia.categoriaId) : undefined}
            isSugerenciaAplicada={sugerencia ? form.categoriaId === sugerencia.categoriaId : false}
            iaFuente={sugerencia?.fuente === 'beto' ? 'modelo BETO' : 'reglas locales'}
            onApply={aplicarSugerencia}
          />

          <Divider />

          {/* Adjuntos */}
          <AdjuntoPicker
            adjuntos={adjuntos}
            adjuntoError={adjuntoError}
            fileInputRef={fileInputRef}
            onPickFiles={onPickFiles}
            onPickNative={onPickNative}
            onRemove={(i) => setAdjuntos(prev => prev.filter((_, idx) => idx !== i))}
            onAdjuntoError={setAdjuntoError}
          />

          {submitError ? <View style={s.alertErr}><Text style={s.alertErrText}>{submitError}</Text></View> : null}
          {/* Acciones */}
          <View style={s.actions}>
            <Pressable onPress={() => navigation?.goBack?.()} style={s.btnGhost}><Text style={s.btnGhostText}>Cancelar y volver</Text></Pressable>
            <Pressable
              onPress={onSubmit}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="Crear solicitud"
              accessibilityState={{ disabled: submitting }}
              style={({ pressed }) => [s.submit, pressed && { opacity: 0.92 }, submitting && { opacity: 0.6 }]}>
              {submitting ? <ActivityIndicator color={theme.colors.inkOnAccent} /> : <Text style={s.submitText}>Crear solicitud</Text>}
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
  breadcrumb: { paddingHorizontal: 2 },
  breadcrumbText: { fontSize: 11, color: theme.colors.mutedSoft, fontWeight: '600' },
  hero: { gap: 6, paddingHorizontal: 2 },
  kicker: { fontSize: 10, letterSpacing: 1.4, color: theme.colors.mutedSoft, fontWeight: '700', textTransform: 'uppercase' },
  h1: { fontSize: 22, fontWeight: '800', color: theme.colors.text, letterSpacing: -0.4 },
  subtitle: { fontSize: 12, color: theme.colors.muted, lineHeight: 17 },
  formWrap: { gap: 12 },
  formCard: { gap: 12, padding: 20, borderRadius: theme.radius.xl },
  title: { fontSize: 14, fontWeight: '800', color: theme.colors.primary },
  alertErr: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 10, padding: 10 },
  alertErrText: { color: '#991B1B', fontSize: 12, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6, borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 14 },
  btnGhost: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 13, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
  btnGhostText: { color: theme.colors.textSoft, fontWeight: '700', fontSize: 12 },
  submit: { flex: 1.2, backgroundColor: theme.colors.accent, paddingVertical: 13, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: '#FED7AA' },
  submitText: { color: theme.colors.inkOnAccent, fontWeight: '800', letterSpacing: 0.3, fontSize: 13 },
  footnote: { fontSize: 10, color: theme.colors.mutedSoft, textAlign: 'center', fontWeight: '600' },
  btnPrimary: { marginTop: 4, backgroundColor: theme.colors.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: theme.radius.full },
  btnPrimaryText: { color: '#fff', fontWeight: '800', fontSize: 12 },
});
