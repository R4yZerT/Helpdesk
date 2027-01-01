import { isCommonPassword } from './common-passwords.js';

// RF-01 / RF-03 / RF-27.12. Límites del producto en caracteres normalizados.
// Comprobaciones locales de frecuencia, atributos, secuencias y fortaleza.
// Al guardar se consulta además Have I Been Pwned mediante k-anonimato.
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 64;

export type PasswordContext = {
  email?: string;
  nombre?: string;
  rol?: string;
};

export type PasswordValidation = {
  ok: boolean;
  reasons: string[];
  // Detalles para UI
  lengthOk: boolean;
  pwnedCount?: number;
  strength: 'muy_debil' | 'debil' | 'aceptable' | 'fuerte';
  score: 0 | 1 | 2 | 3 | 4;
};

// Normalización NFKC + sin trim (NIST: espacios cuentan, no truncar)
export function normalizePassword(pw: string): string {
  // NFKC para equivalencia Unicode (ej: ﬁ -> fi)
  return pw.normalize('NFKC');
}

function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function containsUserAttribute(pwLower: string, attr?: string): boolean {
  if (!attr) return false;
  const clean = stripAccents(attr.toLowerCase().trim());
  const pwNorm = stripAccents(pwLower);
  if (clean.length < 3) return false;
  const tokens = clean.split(/[@._\-\s]+/).filter((t) => t.length >= 3);
  return tokens.some((t) => pwNorm.includes(t));
}

function hasRepetitionOrSequence(pw: string): boolean {
  // Repetición 4+ iguales: aaaa, 1111
  if (/(.)\1{3,}/.test(pw)) return true;
  // Secuencias 4+ asc/desc
  const seq = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const lower = pw.toLowerCase();
  for (let i = 0; i <= lower.length - 4; i++) {
    const sub = lower.slice(i, i + 4);
    if (seq.includes(sub) || seq.split('').reverse().join('').includes(sub)) return true;
  }
  return false;
}

// Heurística ligera tipo zxcvbn sin dependencia: longitud + variedad + penalizaciones
function estimateStrength(pw: string, ctx: PasswordContext): { score: PasswordValidation['score']; strength: PasswordValidation['strength'] } {
  let score = 0;
  const len = pw.length;
  if (len >= 8) score++;
  if (len >= 12) score++;
  // Variedad de caracteres
  const hasLower = /[a-z]/.test(pw);
  const hasUpper = /[A-Z]/.test(pw);
  const hasDigit = /[0-9]/.test(pw);
  const hasSymbol = /[^a-zA-Z0-9]/.test(pw);
  const variety = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;
  if (variety >= 3) score++;
  if (variety === 4 && len >= 12) score++;

  // Penalizaciones
  const lower = pw.toLowerCase();
  if (isCommonPassword(pw)) score = 0;
  if (containsUserAttribute(lower, ctx.email) || containsUserAttribute(lower, ctx.nombre) || containsUserAttribute(lower, ctx.rol)) {
    score = Math.min(score, 1);
  }
  if (hasRepetitionOrSequence(pw)) score = Math.min(score, 1);

  const clamped = Math.max(0, Math.min(4, score)) as PasswordValidation['score'];
  const map: Record<number, PasswordValidation['strength']> = {
    0: 'muy_debil',
    1: 'debil',
    2: 'aceptable',
    3: 'fuerte',
    4: 'fuerte',
  };
  return { score: clamped, strength: map[clamped] };
}

