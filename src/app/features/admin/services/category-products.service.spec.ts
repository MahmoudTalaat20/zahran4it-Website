import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { CategoryProductsService } from './category-products.service';

describe('CategoryProductsService', () => {
  let api: CategoryProductsService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({providers:[provideHttpClient(), provideHttpClientTesting()]});
    api = TestBed.inject(CategoryProductsService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('sends CategoryId and pagination to Products', () => {
    api.list(7,2).subscribe(r => {
      expect(r.rows[0].id).toBe(12); expect(r.total).toBe(21); expect(r.more).toBe(true);
    });
    const req = http.expectOne(r=>r.url.endsWith('/Products'));
    expect(req.request.params.get('CategoryId')).toBe('7');
    expect(req.request.params.get('PageNumber')).toBe('2');
    req.flush({items:[{id:12, name_Ar:'جهاز', categoryId:7}], itemsCount:21,totalPages:3});
  });
  it('rejects a product outside the requested category', () => {
    api.list(7,1).subscribe({next:()=>{throw Error('Unexpected success');},error:e=>expect(e.message).toBe('Invalid category products')});
    http.expectOne(r=>r.url.endsWith('/Products')).flush({items:[{id:12,categoryId:8}]});
  });
});
