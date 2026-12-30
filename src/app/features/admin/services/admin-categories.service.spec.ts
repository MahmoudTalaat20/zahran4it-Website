import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminCategoriesService } from './admin-categories.service';

describe('AdminCategoriesService', () => {
  let service: AdminCategoriesService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting()]});
    service = TestBed.inject(AdminCategoriesService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('loads server-paginated categories using the Swagger query fields', () => {
    service.list(2, 'POS').subscribe(page => {
      expect(page.total).toBe(25); expect(page.more).toBe(true);
      expect(page.rows[0].name_EN).toBe('POS');
      expect(page.rows[0].isInTop5).toBe(true);
    });
    const req = http.expectOne(r => r.url.endsWith('/Categories'));
    expect(req.request.params.get('PageNumber')).toBe('2');
    expect(req.request.params.get('SearchValue')).toBe('POS');
    expect(req.request.params.get('SortField')).toBe('Id');
    req.flush({items: [{id: 1, name_Ar:'أجهزة', name_EN:'POS', isInTop5:true}], itemsCount:25, totalPages:3});
  });
  it('uses the category DTO and keeps existing photos out of metadata updates', () => {
    const dto = {id: 3, name_Ar:'قسم', name_EN:'Category', isInTop5:false};
    service.update(3, dto).subscribe();
    const req = http.expectOne(r => r.method === 'PUT' && r.url.endsWith('/Categories/3'));
    expect(req.request.body).toEqual(dto);
    req.flush({});
    const photo = {base64String:'abc', photoTitle:'Photo', photoDiscription:''};
    service.updatePhoto(3, photo).subscribe();
    const upload = http.expectOne(r => r.method === 'PUT' && r.url.endsWith('/Categories/UpdatePhoto/3'));
    expect(upload.request.body).toEqual(photo);
    upload.flush({});
    service.removePhoto(3).subscribe();
    http.expectOne(r => r.method === 'DELETE' && r.url.endsWith('/Categories/DeletePhoto/3')).flush({});
  });
  it('creates a category with a photo when supplied and deletes by real ID', () => {
    const dto = {id:0,name_Ar:'قسم',name_EN:'Category',isInTop5:true,photo:{base64String:'abc',photoTitle:'',photoDiscription:''}};
    service.create(dto).subscribe();
    const req = http.expectOne(r => r.method === 'POST' && r.url.endsWith('/Categories'));
    expect(req.request.body).toEqual(dto); req.flush({});
    service.remove(3).subscribe();
    http.expectOne(r=>r.method==='DELETE' && r.url.endsWith('/Categories/3')).flush({});
  });
  it('rejects a mismatched detail ID', () => {
    service.detail(3).subscribe({next: () => {throw Error('Unexpected success');},error: err=>expect(err.message).toBe('Mismatched category')});
    http.expectOne(r=>r.url.endsWith('/Categories/3')).flush({result:{id:4}});
  });
});
