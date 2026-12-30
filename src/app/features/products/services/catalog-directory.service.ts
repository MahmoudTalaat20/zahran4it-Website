import { HttpClient, HttpContext, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, EMPTY, catchError, expand, map, reduce, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_GLOBAL_LOADING } from '../../../core/services/loading.service';
import { CatalogDirectory, CatalogEntry, CatalogKind, catalogId } from '../models/catalog-directory.model';

interface CatalogPage {
  entries: CatalogEntry[];
  page: number;
  totalPages: number;
}

function readPage(response: unknown, page: number): CatalogPage {
  const envelope = response as { items?: unknown; result?: unknown; totalPages?: unknown };
  const rows = Array.isArray(response) ? response : envelope?.items ?? envelope?.result;
  if (!Array.isArray(rows)) throw new Error('Invalid catalog response');
  const entries: CatalogEntry[] = [];
  for (const row of rows) {
    const id = catalogId(row?.id);
    const nameAr = typeof row?.name_Ar === 'string' ? row.name_Ar.trim() : '';
    const en = row?.name_En ?? row?.name_EN;
    const nameEn = typeof en === 'string' ? en.trim() : '';
    if (!id || (!nameAr && !nameEn)) continue;
    entries.push({
      id, nameAr, nameEn,
      photo: typeof row.photoURL === 'string' ? row.photoURL : null,
      productCount: Array.isArray(row.products) ? row.products.length : null,
    });
  }
  const totalPages = Number(envelope?.totalPages ?? page);
  if (!Number.isSafeInteger(totalPages) || totalPages < 0) throw new Error('Invalid catalog pagination');
  return { entries, page, totalPages };
}

@Injectable({ providedIn: 'root' })
export class CatalogDirectoryService {
  private http = inject(HttpClient);
  private readonly base = environment.apiBase + '/api';

  getDirectory(kind: CatalogKind): Observable<CatalogDirectory> {
    const resource = kind === 'categories' ? 'Categories' : 'Brands';
    const context = new HttpContext().set(SKIP_GLOBAL_LOADING, true);
    const fetchPage = (page: number) => {
      const params = new HttpParams().set('PageNumber', page).set('PageSize', 100)
        .set('SortField', 'Id').set('SortDirection', 'asc');
      return this.http.get<unknown>(this.base + '/' + resource, { params, context })
        .pipe(map(response => readPage(response, page)));
    };

    return fetchPage(1).pipe(
      expand(result => result.page < result.totalPages ? fetchPage(result.page + 1) : EMPTY),
      reduce((all, page) => {
        for (const entry of page.entries) all.set(entry.id, entry);
        return all;
      }, new Map<number, CatalogEntry>()),
      map(all => ({ entries: [...all.values()], publicFallback: false })),
      catchError(error => {
        if (!(error instanceof HttpErrorResponse) || ![401, 403].includes(error.status)) {
          return throwError(() => error);
        }
        return this.http.get<unknown>(this.base + '/Home/Get' + resource, { context }).pipe(
          map(response => ({
            entries: [...new Map(readPage(response, 1).entries.map(entry => [entry.id, entry])).values()],
            publicFallback: true,
          })),
        );
      }),
    );
  }
}
