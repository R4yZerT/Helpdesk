// AdminNavigator móvil — Tabs: Admin · Dashboard · Mesas · Perfil
// Paridad con apps/web AdminNavigator; en móvil se usa tab bar nativa + campana RF-23.
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Pressable, Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { IconGrid, IconSettings, IconUser, theme, withScreenBoundary } from '@helpdesk/shared';
import { AdminUsuariosScreen } from './AdminUsuariosScreen';
import { AdminMesaTicketsScreen } from './AdminMesaTicketsScreen';
import { AdminMesasScreen } from './AdminMesasScreen';
import { AdminCategoriasScreen } from './AdminCategoriasScreen';
import { DetalleTecnicoScreen } from '../tecnico/DetalleTecnicoScreen';
import { DashboardScreen } from '../dashboard/DashboardScreen';
import { PerfilScreen } from '../perfil/PerfilScreen';
import { reportError } from '../../lib/sentry';
import { RequirePermission } from '../../components/RequirePermission';
import { screenOpts, tabOpts } from '../../navigation/nav-options';
import type { AdminStackParamList } from '../../navigation/types';

const Stack = createNativeStackNavigator<AdminStackParamList>();
const Tab = createBottomTabNavigator();

// H6 — cada pantalla aislada: si una rompe, el resto del navigator sigue vivo
const UsuariosAislada = withScreenBoundary(AdminUsuariosScreen, { titulo: 'Los usuarios no pudieron cargarse', onError: (e) => reportError(e, { flujo: 'admin-usuarios' }) });
const DashboardAislado = withScreenBoundary(DashboardScreen, { titulo: 'El dashboard no pudo cargarse', onError: (e) => reportError(e, { flujo: 'admin-dashboard' }) });
const MesaTicketsAislada = withScreenBoundary(AdminMesaTicketsScreen, { titulo: 'Los tickets no pudieron cargarse', onError: (e) => reportError(e, { flujo: 'admin-mesa-tickets' }) });
const MesasAislada = withScreenBoundary(AdminMesasScreen, { titulo: 'Las dependencias no pudieron cargarse', onError: (e) => reportError(e, { flujo: 'admin-mesas' }) });
const CategoriasAislada = withScreenBoundary(AdminCategoriasScreen, { titulo: 'Las categorías no pudieron cargarse', onError: (e) => reportError(e, { flujo: 'admin-categorias' }) });
const DetalleAislado = withScreenBoundary(DetalleTecnicoScreen, { titulo: 'El detalle no pudo cargarse', onError: (e) => reportError(e, { flujo: 'admin-detalle' }) });
const PerfilAislado = withScreenBoundary(PerfilScreen, { titulo: 'El perfil no pudo cargarse', onError: (e) => reportError(e, { flujo: 'admin-perfil' }) });

function AdminUsersHome({ navigation }: NativeStackScreenProps<AdminStackParamList, 'Usuarios'>) {
  const { profile } = useAuth();
  return (
    <View style={{ flex: 1 }}>
      {profile?.rol === 'administrador' && profile.mesa_id == null ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', backgroundColor: theme.colors.surface }}>
          {(['Mesas', 'Categorias'] as const).map(route => (
            <Pressable key={route} accessibilityRole="button" onPress={() => navigation.navigate(route)}
              style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' }}>
              <Text style={{ color: theme.colors.primaryDark, fontWeight: '600' }}>
                {route === 'Mesas' ? 'Dependencias' : 'Categorías'}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <UsuariosAislada />
    </View>
  );
}

function AdminMainStack() {
  return (
    <Stack.Navigator screenOptions={screenOpts}>
      <Stack.Screen name="Usuarios" options={{ title: 'Usuarios' }} component={AdminUsersHome} />
      <Stack.Screen name="MesaTickets" options={{ title: 'Tickets de mi dependencia' }} component={MesaTicketsAislada} />
      <Stack.Screen name="Mesas" options={{ title: 'Dependencias' }} component={MesasAislada} />
      <Stack.Screen name="Categorias" options={{ title: 'Categorías' }} component={CategoriasAislada} />
      <Stack.Screen name="DetalleTicket" options={{ title: 'Detalle' }} component={DetalleAislado} />
    </Stack.Navigator>
  );
}

export function AdminNavigator() {
  // RF-05 (Fase 3 A3): guard por permiso aunque el router ya filtre por rol —
  // profile:manage solo lo tiene administrador (defensa en profundidad).
  return (
    <RequirePermission permission="profile:manage">
      <Tab.Navigator screenOptions={tabOpts}>
        <Tab.Screen name="AdminMainTab" options={{ tabBarLabel: 'Admin', tabBarIcon: ({ color }) => <IconSettings size={16} color={color} /> }} component={AdminMainStack} />
        <Tab.Screen name="Dashboard" options={{ ...screenOpts, tabBarLabel: 'Dashboard', title: 'Dashboard', tabBarIcon: ({ color }) => <IconGrid size={16} color={color} /> }} component={DashboardAislado} />
        <Tab.Screen name="AdminMesasTab" options={{ ...screenOpts, tabBarLabel: 'Mesas', tabBarIcon: ({ color }) => <IconGrid size={16} color={color} />, headerShown: true, headerTitle: 'Tickets de mi dependencia' }} component={MesaTicketsAislada} />
        <Tab.Screen name="AdminPerfilTab" options={{ ...screenOpts, tabBarLabel: 'Perfil', tabBarIcon: ({ color }) => <IconUser size={16} color={color} />, headerShown: true, headerTitle: 'Mi perfil' }} component={PerfilAislado} />
      </Tab.Navigator>
    </RequirePermission>
  );
}
