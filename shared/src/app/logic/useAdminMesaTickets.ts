import { exportResult } from './export-result.js';
import { useCallback,useEffect,useRef,useState } from 'react';
import { ejecutarBulk,fetchCategorias,fetchTecnicoNombres,formatEstado,formatPrioridad,listMyTickets,type BulkAccion,type BulkResultado,type EstadoTicket,type TicketCategoria,type PrioridadTicket,type Ticket } from '../../index.js';
import { useAppServices,type ExportTable } from '../services.js';
import { getErrorMessage } from './error-message.js';


type TecnicoOpt = { id: string; full_name: string | null; email: string | null };

export function useAdminMesaTickets() {
  const { supabase, reportError, profile, exports: tableExports } = useAppServices();
  const { csv: exportTableCsv, pdf: exportTablePdf, png: exportTablePng } = tableExports;

  const mesaId = (profile as unknown as { mesa_id?: number | null })?.mesa_id ?? (profile as unknown as { mesaId?: number | null })?.mesaId ?? null;
  const [q, setQ] = useState('');
  const [qDeb, setQDeb] = useState('');
  const debRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [tecnicoFilter, setTecnicoFilter] = useState<string | ''>('');
  const [asignacionFilter, setAsignacionFilter] = useState<string>('');
  const [prioridadFilter, setPrioridadFilter] = useState<string>('');
  const [estado, setEstado] = useState<EstadoTicket | ''>('');
  const [categoriaId, setCategoriaId] = useState<number | ''>('');
  const [categorias, setCategorias] = useState<TicketCategoria[]>([]);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [page, setPage] = useState(0);
  const requestRef = useRef(0);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string|null>(null);
  const [feedback, setFeedback] = useState<{visible:boolean; variant:'success'|'error'|'info'; title:string; message?:string}|null>(null);
  const [tecnicos, setTecnicos] = useState<TecnicoOpt[]>([]);
  const [tecnicoNombres, setTecnicoNombres] = useState<Record<string, string>>({});
  // H10 — prioridad en lote (solo admin: RLS rechaza a otros roles por ítem)
  const [modoBulk, setModoBulk] = useState(false);
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [ejecutandoBulk, setEjecutandoBulk] = useState(false);
  const [resultadoBulk, setResultadoBulk] = useState<BulkResultado | null>(null);

  const toggleSeleccion = useCallback((id: string) => {
    setSeleccion((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  useEffect(() => {
    if (debRef.current) clearTimeout(debRef.current);
    debRef.current = setTimeout(() => setQDeb(q.trim()), 700);
    return () => { if (debRef.current) clearTimeout(debRef.current); };
  }, [q]);

  useEffect(() => { void fetchCategorias(supabase as never).then(setCategorias).catch(() => {}); }, [supabase]);
  useEffect(() => { setPage(0); }, [qDeb, tecnicoFilter, asignacionFilter, prioridadFilter, estado, categoriaId, desde, hasta, mesaId]);

  const fetchTickets = useCallback(async () => {
    const request = ++requestRef.current;
  
  if (mesaId == null) { setTickets([]); setTotal(0); setLoading(false); return; }
    setLoading(true); setErrorMsg(null);
    try {
      let tecnicoIdParam: string | null | undefined = undefined;
      if (tecnicoFilter) {
        tecnicoIdParam = tecnicoFilter === '__unassigned' ? null : tecnicoFilter;
      } else if (asignacionFilter === 'asignadas') tecnicoIdParam = '__assigned';
      else if (asignacionFilter === 'no_asignadas') tecnicoIdParam = null;
      const res = await listMyTickets(supabase as never, { mesaId: mesaId as number, q: qDeb || undefined, tecnicoId: tecnicoIdParam, prioridad: (prioridadFilter as PrioridadTicket) || undefined, estado: estado || undefined, categoriaId: categoriaId || undefined, desde: desde || undefined, hasta: hasta || undefined, page, pageSize: 20 });
      if (request === requestRef.current) { setTickets(res.data); setTotal(res.total); }
    } catch (e) { if (request === requestRef.current) setErrorMsg(getErrorMessage(e)); } finally { if (request === requestRef.current) setLoading(false); }
  }, [supabase, mesaId, qDeb, tecnicoFilter, asignacionFilter, prioridadFilter, estado, categoriaId, desde, hasta, page]);

  useEffect(()=>{ fetchTickets(); }, [fetchTickets]);

  const onEjecutarBulk = useCallback(async (_accion: BulkAccion, args: { prioridad?: PrioridadTicket }) => {
    setEjecutandoBulk(true);
    try {
      const r = await ejecutarBulk(supabase as never, { ids: seleccion, operacion: 'prioridad', prioridad: args.prioridad });
      setResultadoBulk(r);
      setSeleccion([]);
      setFeedback({ visible: true, variant: r.fallos ? 'info' : 'success', title: `Lote: ${r.ok} ok, ${r.fallos} fallos`, message: r.items.filter((i) => !i.ok).slice(0, 3).map((i) => `${i.id.slice(0, 8)}: ${i.error}`).join(' · ') || undefined });
      fetchTickets();
    } catch (e) {
      reportError(e, { flujo: 'admin-bulk' });
      setFeedback({ visible: true, variant: 'error', title: 'Error en lote', message: getErrorMessage(e) });
    } finally {
      setEjecutandoBulk(false);
    }
  }, [seleccion, fetchTickets]);

  // cargar técnicos para filtro (solo misma dependencia del admin)
  useEffect(() => {
    if (mesaId == null) { setTecnicos([]); return; }
    (async () => {
      try {
        const { data } = await supabase.from('profiles').select('id,full_name,email').eq('mesa_id', mesaId).eq('rol', 'tecnico').eq('activo', true).order('full_name');
        const list = (data ?? []) as TecnicoOpt[];
        setTecnicos(list);
        // precarga mapa de nombres para no mostrar UID en filtros/tarjetas
        setTecnicoNombres((prev) => {
          const next = { ...prev };
          for (const t of list) next[t.id] = t.full_name ?? t.email ?? t.id;
          return next;
        });
      } catch { /* ignorado: no bloquea el flujo */ }
    })();
  }, [mesaId]);

  // Resolver nombres de técnicos asignados vía RPC segura (respeta RLS de profiles)
  useEffect(() => {
    const ids = tickets.map((t) => t.tecnicoAsignadoId).filter((x): x is string => !!x && !tecnicoNombres[x]);
    if (ids.length === 0) return;
    let alive = true;
    fetchTecnicoNombres(supabase as never, ids).then((map) => {
      if (alive && Object.keys(map).length > 0) setTecnicoNombres((prev) => ({ ...prev, ...map }));
    }).catch(() => {});
    return () => { alive = false; };
  }, [tickets]);

  // Exportación desde datos completos (no solo la página visible ni screenshots).
  // listMyTickets limita pageSize a 50 → se itera por páginas con los mismos filtros.
  const fetchForExport = useCallback(async () => {
    if (mesaId == null) return { all: [], nombres: tecnicoNombres };
    let tecnicoIdParam: string | null | undefined = undefined;
    if (tecnicoFilter) {
      tecnicoIdParam = tecnicoFilter === '__unassigned' ? null : tecnicoFilter;
    } else if (asignacionFilter === 'asignadas') tecnicoIdParam = '__assigned';
    else if (asignacionFilter === 'no_asignadas') tecnicoIdParam = null;
    const all: Ticket[] = [];
    let page = 0;
    for (;;) {
      const res = await listMyTickets(supabase as never, { mesaId: mesaId as number, q: qDeb || undefined, tecnicoId: tecnicoIdParam, prioridad: (prioridadFilter as PrioridadTicket) || undefined, estado: estado || undefined, categoriaId: categoriaId || undefined, desde: desde || undefined, hasta: hasta || undefined, page, pageSize: 50 });
      all.push(...res.data);
      if (!res.hasMore || res.data.length === 0) break;
      page += 1;
    }
    // Resolver nombres de técnicos que aún no están en el mapa (para no exportar UID)
    const missing = [...new Set(all.map((t) => t.tecnicoAsignadoId).filter((x): x is string => !!x && !tecnicoNombres[x]))];
    if (missing.length > 0) {
      try {
        const map = await fetchTecnicoNombres(supabase as never, missing);
        if (Object.keys(map).length > 0) setTecnicoNombres((prev) => ({ ...prev, ...map }));
        return { all, nombres: { ...tecnicoNombres, ...map } };
      } catch { /* ignorado: no bloquea el flujo */ }
    }
    return { all, nombres: tecnicoNombres };
  }, [supabase, mesaId, qDeb, tecnicoFilter, asignacionFilter, prioridadFilter, estado, categoriaId, desde, hasta, tecnicoNombres]);

  const buildTable = useCallback((all: Ticket[], nombres: Record<string, string>): ExportTable => ({
    title: 'Tickets de la dependencia',
    subtitle: `Mesa ${mesaId ?? '—'}`,
    header: ['numero', 'asunto', 'estado', 'prioridad', 'tecnico'],
    rows: all.map((t) => [String(t.numero), t.asunto.replace(/\r?\n/g, ' '), formatEstado(t.estado as never), formatPrioridad(t.prioridad as never), t.tecnicoAsignadoId ? (nombres[t.tecnicoAsignadoId] ?? 'Técnico asignado') : 'Sin asignar']),
  }), [mesaId]);

  const onExportCsv = useCallback(async () => {
    try {
      const { all, nombres } = await fetchForExport();
      const table = buildTable(all, nombres);
      const { count, ok } = await exportTableCsv('admin-mesa-tickets', table);
      setFeedback({ visible: true, variant: ok ? 'success' : 'info', title: ok ? 'CSV listo' : 'CSV generado', message: exportResult(count, table.rows.length) });
    } catch (e: unknown) { reportError(e, { flujo: 'admin-mesa-export-csv' }); setFeedback({ visible:true, variant:'error', title:'Error al exportar CSV', message:getErrorMessage(e) }); }
  }, [fetchForExport, buildTable]);
  const onExportPng = useCallback(async () => {
    try {
      const { all, nombres } = await fetchForExport();
      const table = buildTable(all, nombres);
      const { count } = await exportTablePng('admin-mesa-tickets', table);
      setFeedback({ visible:true, variant:'success', title:'PNG listo', message:exportResult(count, table.rows.length) });
    } catch (e: unknown) { reportError(e, { flujo: 'admin-mesa-export-png' }); setFeedback({ visible:true, variant:'error', title:'Error al exportar PNG', message:getErrorMessage(e) }); }
  }, [fetchForExport, buildTable]);
  const onExportPdf = useCallback(async () => {
    try {
      const { all, nombres } = await fetchForExport();
      const table = buildTable(all, nombres);
      const { count } = await exportTablePdf('admin-mesa-tickets', table);
      setFeedback({ visible:true, variant:'success', title:'PDF listo', message:exportResult(count, table.rows.length) });
    } catch (e: unknown) { reportError(e, { flujo: 'admin-mesa-export-pdf' }); setFeedback({ visible:true, variant:'error', title:'Error al exportar PDF', message:getErrorMessage(e) }); }
  }, [fetchForExport, buildTable]);
  // La asignación se hace desde el detalle del ticket, no desde esta lista

  return {
    mesaId, estado, setEstado, categoriaId, setCategoriaId, categorias, desde, setDesde, hasta, setHasta,
    total, page, setPage,
    clearSearch: () => { setQ(''); setQDeb(''); },
    clearFilters: () => { setEstado(''); setCategoriaId(''); setDesde(''); setHasta(''); setPrioridadFilter(''); setTecnicoFilter(''); setAsignacionFilter(''); },
    q,
    setQ,
    tecnicoFilter,
    setTecnicoFilter,
    asignacionFilter,
    setAsignacionFilter,
    prioridadFilter,
    setPrioridadFilter,
    tickets,
    loading,
    errorMsg,
    feedback,
    setFeedback,
    tecnicos,
    tecnicoNombres,
    modoBulk,
    setModoBulk,
    seleccion,
    setSeleccion,
    ejecutandoBulk,
    resultadoBulk,
    setResultadoBulk,
    toggleSeleccion,
    onEjecutarBulk,
    onExportCsv,
    onExportPng,
    onExportPdf,
  };
}
