import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import { CatalogDirectoryService } from './catalog-directory.service';
import { CatalogDirectory, catalogId, catalogQuery } from '../models/catalog-directory.model';
import { ProductService } from './product.service';
import { Product } from '../models/product.model';

describe('Public catalog navigation', () => {
  let service: CatalogDirectoryService;
  let http: HttpTestingController;
  const base = environment.apiBase + '/api';
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(CatalogDirectoryService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('loads all category pages, deduplicates IDs and uses name_EN', () => {
    let value: CatalogDirectory | undefined;
    service.getDirectory('categories').subscribe(result => value = result);
    http.expectOne(r => r.url === base + '/Categories' && r.params.get('PageNumber') === '1')
      .flush({ items: [{ id: 1, name_Ar: 'قسم', name_EN: 'Category', products: [] }], totalPages: 2 });
    http.expectOne(r => r.url === base + '/Categories' && r.params.get('PageNumber') === '2')
      .flush({ items: [{ id: 1, name_Ar: 'قسم', name_EN: 'Category', products: [] }, { id: 4, name_Ar: 'أجهزة' }], totalPages: 2 });
    expect(value?.entries.map(x => x.id)).toEqual([1, 4]);
    expect(value?.entries[0].nameEn).toBe('Category');
    expect(value?.entries[0].productCount).toBe(0);
    expect(value?.entries[1].productCount).toBeNull();
    expect(value?.publicFallback).toBe(false);
  });

  it('falls back to the public brand endpoint on unauthorized', () => {
    let value: CatalogDirectory | undefined;
    service.getDirectory('brands').subscribe(result => value = result);
    http.expectOne(r => r.url === base + '/Brands').flush(null, { status: 401, statusText: 'Unauthorized' });
    http.expectOne(base + '/Home/GetBrands').flush({ result: [{ id: 3, name_Ar: 'براند', name_En: 'Brand', photoURL: null }] });
    expect(value?.publicFallback).toBe(true);
    expect(value?.entries[0].id).toBe(3);
    expect(catalogQuery('brands', value!.entries[0])).toEqual({ brandId: 3, brandName: 'براند' });
  });

  it('does not hide a backend failure by pretending the directory is empty', () => {
    let failed = false;
    service.getDirectory('categories').subscribe({ error: () => failed = true });
    http.expectOne(r => r.url === base + '/Categories').flush(null, { status: 500, statusText: 'Server error' });
    expect(failed).toBe(true);
  });

  it('rejects invalid scope identifiers', () => {
    expect(catalogId('4')).toBe(4);
    for (const invalid of [null, '', '-1', '3.1', '1e2', ['1'], 0, true]) expect(catalogId(invalid)).toBeNull();
  });

  it('requests scoped products from every page with the actual IDs', () => {
    let products: Product[] = [];
    TestBed.inject(ProductService).getProducts({ categoryId: 4, brandId: 2, allPages: true, pageSize: 120 })
      .subscribe(value => products = value);
    const match = (page: string) => (r: import('@angular/common/http').HttpRequest<unknown>) =>
      r.url === base + '/Products' && r.params.get('CategoryId') === '4' &&
      r.params.get('BrandId') === '2' && r.params.get('PageNumber') === page;
    http.expectOne(match('1')).flush({ items: [{ id: 11, name_Ar: 'منتج' }], totalPages: 2 });
    http.expectOne(match('2')).flush({ items: [{ id: 12, name_Ar: 'منتج 2' }], totalPages: 2 });
    expect(products.map(p => p.id)).toEqual([11, 12]);
  });

  it('filters the public product fallback by category ID and brand ID', () => {
    let products: Product[] = [];
    TestBed.inject(ProductService).getProducts({ categoryId: 4, brandId: 2, allPages: true })
      .subscribe(value => products = value);
    http.expectOne(r => r.url === base + '/Products').flush(null, { status: 403, statusText: 'Forbidden' });
    http.expectOne(base + '/Home/GetProducts').flush({ result: [
      { id: 1, categoryId: 4, brandId: 2 },
      { id: 2, categoryId: 1, brandId: 2 },
      { id: 3, categoryId: 4, brandId: 3 },
    ] });
    expect(products.map(p => p.id)).toEqual([1]);
  });
});
