// JefeNavigator — AppShell unificado con sidebar + header + footer
import * as React from 'react';
import { Platform } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StackActions, type NavigationProp } from '@react-navigation/native';
import { theme, AppShell, APP_HEADER_OPTIONS, NotificationBell, IconLayers, IconPlus, IconTable, IconTag, withScreenBoundary } from '@helpdesk/shared';
import { SupervisionScreen } from '@helpdesk/shared/dist/app/features/jefe/SupervisionScreen.js';
import { DashboardScreen } from '../dashboard/DashboardScreen';
import { AlertasIAScreen } from './AlertasIAScreen';
import { CreateTicketScreen } from '../tickets/CreateTicketScreen';
import { DetalleTecnicoScreen } from '../tecnico/DetalleTecnicoScreen';
import { TicketDetailScreen } from '../tickets/TicketDetailScreen';
import { PerfilScreen } from '../perfil/PerfilScreen';
import type { JefeStackParamList } from '../../navigation/types';
import { supabase } from '../../lib/supabase';
import { reportError } from '../../lib/sentry';
import { useAuth } from '../../context/AuthContext';

const Stack = createNativeStackNavigator<JefeStackParamList>();

const SupervisionAislada = withScreenBoundary(SupervisionScreen, {
  titulo: 'La bandeja de supervisión no pudo cargarse',
  onError: (error) => reportError(error, { flujo: 'jefe-supervision' }),
});
const DashboardAislado = withScreenBoundary(DashboardScreen, {
  titulo: 'El dashboard no pudo cargarse',
  onError: (error) => reportError(error, { flujo: 'jefe-dashboard' }),
});
const CrearTicketAislado = withScreenBoundary(CreateTicketScreen, {
  titulo: 'La nueva solicitud no pudo cargarse',
  onError: (error) => reportError(error, { flujo: 'jefe-crear-ticket' }),
});
const AlertasAisladas = withScreenBoundary(AlertasIAScreen, {
  titulo: 'Las alertas IA no pudieron cargarse',
  onError: (error) => reportError(error, { flujo: 'jefe-alertas-ia' }),
});
const PerfilAislado = withScreenBoundary(PerfilScreen, {
  titulo: 'El perfil no pudo cargarse',
  onError: (error) => reportError(error, { flujo: 'jefe-perfil' }),
});
const DetalleSupervision = withScreenBoundary(DetalleTecnicoScreen, {
  titulo: 'El detalle de supervisión no pudo cargarse',
  onError: (error) => reportError(error, { flujo: 'jefe-supervision-detalle' }),
});
const DetalleAislado = withScreenBoundary(TicketDetailScreen, {
  titulo: 'El detalle del ticket no pudo cargarse',
  onError: (error) => reportError(error, { flujo: 'jefe-detalle-ticket' }),
});

function titleFor(name: string) {
  if (name === 'Bandeja') return 'Supervisión';
  if (name === 'Perfil') return 'Mi perfil';
  if (name === 'DetalleTicket' || name === 'DetalleSupervision') return 'Detalle';
  if (name === 'CrearTicket') return 'Nueva solicitud';
  if (name === 'Alertas') return 'Alertas IA';
  return 'Dashboard';
}

