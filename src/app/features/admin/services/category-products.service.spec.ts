import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { ProductPayload } from '../models/category-product.model';
import { CategoryProductsService } from './category-products.service';

describe('CategoryProductsService', () => {
  let api: CategoryProductsService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({providers:[provideHttpClient(), provideHttpClientTesting()]});
    api = TestBed.inject(CategoryProductsService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('sends CategoryId and pagination to Products', () => {
    api.list(7,2).subscribe(r => {
      expect(r.rows[0].id).toBe(12); expect(r.total).toBe(21); expect(r.more).toBe(true);
    });
    const req = http.expectOne(r=>r.url.endsWith('/Products'));
    expect(req.request.params.get('CategoryId')).toBe('7');
    expect(req.request.params.get('PageNumber')).toBe('2');
    req.flush({items:[{id:12, name_Ar:'جهاز', categoryId:7}], itemsCount:21,totalPages:3});
  });
  it('rejects a product outside the requested category', () => {
    api.list(7,1).subscribe({next:()=>{throw Error('Unexpected success');},error:e=>expect(e.message).toBe('Invalid category products')});
    http.expectOne(r=>r.url.endsWith('/Products')).flush({items:[{id:12,categoryId:8}]});
  });

  const payload: ProductPayload = {
    id: 999, categoryId: 99, name_Ar: 'منتج', name_En: 'Product',
    specfication_Ar:'', specfication_En:'', brandId:2,statusId:1,modelName:'',
    countryId:null, oldPrice:null, newPrice:20, isOffer:false,isBestSeller:false,isNewArrival:true
  };
  it('uses the selected category when creating a product', () => {
    api.create(7,payload).subscribe();
    const req = http.expectOne(r=>r.url.endsWith('/Products') && r.method==='POST');
    expect(req.request.body).toEqual({...payload,id:0,categoryId:7});
    req.flush({});
  });
  it('updates the requested product without replacing its photo', () => {
    api.update(7,12,{...payload,photo:{base64String:'abc',photoTitle:'',photoDiscription:''}}).subscribe();
    const req = http.expectOne(r=>r.url.endsWith('/Products/12') && r.method==='PUT');
    expect(req.request.body).toEqual({...payload,id:12,categoryId:7});
    req.flush({});
  });
  it('rejects details belonging to a different category', () => {
    api.detail(7,12).subscribe({next:()=>{throw Error('Unexpected success');},error:e=>expect(e.message).toBe('Mismatched product')});
    http.expectOne(r=>r.url.endsWith('/Products/12')).flush({result:{id:12,categoryId:8}});
  });
  it('loads real brand and status options', () => {
    api.editorOptions().subscribe(result=>{
      expect(result.brands).toEqual([{id:2,name:'Brand'}]);
      expect(result.statuses).toEqual([{id:1,name:'Available'}]);
    });
    http.expectOne(r=>r.url.endsWith('/FillBrandsDropdown')).flush({result:[{id:2,name:'Brand'}]});
    http.expectOne(r=>r.url.endsWith('/FillProductStatusDropdown')).flush([{id:1,name:'Available'}]);
  });
  it('uses product deletion and dedicated photo endpoints', () => {
    api.remove(12).subscribe();
    http.expectOne(r=>r.url.endsWith('/Products/12') && r.method==='DELETE').flush({});
    const photo = {base64String:'abc',photoTitle:'',photoDiscription:''};
    api.updatePhoto(12,photo).subscribe();
    const req = http.expectOne(r=>r.url.endsWith('/Products/UpdatePhoto/12') && r.method==='PUT');
    expect(req.request.body).toEqual(photo);
    expect(req.request.responseType).toBe('text');
    req.flush('Updated');
    api.removePhoto(12).subscribe();
    const deletion = http.expectOne(r=>r.url.endsWith('/Products/DeletePhoto/12') && r.method==='DELETE');
    expect(deletion.request.responseType).toBe('text');
    deletion.flush('Deleted');
  });
  it('adds a gallery photo to a product and deletes only the selected gallery image', () => {
    const photo = {base64String:'abc', photoTitle:'side.jpg', photoDiscription:''};
    api.addGalleryPhoto(12, photo).subscribe();
    const add = http.expectOne(r => r.url.endsWith('/ProductImages') && r.method === 'POST');
    expect(add.request.params.get('ProductId')).toBe('12');
    expect(add.request.body).toEqual(photo);
    add.flush({});
    api.removeGalleryPhoto(45).subscribe();
    http.expectOne(r => r.url.endsWith('/ProductImages/45') && r.method === 'DELETE').flush({});
  });
});
