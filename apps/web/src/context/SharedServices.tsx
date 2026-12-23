import { pickImage, recoveryRedirect } from '../lib/pick-image';
import { downloadCsv } from '@helpdesk/shared';
import { tableExports } from '../lib/table-exports';
import { reportError, withPerformanceSpan } from '../lib/sentry';
import { useMemo, type ReactNode } from 'react';
import { getRandomValues } from 'expo-crypto';
import { AppServicesProvider } from '@helpdesk/shared/dist/app/services.js';
import { useAuth } from './AuthContext';
import { supabase } from '../lib/supabase';

function createRequestId(): string {
  const bytes = getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

// El selector web usa el input de archivo del componente compartido.
async function pickDocuments() { return []; }

async function saveCsv(filename: string, csv: string) { return downloadCsv(filename, csv); }

export function SharedServices({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const { profile } = auth;
  const services = useMemo(() => ({ supportsDocumentExports: true, supabase, profile, auth, pickImage, recoveryRedirect, reportError, withPerformanceSpan, exports: tableExports, saveCsv, createRequestId, pickDocuments }), [profile, auth]);
  return <AppServicesProvider services={services}>{children}</AppServicesProvider>;
}
