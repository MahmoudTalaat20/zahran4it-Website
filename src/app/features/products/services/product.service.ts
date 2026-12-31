import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, of, throwError, EMPTY, expand, reduce } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { resolveUploadedFileUrl } from '../../../core/utils/media-url.util';
import {
  Product,
  ProductPhoto,
  ProductsResponse,
  ProductResult,
} from '../models/product.model';

/**
 * Constant holding the placeholder image paths and fallbacks.
 * Enables swapping real photos or default graphics in one central place.
 */
export const PRODUCT_PLACEHOLDER = {
  DEFAULT: '/assets/images/product-placeholder.svg',
  FALLBACK: '/assets/images/product-placeholder.svg',
  LOGO: '/logo.png',
} as const;

@Injectable({
  providedIn: 'root',
})
export class ProductService {
  private http = inject(HttpClient);

  readonly baseUrl = environment.apiBase;
  private readonly endpoint = `${this.baseUrl}/api/Products`;
  private readonly publicEndpoint = `${this.baseUrl}/api/Home/GetProducts`;
  private readonly productImagesEndpoint = `${this.baseUrl}/api/ProductImages`;

  /**
   * جلب قائمة المنتجات مع معالجة الأخطاء
   */
  getProducts(options?: {
    pageSize?: number;
    pageNumber?: number;
    searchValue?: string;
    sortField?: string;
    sortDirection?: string;
    categoryId?: number;
    brandId?: number;
    statusId?: number;
    allPages?: boolean;
  }): Observable<Product[]> {
    let params = new HttpParams().set('SortField', options?.sortField || 'Id');

    if (options?.pageSize !== undefined) {
      params = params.set('PageSize', options.pageSize.toString());
    } else {
      // جلب حجم كافي للتصفية وعرض المنتجات (مثلاً 100)
      params = params.set('PageSize', '100');
    }

    if (options?.pageNumber !== undefined) {
      params = params.set('PageNumber', options.pageNumber.toString());
    }

    if (options?.searchValue && options.searchValue.trim() !== '') {
      params = params.set('SearchValue', options.searchValue.trim());
    }

    if (options?.sortDirection) {
      params = params.set('SortDirection', options.sortDirection);
    }

    if (options?.categoryId !== undefined) {
      params = params.set('CategoryId', options.categoryId.toString());
    }

    if (options?.brandId !== undefined) {
      params = params.set('BrandId', options.brandId.toString());
    }

    if (options?.statusId !== undefined) {
      params = params.set('StatusId', options.statusId.toString());
    }

    const request$ = options?.allPages
      ? this.http.get<ProductsResponse>(this.endpoint, { params: params.set('PageNumber', 1) }).pipe(
          map(response => ({ response, page: 1 })),
          expand(({ response, page }) => page < (response.totalPages ?? 1)
            ? this.http.get<ProductsResponse>(this.endpoint, { params: params.set('PageNumber', page + 1) })
                .pipe(map(next => ({ response: next, page: page + 1 })))
            : EMPTY),
          reduce((all, { response }) => {
            if (!Array.isArray(response.items)) throw new Error('Invalid products response');
            for (const item of response.items) all.set(item.id, item);
            return all;
          }, new Map<number, Product>()),
          map(all => [...all.values()]),
        )
      : this.http.get<ProductsResponse>(this.endpoint, { params }).pipe(map(res => res?.items || []));
    return request$.pipe(
      catchError((error) => {
        if (this.isAccessDenied(error)) {
          return this.getPublicProducts().pipe(map(items => {
            const query = options?.searchValue?.trim().toLowerCase();
            let rows = items.filter(item =>
              (options?.categoryId === undefined || item.categoryId === options.categoryId) &&
              (options?.brandId === undefined || item.brandId === options.brandId) &&
              (options?.statusId === undefined || item.statusId === options.statusId) &&
              (!query || [item.name_Ar, item.name_En, item.modelName].some(value => value?.toLowerCase().includes(query)))
            );
            if (!options?.sortField || options.sortField.toLowerCase() === 'id') {
              const direction = options?.sortDirection?.toLowerCase() === 'desc' ? -1 : 1;
              rows = [...rows].sort((a, b) => direction * (a.id - b.id));
            }
            if (options?.allPages) return rows;
            const size = options?.pageSize ?? 100;
            const start = Math.max(0, (options?.pageNumber ?? 1) - 1) * size;
            return rows.slice(start, start + size);
          }));
        }
        return throwError(() => error);
      })
    );
  }

