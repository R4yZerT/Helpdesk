import * as ImagePicker from 'expo-image-picker';
import type { BlobDocument } from '@helpdesk/shared/dist/app/services.js';

export async function pickImage(): Promise<BlobDocument | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new Error('Permite el acceso a tus fotos desde ajustes para cambiar tu avatar.');
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  const file = await (await fetch(asset.uri)).blob();
  return { file, name: asset.fileName ?? 'avatar.jpg', size: file.size, type: asset.mimeType ?? file.type };
}

export function recoveryRedirect() {
  return 'helpdesk://reset-password';
}
