import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProductService } from './product.service';

describe('ProductService public fallback', () => {
  let service: ProductService;
  let http: HttpTestingController;
  const products = [{ id: 12, name_Ar: 'Item', categoryId: 1 }, { id: 13, name_Ar: 'Other', categoryId: 2 }];
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ProductService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('preserves the protected catalog response when accessible', () => {
    service.getProducts().subscribe(rows => expect(rows[0].id).toBe(12));
    http.expectOne(r => r.url.endsWith('/api/Products')).flush({ items: products });
  });
  it('falls back to the available public items and respects category filters', () => {
    service.getProducts({ categoryId: 2 }).subscribe(rows => expect(rows.map(row => row.id)).toEqual([13]));
    http.expectOne(r => r.url.endsWith('/api/Products')).flush({}, { status: 401, statusText: 'Unauthorized' });
    http.expectOne(r => r.url.endsWith('/api/Home/GetProducts')).flush(products);
  });
  it('finds a product by its actual ID after an access error', () => {
    service.getProduct(13).subscribe(row => expect(row?.id).toBe(13));
    http.expectOne(r => r.url.endsWith('/api/Products/13')).flush({}, { status: 403, statusText: 'Forbidden' });
    http.expectOne(r => r.url.endsWith('/api/Home/GetProducts')).flush(products);
  });
  it('does not turn network/server failure into an empty successful listing', () => {
    service.getProducts().subscribe({ error: err => expect(err.status).toBe(500) });
    http.expectOne(r => r.url.endsWith('/api/Products')).flush({}, { status: 500, statusText: 'Failed' });
  });
});
