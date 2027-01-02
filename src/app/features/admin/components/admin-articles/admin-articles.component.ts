import { AdminAccess } from '../../services/admin-access.service';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdminArticle, ArticleFields, ArticlePhoto, GalleryPhoto, articleFields, blankArticle, sameArticle } from '../../models/admin-article.model';
import { AdminArticlesService } from '../../services/admin-articles.service';
import { ImageUploadDropzoneComponent } from '../../../../shared/components/image-upload-dropzone/image-upload-dropzone.component';

@Component({
  selector:'app-admin-articles',
  imports:[FormsModule,RouterLink,ImageUploadDropzoneComponent],
  templateUrl:'./admin-articles.component.html',
  styleUrl:'./admin-articles.component.css',
})
export class AdminArticlesComponent {
  readonly access = inject(AdminAccess);
  readonly api=inject(AdminArticlesService);
  private route=inject(ActivatedRoute);
  private router=inject(Router);
  readonly mode=this.route.snapshot.data['mode'] as 'new'|'edit'|'photos'|undefined;
  readonly articleId=Number(this.route.snapshot.paramMap.get('articleId'));
  readonly base=['/admin/articles'];
  rows=signal<AdminArticle[]>([]);
  selected=signal<AdminArticle|null>(null);
  photos=signal<GalleryPhoto[]>([]);
  page=signal(1);
  total=signal(0);
  more=signal(false);
  loading=signal(false);
  busy=signal(false);
  uncertain=signal(false);
  error=signal('');
  notice=signal('');
  search='';
  private appliedSearch='';
  fields:ArticleFields=blankArticle();
  preview=signal('');
  photo=signal('');
  reading=signal(false);
  photoError=signal('');
  photoTitle='';
  photoDescription='';
  galleryFiles=signal<File[]>([]);
  private photoVersion=0;

