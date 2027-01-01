import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminArticlesService } from './admin-articles.service';
import { blankArticle } from '../models/admin-article.model';

describe('AdminArticlesService',()=>{
  let api:AdminArticlesService;
  let http:HttpTestingController;
  const fields={...blankArticle(),title_Ar:'عنوان',discription_Ar:'محتوى'};
  const photo={base64String:'abc',photoTitle:'test',photoDiscription:''};
  beforeEach(()=>{
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    api=TestBed.inject(AdminArticlesService);http=TestBed.inject(HttpTestingController);
  });
  afterEach(()=>http.verify());
  it('requests article list with documented paging and search',()=>{
    api.list(2,'عنوان').subscribe(p=>{expect(p.rows[0].id).toBe(9);expect(p.total).toBe(15);expect(p.more).toBe(false);});
    const r=http.expectOne(x=>x.url.endsWith('/Article'));
    expect(r.request.params.get('PageNumber')).toBe('2');
    expect(r.request.params.get('SearchValue')).toBe('عنوان');
    expect(r.request.params.get('SortField')).toBe('Id');
    r.flush({items:[{id:9,...fields}],itemsCount:15,totalPages:2});
  });
  it('creates and edits using the exact Swagger bodies',()=>{
    api.create(fields,photo).subscribe();
    const create=http.expectOne(x=>x.url.endsWith('/Article')&&x.method==='POST');
    expect(create.request.body).toEqual({...fields,photo});create.flush('');
    api.update(9,fields).subscribe();
    const edit=http.expectOne(x=>x.url.endsWith('/Article/9')&&x.method==='PUT');
    expect(edit.request.body).toEqual({id:9,...fields});edit.flush('');
  });
  it('rejects an unexpected detail ID',()=>{
    api.detail(9).subscribe({next:()=>{throw Error('Unexpected result');},error:e=>expect(e.message).toBe('Mismatched article')});
    http.expectOne(x=>x.url.endsWith('/Article/9')).flush({result:{id:10,...fields}});
  });
  it('uses the dedicated article photo endpoints and scoped gallery',()=>{
    api.updatePhoto(9,photo).subscribe();
    const update=http.expectOne(x=>x.url.endsWith('/Article/UpdatePhoto/9')&&x.method==='PUT');
    expect(update.request.body).toEqual(photo);update.flush('');
    api.removePhoto(9).subscribe();
    http.expectOne(x=>x.url.endsWith('/Article/DeletePhoto/9')&&x.method==='DELETE').flush('');
    api.gallery(9).subscribe(v=>expect(v.rows[0].articleId).toBe(9));
    const gallery=http.expectOne(x=>x.url.endsWith('/ArticlePhoto')&&x.method==='GET');
    expect(gallery.request.params.get('ArticleId')).toBe('9');
    gallery.flush({items:[{id:2,articleId:9,photoURL:'/ArticlePhotos/test.png'}],itemsCount:1,totalPages:1});
    api.addGalleryPhoto(9,photo).subscribe();
    const add=http.expectOne(x=>x.url.endsWith('/ArticlePhoto')&&x.method==='POST');
    expect(add.request.params.get('ArticleId')).toBe('9');expect(add.request.body).toEqual(photo);add.flush('');
    api.removeGalleryPhoto(2).subscribe();
    http.expectOne(x=>x.url.endsWith('/ArticlePhoto/2')&&x.method==='DELETE').flush('');
  });
  it('rejects gallery rows for a different article',()=>{
    api.gallery(9).subscribe({next:()=>{throw Error('Unexpected result');},error:e=>expect(e.message).toBe('Mismatched article')});
    http.expectOne(x=>x.url.endsWith('/ArticlePhoto')).flush({items:[{id:2,articleId:8}],itemsCount:1,totalPages:1});
  });
});
