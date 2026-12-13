export const LIMIT: number;
export function fitReceipt<T extends { size: number }>(
  width: number, height: number,
  encode: (size: { width: number; height: number }, quality: number) => Promise<T>,
  discard?: (item: T) => void, lossless?: boolean
): Promise<T>;
