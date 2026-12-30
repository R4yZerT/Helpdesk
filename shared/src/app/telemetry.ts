type Breadcrumb = {
  category?: string;
  timestamp?: number;
  data?: Record<string, unknown>;
};

const httpMethods = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);

export function sanitizeBreadcrumb({ category, timestamp, data }: Breadcrumb): Breadcrumb | null {
  if (category !== 'fetch' && category !== 'xhr' && category !== 'http') return null;

  const safeData: Record<string, string | number> = {};
  const method = data?.method;
  const status = data?.status_code;

  if (typeof method === 'string' && httpMethods.has(method)) safeData.method = method;
  if (typeof status === 'number' && Number.isInteger(status) && status >= 0 && status <= 599) {
    safeData.status_code = status;
  }

  // Rebuild the breadcrumb so URLs, headers, bodies and free text never enter the scope.
  return { category, ...(Number.isFinite(timestamp) ? { timestamp } : {}), data: safeData };
}
