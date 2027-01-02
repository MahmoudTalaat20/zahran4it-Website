import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { resolveUploadedFileUrl } from '../../../core/utils/media-url.util';

type RecordData = Record<string, unknown>;
export interface UserFilter {search: string; type: number; government: number; city: number}
export interface LocationOption {id: number; name: string}
export interface Page<T> {items: T[]; total: number | null; more: boolean}
export type Section = 'addresses' | 'orders';

function record(raw: unknown): RecordData {
  return raw && typeof raw === 'object' ? raw as RecordData : {};
}
function unwrap(raw: unknown) {
  const root = record(raw);
  if (raw === false || root['success'] === false || root['isSuccess'] === false || root['result'] === false)
    throw Error('User request rejected');
  return root['result'] ?? root['data'] ?? raw;
}
function id(value: unknown) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) throw Error('Invalid id');
  return value;
}
function text(row: RecordData, ...fields: string[]) {
  for (const key of fields) {
    const value = row[key];
    if (typeof value === 'string' && value.trim() && value.trim() !== 'string') return value.trim();
  }
  return '';
}
function location(row: RecordData) {
  return {
    government: text(row, 'governmentName_Ar', 'governmentName', 'governmentName_En'),
    city: text(row, 'cityName_Ar', 'citiyName_Ar', 'cityName', 'cityName_En'),
    address: text(row, 'address')
  };
}
function user(row: RecordData) {
  return {
    id: id(row['id'] ?? row['userId']), fullName: text(row, 'fullName'), email: text(row, 'email'),
    mobile: text(row, 'mobile', 'phone'), photo: resolveUploadedFileUrl(text(row, 'photoURL', 'photoUrl')),
    userTypeId: Number(row['userTypeId']) || 0,
    canPromote: row['isAdmin'] === false || row['isAdmin'] === null,
    type: row['userTypeId'] === 3 ? 'مستخدم' : row['userTypeId'] === 2 ?
      (row['isAdmin'] === true ? 'سوبر أدمن' : 'مشرف') : 'غير محدد',
    defaultLang: text(row, 'defaultLang'), isInTop: typeof row['isInTop'] === 'boolean' ? row['isInTop'] : null,
    governmentId: Number(row['governmentId']) || 0, cityId: Number(row['cityId']) || 0, ...location(row)
  };
}
export type AdminUser = ReturnType<typeof user>;
export type UserFields = Pick<AdminUser,'fullName'|'email'|'mobile'|'governmentId'|'cityId'|'address'>;
export interface RelatedRow {
  id: number; label: string; description: string; amount: number | null;
}

@Injectable({providedIn: 'root'})
export class AdminUsersService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBase + '/api/';
  private get(path: string, params: Record<string, number | string> = {}) {
    return firstValueFrom(this.http.get<unknown>(this.base + path, {params, cache: 'no-store'}).pipe(timeout(15000)));
  }

  private async page<T extends {id: number}>(path: string, page: number, filters: Record<string, string | number>,
    parse: (row: RecordData) => T): Promise<Page<T>> {
    const size = 12;
    const raw = await this.get(path, {PageNumber: id(page), PageSize: size, SortField: 'Id', SortDirection: 'desc', ...filters});
    const data = unwrap(raw), body = record(data), root = record(raw);
    const items = Array.isArray(data) ? data : body['items'];
    if (!Array.isArray(items)) throw Error('Invalid user page');
    const rows = items.map(item => parse(record(item)));
    if (new Set(rows.map(row => row.id)).size !== items.length) throw Error('Duplicate id');
    const count = body['itemsCount'] ?? body['totalCount'] ?? root['itemsCount'] ?? root['totalCount'];
    const value = record(count)['result'] ?? count;
    const total = typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
    const pages = body['totalPages'] ?? root['totalPages'];
    const more = typeof pages === 'number' ? page < pages : total !== null ? page * size < total : rows.length === size;
    return {items: rows, total, more};
  }

  list(page: number, f: UserFilter) {
    return this.page('Users', page, {
      ...(f.search.trim() ? {SearchValue: f.search.trim()} : {}),
      ...(f.type ? {UserTypeId: id(f.type)} : {}),
      ...(f.government ? {GovernmentId: id(f.government)} : {}),
      ...(f.government && f.city ? {CityId: id(f.city)} : {})
    }, user);
  }

  async detail(userId: number) {
    const result = user(record(unwrap(await this.get('Users/' + id(userId)))));
    if (result.id !== userId) throw Error('Unexpected user');
    return result;
  }

  related(section: Section, userId: number, page: number) {
    const orders = section === 'orders';
    return this.page<RelatedRow>(orders ? 'Orders' : 'UsersAddress', page, {UserId: id(userId)}, row => {
      if (row['userId'] != null && Number(row['userId']) !== userId) throw Error('Unexpected owner');
      const key = id(row['id']);
      const {city, government, address} = location(row);
      const amount = row['totalAmount'] ?? row['totalPrice'] ?? row['total'];
      return {
        id: key, label: orders ? '#' + String(row['orderCode'] || row['serial'] || key) :
          [government, city].filter(Boolean).join('، ') || 'عنوان محفوظ',
        description: orders ? text(row, 'status_Ar', 'orderStatusName_Ar', 'statusName', 'status_En') || 'الحالة غير متاحة' : address,
        amount: orders && typeof amount === 'number' ? amount : null
      };
    });
  }

  async options(government?: number): Promise<LocationOption[]> {
    const result = unwrap(await this.get('CommonData/' + (government ? 'FillCitiesDropdown/' + id(government) : 'FillGovernmentsDropdown')));
    if (!Array.isArray(result)) throw Error('Invalid dropdown');
    return result.map(item => ({id: id(item.id), name: text(item, 'name', 'name_Ar')}));
  }

  async save(fields: UserFields, existing: AdminUser | null, password: string, asAdmin = false) {
    if (asAdmin && existing && (!existing.canPromote || existing.userTypeId !== 3)) throw Error("Invalid role");
    const values = {fullName: fields.fullName.trim(), email: fields.email.trim(), mobile: fields.mobile.trim(),
      governmentId: fields.governmentId, cityId: fields.cityId, address: fields.address.trim()};
    if (existing && (!existing.defaultLang || !existing.userTypeId)) throw Error('Incomplete user');
    if (!existing && !password.trim()) throw Error('Missing password');
    const body = existing ?
      {...values, id: id(existing.id), userTypeId: asAdmin ? 2 : id(existing.userTypeId), isInTop: existing.isInTop, defaultLang: existing.defaultLang} :
      {...values, id: 0, password, userTypeId: asAdmin ? 2 : 3, defaultLang: 'ar', isInTop: false};
    const url = this.base + 'Users' + (existing ? '/' + existing.id : '');
    const response = await firstValueFrom(this.http.request(existing ? 'PUT' : 'POST', url,
      {body, responseType: 'text'}).pipe(timeout(20000)));
    if (response && /^(?:[\[{]|false)/.test(response.trim())) unwrap(JSON.parse(response));
  }
}
