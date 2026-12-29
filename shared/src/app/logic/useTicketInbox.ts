import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { EstadoTicket, ListAssignedParams, ListMyTicketsResult, PrioridadTicket } from '../../index.js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useAppServices } from '../services.js';

const PAGE_SIZE = 20;
let channelSequence = 0;
const emptyResult: ListMyTicketsResult = { data: [], total: 0, hasMore: false, page: 0, pageSize: PAGE_SIZE };

export function useTicketInbox(
  name: string,
  list: (client: SupabaseClient, options: ListAssignedParams & { categoriaId?: number }) => Promise<ListMyTicketsResult>,
) {
  const { supabase, reportError } = useAppServices();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [estado, setEstado] = useState<EstadoTicket | ''>('');
  const [prioridad, setPrioridad] = useState<PrioridadTicket | ''>('');
  const [mesaId, setMesaId] = useState<number | ''>('');
  const [categoriaId, setCategoriaId] = useState<number | ''>('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [result, setResult] = useState(emptyResult);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const latestRequest = useRef(0);
  const pending = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(q.trim()), 350);
    return () => clearTimeout(timer);
  }, [q]);

  const fetchPage = useCallback(async (nextPage: number, refresh = false) => {
    const request = ++latestRequest.current;
    pending.current = true;
    setLoading(nextPage === 0 && !refresh);
    setRefreshing(refresh);
    setLoadingMore(nextPage > 0);
    setFailed(false);
    try {
      const response = await list(supabase, {
        desde: desde || undefined,
        hasta: hasta || undefined,
        estado: estado || undefined,
        prioridad: prioridad || undefined,
        mesaId: mesaId || undefined,
        categoriaId: categoriaId || undefined,
        q: query || undefined,
        page: nextPage,
        pageSize: PAGE_SIZE,
        onFallbackFulltext: ({ motivo }) => reportError(new Error(motivo), { flujo: `${name}-fallback-ft` }),
      });
      if (request !== latestRequest.current) return;
      setResult(previous => ({
        ...response,
        data: nextPage === 0 ? response.data : [...previous.data, ...response.data],
      }));
      setPage(nextPage);
    } catch (error) {
      if (request !== latestRequest.current) return;
      if (nextPage === 0 && !refresh) setResult(emptyResult);
      setFailed(true);
      reportError(error, { flujo: `${name}-list` });
    } finally {
      if (request === latestRequest.current) {
        pending.current = false;
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    }
  }, [supabase, list, name, estado, prioridad, mesaId, categoriaId, desde, hasta, query, reportError]);

  const reload = useRef(fetchPage);
  useFocusEffect(useCallback(() => {
    reload.current = fetchPage;
    void fetchPage(0);
    return () => { latestRequest.current++; };
  }, [fetchPage]));

  useEffect(() => {
    let active = true;
    const channel = supabase.channel(`${name}-${Date.now()}-${++channelSequence}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tickets' }, () => {
        if (active) void reload.current(0, true);
      })
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [name, supabase]);

  const clearSearch = () => {
    setQ('');
    setQuery('');
  };
  const clearFilters = () => {
    setEstado('');
    setPrioridad('');
    setMesaId('');
    setCategoriaId('');
    setDesde('');
    setHasta('');
  };
  const onRefresh = useCallback(() => { void reload.current(0, true); }, []);
  const onEndReached = () => {
    if (!pending.current && result.hasMore && !failed) void fetchPage(page + 1);
  };

  return {
    tickets: loading ? [] : result.data,
    total: loading || (failed && result.data.length === 0) ? null : result.total,
    q, setQ, estado, setEstado, prioridad, setPrioridad, clearSearch, clearFilters,
    mesaId, setMesaId, categoriaId, setCategoriaId, desde, setDesde, hasta, setHasta,
    hasCriteria: !!(query || estado || prioridad || mesaId || categoriaId || desde || hasta),
    loading, loadingMore, refreshing, failed, hasMore: result.hasMore, onRefresh, onEndReached,
  };
}
