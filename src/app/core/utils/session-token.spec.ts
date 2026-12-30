import { isProtectedApiRequest, isTokenExpired, isPrivateRoute, tokenExpiryMs } from './session-token';

describe('session token expiry and authorization policy', () => {
  const jwt = (exp: number) => 'header.' + btoa(JSON.stringify({ exp })).replace(/=+$/, '') + '.signature';
  it('decodes exp but does not require an opaque token to be a JWT', () => {
    expect(tokenExpiryMs(jwt(100))).toBe(100000);
    expect(isTokenExpired(jwt(100), 100000)).toBe(true);
    expect(isTokenExpired(jwt(100), 99999)).toBe(false);
    expect(isTokenExpired('opaque', 100000)).toBe(false);
  });
  it('does not treat public catalog, login or contact submission as a revoked session', () => {
    expect(isProtectedApiRequest('Products', 'GET')).toBe(false);
    expect(isProtectedApiRequest('Article/3', 'GET')).toBe(false);
    expect(isProtectedApiRequest('Auth/login', 'POST')).toBe(false);
    expect(isProtectedApiRequest('DemoRequests', 'POST')).toBe(false);
    expect(isProtectedApiRequest('ContactUs', 'GET')).toBe(true);
    expect(isProtectedApiRequest('UserCartItems/GetByUserId', 'GET')).toBe(true);
    expect(isProtectedApiRequest('Brands/1', 'DELETE')).toBe(true);
  });
  it('redirects from protected routes only', () => {
    expect(isPrivateRoute('/admin/orders/21')).toBe(true);
    expect(isPrivateRoute('/checkout?x=1')).toBe(true);
    expect(isPrivateRoute('/products/12')).toBe(false);
    expect(isPrivateRoute('/admin-other')).toBe(false);
  });
});
