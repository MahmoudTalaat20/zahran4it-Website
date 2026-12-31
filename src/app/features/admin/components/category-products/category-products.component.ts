import { Component, inject, signal, OnInit, viewChild, ElementRef } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AdminCategory } from '../../models/admin-category.model';
import { firstValueFrom } from 'rxjs';
import { Product, ProductPhoto } from '../../../products/models/product.model';
import { ProductService } from '../../../products/services/product.service';
import { CategoryProductsService } from '../../services/category-products.service';
import { AdminCategoriesService } from '../../services/admin-categories.service';
import { ProductOption, ProductPayload } from '../../models/category-product.model';
import { ImageUploadDropzoneComponent } from '../../../../shared/components/image-upload-dropzone/image-upload-dropzone.component';

@Component({
  selector:'app-category-products',
  imports:[DecimalPipe, FormsModule, RouterLink, ImageUploadDropzoneComponent],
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
  private catalog = inject(ProductService);
  gallery = signal<ProductPhoto[]>([]);
  galleryError = signal(false);
  galleryLoading = signal(false);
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
    if (this.busy()) return;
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
      if (fresh) await this.loadGallery(fresh.id);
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
    if (this.busy() || this.uncertain()) return;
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
    if (this.busy() || this.reading() || this.uncertain() || !this.valid()) return;
    const row = this.selected(), category = this.categoryId();
    const body: ProductPayload = {...this.draft, name_Ar:this.draft.name_Ar.trim(), name_En:this.draft.name_En.trim()};
    if (!row && this.photo()) body.photo = this.photoBody();
    await this.mutate(async () => {
      if (row) await firstValueFrom(this.service.detail(category, row.id));
      await firstValueFrom(row ? this.service.update(category,row.id,body) : this.service.create(category,body));
    }, row ? 'تم تعديل المنتج.' : 'تم إضافة المنتج.', row ? this.page() : 1);
  }
  async loadGallery(id: number) {
    this.galleryLoading.set(true);
    this.galleryError.set(false);
    try {
      this.gallery.set(await firstValueFrom(this.catalog.getProductPhotos(id, false)));
    } catch {
      this.galleryError.set(true);
    } finally {
      this.galleryLoading.set(false);
    }
  }
  async addGalleryPhoto() {
    const row = this.selected();
    if (!row || !this.photo() || this.reading() || this.busy() || this.uncertain()) return;
    await this.mutate(async () => {
      await firstValueFrom(this.service.detail(this.categoryId(), row.id));
      await firstValueFrom(this.service.addGalleryPhoto(row.id, this.photoBody()));
    }, 'تم إضافة صورة إلى معرض المنتج.', this.page(), true);
    await this.loadGallery(row.id);
  }
  async savePhoto() {
    const row = this.selected();
    if (!row || !this.photo() || this.reading() || this.busy() || this.uncertain()) return;
    await this.mutate(async () => {
      await firstValueFrom(this.service.detail(this.categoryId(),row.id));
      await firstValueFrom(this.service.updatePhoto(row.id,this.photoBody()));
    }, 'تم تحديث صورة المنتج.', this.page(), true);
  }
  askDelete(row: Product, image = false) {
    if (this.busy() || this.uncertain()) return;
    this.deleteTarget.set(row); this.deleteImage.set(image); this.confirm()?.nativeElement.showModal();
  }
  async deleteConfirmed() {
    const row = this.deleteTarget();
    if (!row || this.busy() || this.uncertain()) return;
    this.confirm()?.nativeElement.close();
    const image = this.deleteImage();
    await this.mutate(async () => {
      await firstValueFrom(this.service.detail(this.categoryId(),row.id));
      await firstValueFrom(image ? this.service.removePhoto(row.id) : this.service.remove(row.id));
    }, image ? 'تم حذف الصورة.' : 'تم حذف المنتج.',
    !image && this.rows().length === 1 ? Math.max(1,this.page()-1) : this.page(), image);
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
