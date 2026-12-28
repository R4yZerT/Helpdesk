// RF-16 — Indicadores del conjunto filtrado.
import { StyleSheet, View } from 'react-native';
import type { Kpis } from '../../dashboard.js';
import { KpiCard } from '../charts/KpiCard.js';

export function KpiRow({ kpis, isWide }: { kpis: Kpis; isWide: boolean }) {
  const overdue = kpis.slaVencidos ?? 0;
  const dueSoon = kpis.slaPorVencer ?? 0;
  const slaDetail = overdue && dueSoon ? `${overdue} vencidos · ${dueSoon} por vencer`
    : overdue ? 'Plazos vencidos' : dueSoon ? 'Plazos por vencer' : undefined;
  return (
    <View style={[s.grid, !isWide && s.compact]} testID="dashboard-kpis">
      <View style={s.pair}>
        <KpiCard label="Total de tickets" value={String(kpis.total)} testID="dashboard-total" />
        <KpiCard label="Tickets abiertos" value={String(kpis.abiertos)} />
      </View>
      <View style={s.pair}>
        <KpiCard label="SLA en riesgo" value={String(kpis.slaRiesgo)} delta={slaDetail}
          deltaTone={kpis.slaVencidos ? 'danger' : kpis.slaRiesgo ? 'warn' : undefined} />
        <KpiCard label="Resolución media" value={kpis.ttrHoras == null ? '—' : `${kpis.ttrHoras.toFixed(1)} h`} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', gap: 12 },
  compact: { flexDirection: 'column' },
  pair: { flex: 1, flexDirection: 'row', gap: 12, minWidth: 0 },
});
