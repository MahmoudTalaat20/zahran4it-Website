import { AdminAccess } from '../../services/admin-access.service';
import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdminPackage } from '../../models/admin-package.model';
import { AdminPackagesService } from '../../services/admin-packages.service';
import { ImageUploadDropzoneComponent } from '../../../../shared/components/image-upload-dropzone/image-upload-dropzone.component';

@Component({
  selector: 'app-admin-packages',
  standalone: true,
  imports: [DecimalPipe, FormsModule, NgTemplateOutlet, RouterLink, ImageUploadDropzoneComponent],
  templateUrl: './admin-packages.component.html',
  styleUrl: './admin-packages.component.css',
})
export class AdminPackagesComponent {
  readonly access = inject(AdminAccess);
  readonly api = inject(AdminPackagesService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  readonly mode = this.route.snapshot.data['mode'] as 'new' | 'edit' | undefined;
  private readonly routeId = Number(this.route.snapshot.paramMap.get('packageId'));
  private readonly navigationNotice = this.router.currentNavigation()?.extras.state?.['packageNotice'];

  rows = signal<AdminPackage[]>([]);
  page = signal(1);
  total = signal<number | null>(null);
  more = signal(false);
  search = '';
  loading = signal(false);
  busy = signal(false);
  error = signal(false);
  uncertain = signal(false);
  message = signal('');
  notice = signal('');
  selected = signal<AdminPackage | null>(null);

  nameAr = '';
  nameEn = '';
  descriptionAr = '';
  descriptionEn = '';
  discount = 0;
  isValid = true;

  photo = signal('');
  preview = signal('');
  photoError = signal('');
  reading = signal(false);
  private photoVersion = 0;
  private loadVersion = 0;

  confirm = viewChild<ElementRef<HTMLDialogElement>>('confirm');
  deleteTarget = signal<AdminPackage | null>(null);
  action = signal<'package' | 'photo'>('package');

  ngOnInit() {
    if (typeof this.navigationNotice === 'string') {
      this.notice.set(this.navigationNotice);
    }
    if (this.mode === 'new') {
      this.resetForm();
      return;
    }
    if (this.mode === 'edit') {
      if (!Number.isSafeInteger(this.routeId) || this.routeId <= 0) {
        this.error.set(true);
        this.message.set('رقم الباقة غير صالح.');
        return;
      }
      void this.loadOne(this.routeId);
      return;
    }
    void this.load(1);
  }

  private resetForm() {
    this.selected.set(null);
    this.nameAr = '';
    this.nameEn = '';
    this.descriptionAr = '';
    this.descriptionEn = '';
    this.discount = 0;
    this.isValid = true;
    this.resetPhoto();
  }

  resetPhoto() {
    ++this.photoVersion;
    this.photo.set('');
    this.preview.set('');
    this.photoError.set('');
    this.reading.set(false);
  }

  close() {
    if (!this.busy()) void this.router.navigate(['/admin/packages']);
  }

  private done(message: string) {
    return this.router.navigate(['/admin/packages'], { state: { packageNotice: message } });
  }

  private async loadOne(id: number) {
    this.loading.set(true);
    this.error.set(false);
    this.message.set('');
    try {
      const row = await firstValueFrom(this.api.detail(id));
      this.selected.set(row);
      this.nameAr = row.name_Ar;
      this.nameEn = row.name_En;
      this.descriptionAr = row.description_Ar;
      this.descriptionEn = row.description_En;
      this.discount = row.discount;
      this.isValid = row.isValid;
      this.resetPhoto();
    } catch {
      this.error.set(true);
      this.message.set('تعذّر تحميل بيانات الباقة.');
    } finally {
      this.loading.set(false);
    }
  }

  async load(page: number, query = this.search) {
    const version = ++this.loadVersion;
    this.loading.set(true);
    this.error.set(false);
    this.message.set('');
    this.page.set(page);
    this.search = query.trim();
    try {
      const res = await firstValueFrom(this.api.list(page, this.search));
      if (version !== this.loadVersion) return;
      this.rows.set(res.rows);
      this.total.set(res.total);
      this.more.set(res.more);
    } catch {
      if (version !== this.loadVersion) return;
      this.error.set(true);
      this.message.set('تعذّر تحميل الباقات. راجع الاتصال والصلاحيات ثم أعد المحاولة.');
    } finally {
      if (version === this.loadVersion) this.loading.set(false);
    }
  }

  async handlePhotoFile(file: File | undefined) {
    const version = ++this.photoVersion;
    this.photo.set('');
    this.preview.set('');
    this.photoError.set('');
    this.reading.set(false);
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      this.photoError.set('اختر صورة JPG أو PNG أو WebP بحجم لا يتجاوز 5 ميجابايت.');
      return;
    }
    this.reading.set(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      if (version !== this.photoVersion) return;
      const base64 = dataUrl.split(',')[1] || '';
      if (!base64) throw Error('Empty image');
      this.preview.set(dataUrl);
      this.photo.set(base64);
    } catch {
      if (version === this.photoVersion) {
        this.photoError.set('تعذّر قراءة ملف الصورة المختار.');
      }
    } finally {
      if (version === this.photoVersion) this.reading.set(false);
    }
  }

