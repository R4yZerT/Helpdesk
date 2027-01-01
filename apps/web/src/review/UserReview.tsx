import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AppServicesProvider } from '@helpdesk/shared/dist/app/services.js';
import { LoginScreen } from '@helpdesk/shared/dist/app/features/auth/LoginScreen.js';
import { PerfilScreen } from '@helpdesk/shared/dist/app/features/perfil/PerfilScreen.js';
import { MisSolicitudesScreen } from '@helpdesk/shared/dist/app/features/tickets/MisSolicitudesScreen.js';
import { DetalleTecnicoScreen } from '@helpdesk/shared/dist/app/features/tecnico/DetalleTecnicoScreen.js';
import { TicketDetailScreen } from '@helpdesk/shared/dist/app/features/tickets/TicketDetailScreen.js';
import { BandejaTecnicoScreen } from '@helpdesk/shared/dist/app/features/tecnico/BandejaTecnicoScreen.js';
import { AdminMesaTicketsScreen } from '@helpdesk/shared/dist/app/features/admin/AdminMesaTicketsScreen.js';
import { CalendarDatePicker } from '@helpdesk/shared/dist/ui/CalendarDatePicker.js';
import { createFixture } from './TicketReview';

const Stack = createNativeStackNavigator<{
  MisSolicitudes: undefined;
  DetalleTicket: { id: string };
  CrearTicket: undefined;
}>();
type Screen = 'Acceso' | 'Perfil' | 'Bandeja' | 'Técnico' | 'Administrador' | 'Calendario';
const screens: Screen[] = ['Acceso', 'Perfil', 'Bandeja', 'Técnico', 'Administrador', 'Calendario'];

function InboxNavigator({ screen }: { screen: Screen }) {
  return <NavigationContainer><Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="MisSolicitudes" component={screen === 'Técnico' ? BandejaTecnicoScreen : screen === 'Administrador' ? AdminMesaTicketsScreen : MisSolicitudesScreen} />
    <Stack.Screen name="DetalleTicket" component={screen === 'Técnico' ? DetalleTecnicoScreen : TicketDetailScreen} />
    <Stack.Screen name="CrearTicket" component={MisSolicitudesScreen} />
  </Stack.Navigator></NavigationContainer>;
}

export default function UserReview() {
  const [screen, setScreen] = useState<Screen>(() => {
    const requested = typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('screen');
    return screens.includes(requested as Screen) ? requested as Screen : 'Acceso';
  });
  const [, refresh] = useState(0);
  const [date, setDate] = useState('');
  const services = useMemo(() => {
    const fixture = createFixture(screen === 'Técnico' ? 'tecnico' : 'usuario', true);
    fixture.profile = { ...fixture.profile, full_name: 'María Torres', email: 'maria@example.com',
      cedula: '100200300', telefono: '300 123 4567', mesa_id: 1, activo: true,
      rol: screen === 'Administrador' ? 'administrador' : screen === 'Técnico' ? 'tecnico' : 'usuario' };
    fixture.auth = {
      ...fixture.auth,
      loading: false, error: null,
      signIn: async (_id: string, password: string) => {
        throw new Error(password === 'conexion' ? 'No se pudo conectar. Inténtalo de nuevo.' : 'Invalid login credentials');
      },
      refreshProfile: async () => {
        if (fixture.fixtureProfile) Object.assign(fixture.profile, fixture.fixtureProfile);
        refresh(n => n + 1);
      },
    };
    return fixture;
  }, [screen]);
  return <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: 10, backgroundColor: '#0F172A' }}>
      <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>Revisión sintética</Text>
      {screens.map(item => <Pressable key={item} accessibilityRole="button"
        onPress={() => setScreen(item)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: screen === item ? '#0A5CB8' : '#334155' }}>
        <Text style={{ color: '#fff', fontSize: 13 }}>{item}</Text>
      </Pressable>)}
    </View>
    <AppServicesProvider services={services}>
      {screen === 'Acceso' ? <LoginScreen /> : screen === 'Perfil' ? <PerfilScreen /> : screen === 'Calendario' ? <View style={{ padding: 24 }}><CalendarDatePicker label="Fecha de creación" value={date} onChange={setDate} /></View>
        : <InboxNavigator key={screen} screen={screen} />}
    </AppServicesProvider>
  </View>;
}
