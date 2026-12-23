import { buildExportFilename, toCsvSimple } from '@helpdesk/shared';
import type { TableExports } from '@helpdesk/shared/dist/app/services.js';
import { shareCsvNativo } from './share-csv';

export const tableExports: TableExports = {
  async csv(prefix, table) {
    const filename = buildExportFilename(prefix, 'csv');
    const ok = await shareCsvNativo(filename, toCsvSimple(table.header, table.rows));
    if (!ok) throw new Error('Compartir CSV no disponible en este dispositivo');
    return { filename, count: table.rows.length, ok };
  },
  async pdf() { throw new Error('Exportar PDF solo está disponible en web'); },
  async png() { throw new Error('Exportar PNG solo está disponible en web'); },
  async captureDashboard() { return false; },
};
