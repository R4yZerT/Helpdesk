import { ActivityIndicator,RefreshControl,ScrollView,StyleSheet,Text,View,useWindowDimensions } from 'react-native';
import { CargaAlertasSection,ChartsSection,EstadoPrioridadRow,FilterBar,KpiRow,theme } from '../../../index.js';
import { useDashboard } from '../../logic/useDashboard.js';

export function DashboardScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
  const {
    fb, range, setRange, mesaIds, onToggleMesa, mesas, estado, setEstado, prioridad, setPrioridad,
    categoriaId, setCategoriaId, categorias, tecnicoId, setTecnicoId, tecnicos, customDesde,
    customHasta, setCustomDesde, setCustomHasta, onExport, onExportPng, onExportPdf, loading,
    refreshing, setRefreshing, load, kpis, porEstado, porPrioridad, evolucion, picos, picosResumen,
    pronosticoML, patrones, metricasIa, carga, alertas, generandoAlertas, onGenerarAlertas, onMarcarAlerta,
  } = useDashboard();

  if (loading) {
    return (
      <View style={s.loading}>
        <ActivityIndicator color={theme.colors.primary} />
        <Text style={s.loadingText}>Cargando tablero…</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <FilterBar
        range={range} onRangeChange={setRange}
        mesaIds={mesaIds} onToggleMesa={onToggleMesa} mesas={mesas}
        estado={estado} onEstadoChange={setEstado}
        prioridad={prioridad} onPrioridadChange={setPrioridad}
        categoriaId={categoriaId} onCategoriaChange={setCategoriaId} categorias={categorias}
        tecnicoId={tecnicoId} onTecnicoChange={setTecnicoId} tecnicos={tecnicos}
        customDesde={customDesde} customHasta={customHasta} onCustomDesdeChange={setCustomDesde} onCustomHastaChange={setCustomHasta}
        onExport={onExport}
        onExportPng={onExportPng}
        onExportPdf={onExportPdf}
      />
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={theme.colors.primary} />} contentContainerStyle={{ padding: 16 }} style={{ flex: 1 }}>
        <View nativeID="dashboard-export-root">
          <KpiRow kpis={kpis} isWide={isWide} />
          <EstadoPrioridadRow porEstado={porEstado} porPrioridad={porPrioridad} isWide={isWide} />
          <ChartsSection evolucion={evolucion} mesas={mesas} picos={picos} picosResumen={picosResumen} pronosticoML={pronosticoML} patrones={patrones} metricasIa={metricasIa} />
          <CargaAlertasSection carga={carga} alertas={alertas} generandoAlertas={generandoAlertas} onGenerarAlertas={onGenerarAlertas} onMarcarAlerta={onMarcarAlerta} />
        </View>
      </ScrollView>
      {fb.modal}
    </View>
  );
}

const s = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: theme.colors.bg },
  loadingText: { color: theme.colors.muted, fontSize: 12 },
  footerLink: { fontSize: 11, color: theme.colors.muted, textAlign: 'center', marginTop: 12, textDecorationLine: 'underline' },
});
