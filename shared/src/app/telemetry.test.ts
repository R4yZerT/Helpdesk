import { describe, expect, it } from 'vitest';
import { sanitizeBreadcrumb } from './telemetry.js';

describe('sanitizeBreadcrumb', () => {
  it('retains HTTP metadata and drops identifiers and ticket fields', () => {
    const uuid = '1248899c-0ff4-4dff-8d34-48f950eec8d2';
    const breadcrumb = {
      category: 'fetch',
      timestamp: 123,
      message: `Error en ${uuid}`,
      data: {
        method: 'POST',
        status_code: 503,
        url: `https://example.test/tickets/${uuid}?asunto=sintético`,
        body: { asunto: 'Prueba', descripcion: 'Descripción de prueba' },
        headers: { authorization: 'token de prueba' },
      },
    };

    expect(sanitizeBreadcrumb(breadcrumb)).toEqual({
      category: 'fetch', timestamp: 123, data: { method: 'POST', status_code: 503 },
    });
  });

  it('omits invalid timestamps', () => {
    expect(sanitizeBreadcrumb({ category: 'http', timestamp: NaN })).toEqual({ category: 'http', data: {} });
  });

  it('drops free-text breadcrumbs and rejects arbitrary method or status values', () => {
    const breadcrumb = { category: 'console', data: { arguments: ['asunto de prueba'] } };
    expect(sanitizeBreadcrumb(breadcrumb)).toBeNull();
    expect(sanitizeBreadcrumb({ category: 'xhr', data: { method: 'asunto', status_code: '503' } })?.data)
      .toEqual({});
  });
});
