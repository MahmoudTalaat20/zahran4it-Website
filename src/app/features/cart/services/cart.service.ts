import { Injectable, inject, signal, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Observable, of, forkJoin } from 'rxjs';
import { catchError, map, tap, finalize, switchMap } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { SKIP_GLOBAL_LOADING } from '../../../core/services/loading.service';
import { PRODUCT_PLACEHOLDER } from '../../products/services/product.service';
import {
  CartItem,
  CartItemMeta,
  CartItemsResponse,
  CartItemSingleResponse,
  CreateCartItemRequest,
  UpdateCartItemRequest,
  UserCartResponse,
} from '../models/cart-item.model';

const GUEST_CART_STORAGE_KEY = 'zahran_guest_cart';

@Injectable({
  providedIn: 'root',
})
export class CartService {
  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);

  readonly baseUrl = environment.apiBase;
  private readonly endpoint = `${this.baseUrl}/api/UserCartItems`;

  // Reactive cart state
  items = signal<CartItem[]>([]);
  totalCount = signal<number>(0);
  totalPrice = signal<number>(0);
  isLoading = signal<boolean>(false);
  hasError = signal<boolean>(false);
  errorMessage = signal<string>('تعذر تحميل سلة المشتريات، يرجى المحاولة مرة أخرى.');
  lastActionError = signal<string | null>(null);
  updatingIds = signal<Set<number>>(new Set());
  badgePulse = signal<boolean>(false);
  isGuestMode = signal<boolean>(false);

  private pulseTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * GET /api/UserCartItems
   * جلب جميع عناصر السلة
   */
  getAllCartItems(): Observable<CartItem[]> {
    return this.http.get<CartItemsResponse>(this.endpoint).pipe(
      map((res) => (res?.items || []).filter((item) => !item.isDeleted)),
      catchError((error) => {
        if (this.isAuthError(error)) {
          return of(this.readGuestCart());
        }
        console.error('Error fetching all cart items:', error);
        return of([] as CartItem[]);
      })
    );
  }

  /**
   * GET /api/UserCartItems/GetByUserId
   * جلب سلة المستخدم الحالي مع العدد الإجمالي والسعر الإجمالي
   * في حالة عدم تسجيل الدخول (401)، يتم التحويل تلقائياً لسلة الزائر المحلية
   */
  getByUserId(showLoading = true): Observable<UserCartResponse> {
    if (!isPlatformBrowser(this.platformId)) {
      return of({ result: [], totalCount: 0, totalPrice: 0 });
    }

    if (showLoading) {
      this.isLoading.set(true);
    }
    this.hasError.set(false);

    const options = showLoading
      ? {}
      : { context: new HttpContext().set(SKIP_GLOBAL_LOADING, true) };

    return this.http.get<UserCartResponse>(`${this.endpoint}/GetByUserId`, options).pipe(
      tap((res) => {
        this.isGuestMode.set(false);
        const activeItems = (res?.result || []).filter((item) => !item.isDeleted);
        const computedCount =
          res?.totalCount ?? activeItems.reduce((sum, item) => sum + (item.quantity || 0), 0);
        const computedPrice =
          res?.totalPrice ?? activeItems.reduce((sum, item) => sum + this.getItemTotal(item), 0);

        this.items.set(activeItems);
        this.totalCount.set(computedCount);
        this.totalPrice.set(computedPrice);
      }),
      catchError((error) => {
        if (this.isAuthError(error)) {
          this.isGuestMode.set(true);
          const guestRes = this.syncFromGuestCart();
          return of(guestRes);
        }

        console.error('Error fetching user cart:', error);
        this.hasError.set(true);
        return of({ result: [], totalCount: 0, totalPrice: 0 });
      }),
      finalize(() => {
        if (showLoading) {
          this.isLoading.set(false);
        }
      })
    );
  }

  /**
   * GET /api/UserCartItems/{id}
   * جلب عنصر محدد في السلة
   */
  getCartItemById(id: number): Observable<CartItem | null> {
    if (!id || isNaN(id)) {
      return of(null);
    }
    return this.http
      .get<CartItemSingleResponse | CartItem>(`${this.endpoint}/${id}`)
      .pipe(
        map((res) => {
          if (res && 'result' in res) {
            return res.result || null;
          }
          return (res as CartItem) || null;
        }),
        catchError((error) => {
          if (this.isAuthError(error)) {
            return of(this.readGuestCart().find((i) => i.id === id) || null);
          }
          console.error(`Error fetching cart item ${id}:`, error);
          return of(null);
        })
      );
  }

  /**
   * POST /api/UserCartItems
   * إضافة منتج أو باقة إلى السلة
   */
  addToCart(payload: CreateCartItemRequest, meta?: CartItemMeta): Observable<boolean> {
    this.lastActionError.set(null);
    const body: CreateCartItemRequest = {
      productId: payload.productId && payload.productId > 0 ? payload.productId : null,
      packageId: payload.packageId && payload.packageId > 0 ? payload.packageId : null,
    };

    if (this.isGuestMode()) {
      this.addToGuestCart(body, meta);
      return of(true);
    }

    return this.http
      .post(this.endpoint, body, {
        context: new HttpContext().set(SKIP_GLOBAL_LOADING, true),
      })
      .pipe(
        tap(() => {
          this.triggerBadgePulse();
          this.getByUserId(false).subscribe();
        }),
        map(() => true),
        catchError((error) => {
          if (this.isAuthError(error)) {
            this.isGuestMode.set(true);
            this.addToGuestCart(body, meta);
            return of(true);
          }
          const msg = this.extractErrorMessage(error);
          this.lastActionError.set(msg);
          console.error('Error adding item to cart:', error);
          return of(false);
        })
      );
  }

  /**
   * PUT /api/UserCartItems/{id}
   * تحديث كمية عنصر في السلة
   */
  updateCartItem(id: number, payload: UpdateCartItemRequest): Observable<boolean> {
    this.setItemUpdating(id, true);

    const body: UpdateCartItemRequest = {
      productId: payload.productId && payload.productId > 0 ? payload.productId : null,
      packageId: payload.packageId && payload.packageId > 0 ? payload.packageId : null,
      quantity: payload.quantity,
    };

    if (this.isGuestMode()) {
      this.updateGuestCartItem(id, body.quantity);
      this.setItemUpdating(id, false);
      return of(true);
    }

    return this.http
      .put(`${this.endpoint}/${id}`, body, {
        context: new HttpContext().set(SKIP_GLOBAL_LOADING, true),
      })
      .pipe(
      tap(() => {
        this.triggerBadgePulse();
        this.getByUserId(false).subscribe();
      }),
      map(() => true),
      catchError((error) => {
        if (this.isAuthError(error)) {
          this.isGuestMode.set(true);
          this.updateGuestCartItem(id, body.quantity);
          return of(true);
        }
        console.error(`Error updating cart item ${id}:`, error);
        return of(false);
      }),
      finalize(() => {
        this.setItemUpdating(id, false);
      })
    );
  }

  /**
   * DELETE /api/UserCartItems/{id}
   * حذف عنصر من السلة
   */
  deleteCartItem(id: number): Observable<boolean> {
    this.setItemUpdating(id, true);

    if (this.isGuestMode()) {
      this.deleteGuestCartItem(id);
      this.setItemUpdating(id, false);
      return of(true);
    }

    return this.http
      .delete(`${this.endpoint}/${id}`, {
        context: new HttpContext().set(SKIP_GLOBAL_LOADING, true),
      })
      .pipe(
      tap(() => {
        this.triggerBadgePulse();
        this.getByUserId(false).subscribe();
      }),
      map(() => true),
      catchError((error) => {
        if (this.isAuthError(error)) {
          this.isGuestMode.set(true);
          this.deleteGuestCartItem(id);
          return of(true);
        }
        console.error(`Error deleting cart item ${id}:`, error);
        return of(false);
      }),
      finalize(() => {
        this.setItemUpdating(id, false);
      })
    );
  }

  /**
   * التحقق مما إذا كان العنصر قيد التحديث حالياً
   */
  isItemUpdating(id: number): boolean {
    return this.updatingIds().has(id);
  }

  /**
   * مزامنة عناصر سلة الزائر (إن وجدت) مع حساب المستخدم بعد تسجيل الدخول
   */
  syncGuestCartToServer(): Observable<UserCartResponse> {
    if (!isPlatformBrowser(this.platformId)) {
      return of({ result: [], totalCount: 0, totalPrice: 0 });
    }

    const guestItems = this.readGuestCart().filter((i) => !i.isDeleted);
    if (guestItems.length === 0) {
      return this.getByUserId(false);
    }

    this.isGuestMode.set(false);
    const addRequests = guestItems.map((item) =>
      this.http
        .post(
          this.endpoint,
          {
            productId: item.productId && item.productId > 0 ? item.productId : null,
            packageId: item.packageId && item.packageId > 0 ? item.packageId : null,
          },
          { context: new HttpContext().set(SKIP_GLOBAL_LOADING, true) }
        )
        .pipe(catchError(() => of(null)))
    );

    return forkJoin(addRequests).pipe(
      tap(() => {
        try {
          localStorage.removeItem(GUEST_CART_STORAGE_KEY);
        } catch {
          // Ignore storage error
        }
      }),
      switchMap(() => this.getByUserId(false))
    );
  }

  /**
   * بناء مسار الصورة مع الرجوع للصورة الافتراضية
   */
  imageUrl(path: string | null | undefined): string {
    if (!path || !path.trim() || path === 'null') {
      return PRODUCT_PLACEHOLDER.DEFAULT;
    }
    const trimmed = path.trim();
    if (trimmed.startsWith('http')) {
      return trimmed;
    }
    const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    return `${environment.apiBase}${cleanPath}`;
  }

  getItemName(item: CartItem, isArabic = true): string {
    if (item.packageId) {
      return isArabic
        ? item.packageName_Ar || item.packageName_En || item.name_Ar || item.name_En || 'باقة'
        : item.packageName_En || item.packageName_Ar || item.name_En || item.name_Ar || 'Package';
    }
    return isArabic
      ? item.name_Ar || item.name_En || 'منتج'
      : item.name_En || item.name_Ar || 'Product';
  }

  getItemImage(item: CartItem): string {
    const raw = item.packageId ? item.packageURL || item.productURL : item.productURL || item.packageURL;
    return this.imageUrl(raw);
  }

  hasCustomImage(item: CartItem): boolean {
    const raw = item.packageId ? item.packageURL || item.productURL : item.productURL || item.packageURL;
    return !!(raw && raw.trim() !== '' && raw !== 'null');
  }

  getUnitPrice(item: CartItem): number {
    if (item.packageId && item.packagePrice != null) {
      return item.packagePrice;
    }
    return item.productPrice ?? item.packagePrice ?? 0;
  }

  getItemTotal(item: CartItem): number {
    if (item.total != null && item.total > 0) {
      return item.total;
    }
    return this.getUnitPrice(item) * (item.quantity || 0);
  }

  private isAuthError(error: unknown): boolean {
    return error instanceof HttpErrorResponse && (error.status === 401 || error.status === 403);
  }

  private extractErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.error && typeof error.error === 'object') {
        const obj = error.error as { message?: unknown; title?: unknown; detail?: unknown };
        if (typeof obj.message === 'string' && obj.message.trim() !== '') {
          return obj.message;
        }
        if (typeof obj.detail === 'string' && obj.detail.trim() !== '') {
          return obj.detail;
        }
        if (typeof obj.title === 'string' && obj.title.trim() !== '') {
          return obj.title;
        }
      }
      if (typeof error.error === 'string' && error.error.trim() !== '') {
        return error.error;
      }
      return `HTTP ${error.status}`;
    }
    return 'تعذرت الإضافة إلى السلة';
  }

  private readGuestCart(): CartItem[] {
    if (!isPlatformBrowser(this.platformId)) {
      return [];
    }
    try {
      const raw = localStorage.getItem(GUEST_CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeGuestCart(items: CartItem[]): UserCartResponse {
    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(items));
      } catch {
        // Ignore storage quota errors
      }
    }
    return this.applyGuestState(items);
  }

  private syncFromGuestCart(): UserCartResponse {
    return this.applyGuestState(this.readGuestCart());
  }

  private applyGuestState(list: CartItem[]): UserCartResponse {
    const activeItems = list.filter((i) => !i.isDeleted);
    const totalCount = activeItems.reduce((sum, item) => sum + (item.quantity || 0), 0);
    const totalPrice = activeItems.reduce((sum, item) => sum + this.getItemTotal(item), 0);

    this.items.set(activeItems);
    this.totalCount.set(totalCount);
    this.totalPrice.set(totalPrice);

    return { result: activeItems, totalCount, totalPrice };
  }

  private addToGuestCart(body: CreateCartItemRequest, meta?: CartItemMeta): void {
    const list = this.readGuestCart();
    const productId = body.productId && body.productId > 0 ? body.productId : null;
    const packageId = body.packageId && body.packageId > 0 ? body.packageId : null;

    const existing = list.find(
      (i) => !i.isDeleted && i.productId === productId && i.packageId === packageId
    );

    if (existing) {
      existing.quantity += 1;
      existing.total = this.getUnitPrice(existing) * existing.quantity;
    } else {
      const unitPrice = packageId ? (meta?.packagePrice ?? 0) : (meta?.productPrice ?? 0);
      const nextId = Date.now();
      list.push({
        id: nextId,
        rowNo: list.length + 1,
        userId: 0,
        fullName: null,
        productId,
        name_Ar: meta?.name_Ar ?? null,
        name_En: meta?.name_En ?? null,
        productURL: meta?.productURL ?? null,
        packageId,
        packageName_Ar: meta?.packageName_Ar ?? null,
        packageName_En: meta?.packageName_En ?? null,
        packageURL: meta?.packageURL ?? null,
        quantity: 1,
        productPrice: meta?.productPrice ?? null,
        packagePrice: meta?.packagePrice ?? null,
        total: unitPrice,
        isDeleted: false,
      });
    }

    this.writeGuestCart(list);
    this.triggerBadgePulse();
  }

  private updateGuestCartItem(id: number, quantity: number): void {
    const list = this.readGuestCart();
    const idx = list.findIndex((i) => i.id === id);
    if (idx !== -1) {
      if (quantity <= 0) {
        list.splice(idx, 1);
      } else {
        list[idx].quantity = quantity;
        list[idx].total = this.getUnitPrice(list[idx]) * quantity;
      }
      this.writeGuestCart(list);
      this.triggerBadgePulse();
    }
  }

  private deleteGuestCartItem(id: number): void {
    const list = this.readGuestCart().filter((i) => i.id !== id);
    this.writeGuestCart(list);
    this.triggerBadgePulse();
  }

  private setItemUpdating(id: number, updating: boolean): void {
    this.updatingIds.update((current) => {
      const next = new Set(current);
      if (updating) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  private triggerBadgePulse(): void {
    if (this.pulseTimer) {
      clearTimeout(this.pulseTimer);
    }
    this.badgePulse.set(false);
    setTimeout(() => {
      this.badgePulse.set(true);
      this.pulseTimer = setTimeout(() => {
        this.badgePulse.set(false);
      }, 600);
    }, 10);
  }
}
