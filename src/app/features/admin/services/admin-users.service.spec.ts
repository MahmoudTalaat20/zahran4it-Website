import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminUsersService } from './admin-users.service';

describe('AdminUsersService', () => {
  let api: AdminUsersService;
  let http: HttpTestingController;
  const fields = {fullName: 'Test', email: 'test@example.invalid', mobile: '00000000000', governmentId: 1, cityId: 2, address: 'Test'};
  beforeEach(() => {
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting()]});
    api = TestBed.inject(AdminUsersService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sends server filters and omits secrets from list results', async () => {
    const pending = api.list(2, {search: ' Test ', government: 1, city: 2, type: 1});
    const req = http.expectOne(r => r.url.endsWith('/Users'));
    for (const [key,value] of Object.entries({PageNumber:'2', SearchValue:'Test', UserTypeId:'1', GovernmentId:'1', CityId:'2'})) {
      expect(req.request.params.get(key)).toBe(value);
    }
    req.flush({items:[{...fields,id:4,password:'fake'}],itemsCount:25});
    const result = await pending;
    expect(result.more).toBe(true);
    expect(result.items[0]).not.toHaveProperty('password');
  });

  it('rejects mismatched details', async () => {
    const pending = api.detail(2);
    http.expectOne(r => r.url.endsWith('/Users/2')).flush({result:{id:3}});
    await expect(pending).rejects.toThrow();
  });

  it('requests scoped addresses and orders and rejects other owners', async () => {
    for (const [section, path] of [['addresses','UsersAddress'],['orders','Orders']] as const) {
      const pending = api.related(section, 4, 1);
      const req = http.expectOne(r => r.url.endsWith('/'+path) && r.params.get('UserId') === '4');
      req.flush({items:[{id:1,userId:3}]});
      await expect(pending).rejects.toThrow();
    }
  });

  it('preserves zero totals and handles empty pages', async () => {
    const pending = api.related('orders', 4, 1);
    http.expectOne(r => r.url.endsWith('/Orders')).flush({result:{items:[{id:2,userId:4,totalAmount:0}]}});
    expect((await pending).items[0].amount).toBe(0);
    const addresses = api.related('addresses',4,1);
    http.expectOne(r => r.url.endsWith('/UsersAddress')).flush({items:[]});
    expect((await addresses).items).toEqual([]);
  });

  it('creates only a regular user', async () => {
    const pending = api.save(fields,null,'fake');
    const req = http.expectOne(r => r.method === 'POST' && r.url.endsWith('/Users'));
    expect(req.request.body).toEqual({...fields,id:0,password:'fake',userTypeId:3,defaultLang:'ar',isInTop:false});
    req.flush('{"success":true}');
    await pending;
  });

  it('creates a regular supervisor without a super admin flag', async () => {
    const pending = api.save(fields,null,'fake',true);
    const req = http.expectOne(r => r.method === 'POST' && r.url.endsWith('/Users'));
    expect(req.request.body.userTypeId).toBe(2);
    expect(req.request.body.isAdmin).toBeUndefined();
    req.flush('{"success":true}');
    await pending;
  });

  it('only promotes clients with an explicitly cleared admin flag', async () => {
    for (const flags of [{isAdmin:true},{},{isAdmin:null},{isAdmin:false}]) {
      const detail = api.detail(5);
      http.expectOne(r => r.url.endsWith('/Users/5')).flush({id:5,userTypeId:3,defaultLang:'ar',...flags});
      const client = await detail;
      expect(client.type).toBe('مستخدم');
      const pending = api.save(fields,client,'',true);
      if (flags.isAdmin === true || flags.isAdmin === undefined) {
        await expect(pending).rejects.toThrow();
        continue;
      }
      const req = http.expectOne(r => r.method === 'PUT' && r.url.endsWith('/Users/5'));
      expect(req.request.body.userTypeId).toBe(2);
      expect(req.request.body.password).toBeUndefined();
      req.flush('{"success":true}');
      await pending;
    }
  });

  it('preserves role and language and excludes the password on update', async () => {
    const detail = api.detail(5);
    http.expectOne(r => r.url.endsWith('/Users/5')).flush({id:5,userTypeId:2,defaultLang:'en',isInTop:true});
    const pending = api.save(fields,await detail,'not-sent');
    const req = http.expectOne(r => r.method === 'PUT' && r.url.endsWith('/Users/5'));
    expect(req.request.body).toEqual({...fields,id:5,userTypeId:2,defaultLang:'en',isInTop:true});
    req.flush('{"success":false}');
    await expect(pending).rejects.toThrow();
  });
});
