import { dictionary } from 'npm:@zxcvbn-ts/language-common@4.2.0';
import { isCommonPassword } from './common-passwords.ts';

Deno.test('RF-27.12 cubre el diccionario y compara la clave completa', () => {
  const entries = dictionary['passwords-common'].slice(0, 10_000);
  if (entries.length !== 10_000 || !entries.every(isCommonPassword)
    || !isCommonPassword('ＰＡＳＳＷＯＲＤ') || isCommonPassword('Password1 con sufijo largo')) {
    throw new Error('Falló la validación de contraseñas comunes');
  }
});
