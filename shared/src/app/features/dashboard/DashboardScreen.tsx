import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { AreaEvolucion, ChartsSection, EstadoPrioridadRow, FilterBar, HeatmapCarga, KpiRow, theme } from '../../../index.js';
import { useDashboard } from '../../logic/useDashboard.js';

export function DashboardScreen({ onOpenAlerts }: { onOpenAlerts?: () => void } = {}) {
  const isWide = useWindowDimensions().width >= 1024;
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const d = useDashboard(analysisOpen);
  const snapshot = d.snapshot;

  return (
    <View style={s.screen}>
      <ScrollView testID="dashboard-scroll" keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={d.refreshing} onRefresh={() => d.load('refresh')} tintColor={theme.colors.primary} />}
        contentContainerStyle={[s.container, isWide && s.wide]}>
        <FilterBar range={d.range} onRangeChange={d.setRange}
          mesaId={d.mesaId} onMesaChange={d.setMesaId} mesas={d.mesas} fixedMesaId={d.fixedMesaId}
          estado={d.estado} onEstadoChange={d.setEstado} prioridad={d.prioridad} onPrioridadChange={d.setPrioridad}
          categoriaId={d.categoriaId} onCategoriaChange={d.setCategoriaId} categorias={d.categorias}
          tecnicoId={d.tecnicoId} onTecnicoChange={d.setTecnicoId} tecnicos={d.tecnicos}
          customDesde={d.customDesde} customHasta={d.customHasta}
          onCustomDesdeChange={d.setCustomDesde} onCustomHastaChange={d.setCustomHasta}
          disabled={d.loading || d.loadFailed || !snapshot} onReset={d.reset}
          onExport={d.onExport} onExportPng={d.onExportPng} onExportPdf={d.onExportPdf} />
        {onOpenAlerts ? (
          <Pressable accessibilityRole="button" onPress={onOpenAlerts} style={s.button}><Text style={s.action}>Alertas IA</Text></Pressable>
        ) : null}
        {d.loading ? (
          <View style={s.feedback}>
            <ActivityIndicator color={theme.colors.primary} />
            <Text aria-live="polite" style={s.muted}>Cargando indicadores…</Text>
          </View>
        ) : d.loadFailed || !snapshot ? (
          <View style={s.feedback}>
            <Text accessibilityRole="alert" style={s.muted}>No se pudieron cargar los indicadores.</Text>
            <Pressable accessibilityRole="button" style={s.button} onPress={() => d.load()}><Text style={s.action}>Reintentar</Text></Pressable>
          </View>
        ) : (
          <View nativeID="dashboard-export-root" testID="dashboard-summary" style={s.content}>
            <KpiRow kpis={snapshot.kpis} isWide={isWide} />
            {snapshot.kpis.total === 0 ? <Text aria-live="polite" style={s.muted}>No hay tickets para los filtros seleccionados.</Text> : (
              <>
                <EstadoPrioridadRow porEstado={snapshot.porEstado} porPrioridad={snapshot.porPrioridad} isWide={isWide} />
                <AreaEvolucion data={snapshot.evolucion} />
              </>
            )}
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: analysisOpen }}
              onPress={() => setAnalysisOpen(!analysisOpen)} style={s.button}>
              <Text style={s.action}>Análisis y pronóstico</Text>
            </Pressable>
            {analysisOpen ? (
              <View style={s.content} testID="dashboard-analysis">
                {snapshot.carga.length ? <HeatmapCarga data={snapshot.carga} /> : null}
                {d.analysisLoading ? <Text aria-live="polite" style={s.muted}>Cargando análisis…</Text>
                : d.analysisFailed ? <Text accessibilityRole="alert" style={s.muted}>No se pudo cargar el análisis.</Text>
                : <ChartsSection picos={d.picos} picosResumen={d.picosResumen} patrones={d.patrones}
                    pronosticoML={d.fixedMesaId == null ? d.pronosticoML : undefined}
                    metricasIa={d.fixedMesaId == null ? d.metricasIa : undefined} />}
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
      {d.fb.modal}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.bg },
  container: { alignSelf: 'center', width: '100%', maxWidth: 1280, padding: 12, paddingBottom: 24, gap: 12 },
  wide: { paddingHorizontal: 24 },
  content: { gap: 12 },
  feedback: { alignItems: 'center', padding: 24, gap: 10 },
  button: { alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  action: { color: theme.colors.primaryDark, fontWeight: '700', fontSize: 13 },
  muted: { color: theme.colors.textSoft, fontSize: 13 },
});
