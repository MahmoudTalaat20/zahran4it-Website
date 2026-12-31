import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { resolveUploadedFileUrl } from '../../../core/utils/media-url.util';
import {
  AdminPackage,
  AdminPackageDetail,
  PackageCreatePayload,
  PackageDetailPayload,
  PackagePage,
  PackageProductOption,
  PackageUpdatePayload,
} from '../models/admin-package.model';

function record(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
}

function unwrap(raw: unknown): unknown {
  const r = record(raw);
  return r['result'] ?? r['data'] ?? raw;
}

function validId(id: number): number {
  if (!Number.isSafeInteger(id) || id <= 0) throw Error('Invalid package ID');
  return id;
}

function numOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function str(r: Record<string, unknown>, key: string): string {
  const v = r[key];
  return typeof v === 'string' && v.trim() !== 'string' ? v.trim() : '';
}

function parsePackage(raw: unknown): AdminPackage {
  const r = record(raw);
  const id = validId(Number(r['id']));
  return {
    id,
    name_Ar: str(r, 'name_Ar'),
    name_En: str(r, 'name_En') || str(r, 'name_EN'),
    description_Ar: str(r, 'description_Ar'),
    description_En: str(r, 'description_En'),
    imageURL: str(r, 'imageURL') || null,
    discount: numOrNull(r['discount']) ?? 0,
    totalBeforeDiscount: numOrNull(r['totalBeforeDiscount']),
    final: numOrNull(r['final']),
    isValid: r['isValid'] === true,
  };
}

function parseDetail(raw: unknown): AdminPackageDetail {
  const r = record(raw);
  const id = validId(Number(r['id']));
  return {
    id,
    packageId: Number(r['packageId']) || 0,
    productId: Number(r['productId']) || 0,
    productName_Ar: str(r, 'productName_Ar'),
    productName_En: str(r, 'productName_En'),
    quantity: Number(r['quantity']) || 0,
    productStandardPrice: numOrNull(r['productStandardPrice']),
    productPackagePrice: numOrNull(r['productPackagePrice']),
    total: numOrNull(r['total']),
    imageURL: str(r, 'imageURL') || null,
  };
}

@Injectable({ providedIn: 'root' })
export class AdminPackagesService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBase}/api/Packages`;
  readonly pageSize = 12;

  list(page: number, search: string) {
    return this.http
      .get<unknown>(`${this.base}/GetAllPackages`, {
        params: {
          PageNumber: page,
          PageSize: this.pageSize,
          SortField: 'Id',
          SortDirection: 'desc',
          ...(search.trim() ? { SearchValue: search.trim() } : {}),
        },
      })
      .pipe(
        timeout(15000),
        map((raw): PackagePage => {
          const result = unwrap(raw);
          const body = record(result);
          const items = Array.isArray(result) ? result : body['items'];
          if (!Array.isArray(items)) throw Error('Invalid packages response');
          const rows = items.map(parsePackage);
          const count =
            body['itemsCount'] ??
            body['totalCount'] ??
            record(raw)['itemsCount'] ??
            record(raw)['totalCount'];
          const total =
            typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : null;
          const pages = body['totalPages'] ?? record(raw)['totalPages'];
          return {
            rows,
            total,
            more:
              typeof pages === 'number'
                ? page < pages
                : total !== null
                  ? page * this.pageSize < total
                  : rows.length === this.pageSize,
          };
        }),
      );
  }

  detail(id: number) {
    return this.http.get<unknown>(`${this.base}/GetPackage/${validId(id)}`).pipe(
      timeout(15000),
      map((raw) => {
        const row = parsePackage(unwrap(raw));
        if (row.id !== id) throw Error('Mismatched package');
        return row;
      }),
    );
  }

  create(body: PackageCreatePayload) {
    return this.http.post(`${this.base}/InsertPackage`, body).pipe(timeout(20000));
  }

  update(id: number, body: PackageUpdatePayload) {
    return this.http.put(`${this.base}/UpdatePackage/${validId(id)}`, body).pipe(timeout(20000));
  }

  remove(id: number) {
    return this.http.delete(`${this.base}/DeletePackage/${validId(id)}`).pipe(timeout(20000));
  }

  updatePhoto(id: number, base64String: string) {
    return this.http
      .put(`${this.base}/UpdatePhoto/${validId(id)}`, { base64String })
      .pipe(timeout(20000));
  }

  removePhoto(id: number) {
    return this.http.delete(`${this.base}/DeletePhoto/${validId(id)}`).pipe(timeout(20000));
  }

  listDetails(packageId: number, page = 1) {
    return this.http
      .get<unknown>(`${this.base}/GetAllPackageDetails`, {
        params: {
          PackageId: validId(packageId),
          PageNumber: page,
          PageSize: 50,
          SortField: 'Id',
          SortDirection: 'desc',
        },
      })
      .pipe(
        timeout(15000),
        map((raw) => {
          const result = unwrap(raw);
          const body = record(result);
          const items = Array.isArray(result) ? result : body['items'];
          if (!Array.isArray(items)) throw Error('Invalid package details response');
          return items
            .map(parseDetail)
            .filter((item) => item.packageId === packageId);
        }),
      );
  }

  addDetail(payload: PackageDetailPayload) {
    return this.http.post(`${this.base}/InsertPackageDetail`, payload).pipe(timeout(20000));
  }

  updateDetail(id: number, payload: PackageDetailPayload) {
    return this.http
      .put(`${this.base}/UpdatePackageDetail/${validId(id)}`, payload)
      .pipe(timeout(20000));
  }

  removeDetail(id: number) {
    return this.http.delete(`${this.base}/DeletePackageDetail/${validId(id)}`).pipe(timeout(20000));
  }

  listProducts(search = '') {
    return this.http
      .get<unknown>(`${environment.apiBase}/api/Products`, {
        params: {
          PageNumber: 1,
          PageSize: 100,
          SortField: 'Id',
          SortDirection: 'desc',
          ...(search.trim() ? { SearchValue: search.trim() } : {}),
        },
      })
      .pipe(
        timeout(15000),
        map((raw): PackageProductOption[] => {
          const result = unwrap(raw);
          const body = record(result);
          const items = Array.isArray(result) ? result : body['items'];
          if (!Array.isArray(items)) return [];
          return items
            .map((item) => {
              const r = record(item);
              const id = Number(r['id']);
              if (!Number.isSafeInteger(id) || id <= 0) return null;
              return {
                id,
                name_Ar: str(r, 'name_Ar'),
                name_En: str(r, 'name_En'),
                price: numOrNull(r['newPrice']) ?? numOrNull(r['oldPrice']),
              };
            })
            .filter((item): item is PackageProductOption => item !== null);
        }),
      );
  }

  imageUrl(path: string | null) {
    return resolveUploadedFileUrl(path);
  }
}
