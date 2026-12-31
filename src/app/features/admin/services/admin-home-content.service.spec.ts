import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminHomeContentService } from './admin-home-content.service';
import { emptyContent } from '../models/admin-home-content.model';

describe('AdminHomeContentService',()=>{
  let api:AdminHomeContentService;
  let http:HttpTestingController;
  const slide={...emptyContent('slides'),title_Ar:'عنوان'};
  const service={...emptyContent('services'),title_Ar:'خدمة',url:'/products'};
  const client={...emptyContent('clients'),name:'عميل'};
  const review={...emptyContent('reviews'),clientName:'عميل',softwareName:'برنامج'};
  const photo={base64String:'abc',photoTitle:'title',photoDiscription:'description'};
  beforeEach(()=>{
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    api=TestBed.inject(AdminHomeContentService);http=TestBed.inject(HttpTestingController);
  });
  afterEach(()=>http.verify());
  it('supports pagination and search for slide rows',()=>{
    api.list('slides',2,'عنوان').subscribe(v=>{expect(v.rows[0].id).toBe(5);expect(v.total).toBe(20);expect(v.more).toBe(false);});
    const req=http.expectOne(r=>r.url.endsWith('/LandSectionPhotos'));
    expect(req.request.params.get('PageNumber')).toBe('2');expect(req.request.params.get('SearchValue')).toBe('عنوان');
    req.flush({items:[{id:5,...slide,photoUrl:null}],itemsCount:20,totalPages:2});
  });
  it('uses the documented Id filter for service detail and verifies the returned ID',()=>{
    api.detail('services',4).subscribe(v=>expect(v.id).toBe(4));
    const req=http.expectOne(r=>r.url.endsWith('/CurrentServices'));
    expect(req.request.params.get('Id')).toBe('4');req.flush({items:[{id:4,...service}]});
    api.detail('services',4).subscribe({next:()=>{throw Error('Unexpected result');},error:e=>expect(e.message).toBe('Mismatched item')});
    http.expectOne(r=>r.url.endsWith('/CurrentServices')).flush({items:[{id:5,...service}]});
  });
  it('sends service update and delete using query parameter ID, no ID in body',()=>{
    api.update('services',4,service).subscribe();
    const req=http.expectOne(r=>r.url.endsWith('/CurrentServices')&&r.method==='PUT');
    expect(req.request.params.get('id')).toBe('4');expect(req.request.body).toEqual(service);req.flush('');
    api.remove('services',4).subscribe();
    const del=http.expectOne(r=>r.url.endsWith('/CurrentServices')&&r.method==='DELETE');
    expect(del.request.params.get('id')).toBe('4');del.flush('');
  });
  it('verifies deletion from the filtered list without guessing a record ID',()=>{
    api.exists('clients',3).subscribe(exists=>expect(exists).toBe(false));
    const req=http.expectOne(r=>r.url.endsWith('/Clients')&&r.params.get('Id')==='3');
    req.flush({items:[],itemsCount:0,totalPages:0});
  });
  it('uses distinct photo DTOs when creating or changing a slide or client',()=>{
    api.create('slides',slide,photo).subscribe();
    const req=http.expectOne(r=>r.url.endsWith('/LandSectionPhotos')&&r.method==='POST');
    expect(req.request.body).toEqual({id:0,...slide,base64String:'abc'});req.flush('');
    api.updatePhoto('slides',5,photo).subscribe();
    const put=http.expectOne(r=>r.url.endsWith('/LandSectionPhotos/UpdatePhoto/5')&&r.method==='PUT');
    expect(put.request.body).toEqual({base64String:'abc'});put.flush('');
    api.create('clients',client,photo).subscribe();
    const create=http.expectOne(r=>r.url.endsWith('/Clients')&&r.method==='POST');
    expect(create.request.body).toEqual({id:0,...client,photo});create.flush('');
    api.removePhoto('clients',3).subscribe();
    http.expectOne(r=>r.url.endsWith('/Clients/DeletePhoto/3')&&r.method==='DELETE').flush('');
  });
  it('keeps review metadata separate from photo updates',()=>{
    api.update('reviews',2,review).subscribe();
    const req=http.expectOne(r=>r.url.endsWith('/Reviews/2')&&r.method==='PUT');
    expect(req.request.body).toEqual({id:2,...review});req.flush('');
    api.updatePhoto('reviews',2,photo).subscribe();
    const img=http.expectOne(r=>r.url.endsWith('/Reviews/UpdatePhoto/2')&&r.method==='PUT');
    expect(img.request.body).toEqual(photo);img.flush('');
  });
});

