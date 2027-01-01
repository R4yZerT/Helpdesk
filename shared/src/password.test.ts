import { readFileSync } from 'node:fs';
import { dictionary } from '@zxcvbn-ts/language-common';
import { validateCreateUser, validateUpdateUser } from './admin.js';
import { isCommonPassword } from './common-passwords.js';
import { describe, expect, it, vi } from 'vitest';
import { normalizePassword, validatePassword, validatePasswordSync, PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from './password.js';

describe('password — NIST 800-63B', () => {
  it('rechaza <8 y >64', () => {
    expect(validatePasswordSync('Ab1!xyz', {}).ok).toBe(false);
    const long = 'A'.repeat(65) + '1a!';
    expect(validatePasswordSync(long, {}).ok).toBe(false);
    expect(validatePasswordSync('K7#pL9!q2', {}).ok).toBe(true);
  });

  it('NFKC normaliza', () => {
    // ﬁ (ligadura) -> fi con NFKC
    expect(normalizePassword('ﬁ').length).toBe(2);
  });

  it('usa la misma política y versión del diccionario en Edge y en las aplicaciones', () => {
    const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
    const version = JSON.parse(read('../package.json')).dependencies['@zxcvbn-ts/language-common'];
    expect(read('../../supabase/functions/_shared/common-passwords.ts')).toBe(
      read('./common-passwords.ts').replace('@zxcvbn-ts/language-common', 'npm:@zxcvbn-ts/language-common@' + version),
    );
  });

  it('rechaza 10.000 claves distintas y conserva las exclusiones anteriores', () => {
    const entries = dictionary['passwords-common'].slice(0, 10_000);
    expect(new Set(entries.map(p => normalizePassword(p).toLowerCase())).size).toBe(10_000);
    expect(entries.every(isCommonPassword)).toBe(true);
    expect(['654321', 'admin123', 'welcome123', 'login', 'ＰＡＳＳＷＯＲＤ'].every(isCommonPassword)).toBe(true);
    expect(isCommonPassword(' Password1 ')).toBe(false);
    expect(isCommonPassword('Password1 con sufijo largo')).toBe(false);
  });

  it('rechaza una entrada tardía en alta, edición y cambio antes de consultar HIBP', async () => {
    const password = dictionary['passwords-common'].slice(9500, 10_000).find(p => /^[a-z]{8,}$/.test(p))!.toUpperCase();
    const fetcher = vi.fn();
    const result = await validatePassword(password, {}, fetcher);
    expect(result.ok).toBe(false);
    expect(result.score).toBe(0);
    expect(result.reasons.join()).toMatch(/común/);
    expect(fetcher).not.toHaveBeenCalled();
    expect(validateUpdateUser({ password }).password).toMatch(/común/);
    expect(validateCreateUser({ fullName: 'Ana Torres', email: 'ana@example.org', cedula: '123456',
      rol: 'usuario', mesaId: null, password }).password).toMatch(/común/);
  });

  it('bloquea comunes', () => {
    expect(validatePasswordSync('password', {}).ok).toBe(false);
    expect(validatePasswordSync('123456', {}).ok).toBe(false);
    expect(validatePasswordSync('Password1', {}).reasons.join()).toMatch(/común/i);
  });

  it('bloquea contenido de email/nombre/rol', () => {
    expect(validatePasswordSync('juan12345', { email: 'juan@iue.edu.co' }).ok).toBe(false);
    expect(validatePasswordSync('Usuario2024!', { rol: 'usuario' }).ok).toBe(false);
    expect(validatePasswordSync('Garcia2024!', { nombre: 'García' }).ok).toBe(false);
  });

  it('bloquea repetición/secuencia', () => {
    expect(validatePasswordSync('aaaa1234!', {}).ok).toBe(false);
    expect(validatePasswordSync('abcd1234!', {}).reasons.join()).toMatch(/secuencia/i);
  });

  it('no exige composición forzada pero valora variedad', () => {
    // NIST: no forzar, pero zxcvbn penaliza poca variedad si corta
    expect(validatePasswordSync('abcdefgh', {}).ok).toBe(false); // solo lower, 8 pero débil
    expect(validatePasswordSync('K7#pL9!q2Xy', {}).ok).toBe(true);
  });

  it('rechaza la validación cuando falla la consulta a HIBP', async () => {
    const errFetch = vi.fn(async () => { throw new Error('network'); });
    const res = await validatePassword('K7#pL9!q2Xy', {}, errFetch as unknown as typeof fetch);
    expect(res.hibpError).toBeDefined();
    expect(res.ok).toBe(false);
  });

  it('constantes NIST', () => {
    expect(PASSWORD_MIN_LENGTH).toBe(8);
    expect(PASSWORD_MAX_LENGTH).toBe(64);
  });
});
