import { AdminAccess } from '../../services/admin-access.service';
import { Component, inject, signal, viewChild, ElementRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminBrand, BrandCreate, BrandPhoto } from '../../models/admin-brand.model';
import { AdminBrandsService } from '../../services/admin-brands.service';
import { ImageUploadDropzoneComponent } from '../../../../shared/components/image-upload-dropzone/image-upload-dropzone.component';

@Component({
  selector: 'app-admin-brands',
  imports: [FormsModule, NgTemplateOutlet, RouterLink, ImageUploadDropzoneComponent],
  templateUrl: './admin-brands.component.html',
  styleUrl: './admin-brands.component.css',
})
export class AdminBrandsComponent {
  readonly access = inject(AdminAccess);
  readonly api = inject(AdminBrandsService);
  rows = signal<AdminBrand[]>([]);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  readonly mode = this.route.snapshot.data['mode'] as 'new' | 'edit' | undefined;
  private readonly routeId = Number(this.route.snapshot.paramMap.get('brandId'));
  private readonly navigationNotice = this.router.currentNavigation()?.extras.state?.['brandNotice'];
  total = signal<number | null>(null);
  page = signal(1);
  more = signal(false);
  loading = signal(false);
  busy = signal(false);
  error = signal('');
  notice = signal('');
  selected = signal<AdminBrand | null>(null);
  editing = signal(false);
  uncertain = signal(false);
  search = '';
  appliedSearch = '';
  nameAr = '';
  nameEn = '';
  photoTitle = '';
  photoDescription = '';
  photo = signal('');
  preview = signal('');
  reading = signal(false);
  photoError = signal('');
  private photoVersion = 0;
  action = signal<'brand' | 'photo'>('brand');
  deleteTarget = signal<AdminBrand | null>(null);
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
    } catch { this.error.set('تعذر تحميل البراندات. راجع الاتصال والصلاحيات وأعد المحاولة.'); }
    finally { this.loading.set(false); }
  }
  add() {
    this.resetPhoto(); this.selected.set(null); this.nameAr = ''; this.nameEn = '';
    this.error.set(''); this.notice.set(''); this.uncertain.set(false); this.editing.set(true);
  }
  async edit(id: number) {
    if (!Number.isSafeInteger(id) || id <= 0) { this.error.set('رقم البراند غير صحيح.'); return; }
    if (this.busy()) return;
    this.busy.set(true); this.error.set(''); this.notice.set('');
    try {
      const fresh = await firstValueFrom(this.api.detail(id));
      this.resetPhoto(); this.selected.set(fresh); this.nameAr = fresh.name_Ar;
      this.nameEn = fresh.name_En;
      this.photoTitle = fresh.photoTitle; this.photoDescription = fresh.photoDiscription;
      this.uncertain.set(false); this.editing.set(true);
    } catch { this.error.set('تعذر جلب بيانات البراند الحالية. أعد المحاولة.'); }
    finally { this.busy.set(false); }
  }
  close() { if (!this.busy()) void this.router.navigate(['/admin/brands']); }
  private returnToList(message: string) {
    return this.router.navigate(['/admin/brands'], { state: { brandNotice: message } });
  }
  resetPhoto() {
    ++this.photoVersion; this.photo.set(''); this.preview.set(''); this.reading.set(false);
    this.photoTitle = ''; this.photoDescription = ''; this.photoError.set('');
  }
  async choosePhoto(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    await this.handlePhotoFile(file);
  }

  async handlePhotoFile(file: File | undefined) {
    const version = ++this.photoVersion;
    this.photo.set(''); this.preview.set(''); this.photoError.set(''); this.reading.set(false);
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      this.photoError.set('اختر صورة JPG أو PNG أو WebP بحجم لا يتجاوز 5 ميجابايت.'); return;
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
    } catch { if (version === this.photoVersion) this.photoError.set('تعذر قراءة الصورة.'); }
    finally { if (version === this.photoVersion) this.reading.set(false); }
  }
  private photoBody(): BrandPhoto {
    return {base64String: this.photo(), photoTitle: this.photoTitle.trim(), photoDiscription: this.photoDescription.trim()};
  }
  async save() {
    if (this.busy() || this.uncertain() || this.reading() || this.photoError() || !this.nameAr.trim() || !this.nameEn.trim()) return;
    const row = this.selected();
    if (!this.editing() || (this.mode === 'edit' && !row)) return;
    const body: BrandCreate = {id: row?.id ?? 0, name_Ar: this.nameAr.trim(), name_En: this.nameEn.trim()};
    if (!row && this.photo()) body.photo = this.photoBody();
    this.busy.set(true); this.error.set('');
    try {
      if (row) await firstValueFrom(this.api.detail(row.id));
      await firstValueFrom(row ? this.api.update(row.id, body) : this.api.create(body));
      await this.returnToList(row ? 'تم تعديل بيانات البراند.' : 'تم إضافة البراند.');
    } catch { this.unknownResult(); }
    finally { this.busy.set(false); }
  }
  async savePhoto() {
    const row = this.selected();
    if (!row || !this.photo() || this.photoError() || this.reading() || this.busy() || this.uncertain()) return;
    this.busy.set(true); this.error.set('');
    try {
      await firstValueFrom(this.api.detail(row.id));
      await firstValueFrom(this.api.updatePhoto(row.id, this.photoBody()));
      this.resetPhoto();
      const fresh = await firstValueFrom(this.api.detail(row.id));
      this.selected.set(fresh); this.photoTitle = fresh.photoTitle; this.photoDescription = fresh.photoDiscription;
      this.notice.set('تم تحديث صورة البراند.');
    } catch { this.unknownResult(); }
    finally { this.busy.set(false); }
  }
  askDelete(row: AdminBrand, action: 'brand' | 'photo') {
    if (this.busy() || this.uncertain()) return;
    this.deleteTarget.set(row); this.action.set(action); this.confirm()?.nativeElement.showModal();
  }
  async deleteConfirmed() {
    const row = this.deleteTarget();
    if (!row || this.busy() || this.uncertain()) return;
    this.confirm()?.nativeElement.close(); this.busy.set(true); this.error.set('');
    try {
      await firstValueFrom(this.api.detail(row.id));
      await firstValueFrom(this.action() === 'photo' ? this.api.removePhoto(row.id) : this.api.remove(row.id));
      this.notice.set(this.action() === 'photo' ? 'تم حذف الصورة.' : 'تم حذف البراند.');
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
    if (this.busy() || this.loading()) return;
    if (this.mode) {
      if (this.uncertain()) { await this.router.navigate(['/admin/brands']); return; }
      if (this.mode === 'edit') await this.edit(this.routeId);
      return;
    }
    await this.load();
    if (!this.error()) this.uncertain.set(false);
  }
}
