import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import { PackageService } from './package.service';
import { PackageCartService } from './package-cart.service';
import { CartService } from '../../cart/services/cart.service';
import { PackageProduct, StorePackage, packagePurchaseIssue, packageId } from '../models/package.model';

const pkg: StorePackage = { id: 7, name_Ar: 'باقة', name_En: 'Package', description_Ar: '', description_En: '', imageURL: null, discount: 10, totalBeforeDiscount: 100, final: 90, isValid: true };
const product: PackageProduct = { id: 1, packageId: 7, productId: 5, productName_Ar: 'منتج', productName_En: 'Product', quantity: 2, productStandardPrice: 50, productPackagePrice: 45, total: 90, imageURL: null };
const home = environment.apiBase + '/api/Home';

describe('Public packages', () => {
  let service: PackageService;
  let http: HttpTestingController;
  beforeEach(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('zahran_guest_cart');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(PackageService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    localStorage.removeItem('token');
    localStorage.removeItem('zahran_guest_cart');
  });

  it('loads the server package price without recalculating it or turning null into zero', () => {
    let values: StorePackage[] = [];
    service.getPackages().subscribe(v => values = v);
    http.expectOne(home + '/GetAllPackages').flush({ result: [pkg, { ...pkg, id: 8, final: null, imageURL: 'string' }] });
    expect(values[0].final).toBe(90);
    expect(values[1].final).toBeNull();
    expect(values[1].imageURL).toBeNull();
  });

  it('loads package contents by PackageId and retains exact server quantity and prices', () => {
    let values: PackageProduct[] = [];
    service.getDetails(7).subscribe(v => values = v);
    http.expectOne(r => r.url === home + '/GetAllPackageDetails' && r.params.get('PackageId') === '7').flush({ result: [product] });
    expect(values).toEqual([product]);
  });

  it('rejects details belonging to a different package', () => {
    let failed = false;
    service.getDetails(7).subscribe({ error: () => failed = true });
    http.expectOne(r => r.url === home + '/GetAllPackageDetails').flush({ result: [{ ...product, packageId: 8 }] });
    expect(failed).toBe(true);
  });

  it('rejects incomplete, invalid, empty or zero-price purchases', () => {
    expect(packagePurchaseIssue(pkg, [product])).toBeNull();
    expect(packagePurchaseIssue({ ...pkg, isValid: false }, [product])).not.toBeNull();
    expect(packagePurchaseIssue(pkg, [])).not.toBeNull();
    expect(packagePurchaseIssue({ ...pkg, final: 0 }, [product])).not.toBeNull();
    expect(packagePurchaseIssue({ ...pkg, final: null }, [product])).not.toBeNull();
    expect(packagePurchaseIssue(pkg, [{ ...product, productPackagePrice: null }])).not.toBeNull();
    expect(packageId('1e2')).toBeNull();
  });

  it('uses the existing guest cart with package metadata and final price; same-ID products stay separate', () => {
    const cart = TestBed.inject(CartService);
    const packageCart = TestBed.inject(PackageCartService);
    cart.addToCart({ productId: 7, packageId: null }, { name_Ar: 'منتج', productPrice: 20 }).subscribe();
    let added = false;
    packageCart.add(pkg, [product]).subscribe(ok => added = ok);
    expect(added).toBe(true);
    const items = cart.items();
    expect(items.length).toBe(2);
    const item = items.find(x => x.packageId === 7)!;
    expect(item.productId).toBeNull();
    expect(item.packageName_Ar).toBe('باقة');
    expect(cart.getUnitPrice(item)).toBe(90);
    expect(item.quantity).toBe(1);
  });

  it('does not add invalid packages to the guest cart or send an HTTP mutation', () => {
    const cart = TestBed.inject(CartService);
    let added = true;
    TestBed.inject(PackageCartService).add({ ...pkg, final: 0 }, [product]).subscribe(ok => added = ok);
    expect(added).toBe(false);
    expect(cart.items()).toEqual([]);
  });

  it('submits only the package ID for signed-in users, never the client price', () => {
    localStorage.setItem('token', 'test-opaque-token');
    let added = false;
    TestBed.inject(PackageCartService).add(pkg, [product]).subscribe(ok => added = ok);
    const request = http.expectOne(r => r.method === 'POST' && r.url.endsWith('/api/UserCartItems'));
    expect(request.request.body).toEqual({ productId: null, packageId: 7 });
    request.flush({});
    http.expectOne(r => r.url.endsWith('/GetByUserId')).flush({ result: [], totalCount: 0, totalPrice: 0 });
    expect(added).toBe(true);
  });
});
