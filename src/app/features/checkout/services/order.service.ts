import { Injectable, inject, signal, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { defer, concatMap, take, timeout, Observable, of, throwError } from 'rxjs';
import { catchError, finalize, map, tap } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { CartService } from '../../cart/services/cart.service';
import { AuthService } from "../../../core/services/auth.service";
import { DropdownItem } from "../../../core/models/auth.model";
import { CreateOrderRequest, PendingPayment, OrderApiResponse, OrderSummary } from '../models/order.model';

@Injectable({
  providedIn: 'root',
})
export class OrderService {
  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);
  private cartService = inject(CartService);

  private auth = inject(AuthService);
  private creating = false;
  private readonly notices = signal(new Map<string, string>());

  private cartKey(): string {
    const ids = this.cartService.items().map(item => item.id).sort().join(',');
    return 'checkout:' + (this.auth.currentUser()?.userId ?? 'session') + ':' + ids;
  }

  private notice(key: string): string {
    const local = this.notices().get(key);
    if (local !== undefined) return local;
    try { return sessionStorage.getItem(key) ?? ''; } catch { return ''; }
  }
  readonly orderUncertain = () => this.notice(this.cartKey());

  private remember(key: string, message: string): void {
    this.notices.update(previous => new Map(previous).set(key, message));
    try {
      if (message) sessionStorage.setItem(key, message);
      else sessionStorage.removeItem(key);
    } catch { /* In-memory guard remains active when storage is unavailable. */ }
  }

  readonly baseUrl = environment.apiBase;
  private readonly endpoint = `${this.baseUrl}/api/Orders`;

  private readonly phonesUrl = this.baseUrl + '/api/PhoneVerifications';

  verifiedNumbers(): Observable<string[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<{ result: string[] }>(this.phonesUrl + '/GetAllNumbersForUser').pipe(
      tap(res => this.checkResponse(res)),
      map(res => [...new Set(res.result.map(phone => phone.trim()).filter(Boolean))]),
      catchError(err => this.handleError(err))
    );
  }

  verifyPhone(phone: string, otp?: string) {
    const action = otp === undefined ? 'RecievePhoneVerification' : 'CheckVerified';
    const body = otp === undefined ? { phone } : { phone, otp };
    return this.http.post<unknown>(this.phonesUrl + '/' + action, body).pipe(
      tap(res => this.checkResponse(res)),
      catchError(err => this.handleError(err))
    );
  }

  private checkResponse(res: unknown): void {
    const response = res as Record<string, unknown> | null;
    if (res === false || ['success', 'isSuccess', 'result', 'data', 'isVerified'].some(key => response?.[key] === false)) {
      throw new HttpErrorResponse({ error: res });
    }
  }

  paymentMethods(): Observable<DropdownItem[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<DropdownItem[]>(this.baseUrl + '/api/CommonData/FillPaymentMethodsDropdown').pipe(
      timeout(15000),
      map(rows => Array.isArray(rows)
        ? rows.filter(row => Number.isInteger(row?.id) && row.id > 0 && typeof row.name === 'string' && row.name.trim())
        : []),
    );
  }

  // Swagger documents HTTP 200 but no response schema. Never infer an ID from the latest order.
  private receipt(value: unknown): Record<string, unknown> {
    this.checkResponse(value);
    const wrapper = value as OrderApiResponse | null;
    const data = wrapper?.result;
    this.checkResponse(data);
    return data && typeof data === 'object' ? data as Record<string, unknown> : {};
  }

  createOrder(payload: CreateOrderRequest, paymentMethodId: number): Observable<number> {
    return defer(() => {
      if (this.cartService.pendingSync() || this.cartService.isSyncing()) {
        return throwError(() => new Error('أكمل مزامنة سلة المشتريات قبل إتمام الطلب.'));
      }
      const key = this.cartKey();
      if (this.creating || this.notice(key) || !Number.isInteger(paymentMethodId) || paymentMethodId <= 0) {
        return throwError(() => new Error('راجع طريقة الدفع وحالة الطلب السابق.'));
      }
      const body: CreateOrderRequest = {
        id: 0, orderDate: new Date().toISOString(), governmentId: payload.governmentId,
        cityId: payload.cityId, address: payload.address, clientPhone: payload.clientPhone,
        deliveryDate: payload.deliveryDate, notes: payload.notes, discount: 0,
      };
      this.creating = true;
      let orderReceived = false;
      this.remember(key, 'قد يكون الطلب قد سُجّل. راجع طلباتك قبل أي محاولة أخرى.');
      return this.http.post<unknown>(this.endpoint, body).pipe(
        timeout(30000), take(1),
        concatMap(response => {
          orderReceived = true;
          const receipt = this.receipt(response);
          const orderId = receipt['id'];
          if (typeof orderId !== 'number' || !Number.isSafeInteger(orderId) || orderId <= 0) {
            throw new Error('Missing explicit orderId');
          }
          this.remember(key, 'طلب رقم ' + orderId + ' — تعذّر تأكيد تسجيل طريقة الدفع. راجع الدعم ولا تعِد الطلب.');
          const status = receipt['orderStutusId'] ?? receipt['orderStatusId'];
          const amount = receipt['totalAmount'];
          if (status !== 3 || key !== this.cartKey() ||
              typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
            throw new Error('Unconfirmed order status or amount');
          }
          // No external transaction has taken place at registration.
          const payment: PendingPayment = {
            id: 0, orderId, paymentMethodId, paymentStatusId: 1, amount, transactionID: 'string',
          };
          return this.http.post<unknown>(this.baseUrl + '/api/Payments', payment).pipe(
            timeout(30000), take(1),
            map(result => {
              const saved = this.receipt(result);
              const paymentId = saved['id'];
              if (typeof paymentId !== 'number' || !Number.isSafeInteger(paymentId) || paymentId <= 0 ||
                  saved['amount'] !== amount || saved['orderId'] !== orderId || saved['paymentMethodId'] !== paymentMethodId ||
                  saved['paymentStatusId'] !== 1) throw new Error('Unconfirmed payment registration');
              return orderId;
            }),
          );
        }),
        tap(id => {
          this.remember(key, 'تم تسجيل الطلب رقم ' + id + '. راجع طلباتك.');
          if (key === this.cartKey()) this.cartService.getByUserId(false).subscribe({ error: () => {} });
        }),
        catchError((err: HttpErrorResponse) => {
          if (!orderReceived && [400, 401, 403, 422].includes(err.status)) {
            this.remember(key, '');
            return this.handleError(err);
          }
          return throwError(() => new Error(this.notice(key)));
        }),
        finalize(() => { this.creating = false; }),
      );
    });
  }

  /**
   * GET /api/Orders/GetMyOrders
   * جلب طلبات المستخدم الحالي
   */
  getMyOrders(pageSize = 20, pageNumber = 1): Observable<OrderSummary[]> {
    return this.getMyOrdersPage({ pageSize, pageNumber }).pipe(map((res) => res.items));
  }

  /**
   * GET /api/Orders/GetMyOrders (Paginated + Server-side Search & Status Filter)
   */
  getMyOrdersPage(options?: {
    pageNumber?: number;
    pageSize?: number;
    searchValue?: string;
    statusId?: number;
  }): Observable<{ items: OrderSummary[]; totalCount: number | null; totalPages: number | null; hasMore: boolean }> {
    if (!isPlatformBrowser(this.platformId)) {
      return of({ items: [], totalCount: 0, totalPages: 0, hasMore: false });
    }

    const pageNumber = options?.pageNumber && options.pageNumber > 0 ? options.pageNumber : 1;
    const pageSize = options?.pageSize && options.pageSize > 0 ? options.pageSize : 10;

    let params = new HttpParams()
      .set('PageSize', pageSize.toString())
      .set('PageNumber', pageNumber.toString())
      .set('SortField', 'Id')
      .set('SortDirection', 'desc');

    const cleanedSearch = options?.searchValue?.trim().replace(/^#/, '');
    if (cleanedSearch) {
      params = params.set('SearchValue', cleanedSearch);
    }

    if (options?.statusId && options.statusId > 0) {
      params = params.set('OrderStutusId', options.statusId.toString());
    }

    return this.http.get<unknown>(`${this.endpoint}/GetMyOrders`, { params }).pipe(
      tap((res) => this.checkResponse(res)),
      map((res) => {
        const items = this.extractOrdersList(res);
        const obj = res && typeof res === 'object' ? (res as Record<string, unknown>) : {};
        const nested =
          obj['result'] && typeof obj['result'] === 'object' && !Array.isArray(obj['result'])
            ? (obj['result'] as Record<string, unknown>)
            : {};

        const rawCount =
          obj['itemsCount'] ?? obj['totalCount'] ?? nested['itemsCount'] ?? nested['totalCount'];
        const totalCount =
          typeof rawCount === 'number' && Number.isFinite(rawCount) && rawCount >= 0
            ? rawCount
            : null;

        const rawPages = obj['totalPages'] ?? nested['totalPages'];
        const totalPages =
          typeof rawPages === 'number' && Number.isFinite(rawPages) && rawPages >= 0
            ? rawPages
            : totalCount !== null
              ? Math.max(1, Math.ceil(totalCount / pageSize))
              : null;

        const hasMore =
          totalPages !== null
            ? pageNumber < totalPages
            : totalCount !== null
              ? pageNumber * pageSize < totalCount
              : items.length === pageSize;

        return { items, totalCount, totalPages, hasMore };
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

  /**
   * POST /api/Orders/CancelOrder?orderId={orderId}
   * إلغاء الطلب من قِبل العميل
   */
  cancelOrder(orderId: number): Observable<OrderApiResponse<unknown>> {
    const params = new HttpParams().set('orderId', orderId.toString());
    return this.http
      .post<OrderApiResponse<unknown>>(`${this.endpoint}/CancelOrder`, null, { params })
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
