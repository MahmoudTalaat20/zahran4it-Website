import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { resolveUploadedFileUrl } from '../../../core/utils/media-url.util';

export interface Member {
  id: number;
  name: string;
  title: string;
  photoURL: string;
}
export interface MemberPhoto {
  base64String: string;
  photoTitle: string;
  photoDiscription: string;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function unwrap(value: unknown) {
  const body = record(value);
  if (value === false || body['success'] === false || body['isSuccess'] === false || body['result'] === false) {
    throw Error('Team request rejected');
  }
  return body['result'] ?? body['data'] ?? value;
}

function validId(id: unknown): number {
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) throw Error('Invalid member id');
  return id;
}

function member(value: unknown): Member {
  const row = record(value);
  const field = (key: string) => typeof row[key] === 'string' ? row[key].trim() : '';
  return {id: validId(row['id']), name: field('name'), title: field('title'),
    photoURL: resolveUploadedFileUrl(field('photoURL'))};
}

@Injectable({providedIn: 'root'})
export class AdminTeamService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiBase + '/api/OurTeams';
  readonly pageSize = 12;

  list(page: number, search: string) {
    const params = {PageNumber: page, PageSize: this.pageSize, SortField: 'Id', SortDirection: 'desc',
      ...(search.trim() ? {SearchValue: search.trim()} : {})};
    return this.http.get<unknown>(this.url, {params, cache: 'no-store'}).pipe(timeout(15000), map(raw => {
      const result = unwrap(raw);
      const body = record(result);
      const items = Array.isArray(result) ? result : body['items'];
      if (!Array.isArray(items)) throw Error('Invalid team page');
      const rows = items.map(member);
      if (new Set(rows.map(row => row.id)).size !== rows.length) throw Error('Duplicate member id');
      const count = body['itemsCount'] ?? body['totalCount'] ?? record(raw)['itemsCount'] ?? record(raw)['totalCount'];
      const total = typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : null;
      const pages = body['totalPages'] ?? record(raw)['totalPages'];
      const more = typeof pages === 'number' ? page < pages :
        total !== null ? page * this.pageSize < total : rows.length === this.pageSize;
      return {rows, total, more};
    }));
  }

  detail(id: number) {
    return this.http.get<unknown>(this.url + '/' + validId(id), {cache: 'no-store'}).pipe(timeout(15000), map(raw => {
      const row = member(unwrap(raw));
      if (row.id !== id) throw Error('Unexpected team member');
      return row;
    }));
  }

  private write(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown) {
    return this.http.request(method, this.url + path, {body, responseType: 'text'}).pipe(
      timeout(20000), map(text => {
        if (text && /^(?:[\[{]|false)/.test(text.trim())) unwrap(JSON.parse(text));
      })
    );
  }

  create(name: string, title: string, photo?: MemberPhoto) {
    return this.write('POST', '', {id: 0, name, title, ...(photo ? {photo} : {})});
  }
  update(id: number, name: string, title: string) {
    return this.write('PUT', '/' + validId(id), {id, name, title});
  }
  updatePhoto(id: number, photo: MemberPhoto) {
    return this.write('PUT', '/UpdatePhoto/' + validId(id), photo);
  }
  removePhoto(id: number) {
    return this.write('DELETE', '/DeletePhoto/' + validId(id));
  }
  remove(id: number) {
    return this.write('DELETE', '/' + validId(id));
  }
}
