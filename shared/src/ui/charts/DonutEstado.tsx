// Distribución por estado con leyenda de cantidades.
import { StyleSheet, Text, View } from 'react-native';
import { Circle, G, Svg } from 'react-native-svg';
import { ESTADO_LABELS } from '../../filters.js';
import { theme } from '../theme.js';
import { Card } from '../components.js';

const ESTADOS_ORDEN = ['abierto', 'en_proceso', 'programado', 'solucionado', 'cerrado', 'devuelto'] as const;
const COLORS: Record<string, string> = {
  abierto: theme.colors.primary,      // azul
  en_proceso: theme.colors.warning,   // ámbar
  programado: theme.colors.muted,
  solucionado: theme.colors.success,  // verde
  cerrado: theme.colors.text,         // navy
  devuelto: theme.colors.danger,      // rojo
};

// Geometría del anillo: exterior 96, interior 62 → trazo 17, radio medio 39.5
const SIZE = 96;
const STROKE = 17;
const RADIO = (SIZE - STROKE) / 2;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO;

export function DonutEstado({ data }: { data: { estado: string; count: number }[] }) {
  const byEstado = new Map(data.map((d) => [d.estado, d.count]));
  const filled = ESTADOS_ORDEN.map((e) => ({ estado: e, count: byEstado.get(e) ?? 0 }));
  const total = filled.reduce((a, b) => a + b.count, 0);

  // Segmentos acumulados: cada Circle dibuja su fracción con dashoffset
  let acc = 0;
  const segmentos: { estado: string; color: string; dash: string; offset: number }[] = [];
  for (const d of filled) {
    const frac = total > 0 ? d.count / total : 0;
    if (frac <= 0) continue;
    const color = COLORS[d.estado] ?? theme.colors.muted;
    const len = frac * CIRCUNFERENCIA;
    segmentos.push({
      estado: d.estado,
      color,
      dash: `${len.toFixed(2)} ${(CIRCUNFERENCIA - len).toFixed(2)}`,
      offset: -acc * CIRCUNFERENCIA,
    });
    acc += frac;
  }

  const resumen = filled.map(({ estado, count }) => `${ESTADO_LABELS[estado]}: ${count}`).join(', ');

  return (
    <Card style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={s.title}>Por estado</Text>
      <View style={s.donutRow}>
        <View style={s.donutOuter} accessible accessibilityRole="image" accessibilityLabel={resumen}>
          <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
            <G rotation="-90" origin={`${SIZE / 2}, ${SIZE / 2}`}>
              {segmentos.length === 0 ? (
                <Circle
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={RADIO}
                  fill="none"
                  stroke={theme.colors.border}
                  strokeWidth={STROKE}
                />
              ) : (
                segmentos.map((sg) => (
                  <Circle
                    key={sg.estado}
                    cx={SIZE / 2}
                    cy={SIZE / 2}
                    r={RADIO}
                    fill="none"
                    stroke={sg.color}
                    strokeWidth={STROKE}
                    strokeDasharray={sg.dash}
                    strokeDashoffset={sg.offset}
                  />
                ))
              )}
            </G>
          </Svg>
        </View>
        <View style={s.legend} aria-hidden>
          {filled.map(({ estado, count }) => (
            <View key={estado} style={s.legendRow}>
              <View style={[s.dot, { backgroundColor: COLORS[estado] }]} />
              <Text style={s.legendLabel}>{ESTADO_LABELS[estado]}</Text>
              <Text style={s.legendCount}>{count}</Text>
            </View>
          ))}
        </View>
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 13, fontWeight: '800', color: theme.colors.text },
  donutRow: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  donutOuter: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  legend: { flex: 1, minWidth: 0, gap: 6 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { fontSize: 11, fontWeight: '600', color: theme.colors.textSoft, textTransform: 'capitalize', flex: 1 },
  legendCount: { fontSize: 11, fontWeight: '800', color: theme.colors.text, minWidth: 20, textAlign: 'right' },
});
