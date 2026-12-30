import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injector, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { catchError, finalize, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoadingService, SKIP_GLOBAL_LOADING } from '../services/loading.service';
import { AuthService } from '../services/auth.service';
import { isProtectedApiRequest, isTokenExpired, readSessionToken } from '../utils/session-token';

export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  const platformId = inject(PLATFORM_ID);
  const loadingService = inject(LoadingService);
  const injector = inject(Injector);
  const apiPrefix = environment.apiBase.replace(/\/+$/, '') + '/api/';
  if (!req.url.startsWith(apiPrefix)) return next(req);

  const browser = isPlatformBrowser(platformId);
  const path = req.url.slice(apiPrefix.length).split('?')[0];
  const protectedRequest = isProtectedApiRequest(path, req.method);
  const token = browser ? readSessionToken() : null;
  // Resolve AuthService only when needed, after capturing the request's session.
  const expire = () => { if (token) injector.get(AuthService).expireSession(token); };
  const expired = !!token && isTokenExpired(token);
  if (expired) {
    expire();
    if (protectedRequest) return throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Session expired', url: req.url }));
  }

  const headers: Record<string, string> = { 'Accept-Language': 'ar' };
  if (token && !expired) headers['Authorization'] = /^Bearer\s/i.test(token) ? token : `Bearer ${token}`;
  const loader = browser && !req.context.get(SKIP_GLOBAL_LOADING);
  if (loader) loadingService.show();
  return next(req.clone({ withCredentials: true, setHeaders: headers })).pipe(
    catchError(error => {
      if (token && !expired && protectedRequest && error instanceof HttpErrorResponse && error.status === 401) expire();
      return throwError(() => error);
    }),
    finalize(() => { if (loader) loadingService.hide(); })
  );
};
