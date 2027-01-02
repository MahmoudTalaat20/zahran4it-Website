import { AdminAccess } from '../../services/admin-access.service';
import { Component, inject, signal, viewChild, ElementRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminCategory, CategoryPayload, CategoryPhoto } from '../../models/admin-category.model';
import { AdminCategoriesService } from '../../services/admin-categories.service';
import { ImageUploadDropzoneComponent } from '../../../../shared/components/image-upload-dropzone/image-upload-dropzone.component';

@Component({
  selector: 'app-admin-categories',
  imports: [FormsModule, NgTemplateOutlet, RouterLink, ImageUploadDropzoneComponent],
  templateUrl: './categories.component.html',
  styleUrl: './categories.component.css',
})
export class AdminCategoriesComponent {
  readonly access = inject(AdminAccess);
  readonly api = inject(AdminCategoriesService);
  rows = signal<AdminCategory[]>([]);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  readonly mode = this.route.snapshot.data['mode'] as 'new' | 'edit' | undefined;
  private readonly routeId = Number(this.route.snapshot.paramMap.get('categoryId'));
  private readonly navigationNotice = this.router.currentNavigation()?.extras.state?.['catalogNotice'];
  total = signal<number | null>(null);
  page = signal(1);
  more = signal(false);
  loading = signal(false);
  busy = signal(false);
  error = signal('');
  notice = signal('');
  selected = signal<AdminCategory | null>(null);
  editing = signal(false);
  uncertain = signal(false);
  search = '';
  appliedSearch = '';
  nameAr = '';
  nameEn = '';
  top = false;
  photoTitle = '';
  photoDescription = '';
  photo = signal('');
  preview = signal('');
  reading = signal(false);
  private photoVersion = 0;
  action = signal<'category' | 'photo'>('category');
  deleteTarget = signal<AdminCategory | null>(null);
  confirm = viewChild<ElementRef<HTMLDialogElement>>('confirm');

