import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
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

    return this.http.get<ProductsResponse>(this.endpoint, { params }).pipe(
      map((res) => res?.items || []),
      catchError((error) => {
        console.error('Error fetching products list:', error);
        // إرجاع مصفوفة فارغة لتجنب كسر الصفحة عند فشل الطلب
        return of([] as Product[]);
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
          console.error(`Error fetching product details for id ${id}:`, error);
          return of(null);
        })
      );
  }

  /**
   * جلب معرض صور المنتج بواسطة ProductId
   */
  getProductPhotos(productId: number): Observable<ProductPhoto[]> {
    if (!productId || isNaN(productId)) {
      return of([]);
    }
    const params = new HttpParams().set('ProductId', productId.toString());
    return this.http
      .get<{ items?: ProductPhoto[]; result?: ProductPhoto[] } | ProductPhoto[]>(
        this.productImagesEndpoint,
        { params }
      )
      .pipe(
        map((res) => {
          if (Array.isArray(res)) return res;
          return res?.items || res?.result || [];
        }),
        catchError((error) => {
          console.error(`Error fetching photos for product ${productId}:`, error);
          return of([] as ProductPhoto[]);
        })
      );
  }

  /**
   * بناء المسار الكامل للصورة مع الاعتماد على الـ Placeholder عند الغياب
   * if path is empty return placeholder, if already starts with http return as is,
   * otherwise return environment.apiBase + path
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
