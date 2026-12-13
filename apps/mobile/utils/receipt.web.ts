import type { ImagePickerAsset } from 'expo-image-picker';
import { prepareReceipt as compress } from '../../web/src/utils/receipt/browser.js';
import { LIMIT } from '../../web/src/utils/receipt/plan.js';

export function releaseReceipt(uri: string) {
  URL.revokeObjectURL(uri);
}

export async function prepareReceipt(asset: ImagePickerAsset) {
  const source = asset.file ?? await (await fetch(asset.uri)).blob();
  return URL.createObjectURL(await compress(source));
}

export async function attachReceipt(body: FormData, uri: string) {
  const file = await (await fetch(uri)).blob();
  if (!file.size || file.size > LIMIT) throw new Error('Please select the receipt again.');
  body.append('payment_receipt', file, file.type === 'image/png' ? 'receipt.png' : 'receipt.jpg');
}
