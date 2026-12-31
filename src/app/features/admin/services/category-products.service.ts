import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { forkJoin, map, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Product } from '../../products/models/product.model';
import { CategoryProductPage, ProductOption, ProductPayload } from '../models/category-product.model';

import { CategoryPhoto } from '../models/admin-category.model';

function unwrap(raw: unknown): unknown {
  const envelope = raw as { result?: unknown; data?: unknown };
  return envelope?.result ?? envelope?.data ?? raw;
}

@Injectable({providedIn:'root'})
export class CategoryProductsService {
  private http = inject(HttpClient);
  private readonly url = environment.apiBase + '/api/Products';
  readonly pageSize = 8;
  list(categoryId: number, page: number) {
    return this.http.get<unknown>(environment.apiBase + '/api/Products', {params: {
      CategoryId: categoryId, PageNumber: page, PageSize: this.pageSize, SortField: 'Id', SortDirection: 'desc'
    }}).pipe(timeout(15000), map((raw): CategoryProductPage => {
      const envelope = raw as { result?: unknown; data?: unknown };
      const body = (envelope?.result ?? envelope?.data ?? raw) as {items?: Product[]; itemsCount?: number; totalPages?: number};
      if (!Array.isArray(body?.items)) throw Error('Invalid products response');
      const rows = body.items;
      if (rows.some(r => !r || !Number.isSafeInteger(r.id) || r.id <= 0 || r.categoryId !== categoryId) ||
          new Set(rows.map(r=>r.id)).size !== rows.length) throw Error('Invalid category products');
      const total = typeof body.itemsCount === 'number' && Number.isSafeInteger(body.itemsCount) && body.itemsCount >= 0 ? body.itemsCount : null;
      return {rows, total, more: typeof body.totalPages === 'number' ? page < body.totalPages :
        total !== null ? page * this.pageSize < total : rows.length === this.pageSize};
    }));
  }

  detail(categoryId: number, id: number, fresh = false) {
    return this.http.get<unknown>(this.url + '/' + id, fresh ? {cache: 'no-store'} : {}).pipe(timeout(15000), map(raw => {
      const row = unwrap(raw) as Product;
      if (!row || row.id !== id || row.categoryId !== categoryId) throw Error('Mismatched product');
      return row;
    }));
  }
  private options(endpoint: string) {
    return this.http.get<unknown>(environment.apiBase + '/api/CommonData/' + endpoint).pipe(timeout(15000), map(raw => {
      const rows = unwrap(raw);
      if (!Array.isArray(rows)) throw Error('Invalid options');
      const opts: ProductOption[] = rows.map(row => {
        const id = Number(row?.id ?? row?.value);
        const name = row?.name ?? row?.name_Ar ?? row?.text ?? row?.label;
        if (!Number.isSafeInteger(id) || id <= 0 || typeof name !== 'string' || !name.trim()) throw Error('Invalid option');
        return {id, name};
      });
      if (new Set(opts.map(o => o.id)).size !== opts.length) throw Error('Duplicate options');
      return opts;
    }));
  }
  editorOptions() {
    return forkJoin({brands: this.options('FillBrandsDropdown'), statuses: this.options('FillProductStatusDropdown')});
  }
  create(categoryId: number, body: ProductPayload) {
    return this.http.post(this.url, {...body, id: 0, categoryId}).pipe(timeout(20000));
  }
  update(categoryId: number, id: number, body: ProductPayload) {
    const {photo, ...fields} = body;
    return this.http.put(this.url + '/' + id, {...fields, id, categoryId}).pipe(timeout(20000));
  }
  remove(id: number) { return this.http.delete(this.url + '/' + id).pipe(timeout(20000)); }
  updatePhoto(id: number, photo: CategoryPhoto) {
    return this.http.put(this.url + '/UpdatePhoto/' + id, photo, {responseType: 'text'}).pipe(timeout(20000));
  }
  addGalleryPhoto(productId: number, photo: CategoryPhoto) {
    return this.http.post(environment.apiBase + '/api/ProductImages', photo, {params: {ProductId: productId}}).pipe(timeout(20000));
  }
  removeGalleryPhoto(photoId: number) {
    return this.http.delete(environment.apiBase + '/api/ProductImages/' + photoId).pipe(timeout(20000));
  }
  removePhoto(id: number) { return this.http.delete(this.url + '/DeletePhoto/' + id, {responseType: 'text'}).pipe(timeout(20000)); }
}
