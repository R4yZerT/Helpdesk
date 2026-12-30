// Administración de usuarios (solo administrador)
// Contrato espejo de supabase/migrations/*_schema_inicial.sql y handle_new_user
import type { RolUsuario } from './types.js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Mesa } from './tickets.js';
import { ROLES, isRolUsuario } from './roles.js';
import { validatePasswordSync } from './password.js';

// Unificado a 'usuario' — la DB ya migró enum empleado->usuario (20260903135212)
// Se mantiene compatibilidad de lectura con 'empleado' legacy
export function mapRolToDb(rol: RolUsuario): string {
  return rol;
}

export function mapRolFromDb(dbRol: string): RolUsuario {
  if (dbRol === 'empleado') return 'usuario';
  return dbRol as RolUsuario;
}

// Entidad leída de public.profiles (con join mesa)
export type AdminUser = {
  id: string;
  fullName: string;
  email: string;
  cedula: string | null;
  rol: RolUsuario;
  mesaId: number | null;
  mesaNombre?: string | null;
  activo: boolean;
  creadoEn: string;
  actualizadoEn: string;
};

// Input creación
export type CreateUserInput = {
  fullName: string;
  email: string;
  cedula: string;
  password: string;
  rol: RolUsuario;
  mesaId: number | null;
};

export type UpdateUserInput = {
  fullName?: string;
  email?: string;
  cedula?: string;
  password?: string;
  rol?: RolUsuario;
  mesaId?: number | null;
  activo?: boolean;
};

export type CreateUserErrors = Partial<Record<keyof CreateUserInput, string>>;
export type UpdateUserErrors = Partial<Record<keyof UpdateUserInput, string>>;

function isEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}
function isCedula(v: string): boolean {
  return /^[0-9]{5,15}$/.test(v);
}

// Mensajes de validación: siempre indican campo + causa (vacío, longitud, caracteres, formato)
function errNombre(v: string): string | null {
  const n = v.trim();
  if (!n) return 'Nombre requerido (vacío)';
  if (n.length < 3) return `Nombre: mínimo 3 caracteres (recibido ${n.length})`;
  if (n.length > 80) return `Nombre: máximo 80 caracteres (recibido ${n.length})`;
  return null;
}

function errEmail(v: string): string | null {
  const m = v.trim();
  if (!m) return 'Correo requerido (vacío)';
  if (!isEmail(m)) return `Correo inválido: usa formato nombre@dominio.com (recibido "${m.slice(0, 40)}")`;
  return null;
}

function errCedula(v: string): string | null {
  const c = v.trim();
  if (!c) return 'Cédula requerida (vacía)';
  if (!/^[0-9]+$/.test(c)) return 'Cédula: solo dígitos 0-9 (sin letras, espacios ni puntos)';
  if (c.length < 5 || c.length > 15) return `Cédula: longitud 5-15 dígitos (recibido ${c.length})`;
  return null;
}

export function validateCreateUser(input: CreateUserInput): CreateUserErrors {
  const e: CreateUserErrors = {};
  const n = errNombre(input.fullName);
  if (n) e.fullName = n;
  const m = errEmail(input.email);
  if (m) e.email = m;
  const c = errCedula(input.cedula);
  if (c) e.cedula = c;
  if (!input.password) e.password = 'Contraseña requerida (vacía)';
  else {
    const v = validatePasswordSync(input.password, { email: input.email, nombre: input.fullName, rol: input.rol });
    if (!v.ok) e.password = v.reasons.join(' · ');
    else if (input.password.length > 64) e.password = `Contraseña: máximo 64 caracteres (recibido ${input.password.length})`;
  }
  if (!isRolUsuario(input.rol)) e.rol = `Rol inválido (recibido "${String(input.rol)}"; usa ${ROLES.join(', ')})`;
  if (input.mesaId !== null && (!Number.isInteger(input.mesaId) || input.mesaId <= 0)) e.mesaId = 'Dependencia inválida (ID debe ser entero mayor a 0)';
  return e;
}

