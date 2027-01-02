import { AdminAccess, contentIds } from '../../services/admin-access.service';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ContentSection, ContentFields, ContentRow, ContentPhoto, contentKeys, contentSections, emptyContent } from '../../models/admin-home-content.model';
import { AdminHomeContentService, sameContent } from '../../services/admin-home-content.service';
import { ImageUploadDropzoneComponent } from '../../../../shared/components/image-upload-dropzone/image-upload-dropzone.component';

@Component({
  selector:'app-admin-home-content', imports:[FormsModule,RouterLink,ImageUploadDropzoneComponent],
  templateUrl:'./admin-home-content.component.html',styleUrl:'./admin-home-content.component.css'
})
export class AdminHomeContentComponent {
  readonly api=inject(AdminHomeContentService);
  private router=inject(Router);
  private route=inject(ActivatedRoute);
  readonly sections=contentSections;
  readonly access = inject(AdminAccess);
  readonly keys=contentKeys.filter(key => this.access.can(contentIds[key]));
  readonly section=this.route.snapshot.data['section'] as ContentSection|undefined;
  readonly mode=this.route.snapshot.data['mode'] as 'new'|'edit'|undefined;
  readonly recordId=Number(this.route.snapshot.paramMap.get('contentId'));
  readonly sectionId = this.section ? contentIds[this.section] : 0;
  readonly config=this.section?contentSections[this.section]:null;
  readonly base=['/admin/home-content'];
  readonly sectionLink=this.section?[...this.base,this.section]:this.base;
  rows=signal<ContentRow[]>([]);
  selected=signal<ContentRow|null>(null);
  total=signal<number|null>(null);
  page=signal(1);
  more=signal(false);
  loading=signal(false);
  busy=signal(false);
  uncertain=signal(false);
  error=signal('');
  notice=signal('');
  search='';
  private appliedSearch='';
  fields:ContentFields=this.section?emptyContent(this.section):{};
  photo=signal('');
  preview=signal('');
  photoError=signal('');
  reading=signal(false);
  photoTitle='';
  photoDescription='';
  private photoVersion=0;
  ngOnInit(){
    const message=this.router.currentNavigation()?.extras.state?.['contentNotice'];
    if(typeof message==='string')this.notice.set(message);
    if(this.section && this.mode!=='new')void this.load(1);
  }
  blocked(){return this.loading()||this.busy()||this.uncertain();}
  dirty(){const row=this.selected();return !!row&&!!this.section&&!sameContent(this.fields,row.fields,this.section);}
  resetPhoto(row?:ContentRow){
    ++this.photoVersion;this.photo.set('');this.preview.set('');this.reading.set(false);this.photoError.set('');
    this.photoTitle=row?.photoTitle??'';this.photoDescription=row?.photoDescription??'';
  }
  private adopt(row:ContentRow){this.selected.set(row);this.fields={...row.fields};this.resetPhoto(row);}
  async load(p=this.page(),search=this.appliedSearch){
    const s=this.section;
    if(!s||this.loading()||this.busy())return;
    this.loading.set(true);this.error.set('');
    try{
      if(this.mode==='edit')this.adopt(await firstValueFrom(this.api.detail(s,this.recordId)));
      else if(this.mode==='new'){this.fields=emptyContent(s);this.resetPhoto();}
      else{
        const page=await firstValueFrom(this.api.list(s,p,search));
        this.rows.set(page.rows);this.total.set(page.total);this.more.set(page.more);this.page.set(p);this.appliedSearch=search;
      }
      this.uncertain.set(false);
    }catch{this.error.set('تعذر تحميل البيانات. تحقق من الاتصال والصلاحيات وحاول التحديث.');this.uncertain.set(true);}
    finally{this.loading.set(false);}
  }
  refresh(){
    if(this.mode&&(this.dirty()||this.photo()||this.mode==='new')&&!window.confirm('هل تريد تجاهل التعديلات وإعادة تحميل البيانات؟'))return;
    this.notice.set('');void this.load();
  }
  title(row:ContentRow){
    const f=row.fields;
    return f['title_Ar']||f['title_En']||f['name']||f['clientName']||'#'+row.id;
  }
  subtitle(row:ContentRow){
    const f=row.fields;
    return f['subTitle_Ar']||f['subTitle_En']||f['companyName']||[f['activityType'],f['softwareName']].filter(Boolean).join(' · ');
  }
  valid(){
    if(!this.config)return false;
    if(!this.config.fields.every(f=>!f.required||!!this.fields[f.key]?.trim()))return false;
    if(this.section==='services'){
      const link=this.fields['url']?.trim()??'';
      const old=this.selected()?.fields['url']??'';
      if(link&&link!==old&&!/^\/?(products|programs|blog|contact|about|demo-request)(?:[/?#][^\\]*)?$/.test(link)&&!/^https?:\/\/[^/\s]+/i.test(link))return false;
    }
    return this.section!=='reviews'||!!(this.fields['softwareName']?.trim()||this.fields['activityType']?.trim());
  }
  async selectPhoto(file:File){
    if(this.blocked())return;
    const v=++this.photoVersion;this.preview.set('');this.photo.set('');this.photoError.set('');this.reading.set(false);
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>5*1024*1024){this.photoError.set('اختر صورة JPG أو PNG أو WebP حتى 5 ميجابايت.');return;}
    this.reading.set(true);
    try{
      const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(file);});
      if(v!==this.photoVersion)return;
      this.preview.set(data);this.photo.set(data.split(',')[1]||'');if(!this.photoTitle.trim())this.photoTitle=file.name;
    }catch{if(v===this.photoVersion)this.photoError.set('تعذر قراءة الصورة.');}
    finally{if(v===this.photoVersion)this.reading.set(false);}
  }
  private photoBody():ContentPhoto{return {base64String:this.photo(),photoTitle:this.photoTitle.trim(),photoDiscription:this.photoDescription.trim()};}
  private unknown(){this.uncertain.set(true);this.error.set('تعذر تأكيد العملية. أعد تحميل البيانات وتحقق من النتيجة قبل إعادة المحاولة.');}
  private async check(s:ContentSection,before:ContentRow){
    const live=await firstValueFrom(this.api.detail(s,before.id));
    if(!sameContent(before.fields,live.fields,s)||before.photo!==live.photo||before.photoTitle!==live.photoTitle||before.photoDescription!==live.photoDescription)throw Error('Record changed');
  }
  async save(){
    const s=this.section,before=this.selected();
    if(!s||!this.mode||this.blocked()||!this.valid()||this.reading()||this.photoError()|| (this.mode==='edit'&&(!before||!this.dirty()||!!this.photo())) || (this.mode==='new'&&s==='slides'&&!this.photo()))return;
    this.busy.set(true);this.notice.set('');this.error.set('');
    const expected={...this.fields};
    try{
      if(this.mode==='new'){
        await firstValueFrom(this.api.create(s,expected,this.photo()?this.photoBody():undefined));
        await this.router.navigate(this.sectionLink,{state:{contentNotice:'تمت الإضافة. راجع العنصر في القائمة.'}});
      }else if(before){
        await this.check(s,before);
        let failed=false;try{await firstValueFrom(this.api.update(s,before.id,expected));}catch{failed=true;}
        const fresh=await firstValueFrom(this.api.detail(s,before.id));
        if(sameContent(expected,fresh.fields,s)&& (s==='services'||fresh.photo===before.photo)){
          this.adopt(fresh);this.notice.set(failed?'تم التأكد من تعديل البيانات رغم خطأ الاستجابة.':'تم تعديل البيانات.');
        }else this.unknown();
      }
    }catch{this.unknown();}
    finally{this.busy.set(false);}
  }
  async remove(row:ContentRow){
    const s=this.section;if(!s||this.blocked()||!window.confirm('هل تريد حذف '+this.title(row)+'؟'))return;
    this.busy.set(true);this.notice.set('');this.error.set('');
    let done=false, failed=false;
    try{
      await this.check(s,row);
      try{await firstValueFrom(this.api.remove(s,row.id));}catch{failed=true;}
      done=!(await firstValueFrom(this.api.exists(s,row.id)));
      if(!done)this.unknown();
    }catch{this.unknown();}finally{this.busy.set(false);}
    if(done){this.notice.set(failed?'تم التأكد من الحذف رغم خطأ الاستجابة.':'تم حذف العنصر.');await this.load(this.rows().length===1&&this.page()>1?this.page()-1:this.page());}
  }
  async changePhoto(remove=false){
    const s=this.section,before=this.selected();
    if(!s||s==='services'||!before||this.blocked()||this.dirty()||this.reading()||(!remove&&(!this.photo()||this.photoError())))return;
    if(remove&&(!before.photo||!window.confirm('هل تريد حذف الصورة فقط؟')))return;
    this.busy.set(true);this.notice.set('');this.error.set('');
    try{
      await this.check(s,before);
      let failed=false;try{await firstValueFrom(remove?this.api.removePhoto(s,before.id):this.api.updatePhoto(s,before.id,this.photoBody()));}catch{failed=true;}
      const fresh=await firstValueFrom(this.api.detail(s,before.id));
      this.adopt(fresh);
      const sameFields=sameContent(before.fields,fresh.fields,s);
      if(sameFields&&(remove?!fresh.photo:!!fresh.photo&&fresh.photo!==before.photo)){
        this.notice.set(failed?'تم التأكد من التغيير رغم خطأ الاستجابة.':remove?'تم حذف الصورة.':'تم تحديث الصورة.');
      }else if(!failed&&!remove&&sameFields&&fresh.photo)this.notice.set('استجاب الخادم بنجاح. تحقق من معاينة الصورة.');
      else this.unknown();
    }catch{this.unknown();}finally{this.busy.set(false);}
  }
}

