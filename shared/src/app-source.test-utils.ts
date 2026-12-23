import { readFileSync } from 'node:fs';

// Las entradas de cada app pueden reexportar una pantalla compartida.
export function readAppSource(path: URL | string): string {
  const source = readFileSync(path, 'utf8');
  const reexport = source.match(/^export \* from '@helpdesk\/shared\/dist\/app\/features\/([^']+)\.js';\s*$/);
  if (!reexport) return source;
  return readFileSync(new URL(`./app/features/${reexport[1]}.tsx`, import.meta.url), 'utf8');
}
