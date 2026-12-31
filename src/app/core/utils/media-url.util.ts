import { environment } from '../../../environments/environment';

const API_BASE = environment.apiBase.replace(/\/+$/, '');
export const UPLOADED_FILES_BASE = `${API_BASE}/uploadedFiles/`;

/**
 * Resolves relative media paths returned by the backend against `<apiBase>/uploadedFiles/`.
 * Preserves full http(s)/data/blob URLs, local app assets, and avoids duplicating `uploadedFiles/`.
 */
export function resolveUploadedFileUrl(path: string | null | undefined): string {
  if (!path) {
    return '';
  }
  const trimmed = path.trim();
  if (!trimmed || /^(null|string|undefined)$/i.test(trimmed)) {
    return '';
  }
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('/assets/') || trimmed === '/logo.png') {
    return trimmed;
  }

  const normalized = trimmed.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.includes('..')) {
    return '';
  }
  if (normalized.toLowerCase().startsWith('uploadedfiles/')) {
    return `${API_BASE}/${normalized}`;
  }
  return `${UPLOADED_FILES_BASE}${normalized}`;
}
