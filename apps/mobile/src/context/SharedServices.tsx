import { pickImage, recoveryRedirect } from '../lib/pick-image';
import { shareCsvNativo } from '../lib/share-csv';
import { tableExports } from '../lib/table-exports';
import { reportError, withPerformanceSpan } from '../lib/sentry';
import { useMemo, type ReactNode } from 'react';
import { randomUUID } from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { AppServicesProvider, type BlobDocument } from '@helpdesk/shared/dist/app/services.js';
import { useAuth } from './AuthContext';
import { supabase } from '../lib/supabase';

async function pickDocuments(): Promise<BlobDocument[]> {
  const result = await DocumentPicker.getDocumentAsync({
    multiple: true,
    copyToCacheDirectory: true,
    type: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  });
  if (result.canceled) return [];
  return Promise.all(result.assets.map(async (asset) => {
    const file = await (await fetch(asset.uri)).blob();
    return { file, name: asset.name, size: file.size || asset.size || 0, type: asset.mimeType || file.type || 'application/octet-stream' };
  }));
}

const saveCsv = shareCsvNativo;

export function SharedServices({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const { profile } = auth;
  const services = useMemo(() => ({ supportsDocumentExports: false, supabase, profile, auth, pickImage, recoveryRedirect, reportError, withPerformanceSpan, exports: tableExports, saveCsv, createRequestId: randomUUID, pickDocuments }), [profile, auth]);
  return <AppServicesProvider services={services}>{children}</AppServicesProvider>;
}
