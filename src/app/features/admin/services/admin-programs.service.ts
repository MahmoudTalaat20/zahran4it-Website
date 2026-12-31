import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { resolveUploadedFileUrl } from '../../../core/utils/media-url.util';
import { AdminProgram, AdminProgramItem, ProgramFields, ProgramOption, ProgramPage, ProgramPhotoFields, ProgramSection } from '../models/admin-program.model';

const rec = (value: unknown): Record<string, unknown> => value && typeof value === 'object' ? value as Record<string, unknown> : {};
const unwrap = (value: unknown) => rec(value)['result'] ?? rec(value)['data'] ?? value;
const str = (value: unknown) => typeof value === 'string' ? value : '';
const image = (value: unknown) => typeof value === 'string' && value.trim() && !/^(string|null|undefined)$/i.test(value.trim()) ? value.trim() : null;
function id(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) throw Error('Invalid ID');
  return value;
}
function parseProgram(value: unknown): AdminProgram {
  const r = rec(value);
  if (typeof r['isInTop'] !== 'boolean') throw Error('Invalid program status');
  return {id: id(r['id']), programId: id(r['programId']), name_Ar: str(r['name_Ar']), name_En: str(r['name_En']),
    description1: str(r['description1']), description2: str(r['description2']), isInTop: r['isInTop'],
    downloadLink: str(r['downloadLink']) || null, photoURL: image(r['photoURL']), photoTitle: str(r['photoTitle']), photoDiscription: str(r['photoDiscription'])};
}
function parseItem(value: unknown, section: ProgramSection): AdminProgramItem {
  const r = rec(value);
  const key = section === 'features' ? 'programFeature_' : 'programActivity_';
  return {id: id(r['id']), programId: id(r['programId']), nameAr: section === 'photos' ? str(r['photoTitle']) : str(r[key+'Ar']),
    nameEn: section === 'photos' ? '' : str(r[key+'En']), photoURL: image(r['photoURL']), photoTitle: str(r['photoTitle']), photoDiscription: str(r['photoDiscription'])};
}
function page<T extends {id: number}>(raw: unknown, parse: (v: unknown) => T, number: number, size: number): ProgramPage<T> {
  const body = unwrap(raw), obj = rec(body), outer = rec(raw);
  const rows = Array.isArray(body) ? body : obj['items'];
  if (!Array.isArray(rows)) throw Error('Invalid list');
  const parsed = rows.map(parse);
  if (new Set(parsed.map(row => row.id)).size !== parsed.length) throw Error('Duplicate ID');
  const count = obj['itemsCount'] ?? outer['itemsCount'] ?? obj['totalCount'] ?? outer['totalCount'];
  const total = typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : null;
  const pages = obj['totalPages'] ?? outer['totalPages'];
  return {rows: parsed, total, more: typeof pages === 'number' ? number < pages : total !== null ? number * size < total : parsed.length === size};
}
function fields(f: ProgramFields): ProgramFields {
  return {programId: id(f.programId), name_Ar: f.name_Ar, name_En: f.name_En, description1: f.description1,
    description2: f.description2, isInTop: f.isInTop, downloadLink: f.downloadLink};
}
const paths: Record<ProgramSection, string> = {features: 'ProgramFeatures', activities: 'ProgramActivities', photos: 'ProgramPhotos'};