export function validateUpdateUser(input: UpdateUserInput): UpdateUserErrors {
  const e: UpdateUserErrors = {};
  if (input.fullName !== undefined) {
    const r = errNombre(input.fullName);
    if (r) e.fullName = r;
  }
  if (input.email !== undefined) {
    const r = errEmail(input.email);
    if (r) e.email = r;
  }
  if (input.cedula !== undefined) {
    const r = errCedula(input.cedula);
    if (r) e.cedula = r;
  }
  if (input.password !== undefined) {
    const v = validatePasswordSync(input.password, { email: input.email, nombre: input.fullName, rol: input.rol });
    if (!v.ok) e.password = v.reasons[0] ?? 'Contraseña no cumple requisitos';
  }
  if (input.rol !== undefined && !isRolUsuario(input.rol)) e.rol = `Rol inválido (recibido "${String(input.rol)}"; usa ${ROLES.join(', ')})`;
  if (input.mesaId !== undefined && input.mesaId !== null && (!Number.isInteger(input.mesaId) || input.mesaId <= 0))
    e.mesaId = 'Dependencia inválida (ID debe ser entero mayor a 0)';
  return e;
}

// Explica cualquier error de operaciones de usuarios en español, siempre con la causa.
// Traduce códigos técnicos (PostgREST, RLS, red, Edge) a motivo accionable.
export function explainUserError(e: unknown): string {
  const raw = (() => {
    if (e instanceof Error && e.message?.trim()) return e.message.trim();
    if (typeof e === 'string' && e.trim()) return e.trim();
    if (e && typeof e === 'object') {
      const o = e as Record<string, unknown>;
      for (const k of ['message', 'error', 'msg', 'details']) {
        if (typeof o[k] === 'string' && (o[k] as string).trim()) return (o[k] as string).trim();
      }
      if (typeof o['code'] === 'string' && (o['code'] as string).trim()) return `Código ${(o['code'] as string).trim()}`;
    }
    return '';
  })();
  if (!raw) return 'Error desconocido: el servidor respondió vacío. Reintenta; si persiste, revisa tu conexión.';
  if (/c[eé]dula ya registrada/i.test(raw)) return 'Cédula ya registrada: otro usuario usa esa cédula. Verifica el número.';
  if (/correo ya registrado/i.test(raw)) return 'Correo ya registrado: otro usuario usa ese correo. Usa uno distinto.';
  if (/23505|duplicate key|unique constraint/i.test(raw)) {
    if (/cedula/i.test(raw)) return 'Cédula duplicada: ya existe un usuario con esa cédula (restricción de unicidad).';
    if (/email/i.test(raw)) return 'Correo duplicado: ya existe un usuario con ese correo (restricción de unicidad).';
    return `Dato duplicado: ya existe un registro con ese valor (restricción de unicidad). Detalle: ${raw}`;
  }
  if (/row-level|RLS|policy|42501|permission denied|not allowed|no autorizado|unauthorized|admin/i.test(raw) && /edge|function|despliega|service_role/i.test(raw))
    return raw; // mensajes propios ya explicativos (requiere Edge/despliegue)
  if (/row-level|RLS|policy|42501|permission denied|JWT|token|expired|401|403|unauthorized|forbidden/i.test(raw))
    return `Sin permiso o sesión vencida: tu rol no puede modificar este usuario o tu sesión expiró. Detalle: ${raw}`;
  if (/failed to send|network|fetch failed|load failed|timeout|offline|conexi/i.test(raw))
    return 'Sin conexión con el servidor: revisa tu red e intenta de nuevo.';
  if (/functionshttperror[^]*404|not found.*function|failed to send a request to the edge function/i.test(raw))
    return 'Función de administración no desplegada: despliega admin-create-user / admin-update-user con service_role.';
  if (/invalid input|22P02|22P01/i.test(raw)) return `Dato con formato inválido para la base de datos. Detalle: ${raw}`;
  return raw;
}

export type UserChangeLine = { campo: string; antes: string; despues: string };

