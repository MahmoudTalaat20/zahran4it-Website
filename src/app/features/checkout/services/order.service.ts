import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { CartService } from '../../cart/services/cart.service';
import { CreateOrderRequest, OrderApiResponse, OrderSummary } from '../models/order.model';

@Injectable({
  providedIn: 'root',
})
export class OrderService {
  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);
  private cartService = inject(CartService);

  readonly baseUrl = environment.apiBase;
  private readonly endpoint = `${this.baseUrl}/api/Orders`;

  /**
   * POST /api/Orders
   * إنشاء طلب شراء جديد من سلة المستخدم الحالية
   */
  createOrder(payload: CreateOrderRequest): Observable<OrderApiResponse<unknown>> {
    const body: CreateOrderRequest = {
      id: 0,
      orderDate: new Date().toISOString(),
      governmentId: payload.governmentId,
      cityId: payload.cityId,
      phone: payload.phone || null,
      address: payload.address || null,
      clientPhone: payload.clientPhone || payload.phone || null,
      clientMobile1: payload.clientMobile1 || payload.phone || null,
      clientMobile2: payload.clientMobile2 || null,
      discount: payload.discount ?? 0,
      deliveryDate: payload.deliveryDate ?? null,
      notes: payload.notes || null,
    };

    return this.http.post<OrderApiResponse<unknown>>(this.endpoint, body).pipe(
      tap(() => {
        this.cartService.getByUserId(false).subscribe();
      }),
      catchError((err) => this.handleError(err))
    );
  }

  /**
   * GET /api/Orders/GetMyOrders
   * جلب طلبات المستخدم الحالي
   */
  getMyOrders(pageSize = 20, pageNumber = 1): Observable<OrderSummary[]> {
    if (!isPlatformBrowser(this.platformId)) {
      return of([]);
    }

    const params = new HttpParams()
      .set('PageSize', pageSize.toString())
      .set('PageNumber', pageNumber.toString())
      .set('SortField', 'Id')
      .set('SortDirection', 'desc');

    return this.http.get<unknown>(`${this.endpoint}/GetMyOrders`, { params }).pipe(
      map((res) => this.extractOrdersList(res)),
      catchError((error) => {
        console.error('Error fetching my orders:', error);
        return of([] as OrderSummary[]);
      })
    );
  }

  /**
   * GET /api/Orders/GetOrderDetails/{orderId}
   */
  getOrderDetails(orderId: number): Observable<unknown> {
    return this.http
      .get<unknown>(`${this.endpoint}/GetOrderDetails/${orderId}`)
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * DELETE /api/Orders/{id}
   */
  deleteOrder(id: number): Observable<OrderApiResponse<unknown>> {
    return this.http
      .delete<OrderApiResponse<unknown>>(`${this.endpoint}/${id}`)
      .pipe(catchError((err) => this.handleError(err)));
  }

  private extractOrdersList(res: unknown): OrderSummary[] {
    if (Array.isArray(res)) {
      return res as OrderSummary[];
    }
    if (res && typeof res === 'object') {
      const obj = res as Record<string, unknown>;
      for (const key of ['items', 'result', 'data']) {
        if (Array.isArray(obj[key])) {
          return obj[key] as OrderSummary[];
        }
      }
    }
    return [];
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    if (error.status === 401 || error.status === 403) {
      return throwError(
        () => new Error('انتهت صلاحية الجلسة أو غير مصرح لك، يرجى تسجيل الدخول مرة أخرى لإتمام الطلب.')
      );
    }

    let message = 'حدث خطأ أثناء تنفيذ الطلب، يرجى المحاولة مرة أخرى.';
    if (error.error && typeof error.error === 'object') {
      const errObj = error.error as { message?: unknown; title?: unknown; data?: unknown };
      const baseMsg =
        typeof errObj.message === 'string' && errObj.message.trim() !== ''
          ? errObj.message
          : typeof errObj.title === 'string' && errObj.title.trim() !== ''
            ? errObj.title
            : '';
      if (baseMsg) {
        message = baseMsg;
      }

      if (Array.isArray(errObj.data) && errObj.data.length > 0) {
        const details = errObj.data
          .map((item: unknown) => {
            if (typeof item === 'string') return item;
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
      } else if (typeof errObj.data === 'string' && errObj.data.trim() !== '') {
        message = `${message} (${errObj.data.trim()})`;
      }
    } else if (typeof error.error === 'string' && error.error.trim() !== '') {
      message = error.error;
    } else if (error.status === 0) {
      message = 'تعذر الاتصال بالخادم، تحقق من اتصال الشبكة.';
    }
    return throwError(() => new Error(message));
  }
}
