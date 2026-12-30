// Decoding exp is only a client-side UX check, not JWT signature verification.
export const TOKEN_STORAGE_KEY = 'token';
export const LEGACY_TOKEN_KEYS = ['authToken', 'access_token', 'zahran_token'] as const;

export function tokenExpiryMs(token: string): number | null {
  try {
    const parts = token.replace(/^Bearer\s+/i, '').split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    return typeof payload.exp === 'number' && Number.isFinite(payload.exp) && Number.isFinite(payload.exp * 1000)
      ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string, now = Date.now()): boolean {
  const expiry = tokenExpiryMs(token);
  return expiry !== null && expiry <= now;
}

export function readSessionToken(): string | null {
  try { return localStorage.getItem(TOKEN_STORAGE_KEY)?.trim() || null; }
  catch { return null; }
}

export function isProtectedApiRequest(path: string, method: string): boolean {
  if (/^(Orders|Payments|Users|UsersAddress|UsersPermissions|PhoneVerifications|UserCartItems|ArticleFavorite)(\/|$)/i.test(path)) return true;
  if (/^Auth\/(changePassword|logOutDevice|setLogginedDevice)(\/|$)/i.test(path)) return true;
  if (/^(DemoRequests|ContactUs)(\/|$)/i.test(path)) return method !== 'POST';
  // Public catalog reads may legitimately be denied while anonymous permissions are being configured.
  return !['GET', 'HEAD', 'OPTIONS'].includes(method) &&
    /^(Products|ProductImages|ProductRating|Brands|Categories|Article|ArticlePhoto|OurPrograms|OurTeams|ProgramActivities|ProgramFeatures|ProgramPhotos|Packages|Clients|Reviews|HomeSettings|CurrentServices|LandSectionPhotos|WorkingHours)(\/|$)/i.test(path);
}

export function isPrivateRoute(url: string): boolean {
  return /^\/(admin|checkout|profile|my-orders|demo-request)(?:[/?#;]|$)/.test(url);
}
