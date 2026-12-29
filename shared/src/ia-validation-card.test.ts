import { readAppSource } from './app-source.test-utils.js';
// RF IA validación — evita tarjetas vacías y limita el feedback al técnico asignado.
import { describe, expect, it } from 'vitest';

function repo(path: string): string {
  return readAppSource(new URL(`../../${path}`, import.meta.url));
}

describe('Tarjeta de validación IA', () => {
  const card = repo('shared/src/ui/ticket/IaValidationCard.tsx');

  it('oculta filas sin categoría sugerida y admite una sugerencia sin mesa', () => {
    expect(card).toContain('if (!haySugerencia) return null;');
    expect(card).toContain('const haySugerencia = fb.sugeridoCategoriaId != null;');
    expect(card).toContain('fb.sugeridoMesaId !== null && fb.sugeridoMesaId !== ticketMesaId');
    expect(card).toContain('if (!fb || fb.estado !== \'pendiente\') return null;');
  });

  it('solo permite validar al técnico asignado y no expone valores internos vacíos', () => {
    expect(card).toContain('validadorId !== ticketTecnicoAsignadoId');
    expect(card).toContain('if (!(fb.fuente in FUENTE_LABEL)) return null;');
    expect(card).toContain('beto: \'BETO\'');
    expect(card).toContain('reglas: \'reglas locales\'');
    expect(card).not.toContain('fuente desconocida');
    expect(card).not.toContain('Cat —');
    expect(card).not.toContain('#—');
  });

  it('muestra solo los campos sugeridos que difieren del resumen', () => {
    expect(card).toContain('La sugerencia coincide con los detalles del ticket.');
    expect(card).toContain('categoriaDifiere ?');
    expect(card).toContain('mesaDifiere ?');
    expect(card).not.toContain('Clasificación actual');
    expect(card).toContain('No, reclasificar');
  });

  it('web y móvil pasan el técnico asignado del ticket', () => {
    for (const path of [
      'apps/web/src/features/tecnico/DetalleTecnicoScreen.tsx',
      'apps/mobile/src/features/tecnico/DetalleTecnicoScreen.tsx',
    ]) {
      expect(repo(path)).toContain('ticketTecnicoAsignadoId={');
    }
  });
});