function JefeWebInner({ activeName, setActiveName, profile, signOut }: { activeName: string; setActiveName: (n: string) => void; profile: ReturnType<typeof useAuth>['profile']; signOut: () => void }) {
  const navRef = React.useRef<NavigationProp<JefeStackParamList> | null>(null);
  const isActive = (id: string) => {
    if (id === 'dashboard') return activeName === 'Dashboard';
    if (id === 'supervision') return activeName === 'Bandeja' || activeName === 'DetalleSupervision';
    if (id === 'crear') return activeName === 'CrearTicket';
    if (id === 'alertas') return activeName === 'Alertas';
    return false;
  };
  const navigate = React.useCallback((name: keyof JefeStackParamList) => {
    if (activeName === name) return;
    const nav = navRef.current;
    if (!nav) return;
    if (name === 'Bandeja' && activeName === 'DetalleSupervision') {
      nav.dispatch(StackActions.popTo('Bandeja'));
      return;
    }
    if (name === 'Dashboard' && nav.getState().routes[0]?.name === name) {
      nav.dispatch(StackActions.popToTop());
      return;
    }
    nav.navigate(name as never);
  }, [activeName]);
  const ic = (a: boolean) => (a ? theme.colors.primaryDark : theme.colors.muted);
  const onPerfil = React.useCallback(() => {
    navigate('Perfil');
  }, [navigate]);
  const items = [
    { id: 'dashboard', label: 'Dashboard', active: isActive('dashboard'), onPress: () => navigate('Dashboard'), icon: <IconLayers size={14} color={ic(isActive('dashboard'))} /> },
    { id: 'supervision', label: 'Supervisión', active: isActive('supervision'), onPress: () => navigate('Bandeja'), icon: <IconTable size={14} color={ic(isActive('supervision'))} /> },
    { id: 'crear', label: 'Nueva solicitud', active: isActive('crear'), onPress: () => navigate('CrearTicket'), icon: <IconPlus size={14} color={ic(isActive('crear'))} /> },
    { id: 'alertas', label: 'Alertas IA', active: isActive('alertas'), onPress: () => navigate('Alertas'), icon: <IconTag size={14} color={ic(isActive('alertas'))} /> },
  ];

  return (
    <AppShell
      items={items}
      user={profile ? { name: (profile.full_name ?? profile.email ?? 'Jefe'), role: profile.rol, avatarUrl: profile.avatar_url } : undefined}
      onLogout={signOut}
      onUserPress={onPerfil}
      topTitle={titleFor(activeName)}
      headerAction={<NotificationBell client={supabase} onOpenTicket={(id: string) => navRef.current?.navigate('DetalleTicket', { id })} />}
    >
      <Stack.Navigator screenOptions={{ ...APP_HEADER_OPTIONS, headerShown: false }} initialRouteName="Dashboard">
        <Stack.Screen name="Dashboard" component={DashboardAislado} listeners={({ navigation }) => ({ focus: () => { navRef.current = navigation; setActiveName('Dashboard'); } })} />
        <Stack.Screen name="Bandeja" component={SupervisionAislada} listeners={({ navigation }) => ({ focus: () => { navRef.current = navigation; setActiveName('Bandeja'); } })} />
        <Stack.Screen name="CrearTicket" component={CrearTicketAislado} listeners={({ navigation }) => ({ focus: () => { navRef.current = navigation; setActiveName('CrearTicket'); } })} />
        <Stack.Screen name="Alertas" component={AlertasAisladas} listeners={({ navigation }) => ({ focus: () => { navRef.current = navigation; setActiveName('Alertas'); } })} />
        <Stack.Screen name="Perfil" component={PerfilAislado} listeners={({ navigation }) => ({ focus: () => { navRef.current = navigation; setActiveName('Perfil'); } })} />
        <Stack.Screen name="DetalleSupervision" component={DetalleSupervision} listeners={({ navigation }) => ({ focus: () => { navRef.current = navigation; setActiveName('DetalleSupervision'); } })} />
        <Stack.Screen name="DetalleTicket" component={DetalleAislado} listeners={({ navigation }) => ({ focus: () => { navRef.current = navigation; setActiveName('DetalleTicket'); } })} />
      </Stack.Navigator>
    </AppShell>
  );
}

export function JefeNavigator() {
  const [activeName, setActiveName] = React.useState('Dashboard');
  const { profile, signOut } = useAuth();
  if (Platform.OS !== 'web') {
    // mobile: Tabs simple no necesita sidebar
    return <JefeWebInner activeName={activeName} setActiveName={setActiveName} profile={profile} signOut={signOut} />;
  }
  return <JefeWebInner activeName={activeName} setActiveName={setActiveName} profile={profile} signOut={signOut} />;
}
