import { HttpInterceptorFn } from '@angular/common/http';
import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { finalize } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { LoadingService, SKIP_GLOBAL_LOADING } from '../services/loading.service';

export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  const platformId = inject(PLATFORM_ID);
  const loadingService = inject(LoadingService);
  // Do not send tokens to a URL that only shares the hostname prefix.
  const apiPrefix = environment.apiBase.replace(/\/+$/, '') + '/api/';
  const isApiRequest = req.url.startsWith(apiPrefix);
  const shouldShowLoader =
    isPlatformBrowser(platformId) &&
    isApiRequest &&
    !req.context.get(SKIP_GLOBAL_LOADING);

  // إضافة هيدر Accept-Language: ar والتوكن (إن وجد) لكل الطلبات المتجهة إلى سيرفر الـ API
  if (isApiRequest) {
    const headers: Record<string, string> = {
      'Accept-Language': 'ar',
    };

    if (isPlatformBrowser(platformId)) {
      const token =
        localStorage.getItem('token') ||
        localStorage.getItem('authToken') ||
        localStorage.getItem('access_token') ||
        localStorage.getItem('zahran_token');

      if (token && token.trim() !== '') {
        headers['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
      }
    }

    const cloned = req.clone({
      withCredentials: true,
      setHeaders: headers,
    });

    if (shouldShowLoader) {
      loadingService.show();
      return next(cloned).pipe(finalize(() => loadingService.hide()));
    }
    return next(cloned);
  }
  return next(req);
};
