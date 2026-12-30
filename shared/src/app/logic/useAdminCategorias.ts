import { exportResult } from './export-result.js';
import { useCallback,useEffect,useRef,useState } from 'react';
import { createCategoria,formatDominio,listCategoriasPaginated,setCategoriaActiva,updateCategoria,validateCreateCategoria,validateUpdateCategoria,type DominioCategoria,type TicketCategoria } from '../../index.js';
import { useAppServices,type ExportTable } from '../services.js';

const PAGE_SIZE = 10;

export function useAdminCategorias() {
  const { supabase, reportError, profile, exports: tableExports } = useAppServices();
  const { csv: exportTableCsv, pdf: exportTablePdf, png: exportTablePng } = tableExports;

  const adminMesaId = (profile as unknown as { mesa_id?: number | null })?.mesa_id ?? (profile as unknown as { mesaId?: number | null })?.mesaId ?? null;
  const isGeneralAdmin = adminMesaId == null;
  const dominioForMesa: DominioCategoria | null = (() => {
    if (isGeneralAdmin) return null;
    if (adminMesaId === 1) return 'tic';
    if (adminMesaId === 2) return 'comunicaciones';
    if (adminMesaId === 3) return 'infraestructura';
    if (adminMesaId === 4) return 'general';
    return null;
  })();
  const [q, setQ] = useState('');
  const [qDeb, setQDeb] = useState('');
  const [dominio, setDominio] = useState<DominioCategoria | 'todos'>('todos');
  const [activa, setActiva] = useState<boolean | 'todos'>('todos');
  const [rows, setRows] = useState<TicketCategoria[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [editRow, setEditRow] = useState<TicketCategoria | null>(null);
  const [formDominio, setFormDominio] = useState<DominioCategoria>('tic');
  const [formSub, setFormSub] = useState('');
  const [formOrden, setFormOrden] = useState('0');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ visible: boolean; variant: 'success' | 'error' | 'info'; title: string; message?: string } | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<TicketCategoria | null>(null);
  const [toggleLoading, setToggleLoading] = useState(false);
  const debRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debRef.current) clearTimeout(debRef.current);
    debRef.current = setTimeout(() => setQDeb(q.trim()), 320);
    return () => { if (debRef.current) clearTimeout(debRef.current); };
  }, [q]);

  const effectiveDominio = (isGeneralAdmin ? dominio : (dominioForMesa ?? 'tic')) as DominioCategoria | 'todos';
  const [revision, setRevision] = useState(0);
  const latestRequest = useRef(0);
  const fetchPage = useCallback(async (targetPage: number) => {
    const request = ++latestRequest.current;
    const first = targetPage === 0;
    if (first) setLoading(true); else setLoadingMore(true);
    setErrorMsg(null);
    try {
      const res = await listCategoriasPaginated(supabase, {
        search: qDeb || undefined,
        dominio: effectiveDominio as never,
        activa: activa as never,
        page: targetPage + 1,
        pageSize: PAGE_SIZE,
      });
      if (request !== latestRequest.current) return;
      setTotal(res.count);
      setHasMore((targetPage + 1) * PAGE_SIZE < res.count);
      setPage(targetPage);
      setRows((prev) => (first ? res.data : [...prev, ...res.data]));
    } catch (e) {
      if (request !== latestRequest.current) return;
      setErrorMsg(e instanceof Error ? e.message : String(e));
    } finally {
      if (request === latestRequest.current) {
        setLoading(false); setLoadingMore(false); setRefreshing(false);
      }
    }
  }, [qDeb, effectiveDominio, activa]);

  useEffect(() => {
    void fetchPage(0);
    return () => { latestRequest.current++; };
  }, [fetchPage, revision]);
  const onRefresh = useCallback(() => { setRefreshing(true); fetchPage(0); }, [fetchPage]);
  const onEndReached = useCallback(() => { if (loadingMore || loading || !hasMore) return; fetchPage(page + 1); }, [loadingMore, loading, hasMore, page, fetchPage]);
  const hasFilters = !!qDeb || effectiveDominio !== 'todos' || activa !== 'todos';
  const clearFilters = () => { setQ(''); if (isGeneralAdmin) setDominio('todos'); setActiva('todos'); };
  // Exportación desde la consulta filtrada (no solo la página visible ni screenshots)
  const fetchForExport = useCallback(async () => {
    const res = await listCategoriasPaginated(supabase, {
      search: qDeb || undefined,
      dominio: effectiveDominio as never,
      activa: activa as never,
      page: 1,
      pageSize: 1000,
    });
    return res;
  }, [qDeb, effectiveDominio, activa]);

  const buildTable = useCallback((all: TicketCategoria[]): ExportTable => ({
    title: 'Categorías',
    subtitle: hasFilters ? 'Filtrado' : 'Sin filtros',
    header: ['id', 'dominio', 'subcategoria', 'orden', 'estado'],
    rows: all.map((r) => [String(r.id), formatDominio(r.dominio as never), r.subcategoria, String(r.orden), r.activa ? 'activa' : 'inactiva']),
  }), [hasFilters]);

  const onExportCsv = useCallback(async () => {
    try {
      const result = await fetchForExport();
      const table = buildTable(result.data);
      const { count, ok } = await exportTableCsv('admin-categorias', table);
      setFeedback({ visible: true, variant: ok ? 'success' : 'info', title: ok ? 'CSV listo' : 'CSV generado', message: exportResult(count, result.count) });
    } catch (e: unknown) { reportError(e, { flujo: 'admin-categorias-export-csv' }); setFeedback({ visible: true, variant: 'error', title: 'Error al exportar CSV', message: e instanceof Error ? e.message : 'Error al exportar CSV' }); }
  }, [fetchForExport, buildTable]);
  const onExportPng = useCallback(async () => {
    try {
      const result = await fetchForExport();
      const table = buildTable(result.data);
      const { count } = await exportTablePng('admin-categorias', table);
      setFeedback({ visible: true, variant: 'success', title: 'PNG listo', message: exportResult(count, result.count) });
    } catch (e: unknown) { reportError(e, { flujo: 'admin-categorias-export-png' }); setFeedback({ visible: true, variant: 'error', title: 'Error al exportar PNG', message: e instanceof Error ? e.message : 'Error al exportar PNG' }); }
  }, [fetchForExport, buildTable]);
  const onExportPdf = useCallback(async () => {
    try {
      const result = await fetchForExport();
      const table = buildTable(result.data);
      const { count } = await exportTablePdf('admin-categorias', table);
      setFeedback({ visible: true, variant: 'success', title: 'PDF listo', message: exportResult(count, result.count) });
    } catch (e: unknown) { reportError(e, { flujo: 'admin-categorias-export-pdf' }); setFeedback({ visible: true, variant: 'error', title: 'Error al exportar PDF', message: e instanceof Error ? e.message : 'Error al exportar PDF' }); }
  }, [fetchForExport, buildTable]);

  const toggleActiva = (r: TicketCategoria) => setConfirmToggle(r);
  const doToggleActiva = async () => {
    if (!confirmToggle) return;
    setToggleLoading(true);
    try { const upd = await setCategoriaActiva(supabase, confirmToggle.id, !confirmToggle.activa); setRevision(n => n + 1); setFeedback({ visible: true, variant: 'success', title: confirmToggle.activa ? 'Categoría desactivada' : 'Categoría activada', message: upd.subcategoria }); setConfirmToggle(null); }
    catch (e) { const msg = e instanceof Error ? e.message : String(e); setErrorMsg(msg); setFeedback({ visible: true, variant: 'error', title: 'Error al cambiar estado', message: msg }); }
    finally { setToggleLoading(false); }
  };

  const submitCreate = async () => {
    const orden = formOrden.trim() ? Number(formOrden) : 0;
    const errs = validateCreateCategoria({ dominio: formDominio, subcategoria: formSub, orden });
    if (Object.keys(errs).length) { setFormError(Object.values(errs).join(' · ')); return; }
    setSaving(true); setFormError(null);
    try {
      const created = await createCategoria(supabase, { dominio: formDominio, subcategoria: formSub, orden });
      setCreateOpen(false); setFormSub(''); setFormOrden('0');
      setRevision(n => n + 1);
      setFeedback({ visible: true, variant: 'success', title: 'Categoría creada', message: created.subcategoria });
    } catch (e) { const msg = e instanceof Error ? e.message : String(e); setFormError(msg); setFeedback({ visible: true, variant: 'error', title: 'Error al crear categoría', message: msg }); } finally { setSaving(false); }
  };

  const openEdit = (r: TicketCategoria) => { setEditRow(r); setFormDominio(isGeneralAdmin ? (r.dominio as DominioCategoria) : (dominioForMesa ?? 'tic')); setFormSub(r.subcategoria); setFormOrden(String(r.orden)); setFormError(null); };
  const submitEdit = async () => {
    if (!editRow) return;
    const orden = formOrden.trim() ? Number(formOrden) : 0;
    const patch: Record<string, unknown> = {};
    if (formDominio !== editRow.dominio) patch.dominio = formDominio;
    if (formSub.trim() !== editRow.subcategoria) patch.subcategoria = formSub;
    if (orden !== editRow.orden) patch.orden = orden;
    if (!Object.keys(patch).length) { setEditRow(null); return; }
    const errs = validateUpdateCategoria(patch as never);
    if (Object.keys(errs).length) { setFormError(Object.values(errs).join(' · ')); return; }
    setSaving(true); setFormError(null);
    try {
      const upd = await updateCategoria(supabase, editRow.id, patch as never);
      setRevision(n => n + 1);
      setEditRow(null);
      setFeedback({ visible: true, variant: 'success', title: 'Categoría actualizada', message: upd.subcategoria });
    } catch (e) { const msg = e instanceof Error ? e.message : String(e); setFormError(msg); setFeedback({ visible: true, variant: 'error', title: 'Error al actualizar', message: msg }); } finally { setSaving(false); }
  };


  return {
    dominioForMesa,
    isGeneralAdmin,
    q,
    setQ,
    dominio,
    setDominio,
    activa,
    setActiva,
    rows,
    loading,
    loadingMore,
    refreshing,
    errorMsg,
    createOpen,
    setCreateOpen,
    editRow,
    setEditRow,
    formDominio,
    setFormDominio,
    formSub,
    setFormSub,
    formOrden,
    setFormOrden,
    formError,
    setFormError,
    saving,
    feedback,
    setFeedback,
    confirmToggle,
    setConfirmToggle,
    toggleLoading,
    onRefresh,
    onEndReached,
    hasFilters,
    clearFilters,
    onExportCsv,
    onExportPng,
    onExportPdf,
    toggleActiva,
    doToggleActiva,
    submitCreate,
    openEdit,
    submitEdit,
  };
}