  ngOnInit(){
    const note=this.router.currentNavigation()?.extras.state?.['articleNotice'];
    if(typeof note==='string')this.notice.set(note);
    if(this.mode!=='new')void this.load();
  }
  blocked(){return this.loading()||this.busy()||this.uncertain();}
  dirty(){const row=this.selected();return !!row&&!sameArticle(this.fields,row);}
  title(row:AdminArticle){return row.title_Ar?.trim()||row.title_En?.trim()||'#'+row.id;}
  valid(){
    const en=this.fields.isArabic===false;
    return !!(en?this.fields.title_En?.trim()&&this.fields.discription_En?.trim():this.fields.title_Ar?.trim()&&this.fields.discription_Ar?.trim());
  }
  resetPhoto(row?:AdminArticle){
    ++this.photoVersion;
    this.preview.set('');this.photo.set('');this.photoError.set('');this.reading.set(false);
    this.photoTitle=row?.photoTitle??'';this.photoDescription=row?.photoDiscription??'';
  }
  private adopt(row:AdminArticle){
    this.selected.set(row);this.fields=articleFields(row);this.resetPhoto(row);
  }
  async load(p=this.page(),search=this.appliedSearch){
    if(this.loading()||this.busy())return;
    this.loading.set(true);this.error.set('');
    try{
      if(this.mode==='edit'||this.mode==='photos'){
        this.adopt(await firstValueFrom(this.api.detail(this.articleId)));
        if(this.mode==='photos'){
          const result=await firstValueFrom(this.api.gallery(this.articleId,p));
          this.photos.set(result.rows);this.page.set(p);this.total.set(result.total);this.more.set(result.more);
          this.galleryFiles.set([]);
        }
      }else if(!this.mode){
        const result=await firstValueFrom(this.api.list(p,search));
        this.rows.set(result.rows);this.page.set(p);this.total.set(result.total);this.more.set(result.more);this.appliedSearch=search;
      }
      this.uncertain.set(false);
    }catch{this.error.set('تعذر تحميل البيانات. تحقق من الاتصال والصلاحيات ثم حدّث الصفحة.');this.uncertain.set(true);}
    finally{this.loading.set(false);}
  }
  refresh(){
    if((this.dirty()||this.photo()||this.galleryFiles().length)&&!window.confirm('تجاهل التعديلات غير المحفوظة؟'))return;
    this.notice.set('');void this.load();
  }
  private checkFile(file:File){
    return ['image/jpeg','image/png','image/webp'].includes(file.type)&&file.size>0&&file.size<=5*1024*1024;
  }
  private readFile(file:File):Promise<string>{
    return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('Invalid image'));reader.onerror=reject;reader.readAsDataURL(file);});
  }
  async selectPhoto(file:File){
    if(this.blocked()||(this.mode==='edit'&&this.dirty()))return;
    const v=++this.photoVersion;
    this.preview.set('');this.photo.set('');this.photoError.set('');this.reading.set(false);
    if(!this.checkFile(file)){this.photoError.set('اختر صورة JPG أو PNG أو WebP حتى 5 ميجابايت.');return;}
    this.reading.set(true);
    try{
      const data=await this.readFile(file);
      if(v!==this.photoVersion)return;
      this.preview.set(data);this.photo.set(data.split(',')[1]||'');
      this.photoTitle=file.name;
    }catch{if(v===this.photoVersion)this.photoError.set('تعذر قراءة الصورة.');}
    finally{if(v===this.photoVersion)this.reading.set(false);}
  }
  private photoBody():ArticlePhoto{
    return {base64String:this.photo(),photoTitle:this.photoTitle.trim(),photoDiscription:this.photoDescription.trim()};
  }
  private unknown(message='تعذر تأكيد العملية. حدّث البيانات وتحقق من النتيجة قبل إعادة المحاولة.'){
    this.uncertain.set(true);this.error.set(message);
  }
  private async check(before:AdminArticle){
    const fresh=await firstValueFrom(this.api.detail(before.id));
    if(!sameArticle(before,fresh)||before.photoURL!==fresh.photoURL||before.photoTitle!==fresh.photoTitle||before.photoDiscription!==fresh.photoDiscription)throw Error('Article changed');
  }
  async save(){
    const before=this.selected();
    if(this.blocked()||!this.valid()||this.reading()||this.photoError()||(this.mode==='edit'&&(!before||!this.dirty()||!!this.photo())))return;
    this.busy.set(true);this.notice.set('');this.error.set('');
    const fields=articleFields(this.fields);
    try{
      if(this.mode==='new'){
        await firstValueFrom(this.api.create(fields,this.photo()?this.photoBody():undefined));
        await this.router.navigate(this.base,{state:{articleNotice:'تم إرسال المقال بنجاح. راجعه في القائمة.'}});
      }else if(this.mode==='edit'&&before){
        await this.check(before);
        let failed=false;try{await firstValueFrom(this.api.update(before.id,fields));}catch{failed=true;}
        const fresh=await firstValueFrom(this.api.detail(before.id));
        if(sameArticle(fields,fresh)&&fresh.photoURL===before.photoURL){
          this.adopt(fresh);this.notice.set(failed?'تم التأكد من التعديل رغم خطأ الاستجابة.':'تم تعديل المقال.');
        }else this.unknown();
      }
    }catch{
      this.unknown(this.mode==='new'?'تعذر تأكيد إضافة المقال. ارجع للقائمة للتحقق قبل إنشاء مقال آخر.':undefined);
    }finally{this.busy.set(false);}
  }
  async remove(row:AdminArticle){
    if(this.blocked()||!window.confirm('حذف المقال: '+this.title(row)+'؟'))return;
    this.busy.set(true);this.error.set('');this.notice.set('');
    let deleted=false,failed=false;
    try{
      await this.check(row);
      try{await firstValueFrom(this.api.remove(row.id));}catch{failed=true;}
      deleted=!(await firstValueFrom(this.api.exists(row.id)));
      if(!deleted)this.unknown();
    }catch{this.unknown();}finally{this.busy.set(false);}
    if(deleted){
      this.notice.set(failed?'تم التأكد من الحذف رغم خطأ الاستجابة.':'تم حذف المقال.');
      await this.load(this.rows().length===1&&this.page()>1?this.page()-1:this.page());
    }
  }
  async changePhoto(remove=false){
    const before=this.selected();
    if(!before||this.blocked()||this.dirty()||this.reading()||(!remove&&(!this.photo()||this.photoError())))return;
    if(remove&&(!before.photoURL||!window.confirm('حذف الصورة الرئيسية فقط؟')))return;
    this.busy.set(true);this.error.set('');this.notice.set('');
    try{
      await this.check(before);
      let failed=false;try{await firstValueFrom(remove?this.api.removePhoto(before.id):this.api.updatePhoto(before.id,this.photoBody()));}catch{failed=true;}
      const fresh=await firstValueFrom(this.api.detail(before.id));
      this.adopt(fresh);
      if(sameArticle(before,fresh)&&(remove?!fresh.photoURL:!!fresh.photoURL&&fresh.photoURL!==before.photoURL)){
        this.notice.set(failed?'تم التأكد من تغيير الصورة رغم خطأ الاستجابة.':remove?'تم حذف الصورة.':'تم تحديث الصورة.');
      }else if(!failed&&!remove&&sameArticle(before,fresh)&&fresh.photoURL){
        this.notice.set('استجاب الخادم بنجاح. تحقق من معاينة الصورة.');
      }else this.unknown();
    }catch{this.unknown();}finally{this.busy.set(false);}
  }
  selectGallery(event:Event){
    if(this.blocked())return;
    const input=event.target as HTMLInputElement;
    const files=Array.from(input.files??[]);input.value='';
    this.error.set('');this.galleryFiles.set([]);
    if(files.length>10||files.some(f=>!this.checkFile(f))){
      this.error.set('اختر حتى 10 صور JPG أو PNG أو WebP، بحد أقصى 5 ميجابايت للصورة.');return;
    }
    this.galleryFiles.set(files);
  }
  async uploadGallery(){
    if(this.blocked()||!this.selected()||!this.galleryFiles().length)return;
    this.busy.set(true);this.error.set('');this.notice.set('');
    let uploaded=0,failed=false;
    const files=this.galleryFiles();
    try{
      for(const file of files){
        const data=await this.readFile(file);
        await firstValueFrom(this.api.addGalleryPhoto(this.articleId,{base64String:data.split(',')[1]||'',photoTitle:file.name,photoDiscription:''}));
        uploaded++;
      }
    }catch{failed=true;}
    finally{this.galleryFiles.set([]);this.busy.set(false);}
    await this.load(1);
    if(failed)this.unknown('توقف رفع الصور بعد '+uploaded+' استجابة ناجحة. تحقق من المعرض قبل إعادة اختيار الصور المتبقية.');
    else if(!this.uncertain())this.notice.set('تم إرسال '+uploaded+' صورة للمعرض. راجع الصور بعد التحميل.');
  }
  async deleteGallery(row:GalleryPhoto){
    if(this.blocked()||row.articleId!==this.articleId||!window.confirm('حذف هذه الصورة من المعرض؟'))return;
    this.busy.set(true);this.error.set('');this.notice.set('');
    let failed=false;
    try{
      const page=await firstValueFrom(this.api.gallery(this.articleId,this.page()));
      if(!page.rows.some(p=>p.id===row.id))throw Error('Photo changed');
      try{await firstValueFrom(this.api.removeGalleryPhoto(row.id));}catch{failed=true;}
      const fresh=await firstValueFrom(this.api.gallery(this.articleId,this.page()));
      if(fresh.total===page.total-1&&!fresh.rows.some(p=>p.id===row.id)){
        this.notice.set(failed?'تم التأكد من حذف الصورة رغم خطأ الاستجابة.':'تم حذف الصورة.');
      }else this.unknown();
    }catch{this.unknown();}finally{this.busy.set(false);}
    if(!this.uncertain())await this.load(this.photos().length===1&&this.page()>1?this.page()-1:this.page());
  }
}
