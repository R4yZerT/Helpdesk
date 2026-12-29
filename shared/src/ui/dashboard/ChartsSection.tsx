// RF-16 — Sección de gráficas de evolución + predicciones + patrones
import { View } from 'react-native';
import { PrediccionPicos } from '../charts/PrediccionPicos.js';
import { PatronesCategoria } from '../charts/PatronesCategoria.js';
import { PrecisionIa } from '../charts/PrecisionIa.js';
import type { PronosticoDia, MetricaIaFuente, PicoPrediccion, PicosResumen, PatronCategoria } from '../../dashboard.js';


type Props = {
  picos: PicoPrediccion[];
  picosResumen: PicosResumen[];
  pronosticoML?: PronosticoDia[];
  patrones: PatronCategoria[];
  metricasIa?: MetricaIaFuente[];
};

export function ChartsSection({ picos, picosResumen, pronosticoML, patrones, metricasIa }: Props) {
  return (
    <View style={{ gap: 12 }}>
      <PrediccionPicos picos={picos} resumen={picosResumen} ml={pronosticoML} />
      <PatronesCategoria data={patrones} />
      {metricasIa ? <PrecisionIa data={metricasIa} /> : null}
    </View>
  );
}
