import * as React from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { theme } from '../theme.js';
import { FeedbackModal } from '../FeedbackModal.js';
import { explainUserError } from '../../admin.js';
import { formatRol } from '../../filters.js';

export type PerfilProps = {
  nombre: string;
  email: string | null;
  cedula: string | null;
  rol: string;
  mesaNombre: string | null;
  telefono: string | null;
  avatarUrl: string | null;
  onSave: (patch: { nombre: string; email: string; telefono: string | null }) => Promise<void>;
  onAvatarPick: () => void;
  variant?: 'mobile' | 'web';
  onTelefonoSave?: (tel: string | null) => Promise<void>;
};

export function PerfilCard({ nombre, email, cedula, rol, mesaNombre, telefono, avatarUrl, onSave, onAvatarPick }: PerfilProps) {
  const wide = useWindowDimensions().width >= 900;
  const [editing, setEditing] = React.useState(false);
  const [nom, setNom] = React.useState(nombre);
  const [mail, setMail] = React.useState(email ?? '');
  const [tel, setTel] = React.useState(telefono ?? '');
  const [touched, setTouched] = React.useState({ nom: false, mail: false, tel: false });
  const [saving, setSaving] = React.useState(false);
  const [confirm, setConfirm] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ title: string; message: string; variant: 'success' | 'error' } | null>(null);
  const nameError = nom.trim().length < 2 ? 'Escribe al menos 2 caracteres.' : null;
  const mailError = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail.trim()) ? 'Escribe un correo válido.' : null;
  const telError = tel.trim() && !/^[-0-9 +()]{7,20}$/.test(tel.trim()) ? 'Usa entre 7 y 20 dígitos o caracteres de teléfono.' : null;
  const dirty = nom.trim() !== nombre.trim() || mail.trim() !== (email ?? '').trim() || tel.trim() !== (telefono ?? '').trim();
  const reset = () => {
    setNom(nombre); setMail(email ?? ''); setTel(telefono ?? '');
    setTouched({ nom: false, mail: false, tel: false });
  };
  const requestSave = () => {
    setTouched({ nom: true, mail: true, tel: true });
    if (!nameError && !mailError && !telError && dirty) setConfirm(true);
  };
  const save = async () => {
    setSaving(true);
    try {
      await onSave({ nombre: nom.trim(), email: mail.trim(), telefono: tel.trim() || null });
      setConfirm(false); setEditing(false);
      setFeedback({ variant: 'success', title: 'Perfil actualizado', message: 'Los cambios se guardaron correctamente.' });
    } catch (error) {
      setConfirm(false);
      setFeedback({ variant: 'error', title: 'No se pudo guardar', message: explainUserError(error) });
    } finally { setSaving(false); }
  };
  const initials = nombre.trim().split(/\s+/).slice(0, 2).map(n => n[0]?.toUpperCase()).join('') || 'U';
  return <View style={[s.root, wide && s.wide]}>
    <View style={[s.card, wide && s.identityWide]}>
      <View style={s.identity}>
        {avatarUrl ? <Image source={{ uri: avatarUrl }} style={s.avatar} /> :
          <View style={[s.avatar, s.initials]}><Text style={s.initialText}>{initials}</Text></View>}
        <Text style={s.name}>{nombre}</Text>
        <Text style={s.role}>{formatRol(rol as never)}</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={onAvatarPick} style={s.secondary}>
        <Text style={s.secondaryText}>Cambiar foto</Text>
      </Pressable>
      <Text style={s.hint}>JPG, PNG o WebP. Máximo 5 MB.</Text>
      <View style={s.divider} />
      <Text accessibilityRole="header" style={s.heading}>Información de cuenta</Text>
      <ReadField label="Cédula" value={cedula} />
      <ReadField label="Rol" value={formatRol(rol as never)} />
      <ReadField label="Dependencia" value={mesaNombre} />
    </View>
    <View style={[s.card, wide && s.contactWide]}>
      <View style={s.sectionHead}>
        <Text accessibilityRole="header" style={s.heading}>Datos personales</Text>
        <Text style={s.description}>{editing ? 'Actualiza tus datos de contacto.' : 'Consulta y actualiza tus datos de contacto.'}</Text>
      </View>
      {editing ? <>
        <EditField label="Nombre completo" value={nom} onChange={setNom} error={touched.nom ? nameError : null}
          onBlur={() => setTouched(t => ({ ...t, nom: true }))} />
        <EditField label="Correo" value={mail} onChange={setMail} error={touched.mail ? mailError : null}
          keyboardType="email-address" onBlur={() => setTouched(t => ({ ...t, mail: true }))} />
        <EditField label="Teléfono" value={tel} onChange={setTel} error={touched.tel ? telError : null}
          keyboardType="phone-pad" onBlur={() => setTouched(t => ({ ...t, tel: true }))} />
        <View style={s.actions}>
          <Pressable accessibilityRole="button" disabled={saving} onPress={() => { reset(); setEditing(false); }} style={s.secondary}>
            <Text style={s.secondaryText}>Cancelar</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={!dirty || saving} accessibilityState={{ disabled: !dirty || saving }}
            onPress={requestSave} style={[s.primary, (!dirty || saving) && s.disabled]}>
            <Text style={[s.primaryText, (!dirty || saving) && s.disabledText]}>Guardar cambios</Text>
          </Pressable>
        </View>
      </> : <>
        <ReadField label="Nombre completo" value={nombre} />
        <ReadField label="Correo" value={email} />
        <ReadField label="Teléfono" value={telefono} />
        <Pressable accessibilityRole="button" onPress={() => { reset(); setEditing(true); }} style={s.primary}>
          <Text style={s.primaryText}>Editar datos personales</Text>
        </Pressable>
      </>}
    </View>
    <FeedbackModal visible={confirm} variant="confirm" title="Confirmar cambios de perfil"
      message="Se actualizarán tus datos personales." confirmText="Guardar cambios" cancelText="Seguir editando"
      loading={saving} onConfirm={save} onClose={() => setConfirm(false)} />
    {feedback ? <FeedbackModal visible variant={feedback.variant} title={feedback.title} message={feedback.message}
      onClose={() => setFeedback(null)} onConfirm={() => setFeedback(null)} /> : null}
  </View>;
}

