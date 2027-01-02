import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { CartService } from '../../features/cart/services/cart.service';
import { environment } from '../../../environments/environment';
import { of } from 'rxjs';

describe('AuthService (Login identifier & phone validation)', () => {
  let http: HttpTestingController;
  const loginUrl = `${environment.apiBase}/api/Auth/login`;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    http?.verify();
    localStorage.clear();
  });

  function createService(): AuthService {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: CartService,
          useValue: {
            setSessionUser: () => {},
            resetForSession: () => {},
            syncGuestCartToServer: () => of({ result: [], totalCount: 0, totalPrice: 0 }),
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  }

  it('does not store email in mobile when logging in with email and API omits mobile', () => {
    const service = createService();
    service.login({ mobile: 'user@zahran4it.com', password: 'secret' }).subscribe();

    const req = http.expectOne(loginUrl);
    req.flush({
      data: {
        token: 'opaque-token-1',
        user: { id: 10, fullName: 'Mahmoud', email: 'user@zahran4it.com' },
      },
    });

    expect(service.currentUser()?.email).toBe('user@zahran4it.com');
    expect(service.currentUser()?.mobile).toBeUndefined();
  });

  it('reads real phone number from API response when logging in with email', () => {
    const service = createService();
    service.login({ mobile: 'user@zahran4it.com', password: 'secret' }).subscribe();

    const req = http.expectOne(loginUrl);
    req.flush({
      data: {
        token: 'opaque-token-2',
        user: {
          id: 10,
          fullName: 'Mahmoud',
          email: 'user@zahran4it.com',
          phoneNumber: '01068123911',
        },
      },
    });

    expect(service.currentUser()?.email).toBe('user@zahran4it.com');
    expect(service.currentUser()?.mobile).toBe('01068123911');
  });

  it('does not store username in mobile when logging in with username', () => {
    const service = createService();
    service.login({ mobile: 'mahmoud_dev', password: 'secret' }).subscribe();

    const req = http.expectOne(loginUrl);
    req.flush({
      data: {
        token: 'opaque-token-3',
        user: { id: 11, username: 'mahmoud_dev' },
      },
    });

    expect(service.currentUser()?.username).toBe('mahmoud_dev');
    expect(service.currentUser()?.mobile).toBeUndefined();
  });

  it('stores valid phone number when logging in with phone', () => {
    const service = createService();
    service.login({ mobile: '01063917687', password: 'secret' }).subscribe();

    const req = http.expectOne(loginUrl);
    req.flush({
      data: {
        token: 'opaque-token-4',
        user: { id: 12, fullName: 'Client' },
      },
    });

    expect(service.currentUser()?.mobile).toBe('01063917687');
  });

  it('cleans legacy sessions that stored an email inside mobile', () => {
    localStorage.setItem('token', 'opaque-legacy-token');
    localStorage.setItem(
      'zahran_auth_user',
      JSON.stringify({
        token: 'opaque-legacy-token',
        fullName: 'Legacy User',
        email: 'legacy@zahran4it.com',
        mobile: 'legacy@zahran4it.com',
      })
    );

    const service = createService();
    expect(service.currentUser()?.mobile).toBeUndefined();
    const persisted = JSON.parse(localStorage.getItem('zahran_auth_user') || '{}');
    expect(persisted.mobile).toBeUndefined();
  });
});
