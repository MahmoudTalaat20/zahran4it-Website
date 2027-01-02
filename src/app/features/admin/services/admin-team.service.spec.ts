import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { AdminTeamService } from './admin-team.service';

describe('AdminTeamService', () => {
  let api: AdminTeamService;
  let http: HttpTestingController;
  const photo = {base64String: 'dGVzdA==', photoTitle: 'اختبار', photoDiscription: 'تصميم'};
  beforeEach(() => {
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting()]});
    api = TestBed.inject(AdminTeamService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('requests a filtered page and reads its count', async () => {
    const result = firstValueFrom(api.list(2, ' test '));
    const req = http.expectOne(r => r.method === 'GET' && r.url.endsWith('/OurTeams'));
    expect(req.request.params.get('SearchValue')).toBe('test');
    expect(req.request.params.get('PageNumber')).toBe('2');
    req.flush({items: [{id: 4, name: 'test', title: 'Design'}], itemsCount: 25});
    expect(await result).toMatchObject({total: 25, more: true, rows: [{id: 4, name: 'test'}]});
  });

  it('rejects the wrong member and invalid ids', async () => {
    expect(() => api.remove(0)).toThrow();
    const result = firstValueFrom(api.detail(4));
    http.expectOne(r => r.url.endsWith('/OurTeams/4')).flush({result: {id: 7}});
    await expect(result).rejects.toThrow();
  });

  it('keeps member changes separate from photo changes', async () => {
    const requests = [
      [api.create('A', 'B', photo), 'POST', '', {id: 0, name: 'A', title: 'B', photo}],
      [api.update(4, 'A', 'B'), 'PUT', '/4', {id: 4, name: 'A', title: 'B'}],
      [api.updatePhoto(4, photo), 'PUT', '/UpdatePhoto/4', photo],
      [api.removePhoto(4), 'DELETE', '/DeletePhoto/4', null],
      [api.remove(4), 'DELETE', '/4', null],
    ] as const;
    for (const [request, method, path, body] of requests) {
      const result = firstValueFrom(request);
      const req = http.expectOne(r => r.method === method && r.url.endsWith('/OurTeams' + path));
      expect(req.request.body).toEqual(body);
      req.flush('', {status: 200, statusText: 'OK'});
      await result;
    }
  });

  it('does not accept a failed result returned with HTTP 200', async () => {
    const result = firstValueFrom(api.remove(4));
    http.expectOne(r => r.url.endsWith('/OurTeams/4')).flush('{"success":false}');
    await expect(result).rejects.toThrow();
  });
});
