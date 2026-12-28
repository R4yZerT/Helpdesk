import { expect, it } from 'vitest';

it('falla deliberadamente para verificar el bloqueo de main', () => {
  expect(false, 'Fallo deliberado del check del cliente').toBe(true);
});
