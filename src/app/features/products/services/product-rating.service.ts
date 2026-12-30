import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpContext, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, finalize, map, tap } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { SKIP_GLOBAL_LOADING } from '../../../core/services/loading.service';
import {
  ProductRatingItem,
  ProductRatingRequest,
  ProductRatingsResponse,
} from '../models/product-rating.model';

export interface ProductRatingSummary {
  average: number;
  count: number;
}

@Injectable({
  providedIn: 'root',
})
export class ProductRatingService {
  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);
  private readonly endpoint = `${environment.apiBase}/api/ProductRating`;
  private readonly ratingsCache = signal<Record<number, ProductRatingSummary>>({});
  private readonly inFlight = new Set<number>();

  getRatingSummary(productId: number): ProductRatingSummary | undefined {
    return this.ratingsCache()[productId];
  }

  ensureProductRating(productId: number): void {
    if (!isPlatformBrowser(this.platformId) || !productId || isNaN(productId)) {
      return;
    }
    if (this.ratingsCache()[productId] || this.inFlight.has(productId)) {
      return;
    }
    this.inFlight.add(productId);
    this.getRatingsByProduct(productId, true)
      .pipe(finalize(() => this.inFlight.delete(productId)))
      .subscribe();
  }

  private updateCache(productId: number, items: ProductRatingItem[]): void {
    const count = items.length;
    const average =
      count === 0
        ? 0
        : Math.round((items.reduce((sum, item) => sum + (item.rating || 0), 0) / count) * 10) / 10;
    this.ratingsCache.update((prev) => ({
      ...prev,
      [productId]: { average, count },
    }));
  }

  /**
   * GET /api/ProductRating?ProductId=...
   */
  getRatingsByProduct(productId: number, skipLoading = false): Observable<ProductRatingItem[]> {
    if (!productId || isNaN(productId)) {
      return of([]);
    }
    const params = new HttpParams()
      .set('ProductId', productId.toString())
      .set('SortField', 'Id')
      .set('SortDirection', 'desc')
      .set('PageSize', '50');

    const options = skipLoading
      ? { params, context: new HttpContext().set(SKIP_GLOBAL_LOADING, true) }
      : { params };

    return this.http.get<ProductRatingsResponse | ProductRatingItem[]>(this.endpoint, options).pipe(
      map((res) => {
        if (Array.isArray(res)) return res;
        return res?.items || [];
      }),
      tap((items) => this.updateCache(productId, items)),
      catchError((error) => {
        console.error(`Error fetching ratings for product ${productId}:`, error);
        return of([] as ProductRatingItem[]);
      })
    );
  }

  /**
   * GET /api/ProductRating/{id}
   */
  getRatingById(id: number): Observable<ProductRatingItem | null> {
    if (!id || isNaN(id)) {
      return of(null);
    }
    return this.http.get<{ result?: ProductRatingItem } | ProductRatingItem>(`${this.endpoint}/${id}`).pipe(
      map((res) => {
        if (res && typeof res === 'object' && 'result' in res) {
          return res.result || null;
        }
        return (res as ProductRatingItem) || null;
      }),
      catchError(() => of(null))
    );
  }

  /**
   * POST /api/ProductRating?ProductId={productId}
   */
  addRating(productId: number, rating: number): Observable<unknown> {
    const params = new HttpParams().set('ProductId', productId.toString());
    const body: ProductRatingRequest = { rating };
    return this.http
      .post<unknown>(this.endpoint, body, { params })
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * PUT /api/ProductRating/{id}
   */
  updateRating(id: number, rating: number): Observable<unknown> {
    const body: ProductRatingRequest = { rating };
    return this.http
      .put<unknown>(`${this.endpoint}/${id}`, body)
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * DELETE /api/ProductRating/{id}
   */
  deleteRating(id: number): Observable<unknown> {
    return this.http
      .delete<unknown>(`${this.endpoint}/${id}`)
      .pipe(catchError((err) => this.handleError(err)));
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    let message = 'تعذر حفظ التقييم، يرجى المحاولة مرة أخرى.';
    if (error.status === 401 || error.status === 403) {
      message = 'يرجى تسجيل الدخول لتتمكن من تقييم المنتج.';
    } else if (error.error && typeof error.error === 'object' && 'message' in error.error) {
      const apiMsg = (error.error as { message?: unknown }).message;
      if (typeof apiMsg === 'string' && apiMsg.trim() !== '') {
        message = apiMsg;
      }
    } else if (typeof error.error === 'string' && error.error.trim() !== '') {
      message = error.error;
    }
    return throwError(() => new Error(message));
  }
}
