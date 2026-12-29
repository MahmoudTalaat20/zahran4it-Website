import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface ContactPayload {
  name: string;
  phone: string;
  email: string;
  message: string;
}
export interface ContactMessage extends ContactPayload {
  id: number;
}

function record(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
}

function parseMessage(value: unknown): ContactMessage {
  const row = record(value);
  const id = row['id'];
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) throw Error('Invalid ID');
  const field = (key: string) => {
    const val = row[key];
    return typeof val === 'string' ? val.trim() : '';
  };
  return {
    id,
    name: field('name'),
    email: field('email'),
    phone: field('phone'),
    message: field('message'),
  };
}

@Injectable({ providedIn: 'root' })
export class ContactService {
  private http = inject(HttpClient);
  private url = environment.apiBase + '/api/ContactUs';

  send(payload: ContactPayload) {
    return this.http.post(this.url, payload, { responseType: 'text' }).pipe(
      timeout(15000),
      map((text) => {
        // Support empty responses and JSON success flags without retrying the POST.
        if (!text?.trim()) return;
        let body: unknown;
        try {
          body = JSON.parse(text);
        } catch {
          throw Error('Unexpected response');
        }
        const data = record(body);
        if (
          body === false ||
          data['success'] === false ||
          data['isSuccess'] === false ||
          data['result'] === false ||
          data['errors'] ||
          data['error']
        )
          throw Error('Rejected');
      }),
    );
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
    return this.http.get<unknown>(this.url, { params }).pipe(
      timeout(15000),
      map((raw) => {
        const body = record(raw);
        const result = body['result'] ?? body['data'] ?? raw;
        const nested = record(result);
        const items = Array.isArray(result) ? result : nested['items'];
        if (!Array.isArray(items)) throw Error('Invalid page');
        const rows = items.map(parseMessage);
        if (new Set(rows.map((r) => r.id)).size !== rows.length) throw Error('Duplicate IDs');
        const count =
          nested['itemsCount'] ?? body['itemsCount'] ?? nested['totalCount'] ?? body['totalCount'];
        const total =
          typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : null;
        const pages = nested['totalPages'] ?? body['totalPages'];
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
    return this.http.get<unknown>(this.url + '/' + id).pipe(
      timeout(15000),
      map((raw) => {
        const body = record(raw);
        const item = parseMessage(body['result'] ?? body['data'] ?? raw);
        if (item.id !== id) throw Error('Mismatched contact');
        return item;
      }),
    );
  }
}
