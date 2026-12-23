import type { BlobDocument } from '@helpdesk/shared/dist/app/services.js';

export function pickImage(): Promise<BlobDocument | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp,image/gif';
    input.onchange = () => {
      const file = input.files?.[0];
      resolve(file ? { file, name: file.name, size: file.size, type: file.type } : null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

export function recoveryRedirect() {
  return typeof window !== 'undefined' ? `${window.location.origin}/#UpdatePassword` : undefined;
}
