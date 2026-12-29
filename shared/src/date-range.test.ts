import { describe, expect, it } from 'vitest';
import { ticketDateBounds } from './date-range.js';

describe('ticketDateBounds', () => {
  it('incluye todo el último día en la zona local', () => {
    const bounds = ticketDateBounds('2026-02-01', '2026-02-28');
    expect(bounds.start).toBe(new Date(2026, 1, 1).toISOString());
    expect(bounds.endExclusive).toBe(new Date(2026, 2, 1).toISOString());
  });
  it('maneja cambios de año y límites independientes', () => {
    expect(ticketDateBounds(undefined, '2026-12-31').endExclusive).toBe(new Date(2027, 0, 1).toISOString());
    expect(ticketDateBounds('2026-04-10').endExclusive).toBeUndefined();
  });
  it('omite fechas inválidas', () => {
    expect(ticketDateBounds('2026-02-30', 'no válida')).toEqual({ start: undefined, endExclusive: undefined });
  });
});
