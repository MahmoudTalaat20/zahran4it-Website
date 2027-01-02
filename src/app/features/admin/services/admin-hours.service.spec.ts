import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminHoursService, schedule } from './admin-hours.service';
import { rangePreview } from '../components/admin-hours/admin-hours.component';

describe('Working hours', () => {
  let api: AdminHoursService;
  let http: HttpTestingController;
  const row = {id: 5, day_Ar: 'الاحد', day_En: 'Sunday', fromHour: '9', toHour: '5'};
  beforeEach(() => {
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting()]});
    api = TestBed.inject(AdminHoursService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('shows seven days with no invented hours', () => {
    const week = schedule([]);
    expect(week.length).toBe(7);
    expect(week[0].day_En).toBe('Saturday');
    expect(week[6].day_En).toBe('Friday');
    expect(week.every(d => !d.id && !d.fromHour && !d.toHour)).toBe(true);
  });

  it('keeps several shifts and unmatched records', () => {
    const week = schedule([row, {...row, id: 9}, {...row, id: 10, day_Ar: '', day_En: 'Other'}]);
    expect(week.map(d => d.id)).toEqual([0,5,9,0,0,0,0,0,10]);
  });

  it('previews the public display and rejects invalid hours', () => {
    expect(rangePreview('٩:٣٠', '٥')).toBe('9:30 ص – 5 م');
    expect(rangePreview('8', '11')).toBe('8 ص – 11 ص');
    expect(rangePreview('9', '09')).toBe('');
    expect(rangePreview('9:75', '5')).toBe('');
  });

  it('reads multiple pages without losing shifts', async () => {
    const result = api.list();
    http.expectOne(req => req.params.get('PageNumber') === '1').flush({items: [row], totalPages: 2});
    await Promise.resolve();
    http.expectOne(req => req.params.get('PageNumber') === '2').flush({items: [{...row, id: 7}], totalPages: 2});
    expect((await result).map(r => r.id)).toEqual([5,7]);
  });

  it('only writes to the intended endpoint', async () => {
    for (const [id, method] of [[0,'POST'],[5,'PUT'],[5,'DELETE']] as const) {
      const pending = api.write({...row, id}, method === 'DELETE');
      const request = http.expectOne(req => req.url.endsWith('/WorkingHours' + (id ? '/5' : '')) && req.method === method);
      expect(request.request.body).toEqual(method === 'DELETE' ? null : {...row, id});
      request.flush('', {status: 200, statusText: 'OK'});
      await pending;
    }
  });

  it('blocks unsafe deletes and rejected writes', async () => {
    await expect(api.write({...row, id: 0}, true)).rejects.toThrow();
    const pending = api.write(row);
    http.expectOne(req => req.url.endsWith('/WorkingHours/5')).flush('{"success":false}');
    await expect(pending).rejects.toThrow();
  });
});
