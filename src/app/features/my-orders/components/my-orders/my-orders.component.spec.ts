import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MyOrdersComponent } from './my-orders.component';
import { environment } from '../../../../../environments/environment';

describe('MyOrdersComponent', () => {
  let http: HttpTestingController;
  const endpoint = `${environment.apiBase}/api/Orders/GetMyOrders`;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MyOrdersComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads paginated orders and sends server-side search and status filter params', () => {
    const fixture = TestBed.createComponent(MyOrdersComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const initialReq = http.expectOne((r) => r.url === endpoint);
    expect(initialReq.request.params.get('PageNumber')).toBe('1');
    expect(initialReq.request.params.get('PageSize')).toBe('10');
    expect(initialReq.request.params.get('SortField')).toBe('Id');
    expect(initialReq.request.params.has('OrderStutusId')).toBe(false);
    initialReq.flush({
      items: [
        { id: 1009, orderStatusId: 3, totalPrice: 1500, address: 'القاهرة' },
      ],
      totalCount: 25,
      totalPages: 3,
    });

    expect(component.orders().length).toBe(1);
    expect(component.totalCount()).toBe(25);
    expect(component.totalPages()).toBe(3);
    expect(component.getTrackingStepIndex(component.orders()[0])).toBe(0);

    // Filter by status (pending -> OrderStutusId=3)
    component.selectFilter('pending');
    const filterReq = http.expectOne((r) => r.url === endpoint);
    expect(filterReq.request.params.get('OrderStutusId')).toBe('3');
    filterReq.flush({ items: [], totalCount: 0, totalPages: 1 });

    // Search by order number (#1009 -> SearchValue=1009)
    component.searchQuery.set('#1009');
    component.onSearchSubmit();
    const searchReq = http.expectOne((r) => r.url === endpoint);
    expect(searchReq.request.params.get('SearchValue')).toBe('1009');
    searchReq.flush({ items: [], totalCount: 0, totalPages: 1 });
  });
});
