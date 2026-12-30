import { exportResult } from './export-result.js';
import { useCallback,useEffect,useRef,useState } from 'react';
import { createMesa,listMesasPaginated,resolveSecretariaId,setMesaActiva,updateMesa,validateCreateMesa,validateUpdateMesa,type Mesa } from '../../index.js';
import { useAppServices,type ExportTable } from '../services.js';
import { getErrorMessage } from './error-message.js';

export const PAGE_SIZE = 10;

export function useAdminMesas() {
  const { supabase, reportError, profile, exports: tableExports } = useAppServices();
  const { csv: exportTableCsv, pdf: exportTablePdf, png: exportTablePng } = tableExports;

  // RF-30: el administrador ve todas las mesas (sin filtro por dependencia propia)
  const rol = (profile as unknown as { rol?: string } | null)?.rol ?? null;
  const mesaPropia = (profile as unknown as { mesa_id?: number | null; mesaId?: number | null })?.mesa_id ?? (profile as unknown as { mesaId?: number | null })?.mesaId ?? null;
  const secretariaId = resolveSecretariaId(rol, mesaPropia);
  const [q, setQ] = useState('');
  const [qDeb, setQDeb] = useState('');
  const [activa, setActiva] = useState<boolean | 'todos'>('todos');
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [editMesa, setEditMesa] = useState<Mesa | null>(null);
  const [nombreNew, setNombreNew] = useState('');
  const [nombreEdit, setNombreEdit] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ visible: boolean; variant: 'success' | 'error' | 'info'; title: string; message?: string } | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<Mesa | null>(null);
  const [equipoMesa, setEquipoMesa] = useState<Mesa | null>(null);
  const [toggleLoading, setToggleLoading] = useState(false);
  const debRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debRef.current) clearTimeout(debRef.current);
    debRef.current = setTimeout(() => setQDeb(q.trim()), 320);
    return () => { if (debRef.current) clearTimeout(debRef.current); };
  }, [q]);

  const [revision, setRevision] = useState(0);
  const latestRequest = useRef(0);
  const fetchPage = useCallback(async (targetPage: number, opts: { reset?: boolean } = {}) => {
    const request = ++latestRequest.current;
    const first = targetPage === 0;
    if (first) setLoading(true); else setLoadingMore(true);
    setErrorMsg(null);
    try {
      const res = await listMesasPaginated(supabase, {
        search: qDeb || undefined,
        activa: activa as never,
        page: targetPage + 1,
        pageSize: PAGE_SIZE,
        secretariaId: secretariaId ?? undefined,
      });
      if (request !== latestRequest.current) return;
      setTotal(res.count);
      setHasMore((targetPage + 1) * PAGE_SIZE < res.count);
      setPage(targetPage);
      setMesas((prev) => (opts.reset || first ? res.data : [...prev, ...res.data]));
    } catch (e) {
      if (request !== latestRequest.current) return;
      setErrorMsg(getErrorMessage(e));
    } finally {
      if (request === latestRequest.current) {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    }
  }, [qDeb, activa, secretariaId]);

  useEffect(() => {
    void fetchPage(0);
    return () => { latestRequest.current++; };
  }, [fetchPage, revision]);

  const onRefresh = useCallback(() => { setRefreshing(true); fetchPage(0); }, [fetchPage]);
  const onEndReached = useCallback(() => {
    if (loadingMore || loading || !hasMore) return;
    fetchPage(page + 1);
  }, [loadingMore, loading, hasMore, page, fetchPage]);

  const hasActiveFilters = !!qDeb || activa !== 'todos';
  const clearFilters = () => { setQ(''); setActiva('todos'); };
  // Exportación desde la consulta filtrada (no solo la página visible ni screenshots)
  const fetchForExport = useCallback(async () => {
    const res = await listMesasPaginated(supabase, {
      search: qDeb || undefined,
      activa: activa as never,
      page: 1,
      pageSize: 1000,
      secretariaId: secretariaId ?? undefined,
    });
    return res;
  }, [qDeb, activa, secretariaId]);

  const buildTable = useCallback((all: Mesa[]): ExportTable => ({
    title: 'Dependencias',
    subtitle: hasActiveFilters ? 'Filtrado' : 'Sin filtros',
    header: ['id', 'nombre', 'estado'],
    rows: all.map((m) => [String(m.id), m.nombre, m.activa ? 'activa' : 'inactiva']),
  }), [hasActiveFilters]);

  const onExportCsv = useCallback(async () => {
    try {
      const result = await fetchForExport();
      const table = buildTable(result.data);
      const { count, ok } = await exportTableCsv('admin-dependencias', table);
      setFeedback({ visible: true, variant: ok ? 'success' : 'info', title: ok ? 'CSV listo' : 'CSV generado', message: exportResult(count, result.count) });
    } catch (e: unknown) { reportError(e, { flujo: 'admin-mesas-export-csv' }); setFeedback({ visible: true, variant: 'error', title: 'Error al exportar CSV', message: getErrorMessage(e) }); }
  }, [fetchForExport, buildTable]);
  const onExportPng = useCallback(async () => {
    try {
      const result = await fetchForExport();
      const table = buildTable(result.data);
      const { count } = await exportTablePng('admin-dependencias', table);
      setFeedback({ visible: true, variant: 'success', title: 'PNG listo', message: exportResult(count, result.count) });
    } catch (e: unknown) { reportError(e, { flujo: 'admin-mesas-export-png' }); setFeedback({ visible: true, variant: 'error', title: 'Error al exportar PNG', message: getErrorMessage(e) }); }
  }, [fetchForExport, buildTable]);
  const onExportPdf = useCallback(async () => {
    try {
      const result = await fetchForExport();
      const table = buildTable(result.data);
      const { count } = await exportTablePdf('admin-dependencias', table);
      setFeedback({ visible: true, variant: 'success', title: 'PDF listo', message: exportResult(count, result.count) });
    } catch (e: unknown) { reportError(e, { flujo: 'admin-mesas-export-pdf' }); setFeedback({ visible: true, variant: 'error', title: 'Error al exportar PDF', message: getErrorMessage(e) }); }
  }, [fetchForExport, buildTable]);

  const toggleActiva = (m: Mesa) => setConfirmToggle(m);
  const doToggleActiva = async () => {
    if (!confirmToggle) return;
    setToggleLoading(true);
    try {
      const upd = await setMesaActiva(supabase, confirmToggle.id, !confirmToggle.activa);
      setRevision(n => n + 1);
      setFeedback({ visible: true, variant: 'success', title: confirmToggle.activa ? 'Mesa desactivada' : 'Mesa activada', message: upd.nombre });
      setConfirmToggle(null);
    } catch (e) {
      const msg = getErrorMessage(e);
      setErrorMsg(msg);
      setFeedback({ visible: true, variant: 'error', title: 'Error al cambiar estado', message: msg });
    } finally { setToggleLoading(false); }
  };

  const submitCreate = async () => {
    const errs = validateCreateMesa({ nombre: nombreNew });
    if (Object.keys(errs).length) { setFormError(Object.values(errs).join(' · ')); return; }
    setSaving(true); setFormError(null);
    try {
      const created = await createMesa(supabase, { nombre: nombreNew });
      setCreateOpen(false); setNombreNew('');
      setRevision(n => n + 1);
      setFeedback({ visible: true, variant: 'success', title: 'Mesa creada', message: created.nombre });
    } catch (e) { const msg = getErrorMessage(e); setFormError(msg); setFeedback({ visible: true, variant: 'error', title: 'Error al crear mesa', message: msg }); } finally { setSaving(false); }
  };

  const openEdit = (m: Mesa) => { setEditMesa(m); setNombreEdit(m.nombre); setFormError(null); };
  const submitEdit = async () => {
    if (!editMesa) return;
    const errs = validateUpdateMesa({ nombre: nombreEdit });
    if (Object.keys(errs).length) { setFormError(Object.values(errs).join(' · ')); return; }
    const trimmed = nombreEdit.trim();
    if (trimmed === editMesa.nombre) { setEditMesa(null); return; }
    setSaving(true); setFormError(null);
    try {
      const upd = await updateMesa(supabase, editMesa.id, { nombre: trimmed });
      setRevision(n => n + 1);
      setEditMesa(null);
      setFeedback({ visible: true, variant: 'success', title: 'Mesa actualizada', message: upd.nombre });
    } catch (e) { const msg = getErrorMessage(e); setFormError(msg); setFeedback({ visible: true, variant: 'error', title: 'Error al actualizar', message: msg }); } finally { setSaving(false); }
  };


  return {
    secretariaId,
    q,
    setQ,
    activa,
    setActiva,
    mesas,
    total,
    page,
    hasMore,
    loading,
    loadingMore,
    refreshing,
    errorMsg,
    createOpen,
    setCreateOpen,
    editMesa,
    setEditMesa,
    nombreNew,
    setNombreNew,
    nombreEdit,
    setNombreEdit,
    formError,
    setFormError,
    saving,
    feedback,
    setFeedback,
    confirmToggle,
    setConfirmToggle,
    equipoMesa,
    setEquipoMesa,
    toggleLoading,
    fetchPage,
    onRefresh,
    onEndReached,
    hasActiveFilters,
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
