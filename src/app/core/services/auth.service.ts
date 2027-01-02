import { Injectable, inject, signal, computed, PLATFORM_ID, DestroyRef } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { TOKEN_STORAGE_KEY, LEGACY_TOKEN_KEYS, isTokenExpired, tokenExpiryMs, readSessionToken, isPrivateRoute } from '../utils/session-token';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { resolveUploadedFileUrl } from '../utils/media-url.util';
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
  UpdateUserProfileRequest,
  ValidateOtpRequest,
} from '../models/auth.model';

const USER_STORAGE_KEY = 'zahran_auth_user';
const DEVICE_ID_STORAGE_KEY = 'zahran_device_id';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);
  private cartService = inject(CartService);
  private router = inject(Router);
  private expiryTimer: ReturnType<typeof setTimeout> | null = null;

  readonly appId = AUTH_APP_ID;
  readonly baseUrl = environment.apiBase;
  private readonly authEndpoint = `${this.baseUrl}/api/Auth`;
  private readonly usersEndpoint = `${this.baseUrl}/api/Users`;
  private readonly commonDataEndpoint = `${this.baseUrl}/api/CommonData`;

  currentUser = signal<AuthUserSession | null>(null);
  isAuthenticated = computed<boolean>(() => !!this.currentUser()?.token);
  readonly isAdmin = computed(() => {
    const user = this.currentUser();
    return this.isAuthenticated() && user?.userTypeId === 2;
  });
  displayName = computed<string>(() => {
    const user = this.currentUser();
    if (!user) return '';
    return user.fullName || user.username || user.mobile || user.email || 'حسابي';
  });

  constructor() {
    this.restoreSession();
    this.cartService.setSessionUser(this.getCurrentUserId());
    inject(DestroyRef).onDestroy(() => this.cancelExpiryTimer());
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
      .pipe(
        tap((res) => {
          const session = this.extractSessionFromResponse(res, {
            mobile: payload.mobile,
            email: payload.email,
          });
          if (session) {
            this.saveSession(session);
            this.cartService.syncGuestCartToServer(this.getCurrentUserId()).subscribe();
          }
        }),
        catchError((err) => this.handleError(err))
      );
  }

  /**
   * POST /api/Auth/login
   */
  login(payload: LoginRequest): Observable<AuthApiResponse<unknown>> {
    const loginIdentifier = payload.mobile.trim();
    const body: LoginRequest = {
      mobile: loginIdentifier,
      password: payload.password,
    };

    const fallback: { mobile?: string; email?: string } = {};
    if (this.sanitizePhoneNumber(loginIdentifier)) {
      fallback.mobile = loginIdentifier;
    } else if (loginIdentifier.includes('@')) {
      fallback.email = loginIdentifier;
    }

    return this.http.post<AuthApiResponse<unknown>>(`${this.authEndpoint}/login`, body).pipe(
      tap((res) => {
        const session = this.extractSessionFromResponse(res, fallback);
        if (session) {
          this.saveSession(session);
          this.cartService.syncGuestCartToServer(this.getCurrentUserId()).subscribe();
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
            this.cartService.syncGuestCartToServer(this.getCurrentUserId()).subscribe();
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
  }

  getToken(): string | null {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }
    const token = readSessionToken();
    return token && !isTokenExpired(token) ? token : null;
  }

  getCurrentUserId(): number | null {
    if (!this.getToken()) return null;
    const direct = this.currentUser()?.userId;
    if (direct && !isNaN(direct)) {
      return direct;
    }
    const token = this.getToken();
    if (!token || !isPlatformBrowser(this.platformId)) {
      return null;
    }
    try {
      const parts = token.split('.');
      if (parts.length < 2) return null;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64)) as Record<string, unknown>;
      const rawId = payload['uid'] ?? payload['uId'] ?? payload['userId'] ?? payload['nameid'] ?? payload['sub'];
      const num = Number(rawId);
      return num && !isNaN(num) ? num : null;
    } catch {
      return null;
    }
  }

  resolvePhotoUrl(path: string | null | undefined): string | null {
    return resolveUploadedFileUrl(path) || null;
  }

  /**
   * GET /api/Users/{id}
   * جلب بيانات المستخدم الحالية بما في ذلك الصورة الشخصية
   */
  fetchUserProfile(): Observable<AuthUserSession | null> {
    const sessionToken = this.getToken();
    const userId = this.getCurrentUserId();
    if (!userId) {
      return of(this.currentUser());
    }
    return this.http.get<unknown>(`${this.usersEndpoint}/${userId}`).pipe(
      map((res) => {
        const root = res && typeof res === 'object' ? (res as Record<string, unknown>) : {};
        const data =
          root['result'] && typeof root['result'] === 'object'
            ? (root['result'] as Record<string, unknown>)
            : root['data'] && typeof root['data'] === 'object'
              ? (root['data'] as Record<string, unknown>)
              : root;

        const existing = this.currentUser();
        if (!existing || existing.token !== sessionToken) return null;

        const apiMobile = this.sanitizePhoneNumber(
          this.pickString(data, ['mobile', 'phone', 'phoneNumber', 'mobile1', 'mobileNumber'])
        );
        const existingMobile = this.sanitizePhoneNumber(existing.mobile);

        const updated: AuthUserSession = {
          ...existing,
          userId,
          userTypeId: this.pickNumber(data, ['userTypeId']) ?? existing.userTypeId,
          fullName: this.pickString(data, ['fullName', 'fullname', 'name']) || existing.fullName,
          username: this.pickString(data, ['username', 'userName']) || existing.username,
          email: this.pickString(data, ['email']) || existing.email,
          mobile: apiMobile ?? existingMobile,
          photoURL: this.pickString(data, ['photoURL', 'photoUrl']) ?? existing.photoURL,
          defaultLang: this.pickString(data, ['defaultLang']) ?? existing.defaultLang,
          isInTop: typeof data['isInTop'] === 'boolean' ? data['isInTop'] : existing.isInTop,
          governmentId: this.pickNumber(data, ['governmentId']) ?? existing.governmentId,
          cityId: this.pickNumber(data, ['cityId']) ?? existing.cityId,
          address: this.pickString(data, ['address']) ?? existing.address,
        };
        this.saveSession(updated);
        return updated;
      }),
      catchError(() => of(this.currentUser()))
    );
  }

  /**
   * PUT /api/Users/{id}
   * تحديث البيانات الشخصية للمستخدم
   */
  updateUserProfile(payload: UpdateUserProfileRequest): Observable<AuthApiResponse<unknown>> {
    const userId = this.getCurrentUserId();
    if (!userId) {
      return throwError(() => new Error('تعذر تحديد معرف المستخدم الحالي.'));
    }

    const existing = this.currentUser();
    const body = {
      id: userId,
      userTypeId: existing?.userTypeId ?? 1,
      fullName: payload.fullName.trim(),
      email: payload.email.trim(),
      mobile: payload.mobile.trim(),
      defaultLang: payload.defaultLang || existing?.defaultLang || 'ar',
      isInTop: existing?.isInTop ?? false,
      governmentId: payload.governmentId ?? existing?.governmentId ?? 0,
      cityId: payload.cityId ?? existing?.cityId ?? 0,
      address: payload.address?.trim() ?? existing?.address ?? '',
    };

    let params = new HttpParams();
    if (payload.addressId && payload.addressId > 0) {
      params = params.set('addressId', payload.addressId.toString());
    }

    return this.http
      .put<AuthApiResponse<unknown>>(`${this.usersEndpoint}/${userId}`, body, { params })
      .pipe(
        tap(() => {
          const current = this.currentUser();
          if (current) {
            this.saveSession({
              ...current,
              userId,
              fullName: body.fullName,
              email: body.email,
              mobile: body.mobile,
              defaultLang: body.defaultLang,
              governmentId: body.governmentId,
              cityId: body.cityId,
              address: body.address,
            });
          }
        }),
        catchError((err) => this.handleError(err))
      );
  }

  /**
   * PUT /api/Users/UpdatePhoto/{id}
   */
  updateUserPhoto(
    base64String: string,
    photoTitle = 'profile-photo',
    photoDiscription = 'User profile photo'
  ): Observable<AuthApiResponse<unknown>> {
    const userId = this.getCurrentUserId();
    if (!userId) {
      return throwError(() => new Error('تعذر تحديد معرف المستخدم الحالي.'));
    }

    const body = {
      base64String,
      photoTitle,
      photoDiscription,
    };

    return this.http
      .put<AuthApiResponse<unknown>>(`${this.usersEndpoint}/UpdatePhoto/${userId}`, body)
      .pipe(
        tap((res) => {
          const existing = this.currentUser();
          if (existing) {
            const root = res && typeof res === 'object' ? (res as Record<string, unknown>) : {};
            const payload =
              root['data'] && typeof root['data'] === 'object'
                ? (root['data'] as Record<string, unknown>)
                : root;
            const returnedPhoto = this.pickString(payload, ['photoURL', 'photoUrl']);
            const nextPhoto = returnedPhoto || `data:image/jpeg;base64,${base64String}`;
            this.saveSession({ ...existing, userId, photoURL: nextPhoto });
          }
        }),
        catchError((err) => this.handleError(err))
      );
  }

  /**
   * DELETE /api/Users/DeletePhoto/{id}
   */
  deleteUserPhoto(): Observable<AuthApiResponse<unknown>> {
    const userId = this.getCurrentUserId();
    if (!userId) {
      return throwError(() => new Error('تعذر تحديد معرف المستخدم الحالي.'));
    }
    return this.http
      .delete<AuthApiResponse<unknown>>(`${this.usersEndpoint}/DeletePhoto/${userId}`)
      .pipe(
        tap(() => {
          const existing = this.currentUser();
          if (existing) {
            const updated: AuthUserSession = { ...existing, photoURL: undefined };
            this.saveSession(updated);
          }
        }),
        catchError((err) => this.handleError(err))
      );
  }

  private getStoredDeviceId(): number | null {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }
    const raw = localStorage.getItem(DEVICE_ID_STORAGE_KEY) || this.currentUser()?.deviceId;
    const parsed = Number(raw);
    return parsed && !isNaN(parsed) ? parsed : null;
  }

  sanitizePhoneNumber(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    if (!trimmed || trimmed.includes('@') || /[a-zA-Z\u0600-\u06FF]/.test(trimmed)) {
      return undefined;
    }
    const digitsOnly = trimmed.replace(/\D/g, '');
    if (digitsOnly.length < 8 || digitsOnly.length > 15) {
      return undefined;
    }
    if (!/^\+?[\d\s()-]+$/.test(trimmed)) {
      return undefined;
    }
    return trimmed;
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

    if (!tokenCandidate || isTokenExpired(tokenCandidate) || payload['isAuthenticated'] === false) {
      return null;
    }

    const userObj =
      payload['user'] && typeof payload['user'] === 'object'
        ? (payload['user'] as Record<string, unknown>)
        : payload;

    const apiMobile =
      this.sanitizePhoneNumber(
        this.pickString(userObj, ['mobile', 'phone', 'phoneNumber', 'mobile1', 'mobileNumber'])
      ) ??
      this.sanitizePhoneNumber(
        this.pickString(payload, ['mobile', 'phone', 'phoneNumber', 'mobile1', 'mobileNumber'])
      );
    const fallbackMobile = this.sanitizePhoneNumber(fallback?.mobile);

    return {
      token: tokenCandidate.trim(),
      userTypeId: this.pickNumber(userObj, ['userTypeId']),
      isAdmin: userObj['isAdmin'] === true,
      fullName: this.pickString(userObj, ['fullName', 'fullname', 'name', 'displayName']),
      username: this.pickString(userObj, ['username', 'userName']),
      mobile: apiMobile ?? fallbackMobile,
      email: this.pickString(userObj, ['email']) || fallback?.email,
      photoURL: this.pickString(userObj, ['photoURL', 'photoUrl']),
      userId: this.pickNumber(userObj, ['userId', 'uId', 'id']),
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
    const cleaned: AuthUserSession = {
      ...session,
      mobile: this.sanitizePhoneNumber(session.mobile),
    };
    const previousToken = this.currentUser()?.token;
    if (previousToken && previousToken !== cleaned.token) this.cartService.resetForSession();
    this.currentUser.set(cleaned);
    this.scheduleExpiry(cleaned.token);
    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.setItem(TOKEN_STORAGE_KEY, cleaned.token);
        for (const key of LEGACY_TOKEN_KEYS) localStorage.removeItem(key);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(cleaned));
        if (cleaned.deviceId) {
          localStorage.setItem(DEVICE_ID_STORAGE_KEY, cleaned.deviceId.toString());
        } else {
          localStorage.removeItem(DEVICE_ID_STORAGE_KEY);
        }
      } catch {
        // Ignore storage quota errors
      }
      this.cartService.setSessionUser(this.getCurrentUserId());
    }
  }

  private restoreSession(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    try {
      const token = readSessionToken();
      if (!token || isTokenExpired(token)) {
        this.clearSession();
        return;
      }
      const rawUser = localStorage.getItem(USER_STORAGE_KEY);
      if (rawUser) {
        const parsed = JSON.parse(rawUser) as AuthUserSession;
        const sanitizedMobile = this.sanitizePhoneNumber(parsed.mobile);
        const cleanedSession: AuthUserSession = {
          ...parsed,
          token,
          mobile: sanitizedMobile,
        };
        this.currentUser.set(cleanedSession);
        if (parsed.mobile !== sanitizedMobile) {
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(cleanedSession));
        }
      } else {
        this.currentUser.set({ token });
      }
      this.scheduleExpiry(token);
    } catch {
      this.clearSession();
    }
  }

  // Clear only the session whose request was rejected; an old response must not log out a new login.
  expireSession(expectedToken: string, redirect = true): void {
    if (this.currentUser()?.token !== expectedToken && readSessionToken() !== expectedToken) return;
    if (readSessionToken() && readSessionToken() !== expectedToken) return;
    this.clearSession();
    if (redirect && isPrivateRoute(this.router.url)) {
      void this.router.navigate(['/auth/login'], { queryParams: { returnUrl: this.router.url, expired: '1' } });
    }
  }

  validateSession(): boolean {
    const token = this.currentUser()?.token;
    if (!token) return false;
    if (isTokenExpired(token)) {
      this.expireSession(token, false);
      return false;
    }
    return true;
  }

  private cancelExpiryTimer(): void {
    if (this.expiryTimer !== null) clearTimeout(this.expiryTimer);
    this.expiryTimer = null;
  }

  private scheduleExpiry(token: string): void {
    this.cancelExpiryTimer();
    if (!isPlatformBrowser(this.platformId)) return;
    const expiry = tokenExpiryMs(token);
    if (expiry === null) return;
    this.expiryTimer = setTimeout(() => {
      if (this.currentUser()?.token !== token) return;
      if (isTokenExpired(token)) this.expireSession(token);
      else this.scheduleExpiry(token);
    }, Math.min(2147483647, Math.max(0, expiry - Date.now())));
  }

  private clearSession(): void {
    this.cancelExpiryTimer();
    this.currentUser.set(null);
    if (isPlatformBrowser(this.platformId)) {
      try {
        for (const key of [TOKEN_STORAGE_KEY, USER_STORAGE_KEY, DEVICE_ID_STORAGE_KEY, ...LEGACY_TOKEN_KEYS]) {
          localStorage.removeItem(key);
        }
      } catch { /* storage can be unavailable */ }
      this.cartService.resetForSession();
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
