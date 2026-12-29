import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AppServicesProvider } from '@helpdesk/shared/dist/app/services.js';
import { LoginScreen } from '@helpdesk/shared/dist/app/features/auth/LoginScreen.js';
import { PerfilScreen } from '@helpdesk/shared/dist/app/features/perfil/PerfilScreen.js';
import { MisSolicitudesScreen } from '@helpdesk/shared/dist/app/features/tickets/MisSolicitudesScreen.js';
import { TicketDetailScreen } from '@helpdesk/shared/dist/app/features/tickets/TicketDetailScreen.js';
import { createFixture } from './TicketReview';

const Stack = createNativeStackNavigator();
type Screen = 'Acceso' | 'Perfil' | 'Bandeja';

function InboxNavigator() {
  return <NavigationContainer><Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="MisSolicitudes" component={MisSolicitudesScreen as any} />
    <Stack.Screen name="DetalleTicket" component={TicketDetailScreen as any} />
    <Stack.Screen name="CrearTicket" component={MisSolicitudesScreen as any} />
  </Stack.Navigator></NavigationContainer>;
}

export default function UserReview() {
  const [screen, setScreen] = useState<Screen>(() => {
    const requested = typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('screen');
    return requested === 'Perfil' || requested === 'Bandeja' ? requested : 'Acceso';
  });
  const [, refresh] = useState(0);
  const services = useMemo(() => {
    const fixture = createFixture('usuario', true);
    fixture.profile = { ...fixture.profile, full_name: 'María Torres', email: 'maria@example.com',
      cedula: '100200300', telefono: '300 123 4567', mesa_id: 1, activo: true };
    fixture.auth = {
      loading: false, error: null,
      signIn: async (_id: string, password: string) => {
        throw new Error(password === 'conexion' ? 'No se pudo conectar. Inténtalo de nuevo.' : 'Invalid login credentials');
      },
      refreshProfile: async () => {
        if (fixture.fixtureProfile) Object.assign(fixture.profile, fixture.fixtureProfile);
        refresh(n => n + 1);
      },
    };
    fixture.pickImage = async () => null;
    return fixture;
  }, []);
  return <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: 10, backgroundColor: '#0F172A' }}>
      <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>Revisión sintética</Text>
      {(['Acceso', 'Perfil', 'Bandeja'] as const).map(item => <Pressable key={item} accessibilityRole="button"
        onPress={() => setScreen(item)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: screen === item ? '#0A5CB8' : '#334155' }}>
        <Text style={{ color: '#fff', fontSize: 13 }}>{item}</Text>
      </Pressable>)}
    </View>
    <AppServicesProvider services={services}>
      {screen === 'Acceso' ? <LoginScreen /> : screen === 'Perfil' ? <PerfilScreen /> : <InboxNavigator />}
    </AppServicesProvider>
  </View>;
}
