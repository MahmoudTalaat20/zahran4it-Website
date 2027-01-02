import { Injectable, inject, signal, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Observable, of, defer, from, firstValueFrom, shareReplay, timeout } from 'rxjs';
import { catchError, map, tap, finalize } from 'rxjs/operators';
import { isTokenExpired, readSessionToken } from '../../../core/utils/session-token';
import { environment } from '../../../../environments/environment';
import { resolveUploadedFileUrl } from '../../../core/utils/media-url.util';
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
// Store a target before the first mutation, so a lost response cannot cause a second increment.
type GuestCartItem = CartItem & { sync?: { userId: number; target: number; postAttempted: boolean } };
const sameItem = (a: CartItem, b: CartItem) =>
  (a.productId || null) === (b.productId || null) && (a.packageId || null) === (b.packageId || null);
const emptyCart = (): UserCartResponse => ({ result: [], totalCount: 0, totalPrice: 0 });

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

  readonly isSyncing = signal(false);
  readonly pendingSync = signal(false);
  readonly syncNotice = signal<string | null>(null);
  private syncRequest: Observable<UserCartResponse> | null = null;
  private sessionVersion = 0;
  private sessionUserId: number | null = null;

  constructor() {
    if (isPlatformBrowser(this.platformId)) this.refreshPendingSync();
  }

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
          return of(this.readGuestCart().filter(item => !item.sync));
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

    if (this.syncRequest) return this.syncRequest;
    const token = readSessionToken();
    if (!token || isTokenExpired(token)) {
      this.isGuestMode.set(true);
      this.hasError.set(false);
      this.isLoading.set(false);
      return of(this.syncFromGuestCart());
    }
    const version = this.sessionVersion;
    if (showLoading) {
      this.isLoading.set(true);
    }
    this.hasError.set(false);

    const options = showLoading
      ? {}
      : { context: new HttpContext().set(SKIP_GLOBAL_LOADING, true) };

    return this.http.get<UserCartResponse>(`${this.endpoint}/GetByUserId`, options).pipe(
      tap((res) => {
        if (version !== this.sessionVersion || readSessionToken() !== token) return;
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
        if (version !== this.sessionVersion || readSessionToken() !== token) {
          return of(this.currentCart());
        }
        if (error instanceof HttpErrorResponse && error.status === 401 && !readSessionToken()) {
          this.isGuestMode.set(true);
          return of(this.syncFromGuestCart());
        }

        console.error('Error fetching user cart:', error);
        this.hasError.set(true);
        return of({ result: [], totalCount: 0, totalPrice: 0 });
      }),
      finalize(() => {
        if (showLoading && version === this.sessionVersion) {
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
            return of(this.readGuestCart().find((i) => i.id === id && !i.sync) || null);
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
    if (this.cartMutationBlocked()) return of(false);
    const body: CreateCartItemRequest = {
      productId: payload.productId && payload.productId > 0 ? payload.productId : null,
      packageId: payload.packageId && payload.packageId > 0 ? payload.packageId : null,
    };

    if (!this.hasActiveToken()) {
      this.isGuestMode.set(true);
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
    if (this.cartMutationBlocked()) return of(false);
    this.setItemUpdating(id, true);

    const body: UpdateCartItemRequest = {
      productId: payload.productId && payload.productId > 0 ? payload.productId : null,
      packageId: payload.packageId && payload.packageId > 0 ? payload.packageId : null,
      quantity: payload.quantity,
    };

    if (!this.hasActiveToken()) {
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
    if (this.cartMutationBlocked()) return of(false);
    this.setItemUpdating(id, true);

    if (!this.hasActiveToken()) {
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
  syncGuestCartToServer(userId?: number | null): Observable<UserCartResponse> {
    if (!isPlatformBrowser(this.platformId)) return of(emptyCart());
    if (this.syncRequest) return this.syncRequest;
    const token = readSessionToken();
    this.setSessionUser(userId ?? null);
    const guests = this.readGuestCart().filter(item => !item.isDeleted && (!item.sync || item.sync.userId === userId));
    if (!guests.length || !token || isTokenExpired(token)) return this.getByUserId(false);
    if (!Number.isSafeInteger(userId) || (userId ?? 0) <= 0) {
      this.pendingSync.set(true);
      this.syncNotice.set('تعذر تحديد الحساب لمزامنة السلة. سجّل الدخول مرة أخرى.');
      return of(this.currentCart());
    }

    const version = this.sessionVersion;
    this.pendingSync.set(true);
    this.isSyncing.set(true);
    this.isGuestMode.set(false);
    this.syncNotice.set(null);
    const request = defer(() => from(this.mergeGuestCart(userId!, token, version))).pipe(
      finalize(() => {
        if (this.syncRequest === request) {
          this.syncRequest = null;
          this.isSyncing.set(false);
        }
      }),
      shareReplay({ bufferSize: 1, refCount: false })
    );
    this.syncRequest = request;
    return request;
  }

  private async mergeGuestCart(userId: number, token: string, version: number): Promise<UserCartResponse> {
    const assertSession = () => {
      if (this.sessionVersion !== version || readSessionToken() !== token || isTokenExpired(token)) {
        throw new Error('Session changed');
      }
    };
    const options = { context: new HttpContext().set(SKIP_GLOBAL_LOADING, true) };
    const readServer = async (): Promise<UserCartResponse> => {
      assertSession();
      const response = await firstValueFrom(this.http.get<UserCartResponse>(`${this.endpoint}/GetByUserId`, options).pipe(timeout(15000)));
      assertSession();
      if (!Array.isArray(response?.result)) throw new Error('Invalid cart response');
      return { ...response, result: response.result.filter(item => !item.isDeleted) };
    };
    const findRow = (response: UserCartResponse, guest: GuestCartItem) => {
      const matches = response.result.filter(item => sameItem(item, guest));
      if (matches.length > 1) throw new Error('Duplicate server cart rows');
      const row = matches[0];
      if (row && (!Number.isSafeInteger(row.id) || row.id <= 0 || !Number.isSafeInteger(row.quantity) || row.quantity < 1 ||
        (row.userId > 0 && row.userId !== userId))) throw new Error('Invalid cart row');
      return row;
    };
    let server: UserCartResponse | null = null;
    try {
      server = await readServer();
      for (const guest of this.readGuestCart().filter(item => !item.isDeleted && (!item.sync || item.sync.userId === userId))) {
        assertSession();
        if (guest.sync && guest.sync.userId !== userId) throw new Error('Pending cart belongs to another account');
        if (!Number.isSafeInteger(guest.quantity) || guest.quantity < 1 ||
          (!!(guest.productId && guest.productId > 0) === !!(guest.packageId && guest.packageId > 0))) {
          throw new Error('Invalid guest item');
        }
        let row = findRow(server, guest);
        const progress = guest.sync ?? { userId, target: (row?.quantity ?? 0) + guest.quantity, postAttempted: false };
        if (!Number.isSafeInteger(progress.target) || progress.target < 1) throw new Error('Invalid quantity');
        // Save progress before any write. If browser storage fails, do not mutate the server.
        guest.sync = progress;
        this.persistGuestProgress(guest);
        if (!row) {
          // A previous POST may have succeeded despite a lost response. Never blindly re-POST.
          if (progress.postAttempted) throw new Error('Previous addition not confirmed');
          progress.postAttempted = true;
          this.persistGuestProgress(guest);
          assertSession();
          try {
            await firstValueFrom(this.http.post(this.endpoint, {
              productId: guest.productId || null, packageId: guest.packageId || null,
            }, options).pipe(timeout(15000)));
          } catch (error) {
            // Only definite rejection can safely permit an explicit retry of the POST.
            if (error instanceof HttpErrorResponse && [400, 401, 403, 422].includes(error.status) &&
                this.sessionVersion === version && readSessionToken() === token) {
              progress.postAttempted = false;
              this.persistGuestProgress(guest);
            }
            throw error;
          }
          server = await readServer();
          row = findRow(server, guest);
          if (!row) throw new Error('New cart row not confirmed');
        }
        if (row.quantity < progress.target) {
          assertSession();
          await firstValueFrom(this.http.put(`${this.endpoint}/${row.id}`, {
            productId: guest.productId || null, packageId: guest.packageId || null, quantity: progress.target,
          }, options).pipe(timeout(15000)));
          server = await readServer();
          row = findRow(server, guest);
        }
        if (!row || row.quantity < progress.target) throw new Error('Cart quantity not confirmed');
        assertSession();
        // Remove only the exact local entry whose target has been observed on the server.
        this.persistGuestProgress(guest, true);
      }
    } catch {
      if (this.sessionVersion === version && readSessionToken() === token) {
        this.syncNotice.set('لم تكتمل مزامنة السلة. تم الاحتفاظ بالأصناف المتبقية؛ أعد المحاولة للتحقق منها.');
      }
    }
    if (this.sessionVersion === version && readSessionToken() === token) {
      this.refreshPendingSync();
      if (server) this.applyGuestState(server.result);
      if (!this.pendingSync()) this.syncNotice.set(null);
    }
    return this.currentCart();
  }

  /**
   * يتجاهل الأصناف المعلقة التي تعذرت مزامنتها ويعيد تحميل السلة من السيرفر
   */
  discardPendingSync(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const remaining = this.readGuestCart().filter(
      (item) => item.sync && this.sessionUserId !== null && item.sync.userId !== this.sessionUserId
    );
    try {
      if (remaining.length) {
        localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(remaining));
      } else {
        localStorage.removeItem(GUEST_CART_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
    this.syncRequest = null;
    this.isSyncing.set(false);
    this.syncNotice.set(null);
    this.lastActionError.set(null);
    this.refreshPendingSync();
    this.getByUserId(true).subscribe();
  }

  private persistGuestProgress(guest: GuestCartItem, remove = false): void {
    const list = this.readGuestCart();
    const index = list.findIndex(item => item.id === guest.id && sameItem(item, guest));
    if (index < 0 || list[index].quantity !== guest.quantity) throw new Error('Guest cart changed');
    if (remove) list.splice(index, 1);
    else list[index] = guest;
    localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(list));
    this.refreshPendingSync();
  }

  private hasActiveToken(): boolean {
    const token = isPlatformBrowser(this.platformId) ? readSessionToken() : null;
    return !!token && !isTokenExpired(token);
  }

  private cartMutationBlocked(): boolean {
    // Keep the local journal stable while signed in. Guest edits cannot touch claimed entries.
    const blocked = this.isSyncing() || (this.hasActiveToken() && this.pendingSync());
    if (blocked) this.lastActionError.set('أكمل مزامنة السلة أولاً.');
    return blocked;
  }

  resetForSession(): void {
    this.sessionVersion++;
    this.sessionUserId = null;
    this.syncRequest = null;
    this.isSyncing.set(false);
    this.isLoading.set(false);
    this.hasError.set(false);
    this.updatingIds.set(new Set());
    this.lastActionError.set(null);
    this.syncNotice.set(null);
    this.isGuestMode.set(true);
    // Unconfirmed transfers stay stored but are not exposed as editable guest items.
    this.syncFromGuestCart();
  }

  setSessionUser(userId: number | null): void {
    if (this.sessionUserId !== userId) {
      this.sessionVersion++;
      this.sessionUserId = userId;
      this.syncRequest = null;
      this.isSyncing.set(false);
      this.syncNotice.set(null);
      this.items.set([]);
      this.totalCount.set(0);
      this.totalPrice.set(0);
    }
    this.refreshPendingSync();
  }

  private refreshPendingSync(): void {
    this.pendingSync.set(this.readGuestCart().some(item => !item.isDeleted &&
      (!item.sync || (this.sessionUserId !== null && item.sync.userId === this.sessionUserId))));
  }

  private currentCart(): UserCartResponse {
    return { result: this.items(), totalCount: this.totalCount(), totalPrice: this.totalPrice() };
  }

  /**
   * بناء مسار الصورة مع الرجوع للصورة الافتراضية
   */
  imageUrl(path: string | null | undefined): string {
    return resolveUploadedFileUrl(path) || PRODUCT_PLACEHOLDER.DEFAULT;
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

  private readGuestCart(): GuestCartItem[] {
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

  private writeGuestCart(items: GuestCartItem[]): UserCartResponse {
    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(items));
      } catch {
        // Ignore storage quota errors
      }
    }
    this.refreshPendingSync();
    return this.applyGuestState(items.filter(item => !item.sync));
  }

  private syncFromGuestCart(): UserCartResponse {
    const items = this.readGuestCart();
    this.refreshPendingSync();
    return this.applyGuestState(items.filter(item => !item.sync));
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
      (i) => !i.isDeleted && !i.sync && i.productId === productId && i.packageId === packageId
    );

    if (existing) {
      existing.quantity += 1;
      existing.total = this.getUnitPrice(existing) * existing.quantity;
    } else {
      const unitPrice = packageId ? (meta?.packagePrice ?? 0) : (meta?.productPrice ?? 0);
      const nextId = Math.max(Date.now(), ...list.map(item => item.id + 1));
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
    const idx = list.findIndex((i) => i.id === id && !i.sync);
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
    const list = this.readGuestCart().filter((i) => i.id !== id || !!i.sync);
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
