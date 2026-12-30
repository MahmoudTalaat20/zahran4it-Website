import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Product } from '../../products/models/product.model';
import { CategoryProductPage } from '../models/category-product.model';

@Injectable({providedIn:'root'})
export class CategoryProductsService {
  private http = inject(HttpClient);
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
}