// Resume cambios usuario para el modal de confirmación (antes → después por campo)
export function describeUserChanges(
  oldU: { fullName: string; cedula: string | null; email: string; rol: string; mesaId: number | null; activo: boolean },
  form: { fullName: string; cedula: string; email: string; rol: string; mesaId: number | null; activo: boolean; cambiarPass: boolean },
  mesaNombre?: (id: number | null) => string,
): UserChangeLine[] {
  const lines: UserChangeLine[] = [];
  const push = (campo: string, antes: string, despues: string) => { if (antes !== despues) lines.push({ campo, antes, despues }); };
  push('Nombre', oldU.fullName, form.fullName.trim());
  push('Cédula', oldU.cedula ?? '—', form.cedula.trim() || '—');
  push('Correo', oldU.email || '—', form.email.trim().toLowerCase() || '—');
  push('Rol', oldU.rol, form.rol);
  const mesaLabel = (id: number | null) => (id === null ? 'Sin dependencia' : (mesaNombre?.(id) ?? `Mesa #${id}`));
  push('Dependencia', mesaLabel(oldU.mesaId), mesaLabel(form.mesaId));
  push('Estado', oldU.activo ? 'Activo' : 'Inactivo', form.activo ? 'Activo' : 'Inactivo');
  if (form.cambiarPass) lines.push({ campo: 'Contraseña', antes: '••••••••', despues: 'Se actualizará' });
  return lines;
}

export function isCreateUserValid(i: CreateUserInput): boolean {
  return Object.keys(validateCreateUser(i)).length === 0;
}
export function isUpdateUserValid(i: UpdateUserInput): boolean {
  return Object.keys(validateUpdateUser(i)).length === 0;
}

// Filtros listado admin
export type ListUsersParams = {
  search?: string; // busca en full_name (ilike)
  rol?: RolUsuario | 'todos';
  mesaId?: number | 'todos';
  activo?: boolean | 'todos';
  page?: number; // 1-indexed
  pageSize?: number; // default 20
};

// --- Supabase wrappers (requieren RLS administrador) ---
// Nota: creación de auth user requiere service_role. Intentamos admin.createUser si el cliente tiene privilegios;
// si falla por permisos (anon), fallback: devuelve error claro para que la app use Edge Function / invite.

export async function listUsers(
  supabase: SupabaseClient,
  params: ListUsersParams = {},
): Promise<{ data: AdminUser[]; count: number }> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = supabase.from('profiles').select('id, full_name, email, cedula, rol, mesa_id, activo, creado_en, actualizado_en, mesas(nombre)', { count: 'exact' });

  if (params.search?.trim()) q = q.ilike('full_name', `%${params.search.trim()}%`);
  if (params.rol && params.rol !== 'todos') q = q.eq('rol', mapRolToDb(params.rol));
  if (params.mesaId && params.mesaId !== 'todos') q = q.eq('mesa_id', params.mesaId);
  if (typeof params.activo === 'boolean') q = q.eq('activo', params.activo);

  q = q.order('creado_en', { ascending: false }).order('id', { ascending: false }).range(from, to);

  const { data, error, count } = await q;
  if (error) throw error;
  const rows = (data ?? []) as unknown as Array<{
    id: string;
    full_name: string;
    email: string | null;
    cedula: string | null;
    rol: string;
    mesa_id: number | null;
    activo: boolean;
    creado_en: string;
    actualizado_en: string;
    mesas: { nombre: string } | null;
  }>;
  const mapped: AdminUser[] = rows.map((r) => ({
    id: r.id,
    fullName: r.full_name,
    email: r.email ?? '',
    cedula: r.cedula ?? null,
    rol: mapRolFromDb(r.rol),
    mesaId: r.mesa_id,
    mesaNombre: r.mesas?.nombre ?? null,
    activo: r.activo,
    creadoEn: r.creado_en,
    actualizadoEn: r.actualizado_en,
  }));
  return { data: mapped, count: count ?? mapped.length };
}

