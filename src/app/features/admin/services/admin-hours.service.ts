import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface Hours {
  id: number;
  day_Ar: string;
  day_En: string;
  fromHour: string;
  toHour: string;
}

const days = [
  ['السبت', 'Saturday'], ['الأحد', 'Sunday'], ['الإثنين', 'Monday'],
  ['الثلاثاء', 'Tuesday'], ['الأربعاء', 'Wednesday'], ['الخميس', 'Thursday'], ['الجمعة', 'Friday']
];

function dayIndex(label: string) {
  const normalize = (s: string) => s.toLowerCase().trim().replace(/[أإآ]/g, 'ا').replace(/^ال/, '').replace(/ه$/, 'ة');
  return label ? days.findIndex(pair => pair.some(day => normalize(day) === normalize(label))) : -1;
}

export function schedule(rows: Hours[]) {
  const week = days.map(([day_Ar, day_En]) => {
    const matches = rows.filter(row => {
      const ar = dayIndex(row.day_Ar);
      return (ar < 0 ? dayIndex(row.day_En) : ar) === dayIndex(day_Ar);
    });
    return matches.length ? matches : [{id: 0, day_Ar, day_En, fromHour: '', toHour: ''}];
  });
  return [...week.flat(), ...rows.filter(r => dayIndex(r.day_Ar) < 0 && dayIndex(r.day_En) < 0)];
}

function record(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
}

function check(raw: unknown) {
  const body = record(raw);
  if (raw === false || body['success'] === false || body['isSuccess'] === false || body['result'] === false)
    throw Error('Working hours request rejected');
  return body;
}

@Injectable({providedIn: 'root'})
export class AdminHoursService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiBase + '/api/WorkingHours';

  async list(): Promise<Hours[]> {
    const rows: Hours[] = [];
    const seen = new Set<number>();
    const size = 50;
    for (let page = 1; page <= 100; page++) {
      const raw = await firstValueFrom(this.http.get<unknown>(this.url, {
        params: {PageNumber: page, PageSize: size, SortField: 'Id', SortDirection: 'asc'}, cache: 'no-store'
      }).pipe(timeout(15000)));
      const root = check(raw);
      const data = root['result'] ?? root['data'] ?? raw;
      const body = check(data);
      const items = Array.isArray(data) ? data : body['items'];
      if (!Array.isArray(items)) throw Error('Invalid hours response');
      for (const item of items) {
        const row = record(item), id = row['id'];
        if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 || seen.has(id))
          throw Error('Invalid working hour id');
        seen.add(id);
        const str = (key: string) => typeof row[key] === 'string' ? row[key].trim() : '';
        rows.push({id, day_Ar: str('day_Ar'), day_En: str('day_En'), fromHour: str('fromHour'), toHour: str('toHour')});
      }
      const pages = body['totalPages'] ?? root['totalPages'];
      const count = body['itemsCount'] ?? body['totalCount'] ?? root['itemsCount'] ?? root['totalCount'];
      const more = typeof pages === 'number' ? page < pages : typeof count === 'number' ? rows.length < count : items.length === size;
      if (!more) return rows;
      if (!items.length) break;
    }
    throw Error('Incomplete schedule');
  }

  async write(row: Hours, remove = false) {
    const {id, day_Ar, day_En, fromHour, toHour} = row;
    if (!Number.isSafeInteger(id) || id < 0 || (remove && !id)) throw Error('Invalid working hour id');
    const method = remove ? 'DELETE' : id ? 'PUT' : 'POST';
    const text = await firstValueFrom(this.http.request(method, this.url + (id ? '/' + id : ''), {
      body: remove ? null : {id, day_Ar, day_En, fromHour, toHour}, responseType: 'text'
    }).pipe(timeout(20000)));
    if (text && /^(?:[\[{]|false)/.test(text.trim())) check(JSON.parse(text));
  }
}
