import { useAppServices } from '../../services.js';
// RF-01 / RF-04 — Login Corporativo Stitch (HelpDesk - Login Corporativo 0500513c)
// Screenshot 0500513c Desktop & Mobile — fidelity #0E87E2 / #FD7C06 / #F6F8FB / Inter+JetBrains
import { useState } from 'react';
import { Pressable,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions } from 'react-native';
import { FeedbackModal,IconEye,IconEyeOff,IconLock,theme } from '../../../index.js';

export function LoginScreen({ navigation }: { navigation?: { navigate: (r: string) => void } }) {
  const { auth } = useAppServices();
  const { signIn, error, loading } = auth;
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const [submitted, setSubmitted] = useState(false);
  const [dismissedError, setDismissedError] = useState<string | null>(null);
  const message = localError ?? (error !== dismissedError ? error : null);
  const invalidCredentials = !!message && /invalid login credentials|invalid credentials|credenciales incorrectas/i.test(message);
  const identifierError = submitted && !identifier.trim() ? 'Escribe tu cédula o correo.' : null;
  const passwordError = submitted && !password ? 'Escribe tu contraseña.' : null;
  const onSubmit = async () => {
    setSubmitted(true);
    setLocalError(null);
    setDismissedError(error);
    if (!identifier.trim() || !password) return;
    try { await signIn(identifier.trim(), password); }
    catch (e) {
      const msg = typeof e === 'object' && e && 'message' in e ? String(e.message) : 'No se pudo iniciar sesión.';
      setLocalError(msg);
    }
  };
  const clearError = () => { setLocalError(null); setDismissedError(error); };

  return (
    <View style={s.page}>
      <ScrollView contentContainerStyle={[s.scroll, isDesktop && s.scrollDesktop]} keyboardShouldPersistTaps="handled" style={{ flex: 1 }}>
        {/* Top brand bar — Stitch header */}
        <View style={s.topBar}>
          <View style={s.topBarInner}>
            <View style={s.brandRow}>
              <View style={s.mark}><Text style={s.markText}>H</Text></View>
              <View>
                <Text style={s.brandTitle}>HelpDesk</Text>
                <Text style={s.brandSub}>Gestión de solicitudes</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Center card — max 440 */}
        <View style={[s.centerWrap, isDesktop && { paddingVertical: 32 }]}>
          <View style={[s.card, isDesktop ? { width: 440 } : { width: '100%' }]}>
            <View style={s.kickerRow}>
              <Text style={s.kicker}>ACCESO SEGURO</Text>
            </View>
            <Text style={s.h1}>Inicia sesión</Text>
            <Text style={s.sub}>Accede con tu cuenta corporativa</Text>

            {invalidCredentials ? (
              <View style={s.errorBox} accessibilityRole="alert">
                <Text style={s.errorText}>El usuario o la contraseña son incorrectos.</Text>
              </View>
            ) : null}
            <View style={s.field}>
              <Text style={s.label}>Cédula o correo corporativo *</Text>
              <View style={s.inputWrap}>
                <View style={s.inputIconWrap}><IconLock size={14} color={theme.colors.mutedSoft} /></View>
                <TextInput
                  placeholder="Usuario o correo"
                  placeholderTextColor={theme.colors.mutedSoft}
                  autoCapitalize="none"
                  keyboardType="default"
                  value={identifier}
                  onChangeText={v => { setIdentifier(v); clearError(); }}
                  style={s.input}
                  accessibilityLabel="Cédula o correo"
                />
              </View>
              {identifierError ? <Text accessibilityRole="alert" style={s.errorText}>{identifierError}</Text> : null}
            </View>

            <View style={s.field}>
              <View style={s.labelRow}>
                <Text style={s.label}>Contraseña *</Text>
                <Pressable onPress={() => navigation?.navigate('ForgotPassword' as never)}><Text style={s.forgotLink}>¿Olvidaste tu contraseña?</Text></Pressable>
              </View>
              <View style={s.inputWrap}>
                <View style={s.inputIconWrap}><IconLock size={14} color={theme.colors.mutedSoft} /></View>
                <TextInput
                  placeholder="••••••••"
                  placeholderTextColor={theme.colors.mutedSoft}
                  secureTextEntry={!showPass}
                  value={password}
                  onChangeText={v => { setPassword(v); clearError(); }}
                  style={[s.input, { flex: 1 }]}
                  accessibilityLabel="Contraseña"
                />
                <Pressable onPress={() => setShowPass((v) => !v)} style={s.eyeBtn} accessibilityRole="button" accessibilityLabel={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                  {showPass ? <IconEyeOff size={18} color={theme.colors.mutedSoft} /> : <IconEye size={18} color={theme.colors.mutedSoft} />}
                </Pressable>
              </View>
              {passwordError ? <Text accessibilityRole="alert" style={s.errorText}>{passwordError}</Text> : null}
            </View>

            <Pressable onPress={() => setRemember((v) => !v)} style={s.checkRow} accessibilityRole="checkbox" accessibilityState={{ checked: remember }}>
              <View style={[s.checkBox, remember && s.checkBoxActive]}>{remember ? <Text style={s.checkTick}>✓</Text> : null}</View>
              <Text style={s.checkLabel}>Recordarme en este equipo</Text>
            </Pressable>

            <Pressable onPress={onSubmit} disabled={loading} style={({ pressed }) => [s.primaryBtn, pressed && { opacity: 0.92 }, loading && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel="Ingresar">
              <Text style={s.primaryText}>{loading ? 'Ingresando…' : 'Ingresar  →'}</Text>
            </Pressable>

            <Text style={s.legal}>Al ingresar, aceptas la política de privacidad y uso de tecnologías.</Text>
            <View style={s.supportRow}>
              <Text style={s.supportLabel}>Soporte TI ·</Text><Text style={s.supportLink}> soporte@helpdesk.local</Text>
            </View>
          </View>
        </View>
      </ScrollView>
      {message && !invalidCredentials ? <FeedbackModal visible variant="error" title="No se pudo iniciar sesión"
        message={message} onClose={() => { setDismissedError(error); setLocalError(null); }}
        onConfirm={() => { setDismissedError(error); setLocalError(null); }} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: { flexGrow: 1, paddingBottom: 24 },
  scrollDesktop: { paddingHorizontal: 0 },
  topBar: { backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderBottomColor: theme.colors.border, paddingHorizontal: 16, paddingVertical: 10 },
  topBarInner: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', maxWidth: 1280, width: '100%', alignSelf: 'center' },
  brandRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  mark: { width: 32, height: 32, borderRadius: 8, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
  markText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  brandTitle: { fontSize: 14, fontWeight: '800', color: theme.colors.text, letterSpacing: -0.3 },
  badge: { fontSize: 9, fontWeight: '700', color: theme.colors.primary, backgroundColor: theme.colors.primarySoft, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  brandSub: { fontSize: 10, color: theme.colors.muted, fontWeight: '600', marginTop: 1 },
  topRightPill: { backgroundColor: theme.colors.surfaceAlt, borderWidth: 1, borderColor: theme.colors.border, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  topRightText: { fontSize: 10, color: theme.colors.muted, fontWeight: '600' },
  centerWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingTop: 20 },
  card: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: theme.colors.border, padding: 24, gap: 14, ...theme.shadow.soft } as any,
  kickerRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  kicker: { fontSize: 10, fontWeight: '700', letterSpacing: 1, color: theme.colors.primary, textTransform: 'uppercase' as const },
  kickerDot: { color: theme.colors.borderStrong, fontSize: 10 },
  kickerSoft: { fontSize: 10, color: theme.colors.mutedSoft, fontWeight: '600' },
  h1: { fontSize: 22, fontWeight: '800', color: theme.colors.text, letterSpacing: -0.4, marginTop: -6 },
  sub: { fontSize: 12, color: theme.colors.muted, marginTop: -8 },
  errorBox: { backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1, borderRadius: 12, padding: 10 },
  errorText: { color: '#7F1D1D', fontSize: 14, fontWeight: '600' },
  field: { gap: 6 },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', color: theme.colors.textSoft },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  forgotLink: { fontSize: 10, color: theme.colors.primary, fontWeight: '600' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: theme.radius.sm, backgroundColor: theme.colors.surface, paddingHorizontal: 10, height: 44, gap: 8 },
  inputIcon: { fontSize: 12, color: theme.colors.mutedSoft },
  inputIconWrap: { width: 16, height: 16, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, fontSize: 13, color: theme.colors.text, paddingVertical: 0 },
  eyeBtn: { paddingHorizontal: 6, paddingVertical: 4, alignItems: 'center', justifyContent: 'center' },
  eyeText: { fontSize: 13, color: theme.colors.mutedSoft },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  strengthBar: { flex: 1, height: 4, backgroundColor: theme.colors.border, borderRadius: 999, overflow: 'hidden', minWidth: 80 },
  strengthFill: { height: 4, backgroundColor: theme.colors.success, borderRadius: 999 },
  strengthText: { fontSize: 10, color: theme.colors.mutedSoft, fontWeight: '600' },
  strengthHint: { fontSize: 10, color: theme.colors.mutedSoft, marginLeft: 'auto' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  checkBox: { width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center' },
  checkBoxActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  checkTick: { color: '#fff', fontSize: 11, fontWeight: '800', marginTop: -1 },
  checkLabel: { fontSize: 11, color: theme.colors.textSoft, fontWeight: '600' },
  primaryBtn: { backgroundColor: theme.colors.primary, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  primaryText: { color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 0.2 },
  legal: { fontSize: 10, color: theme.colors.mutedSoft, textAlign: 'center', lineHeight: 14 },
  supportRow: { flexDirection: 'row', justifyContent: 'center', gap: 4 },
  supportLabel: { fontSize: 10, color: theme.colors.mutedSoft },
  supportLink: { fontSize: 10, color: theme.colors.primary, fontWeight: '600' },
});
