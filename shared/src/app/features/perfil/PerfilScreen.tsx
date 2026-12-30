import { fetchProfileMesaName } from '../../data/profile-mesa.js';
import { useAppServices } from '../../services.js';
// RF-27 Mi Perfil — web (desktop max-w 680px centrado, contenedor único)
import * as React from 'react';
import { ActivityIndicator,Platform,ScrollView,StyleSheet,Text,View } from 'react-native';
import { explainUserError,FeedbackModal,PerfilCard,theme,updateProfile,uploadAvatar } from '../../../index.js';

export function PerfilScreen() {
  const { auth, supabase, profile: currentProfile, pickImage } = useAppServices();
  const { refreshProfile } = auth;
  const profile = currentProfile;
  const mesaId = profile?.mesa_id;
  const profileId = profile?.id;
  const [mesa, setMesa] = React.useState<{ profileId: string; id: number; nombre: string } | null>(null);
  const mesaNombre = mesa && mesa.profileId === profileId && mesa.id === mesaId ? mesa.nombre : null;
  const [pendingFile, setPendingFile] = React.useState<{ file: Blob; name: string; sizeMb: string } | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ visible: boolean; variant: 'success' | 'error' | 'info'; title: string; message?: string } | null>(null);

  React.useEffect(() => {
    setMesa(null);
    if (!profileId || !mesaId) return;
    let active = true;
    fetchProfileMesaName(supabase, mesaId).then(nombre => {
      if (active && nombre) setMesa({ profileId, id: mesaId, nombre });
    }).catch(() => {
      if (active) setMesa(null);
    });
    return () => { active = false; };
  }, [supabase, profileId, mesaId]);

  if (!profile) return <View style={s.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={{ color: theme.colors.muted, marginTop: 8 }}>Cargando perfil…</Text></View>;

  const onSave = async (patch: { nombre: string; email: string; telefono: string | null }) => {
    await updateProfile(supabase as any, profile.id, { full_name: patch.nombre, email: patch.email, telefono: patch.telefono });
    await refreshProfile();
  };
  // Paso 1: elige archivo, valida y pide confirmación
  const onAvatarPick = async () => {
    try {
      const image = await pickImage();
      if (!image) return;
      const sizeMb = (image.size / (1024 * 1024)).toFixed(2);
      if (image.size > 5 * 1024 * 1024) {
        setFeedback({ visible: true, variant: 'error', title: 'Archivo muy grande', message: `La foto pesa ${sizeMb} MB y el máximo es 5 MB.` });
        return;
      }
      setPendingFile({ file: image.file, name: image.name, sizeMb });
    } catch (error) {
      setFeedback({ visible: true, variant: 'error', title: 'Error al elegir foto', message: explainUserError(error) });
    }
  };
  // Paso 2: se ejecuta solo al confirmar en el modal
  const doAvatarUpload = async () => {
    if (!pendingFile) return;
    setUploading(true);
    try {
      await uploadAvatar(supabase as any, profile.id, pendingFile.file, pendingFile.name);
      await refreshProfile();
      setPendingFile(null);
      setFeedback({ visible: true, variant: 'success', title: 'Foto actualizada', message: 'Tu foto de perfil se cambió correctamente.' });
    } catch (e: any) {
      setFeedback({ visible: true, variant: 'error', title: 'Error al subir foto', message: explainUserError(e) });
    } finally { setUploading(false); }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.colors.bg }} contentContainerStyle={{ paddingVertical: 24 }}>
      <View style={s.header}><Text accessibilityRole="header" style={s.title}>Mi perfil</Text>
        <Text style={s.sub}>Consulta y administra la información de tu cuenta.</Text></View>
      <PerfilCard nombre={profile.full_name ?? profile.email ?? '—'} email={profile.email} cedula={profile.cedula} rol={profile.rol} mesaNombre={mesaNombre} telefono={profile.telefono} avatarUrl={profile.avatar_url} onSave={onSave} onAvatarPick={onAvatarPick} variant={Platform.OS === 'web' ? 'web' : 'mobile'} />
      <FeedbackModal visible={!!pendingFile} variant="confirm" title="Confirmar foto de perfil" message={pendingFile ? `¿Usar "${pendingFile.name}" (${pendingFile.sizeMb} MB) como tu foto?` : undefined} confirmText="Subir foto" cancelText="Cancelar" loading={uploading} onConfirm={doAvatarUpload} onClose={() => setPendingFile(null)} onCancel={() => setPendingFile(null)} />
      {feedback ? <FeedbackModal visible={feedback.visible} variant={feedback.variant as never} title={feedback.title} message={feedback.message} onClose={() => setFeedback(null)} onConfirm={() => setFeedback(null)} /> : null}
    </ScrollView>
  );
}
const s = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.bg },
  header: { maxWidth: 1000, alignSelf: 'center', width: '100%' as any, paddingHorizontal: 16, marginBottom: 4, gap: 4 },
  title: { fontSize: 26, fontWeight: '800', color: theme.colors.text },
  sub: { fontSize: 14, color: theme.colors.textSoft },
});
