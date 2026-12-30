import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AdminCategory, CategoryPage, CategoryPayload, CategoryPhoto } from '../models/admin-category.model';

function record(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' ? v as Record<string, unknown> : {};
}
function unwrap(raw: unknown): unknown {
  const r = record(raw);
  return r['result'] ?? r['data'] ?? raw;
}
function parse(raw: unknown): AdminCategory {
  const r = record(raw);
  const id = r['id'];
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) throw Error('Invalid category ID');
  const str = (key: string) => typeof r[key] === 'string' ? (r[key] as string).trim() : '';
  return {
    id, name_Ar: str('name_Ar'), name_EN: str('name_EN') || str('name_En'),
    isInTop5: r['isInTop5'] === true,
    photoURL: str('photoURL') || null, photoTitle: str('photoTitle'), photoDiscription: str('photoDiscription'),
  };
}

@Injectable({ providedIn: 'root' })
export class AdminCategoriesService {
  private http = inject(HttpClient);
  private url = environment.apiBase + '/api/Categories';
  readonly pageSize = 12;
  list(page: number, search: string) {
    return this.http.get<unknown>(this.url, {params: {
      PageNumber: page, PageSize: this.pageSize, SortField: 'Id', SortDirection: 'desc',
      ...(search.trim() ? {SearchValue: search.trim()} : {}),
    }}).pipe(timeout(15000), map((raw): CategoryPage => {
      const result = unwrap(raw);
      const body = record(result);
      const items = Array.isArray(result) ? result : body['items'];
      if (!Array.isArray(items)) throw Error('Invalid categories response');
      const rows = items.map(parse);
      if (new Set(rows.map(r => r.id)).size !== rows.length) throw Error('Duplicate category ID');
      const count = body['itemsCount'] ?? body['totalCount'] ?? record(raw)['itemsCount'];
      const total = typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : null;
      const pages = body['totalPages'] ?? record(raw)['totalPages'];
      return {rows, total, more: typeof pages === 'number' ? page < pages :
        total !== null ? page * this.pageSize < total : rows.length === this.pageSize};
    }));
  }
  detail(id: number) {
    return this.http.get<unknown>(this.url + '/' + id).pipe(timeout(15000), map(raw => {
      const row = parse(unwrap(raw));
      if (row.id !== id) throw Error('Mismatched category');
      return row;
    }));
  }
  create(body: CategoryPayload) { return this.http.post(this.url, body).pipe(timeout(20000)); }
  update(id: number, body: Omit<CategoryPayload, 'photo'>) {
    return this.http.put(this.url + '/' + id, body).pipe(timeout(20000));
  }
  remove(id: number) { return this.http.delete(this.url + '/' + id).pipe(timeout(20000)); }
  updatePhoto(id: number, photo: CategoryPhoto) {
    return this.http.put(this.url + '/UpdatePhoto/' + id, photo).pipe(timeout(20000));
  }
  removePhoto(id: number) { return this.http.delete(this.url + '/DeletePhoto/' + id).pipe(timeout(20000)); }
  imageUrl(path: string | null) {
    if (!path || !/^(https?:\/\/|\/(?!\/)|[\w-]+\/)/i.test(path) || path.includes('\\')) return '';
    try { const url = new URL(path, environment.apiBase + '/'); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; }
    catch { return ''; }
  }
}