export async function getUserById(supabase: SupabaseClient, id: string): Promise<AdminUser | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, cedula, rol, mesa_id, activo, creado_en, actualizado_en, mesas(nombre)')
    .eq('id', id)
    .single();
  if (error) {
    if ((error as { code?: string }).code === 'PGRST116') return null;
    throw error;
  }
  const r = data as unknown as {
    id: string;
    full_name: string;
    email: string | null;
    cedula: string | null;
    rol: string;
    mesa_id: number | null;
    activo: boolean;
    creado_en: string;
    actualizado_en: string;
    mesas: { nombre: string } | null;
  };
  return {
    id: r.id,
    fullName: r.full_name,
    email: r.email ?? '',
    cedula: r.cedula ?? null,
    rol: mapRolFromDb(r.rol),
    mesaId: r.mesa_id,
    mesaNombre: r.mesas?.nombre ?? null,
    activo: r.activo,
    creadoEn: r.creado_en,
    actualizadoEn: r.actualizado_en,
  };
}

// Crear usuario: vía Edge Function admin-create-user (service_role).
// Fallback: intenta auth.admin.createUser si el cliente tiene service_role (local/dev).
export async function createUser(
  supabase: SupabaseClient,
  input: CreateUserInput,
): Promise<{ id: string }> {
  const errs = validateCreateUser(input);
  if (Object.keys(errs).length) {
    const msg = Object.entries(errs).map(([k, v]) => `${k}: ${v}`).join(' · ');
    throw new Error(msg);
  }

  const payload = {
    fullName: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    cedula: input.cedula.trim(),
    password: input.password,
    rol: input.rol,
    mesaId: input.mesaId,
  };

  // Intento 1: Edge Function (producción + local con service_role)
  try {
    const { data, error } = await supabase.functions.invoke('admin-create-user', { body: payload });
    // Respuesta exitosa con id incluso si error es null
    const d = (data ?? null) as { id?: string; error?: string; details?: unknown } | null;
    if (d?.id) return { id: d.id };
    if (d?.error) {
      const detailsStr = d.details ? `: ${typeof d.details === 'object' ? Object.entries(d.details as Record<string,string>).map(([k,v])=> `${k}: ${v}`).join(' · ') : String(d.details)}` : '';
      const full = `${d.error}${detailsStr}`;
      if (/cedula/i.test(full)) throw new Error('Cédula ya registrada');
      if (/email/i.test(full) && /registrado|duplicate|already/i.test(full)) throw new Error('Correo ya registrado');
      throw new Error(full);
    }
    if (error) {
      const raw = (error as unknown as { message?: string; context?: unknown }).message ?? String(error);
      // Intentar extraer body del contexto (FunctionsHttpError)
      const ctx = (error as unknown as { context?: { json?: () => Promise<unknown> } }).context;
      // Mensaje ya contiene posible detalle de red; solo propagar si es error de validación/duplicado
      if (/FunctionsHttpError/i.test(raw)) {
        // Edge devolvió 4xx: el body ya se intentó leer vía data; si llegamos aquí, falló parseo -> intentar lanzar raw
        // Si es 404/not found, caer a fallback
        if (/not found|Failed to send/i.test(raw)) {
          // caer a fallback
        } else {
          // extraer si el error contiene cedula/email en el mensaje envoltorio
          if (/cedula/i.test(raw)) throw new Error('Cédula ya registrada');
          if (/email.*registrado|already.*exists/i.test(raw)) throw new Error('Correo ya registrado');
          throw new Error(raw);
        }
      } else {
        if (/cedula/i.test(raw)) throw new Error('Cédula ya registrada');
        if (/email/i.test(raw) && /registrado|duplicate|already/i.test(raw)) throw new Error('Correo ya registrado');
        if (!/Failed to send a request to the Edge Function/i.test(raw)) throw new Error(raw);
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/Cédula ya registrada|Correo ya registrado|Validación|Solo administrador|Token inválido|Mínimo|Máximo|Contraseña|Email inválido|Cédula 5-15/i.test(msg)) throw e;
    // network / not-found -> intentar fallback
    if (/Failed to send|not found|FunctionsHttpError/i.test(msg)) {
      // caer a fallback silencioso
    } else {
      throw e;
    }
  }

  // Alternativa para clientes de servidor ya autorizados como service_role.
  const admin = supabase.auth.admin;
  if (admin?.createUser) {
    const { data, error } = await admin.createUser({
      email: payload.email,
      password: payload.password,
      email_confirm: false,
      user_metadata: { full_name: payload.fullName },
    });
    if (!error && data.user) {
      const id = data.user.id;
      const { error: profileError } = await supabase.from('profiles')
        .update({ rol: mapRolToDb(input.rol), cedula: payload.cedula, mesa_id: payload.mesaId })
        .eq('id', id)
        .select('id')
        .single();
      const confirmError = profileError
        ? null
        : (await admin.updateUserById(id, { email_confirm: true })).error;
      if (profileError || confirmError) {
        const { error: cleanupError } = await admin.deleteUser(id);
        if (cleanupError) throw new Error('Alta incompleta. Requiere limpieza administrativa.');
        throw profileError ?? confirmError;
      }
      return { id };
    }
    if (error && /not.*admin|service_role|unauthorized/i.test(error.message)) {
      throw new Error(`No autorizado para crear usuarios con anon key. Despliega Edge Function admin-create-user. Detalle: ${error.message}`);
    }
    if (error) throw new Error(error.message);
  }

  throw new Error('Crear usuario requiere Edge Function admin-create-user (service_role). Despliega con supabase functions deploy admin-create-user.');
}

export async function updateUser(
  supabase: SupabaseClient,
  id: string,
  patch: UpdateUserInput,
): Promise<void> {
  const errs = validateUpdateUser(patch);
  if (Object.keys(errs).length) {
    const msg = Object.entries(errs).map(([k, v]) => `${k}: ${v}`).join(' · ');
    throw new Error(msg);
  }
  // Si cambia email, cedula, password o nombre, intentar vía Edge Function admin-update-user / auth.admin
  // (el nombre además se espeja en auth.users.user_metadata, que es lo que muestra Authentication → Users)
  if (patch.email !== undefined || patch.cedula !== undefined || patch.password !== undefined || patch.fullName !== undefined) {
    const authPatch: Record<string, string> = {};
    if (patch.email !== undefined) authPatch.email = patch.email.trim().toLowerCase();
    if (patch.cedula !== undefined) authPatch.cedula = patch.cedula.trim();
    if (patch.password !== undefined) authPatch.password = patch.password;
    const edgeBody: Record<string, string> = { id, ...authPatch };
    if (patch.fullName !== undefined) edgeBody.fullName = patch.fullName.trim();
    // Intento Edge Function (service_role)
    try {
      const { data, error } = await supabase.functions.invoke('admin-update-user', { body: edgeBody });
      const d = (data ?? null) as { error?: string; details?: unknown } | null;
      if (d?.error) {
        const detailsStr = (d as unknown as { details?: unknown }).details ? `: ${typeof (d as unknown as { details?: unknown }).details === 'object' ? JSON.stringify((d as unknown as { details: unknown }).details) : String((d as unknown as { details: unknown }).details)}` : '';
        const full = `${d.error}${detailsStr}`;
        if (/cedula/i.test(full)) throw new Error('Cédula ya registrada');
        if (/email/i.test(full) && /registrado|duplicate|already/i.test(full)) throw new Error('Correo ya registrado');
        throw new Error(full);
      }
      if (error) {
        const raw = (error as unknown as { message?: string }).message ?? String(error);
        if (/FunctionsHttpError/i.test(raw)) {
          if (/not found|Failed to send/i.test(raw)) {
            // fallback a auth.admin
            const adminAny = (supabase.auth as unknown as { admin?: { updateUserById: (uid: string, p: unknown) => Promise<{ error: { message: string } | null }> } }).admin;
            if (adminAny?.updateUserById) {
              const { error: admErr } = await adminAny.updateUserById(id, authPatch);
              if (admErr) {
                if (/cedula/i.test(admErr.message)) throw new Error('Cédula ya registrada');
                if (/duplicate|already/i.test(admErr.message) && /email/i.test(admErr.message)) throw new Error('Correo ya registrado');
                throw new Error(admErr.message);
              }
            }
          } else {
            if (/cedula/i.test(raw)) throw new Error('Cédula ya registrada');
            if (/email.*registrado|already.*exists/i.test(raw)) throw new Error('Correo ya registrado');
            throw new Error(raw);
          }
        } else {
          throw new Error(raw);
        }
      } else if (!d) {
        // error null pero data null -> intentar fallback si existe admin
        const adminAny = (supabase.auth as unknown as { admin?: { updateUserById: (uid: string, p: unknown) => Promise<{ error: { message: string } | null }> } }).admin;
        if (adminAny?.updateUserById && /Failed to send|not found/i.test(String(error ?? ''))) {
          const { error: admErr } = await adminAny.updateUserById(id, authPatch);
          if (admErr) throw new Error(admErr.message);
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/Cédula ya registrada|Correo ya registrado|Contraseña|Email inválido|Cédula 5-15|Mínimo|Máximo/i.test(msg)) throw e;
      // Si falla Edge/auth pero solo era email/password/cedula, propagar; si hay además cambios de profile, continuar con profile update
      if (patch.fullName === undefined && patch.rol === undefined && patch.mesaId === undefined && patch.activo === undefined) throw e;
      // Caso mixto: continuar con la actualización de profile.
      // Si no hay cambios de profile, el error ya se propagó arriba.
    }
  }
  const payload: Record<string, unknown> = {};
  if (patch.fullName !== undefined) payload.full_name = patch.fullName.trim();
  if (patch.email !== undefined) payload.email = patch.email.trim().toLowerCase();
  if (patch.cedula !== undefined) payload.cedula = patch.cedula.trim();
  if (patch.rol !== undefined) payload.rol = mapRolToDb(patch.rol);
  if (patch.mesaId !== undefined) payload.mesa_id = patch.mesaId;
  if (patch.activo !== undefined) payload.activo = patch.activo;
  // Si solo era cambio de auth (email/password) sin campos de profile, no hacer update vacío
  if (Object.keys(payload).length === 0) return;
  payload.actualizado_en = new Date().toISOString();
  const { error } = await supabase.from('profiles').update(payload).eq('id', id);
  if (error) {
    const m = error.message ?? String(error);
    if (/duplicate|unique/i.test(m) && /cedula/i.test(m)) throw new Error('Cédula ya registrada');
    if (/duplicate|unique/i.test(m) && /email/i.test(m)) throw new Error('Correo ya registrado');
    throw error;
  }
  // Verificación de lectura: PostgREST no falla si RLS deja 0 filas afectadas.
  // Releer evita el falso "guardado correcto" (UI bien, BD sin cambio).
  const { data: check, error: checkErr } = await supabase
    .from('profiles')
    .select('full_name, email, cedula, rol, mesa_id, activo')
    .eq('id', id)
    .single();
  if (checkErr) throw checkErr;
  const c = check as unknown as { full_name: string; email: string | null; cedula: string | null; rol: string; mesa_id: number | null; activo: boolean };
  const noPersistidos: string[] = [];
  if (payload.full_name !== undefined && c.full_name !== payload.full_name) noPersistidos.push('nombre');
  if (payload.email !== undefined && (c.email ?? '').toLowerCase() !== String(payload.email).toLowerCase()) noPersistidos.push('correo');
  if (payload.cedula !== undefined && (c.cedula ?? '') !== payload.cedula) noPersistidos.push('cédula');
  if (payload.rol !== undefined && c.rol !== payload.rol) noPersistidos.push('rol');
  if (payload.mesa_id !== undefined && c.mesa_id !== payload.mesa_id) noPersistidos.push('dependencia');
  if (payload.activo !== undefined && c.activo !== payload.activo) noPersistidos.push('estado');
  if (noPersistidos.length) {
    throw new Error(`El cambio no quedó guardado en la base de datos (sin persistir: ${noPersistidos.join(', ')}). Causa probable: sin permiso de escritura (RLS) o sesión sin rol administrador.`);
  }
}

export async function setUserActivo(supabase: SupabaseClient, id: string, activo: boolean): Promise<void> {
  return updateUser(supabase, id, { activo });
}

// Catálogo de mesas para selects (reutiliza tipo Mesa de tickets.ts)
export async function listMesas(supabase: SupabaseClient): Promise<Mesa[]> {
  const { data, error } = await supabase.from('mesas').select('id, nombre, activa').order('nombre');
  if (error) throw error;
  return (data ?? []) as Mesa[];
}