function ReadField({ label, value }: { label: string; value: string | null }) {
  return <View style={s.readField}><Text style={s.label}>{label}</Text><Text style={s.value}>{value || 'Sin registrar'}</Text></View>;
}

function EditField({ label, value, onChange, onBlur, error, keyboardType }: {
  label: string; value: string; onChange: (v: string) => void; onBlur: () => void;
  error: string | null; keyboardType?: 'email-address' | 'phone-pad';
}) {
  const [focused, setFocused] = React.useState(false);
  return <View style={s.field}>
    <Text style={s.label}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} onBlur={() => { setFocused(false); onBlur(); }}
      onFocus={() => setFocused(true)} keyboardType={keyboardType} autoCapitalize={keyboardType === 'email-address' ? 'none' : 'words'}
      style={[s.input, focused && s.focus, !!error && s.invalid]} />
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
  </View>;
}

const s = StyleSheet.create({
  root: { width: '100%', maxWidth: 1000, alignSelf: 'center', padding: 16, gap: 16 },
  wide: { flexDirection: 'row', alignItems: 'flex-start', padding: 24, gap: 20 },
  card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 18, padding: 20, gap: 14 },
  identityWide: { width: 290 },
  contactWide: { flex: 1, minWidth: 0 },
  identity: { alignItems: 'center', gap: 8 },
  avatar: { width: 76, height: 76, borderRadius: 38 },
  initials: { backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  initialText: { fontSize: 26, fontWeight: '700', color: theme.colors.primaryDark },
  name: { fontSize: 20, fontWeight: '700', color: theme.colors.text, textAlign: 'center' },
  role: { fontSize: 13, fontWeight: '700', color: theme.colors.primaryDark, backgroundColor: theme.colors.primarySoft, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  heading: { fontSize: 18, fontWeight: '700', color: theme.colors.text },
  description: { fontSize: 14, color: theme.colors.textSoft, lineHeight: 20 },
  sectionHead: { gap: 4, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  divider: { height: 1, backgroundColor: theme.colors.border },
  readField: { gap: 4, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  label: { fontSize: 13, fontWeight: '600', color: theme.colors.textSoft },
  value: { fontSize: 15, fontWeight: '600', color: theme.colors.text },
  field: { gap: 6 },
  input: { minHeight: 46, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.borderStrong, paddingHorizontal: 12, fontSize: 15, color: theme.colors.text, backgroundColor: theme.colors.surface },
  focus: { borderColor: theme.colors.primaryDark, borderWidth: 2 },
  invalid: { borderColor: theme.colors.danger },
  error: { color: '#991B1B', fontSize: 13 },
  hint: { fontSize: 12, color: theme.colors.muted, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'flex-end' },
  primary: { minHeight: 46, backgroundColor: '#0A5CB8', paddingHorizontal: 16, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  secondary: { minHeight: 44, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 10, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: theme.colors.primaryDark, fontSize: 14, fontWeight: '700' },
  disabled: { backgroundColor: '#E2E8F0' },
  disabledText: { color: '#475569' },
});
