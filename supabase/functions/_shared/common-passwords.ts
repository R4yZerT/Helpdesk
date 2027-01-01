import { dictionary } from 'npm:@zxcvbn-ts/language-common@4.2.0';

// RF-27.12. Mantener también las exclusiones históricas fuera del primer corte.
const key = (value: string) => value.normalize('NFKC').toLowerCase();
const blocked = new Set(dictionary['passwords-common'].slice(0, 10_000).map(key));
for (const legacy of ['654321', 'admin123', 'welcome123', 'login']) blocked.add(legacy);

export function isCommonPassword(password: string): boolean {
  return blocked.has(key(password));
}
