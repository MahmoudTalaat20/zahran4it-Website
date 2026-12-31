import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { imageUrl } from '../../home/services/home-content.service';
import { AdminHomeSettings, HomeImageDto, HomeImageKind, HomeProgramOption, HomeSettingsDto, homeFlagKeys, homeNumberKeys, homeTextKeys } from '../models/admin-home-settings.model';

const rec = (value: unknown): Record<string, unknown> => value && typeof value === 'object' ? value as Record<string, unknown> : {};
const unwrap = (value: unknown) => rec(value)['result'] ?? rec(value)['data'] ?? value;

export function settingsPayload(value: HomeSettingsDto): HomeSettingsDto {
  if (!Number.isSafeInteger(value.id) || value.id <= 0) throw Error('Invalid settings ID');
  const fields = {id: value.id} as HomeSettingsDto;
  for (const key of homeTextKeys) {
    if (value[key] !== null && typeof value[key] !== 'string') throw Error('Invalid settings text: ' + key);
    fields[key] = value[key];
  }
  for (const key of homeFlagKeys) {
    if (value[key] !== null && typeof value[key] !== 'boolean') throw Error('Invalid settings flag: ' + key);
    fields[key] = value[key];
  }
  for (const key of homeNumberKeys) {
    const n = value[key];
    if (n !== null && (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0 || n > 2147483647)) throw Error('Invalid number: ' + key);
    fields[key] = n;
  }
  return fields;
}
export function parseHomeSettings(raw: unknown): AdminHomeSettings {
  const value = rec(unwrap(raw));
  if (value['isDeleted'] === true) throw Error('Settings deleted');
  const fields = settingsPayload(value as HomeSettingsDto);
  const read = (key: string) => {
    const text = value[key];
    if (text !== null && typeof text !== 'string') throw Error('Invalid image field: ' + key);
    return text;
  };
  return {fields,
    landing: {path: read('lpImagePath'), title: read('lpImageTitle'), description: read('lpImageDiscription')},
    work: {path: read('hwwSliderImagePath'), title: read('hwwSliderImageTitle'), description: read('hwwSliderImageDiscription')}};
}
// Treat null and empty text as equivalent for form comparison; preserve original payload values.
export function sameSettings(a: HomeSettingsDto, b: HomeSettingsDto, includeId = true): boolean {
  return (!includeId || a.id === b.id) &&
    homeTextKeys.every(key => (a[key] ?? '') === (b[key] ?? '')) &&
    homeFlagKeys.every(key => a[key] === b[key]) && homeNumberKeys.every(key => a[key] === b[key]);
}
const suffix: Record<HomeImageKind, string> = {landing: 'LPImage', work: 'HWWSliderImage'};
@Injectable({providedIn: 'root'})
export class AdminHomeSettingsService {
  private http = inject(HttpClient);
  private base = environment.apiBase + '/api/HomeSettings/';
  current() {
    return this.http.get<unknown>(this.base + 'GetCurrentSettings', {cache: 'no-store'}).pipe(timeout(15000), map(parseHomeSettings));
  }
  save(fields: HomeSettingsDto) {
    return this.http.post(this.base + 'SetSetting', settingsPayload(fields), {responseType: 'text'}).pipe(timeout(20000));
  }
  updateImage(kind: HomeImageKind, photo: HomeImageDto) {
    return this.http.put(this.base + 'Update' + suffix[kind], {
      base64String: photo.base64String, photoTitle: photo.photoTitle, photoDiscription: photo.photoDiscription,
    }, {responseType: 'text'}).pipe(timeout(20000));
  }
  deleteImage(kind: HomeImageKind) {
    return this.http.delete(this.base + 'Delete' + suffix[kind], {responseType: 'text'}).pipe(timeout(20000));
  }
  programs() {
    return this.http.get<unknown>(environment.apiBase + '/api/Home/GetPrograms', {cache: 'no-store'}).pipe(timeout(15000), map(raw => {
      const rows = unwrap(raw);
      if (!Array.isArray(rows)) throw Error('Invalid programs list');
      const unique = new Map<number, HomeProgramOption>();
      for (const v of rows) {
        const row = rec(v), id = row['programId'];
        const name = row['name_Ar'] || row['name_En'];
        if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 || typeof name !== 'string' || !name.trim()) throw Error('Invalid program');
        unique.set(id, {id, name});
      }
      return [...unique.values()];
    }));
  }
  imageUrl = imageUrl;
}

