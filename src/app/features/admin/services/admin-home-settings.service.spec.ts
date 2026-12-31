import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminHomeSettingsService, parseHomeSettings, sameSettings } from './admin-home-settings.service';
import { HomeSettingsDto, homeTextKeys, homeNumberKeys, homeFlagKeys } from '../models/admin-home-settings.model';

describe('AdminHomeSettingsService', () => {
  let api: AdminHomeSettingsService;
  let http: HttpTestingController;
  const fields = {id: 8, ...Object.fromEntries([...homeTextKeys, ...homeNumberKeys, ...homeFlagKeys].map(key => [key,null])),
    lpTitle_Ar: 'عنوان', showArticlesInHome: false, homeArticlesCount: 0, defaultProgrammId: 1022} as HomeSettingsDto;
  const raw = {...fields, lpImagePath: '/HomeSettings/a.png', lpImageTitle: 'title', lpImageDiscription: 'description',
    hwwSliderImagePath: null, hwwSliderImageTitle: null, hwwSliderImageDiscription: null};
  const photo = {base64String: 'abc', photoTitle: 'title', photoDiscription: 'description'};
  beforeEach(() => {
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting()]});
    api = TestBed.inject(AdminHomeSettingsService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('reads settings and keeps false, zero and null values', () => {
    api.current().subscribe(s => {
      expect(s.fields).toEqual(fields);
      expect(s.landing.path).toBe('/HomeSettings/a.png');
      expect(s.work.path).toBeNull();
    });
    http.expectOne(r => r.url.endsWith('/HomeSettings/GetCurrentSettings')).flush(raw);
  });
  it('rejects incomplete data instead of inventing fields', () => {
    expect(() => parseHomeSettings({id: 8})).toThrow();
    expect(() => parseHomeSettings({...raw, isDeleted: true})).toThrow();
  });
  it('sends metadata only, preserving flags and counts', () => {
    api.save(raw).subscribe();
    const req = http.expectOne(r => r.url.endsWith('/HomeSettings/SetSetting') && r.method === 'POST');
    expect(req.request.body).toEqual(fields); req.flush('');
  });
  it('uses the public website program record ID', () => {
    api.programs().subscribe(options => expect(options).toEqual([{id: 1022, name:'برنامج'}]));
    http.expectOne(r => r.url.endsWith('/Home/GetPrograms')).flush({result: [{programId: 1022, id: 3, name_Ar: 'برنامج'}]});
  });
  it('uses separate photo endpoints, not the settings DTO', () => {
    api.updateImage('landing', photo).subscribe();
    const req = http.expectOne(r => r.url.endsWith('/HomeSettings/UpdateLPImage') && r.method === 'PUT');
    expect(req.request.body).toEqual(photo); req.flush('');
    api.deleteImage('work').subscribe();
    http.expectOne(r => r.url.endsWith('/HomeSettings/DeleteHWWSliderImage') && r.method === 'DELETE').flush('');
  });
  it('detects changes to false and zero values', () => {
    expect(sameSettings(fields, {...fields, showArticlesInHome: true})).toBe(false);
    expect(sameSettings(fields, {...fields, homeArticlesCount: null})).toBe(false);
  });
});