@Injectable({providedIn: 'root'})
export class AdminProgramsService {
  private http = inject(HttpClient);
  private base = environment.apiBase + '/api/';
  private programs = this.base + 'OurPrograms';
  readonly pageSize = 12;
  private params(p: number, search = '') {
    return {PageNumber: p, PageSize: this.pageSize, SortField: 'Id', SortDirection: 'desc', ...(search.trim() ? {SearchValue: search.trim()} : {})};
  }
  list(p: number, search = '') {
    return this.http.get<unknown>(this.programs, {params: this.params(p, search)}).pipe(timeout(15000), map(raw => page(raw, parseProgram, p, this.pageSize)));
  }
  detail(recordId: number) {
    return this.http.get<unknown>(this.programs + '/' + id(recordId), {cache: 'no-store'}).pipe(timeout(15000), map(raw => {
      const row = parseProgram(unwrap(raw)); if (row.id !== recordId) throw Error('Mismatched program'); return row;
    }));
  }
  options() {
    return this.http.get<unknown>(this.base + 'CommonData/FillProgramsDropdown').pipe(timeout(15000), map(raw => {
      const data = unwrap(raw); if (!Array.isArray(data)) throw Error('Invalid programs dropdown');
      return data.map((v): ProgramOption => {const r = rec(v); return {id: id(r['id']), name: str(r['name']) || str(r['name_Ar'])};});
    }));
  }
  create(f: ProgramFields, photo?: ProgramPhotoFields) {
    return this.http.post(this.programs, {id: 0, ...fields(f), ...(photo ? {photo} : {})}, {responseType: 'text'}).pipe(timeout(20000));
  }
  update(recordId: number, f: ProgramFields) {
    return this.http.put(this.programs + '/' + id(recordId), {id: recordId, ...fields(f)}, {responseType: 'text'}).pipe(timeout(20000));
  }
  remove(recordId: number) {
    return this.http.delete(this.programs + '/' + id(recordId), {responseType: 'text'}).pipe(timeout(20000));
  }
  items(section: ProgramSection, recordId: number, p: number, search = '') {
    return this.http.get<unknown>(this.base + paths[section], {params: {...this.params(p, search), ProgramId: id(recordId)}}).pipe(timeout(15000), map(raw => {
      const result = page(raw, v => parseItem(v, section), p, this.pageSize);
      if (result.rows.some(r => r.programId !== recordId)) throw Error('Mismatched item parent');
      return result;
    }));
  }
  item(section: ProgramSection, recordId: number, itemId: number) {
    return this.http.get<unknown>(this.base + paths[section] + '/' + id(itemId), {cache: 'no-store'}).pipe(timeout(15000), map(raw => {
      const row = parseItem(unwrap(raw), section);
      if (row.id !== itemId || row.programId !== recordId) throw Error('Mismatched item'); return row;
    }));
  }
  createItem(section: ProgramSection, recordId: number, nameAr: string, nameEn: string, photo?: ProgramPhotoFields) {
    if (section === 'photos' && !photo) throw Error('Photo required');
    const body = section === 'photos' ? photo : {id: 0, name_Ar: nameAr, name_En: nameEn, ...(photo ? {photo} : {})};
    return this.http.post(this.base + paths[section], body, {params: {ProgramId: id(recordId)}, responseType: 'text'}).pipe(timeout(20000));
  }
  updateItem(section: Exclude<ProgramSection, 'photos'>, itemId: number, nameAr: string, nameEn: string) {
    return this.http.put(this.base + paths[section] + '/' + id(itemId), {id: itemId, name_Ar: nameAr, name_En: nameEn}, {responseType: 'text'}).pipe(timeout(20000));
  }
  removeItem(section: ProgramSection, itemId: number) {
    return this.http.delete(this.base + paths[section] + '/' + id(itemId), {responseType: 'text'}).pipe(timeout(20000));
  }
  updatePhoto(section: 'program' | 'features' | 'activities', recordId: number, photo: ProgramPhotoFields) {
    return this.http.put((section === 'program' ? this.programs : this.base + paths[section]) + '/UpdatePhoto/' + id(recordId), photo, {responseType: 'text'}).pipe(timeout(20000));
  }
  removePhoto(section: 'program' | 'features' | 'activities', recordId: number) {
    return this.http.delete((section === 'program' ? this.programs : this.base + paths[section]) + '/DeletePhoto/' + id(recordId), {responseType: 'text'}).pipe(timeout(20000));
  }
  imageUrl = resolveUploadedFileUrl;
}
