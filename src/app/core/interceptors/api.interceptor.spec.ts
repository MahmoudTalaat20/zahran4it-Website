import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors, HttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { apiInterceptor } from './api.interceptor';
import { AuthService } from '../services/auth.service';
import { environment } from '../../../environments/environment';

describe('api interceptor session handling', () => {
  let client: HttpClient;
  let http: HttpTestingController;
  let expired: string[];
  const base = environment.apiBase + '/api/';
  beforeEach(() => {
    expired = [];
    localStorage.setItem('token', 'opaque-token');
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting(),
      { provide: AuthService, useValue: { expireSession: (token: string) => expired.push(token) } },
    ] });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { http.verify(); localStorage.removeItem('token'); });
  it('only attaches the token to the configured API origin', () => {
    client.get(base + 'Products').subscribe();
    const request = http.expectOne(base + 'Products');
    expect(request.request.headers.get('Authorization')).toBe('Bearer opaque-token');
    request.flush([]);
    client.get('https://example.test/api/Products').subscribe();
    const outside = http.expectOne('https://example.test/api/Products');
    expect(outside.request.headers.has('Authorization')).toBe(false);
    outside.flush([]);
  });
  it('invalidates the request session on a protected 401, not on public 401 or 403', () => {
    for (const [path,status] of [['Products',401],['Orders',403],['Auth/login',401]] as const) {
      client.get(base + path).subscribe({ error: () => {} });
      http.expectOne(base + path).flush({}, {status, statusText:'Denied'});
    }
    expect(expired).toEqual([]);
    client.get(base + 'Orders').subscribe({ error: () => {} });
    http.expectOne(base + 'Orders').flush({}, {status:401, statusText:'Unauthorized'});
    expect(expired).toEqual(['opaque-token']);
  });
  it('does not send an expired token or a protected request after local expiry', () => {
    const token = 'header.' + btoa(JSON.stringify({exp: 1})).replace(/=+$/, '') + '.signature';
    localStorage.setItem('token', token);
    client.get(base + 'Orders').subscribe({ error: error => expect(error.status).toBe(401) });
    http.expectNone(base + 'Orders');
    expect(expired).toEqual([token]);
    client.get(base + 'Products').subscribe();
    const request = http.expectOne(base + 'Products');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush([]);
  });
});
