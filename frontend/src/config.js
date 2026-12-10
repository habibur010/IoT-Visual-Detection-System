const rawApiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000').trim().replace(/\/+$/, '');

export const API_BASE_URL = rawApiUrl;

export const WS_BASE_URL = (
  import.meta.env.VITE_WS_URL ||
  rawApiUrl.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://')
).trim().replace(/\/+$/, '');

export function assetUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}/${String(path).replace(/^\/+/, '')}`;
}
