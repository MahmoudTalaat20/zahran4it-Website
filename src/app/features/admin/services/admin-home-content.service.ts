import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { imageUrl } from '../../home/services/home-content.service';
import { ContentFields, ContentPhoto, ContentRow, ContentPage, ContentSection, contentSections } from '../models/admin-home-content.model';

const rec = (x: unknown): Record<string, unknown> => x && typeof x === 'object' ? x as Record<string, unknown> : {};
const unwrap = (x: unknown) => rec(x)['result'] ?? rec(x)['data'] ?? x;
function id(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) throw Error('Invalid ID');
  return value;
}
function field(x: unknown): string | null {
  if (x === null || typeof x === 'string') return x;
  throw Error('Invalid field');
}
export function contentPayload(section: ContentSection, source: ContentFields): ContentFields {
  return Object.fromEntries(contentSections[section].fields.map(f => [f.key,field(source[f.key])]));
}
export function parseContent(section: ContentSection, raw: unknown): ContentRow {
  const r = rec(raw);
  const fields = contentPayload(section, r as ContentFields);
  const path = r[section === 'slides' ? 'photoUrl' : section === 'services' ? 'iconUrl' : 'photoURL'];
  return {id:id(r['id']),fields,photo:typeof path === 'string' && imageUrl(path) ? path : null,
    photoTitle:typeof r['photoTitle'] === 'string' ? r['photoTitle'] : '',
    photoDescription:typeof r['photoDiscription'] === 'string' ? r['photoDiscription'] : ''};
}
export function sameContent(a: ContentFields,b: ContentFields,section: ContentSection) {
  return contentSections[section].fields.every(f => (a[f.key] ?? '') === (b[f.key] ?? ''));
}
@Injectable({providedIn:'root'})
export class AdminHomeContentService {
  private http=inject(HttpClient);
  private base=environment.apiBase+'/api/';
  readonly pageSize=12;
  imageUrl=imageUrl;
  private url(s: ContentSection) { return this.base+contentSections[s].endpoint; }
  private params(p:number, search='', recordId?:number) {
    return {PageNumber:p,PageSize:this.pageSize,SortField:'Id',SortDirection:'desc',...(search.trim()?{SearchValue:search.trim()}:{}),...(recordId===undefined?{}:{Id:id(recordId)})};
  }
  private page(s:ContentSection,raw:unknown,p:number):ContentPage {
    const body=unwrap(raw), obj=rec(body), outer=rec(raw);
    const rows=Array.isArray(body)?body:obj['items'];
    if(!Array.isArray(rows)) throw Error('Invalid list');
    const parsed=rows.map(r=>parseContent(s,r));
    if(new Set(parsed.map(r=>r.id)).size!==parsed.length) throw Error('Duplicate ID');
    const count=obj['itemsCount']??outer['itemsCount']??obj['totalCount']??outer['totalCount'];
    const total=typeof count==='number'&&Number.isSafeInteger(count)&&count>=0?count:null;
    const pages=obj['totalPages']??outer['totalPages'];
    return {rows:parsed,total,more:typeof pages==='number'?p<pages:total!==null?p*this.pageSize<total:parsed.length===this.pageSize};
  }
  list(s:ContentSection,p=1,search='') {
    return this.http.get<unknown>(this.url(s),{params:this.params(p,search),cache:'no-store'}).pipe(timeout(15000),map(v=>this.page(s,v,p)));
  }
  detail(s:ContentSection,recordId:number) {
    const record=id(recordId);
    // CurrentServices/{id} returns 400; its documented Id filter returns the matching record.
    if(s==='services') return this.http.get<unknown>(this.url(s),{params:this.params(1,'',record),cache:'no-store'}).pipe(timeout(15000),map(v=>{
      const rows=this.page(s,v,1).rows;
      if(rows.length!==1||rows[0].id!==record) throw Error('Mismatched item');
      return rows[0];
    }));
    return this.http.get<unknown>(this.url(s)+'/'+record,{cache:'no-store'}).pipe(timeout(15000),map(v=>{
      const row=parseContent(s,unwrap(v));
      if(row.id!==record) throw Error('Mismatched item');
      return row;
    }));
  }
  exists(s:ContentSection,recordId:number) {
    const record=id(recordId);
    return this.http.get<unknown>(this.url(s),{params:this.params(1,'',record),cache:'no-store'}).pipe(timeout(15000),map(v=>{
      const rows=this.page(s,v,1).rows;
      if(rows.some(row=>row.id!==record))throw Error('Mismatched filtered list');
      return rows.some(row=>row.id===record);
    }));
  }
  create(s:ContentSection,f:ContentFields,photo?:ContentPhoto) {
    const fields=contentPayload(s,f);
    const body=s==='services'?fields:s==='slides'?{id:0,...fields,...(photo?{base64String:photo.base64String}:{})}:{id:0,...fields,...(photo?{photo}:{})};
    return this.http.post(this.url(s),body,{responseType:'text'}).pipe(timeout(20000));
  }
  update(s:ContentSection,recordId:number,f:ContentFields) {
    const fields=contentPayload(s,f), record=id(recordId);
    return this.http.put(s==='services'?this.url(s):this.url(s)+'/'+record,s==='services'?fields:{id:record,...fields},
      {responseType:'text',...(s==='services'?{params:{id:record}}:{})}).pipe(timeout(20000));
  }
  remove(s:ContentSection,recordId:number) {
    const record=id(recordId);
    return this.http.delete(s==='services'?this.url(s):this.url(s)+'/'+record,
      {responseType:'text',...(s==='services'?{params:{id:record}}:{})}).pipe(timeout(20000));
  }
  updatePhoto(s:ContentSection,recordId:number,photo:ContentPhoto) {
    if(s==='services') throw Error('No photo endpoint');
    return this.http.put(this.url(s)+'/UpdatePhoto/'+id(recordId),s==='slides'?{base64String:photo.base64String}:photo,{responseType:'text'}).pipe(timeout(20000));
  }
  removePhoto(s:ContentSection,recordId:number) {
    if(s==='services') throw Error('No photo endpoint');
    return this.http.delete(this.url(s)+'/DeletePhoto/'+id(recordId),{responseType:'text'}).pipe(timeout(20000));
  }
}

