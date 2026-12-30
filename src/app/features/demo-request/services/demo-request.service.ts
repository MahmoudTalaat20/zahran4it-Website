import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map, tap, timeout } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { SKIP_GLOBAL_LOADING } from '../../../core/services/loading.service';
import { DemoRequest, DemoRequestPayload } from '../models/demo-request.model';

@Injectable({
  providedIn: 'root',
})
export class DemoRequestService {
  private http = inject(HttpClient);
  private readonly endpoint = `${environment.apiBase}/api/DemoRequests`;
  readonly newCount = signal<number>(0);

  refreshNewCount(): void {
    const params = {
      PageNumber: 1,
      PageSize: 100,
      SortField: 'Id',
      SortDirection: 'desc',
    };
    this.http
      .get<unknown>(this.endpoint, {
        params,
        context: new HttpContext().set(SKIP_GLOBAL_LOADING, true),
      })
      .pipe(
        timeout(15000),
        map((raw) => {
          const body = record(raw);
          const result = body['result'] ?? body['data'] ?? raw;
          const nested = record(result);
          const items = Array.isArray(result) ? result : nested['items'];
          if (!Array.isArray(items)) return 0;
          return items.map(parseRequest).filter((r) => !r.isDone).length;
        }),
      )
      .subscribe({
        next: (count) => this.newCount.set(count),
        error: () => {},
      });
  }

  list(page: number, search: string) {
    const size = 12;
    const params = {
      PageNumber: page,
      PageSize: size,
      SortField: 'Id',
      SortDirection: 'desc',
      ...(search ? { SearchValue: search } : {}),
    };
    return this.http.get<unknown>(this.endpoint, { params }).pipe(
      timeout(15000),
      map((raw) => {
        const body = record(raw);
        const result = body['result'] ?? body['data'] ?? raw;
        const nested = record(result);
        const items = Array.isArray(result) ? result : nested['items'];
        if (!Array.isArray(items)) throw Error('Invalid list');
        const rows = items.map(parseRequest);
        if (new Set(rows.map((r) => r.id)).size !== rows.length) throw Error('Duplicate IDs');
        const count =
          nested['itemsCount'] ?? nested['totalCount'] ?? body['itemsCount'] ?? body['totalCount'];
        const pages = nested['totalPages'] ?? body['totalPages'];
        const total =
          typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : null;
        const more =
          typeof pages === 'number'
            ? page < pages
            : total !== null
              ? page * size < total
              : rows.length === size;
        return { rows, total, more };
      }),
    );
  }

  detail(id: number) {
    return this.http.get<unknown>(this.endpoint + '/' + id).pipe(
      timeout(15000),
      map((raw) => {
        const body = record(raw);
        const row = parseRequest(body['result'] ?? body['data'] ?? raw);
        if (row.id !== id) throw Error('Mismatched request');
        return row;
      }),
    );
  }

  markDone(id: number, programId: number) {
    return this.http.put<unknown>(this.endpoint + '/' + id, { isDone: true, programId }).pipe(
      timeout(15000),
      tap(() => this.refreshNewCount()),
    );
  }

  /**
   * POST /api/DemoRequests
   * Sends the exact customer demo request body without extra fields.
   */
  submitDemoRequest(payload: Omit<DemoRequestPayload, 'id'>): Observable<unknown> {
    const body: DemoRequestPayload = {
      id: 0,
      name: payload.name.trim(),
      email: payload.email.trim(),
      phone: payload.phone.trim(),
      activityType: payload.activityType.trim(),
      companyName: payload.companyName.trim(),
      programId: payload.programId,
    };

    return this.http.post<unknown>(this.endpoint, body).pipe(
      catchError((error: HttpErrorResponse) => {
        let message = 'تعذر إرسال طلب النسخة التجريبية، يرجى المحاولة مرة أخرى.';
        if (error.error && typeof error.error === 'object') {
          const errObj = error.error as { message?: unknown; title?: unknown };
          if (typeof errObj.message === 'string' && errObj.message.trim() !== '') {
            message = errObj.message;
          } else if (typeof errObj.title === 'string' && errObj.title.trim() !== '') {
            message = errObj.title;
          }
        } else if (typeof error.error === 'string' && error.error.trim() !== '') {
          message = error.error;
        } else if (error.status === 0) {
          message = 'تعذر الاتصال بالخادم، تحقق من اتصال الشبكة.';
        }
        return throwError(() => new Error(message));
      }),
    );
  }
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function parseRequest(value: unknown): DemoRequest {
  const row = record(value);
  const id = row['id'];
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) throw Error('Invalid request ID');
  const field = (key: string) => {
    const v = row[key];
    return typeof v === 'string' ? v.trim() : '';
  };
  return {
    id,
    name: field('name'),
    email: field('email'),
    phone: field('phone'),
    activityType: field('activityType'),
    companyName: field('companyName'),
    programName: field('programName'),
    programId: typeof row['programId'] === 'number' && Number.isSafeInteger(row['programId']) && row['programId'] > 0 ? row['programId'] : undefined,
    isDone: row['isDone'] === null || typeof row['isDone'] === 'boolean' ? row['isDone'] : undefined,
  };
}
