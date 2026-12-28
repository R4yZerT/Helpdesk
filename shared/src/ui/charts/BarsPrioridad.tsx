// Distribución por prioridad con barras y cantidades.
import { StyleSheet, Text, View } from 'react-native';
import { PRIORIDAD_LABELS } from '../../filters.js';
import { theme } from '../theme.js';
import { Card } from '../components.js';

export function BarsPrioridad({ data }: { data: { prioridad: string; count: number }[] }) {
  const PRIORIDADES_ORDEN = ['critica', 'alta', 'media', 'baja'] as const;
  const byPri = new Map(data.map((d) => [d.prioridad, d.count]));
  const filled = PRIORIDADES_ORDEN.map((k) => ({ prioridad: k, count: byPri.get(k) ?? 0 }));
  const total = filled.reduce((a, b) => a + b.count, 0);
  const colorMap: Record<string, string> = {
    critica: theme.colors.accent,
    alta: '#FB923C',
    media: theme.colors.primary,
    baja: theme.colors.borderStrong,
  };
  return (
    <Card style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={s.title}>Por prioridad</Text>
      {filled.map((d) => {
        const pct = total ? Math.round((d.count / total) * 100) : 0;
        return (
          <View key={d.prioridad} style={s.row}>
            <Text style={s.label}>{PRIORIDAD_LABELS[d.prioridad]}</Text>
            <View style={s.barBg}>
              <View style={[s.barFill, { width: `${pct}%`, backgroundColor: colorMap[d.prioridad] ?? theme.colors.muted }]} />
            </View>
            <Text style={s.count}>{d.count}</Text>
          </View>
        );
      })}
    </Card>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 13, fontWeight: '800', color: theme.colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: 11, fontWeight: '700', color: theme.colors.textSoft, textTransform: 'capitalize', width: 52 },
  barBg: { flex: 1, height: 10, backgroundColor: '#F1F5F9', borderRadius: 999, overflow: 'hidden' },
  barFill: { height: 10, borderRadius: 999 },
  count: { fontSize: 11, fontWeight: '800', color: theme.colors.text, minWidth: 22, textAlign: 'right' },
});