  async save() {
    if (this.busy() || this.reading() || this.uncertain()) return;
    const name_Ar = this.nameAr.trim();
    const name_En = this.nameEn.trim();
    const description_Ar = this.descriptionAr.trim();
    const description_En = this.descriptionEn.trim();
    const discount = Number(this.discount) || 0;
    if (!name_Ar || !name_En) {
      this.message.set('أدخل اسم الباقة بالعربية والإنجليزية.');
      return;
    }
    if (discount < 0) {
      this.message.set('قيمة الخصم يجب أن تكون صفر أو أكثر.');
      return;
    }
    this.busy.set(true);
    this.message.set('');
    this.notice.set('');
    const row = this.selected();
    try {
      if (row) {
        await firstValueFrom(
          this.api.update(row.id, {
            name_Ar,
            name_En,
            description_Ar,
            description_En,
            discount,
            isValid: this.isValid,
          }),
        );
        await this.done('تم تحديث بيانات الباقة.');
      } else {
        await firstValueFrom(
          this.api.create({
            name_Ar,
            name_En,
            description_Ar,
            description_En,
            discount,
            isValid: this.isValid,
            ...(this.photo() ? { imageURL: { base64String: this.photo() } } : {}),
          }),
        );
        await this.done('تمت إضافة الباقة بنجاح.');
      }
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (!status || status >= 500) this.uncertain.set(true);
      this.message.set(
        this.uncertain()
          ? 'تعذّر تأكيد الحفظ من الخادم. راجع قائمة الباقات قبل المحاولة مرة أخرى.'
          : 'تعذّر حفظ الباقة. راجع البيانات وحاول مرة أخرى.',
      );
    } finally {
      this.busy.set(false);
    }
  }

  async savePhoto() {
    const row = this.selected();
    if (!row || !this.photo() || this.busy() || this.reading() || this.uncertain()) return;
    this.busy.set(true);
    this.message.set('');
    this.notice.set('');
    try {
      await firstValueFrom(this.api.updatePhoto(row.id, this.photo()));
      await this.loadOne(row.id);
      this.notice.set('تم تحديث صورة الباقة بنجاح.');
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (!status || status >= 500) this.uncertain.set(true);
      this.message.set('تعذّر تحديث صورة الباقة.');
    } finally {
      this.busy.set(false);
    }
  }

  askDelete(row: AdminPackage, target: 'package' | 'photo') {
    if (this.busy() || this.uncertain()) return;
    this.deleteTarget.set(row);
    this.action.set(target);
    this.confirm()?.nativeElement.showModal();
  }

  async deleteConfirmed() {
    const row = this.deleteTarget();
    if (!row || this.busy()) return;
    this.confirm()?.nativeElement.close();
    this.busy.set(true);
    this.message.set('');
    this.notice.set('');
    try {
      if (this.action() === 'photo') {
        await firstValueFrom(this.api.removePhoto(row.id));
        await this.loadOne(row.id);
        this.notice.set('تم حذف صورة الباقة.');
      } else {
        await firstValueFrom(this.api.remove(row.id));
        await this.load(this.page());
        this.notice.set('تم حذف الباقة.');
      }
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (!status || status >= 500) this.uncertain.set(true);
      this.message.set(
        this.action() === 'photo'
          ? 'تعذّر حذف صورة الباقة.'
          : 'تعذّر حذف الباقة. قد تكون مرتبطة بطلبات أو تفاصيل.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
