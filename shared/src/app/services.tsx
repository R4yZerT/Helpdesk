import type { SupabaseClient } from '@supabase/supabase-js';
import { createContext,useContext,type ReactNode } from 'react';
import type { Profile } from '../auth.js';

export type ExportTable = { title: string; subtitle?: string; header: string[]; rows: unknown[][] };
type ExportResult = { count: number; filename: string };

export type TableExports = {
  csv: (prefix: string, table: ExportTable) => (ExportResult & { ok: boolean }) | Promise<ExportResult & { ok: boolean }>;
  pdf: (prefix: string, table: ExportTable) => ExportResult | Promise<ExportResult>;
  png: (prefix: string, table: ExportTable) => Promise<ExportResult>;
  captureDashboard: () => Promise<boolean>;
};

export type AppServices = {
  auth: {
    signIn: (identifier: string, password: string) => Promise<void>;
    signOutGlobal: () => Promise<void>;
    refreshProfile: () => Promise<void>;
    error: string | null;
    loading: boolean;
  };
  pickImage: () => Promise<BlobDocument | null>;
  recoveryRedirect: () => string | undefined;
  supportsDocumentExports: boolean;
  exports: TableExports;
  saveCsv: (filename: string, csv: string) => Promise<boolean>;
  withPerformanceSpan: <T>(name: string, op: string, run: () => Promise<T>, attributes?: Record<string, string | number | boolean>) => Promise<T>;
  supabase: SupabaseClient;
  profile: Profile | null;
  reportError: (error: unknown, context?: Record<string, string>) => void;
  createRequestId: () => string;
  pickDocuments: () => Promise<BlobDocument[]>;
};

export type BlobDocument = { name: string; size: number; type: string; file: Blob };

const ServicesContext = createContext<AppServices | null>(null);

export function AppServicesProvider({ services, children }: { services: AppServices; children: ReactNode }) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export function useAppServices(): AppServices {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('AppServicesProvider is required');
  return services;
}
