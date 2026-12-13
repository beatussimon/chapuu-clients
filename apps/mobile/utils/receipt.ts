import { File } from 'expo-file-system';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';
import { fitReceipt, LIMIT } from '../../web/src/utils/receipt/plan.js';

// Only called with unique cache files returned by the encoder.
export function releaseReceipt(uri: string) {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch { /* The OS can already have evicted this cached file. */ }
}

export async function prepareReceipt(asset: ImagePickerAsset) {
  if ((asset.fileSize ?? 0) > 20_000_000) throw new Error('Choose a photo up to 20 MB.');
  const file = await fitReceipt(asset.width, asset.height, async (size, quality) => {
    const result = await manipulateAsync(asset.uri, [{ resize: size }], {
      compress: quality, format: quality === 1 ? SaveFormat.PNG : SaveFormat.JPEG,
    });
    if (result.uri === asset.uri) throw new Error('Choose another image.');
    return new File(result.uri);
  }, (candidate) => releaseReceipt(candidate.uri), asset.mimeType === 'image/png');
  return file.uri;
}

export async function attachReceipt(body: FormData, uri: string) {
  const file = new File(uri);
  if (!file.exists || !file.size || file.size > LIMIT) throw new Error('Please select the receipt again.');
  const png = uri.toLowerCase().endsWith('.png');
  body.append('payment_receipt', {
    uri, name: png ? 'receipt.png' : 'receipt.jpg', type: png ? 'image/png' : 'image/jpeg',
  } as any);
}
