import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminBrandsService } from './admin-brands.service';

describe('AdminBrandsService', () => {
  let service: AdminBrandsService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting()]});
    service = TestBed.inject(AdminBrandsService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('loads paginated brands using the Swagger query parameters', () => {
    service.list(2, 'POS').subscribe(page => {
      expect(page.total).toBe(25); expect(page.more).toBe(true);
      expect(page.rows[0].name_En).toBe('POS');
    });
    const req = http.expectOne(r => r.url.endsWith('/Brands'));
    expect(req.request.params.get('PageNumber')).toBe('2');
    expect(req.request.params.get('SearchValue')).toBe('POS');
    expect(req.request.params.get('SortField')).toBe('Id');
    req.flush({items: [{id: 1, name_Ar:'أجهزة', name_En:'POS'}], itemsCount:25, totalPages:3});
  });
  it('recognizes wrapped results and null photos', () => {
    service.list(1, '').subscribe(page => {
      expect(page.rows[0].photoURL).toBeNull(); expect(page.total).toBeNull();
    });
    http.expectOne(r => r.url.endsWith('/Brands')).flush({result:[{id:2,name_Ar:'براند',name_En:'Brand',photoURL:null}]});
  });
  it('loads brand details and rejects mismatched IDs', () => {
    service.detail(3).subscribe(row => expect(row.name_En).toBe('Brand'));
    http.expectOne(r => r.url.endsWith('/Brands/3')).flush({result:{id:3,name_En:'Brand'}});
    service.detail(3).subscribe({next: () => {throw Error('Unexpected success');},error: err=>expect(err.message).toBe('Mismatched brand')});
    http.expectOne(r=>r.url.endsWith('/Brands/3')).flush({result:{id:4}});
  });
  it('creates a brand with the BrandsDTO photo', () => {
    const dto = {id:0,name_Ar:'براند',name_En:'Brand',photo:{base64String:'abc',photoTitle:'',photoDiscription:''}};
    service.create(dto).subscribe();
    const req = http.expectOne(r => r.method==='POST' && r.url.endsWith('/Brands'));
    expect(req.request.body).toEqual(dto); req.flush({});
  });
  it('updates brand metadata without sending photo or category fields', () => {
    const dto = {id:3,name_Ar:'براند',name_En:'Brand'};
    const extra = {...dto, isInTop5:true, photo:{base64String:'abc'}};
    service.update(3,extra).subscribe();
    const req = http.expectOne(r=>r.method==='PUT' && r.url.endsWith('/Brands/3'));
    expect(req.request.body).toEqual(dto); req.flush({});
  });
  it('uses dedicated photo endpoints and deletes the selected brand', () => {
    const photo = {base64String:'abc',photoTitle:'Logo',photoDiscription:''};
    service.updatePhoto(3,photo).subscribe();
    const req = http.expectOne(r=>r.method==='PUT' && r.url.endsWith('/Brands/UpdatePhoto/3'));
    expect(req.request.body).toEqual(photo); req.flush({});
    service.removePhoto(3).subscribe();
    http.expectOne(r=>r.method==='DELETE' && r.url.endsWith('/Brands/DeletePhoto/3')).flush({});
    service.remove(3).subscribe();
    http.expectOne(r=>r.method==='DELETE' && r.url.endsWith('/Brands/3')).flush({});
  });
  it('rejects invalid and duplicate IDs rather than enabling unsafe deletion', () => {
    service.list(1,'').subscribe({next:()=>{throw Error('Unexpected success');},error:e=>expect(e.message).toBe('Duplicate brand ID')});
    http.expectOne(r=>r.url.endsWith('/Brands')).flush({items:[{id:1},{id:1}]});
    expect(()=>service.remove(0)).toThrow('Invalid brand ID');
  });
});
