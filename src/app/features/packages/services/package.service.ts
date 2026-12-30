import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_GLOBAL_LOADING } from '../../../core/services/loading.service';
import { PackageProduct, StorePackage, packageId } from '../models/package.model';

const text = (value: unknown): string => typeof value === 'string' && !/^(string|null|undefined)$/i.test(value.trim()) ? value.trim() : '';
const price = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
function rows(response: unknown): Record<string, unknown>[] {
  const result = (response as { result?: unknown })?.result;
  if (!Array.isArray(result) || result.some(row => !row || typeof row !== 'object' || Array.isArray(row))) {
    throw new Error('Invalid package response');
  }
  return result;
}

@Injectable({ providedIn: 'root' })
export class PackageService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBase + '/api/Home';

  getPackages(): Observable<StorePackage[]> {
    return this.http.get<unknown>(this.base + '/GetAllPackages', {
      context: new HttpContext().set(SKIP_GLOBAL_LOADING, true),
    }).pipe(map(response => {
      const unique = new Map<number, StorePackage>();
      for (const row of rows(response)) {
        const id = packageId(row['id']);
        if (!id) throw new Error('Invalid package ID');
        unique.set(id, {
          id, name_Ar: text(row['name_Ar']), name_En: text(row['name_En']),
          description_Ar: text(row['description_Ar']), description_En: text(row['description_En']),
          imageURL: text(row['imageURL']) || null, discount: price(row['discount']),
          totalBeforeDiscount: price(row['totalBeforeDiscount']), final: price(row['final']),
          isValid: row['isValid'] === true,
        });
      }
      return [...unique.values()];
    }));
  }

  getPackage(id: number): Observable<StorePackage | null> {
    return this.getPackages().pipe(map(items => items.find(item => item.id === id) ?? null));
  }

  getDetails(id: number): Observable<PackageProduct[]> {
    return this.http.get<unknown>(this.base + '/GetAllPackageDetails', {
      params: new HttpParams().set('PackageId', id),
      context: new HttpContext().set(SKIP_GLOBAL_LOADING, true),
    }).pipe(map(response => {
      const unique = new Map<number, PackageProduct>();
      for (const row of rows(response)) {
        const detailId = packageId(row['id']);
        const parentId = packageId(row['packageId']);
        const productId = packageId(row['productId']);
        const quantity = row['quantity'];
        if (!detailId || parentId !== id || !productId || typeof quantity !== 'number' ||
            !Number.isSafeInteger(quantity) || quantity <= 0) throw new Error('Invalid package detail');
        unique.set(detailId, {
          id: detailId, packageId: parentId, productId, quantity,
          productName_Ar: text(row['productName_Ar']), productName_En: text(row['productName_En']),
          productStandardPrice: price(row['productStandardPrice']), productPackagePrice: price(row['productPackagePrice']),
          total: price(row['total']), imageURL: text(row['imageURL']) || null,
        });
      }
      return [...unique.values()];
    }));
  }
}
