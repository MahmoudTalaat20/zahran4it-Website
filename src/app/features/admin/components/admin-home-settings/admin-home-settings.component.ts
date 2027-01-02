import { AdminAccess } from '../../services/admin-access.service';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminHomeSettings, HomeFlagKey, HomeImageKind, HomeSettingsDto, HomeTextKey, HomeProgramOption, HomeImage } from '../../models/admin-home-settings.model';
import { AdminHomeSettingsService, sameSettings, settingsPayload } from '../../services/admin-home-settings.service';
import { HomeContentService } from '../../../home/services/home-content.service';
import { ImageUploadDropzoneComponent } from '../../../../shared/components/image-upload-dropzone/image-upload-dropzone.component';

const sameImage = (a: HomeImage, b: HomeImage) => a.path === b.path && a.title === b.title && a.description === b.description;
const sameSnapshot = (a: AdminHomeSettings, b: AdminHomeSettings) =>
  sameSettings(a.fields, b.fields) && sameImage(a.landing, b.landing) && sameImage(a.work, b.work);
@Component({
  selector: 'app-admin-home-settings',
  imports: [FormsModule, ImageUploadDropzoneComponent],
  templateUrl: './admin-home-settings.component.html',
  styleUrl: './admin-home-settings.component.css',
})
export class AdminHomeSettingsComponent {
  readonly access = inject(AdminAccess);
  readonly api = inject(AdminHomeSettingsService);
  private home = inject(HomeContentService);
  current = signal<AdminHomeSettings | null>(null);
  draft: HomeSettingsDto | null = null;
  options = signal<HomeProgramOption[]>([]);
  optionsError = signal(false);
  loading = signal(false);
  busy = signal(false);
  uncertain = signal(false);
  notice = signal('');
  error = signal('');
  imageKind = signal<HomeImageKind | null>(null);
  preview = signal('');
  photo = signal('');
  photoError = signal('');
  reading = signal(false);
  photoTitle = '';
  photoDescription = '';
  private photoVersion = 0;
  readonly imageKinds: HomeImageKind[] = ['landing', 'work'];
  readonly imageLabels = {landing: 'صورة الواجهة الرئيسية', work: 'صورة كيف نعمل'};
  readonly groups: {label: string; title: [HomeTextKey, HomeTextKey]; subtitle: [HomeTextKey, HomeTextKey]}[] = [
    {label: 'الواجهة الرئيسية', title: ['lpTitle_Ar','lpTitle_En'], subtitle: ['lpSubTitle_Ar','lpSubTitle_En']},
    {label: 'عملاؤنا وشركاء النجاح', title: ['csTitle_Ar','csTitle_En'], subtitle: ['csSubTitle_Ar','csSubTitle_En']},
    {label: 'آراء العملاء', title: ['rsTitle_Ar','rsTitle_En'], subtitle: ['rsSubTitle_Ar','rsSubTitle_En']},
    {label: 'دعوة التواصل في الفوتر', title: ['fsTitle_Ar','fsTitle_En'], subtitle: ['fsSubTitle_Ar','fsSubTitle_En']},
    {label: 'الشركاء', title: ['lName_Ar','lName_En'], subtitle: ['lSubName_Ar','lSubName_En']},
  ];
  readonly flags: {key: HomeFlagKey; label: string}[] = [
    {key:'showRecentlyArrived',label:'وصل حديثًا'}, {key:'showTodayOffer',label:'عروض اليوم'},
    {key:'showBestSeller',label:'الأكثر مبيعًا'}, {key:'showOurProgrammesInHome',label:'برامجنا وأنظمتنا'},
    {key:'showHowWeWorkInHome',label:'كيف نعمل'}, {key:'showArticlesInHome',label:'أحدث المقالات'},
    {key:'showClientsInHome',label:'عملاؤنا'}, {key:'showClientsReviews',label:'آراء العملاء'},
  ];
  readonly links: {key: HomeTextKey; label: string}[] = [
    {key:'facebookLink',label:'Facebook'}, {key:'instgramLink',label:'Instagram'}, {key:'whatsappLink',label:'WhatsApp'},
    {key:'youtubeLink',label:'YouTube'}, {key:'tiktokLink',label:'TikTok'}, {key:'twiterLink',label:'X / Twitter'},
    {key:'linkedInLink',label:'LinkedIn'}, {key:'githubLink',label:'GitHub'},
  ];
  ngOnInit() { void this.load(); }
  dirty() { const s = this.current(); return !!s && !!this.draft && !sameSettings(s.fields, this.draft); }
  blocked() { return this.loading() || this.busy() || this.uncertain(); }
  valid() {
    if (!this.draft) return false;
    try { settingsPayload(this.draft); } catch { return false; }
    return this.links.every(({key}) => {
      const value = this.draft![key];
      if (!value) return true;
      try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) && !!url.hostname; } catch { return false; }
    });
  }
  hasOption(id: number) { return this.options().some(p => p.id === id); }
  private adopt(s: AdminHomeSettings) { this.current.set(s); this.draft = {...s.fields}; this.resetPhoto(); }
  resetPhoto() {
    ++this.photoVersion; this.imageKind.set(null); this.preview.set(''); this.photo.set('');
    this.photoError.set(''); this.reading.set(false); this.photoTitle = ''; this.photoDescription = '';
  }
  async load() {
    if (this.loading() || this.busy()) return;
    if ((this.dirty() || this.imageKind()) && !window.confirm('هل تريد تجاهل التعديلات غير المحفوظة وإعادة تحميل الإعدادات؟')) return;
    this.loading.set(true); this.error.set(''); this.notice.set('');
    try {
      const s = await firstValueFrom(this.api.current());
      this.adopt(s); this.uncertain.set(false);
    } catch { this.error.set('تعذر تحميل إعدادات الصفحة الرئيسية. حاول تحديث البيانات.'); this.uncertain.set(true); }
    try { this.options.set(await firstValueFrom(this.api.programs())); this.optionsError.set(false); }
    catch { this.optionsError.set(true); }
    finally { this.loading.set(false); }
  }
  private async checkCurrent(before: AdminHomeSettings) {
    const live = await firstValueFrom(this.api.current());
    if (!sameSnapshot(before, live)) throw new Error('Settings changed');
  }
  private unknown() {
    this.uncertain.set(true);
    this.error.set('تعذر تأكيد العملية أو تغيرت الإعدادات على الخادم. أعد تحميل البيانات وتحقق منها قبل المحاولة مرة أخرى.');
  }
  async save() {
    const before = this.current();
    if (!before || !this.draft || !this.dirty() || !this.valid() || this.blocked() || this.imageKind()) return;
    const expected = settingsPayload(this.draft);
    this.busy.set(true); this.notice.set(''); this.error.set('');
    try {
      await this.checkCurrent(before);
      let responseFailed = false;
      try { await firstValueFrom(this.api.save(expected)); } catch { responseFailed = true; }
      const fresh = await firstValueFrom(this.api.current());
      this.home.refresh();
      if (sameSettings(expected, fresh.fields, false) && sameImage(before.landing, fresh.landing) && sameImage(before.work, fresh.work)) {
        this.adopt(fresh);
        this.notice.set(responseFailed ? 'تم التأكد من حفظ الإعدادات على الخادم رغم خطأ الاستجابة.' : 'تم حفظ إعدادات الصفحة الرئيسية.');
      } else { this.unknown(); }
    } catch { this.unknown(); } finally { this.busy.set(false); }
  }
  editImage(kind: HomeImageKind) {
    const s = this.current();
    if (!s || this.blocked() || this.dirty()) return;
    this.resetPhoto(); this.imageKind.set(kind);
    this.photoTitle = s[kind].title ?? ''; this.photoDescription = s[kind].description ?? '';
  }
  async selectPhoto(file: File) {
    if (this.blocked() || !this.imageKind()) return;
    const version = ++this.photoVersion;
    this.preview.set(''); this.photo.set(''); this.photoError.set(''); this.reading.set(false);
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024) {
      this.photoError.set('اختر صورة JPG أو PNG أو WebP بحجم لا يتجاوز 5 ميجابايت.'); return;
    }
    this.reading.set(true);
    try {
      const data = await new Promise<string>((resolve,reject) => {
        const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file);
      });
      if (version !== this.photoVersion) return;
      this.preview.set(data); this.photo.set(data.split(',')[1] || '');
      if (!this.photoTitle.trim()) this.photoTitle = file.name;
    } catch { if (version === this.photoVersion) this.photoError.set('تعذر قراءة الصورة.'); }
    finally { if (version === this.photoVersion) this.reading.set(false); }
  }
  async changeImage(kind: HomeImageKind, remove = false) {
    const before = this.current();
    if (!before || this.blocked() || this.dirty() || (!remove && (this.imageKind() !== kind || !this.photo() || this.reading() || this.photoError()))) return;
    if (remove && (!before[kind].path || !window.confirm('هل تريد حذف ' + this.imageLabels[kind] + '؟'))) return;
    const body = {base64String: this.photo(), photoTitle: this.photoTitle.trim(), photoDiscription: this.photoDescription.trim()};
    const other = kind === 'landing' ? 'work' : 'landing';
    this.busy.set(true); this.notice.set(''); this.error.set('');
    try {
      await this.checkCurrent(before);
      let failed = false;
      try { await firstValueFrom(remove ? this.api.deleteImage(kind) : this.api.updateImage(kind, body)); } catch { failed = true; }
      const fresh = await firstValueFrom(this.api.current());
      this.home.refresh();
      const img = fresh[kind];
      const confirmed = remove ? !img.path : !!this.api.imageUrl(img.path) &&
        (img.title ?? '') === body.photoTitle && (img.description ?? '') === body.photoDiscription &&
        img.path !== before[kind].path;
      const intact = sameSettings(before.fields, fresh.fields, false) && sameImage(before[other], fresh[other]);
      this.adopt(fresh);
      if (confirmed && intact) this.notice.set(failed ? 'تم التأكد من التغيير على الخادم رغم خطأ الاستجابة.' : remove ? 'تم حذف الصورة.' : 'تم تحديث الصورة.');
      else if (!failed && !remove && intact && !!this.api.imageUrl(img.path) && (img.title ?? '') === body.photoTitle && (img.description ?? '') === body.photoDiscription) {
        this.notice.set('استجاب الخادم بنجاح ولم يتغير مسار الصورة. تحقق من المعاينة.');
      } else this.unknown();
    } catch { this.unknown(); } finally { this.busy.set(false); }
  }
}

