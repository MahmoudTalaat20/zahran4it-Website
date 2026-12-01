import { HttpInterceptorFn } from '@angular/common/http';

export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  // إضافة هيدر Accept-Language: ar لكل الطلبات المتجهة إلى سيرفر الـ API
  if (req.url.includes('192.168.1.150:500')) {
    const cloned = req.clone({
      setHeaders: {
        'Accept-Language': 'ar',
      },
    });
    return next(cloned);
  }
  return next(req);
};