  ngOnInit() {
    if (typeof this.navigationNotice === 'string') this.notice.set(this.navigationNotice);
    if (this.mode === 'new') this.add();
    else if (this.mode === 'edit') void this.edit(this.routeId);
    else void this.load(1, '');
  }
  async load(page = this.page(), search = this.appliedSearch) {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await firstValueFrom(this.api.list(page, search));
      this.rows.set(result.rows); this.total.set(result.total); this.more.set(result.more);
      this.page.set(page); this.appliedSearch = search;
    } catch { this.error.set('تعذر تحميل الأقسام. راجع الاتصال والصلاحيات وأعد المحاولة.'); }
    finally { this.loading.set(false); }
  }
  add() {
    this.resetPhoto(); this.selected.set(null); this.nameAr = ''; this.nameEn = ''; this.top = false;
    this.error.set(''); this.notice.set(''); this.uncertain.set(false); this.editing.set(true);
  }
  async edit(id: number) {
    if (!Number.isSafeInteger(id) || id <= 0) { this.error.set('رقم القسم غير صحيح.'); return; }
    if (this.busy()) return;
    this.busy.set(true); this.error.set(''); this.notice.set('');
    try {
      const fresh = await firstValueFrom(this.api.detail(id));
      this.resetPhoto(); this.selected.set(fresh); this.nameAr = fresh.name_Ar;
      this.nameEn = fresh.name_EN; this.top = fresh.isInTop5;
      this.photoTitle = fresh.photoTitle; this.photoDescription = fresh.photoDiscription;
      this.uncertain.set(false); this.editing.set(true);
    } catch { this.error.set('تعذر جلب بيانات القسم الحالية. أعد المحاولة.'); }
    finally { this.busy.set(false); }
  }
  close() { if (!this.busy()) void this.router.navigate(['/admin/categories']); }
  private returnToList(message: string) {
    return this.router.navigate(['/admin/categories'], { state: { catalogNotice: message } });
  }
  resetPhoto() {
    ++this.photoVersion; this.photo.set(''); this.preview.set(''); this.reading.set(false);
    this.photoTitle = ''; this.photoDescription = '';
  }
  async choosePhoto(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    await this.handlePhotoFile(file);
  }

  async handlePhotoFile(file: File | undefined) {
    const version = ++this.photoVersion;
    this.photo.set(''); this.preview.set(''); this.error.set(''); this.reading.set(false);
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      this.error.set('اختر صورة JPG أو PNG أو WebP بحجم لا يتجاوز 5 ميجابايت.'); return;
    }
    this.reading.set(true);
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader(); reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject; reader.readAsDataURL(file);
      });
      if (version !== this.photoVersion) return;
      this.preview.set(data); this.photo.set(data.split(',')[1] || '');
      if (!this.photoTitle) this.photoTitle = file.name;
    } catch { if (version === this.photoVersion) this.error.set('تعذر قراءة الصورة.'); }
    finally { if (version === this.photoVersion) this.reading.set(false); }
  }
  private photoBody(): CategoryPhoto {
    return {base64String: this.photo(), photoTitle: this.photoTitle.trim(), photoDiscription: this.photoDescription.trim()};
  }
  async save() {
    if (this.busy() || this.uncertain() || this.reading() || !this.nameAr.trim() || !this.nameEn.trim()) return;
    const row = this.selected();
    const body: CategoryPayload = {id: row?.id ?? 0, name_Ar: this.nameAr.trim(), name_EN: this.nameEn.trim(), isInTop5: this.top};
    if (!row && this.photo()) body.photo = this.photoBody();
    this.busy.set(true); this.error.set('');
    try {
      await firstValueFrom(row ? this.api.update(row.id, body) : this.api.create(body));
      await this.returnToList(row ? 'تم تعديل بيانات القسم.' : 'تم إضافة القسم.');
    } catch { this.unknownResult(); }
    finally { this.busy.set(false); }
  }
  async savePhoto() {
    const row = this.selected();
    if (!row || !this.photo() || this.reading() || this.busy() || this.uncertain()) return;
    this.busy.set(true); this.error.set('');
    try {
      await firstValueFrom(this.api.updatePhoto(row.id, this.photoBody()));
      this.resetPhoto();
      const fresh = await firstValueFrom(this.api.detail(row.id));
      this.selected.set(fresh); this.photoTitle = fresh.photoTitle; this.photoDescription = fresh.photoDiscription;
      this.notice.set('تم تحديث صورة القسم.');
    } catch { this.unknownResult(); }
    finally { this.busy.set(false); }
  }
  askDelete(row: AdminCategory, action: 'category' | 'photo') {
    if (this.busy() || this.uncertain()) return;
    this.deleteTarget.set(row); this.action.set(action); this.confirm()?.nativeElement.showModal();
  }
  async deleteConfirmed() {
    const row = this.deleteTarget();
    if (!row || this.busy() || this.uncertain()) return;
    this.confirm()?.nativeElement.close(); this.busy.set(true); this.error.set('');
    try {
      await firstValueFrom(this.action() === 'photo' ? this.api.removePhoto(row.id) : this.api.remove(row.id));
      this.notice.set(this.action() === 'photo' ? 'تم حذف الصورة.' : 'تم حذف القسم.');
      if (this.action() === 'photo') {
        this.resetPhoto();
        const fresh = await firstValueFrom(this.api.detail(row.id));
        this.selected.set(fresh); this.photoTitle = fresh.photoTitle; this.photoDescription = fresh.photoDiscription;
      } else await this.load(this.rows().length === 1 ? Math.max(1,this.page()-1) : this.page());
    } catch { this.unknownResult(); }
    finally { this.busy.set(false); this.deleteTarget.set(null); }
  }
  private unknownResult() {
    this.uncertain.set(true);
    this.error.set('تعذر تأكيد العملية. حدّث القائمة وتحقق من البيانات قبل إعادة المحاولة.');
  }
  async refresh() {
    if (this.mode) {
      if (this.uncertain()) { await this.router.navigate(['/admin/categories']); return; }
      if (this.mode === 'edit') await this.edit(this.routeId);
      return;
    }
    await this.load();
    if (!this.error()) this.uncertain.set(false);
  }
}
