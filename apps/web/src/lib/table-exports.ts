import { buildExportFilename } from '@helpdesk/shared';
import type { TableExports } from '@helpdesk/shared/dist/app/services.js';
import { exportTableCsv, exportTablePdf, exportTablePng } from './exportTable';

export const tableExports: TableExports = {
  csv: exportTableCsv,
  pdf: exportTablePdf,
  png: exportTablePng,
  async captureDashboard() {
    if (typeof document === 'undefined') return false;
    const element = document.getElementById('dashboard-export-root');
    if (!element) return false;
    try {
      const { default: render } = await import('html2canvas');
      const canvas = await render(element, { backgroundColor: '#F8FAFC', scale: 1, useCORS: true, logging: false });
      const url = canvas.toDataURL('image/png');
      if (!canvas.width || !canvas.height || url.length <= 4000) return false;
      const link = document.createElement('a');
      link.href = url;
      link.download = buildExportFilename('dashboard', 'png');
      link.click();
      return true;
    } catch {
      return false;
    }
  },
};
