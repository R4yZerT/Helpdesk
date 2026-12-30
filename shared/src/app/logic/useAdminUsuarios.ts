import { exportResult } from './export-result.js';
import { useCallback,useEffect,useRef,useState } from 'react';
import { describeUserChanges,explainUserError,formatRol,listMesas,listUsers,ROLES,setUserActivo,updateUser,validateCreateUser,validatePasswordSync,validateUpdateUser,type AdminUser,type CreateUserInput,type Mesa } from '../../index.js';
import { useAppServices,type ExportTable } from '../services.js';

const PAGE_SIZE = 20;

export function useAdminUsuarios() {
  const { supabase, reportError, profile, exports: tableExports } = useAppServices();
  const { csv: exportTableCsv, pdf: exportTablePdf, png: exportTablePng } = tableExports;

  const adminMesaId = (profile as unknown as { mesa_id?: number | null })?.mesa_id ?? (profile as unknown as { mesaId?: number | null })?.mesaId ?? null;
  const isGeneralAdmin = adminMesaId == null;
  const [q, setQ] = useState('');
  const [qDebounced, setQDebounced] = useState('');
  const [rol, setRol] = useState<(typeof ROLES)[number] | 'todos'>('todos');
  const [mesaId, setMesaId] = useState<number | 'todos'>('todos');
  const [activo, setActivo] = useState<boolean | 'todos'>('todos');
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modales
  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  const [form, setForm] = useState<CreateUserInput>({ fullName: '', cedula: '', email: '', password: '', rol: 'usuario', mesaId: null });
  const [formEdit, setFormEdit] = useState<{ fullName: string; cedula: string; email: string; rol: string; mesaId: number | null; activo: boolean; cambiarPass: boolean; password: string; passwordConfirm: string }>({ fullName: '', cedula: '', email: '', rol: 'usuario', mesaId: null, activo: true, cambiarPass: false, password: '', passwordConfirm: '' });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showCreatePass, setShowCreatePass] = useState(false);
  const [showEditPass, setShowEditPass] = useState(false);
  const [showEditConfirm, setShowEditConfirm] = useState(false);
  const [confirmEdit, setConfirmEdit] = useState(false);
  const [showCreateConfirm, setShowCreateConfirm] = useState(false);
  const [pendingEdit, setPendingEdit] = useState<Record<string, unknown> | null>(null);
  const [feedback, setFeedback] = useState<{ visible: boolean; variant: 'success' | 'error' | 'info'; title: string; message?: string } | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<AdminUser | null>(null);
  const [toggleLoading, setToggleLoading] = useState(false);
  const debRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debRef.current) clearTimeout(debRef.current);
    debRef.current = setTimeout(() => setQDebounced(q.trim()), 320);
    return () => { if (debRef.current) clearTimeout(debRef.current); };
  }, [q]);

  useEffect(() => {
    listMesas(supabase).then(setMesas).catch(() => {});
  }, []);

  const [revision, setRevision] = useState(0);
  const latestRequest = useRef(0);
  const fetchPage = useCallback(async (targetPage: number) => {
    const request = ++latestRequest.current;
    const first = targetPage === 0;
    if (first) setLoading(true); else setLoadingMore(true);
    setErrorMsg(null);
    try {
      const effectiveMesaId = isGeneralAdmin ? ((mesaId === 'todos' ? 'todos' : Number(mesaId)) as never) : (adminMesaId as never);
      const res = await listUsers(supabase, {
        search: qDebounced || undefined,
        rol: rol as never,
        mesaId: effectiveMesaId as never,
        activo: activo as never,
        page: targetPage + 1,
        pageSize: PAGE_SIZE,
      });
      if (request !== latestRequest.current) return;
      setTotal(res.count);
      setHasMore((targetPage + 1) * PAGE_SIZE < res.count);
      setPage(targetPage);
      setUsers((prev) => (first ? res.data : [...prev, ...res.data]));
    } catch (e) {
      if (request !== latestRequest.current) return;
      const msg = explainUserError(e);
      setErrorMsg(msg);
      reportError(e, { flujo: 'admin-usuarios-list' });
    } finally {
      if (request === latestRequest.current) {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    }
  }, [qDebounced, rol, mesaId, activo, adminMesaId, isGeneralAdmin]);

  useEffect(() => {
    void fetchPage(0);
    return () => { latestRequest.current++; };
  }, [fetchPage, revision]);

  const onRefresh = useCallback(() => { setRefreshing(true); fetchPage(0); }, [fetchPage]);
  const onEndReached = useCallback(() => {
    if (loadingMore || loading || !hasMore) return;
    fetchPage(page + 1);
  }, [loadingMore, loading, hasMore, page, fetchPage]);

  const hasActiveFilters = !!qDebounced || rol !== 'todos' || (isGeneralAdmin && mesaId !== 'todos') || activo !== 'todos';
  const clearFilters = () => { setQ(''); setRol('todos'); if (isGeneralAdmin) setMesaId('todos'); setActivo('todos'); };

  // Export: CSV/PNG/PDF desde la consulta filtrada (no solo la página visible ni screenshots)
  const fetchForExport = useCallback(async () => {
    const effectiveMesaId = isGeneralAdmin ? ((mesaId === 'todos' ? 'todos' : Number(mesaId)) as never) : (adminMesaId as never);
    const res = await listUsers(supabase, {
      search: qDebounced || undefined,
      rol: rol as never,
      mesaId: effectiveMesaId as never,
      activo: activo as never,
      page: 1,
      pageSize: 1000,
    });
    return res;
  }, [qDebounced, rol, mesaId, activo, adminMesaId, isGeneralAdmin]);

  const buildTable = useCallback((all: AdminUser[]): ExportTable => ({
    title: 'Usuarios',
    subtitle: hasActiveFilters ? 'Filtrado' : 'Sin filtros',
    header: ['nombre', 'cedula', 'correo', 'rol', 'dependencia', 'estado'],
    rows: all.map((u) => [u.fullName, u.cedula ?? '', u.email ?? '', formatRol(u.rol as never), u.mesaNombre ?? (u.mesaId ? String(u.mesaId) : ''), u.activo ? 'activo' : 'inactivo']),
  }), [hasActiveFilters]);

  const onExportCsv = useCallback(async () => {
    try {
      const result = await fetchForExport();
      const table = buildTable(result.data);
      const { count, ok } = await exportTableCsv('admin-usuarios', table);
      setFeedback({ visible: true, variant: ok ? 'success' : 'info', title: ok ? 'CSV listo' : 'CSV generado', message: exportResult(count, result.count) });
    } catch (e: unknown) { reportError(e, { flujo: 'admin-usuarios-export-csv' }); setFeedback({ visible: true, variant: 'error', title: 'Error al exportar CSV', message: explainUserError(e) }); }
  }, [fetchForExport, buildTable]);
  const onExportPng = useCallback(async () => {
    try {
      const result = await fetchForExport();
      const table = buildTable(result.data);
      const { count } = await exportTablePng('admin-usuarios', table);
      setFeedback({ visible: true, variant: 'success', title: 'PNG listo', message: exportResult(count, result.count) });
    } catch (e: unknown) { reportError(e, { flujo: 'admin-usuarios-export-png' }); setFeedback({ visible: true, variant: 'error', title: 'Error al exportar PNG', message: explainUserError(e) }); }
  }, [fetchForExport, buildTable]);
  const onExportPdf = useCallback(async () => {
    try {
      const result = await fetchForExport();
      const table = buildTable(result.data);
      const { count } = await exportTablePdf('admin-usuarios', table);
      setFeedback({ visible: true, variant: 'success', title: 'PDF listo', message: exportResult(count, result.count) });
    } catch (e: unknown) { reportError(e, { flujo: 'admin-usuarios-export-pdf' }); setFeedback({ visible: true, variant: 'error', title: 'Error al exportar PDF', message: explainUserError(e) }); }
  }, [fetchForExport, buildTable]);

  const toggleActivo = (u: AdminUser) => setConfirmToggle(u);
  const doToggleActivo = async () => {
    if (!confirmToggle) return;
    setToggleLoading(true);
    try {
      await setUserActivo(supabase, confirmToggle.id, !confirmToggle.activo);
      setRevision(n => n + 1);
      setFeedback({ visible: true, variant: 'success', title: confirmToggle.activo ? 'Usuario desactivado' : 'Usuario activado', message: `${confirmToggle.fullName} ahora está ${!confirmToggle.activo ? 'activo' : 'inactivo'}` });
      setConfirmToggle(null);
    } catch (e) {
      const msg = explainUserError(e);
      setErrorMsg(msg);
      setFeedback({ visible: true, variant: 'error', title: 'Error al cambiar estado', message: msg });
    } finally { setToggleLoading(false); }
  };

  const openEdit = (u: AdminUser) => {
    setEditUser(u);
    setFormEdit({ fullName: u.fullName, cedula: u.cedula ?? '', email: u.email || '', rol: u.rol, mesaId: u.mesaId, activo: u.activo, cambiarPass: false, password: '', passwordConfirm: '' });
    setFormError(null);
  };

  // Paso 1 editar: valida y abre modal de confirmación con resumen antes → después
  const requestEditConfirm = () => {
    if (!editUser) return;
    const errs: string[] = [];
    const baseErrs = validateUpdateUser({ fullName: formEdit.fullName, cedula: formEdit.cedula || undefined, email: formEdit.email || undefined, rol: formEdit.rol as never, mesaId: formEdit.mesaId as never });
    if (Object.keys(baseErrs).length) errs.push(Object.values(baseErrs).join(' · '));
    if (formEdit.cambiarPass) {
      if (!formEdit.password || !formEdit.passwordConfirm) errs.push('Contraseña y confirmación requeridas (vacías)');
      else if (formEdit.password !== formEdit.passwordConfirm) errs.push('Las contraseñas no coinciden (nueva ≠ repetición)');
      else {
        const v = validatePasswordSync(formEdit.password, { email: formEdit.email, nombre: formEdit.fullName, rol: formEdit.rol });
        if (!v.ok) errs.push(v.reasons.join(' · '));
      }
    }
    if (errs.length) {
      const msg = errs.join(' · ');
      setFormError(msg);
      setFeedback({ visible: true, variant: 'error', title: 'Datos inválidos', message: msg });
      return;
    }
    const payload: Record<string, unknown> = {};
    if (formEdit.fullName.trim() !== editUser.fullName) payload.fullName = formEdit.fullName.trim();
    if ((formEdit.cedula || '').trim() !== (editUser.cedula ?? '')) payload.cedula = formEdit.cedula.trim();
    if ((formEdit.email || '').trim().toLowerCase() !== (editUser.email || '').toLowerCase()) payload.email = formEdit.email.trim().toLowerCase();
    if (formEdit.rol !== editUser.rol) payload.rol = formEdit.rol as never;
    if (formEdit.mesaId !== editUser.mesaId) payload.mesaId = formEdit.mesaId;
    if (formEdit.activo !== editUser.activo) payload.activo = formEdit.activo;
    if (formEdit.cambiarPass) payload.password = formEdit.password;
    if (Object.keys(payload).length === 0) {
      setFeedback({ visible: true, variant: 'info', title: 'Sin cambios', message: 'No modificaste ningún dato del usuario.' });
      return;
    }
    setPendingEdit(payload);
    setConfirmEdit(true);
  };

  // Paso 2 editar: se ejecuta solo al confirmar en el modal
  const doSubmitEdit = async () => {
    if (!editUser || !pendingEdit) return;
    setSaving(true);
    setFormError(null);
    try {
      await updateUser(supabase, editUser.id, pendingEdit as never);
      setRevision(n => n + 1);
      setConfirmEdit(false);
      setPendingEdit(null);
      setEditUser(null);
      setFeedback({ visible: true, variant: 'success', title: 'Usuario actualizado', message: 'Los cambios se guardaron correctamente' });
    } catch (e) {
      const msg = explainUserError(e);
      setFormError(msg);
      setFeedback({ visible: true, variant: 'error', title: 'Error al actualizar', message: msg });
    } finally { setSaving(false); }
  };

  const editSummary = editUser
    ? describeUserChanges(editUser, formEdit, (id) => mesas.find((m) => m.id === id)?.nombre ?? `Mesa #${id}`)
        .map((l) => `• ${l.campo}: ${l.antes} → ${l.despues}`).join('\n')
    : '';

  // Paso 1 crear: valida y pide confirmación
  const requestCreateConfirm = () => {
    const errs = validateCreateUser(form);
    if (Object.keys(errs).length) {
      const msg = Object.values(errs).join(' · ');
      setFormError(msg);
      setFeedback({ visible: true, variant: 'error', title: 'Datos inválidos', message: msg });
      return;
    }
    setShowCreateConfirm(true);
  };

  // Paso 2 crear: se ejecuta solo al confirmar en el modal
  const doSubmitCreate = async () => {
    setSaving(true);
    setFormError(null);
    try {
      const { createUser } = await import('../../index.js');
      await createUser(supabase, { ...form, email: form.email.trim().toLowerCase(), cedula: form.cedula.trim() });
      setShowCreateConfirm(false);
      setCreateOpen(false);
      setForm({ fullName: '', cedula: '', email: '', password: '', rol: 'usuario', mesaId: null });
      setRevision(n => n + 1);
      setFeedback({ visible: true, variant: 'success', title: 'Usuario creado', message: 'El usuario fue creado correctamente' });
    } catch (e) {
      const msg = explainUserError(e);
      setFormError(msg);
      setFeedback({ visible: true, variant: 'error', title: 'Error al crear usuario', message: msg });
    } finally { setSaving(false); }
  };

  const createSummary = [
    `• Nombre: ${form.fullName.trim() || '—'}`,
    `• Cédula: ${form.cedula.trim() || '—'}`,
    `• Correo: ${form.email.trim().toLowerCase() || '—'}`,
    `• Rol: ${form.rol}`,
    `• Dependencia: ${form.mesaId === null ? 'Sin dependencia' : (mesas.find((m) => m.id === form.mesaId)?.nombre ?? `Mesa #${form.mesaId}`)}`,
  ].join('\n');


  return {
    isGeneralAdmin,
    q,
    setQ,
    rol,
    setRol,
    mesaId,
    setMesaId,
    activo,
    setActivo,
    mesas,
    users,
    total,
    loading,
    loadingMore,
    refreshing,
    errorMsg,
    createOpen,
    setCreateOpen,
    editUser,
    setEditUser,
    form,
    setForm,
    formEdit,
    setFormEdit,
    formError,
    setFormError,
    saving,
    showCreatePass,
    setShowCreatePass,
    showEditPass,
    setShowEditPass,
    showEditConfirm,
    setShowEditConfirm,
    confirmEdit,
    setConfirmEdit,
    showCreateConfirm,
    setShowCreateConfirm,
    setPendingEdit,
    feedback,
    setFeedback,
    confirmToggle,
    setConfirmToggle,
    toggleLoading,
    onRefresh,
    onEndReached,
    hasActiveFilters,
    clearFilters,
    onExportCsv,
    onExportPng,
    onExportPdf,
    toggleActivo,
    doToggleActivo,
    openEdit,
    requestEditConfirm,
    doSubmitEdit,
    editSummary,
    requestCreateConfirm,
    doSubmitCreate,
    createSummary,
  };
}
