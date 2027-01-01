import { useCallback,useEffect,useRef,useState } from 'react';
import {
  ADJUNTO_MAX_COUNT, fetchCategorias, fetchMesas, validateAdjunto, validateCreateTicket,
  type CreateTicketInput, type Mesa, type TicketCategoria,
} from '../../tickets.js';
import { predecirCategoria, type PrediccionCategoria } from '../../ia.js';
import { useFeedback } from '../../ui/useFeedback.js';
import { createTicketWithAttachments } from '../data/create-ticket.js';
import { useAppServices } from '../services.js';
import { ticketCategorySelection } from './ticket-category-selection.js';

export function useCreateTicket(onDone?: () => void) {
  const { supabase, reportError, createRequestId, pickDocuments } = useAppServices();
  const [categorias, setCategorias] = useState<TicketCategoria[]>([]);
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);
  const creationAttemptRef = useRef<{ key: string; confirmed: boolean } | null>(null);

  const [form, setForm] = useState<CreateTicketInput>({
    categoriaId: 0,
    asunto: '',
    descripcion: '',
    prioridad: 'media',
    mesaId: null,
  });
  const [errors, setErrors] = useState<Partial<Record<keyof CreateTicketInput, string>>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [sugerencia, setSugerencia] = useState<PrediccionCategoria | null>(null);
  const textoSugeridoRef = useRef<string | null>(null);
  const [iaLoading, setIaLoading] = useState(false);
  // Si el usuario elige dependencia/categoría manualmente, la IA no debe sobrescribir.
  const eleccionManualRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [adjuntos, setAdjuntos] = useState<{ name: string; size: number; type: string; file: Blob }[]>([]);
  const [adjuntoError, setAdjuntoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fb = useFeedback();

  const load = useCallback(async () => {
    setLoadingCats(true);
    try {
      const [cats, ms] = await Promise.all([fetchCategorias(supabase), fetchMesas(supabase)]);
      setCategorias(cats);
      setMesas(ms);
    } catch (e) {
      fb.show('Error', e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setLoadingCats(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // IA: analiza asunto+descripcion con debounce 800ms, min 20 chars.
  // BETO primero (micro-API), reglas locales como fallback. Solo auto-aplica si el
  // usuario aún no eligió dependencia/categoría; nunca sugiere técnico.
  useEffect(() => {
    if (!categorias.length || !mesas.length) return;
    const texto = `${form.asunto} ${form.descripcion}`.trim();
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (texto.length < 20) {
      setSugerencia(null);
      eleccionManualRef.current = false;
      setIaLoading(false);
      return;
    }
    setIaLoading(true);
    let cancelado = false;
    debounceRef.current = setTimeout(() => {
      void (async () => {
        const prediction = await predecirCategoria(texto, { categorias, mesas });
        const res = prediction?.mesaId == null ? null : prediction;
        if (cancelado) return;
        textoSugeridoRef.current = texto;
        setSugerencia(res);
        setIaLoading(false);
        if (res && !eleccionManualRef.current) {
          setForm(f => (f.categoriaId || f.mesaId != null)
            ? f
            : { ...f, categoriaId: res.categoriaId, prioridad: res.prioridad, mesaId: res.mesaId });
        }
      })();
    }, 800);
    return () => { cancelado = true; if (debounceRef.current) clearTimeout(debounceRef.current); };
    // Deps intencionales: solo re-evaluar IA al cambiar texto o catálogos (form/mesas completos causarían loops).
  }, [form.asunto, form.descripcion, categorias, mesas]);

  const humanizeError = (msg: string) => {
    if (/row-level security|violates.*policy|not.*authorized/i.test(msg)) return 'No autorizado — verifica tu sesión y permisos';
    if (/usuario_id requerido/i.test(msg)) return 'Sesión expirada — inicia sesión de nuevo';
    if (/mesa_id.*not-null|dependencia/i.test(msg)) return 'Selecciona una dependencia válida';
    return msg;
  };

  const resetTrasCrear = () => {
    creationAttemptRef.current = null;
    setForm({ categoriaId: 0, asunto: '', descripcion: '', prioridad: 'media', mesaId: null });
    setAdjuntos([]);
    setErrors({});
    setTouched({});
    setSugerencia(null);
    eleccionManualRef.current = false;
  };

  const onPickFiles = (files: FileList | null) => {
    if (!files) return;
    setAdjuntoError(null);
    const arr = Array.from(files);
    if (adjuntos.length + arr.length > ADJUNTO_MAX_COUNT) {
      setAdjuntoError(`Máximo ${ADJUNTO_MAX_COUNT} archivos`);
      return;
    }
    const next: typeof adjuntos = [...adjuntos];
    for (const f of arr) {
      const err = validateAdjunto({ name: f.name, size: f.size, type: f.type });
      if (err) { setAdjuntoError(`${f.name}: ${err}`); return; }
      next.push({ name: f.name, size: f.size, type: f.type || 'image/jpeg', file: f });
    }
    setAdjuntos(next);
  };

  // QA-C2 — picker nativo (iOS/Android): el <input type="file"> no existe en nativo.
  // Mismos tipos y topes que en web (RF-07); el Blob resultante sube igual a Storage.
  const onPickNative = async () => {
    try {
      setAdjuntoError(null);
      const files = await pickDocuments();
      if (!files.length) return;
      if (adjuntos.length + files.length > ADJUNTO_MAX_COUNT) {
        setAdjuntoError(`Máximo ${ADJUNTO_MAX_COUNT} archivos`);
        return;
      }
      const next = [...adjuntos];
      for (const file of files) {
        const err = validateAdjunto(file);
        if (err) { setAdjuntoError(`${file.name}: ${err}`); return; }
        next.push(file);
      }
      setAdjuntos(next);
    } catch (e) {
      setAdjuntoError(e instanceof Error ? e.message : 'No se pudo abrir el selector de archivos');
    }
  };

  const onSelectCategoria = (c: TicketCategoria) => {
    eleccionManualRef.current = true;
    setForm(f => ({ ...f, ...ticketCategorySelection(c, categorias, mesas) }));
  };

  const aplicarSugerencia = () => {
    if (!sugerencia) return;
    eleccionManualRef.current = true;
    setForm(f => ({
      ...f,
      categoriaId: sugerencia.categoriaId,
      prioridad: sugerencia.prioridad,
      mesaId: sugerencia.mesaId,
    }));
  };

  const onSubmit = async () => {
    if (submitInFlightRef.current || creationAttemptRef.current?.confirmed) return;
    setSubmitError(null);
    const errs = validateCreateTicket(form);
    setErrors(errs);
    setTouched({ categoriaId: true, asunto: true, descripcion: true, prioridad: true, mesaId: true });
    if (Object.keys(errs).length > 0) {
      return;
    }
    submitInFlightRef.current = true;
    setSubmitting(true);
    try {
      const attempt = creationAttemptRef.current ??= { key: createRequestId(), confirmed: false };
      const texto = `${form.asunto} ${form.descripcion}`.trim();
      const sugerenciaDelEnvio = textoSugeridoRef.current === texto ? sugerencia : null;
      const { ticket: res, failed: adjuntosFailed } = await createTicketWithAttachments(supabase, form, {
        idempotencyKey: attempt.key,
        sugerencia: sugerenciaDelEnvio,
        attachments: adjuntos,
        onCreated: () => { attempt.confirmed = true; },
        onAttachmentError: (error, name) => reportError(error, { flujo: 'crear-adjunto', archivo: name }),
      });
      if (adjuntosFailed.length) {
        const msg = `Ticket #${res.numero} creado, pero falló la subida de: ${adjuntosFailed.join(', ')}`;
        setAdjuntoError(msg);
        fb.show(adjuntosFailed.length === adjuntos.length ? 'Ticket creado — adjuntos fallaron' : 'Algunos adjuntos fallaron', msg, 'warning', { onConfirm: () => onDone?.() });
        return;
      }
      fb.show('Solicitud creada', `Ticket #${res.numero} creado correctamente`, 'success', { onConfirm: () => onDone?.() });
    } catch (e) {
      const msg = humanizeError(e instanceof Error ? e.message : String(e));
      reportError(e, { flujo: 'crear-ticket' });
      setSubmitError(msg);
      fb.show('Error al crear', msg, 'error');
    } finally {
      if (creationAttemptRef.current?.confirmed) resetTrasCrear();
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return {
    load, categorias, mesas, loadingCats, submitting, form, setForm, errors, touched, setTouched,
    sugerencia, iaLoading, submitError, adjuntos, setAdjuntos, adjuntoError, setAdjuntoError,
    fileInputRef, fb, onPickFiles, onPickNative, onSelectCategoria, aplicarSugerencia, onSubmit,
  };
}
