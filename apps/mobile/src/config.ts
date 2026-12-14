// Local preview builds cannot fall through to the production store.
export function localOrigin(value: string | undefined): string {
  const url = new URL(value || 'http://127.0.0.1:8000');
  const host = url.hostname;
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    !/^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(
      host,
    )
  ) {
    throw new Error('Local preview requires a local address');
  }
  return url.origin + '/';
}

const production = process.env.EXPO_PUBLIC_CHAPUU_TARGET === 'production';
export const WEB_URL = production
  ? 'https://chapuu.com/'
  : localOrigin(process.env.EXPO_PUBLIC_LOCAL_WEB || 'http://127.0.0.1:5173');
export const API_URL = production
  ? 'https://chapuu.com/api/'
  : localOrigin(process.env.EXPO_PUBLIC_LOCAL_BACKEND) + 'api/';
