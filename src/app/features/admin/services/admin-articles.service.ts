import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { resolveUploadedFileUrl } from '../../../core/utils/media-url.util';
import { AdminArticle, ArticleFields, ArticlePage, ArticlePhoto, GalleryPhoto, articleFields } from '../models/admin-article.model';

const rec=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'?x as Record<string,unknown>:{};
const str=(x:unknown):string|null=>typeof x==='string'?x:null;
const bool=(x:unknown):boolean|null=>typeof x==='boolean'?x:null;
function id(x:unknown):number {
  if(typeof x!=='number'||!Number.isSafeInteger(x)||x<=0)throw Error('Invalid ID');
  return x;
}
function photo(r:Record<string,unknown>){
  return {photoURL:str(r['photoURL']),photoTitle:str(r['photoTitle'])??'',photoDiscription:str(r['photoDiscription'])??''};
}
function article(x:unknown):AdminArticle{
  const r=rec(x);
  return {id:id(r['id']),...photo(r),title_Ar:str(r['title_Ar']),title_En:str(r['title_En']),discription_Ar:str(r['discription_Ar']),discription_En:str(r['discription_En']),isInTop:bool(r['isInTop']),isArabic:bool(r['isArabic']),creationDate:str(r['creationDate'])??'',creator:str(r['creator'])??'',viewsCount:typeof r['viewsCount']==='number'?r['viewsCount']:null};
}
function galleryPhoto(x:unknown,articleId:number):GalleryPhoto{
  const r=rec(x);
  if(id(r['articleId'])!==articleId)throw Error('Mismatched article');
  return {id:id(r['id']),articleId,...photo(r)};
}
@Injectable({providedIn:'root'})
export class AdminArticlesService {
  private http=inject(HttpClient);
  private base=environment.apiBase.replace(/\/+$/,'')+'/api/';
  readonly pageSize=12;
  readonly imageUrl=resolveUploadedFileUrl;
  private params(p:number,search=''){
    return {PageNumber:p,PageSize:this.pageSize,SortField:'Id',SortDirection:'desc',...(search.trim()?{SearchValue:search.trim()}:{})};
  }
  private parsePage<T extends {id:number}>(raw:unknown,p:number,parse:(x:unknown)=>T):ArticlePage<T>{
    const r=rec(raw),body=rec(r['result']??raw);
    if(!Array.isArray(body['items']))throw Error('Invalid list response');
    const rows=body['items'].map(parse);
    if(new Set(rows.map(row=>row.id)).size!==rows.length)throw Error('Duplicate ID');
    const total=body['itemsCount'],pages=body['totalPages'];
    if(typeof total!=='number'||!Number.isSafeInteger(total)||total<0||typeof pages!=='number'||!Number.isSafeInteger(pages)||pages<0)throw Error('Invalid pagination');
    return {rows,total,more:p<pages};
  }
  list(p=1,search=''){
    return this.http.get<unknown>(this.base+'Article',{params:this.params(p,search),cache:'no-store'}).pipe(timeout(15000),map(raw=>this.parsePage(raw,p,article)));
  }
  detail(articleId:number){
    const record=id(articleId);
    return this.http.get<unknown>(this.base+'Article/'+record,{cache:'no-store'}).pipe(timeout(15000),map(raw=>{
      const row=article(rec(raw)['result']??raw);
      if(row.id!==record)throw Error('Mismatched article');
      return row;
    }));
  }
  create(fields:ArticleFields,photo?:ArticlePhoto){
    return this.http.post(this.base+'Article',{...articleFields(fields),...(photo?{photo}:{})},{responseType:'text'}).pipe(timeout(20000));
  }
  update(articleId:number,fields:ArticleFields){
    return this.http.put(this.base+'Article/'+id(articleId),{id:articleId,...articleFields(fields)},{responseType:'text'}).pipe(timeout(20000));
  }
  remove(articleId:number){
    return this.http.delete(this.base+'Article/'+id(articleId),{responseType:'text'}).pipe(timeout(20000));
  }
  exists(articleId:number){
    const record=id(articleId);
    return this.http.get<unknown>(this.base+'Article',{params:{...this.params(1),Id:record},cache:'no-store'}).pipe(timeout(15000),map(raw=>{
      const rows=this.parsePage(raw,1,article).rows;
      if(rows.some(row=>row.id!==record))throw Error('Mismatched article filter');
      return rows.some(row=>row.id===record);
    }));
  }
  updatePhoto(articleId:number,photo:ArticlePhoto){
    return this.http.put(this.base+'Article/UpdatePhoto/'+id(articleId),photo,{responseType:'text'}).pipe(timeout(20000));
  }
  removePhoto(articleId:number){
    return this.http.delete(this.base+'Article/DeletePhoto/'+id(articleId),{responseType:'text'}).pipe(timeout(20000));
  }
  gallery(articleId:number,p=1){
    const record=id(articleId);
    return this.http.get<unknown>(this.base+'ArticlePhoto',{params:{...this.params(p),ArticleId:record},cache:'no-store'}).pipe(timeout(15000),map(raw=>this.parsePage(raw,p,x=>galleryPhoto(x,record))));
  }
  addGalleryPhoto(articleId:number,photo:ArticlePhoto){
    return this.http.post(this.base+'ArticlePhoto',photo,{params:{ArticleId:id(articleId)},responseType:'text'}).pipe(timeout(20000));
  }
  removeGalleryPhoto(photoId:number){
    const pic=id(photoId);
    return this.http.delete(this.base+'ArticlePhoto/'+pic,{responseType:'text'}).pipe(timeout(20000));
  }
}
