// Límites locales de días completos para consultas por fecha de creación.
export function ticketDateBounds(desde?: string, hasta?: string): { start?: string; endExclusive?: string } {
  const parse = (value?: string) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
    if (!match) return undefined;
    const [, y, m, d] = match;
    const date = new Date(Number(y), Number(m) - 1, Number(d));
    return date.getFullYear() === Number(y) && date.getMonth() === Number(m) - 1 && date.getDate() === Number(d)
      ? date : undefined;
  };
  const start = parse(desde);
  const end = parse(hasta);
  if (end) end.setDate(end.getDate() + 1);
  return { start: start?.toISOString(), endExclusive: end?.toISOString() };
}
