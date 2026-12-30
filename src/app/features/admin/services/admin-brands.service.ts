import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AdminBrand, BrandPage, BrandCreate, BrandUpdate, BrandPhoto } from '../models/admin-brand.model';

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}
function unwrap(raw: unknown): unknown {
  const body = record(raw);
  return body['result'] ?? body['data'] ?? raw;
}
function parse(raw: unknown): AdminBrand {
  const body = record(raw), id = body['id'];
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) throw Error('Invalid brand ID');
  const str = (key: string) => typeof body[key] === 'string' ? (body[key] as string).trim() : '';
  return {id, name_Ar: str('name_Ar'), name_En: str('name_En') || str('name_EN'),
    photoURL: str('photoURL') || null, photoTitle: str('photoTitle'), photoDiscription: str('photoDiscription')};
}
function validId(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) throw Error('Invalid brand ID');
  return id;
}

@Injectable({ providedIn: 'root' })
export class AdminBrandsService {
  private http = inject(HttpClient);
  private url = environment.apiBase + '/api/Brands';
  readonly pageSize = 12;

  list(page: number, search: string) {
    return this.http.get<unknown>(this.url, {params: {
      PageNumber: page, PageSize: this.pageSize, SortField: 'Id', SortDirection: 'desc',
      ...(search.trim() ? {SearchValue: search.trim()} : {}),
    }}).pipe(timeout(15000), map((raw): BrandPage => {
      const result = unwrap(raw), body = record(result);
      const items = Array.isArray(result) ? result : body['items'];
      if (!Array.isArray(items)) throw Error('Invalid brands response');
      const rows = items.map(parse);
      if (new Set(rows.map(row => row.id)).size !== rows.length) throw Error('Duplicate brand ID');
      const count = body['itemsCount'] ?? body['totalCount'] ?? record(raw)['itemsCount'] ?? record(raw)['totalCount'];
      const total = typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : null;
      const pages = body['totalPages'] ?? record(raw)['totalPages'];
      return {rows, total, more: typeof pages === 'number' ? page < pages :
        total !== null ? page * this.pageSize < total : rows.length === this.pageSize};
    }));
  }
  detail(id: number) {
    return this.http.get<unknown>(this.url + '/' + validId(id)).pipe(timeout(15000), map(raw => {
      const row = parse(unwrap(raw));
      if (row.id !== id) throw Error('Mismatched brand');
      return row;
    }));
  }
  create(body: BrandCreate) {
    const dto: BrandCreate = {id: 0, name_Ar: body.name_Ar, name_En: body.name_En};
    if (body.photo) dto.photo = body.photo;
    return this.http.post(this.url, dto).pipe(timeout(20000));
  }
  update(id: number, body: BrandUpdate) {
    return this.http.put(this.url + '/' + validId(id), {id, name_Ar: body.name_Ar, name_En: body.name_En}).pipe(timeout(20000));
  }
  remove(id: number) { return this.http.delete(this.url + '/' + validId(id)).pipe(timeout(20000)); }
  updatePhoto(id: number, photo: BrandPhoto) {
    return this.http.put(this.url + '/UpdatePhoto/' + validId(id), photo).pipe(timeout(20000));
  }
  removePhoto(id: number) { return this.http.delete(this.url + '/DeletePhoto/' + validId(id)).pipe(timeout(20000)); }
  imageUrl(path: string | null) {
    if (!path || !/^(https?:\/\/|\/(?!\/)|[\w-]+\/)/i.test(path) || path.includes('\\')) return '';
    try {
      const url = new URL(path, environment.apiBase + '/');
      return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch { return ''; }
  }
}
