import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { UserAddressService } from './user-address.service';
import { AuthService } from '../../../core/services/auth.service';
import { environment } from '../../../../environments/environment';

describe('UserAddressService', () => {
  let service: UserAddressService;
  let http: HttpTestingController;
  const endpoint = `${environment.apiBase}/api/UsersAddress`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: () => true,
            getCurrentUserId: () => 42,
          },
        },
      ],
    });
    service = TestBed.inject(UserAddressService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads saved addresses from GetByUserId and updates signal', () => {
    service.getMyAddresses().subscribe((rows) => {
      expect(rows.length).toBe(1);
      expect(rows[0].address).toBe('15 شارع التحرير');
      expect(service.addresses().length).toBe(1);
    });

    const req = http.expectOne(`${endpoint}/GetByUserId`);
    expect(req.request.method).toBe('GET');
    req.flush({
      result: [
        {
          id: 10,
          userId: 42,
          governmentId: 1,
          governmentName_Ar: 'القاهرة',
          cityId: 5,
          cityName_Ar: 'المعادي',
          address: '15 شارع التحرير',
        },
      ],
    });
  });

  it('adds a new address with userId and removes it on delete', () => {
    service.addAddress({ governmentId: 1, cityId: 5, address: 'شارع 9' }).subscribe((created) => {
      expect(created?.id).toBe(11);
      expect(service.addresses()[0].id).toBe(11);
    });

    const postReq = http.expectOne(endpoint);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({
      userId: 42,
      governmentId: 1,
      cityId: 5,
      address: 'شارع 9',
    });
    postReq.flush({
      result: { id: 11, userId: 42, governmentId: 1, cityId: 5, address: 'شارع 9' },
    });

    service.deleteAddress(11).subscribe(() => {
      expect(service.addresses().length).toBe(0);
    });

    const delReq = http.expectOne(`${endpoint}/11`);
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({});
  });
});
