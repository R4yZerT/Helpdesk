import { StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme.js';

export function KpiCard({ label, value, delta, deltaTone, testID }: {
  label: string;
  value: string;
  delta?: string;
  deltaTone?: 'up' | 'down' | 'warn' | 'danger';
  testID?: string;
}) {
  return (
    <View style={s.card}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.value} testID={testID}>{value}</Text>
      {delta ? <Text style={[s.delta, deltaTone === 'warn' && s.warning, deltaTone === 'danger' && s.danger]}>{delta}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: { flex: 1, minWidth: 0, gap: 4, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
  label: { fontSize: 12, fontWeight: '700', color: theme.colors.textSoft },
  value: { fontSize: 24, fontWeight: '800', color: theme.colors.text },
  delta: { fontSize: 11, color: theme.colors.textSoft },
  warning: { color: theme.colors.warning },
  danger: { color: theme.colors.danger },
});
