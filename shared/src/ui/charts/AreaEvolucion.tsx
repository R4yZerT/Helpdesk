import { StyleSheet, Text, View } from 'react-native';
import { Card } from '../components.js';
import { theme } from '../theme.js';

type Punto = { dia: string; mesaId: number; count: number };

export function AreaEvolucion({ data }: { data: Punto[] }) {
  const counts = new Map<string, number>();
  data.forEach(({ dia, count }) => counts.set(dia, (counts.get(dia) ?? 0) + count));
  const dates = [...counts.keys()].sort();
  const end = dates[dates.length - 1];
  const endTime = end ? Date.parse(end) : 0;
  const dayMs = 86_400_000;
  const startTime = end ? Math.max(Date.parse(dates[0]), endTime - 29 * dayMs) : 0;
  const days = end ? Array.from({ length: (endTime - startTime) / dayMs + 1 }, (_, index) => {
    const day = new Date(startTime + index * dayMs).toISOString().slice(0, 10);
    return [day, counts.get(day) ?? 0] as const;
  }) : [];
  const max = Math.max(1, ...days.map(([, count]) => count));

  return (
    <Card style={s.card}>
      <Text accessibilityRole="header" style={s.title}>Ingresos por día</Text>
      {days.length ? (
        <>
          <View style={s.chart}>
            {days.map(([day, count]) => (
              <View key={day} style={s.track} accessible accessibilityLabel={`${day}, ${count} tickets`}>
                {count ? <View style={[s.bar, { height: `${(count / max) * 100}%` }]} /> : null}
              </View>
            ))}
          </View>
          <View style={s.axis}>
            <Text style={s.note}>{days[0][0]}</Text>
            {days.length > 1 ? <Text style={s.note}>{days[days.length - 1][0]}</Text> : null}
          </View>
        </>
      ) : <Text style={s.note}>Sin ingresos en el periodo.</Text>}
    </Card>
  );
}

const s = StyleSheet.create({
  card: { gap: 10 },
  title: { fontSize: 13, fontWeight: '800', color: theme.colors.text },
  note: { fontSize: 12, color: theme.colors.muted },
  chart: { flexDirection: 'row', justifyContent: 'space-between', gap: 3, height: 104 },
  track: { flex: 1, maxWidth: 48, minWidth: 0, justifyContent: 'flex-end', backgroundColor: theme.colors.surfaceAlt, borderRadius: 6, overflow: 'hidden' },
  bar: { backgroundColor: theme.colors.primary, borderRadius: 6, minHeight: 2 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
});