  /**
   * جلب تفاصيل منتج محدد بالـ id
   */
  getProduct(id: number): Observable<Product | null> {
    if (!id || isNaN(id)) {
      return of(null);
    }
    return this.http
      .get<ProductResult<Product> | Product>(`${this.endpoint}/${id}`)
      .pipe(
        map((res) => {
          if (res && typeof res === 'object' && 'result' in res) {
            return res.result || null;
          }
          return (res as Product) || null;
        }),
        catchError((error) => {
          if (this.isAccessDenied(error)) {
            return this.getPublicProducts().pipe(map(items => items.find(item => item.id === id) ?? null));
          }
          if (error.status === 404) return of(null);
          return throwError(() => error);
        })
      );
  }

  /**
   * جلب معرض صور المنتج بواسطة ProductId
   */
  getProductPhotos(productId: number, suppressErrors = true): Observable<ProductPhoto[]> {
    if (!Number.isSafeInteger(productId) || productId <= 0) return of([]);
    const params = new HttpParams().set('ProductId', productId).set('SortField', 'Id').set('SortDirection', 'asc').set('PageSize', 100);
    const fetchPage = (page: number) => this.http.get<{ items?: ProductPhoto[]; result?: ProductPhoto[]; totalPages?: number } | ProductPhoto[]>(this.productImagesEndpoint, {params: params.set('PageNumber', page)}).pipe(
      map(response => {
        const rows = Array.isArray(response) ? response : response?.items ?? response?.result;
        if (!Array.isArray(rows)) throw new Error('Invalid product photos response');
        const totalPages = Array.isArray(response) ? page : response.totalPages ?? page;
        if (!Number.isSafeInteger(totalPages) || totalPages < 0) throw new Error('Invalid photo pagination');
        return {rows, page, totalPages};
      })
    );
    return fetchPage(1).pipe(
      expand(result => result.page < result.totalPages ? fetchPage(result.page + 1) : EMPTY),
      reduce((all, result) => {
        for (const row of result.rows) {
          if (row && (row.productId == null || Number(row.productId) === productId)) all.set(row.id, row);
        }
        return all;
      }, new Map<number, ProductPhoto>()),
      map(all => [...all.values()]),
      catchError(error => {
        if (!suppressErrors) return throwError(() => error);
        console.error('Error fetching product photos', error);
        return of([] as ProductPhoto[]);
      })
    );
  }

  /**
   * بناء المسار الكامل للصورة مع الاعتماد على الـ Placeholder عند الغياب
   * if path is empty return placeholder, if already starts with http return as is,
   * otherwise return environment.apiBase + path
   */
  private isAccessDenied(error: unknown): boolean {
    return error instanceof HttpErrorResponse && (error.status === 401 || error.status === 403);
  }

  private getPublicProducts(): Observable<Product[]> {
    return this.http.get<Product[] | { result: Product[] }>(this.publicEndpoint).pipe(
      map(response => {
        const items = Array.isArray(response) ? response : response?.result;
        if (!Array.isArray(items)) throw new Error('Invalid public products response');
        return items;
      })
    );
  }

  imageUrl(path: string | null | undefined): string {
    return resolveUploadedFileUrl(path) || PRODUCT_PLACEHOLDER.DEFAULT;
  }

  photoUrl(path: string | null | undefined): string {
    return this.imageUrl(path);
  }

  /**
   * فحص لغة الصفحة الحالية (افتراضياً العربية ما لم تكن en)
   */
  isArabic(): boolean {
    if (typeof document !== 'undefined') {
      const docLang = document.documentElement.lang?.toLowerCase();
      if (docLang && docLang.startsWith('en')) {
        return false;
      }
    }
    return true;
  }
}
