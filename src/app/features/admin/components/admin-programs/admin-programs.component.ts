import { AdminAccess } from '../../services/admin-access.service';
import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, forkJoin } from 'rxjs';
import { AdminProgram, AdminProgramItem, ProgramFields, ProgramOption, ProgramPhotoFields, ProgramSection } from '../../models/admin-program.model';
import { AdminProgramsService } from '../../services/admin-programs.service';
import { ImageUploadDropzoneComponent } from '../../../../shared/components/image-upload-dropzone/image-upload-dropzone.component';

@Component({selector: 'app-admin-programs', imports: [FormsModule, NgTemplateOutlet, RouterLink, ImageUploadDropzoneComponent],
  templateUrl: './admin-programs.component.html', styleUrl: './admin-programs.component.css'})
export class AdminProgramsComponent {
  readonly access = inject(AdminAccess);
  readonly api = inject(AdminProgramsService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  readonly mode = this.route.snapshot.data['mode'] as 'new' | 'edit' | ProgramSection | undefined;
  readonly recordId = Number(this.route.snapshot.paramMap.get('programId'));
  readonly section = this.mode === 'features' || this.mode === 'activities' || this.mode === 'photos' ? this.mode : null;
  readonly labels = {features: 'المميزات', activities: 'الأنشطة', photos: 'معرض الصور'};
  readonly sections: ProgramSection[] = ['features', 'activities', 'photos'];
  rows = signal<AdminProgram[]>([]);
  items = signal<AdminProgramItem[]>([]);
  selected = signal<AdminProgram | null>(null);
  options = signal<ProgramOption[]>([]);
  total = signal<number | null>(null);
  page = signal(1);
  more = signal(false);
  loading = signal(false);
  busy = signal(false);
  uncertain = signal(false);
  error = signal('');
  notice = signal('');
  search = '';
  private appliedSearch = '';
  fields: ProgramFields = {programId: 0, name_Ar: '', name_En: '', description1: '', description2: '', isInTop: false, downloadLink: null};
  editingItem = signal<AdminProgramItem | null>(null);
  itemEditor = signal(false);
  nameAr = '';
  nameEn = '';
  photo = signal('');
  preview = signal('');
  reading = signal(false);
  photoError = signal('');
  photoTitle = '';
  photoDescription = '';
  private photoVersion = 0;
  confirm = viewChild<ElementRef<HTMLDialogElement>>('confirm');
  target = signal<{id: number; name: string; type: 'program' | 'item' | 'photo'} | null>(null);

  ngOnInit() {
    const notice = this.router.currentNavigation()?.extras.state?.['programNotice'];
    if (typeof notice === 'string') this.notice.set(notice);
    void this.load(1);
  }
  async load(p = this.page(), search = this.appliedSearch) {
    if (this.loading() || this.busy()) return;
    this.loading.set(true); this.error.set('');
    try {
      if (this.mode === 'new') this.options.set(await firstValueFrom(this.api.options()));
      else if (this.mode === 'edit') {
        const result = await firstValueFrom(forkJoin({row: this.api.detail(this.recordId), options: this.api.options()}));
        this.selected.set(result.row); this.options.set(result.options);
        const {programId, name_Ar, name_En, description1, description2, isInTop, downloadLink} = result.row;
        this.fields = {programId, name_Ar, name_En, description1, description2, isInTop, downloadLink};
        this.resetPhoto(result.row);
      } else if (this.section) {
        const result = await firstValueFrom(forkJoin({row: this.api.detail(this.recordId), page: this.api.items(this.section, this.recordId, p, search)}));
        this.selected.set(result.row); this.items.set(result.page.rows); this.total.set(result.page.total); this.more.set(result.page.more); this.page.set(p); this.appliedSearch = search;
      } else {
        const result = await firstValueFrom(this.api.list(p, search));
        this.rows.set(result.rows); this.total.set(result.total); this.more.set(result.more); this.page.set(p); this.appliedSearch = search;
      }
      this.uncertain.set(false);
    } catch { this.error.set('تعذر تحميل البيانات. حدّث الصفحة وحاول مرة أخرى.'); this.uncertain.set(true); }
    finally { this.loading.set(false); }
  }
  validFields() {
    const f = this.fields;
    const url = f.downloadLink?.trim() ?? '';
    return this.options().some(o => o.id === f.programId) && !!f.name_Ar.trim() && !!f.name_En.trim() &&
      (!url || /^https?:\/\/[^\s]+$/i.test(url));
  }
  async save() {
    if (!this.validFields() || this.busy() || this.loading() || this.uncertain() || this.reading() || this.photoError() || (this.mode === 'edit' && !this.selected())) return;
    const f = {...this.fields, name_Ar: this.fields.name_Ar.trim(), name_En: this.fields.name_En.trim(), downloadLink: this.fields.downloadLink?.trim() || null};
    this.busy.set(true); this.error.set(''); this.notice.set('');
    try {
      if (this.mode === 'edit') await firstValueFrom(this.api.update(this.recordId, f));
      else await firstValueFrom(this.api.create(f, this.photo() ? this.photoBody() : undefined));
      await this.router.navigate(['/admin/programs'], {state: {programNotice: this.mode === 'edit' ? 'تم تعديل البرنامج.' : 'تم إضافة البرنامج. يمكنك الآن إدارة المميزات والأنشطة والصور.'}});
    } catch { this.unknown(); } finally { this.busy.set(false); }
  }
  resetPhoto(row?: {photoTitle: string; photoDiscription: string} | null) {
    ++this.photoVersion; this.photo.set(''); this.preview.set(''); this.reading.set(false); this.photoError.set('');
    this.photoTitle = row?.photoTitle ?? ''; this.photoDescription = row?.photoDiscription ?? '';
  }
  async choosePhoto(file: File | undefined) {
    const version = ++this.photoVersion; this.photo.set(''); this.preview.set(''); this.photoError.set(''); this.reading.set(false);
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size <= 0 || file.size > 5*1024*1024) {
      this.photoError.set('اختر صورة JPG أو PNG أو WebP لا تتجاوز 5 ميجابايت.'); return;
    }
    this.reading.set(true);
    try {
      const data = await new Promise<string>((resolve,reject) => {
        const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file);
      });
      if (version !== this.photoVersion) return;
      this.preview.set(data); this.photo.set(data.split(',')[1] || '');
      if (!this.photoTitle) this.photoTitle = file.name;
    } catch { if (version === this.photoVersion) this.photoError.set('تعذر قراءة الصورة.'); }
    finally { if (version === this.photoVersion) this.reading.set(false); }
  }
  private photoBody(): ProgramPhotoFields {
    return {base64String: this.photo(), photoTitle: this.photoTitle.trim(), photoDiscription: this.photoDescription.trim()};
  }
  async savePhoto() {
    const item = this.editingItem();
    const section = this.section;
    if (!this.photo() || this.reading() || this.photoError() || this.busy() || this.loading() || this.uncertain() ||
        (section && (!item || section === 'photos')) || (!section && (this.mode !== 'edit' || !this.selected()))) return;
    this.busy.set(true); this.error.set(''); this.notice.set('');
    try {
      if (section && item) {
        await firstValueFrom(this.api.item(section, this.recordId, item.id));
        await firstValueFrom(this.api.updatePhoto(section, item.id, this.photoBody()));
        const fresh = await firstValueFrom(this.api.item(section, this.recordId, item.id));
        this.editingItem.set(fresh); this.items.update(rows => rows.map(row => row.id === fresh.id ? fresh : row)); this.resetPhoto(fresh);
      } else {
        await firstValueFrom(this.api.updatePhoto('program', this.recordId, this.photoBody()));
        const fresh = await firstValueFrom(this.api.detail(this.recordId)); this.selected.set(fresh); this.resetPhoto(fresh);
      }
      this.notice.set('تم تحديث الصورة.');
    } catch { this.unknown(); } finally { this.busy.set(false); }
  }
  async openItem(row?: AdminProgramItem) {
    if (!this.section || !this.selected() || this.busy() || this.loading() || this.uncertain()) return;
    this.busy.set(true); this.error.set(''); this.notice.set('');
    try {
      const fresh = row ? await firstValueFrom(this.api.item(this.section, this.recordId, row.id)) : null;
      this.editingItem.set(fresh); this.nameAr = fresh?.nameAr ?? ''; this.nameEn = fresh?.nameEn ?? '';
      this.resetPhoto(fresh); this.itemEditor.set(true);
    } catch { this.error.set('تعذر تحميل بيانات العنصر.'); }
    finally { this.busy.set(false); }
  }
  closeItem() { this.itemEditor.set(false); this.editingItem.set(null); this.resetPhoto(); }
  validItem() { return this.section === 'photos' ? !!this.photo() : !!this.nameAr.trim(); }
  async saveItem() {
    const section = this.section;
    if (!section || !this.itemEditor() || !this.validItem() || this.busy() || this.uncertain() || this.reading() || this.photoError()) return;
    const item = this.editingItem();
    this.busy.set(true); this.error.set(''); this.notice.set('');
    try {
      if (item) {
        if (section === 'photos') return;
        await firstValueFrom(this.api.item(section, this.recordId, item.id));
        await firstValueFrom(this.api.updateItem(section, item.id, this.nameAr.trim(), this.nameEn.trim()));
      } else await firstValueFrom(this.api.createItem(section, this.recordId, this.nameAr.trim(), this.nameEn.trim(), this.photo() ? this.photoBody() : undefined));
      this.closeItem(); this.notice.set(item ? 'تم تعديل البيانات.' : 'تمت الإضافة.');
    } catch { this.unknown(); } finally { this.busy.set(false); }
    if (!this.uncertain()) await this.load(item ? this.page() : 1);
  }
  askDelete(type: 'program' | 'item' | 'photo', id: number, name: string) {
    if (this.busy() || this.loading() || this.uncertain()) return;
    this.target.set({type, id, name}); this.confirm()?.nativeElement.showModal();
  }
  async deleteConfirmed() {
    const target = this.target(), section = this.section;
    if (!target || this.busy() || this.uncertain()) return;
    this.confirm()?.nativeElement.close(); this.busy.set(true); this.error.set(''); this.notice.set('');
    try {
      if (target.type === 'program') {
        await firstValueFrom(this.api.detail(target.id)); await firstValueFrom(this.api.remove(target.id));
      } else if (target.type === 'item' && section) {
        await firstValueFrom(this.api.item(section, this.recordId, target.id)); await firstValueFrom(this.api.removeItem(section, target.id));
      } else if (target.type === 'photo') {
        if (section === 'features' || section === 'activities') {
          await firstValueFrom(this.api.item(section, this.recordId, target.id));
          await firstValueFrom(this.api.removePhoto(section, target.id));
          const fresh = await firstValueFrom(this.api.item(section, this.recordId, target.id));
          if (fresh.photoURL) throw Error('Photo still present');
          this.editingItem.set(fresh); this.items.update(rows => rows.map(row => row.id === fresh.id ? fresh : row)); this.resetPhoto(fresh);
        } else if (!section && this.mode === 'edit') {
          await firstValueFrom(this.api.removePhoto('program', target.id));
          const fresh = await firstValueFrom(this.api.detail(target.id));
          if (fresh.photoURL) throw Error('Photo still present');
          this.selected.set(fresh); this.resetPhoto(fresh);
        }
      }
      this.notice.set('تم الحذف بنجاح.');
    } catch { this.unknown(); } finally { this.busy.set(false); this.target.set(null); }
    if (!this.uncertain() && target.type !== 'photo') {
      const count = section ? this.items().length : this.rows().length;
      this.closeItem(); await this.load(count === 1 ? Math.max(1, this.page()-1) : this.page());
    }
  }
  private unknown() {
    this.uncertain.set(true);
    this.error.set('تعذر تأكيد العملية. حدّث البيانات وتحقق من النتيجة قبل إعادة المحاولة.');
  }
  async refresh() {
    if (this.busy() || this.loading()) return;
    if (this.mode === 'new' && this.uncertain()) { await this.router.navigate(['/admin/programs']); return; }
    this.closeItem(); await this.load();
  }
}