// Validación síncrona (sin HIBP) — para feedback instantáneo
export function validatePasswordSync(password: string, ctx: PasswordContext = {}): PasswordValidation {
  const reasons: string[] = [];
  const pw = normalizePassword(password);
  const len = pw.length;

  const lengthOk = len >= PASSWORD_MIN_LENGTH && len <= PASSWORD_MAX_LENGTH;
  if (len < PASSWORD_MIN_LENGTH) reasons.push(`Mínimo ${PASSWORD_MIN_LENGTH} caracteres`);
  if (len > PASSWORD_MAX_LENGTH) reasons.push(`Máximo ${PASSWORD_MAX_LENGTH} caracteres`);

  const lower = pw.toLowerCase();
  if (isCommonPassword(pw)) reasons.push('Contraseña muy común, elige otra');
  if (hasRepetitionOrSequence(pw)) reasons.push('Evita repeticiones o secuencias (aaaa, 1234)');
  if (containsUserAttribute(lower, ctx.email)) reasons.push('No debe contener tu correo');
  if (containsUserAttribute(lower, ctx.nombre)) reasons.push('No debe contener tu nombre');
  if (containsUserAttribute(lower, ctx.rol)) reasons.push('No debe contener tu rol');

  const { score, strength } = estimateStrength(pw, ctx);

  const ok = reasons.length === 0 && lengthOk && score >= 2;
  // Si score <2 aunque pase longitud, se considera débil
  if (score < 2 && !reasons.includes('Contraseña demasiado débil')) {
    // Solo añade razón si no hay otra más específica
    if (reasons.length === 0) reasons.push('Contraseña demasiado débil, añade longitud y variedad');
  }

  return {
    ok: ok && reasons.length === 0,
    reasons,
    lengthOk,
    strength,
    score,
  };
}

// — HaveIBeenPwned k-anonimity —

// SHA-1 en Web Crypto / Node — hex uppercase
export async function sha1HexUpper(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('SubtleCrypto no disponible para SHA-1');
  }
  const buf = await crypto.subtle.digest('SHA-1', data);
  const bytes = new Uint8Array(buf);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join('');
}

export type PwnedResult = { pwned: boolean; count: number };

export async function checkPwned(
  password: string,
  fetcher: typeof fetch = fetch,
  opts: { timeoutMs?: number } = {},
): Promise<PwnedResult> {
  const pw = normalizePassword(password);
  const hash = await sha1HexUpper(pw);
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);

  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), opts.timeoutMs ?? 3000);
  try {
    const res = await fetcher(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { 'Add-Padding': 'true' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HIBP ${res.status}`);
    const body = await res.text();
    // Cada línea: SUFFIX:COUNT
    for (const line of body.split('\n')) {
      const [s, c] = line.trim().split(':');
      if (s === suffix) return { pwned: true, count: parseInt(c, 10) };
    }
    return { pwned: false, count: 0 };
  } finally {
    clearTimeout(t);
  }
}

// Validación completa (sync + HIBP) — fail-closed: si HIBP falla, se considera no válida y se pide reintentar
export async function validatePassword(
  password: string,
  ctx: PasswordContext = {},
  fetcher: typeof fetch = fetch,
): Promise<PasswordValidation & { pwned?: boolean; pwnedCount?: number; hibpError?: string }> {
  const sync = validatePasswordSync(password, ctx);
  if (!sync.ok) return sync;

  try {
    const { pwned, count } = await checkPwned(password, fetcher);
    if (pwned) {
      return {
        ...sync,
        ok: false,
        pwned: true,
        pwnedCount: count,
        reasons: [...sync.reasons, `Apareció en ${count.toLocaleString('es-CO')} filtraciones — elige otra`],
      };
    }
    return { ...sync, pwned: false, pwnedCount: 0 };
  } catch (e) {
    return {
      ...sync,
      ok: false,
      hibpError: e instanceof Error ? e.message : String(e),
      reasons: [...sync.reasons, 'No se pudo verificar contra filtraciones, intenta de nuevo'],
    };
  }
}

// Helper para UI: mensaje de fortaleza
export function strengthLabel(s: PasswordValidation['strength']): string {
  return { muy_debil: 'Muy débil', debil: 'Débil', aceptable: 'Aceptable', fuerte: 'Fuerte' }[s];
}
