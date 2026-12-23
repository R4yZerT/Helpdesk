import { useCallback,useEffect,useState } from 'react';
import {
addComentario,cancelTicket,
fetchCategorias,
fetchMesas,
fetchTecnicoNombres,
formatEstado,
getTicketDetail,reassignTicket,
transitionTicket,updateTicket,
useFeedback,
validateComentario,validateUpdateTicket,
type TicketDetail,
} from '../../index.js';
import { useAppServices } from '../services.js';

export function useTicketDetail(id: string) {
  const { supabase, reportError, profile } = useAppServices();
  const fb = useFeedback();
  const canComment = !!profile && ['usuario', 'tecnico', 'jefe'].includes(profile.rol);
  const canInternal = !!profile && ['tecnico', 'jefe', 'administrador'].includes(profile.rol);
  const isSolicitante = profile?.rol === 'usuario';
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [interno, setInterno] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editAsunto, setEditAsunto] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [showTrans, setShowTrans] = useState(false);
  const [solucion, setSolucion] = useState('');
  const [transLoading, setTransLoading] = useState<string | null>(null);
  const [transError, setTransError] = useState<string | null>(null);
  const [showReassign, setShowReassign] = useState(false);
  const [reassignTecnico, setReassignTecnico] = useState('');
  const [reassignMesa, setReassignMesa] = useState('');
  const [reassignLoading, setReassignLoading] = useState(false);
  const [reassignError, setReassignError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'comentarios' | 'historial' | 'archivos'>('comentarios');
  const [mesaNombre, setMesaNombre] = useState<string>('');
  const [mesas, setMesas] = useState<Record<number, string>>({});
  const [categorias, setCategorias] = useState<Record<number, string>>({});
  const [tecnicoNombres, setTecnicoNombres] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const d = await getTicketDetail(supabase, id);
      setDetail(d);
      try {
        const ms = await fetchMesas(supabase);
        const m = ms.find((x) => x.id === d.ticket.mesaId);
        if (m) setMesaNombre(m.nombre);
        setMesas(Object.fromEntries(ms.map((x) => [x.id, x.nombre])));
      } catch (e) { reportError(e, { flujo: 'detalle-mesas' }); }
      try {
        const cats = await fetchCategorias(supabase);
        setCategorias(Object.fromEntries(cats.map((c) => [c.id, `${c.dominio} · ${c.subcategoria}`])));
      } catch (e) { reportError(e, { flujo: 'detalle-categorias' }); }
      try {
        const ids = [d.ticket.tecnicoAsignadoId, d.ticket.usuarioId, ...d.estados.flatMap((e) => [e.tecnicoDe, e.tecnicoPara, e.usuarioId])].filter((x): x is string => !!x);
        if (ids.length > 0) {
          const map = await fetchTecnicoNombres(supabase, ids);
          if (Object.keys(map).length > 0) setTecnicoNombres(map);
        }
      } catch (e) { reportError(e, { flujo: 'detalle-tecnicos' }); }
    } catch (e) {
      reportError(e, { flujo: 'detalle-load' });
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const ch = supabase
      .channel(`ticket-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tickets', filter: `id=eq.${id}` }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ticket_estados', filter: `ticket_id=eq.${id}` }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ticket_comentarios', filter: `ticket_id=eq.${id}` }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ticket_adjuntos', filter: `ticket_id=eq.${id}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id, load]);

  const onSend = async () => {
    const v = validateComentario(mensaje);
    if (v) { setSendError(v); return; }
    if (!canComment) { setSendError('No autorizado para comentar'); return; }
    if (interno && !canInternal) { setSendError('Solo técnico/jefe pueden marcar interno'); return; }
    setSending(true);
    setSendError(null);
    try {
      await addComentario(supabase, id, mensaje, { interno: canInternal ? interno : false });
      setMensaje('');
      setInterno(false);
      await load();
    } catch (e) {
      setSendError(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  };

  const startEdit = () => {
    if (!detail) return;
    setEditAsunto(detail.ticket.asunto);
    setEditDesc(detail.ticket.descripcion);
    setEditing(true);
    setEditError(null);
  };
  const onSaveEdit = async () => {
    const v = validateUpdateTicket({ asunto: editAsunto, descripcion: editDesc });
    if (Object.keys(v).length) { setEditError(Object.values(v)[0]!); return; }
    setEditSaving(true);
    setEditError(null);
    try {
      await updateTicket(supabase, id, { asunto: editAsunto, descripcion: editDesc });
      setEditing(false);
      await load();
    } catch (e) { setEditError(e instanceof Error ? e.message : String(e)); } finally { setEditSaving(false); }
  };
  const onCancelTicket = () => {
    fb.ask({
      title: 'Cancelar solicitud',
      message: '¿Seguro que quieres cerrar esta solicitud?',
      confirmText: 'Sí, cerrar',
      cancelText: 'No',
      onConfirm: async () => { try { await cancelTicket(supabase, id); await load(); } catch (e) { fb.show('Error', e instanceof Error ? e.message : String(e), 'error'); } },
    });
  };
  const onTransition = async (estado: string) => {
    const sol = isSolicitante ? (detail?.ticket.solucionAplicada ?? solucion) : solucion;
    if ((estado === 'solucionado' || estado === 'cerrado') && sol.trim().length < 5) {
      setTransError('Describe la solución aplicada (mín. 5 caracteres) — requerida para ' + formatEstado(estado as never));
      return;
    }
    setTransLoading(estado);
    setTransError(null);
    try {
      await transitionTicket(supabase, id, estado as any, { estadoEsperado: detail?.ticket.estado, solucionAplicada: detail?.ticket.estado === 'cerrado' ? undefined : sol || undefined, onError: (e) => reportError(e, { flujo: 'transicion-comentario' }) });
      setShowTrans(false);
      setSolucion('');
      await load();
    } catch (e) { setTransError(e instanceof Error ? e.message : String(e)); } finally { setTransLoading(null); }
  };
  const onReassign = async () => {
    setReassignLoading(true);
    setReassignError(null);
    try {
      const patch: any = {};
      if (reassignTecnico.trim()) patch.tecnicoId = reassignTecnico.trim() === 'null' ? null : reassignTecnico.trim();
      if (reassignMesa.trim()) patch.mesaId = reassignMesa.trim() === 'null' ? null : Number(reassignMesa.trim());
      if (!Object.keys(patch).length) { setReassignError('Ingresa técnico UUID o mesa ID'); return; }
      await reassignTicket(supabase, id, patch);
      setShowReassign(false);
      setReassignTecnico('');
      setReassignMesa('');
      await load();
    } catch (e) { setReassignError(e instanceof Error ? e.message : String(e)); } finally { setReassignLoading(false); }
  };

  return {
    supabase, profile, fb, canComment, canInternal, isSolicitante, detail, loading, error,
    mensaje, setMensaje, interno, setInterno, sending, sendError, editing, setEditing,
    editAsunto, setEditAsunto, editDesc, setEditDesc, editSaving, editError, showTrans,
    setShowTrans, solucion, setSolucion, transLoading, transError, showReassign,
    setShowReassign, reassignTecnico, setReassignTecnico, reassignMesa, setReassignMesa,
    reassignError, activeTab, setActiveTab, mesas, categorias, tecnicoNombres, load,
    onSend, startEdit, onSaveEdit, onCancelTicket, onTransition, onReassign,
  };
}
