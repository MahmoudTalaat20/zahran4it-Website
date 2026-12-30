import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CartService } from './cart.service';
import { CartItem } from '../models/cart-item.model';
import { firstValueFrom } from 'rxjs';

const storageKey = 'zahran_guest_cart';
const row = (id: number, productId: number, quantity: number, userId = 7): CartItem => ({
  id, rowNo: 1, userId, productId, quantity, fullName: null, packageId: null,
  name_Ar: 'Item', name_En: 'Item', productURL: null, packageName_Ar: null,
  packageName_En: null, packageURL: null, productPrice: 20, packagePrice: null,
  total: quantity * 20, isDeleted: false,
});
const response = (...rows: CartItem[]) => ({ result: rows, totalCount: rows.reduce((n, r) => n+r.quantity, 0), totalPrice: rows.reduce((n,r)=>n+r.total,0) });
const step = async () => { await Promise.resolve(); await Promise.resolve(); };

describe('guest cart synchronization', () => {
  let service: CartService;
  let http: HttpTestingController;
  beforeEach(() => {
    localStorage.removeItem(storageKey);
    localStorage.setItem('token', 'test-opaque-token');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(CartService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    localStorage.removeItem(storageKey);
    localStorage.removeItem('token');
  });
  const list = () => http.expectOne(r => r.url.endsWith('/GetByUserId'));
  const saved = () => JSON.parse(localStorage.getItem(storageKey) || '[]');
  it('merges the exact guest quantity into an existing server row and verifies it', async () => {
    localStorage.setItem(storageKey, JSON.stringify([row(100, 12, 3, 0)]));
    const result = firstValueFrom(service.syncGuestCartToServer(7));
    list().flush(response(row(20,12,2)));
    await step();
    const put = http.expectOne(r => r.method === 'PUT' && r.url.endsWith('/20'));
    expect(put.request.body.quantity).toBe(5);
    expect(saved()[0].sync.target).toBe(5);
    put.flush({});
    await step();
    list().flush(response(row(20,12,5)));
    expect((await result).totalCount).toBe(5);
    expect(saved()).toEqual([]);
  });
  it('adds a new row once, then sets and confirms the full quantity', async () => {
    localStorage.setItem(storageKey, JSON.stringify([row(100,12,3,0)]));
    const result = firstValueFrom(service.syncGuestCartToServer(7));
    list().flush(response());
    await step();
    http.expectOne(r => r.method === 'POST' && r.url.endsWith('/UserCartItems')).flush({});
    await step();
    list().flush(response(row(20,12,1)));
    await step();
    const put = http.expectOne(r => r.method === 'PUT' && r.url.endsWith('/20'));
    expect(put.request.body.quantity).toBe(3);
    put.flush({});
    await step();
    list().flush(response(row(20,12,3)));
    expect((await result).totalCount).toBe(3);
    expect(saved()).toEqual([]);
  });
  it('retains an unconfirmed POST and reconciles on retry without re-adding', async () => {
    localStorage.setItem(storageKey, JSON.stringify([row(100,12,1,0)]));
    const first = firstValueFrom(service.syncGuestCartToServer(7));
    list().flush(response());
    await step();
    http.expectOne(r => r.method === 'POST').flush({}, { status: 500, statusText: 'Unknown outcome' });
    await first;
    expect(saved()[0].sync.postAttempted).toBe(true);
    expect(service.pendingSync()).toBe(true);
    const retry = firstValueFrom(service.syncGuestCartToServer(7));
    list().flush(response(row(20,12,1)));
    await retry;
    http.expectNone(r => r.method === 'POST');
    expect(saved()).toEqual([]);
  });
  it('keeps failed PUT progress and does not increment a second time on retry', async () => {
    localStorage.setItem(storageKey, JSON.stringify([row(100,12,2,0)]));
    const first = firstValueFrom(service.syncGuestCartToServer(7));
    list().flush(response(row(20,12,2)));
    await step();
    http.expectOne(r => r.method === 'PUT').flush({}, { status: 500, statusText: 'Unknown outcome' });
    await first;
    expect(saved()[0].sync.target).toBe(4);
    const retry = firstValueFrom(service.syncGuestCartToServer(7));
    list().flush(response(row(20,12,4)));
    await retry;
    http.expectNone(r => r.method === 'PUT');
    expect(saved()).toEqual([]);
  });
  it('does not transfer a journal belonging to a different account', async () => {
    localStorage.setItem(storageKey, JSON.stringify([{ ...row(100,12,2,0), sync: {userId: 7, target: 2, postAttempted: true} }]));
    const result = firstValueFrom(service.syncGuestCartToServer(8));
    list().flush(response(row(40,13,1,8)));
    await result;
    http.expectNone(r => r.method !== 'GET');
    expect(saved()[0].sync.userId).toBe(7);
    expect(service.pendingSync()).toBe(false);
  });
});
