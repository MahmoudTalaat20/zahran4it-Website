import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminProgramsService } from './admin-programs.service';

describe('AdminProgramsService', () => {
  let api: AdminProgramsService;
  let http: HttpTestingController;
  const fields = {programId: 3, name_Ar: 'Wear POS', name_En: 'Wear POS', description1: '<p>Test</p>', description2: '', isInTop: true, downloadLink: null};
  const photo = {base64String: 'abc', photoTitle: 'title', photoDiscription: 'description'};
  beforeEach(() => {
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting()]});
    api = TestBed.inject(AdminProgramsService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('reads program rows with separate record and linked-system IDs', () => {
    api.list(2, 'wear').subscribe(p => {
      expect(p.rows[0].id).toBe(1025); expect(p.rows[0].programId).toBe(3);
      expect(p.total).toBe(20); expect(p.more).toBe(false);
    });
    const req = http.expectOne(r => r.url.endsWith('/OurPrograms'));
    expect(req.request.params.get('PageNumber')).toBe('2');
    expect(req.request.params.get('SearchValue')).toBe('wear');
    req.flush({items: [{id: 1025, ...fields}], itemsCount: 20, totalPages: 2});
  });
  it('uses insert and update DTOs without sending photo on metadata update', () => {
    api.create(fields, photo).subscribe();
    const create = http.expectOne(r => r.url.endsWith('/OurPrograms') && r.method === 'POST');
    expect(create.request.body).toEqual({id: 0, ...fields, photo}); create.flush('');
    api.update(1025, fields).subscribe();
    const update = http.expectOne(r => r.url.endsWith('/OurPrograms/1025') && r.method === 'PUT');
    expect(update.request.body).toEqual({id: 1025, ...fields}); update.flush('');
  });
  it('loads child rows by the website record id, not the system id', () => {
    api.items('features', 1025, 1).subscribe(p => expect(p.rows[0].nameAr).toBe('Sales'));
    const req = http.expectOne(r => r.url.endsWith('/ProgramFeatures'));
    expect(req.request.params.get('ProgramId')).toBe('1025');
    req.flush({items: [{id: 8, programId: 1025, name_Ar: 'Program', programFeature_Ar: 'Sales'}]});
    api.items('activities', 1025, 1).subscribe({next: () => {throw Error('Unexpected result');}, error: e => expect(e.message).toBe('Mismatched item parent')});
    http.expectOne(r => r.url.endsWith('/ProgramActivities')).flush({items: [{id: 9, programId: 3}]});
  });
  it('creates child using Swagger name fields and parent query; separates gallery photo DTO', () => {
    api.createItem('features', 1025, 'Sales', '', photo).subscribe();
    const feature = http.expectOne(r => r.url.endsWith('/ProgramFeatures') && r.method === 'POST');
    expect(feature.request.params.get('ProgramId')).toBe('1025');
    expect(feature.request.body).toEqual({id: 0, name_Ar: 'Sales', name_En: '', photo}); feature.flush('');
    api.createItem('photos', 1025, '', '', photo).subscribe();
    const gallery = http.expectOne(r => r.url.endsWith('/ProgramPhotos') && r.method === 'POST');
    expect(gallery.request.params.get('ProgramId')).toBe('1025');
    expect(gallery.request.body).toEqual(photo); gallery.flush('');
  });
  it('updates and deletes child photo separately', () => {
    api.updateItem('activities', 52, 'Shop', 'Shop').subscribe();
    const item = http.expectOne(r => r.url.endsWith('/ProgramActivities/52') && r.method === 'PUT');
    expect(item.request.body).toEqual({id: 52, name_Ar: 'Shop', name_En: 'Shop'}); item.flush('');
    api.updatePhoto('activities', 52, photo).subscribe();
    const pic = http.expectOne(r => r.url.endsWith('/ProgramActivities/UpdatePhoto/52') && r.method === 'PUT');
    expect(pic.request.body).toEqual(photo); pic.flush('');
    api.removePhoto('program', 1025).subscribe();
    http.expectOne(r => r.url.endsWith('/OurPrograms/DeletePhoto/1025') && r.method === 'DELETE').flush('');
    api.removeItem('photos', 55).subscribe();
    http.expectOne(r => r.url.endsWith('/ProgramPhotos/55') && r.method === 'DELETE').flush('');
  });
});
