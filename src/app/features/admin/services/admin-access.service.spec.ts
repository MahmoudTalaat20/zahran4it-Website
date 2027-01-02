import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminAccess, allowed, parseGrants, requestRule } from './admin-access.service';
import { AdminPermissionsComponent } from '../components/admin-permissions/admin-permissions.component';
import { AuthService } from '../../../core/services/auth.service';
import { signal } from '@angular/core';

describe('AdminAccess', () => {
  const grant = {menuId:6,read:true,insert:null,update:true,delete:false};
  const user = signal({token:'mock',userTypeId:2,isAdmin:false});
  let api: AdminAccess;
  let http: HttpTestingController;
  beforeEach(() => {
    user.set({token:'mock',userTypeId:2,isAdmin:false});
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting(),
      {provide:AuthService,useValue:{currentUser:user,getCurrentUserId:()=>4,isAdmin:()=>user().userTypeId===2}}]});
    api = TestBed.inject(AdminAccess);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(()=>http.verify());
  it('refuses unknown or conflicting grants',()=>{
    for(const rows of [[grant,grant],[{...grant,userId:7}],[{...grant,read:'true'}]]) {
      expect(()=>parseGrants(rows,4)).toThrow();
    }
  });
  it('requires type 2 even with an admin flag',()=>{
    user.set({...user(),userTypeId:3,isAdmin:true});
    expect(api.superAdmin()).toBe(false);
    expect(api.can(6)).toBe(false);
  });
  it('limits routes and operations by session',async()=>{
    const pending=api.ensure();
    http.expectOne(r=>r.url.endsWith('UsersPermissions?UserId=4')).flush([grant,{...grant,menuId:11}]);
    await pending;
    expect(api.route('/admin/orders/12')).toBe(true);
    expect(api.route('/admin/permissions')).toBe(false);
    expect(api.can(6,'delete')).toBe(false);
    expect(api.can(6,'update')).toBe(true);
    expect(requestRule('Orders/AcceptOrder','POST')).toEqual([6,'update']);
    user.set({...user(),token:'changed'});
    expect(api.can(6)).toBe(false);
    await expect(api.save(7,[],[])).rejects.toThrow();
  });
  it('loads the catalog without Menus and excludes self',async()=>{
    user.set({...user(),isAdmin:true});
    const pending=api.directory();
    http.expectOne(r=>r.url.endsWith('/GetAllAdmin')).flush([{id:4},{id:7,fullName:'Test'}]);
    http.expectOne(r=>r.url.endsWith('/GetAllPermission')).flush([{id:6,caption:'Orders'}]);
    expect((await pending).people).toEqual([{id:7,fullName:'Test'}]);
  });
  it('derives visibility without granting any additional writes',()=>{
    const empty={menuId:1,read:false,insert:false,update:false,delete:false};
    expect(allowed([empty],1)).toBe(false);
    for(const key of ['insert','update','delete'] as const) {
      const row={...empty,[key]:true};
      expect(allowed([row],1)).toBe(true);
      expect(allowed([{...row,menuId:11}],11)).toBe(false);
      for(const op of ['insert','update','delete'] as const)
        expect(allowed([row],1,op)).toBe(key===op);
    }
  });
  it('preserves nullable and implicit grants when editing another section',async()=>{
    user.set({...user(),isAdmin:true});
    const original=[{...grant,read:false},{...grant,menuId:1},{...grant,menuId:11}];
    const editor=TestBed.runInInjectionContext(()=>new AdminPermissionsComponent());
    editor.sections.set(original.map(g=>({id:g.menuId,caption:'Test'})));
    original.forEach(g=>editor.names.set(g.menuId,'Test'));
    const select=editor.select({id:7,fullName:'Test'});
    const fetch=()=>http.expectOne(r=>r.url.endsWith('UsersPermissions?UserId=7'));
    fetch().flush(original);
    await select;
    expect(editor.canView(editor.rows()[0])).toBe(true);
    expect(editor.dirty()).toBe(false);
    editor.change(1,'delete',true);
    const save=editor.save({open:true,close:()=>{}} as HTMLDialogElement);
    fetch().flush(original);
    await new Promise(resolve=>setTimeout(resolve,0));
    const req=http.expectOne(r=>r.url.endsWith('/SetUserPermissionsCompany'));
    const expected=[original[0],{...original[1],delete:true},original[2]];
    expect(req.request.body.perms).toEqual(expected);
    req.flush('true');
    await new Promise(resolve=>setTimeout(resolve,0));
    fetch().flush(expected);
    await save;
    expect(editor.error()).toBe('');
    editor.change(6,'update',false);
    expect(editor.canView(editor.rows()[0])).toBe(false);
    editor.change(1,'delete',false);
    expect(editor.canView(editor.rows()[1])).toBe(true);
  });
  it('blocks stale saves before posting',async()=>{
    user.set({...user(),isAdmin:true});
    const save=api.save(7,[grant],[grant]);
    http.expectOne(r=>r.url.endsWith('UsersPermissions?UserId=7')).flush([{...grant,delete:true}]);
    await expect(save).rejects.toThrow('Permissions changed');
    http.expectNone(r=>r.method==='POST');
  });
});
