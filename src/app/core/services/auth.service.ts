import { Injectable, inject, signal, computed, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { CartService } from '../../features/cart/services/cart.service';
import {
  AUTH_APP_ID,
  AuthApiResponse,
  AuthUserSession,
  ChangePasswordRequest,
  DropdownItem,
  ForgetPasswordRequest,
  GoogleLoginRequest,
  IsUsernameExistRequest,
  LoginRequest,
  RegisterRequest,
  SendOtpRequest,
  SetLoggedInDeviceRequest,
  ValidateOtpRequest,
} from '../models/auth.model';

const TOKEN_STORAGE_KEY = 'token';
const USER_STORAGE_KEY = 'zahran_auth_user';
const DEVICE_ID_STORAGE_KEY = 'zahran_device_id';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);
  private cartService = inject(CartService);

  readonly appId = AUTH_APP_ID;
  readonly baseUrl = environment.apiBase;
  private readonly authEndpoint = `${this.baseUrl}/api/Auth`;
  private readonly commonDataEndpoint = `${this.baseUrl}/api/CommonData`;

  currentUser = signal<AuthUserSession | null>(null);
  isAuthenticated = computed<boolean>(() => !!this.currentUser()?.token);
  displayName = computed<string>(() => {
    const user = this.currentUser();
    if (!user) return '';
    return user.fullName || user.username || user.mobile || user.email || 'حسابي';
  });

  constructor() {
    this.restoreSession();
  }

  /**
   * POST /api/Auth/IsUsernameExist
   */
  isUsernameExist(username: string): Observable<AuthApiResponse<boolean>> {
    const body: IsUsernameExistRequest = {
      username: username.trim(),
      appId: this.appId,
    };
    return this.http
      .post<AuthApiResponse<boolean>>(`${this.authEndpoint}/IsUsernameExist`, body)
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * POST /api/Auth/register
   */
  register(payload: RegisterRequest): Observable<AuthApiResponse<unknown>> {
    return this.http
      .post<AuthApiResponse<unknown>>(`${this.authEndpoint}/register`, payload)
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * POST /api/Auth/login
   */
  login(payload: LoginRequest): Observable<AuthApiResponse<unknown>> {
    const body: LoginRequest = {
      mobile: payload.mobile.trim(),
      password: payload.password,
    };

    return this.http.post<AuthApiResponse<unknown>>(`${this.authEndpoint}/login`, body).pipe(
      tap((res) => {
        const session = this.extractSessionFromResponse(res, { mobile: body.mobile });
        if (session) {
          this.saveSession(session);
          this.cartService.syncGuestCartToServer().subscribe();
        }
      }),
      catchError((err) => this.handleError(err))
    );
  }

  /**
   * POST /api/Auth/setLogginedDevice
   */
  setLogginedDevice(
    payload: Omit<SetLoggedInDeviceRequest, 'appId'>
  ): Observable<AuthApiResponse<unknown>> {
    const body: SetLoggedInDeviceRequest = {
      ...payload,
      appId: this.appId,
    };
    return this.http
      .post<AuthApiResponse<unknown>>(`${this.authEndpoint}/setLogginedDevice`, body)
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * DELETE /api/Auth/logOutDevice/{deviceId}
   */
  logOutDevice(deviceId: number | string): Observable<AuthApiResponse<unknown>> {
    return this.http
      .delete<AuthApiResponse<unknown>>(`${this.authEndpoint}/logOutDevice/${deviceId}`)
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * POST /api/Auth/SendOtp
   */
  sendOtp(payload: SendOtpRequest): Observable<AuthApiResponse<unknown>> {
    const body: SendOtpRequest = {
      email: payload.email.trim(),
      isForRegister: payload.isForRegister,
    };
    return this.http
      .post<AuthApiResponse<unknown>>(`${this.authEndpoint}/SendOtp`, body)
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * POST /api/Auth/ValidateOtp
   */
  validateOtp(payload: ValidateOtpRequest): Observable<AuthApiResponse<unknown>> {
    const body: ValidateOtpRequest = {
      email: payload.email.trim(),
      otp: payload.otp.trim(),
    };
    return this.http
      .post<AuthApiResponse<unknown>>(`${this.authEndpoint}/ValidateOtp`, body)
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * POST /api/Auth/forgetPassword
   */
  forgetPassword(payload: ForgetPasswordRequest): Observable<AuthApiResponse<unknown>> {
    const body: ForgetPasswordRequest = {
      email: payload.email.trim(),
      otp: payload.otp.trim(),
      newPassword: payload.newPassword,
      confirmPass: payload.confirmPass,
    };
    return this.http
      .post<AuthApiResponse<unknown>>(`${this.authEndpoint}/forgetPassword`, body)
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * POST /api/Auth/changePassword
   */
  changePassword(payload: ChangePasswordRequest): Observable<AuthApiResponse<unknown>> {
    return this.http
      .post<AuthApiResponse<unknown>>(`${this.authEndpoint}/changePassword`, payload)
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * GET /api/Auth/getFullNameByPhone?phone=...&AppId=1
   */
  getFullNameByPhone(phone: string): Observable<AuthApiResponse<unknown>> {
    const params = new HttpParams()
      .set('phone', phone.trim())
      .set('AppId', this.appId.toString());

    return this.http
      .get<AuthApiResponse<unknown>>(`${this.authEndpoint}/getFullNameByPhone`, { params })
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * POST /api/Auth/google
   */
  googleLogin(idToken: string): Observable<AuthApiResponse<unknown>> {
    const body: GoogleLoginRequest = {
      appId: this.appId,
      idToken,
    };
    return this.http
      .post<AuthApiResponse<unknown>>(`${this.authEndpoint}/google`, body)
      .pipe(
        tap((res) => {
          const session = this.extractSessionFromResponse(res);
          if (session) {
            this.saveSession(session);
            this.cartService.syncGuestCartToServer().subscribe();
          }
        }),
        catchError((err) => this.handleError(err))
      );
  }

  /**
   * Lookup endpoints for Register form
   */
  getGovernments(): Observable<DropdownItem[]> {
    return this.http
      .get<DropdownItem[]>(`${this.commonDataEndpoint}/FillGovernmentsDropdown`)
      .pipe(
        map((res) => (Array.isArray(res) ? res : [])),
        catchError(() => of([] as DropdownItem[]))
      );
  }

  getCities(governmentId: number): Observable<DropdownItem[]> {
    if (!governmentId) {
      return of([]);
    }
    return this.http
      .get<DropdownItem[]>(`${this.commonDataEndpoint}/FillCitiesDropdown/${governmentId}`)
      .pipe(
        map((res) => (Array.isArray(res) ? res : [])),
        catchError(() => of([] as DropdownItem[]))
      );
  }

  /**
   * Logout and clear session safely
   */
  logout(): void {
    const deviceId = this.getStoredDeviceId();
    if (deviceId) {
      this.logOutDevice(deviceId).subscribe({
        error: () => {
          // Local logout proceeds regardless of remote device logout result
        },
      });
    }

    this.clearSession();
    this.cartService.getByUserId(false).subscribe();
  }

  getToken(): string | null {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  }

  private getStoredDeviceId(): number | null {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }
    const raw = localStorage.getItem(DEVICE_ID_STORAGE_KEY) || this.currentUser()?.deviceId;
    const parsed = Number(raw);
    return parsed && !isNaN(parsed) ? parsed : null;
  }

  private extractSessionFromResponse(
    res: unknown,
    fallback?: { mobile?: string; email?: string }
  ): AuthUserSession | null {
    if (!res || typeof res !== 'object') {
      return null;
    }

    const root = res as Record<string, unknown>;
    const payload =
      root['data'] && typeof root['data'] === 'object'
        ? (root['data'] as Record<string, unknown>)
        : root;

    const tokenCandidate =
      this.pickString(payload, ['token', 'accessToken', 'access_token', 'jwt', 'jwtToken']) ||
      this.pickString(root, ['token', 'accessToken', 'access_token', 'jwt', 'jwtToken']);

    if (!tokenCandidate) {
      return null;
    }

    const userObj =
      payload['user'] && typeof payload['user'] === 'object'
        ? (payload['user'] as Record<string, unknown>)
        : payload;

    return {
      token: tokenCandidate,
      fullName: this.pickString(userObj, ['fullName', 'name', 'displayName']),
      username: this.pickString(userObj, ['username', 'userName']),
      mobile: this.pickString(userObj, ['mobile', 'phone', 'phoneNumber']) || fallback?.mobile,
      email: this.pickString(userObj, ['email']) || fallback?.email,
      userId: this.pickNumber(userObj, ['userId', 'id']),
      deviceId: this.pickNumber(payload, ['deviceId']),
      raw: res,
    };
  }

  private pickString(obj: Record<string, unknown>, keys: string[]): string | undefined {
    for (const key of keys) {
      const val = obj[key];
      if (typeof val === 'string' && val.trim() !== '') {
        return val.trim();
      }
    }
    return undefined;
  }

  private pickNumber(obj: Record<string, unknown>, keys: string[]): number | undefined {
    for (const key of keys) {
      const val = obj[key];
      if (typeof val === 'number' && !isNaN(val)) {
        return val;
      }
    }
    return undefined;
  }

  private saveSession(session: AuthUserSession): void {
    this.currentUser.set(session);
    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.setItem(TOKEN_STORAGE_KEY, session.token);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(session));
        if (session.deviceId) {
          localStorage.setItem(DEVICE_ID_STORAGE_KEY, session.deviceId.toString());
        }
      } catch {
        // Ignore storage quota errors
      }
    }
  }

  private restoreSession(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    try {
      const token = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!token) {
        return;
      }
      const rawUser = localStorage.getItem(USER_STORAGE_KEY);
      if (rawUser) {
        const parsed = JSON.parse(rawUser) as AuthUserSession;
        this.currentUser.set({ ...parsed, token });
      } else {
        this.currentUser.set({ token });
      }
    } catch {
      this.clearSession();
    }
  }

  private clearSession(): void {
    this.currentUser.set(null);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(DEVICE_ID_STORAGE_KEY);
    }
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    let message = 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى.';
    if (error.error && typeof error.error === 'object' && 'message' in error.error) {
      const errObj = error.error as { message?: unknown; data?: unknown };
      if (typeof errObj.message === 'string' && errObj.message.trim() !== '') {
        message = errObj.message;
      }
      if (Array.isArray(errObj.data) && errObj.data.length > 0) {
        const details = errObj.data
          .map((item: unknown) => {
            if (item && typeof item === 'object') {
              const rec = item as { field?: unknown; error?: unknown };
              const field = typeof rec.field === 'string' ? rec.field : '';
              const err = typeof rec.error === 'string' && rec.error ? `: ${rec.error}` : '';
              return `${field}${err}`.trim();
            }
            return '';
          })
          .filter(Boolean);
        if (details.length > 0) {
          message = `${message} (${details.join('، ')})`;
        }
      }
    } else if (typeof error.error === 'string' && error.error.trim() !== '') {
      message = error.error;
    } else if (error.status === 0) {
      message = 'تعذر الاتصال بالخادم، تحقق من اتصال الشبكة.';
    }
    return throwError(() => new Error(message));
  }
}
