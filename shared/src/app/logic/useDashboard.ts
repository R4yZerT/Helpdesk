import * as React from 'react';
import {
buildExportFilename,
ticketDateBounds,
fetchMesas,
fetchTicketsFiltrados,
getDashboardSnapshot,
getMetricasIaFeedback,
getPatronesCategoria,
getPicosPrediccion,getPicosResumen,getPronosticoSemanal,
isEstadoTicket,isPrioridadTicket,
ticketsToRows,toCsvWithMeta,
useFeedback,
type DashboardFilters,
type FilterRange,
type Mesa,
type MetricaIaFuente,
type PatronCategoria,
type PicoPrediccion,type PicosResumen,
type PronosticoDia,
} from '../../index.js';
import { useAppServices,type ExportTable } from '../services.js';

import { matchesDashboardMesa } from '../../dashboard-category.js';
import { exportResult } from './export-result.js';

const EXPORT_LIMIT = 2000;

let subscriptionSequence = 0;

export function useDashboard(analysisOpen: boolean) {
  const { supabase, profile, reportError, withPerformanceSpan, saveCsv, supportsDocumentExports, exports: tableExports } = useAppServices();
  const { pdf: exportTablePdf, png: exportTablePng } = tableExports;
  const fb = useFeedback();
  const [range, setRange] = React.useState<FilterRange>('30d');
  const [customDesde, setCustomDesde] = React.useState('');
  const [customHasta, setCustomHasta] = React.useState('');
  const fixedMesaId = profile?.mesa_id ?? null;
  const [mesaId, setMesaId] = React.useState<number | ''>('');
  const [mesas, setMesas] = React.useState<Mesa[]>([]);
  const [catalogo, setCategorias] = React.useState<{ id: number; nombre: string; dominio: string }[]>([]);
  const [tecnicos, setTecnicos] = React.useState<{ id: string; nombre: string }[]>([]);
  const [estado, setEstado] = React.useState('');
  const [prioridad, setPrioridad] = React.useState('');
  const [categoriaId, setCategoriaId] = React.useState<number | ''>('');
  const [tecnicoId, setTecnicoId] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [snapshot, setSnapshot] = React.useState<Awaited<ReturnType<typeof getDashboardSnapshot>> | null>(null);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const latestLoad = React.useRef(0);
  const [picos, setPicos] = React.useState<PicoPrediccion[]>([]);
  const [picosResumen, setPicosResumen] = React.useState<PicosResumen[]>([]);
  const [pronosticoML, setPronosticoML] = React.useState<PronosticoDia[]>([]);
  // Telemetría IA — precisión validada por fuente (vista metricas_ia_feedback)
  const [metricasIa, setMetricasIa] = React.useState<MetricaIaFuente[]>([]);
  const [patrones, setPatrones] = React.useState<PatronCategoria[]>([]);
  const [analysisLoading, setAnalysisLoading] = React.useState(false);
  const [analysisFailed, setAnalysisFailed] = React.useState(false);

  const filters: DashboardFilters = React.useMemo(() => {
    const f: DashboardFilters = {};
    const dependency = fixedMesaId ?? mesaId;
    if (dependency !== '') f.mesaIds = [dependency];
    if (categoriaId !== '') f.categoriaId = categoriaId;
    if (estado && isEstadoTicket(estado)) f.estado = estado;
    if (prioridad && isPrioridadTicket(prioridad)) f.prioridad = prioridad;
    if (tecnicoId) f.tecnicoId = tecnicoId;
    const now = new Date();
    if (range === 'hoy') f.desde = new Date(now.setHours(0, 0, 0, 0)).toISOString();
    else if (range === '7d') { const d = new Date(); d.setDate(d.getDate() - 7); f.desde = d.toISOString(); }
    else if (range === '30d') { const d = new Date(); d.setDate(d.getDate() - 30); f.desde = d.toISOString(); }
    else if (range === 'custom') {
      if (customDesde) f.desde = new Date(`${customDesde}T00:00:00`).toISOString();
      if (customHasta) f.hasta = new Date(`${customHasta}T23:59:59.999`).toISOString();
    }
    return f;
  }, [range, fixedMesaId, mesaId, categoriaId, estado, prioridad, tecnicoId, customDesde, customHasta]);

  const load = React.useCallback(async (mode: 'filter' | 'refresh' | 'realtime' = 'filter') => {
    const request = ++latestLoad.current;
    if (mode === 'filter') setLoading(true);
    if (mode === 'refresh') setRefreshing(true);
    try {
      const next = await withPerformanceSpan('Dashboard filtered load', 'dashboard.load',
        () => getDashboardSnapshot(supabase, filters), {
          filter_count: Object.keys(filters).length,
          has_date_range: Boolean(filters.desde || filters.hasta),
          has_operational_filter: Boolean(filters.estado || filters.prioridad || filters.tecnicoId),
        });
      if (request === latestLoad.current) {
        setSnapshot(next);
        setLoadFailed(false);
      }
    } catch (err) {
      if (request === latestLoad.current) setLoadFailed(true);
      reportError(err, { flujo: 'dashboard-load' });
    } finally {
      if (request === latestLoad.current) { setLoading(false); setRefreshing(false); }
    }
  }, [supabase, filters, reportError, withPerformanceSpan]);

  const reload = React.useRef(load);
  React.useEffect(() => {
    reload.current = load;
    void load();
    return () => { latestLoad.current++; };
  }, [load]);

  React.useEffect(() => {
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const channel = supabase.channel(`dashboard-tickets-${++subscriptionSequence}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tickets' }, () => {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => { void reload.current('realtime'); }, 600);
      }).subscribe();
    return () => { clearTimeout(refreshTimer); void supabase.removeChannel(channel); };
  }, [supabase]);

  React.useEffect(() => {
    if (!analysisOpen) return;
    let active = true;
    setAnalysisLoading(true);
    setAnalysisFailed(false);
    Promise.all([
      getPicosPrediccion(supabase, { ...filters, dias: 30 }),
      getPicosResumen(supabase, { ...filters, dias: 30 }),
      getPatronesCategoria(supabase, { ...filters, dias: 30 }),
    ]).then(([peaks, summary, patterns]) => {
      if (!active) return;
      setPicos(peaks); setPicosResumen(summary); setPatrones(patterns);
    }).catch((err) => {
      if (active) setAnalysisFailed(true);
      reportError(err, { flujo: 'dashboard-analysis' });
    }).finally(() => { if (active) setAnalysisLoading(false); });
    return () => { active = false; };
  }, [analysisOpen, filters, supabase, reportError]);

  React.useEffect(() => {
    fetchMesas(supabase).then(setMesas).catch((err) => reportError(err, { flujo: 'dashboard-mesas' }));
    type CategoriaRow = { id: number; subcategoria: string | null; dominio: string };
    type PerfilRow = { id: string; full_name: string | null };
    supabase.from('ticket_categories').select('id,subcategoria,dominio').eq('activa', true).order('subcategoria').then(({ data, error }) => {
      if (error) { reportError(error, { flujo: 'dashboard-categorias' }); return; }
      const rows = (data ?? []) as unknown as CategoriaRow[];
      setCategorias(rows.map((c) => ({ id: c.id, nombre: c.subcategoria ?? String(c.id), dominio: c.dominio })));
    });
    let profiles = supabase.from('profiles').select('id,full_name,rol').in('rol', ['tecnico', 'jefe']).eq('activo', true);
    if (fixedMesaId != null) profiles = profiles.eq('mesa_id', fixedMesaId);
    profiles.order('full_name').then(({ data, error }) => {
      if (error) { reportError(error, { flujo: 'dashboard-tecnicos' }); return; }
      const rows = (data ?? []) as unknown as PerfilRow[];
      setTecnicos(rows.map((u) => ({ id: u.id, nombre: u.full_name ?? 'Técnico sin nombre' })));
    });
  }, [supabase, fixedMesaId, reportError]);
  React.useEffect(() => {
    if (!analysisOpen || fixedMesaId != null) return;
    let active = true;
    void getPronosticoSemanal(supabase).then((forecast) => { if (active) setPronosticoML(forecast); })
      .catch((err) => reportError(err, { flujo: 'dashboard-forecast' }));
    void getMetricasIaFeedback(supabase).then((metrics) => { if (active) setMetricasIa(metrics); })
      .catch((err) => reportError(err, { flujo: 'dashboard-ia-metrics' }));
    return () => { active = false; };
  }, [analysisOpen, fixedMesaId, supabase, reportError]);

  const categorias = React.useMemo(() => {
    const selected = fixedMesaId ?? mesaId;
    if (selected === '' || !mesas.length) return catalogo;
    return catalogo.filter(c => matchesDashboardMesa(c.dominio, [selected], mesas));
  }, [catalogo, fixedMesaId, mesaId, mesas]);

  React.useEffect(() => {
    if (categoriaId !== '' && catalogo.length && !categorias.some(c => c.id === categoriaId)) {
      setCategoriaId('');
    }
  }, [categoriaId, catalogo, categorias]);

  const reset = () => {
    setRange('30d'); setMesaId(''); setEstado(''); setPrioridad(''); setCategoriaId('');
    setTecnicoId(''); setCustomDesde(''); setCustomHasta('');
  };
  const onExport = React.useCallback(async () => {
    try {
      const data = await fetchTicketsFiltrados(supabase, filters, EXPORT_LIMIT + 1);
      const mesaName = (id: number | null) => mesas.find((m) => m.id === id)?.nombre ?? String(id ?? '—');
      const categoriaName = (id: number) => categorias.find((c) => c.id === id)?.nombre ?? String(id);
      const tecnicoName = (id: string) => tecnicos.find((t) => t.id === id)?.nombre ?? id;
      const rows = ticketsToRows(data.slice(0, EXPORT_LIMIT), mesaName);
      const csv = toCsvWithMeta(rows, filters, { mesaName, categoriaName, tecnicoName });
      const ok = await saveCsv(buildExportFilename('dashboard', 'csv'), csv);
      if (ok) fb.show('CSV listo', exportResult(rows.length, data.length, false), data.length > rows.length ? 'warning' : 'success');
      else fb.show('Exportación no disponible', 'No se pudo guardar el CSV.', 'warning');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Error al exportar CSV';
      reportError(e, { flujo: 'dashboard-export-csv' });
      fb.show('Error al exportar', msg, 'error');
    }
  }, [filters, mesas, categorias, tecnicos]);
  // Tabla de datos filtrados para PNG/PDF basados en datos (fallback del screenshot)
  const fetchExportTable = React.useCallback(async () => {
    const data = await fetchTicketsFiltrados(supabase, filters, EXPORT_LIMIT + 1);
    const mesaName = (id: number | null) => mesas.find((m) => m.id === id)?.nombre ?? String(id ?? '—');
    const categoriaName = (id: number) => categorias.find((c) => c.id === id)?.nombre ?? String(id);
    const tecnicoName = (id: string) => tecnicos.find((t) => t.id === id)?.nombre ?? id;
    const rows = ticketsToRows(data.slice(0, EXPORT_LIMIT), mesaName);
    const table: ExportTable = {
      title: 'Tablero de tickets',
      subtitle: (await import('../../index.js')).formatFiltrosResumen(filters, { mesaName, categoriaName, tecnicoName }),
      header: ['numero', 'asunto', 'estado', 'prioridad', 'mesa', 'categoria', 'creado', 'actualizado'],
      rows: rows.map((r) => [r.numero, r.asunto, r.estado, r.prioridad, r.mesa, r.categoria, r.creado, r.actualizado]),
    };
    return { table, matching: data.length };
  }, [filters, mesas, categorias, tecnicos]);

  const onExportPng = React.useCallback(async () => {
    try {
      if (!supportsDocumentExports) { fb.show('No disponible', 'Exportar PNG solo disponible en web', 'warning'); return; }
      if (await tableExports.captureDashboard()) return;
      // Fallback basado en datos (nunca sale vacío)
      const { table, matching } = await fetchExportTable();
      const { count } = await exportTablePng('dashboard', table);
      fb.show('PNG listo', `Se exportó la tabla en lugar de la captura. ${exportResult(count, matching, matching <= EXPORT_LIMIT)}`, count < matching ? 'warning' : 'success');
    } catch (e: unknown) { reportError(e, { flujo: 'dashboard-export-png' }); fb.show('Error al exportar', 'Error al exportar PNG', 'error'); }
  }, [fb, filters, mesas, categorias, tecnicos]);
  const onExportPdf = React.useCallback(async () => {
    try {
      if (!supportsDocumentExports) { fb.show('No disponible', 'Exportar PDF solo disponible en web', 'warning'); return; }
      // PDF siempre desde datos (texto real, paginado): el screenshot de gráficas suele salir vacío
      const { table, matching } = await fetchExportTable();
      const { count } = await exportTablePdf('dashboard', table);
      fb.show('PDF listo', exportResult(count, matching, matching <= EXPORT_LIMIT), count < matching ? 'warning' : 'success');
    } catch (e: unknown) { reportError(e, { flujo: 'dashboard-export-pdf' }); fb.show('Error al exportar', 'Error al exportar PDF', 'error'); }
  }, [fb, filters, mesas, categorias, tecnicos]);
  return {
    fb, range, setRange, mesaId, setMesaId, fixedMesaId, mesas, estado, setEstado, prioridad, setPrioridad,
    categoriaId, setCategoriaId, categorias, tecnicoId, setTecnicoId, tecnicos, customDesde, customHasta,
    setCustomDesde, setCustomHasta, reset, onExport,
    onExportPng: supportsDocumentExports ? onExportPng : undefined,
    onExportPdf: supportsDocumentExports ? onExportPdf : undefined,
    loading, refreshing, load, loadFailed, snapshot, analysisLoading, analysisFailed,
    picos, picosResumen, pronosticoML, patrones, metricasIa,
  };
}
