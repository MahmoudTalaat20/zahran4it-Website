import { Component, inject, signal, computed, OnInit, viewChild, ElementRef } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AdminCategory } from '../../models/admin-category.model';
import { firstValueFrom } from 'rxjs';
import { Product } from '../../../products/models/product.model';
import { ProductGalleryComponent } from '../product-gallery/product-gallery.component';
import { CategoryProductsService } from '../../services/category-products.service';
import { AdminCategoriesService } from '../../services/admin-categories.service';
import { ProductOption, ProductPayload } from '../../models/category-product.model';
import { ImageUploadDropzoneComponent } from '../../../../shared/components/image-upload-dropzone/image-upload-dropzone.component';

@Component({
  selector:'app-category-products',
  imports:[DecimalPipe, FormsModule, RouterLink, ImageUploadDropzoneComponent, ProductGalleryComponent],
  templateUrl:'./category-products.component.html',
  styleUrl:'./category-products.component.css'
})
export class CategoryProductsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  readonly categoryId = signal(Number(this.route.snapshot.paramMap.get('categoryId')));
  readonly mode = this.route.snapshot.data['mode'] as 'new' | 'edit' | undefined;
  private readonly productId = Number(this.route.snapshot.paramMap.get('productId'));
  private readonly navigationNotice = this.router.currentNavigation()?.extras.state?.['catalogNotice'];
  category = signal<AdminCategory | null>(null);
  private service = inject(CategoryProductsService);
  galleryBusy = signal(false);
  readonly images = inject(AdminCategoriesService);
  rows = signal<Product[]>([]);
  page = signal(1);
  total = signal<number | null>(null);
  more = signal(false);
  loading = signal(false);
  busy = signal(false);
  error = signal(false);
  message = signal('');
  notice = signal('');
  uncertain = signal(false);
  editing = signal(false);
  selected = signal<Product | null>(null);
  brands = signal<ProductOption[]>([]);
  statuses = signal<ProductOption[]>([]);
  draft!: ProductPayload;
  photo = signal('');
  preview = signal('');
  photoRefreshNeeded = signal(false);
  photoRevision = signal(0);
  mainPhotoUrl = computed(() => {
    const url = this.images.imageUrl(this.selected()?.photoURL ?? null);
    if (!url || !this.photoRevision() || !/^https?:\/\//i.test(url)) return url;
    const fresh = new URL(url);
    fresh.searchParams.set('photoVersion', String(this.photoRevision()));
    return fresh.toString();
  });
  reading = signal(false);
  photoTitle = '';
  photoDescription = '';
  private photoVersion = 0;
  confirm = viewChild<ElementRef<HTMLDialogElement>>('confirm');
  deleteTarget = signal<Product | null>(null);
  deleteImage = signal(false);

  ngOnInit(){
    if (typeof this.navigationNotice === 'string') this.notice.set(this.navigationNotice);
    void this.initialize();
  }
  async initialize() {
    if (this.loading() || this.busy()) return;
    if (!Number.isSafeInteger(this.categoryId()) || this.categoryId() <= 0 ||
        (this.mode === 'edit' && (!Number.isSafeInteger(this.productId) || this.productId <= 0))) {
      this.message.set('رقم القسم أو المنتج غير صحيح.'); return;
    }
    this.loading.set(true); this.message.set('');
    try { this.category.set(await firstValueFrom(this.images.detail(this.categoryId()))); }
    catch { this.category.set(null); this.message.set('تعذر تحميل بيانات القسم. أعد المحاولة.'); }
    finally { this.loading.set(false); }
    if (!this.category()) return;
    if (this.mode) await this.open(this.mode === 'edit' ? this.productId : null);
    else await this.load(1);
  }
  async load(page: number) {
    if(this.loading()) return;
    this.loading.set(true); this.error.set(false);
    try {
      const result = await firstValueFrom(this.service.list(this.categoryId(), page));
      this.rows.set(result.rows); this.page.set(page); this.total.set(result.total); this.more.set(result.more);
    } catch { this.error.set(true); }
    finally { this.loading.set(false); }
  }
  async refresh() {
    if (this.busy() || this.galleryBusy()) return;
    if (this.mode) {
      if (this.uncertain()) { await this.returnToList(); return; }
      await this.initialize(); return;
    }
    if (!this.category()) { await this.initialize(); return; }
    await this.load(this.page());
    if (!this.error()) { this.uncertain.set(false); this.message.set(''); }
  }
  async open(id: number | null) {
    if (this.busy() || this.uncertain() || this.loading()) return;
    this.busy.set(true); this.message.set(''); this.notice.set(''); this.resetPhoto();
    this.photoRefreshNeeded.set(false); this.photoRevision.set(0);
    try {
      const [options, fresh] = await Promise.all([
        firstValueFrom(this.service.editorOptions()),
        id ? firstValueFrom(this.service.detail(this.categoryId(), id)) : Promise.resolve(null)
      ]);
      this.brands.set(options.brands); this.statuses.set(options.statuses);
      this.selected.set(fresh);
      this.draft = {
        id: fresh?.id ?? 0, categoryId: this.categoryId(),
        name_Ar: fresh?.name_Ar ?? '', name_En: fresh?.name_En ?? '',
        specfication_Ar: fresh?.specfication_Ar ?? '', specfication_En: fresh?.specfication_En ?? '',
        brandId: fresh?.brandId ?? 0, statusId: fresh?.statusId ?? 0, modelName: fresh?.modelName ?? '',
        countryId: fresh?.countryId ?? null,
        oldPrice: fresh?.oldPrice ?? null, newPrice: fresh?.newPrice ?? null,
        isOffer: fresh ? fresh.isOffer ?? null : false,
        isBestSeller: fresh ? fresh.isBestSeller ?? null : false,
        isNewArrival: fresh ? fresh.isNewArrival ?? null : false,
      };
      this.photoTitle = fresh?.photoTitle ?? ''; this.photoDescription = fresh?.photoDiscription ?? '';
      this.editing.set(true);
    } catch { this.message.set('تعذر تحميل بيانات المنتج أو قوائم البراند والحالة. أعد المحاولة.'); }
    finally { this.busy.set(false); }
  }
  valid() {
    const d = this.draft;
    return !!d && !!d.name_Ar.trim() && !!d.name_En.trim() &&
      this.brands().some(o => o.id === d.brandId) && this.statuses().some(o => o.id === d.statusId) &&
      d.newPrice !== null && Number.isFinite(d.newPrice) && d.newPrice >= 0 &&
      (d.oldPrice === null || (Number.isFinite(d.oldPrice) && d.oldPrice >= 0));
  }
  close() {
    if (this.busy() || this.galleryBusy() || this.uncertain()) return;
    void this.returnToList();
  }
  private returnToList(message?: string) {
    return this.router.navigate(['/admin/categories', this.categoryId(), 'products'], { state: { catalogNotice: message } });
  }
  private resetPhoto() {
    ++this.photoVersion; this.photo.set(''); this.preview.set(''); this.reading.set(false);
    this.photoTitle = ''; this.photoDescription = '';
  }
  async choosePhoto(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    await this.handlePhotoFile(file);
  }

  async handlePhotoFile(file: File | undefined) {
    const version = ++this.photoVersion;
    this.photo.set(''); this.preview.set(''); this.reading.set(false); this.message.set('');
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      this.message.set('اختر صورة JPG أو PNG أو WebP بحجم لا يتجاوز 5 ميجابايت.'); return;
    }
    this.reading.set(true);
    try {
      const data = await new Promise<string>((resolve,reject) => {
        const reader = new FileReader(); reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject; reader.readAsDataURL(file);
      });
      if (version !== this.photoVersion) return;
      this.preview.set(data); this.photo.set(data.split(',')[1] || '');
      if (!this.photoTitle) this.photoTitle = file.name;
    } catch { if (version === this.photoVersion) this.message.set('تعذر قراءة الصورة.'); }
    finally { if (version === this.photoVersion) this.reading.set(false); }
  }
  private photoBody() {
    return {base64String: this.photo(), photoTitle: this.photoTitle.trim(), photoDiscription: this.photoDescription.trim()};
  }
  async save() {
    if (this.busy() || this.galleryBusy() || this.reading() || this.uncertain() || !this.valid()) return;
    const row = this.selected(), category = this.categoryId();
    if (row && this.photo()) {
      this.message.set('احفظ الصورة الرئيسية من زر تحديث الصورة الرئيسية أو ألغِ اختيارها قبل حفظ بيانات المنتج.');
      return;
    }
    const body: ProductPayload = {...this.draft, name_Ar:this.draft.name_Ar.trim(), name_En:this.draft.name_En.trim()};
    if (!row && this.photo()) body.photo = this.photoBody();
    await this.mutate(async () => {
      if (row) await firstValueFrom(this.service.detail(category, row.id));
      await firstValueFrom(row ? this.service.update(category,row.id,body) : this.service.create(category,body));
    }, row ? 'تم تعديل المنتج.' : 'تم إضافة المنتج.', row ? this.page() : 1);
  }
  cancelPhotoSelection(): void {
    if (this.busy() || this.galleryBusy() || this.reading()) return;
    this.resetPhoto();
    this.photoTitle = this.selected()?.photoTitle ?? '';
    this.photoDescription = this.selected()?.photoDiscription ?? '';
    this.message.set('');
  }
  private async reloadMainPhoto(id: number): Promise<Product> {
    const current = await firstValueFrom(this.service.detail(this.categoryId(), id, true));
    this.selected.set(current);
    this.resetPhoto();
    this.photoTitle = current.photoTitle ?? '';
    this.photoDescription = current.photoDiscription ?? '';
    this.photoRevision.set(Date.now());
    this.photoRefreshNeeded.set(false);
    return current;
  }
  async refreshMainPhoto(): Promise<void> {
    const row = this.selected();
    if (!row || this.busy() || this.galleryBusy() || this.reading()) return;
    this.busy.set(true);
    this.notice.set('');
    this.message.set('');
    try { await this.reloadMainPhoto(row.id); }
    catch {
      this.photoRefreshNeeded.set(true);
      this.message.set('تعذر تحديث بيانات الصورة الرئيسية. حاول تحديثها مرة أخرى.');
    } finally { this.busy.set(false); }
  }
  async savePhoto(): Promise<void> {
    const row = this.selected();
    if (!row || !this.photo() || this.reading() || this.busy() || this.galleryBusy() || this.uncertain() || this.photoRefreshNeeded()) return;
    const payload = this.photoBody();
    await this.changeMainPhoto(row, 'update', () => firstValueFrom(this.service.updatePhoto(row.id, payload)));
  }
  private async changeMainPhoto(row: Product, action: 'update' | 'delete', request: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    this.message.set('');
    this.notice.set('');
    let accepted = false;
    let requestError: unknown;
    let before = row;
    try {
      before = await firstValueFrom(this.service.detail(this.categoryId(), row.id, true));
      await request();
      accepted = true;
    } catch (error) {
      requestError = error;
    }
    try {
      const current = await this.reloadMainPhoto(row.id);
      const oldUrl = this.images.imageUrl(before.photoURL ?? null);
      const newUrl = this.images.imageUrl(current.photoURL ?? null);
      if (!accepted) {
        const status = requestError instanceof HttpErrorResponse && requestError.status ? ' (HTTP ' + requestError.status + ')' : '';
        this.message.set('تعذر تأكيد ' + (action === 'delete' ? 'حذف' : 'تحديث') + ' الصورة الرئيسية' + status + '. تم تحديث المعاينة من الخادم، تحقق منها قبل إعادة المحاولة.');
      } else if (action === 'delete') {
        if (!newUrl) this.notice.set('تم حذف الصورة الرئيسية.');
        else this.message.set('استجاب الخادم لطلب الحذف، لكن بيانات المنتج ما زالت ترجع صورة رئيسية. يحتاج الـ Backend لمراجعة الحذف.');
      } else if (!newUrl) {
        this.message.set('استجاب الخادم لطلب التحديث، لكنه لم يرجع مسار الصورة الرئيسية.');
      } else if (newUrl === oldUrl) {
        this.notice.set('استجاب الخادم لطلب تحديث الصورة وأعاد نفس المسار. تم إعادة تحميل المعاينة بدون الكاش؛ تحقق من الصورة الجديدة.');
      } else {
        this.notice.set('تم تحديث الصورة الرئيسية.');
      }
    } catch {
      this.photoRefreshNeeded.set(true);
      const status = requestError instanceof HttpErrorResponse && requestError.status ? ' (HTTP ' + requestError.status + ')' : '';
      this.message.set((accepted ? 'استجاب الخادم للطلب، لكن تعذر تحميل بيانات الصورة المحدثة.' : 'تعذر تأكيد العملية' + status + '.') + ' حدّث الصورة الرئيسية للتحقق قبل إعادة المحاولة.');
    } finally {
      this.busy.set(false);
    }
  }
  askDelete(row: Product, image = false) {
    if (this.busy() || this.galleryBusy() || this.uncertain() || (image && (this.photoRefreshNeeded() || this.reading()))) return;
    this.deleteTarget.set(row); this.deleteImage.set(image); this.confirm()?.nativeElement.showModal();
  }
  async deleteConfirmed() {
    const row = this.deleteTarget();
    if (!row || this.busy() || this.galleryBusy() || this.uncertain()) return;
    this.confirm()?.nativeElement.close();
    if (this.deleteImage()) {
      if (!this.photoRefreshNeeded() && !this.reading()) {
        await this.changeMainPhoto(row, 'delete', () => firstValueFrom(this.service.removePhoto(row.id)));
      }
    } else {
      await this.mutate(async () => {
        await firstValueFrom(this.service.detail(this.categoryId(),row.id));
        await firstValueFrom(this.service.remove(row.id));
      }, 'تم حذف المنتج.', this.rows().length === 1 ? Math.max(1,this.page()-1) : this.page());
    }
    this.deleteTarget.set(null);
  }
  private async mutate(action: () => Promise<void>, success: string, page: number, keepEditor = false) {
    this.busy.set(true); this.message.set(''); this.notice.set('');
    try {
      await action();
      this.resetPhoto();
      this.notice.set(success);
      if (keepEditor && this.selected()) {
        const current = await firstValueFrom(this.service.detail(this.categoryId(),this.selected()!.id));
        this.selected.set(current); this.photoTitle = current.photoTitle ?? ''; this.photoDescription = current.photoDiscription ?? '';
      } else if (this.mode) { await this.returnToList(success); return; }
      if (!this.mode) await this.load(page);
    } catch {
      this.uncertain.set(true);
      this.message.set('تعذر تأكيد العملية. حدّث القائمة وتحقق من البيانات قبل إعادة المحاولة.');
    } finally { this.busy.set(false); }
  }
}
