import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { DemoRequestService } from './demo-request.service';
import { DemoRequestComponent } from '../components/demo-request/demo-request.component';

describe('Demo program selection', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ programId: '7' }) } },
        },
      ],
    }),
  );
  it('keeps program names and boolean contact status', () => {
    const http = TestBed.inject(HttpTestingController);
    let rows: unknown;
    TestBed.inject(DemoRequestService)
      .list(1, '')
      .subscribe((value) => (rows = value.rows));
    http
      .expectOne((r) => r.url.endsWith('/DemoRequests'))
      .flush({
        items: [
          { id: 1, programName: ' Smart Cashier ', isDone: false },
          { id: 2, isDone: true },
        ],
      });
    expect(rows).toMatchObject([{ programName: 'Smart Cashier', isDone: false }, { isDone: true }]);
    http.verify();
  });
  it('preselects the linked program and posts the edited numeric ID', () => {
    const http = TestBed.inject(HttpTestingController);
    const form = TestBed.createComponent(DemoRequestComponent).componentInstance;
    form.ngOnInit();
    const first = http.expectOne((r) => r.url.endsWith('/UPrograms'));
    expect(first.request.params.get('SortField')).toBe('Id');
    first.flush({ items: [{ id: 3, name_Ar: 'C' }], totalPages: 2 });
    http
      .expectOne((r) => r.params.get('PageNumber') === '2')
      .flush({
        items: [
          { id: 7, name_Ar: 'A' },
          { id: 8, name_Ar: 'B' },
        ],
      });
    expect(form.demoForm.controls.programId.value).toBe(7);
    form.demoForm.patchValue({
      name: 'Test',
      phone: '01000000000',
      email: 'a@example.com',
      activityType: 'store',
      companyName: 'Test',
      programId: 0,
    });
    form.onSubmit();
    http.expectNone((r) => r.method === 'POST');
    form.demoForm.patchValue({ programId: 8 });
    form.onSubmit();
    const req = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/DemoRequests'));
    expect(req.request.body).toEqual({ ...form.demoForm.getRawValue(), id: 0 });
    req.flush({});
    http.verify();
  });
  it('includes the confirmed program in the contact update', () => {
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(DemoRequestService).markDone(42, 7).subscribe();
    const request = http.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/DemoRequests/42'));
    expect(request.request.body).toEqual({ isDone: true, programId: 7 });
    request.flush({});
    // markDone also refreshes the badge count after a successful update.
    http.expectOne(r => r.method === 'GET' && r.url.endsWith('/DemoRequests') && r.params.get('PageSize') === '100')
      .flush({ items: [] });
    expect(TestBed.inject(DemoRequestService).newCount()).toBe(0);
    http.verify();
  });
});
