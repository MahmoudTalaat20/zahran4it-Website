import { AdminAccess } from '../../services/admin-access.service';
import { Component, ElementRef, OnDestroy, OnInit, inject, input, output, signal, viewChild } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { ProductPhoto } from '../../../products/models/product.model';
import { ProductService } from '../../../products/services/product.service';
import { CategoryProductsService } from '../../services/category-products.service';
import { AdminCategoriesService } from '../../services/admin-categories.service';

interface PendingPhoto {
  key: number;
  file: File;
  preview: string;
}

@Component({
  selector: 'app-product-gallery',
  templateUrl: './product-gallery.component.html',
  styleUrl: './product-gallery.component.css',
})
export class ProductGalleryComponent implements OnInit, OnDestroy {
  readonly access = inject(AdminAccess);
  readonly productId = input.required<number>();
  readonly disabled = input(false);
  readonly busyChange = output<boolean>();
  private readonly catalog = inject(ProductService);
  private readonly service = inject(CategoryProductsService);
  readonly images = inject(AdminCategoriesService);
  readonly photos = signal<ProductPhoto[]>([]);
  readonly pending = signal<PendingPhoto[]>([]);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly loadError = signal(false);
  readonly message = signal('');
  readonly notice = signal('');
  readonly progress = signal('');
  readonly dragging = signal(false);
  readonly deleteTarget = signal<ProductPhoto | null>(null);
  private readonly confirm = viewChild<ElementRef<HTMLDialogElement>>('confirmGallery');
  private nextKey = 1;
  private destroyed = false;

  ngOnInit(): void {
    void this.load();
  }
  ngOnDestroy(): void {
    this.destroyed = true;
    for (const photo of this.pending()) URL.revokeObjectURL(photo.preview);
  }
  async load(): Promise<void> {
    if (this.loading() || this.destroyed) return;
    this.loading.set(true);
    this.loadError.set(false);
    try {
      const photos = await firstValueFrom(this.catalog.getProductPhotos(this.productId(), false).pipe(timeout(20000)));
      if (!this.destroyed) this.photos.set(photos.filter(photo => Number.isSafeInteger(photo.id) && photo.id > 0));
    } catch {
      if (!this.destroyed) this.loadError.set(true);
    } finally {
      if (!this.destroyed) this.loading.set(false);
    }
  }
  choose(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.queueFiles(Array.from(target.files ?? []));
    target.value = '';
  }
  dragOver(event: DragEvent): void {
    event.preventDefault();
    if (!this.busy() && !this.disabled()) this.dragging.set(true);
  }
  drop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    this.queueFiles(Array.from(event.dataTransfer?.files ?? []));
  }
  private queueFiles(files: File[]): void {
    if (this.busy() || this.disabled()) return;
    const accepted: PendingPhoto[] = [];
    let invalid = 0;
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) {
        invalid++;
        continue;
      }
      accepted.push({key: this.nextKey++, file, preview: URL.createObjectURL(file)});
    }
    this.pending.update(items => [...items, ...accepted]);
    this.notice.set('');
    this.message.set(invalid ? 'تم استبعاد ' + invalid + ' صورة غير صالحة. اختر JPG أو PNG أو WebP بحجم لا يتجاوز 5 ميجابايت للصورة.' : '');
  }
  removePending(key: number): void {
    if (this.busy() || this.disabled()) return;
    this.discard(key);
  }
  private discard(key: number): void {
    const item = this.pending().find(photo => photo.key === key);
    if (item) URL.revokeObjectURL(item.preview);
    this.pending.update(items => items.filter(photo => photo.key !== key));
  }
  private readFile(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const contents = String(reader.result ?? '').split(',')[1];
        contents ? resolve(contents) : reject(new Error('Empty photo'));
      };
      reader.onerror = () => reject(reader.error);
      reader.onabort = () => reject(new Error('Photo read cancelled'));
      reader.readAsDataURL(file);
    });
  }
  private setBusy(value: boolean): void {
    this.busy.set(value);
    this.busyChange.emit(value);
  }
  async upload(): Promise<void> {
    if (this.disabled() || this.busy() || this.loading() || this.loadError() || !this.pending().length) return;
    const batch = [...this.pending()];
    let completed = 0;
    this.setBusy(true);
    this.notice.set('');
    this.message.set('');
    try {
      for (const item of batch) {
        if (this.destroyed) return;
        this.progress.set('جارٍ رفع الصورة ' + (completed + 1) + ' من ' + batch.length + '…');
        let data: string;
        try { data = await this.readFile(item.file); }
        catch {
          this.message.set('تعذر قراءة الصورة «' + item.file.name + '». أزلها أو اخترها من جديد.');
          break;
        }
        if (this.destroyed) return;
        try {
          await firstValueFrom(this.service.addGalleryPhoto(this.productId(), {
            base64String: data, photoTitle: item.file.name, photoDiscription: '',
          }));
          if (this.destroyed) return;
          completed++;
          this.discard(item.key);
        } catch {
          if (this.destroyed) return;
          // A timed-out write may already exist on the server. Never retry it automatically.
          this.discard(item.key);
          this.message.set('تعذر تأكيد رفع «' + item.file.name + '». تحقق من المعرض قبل إعادة اختيارها. الصور التي لم يبدأ رفعها ما زالت في القائمة.');
          break;
        }
      }
      if (completed && !this.destroyed) this.notice.set('تم رفع ' + completed + ' من ' + batch.length + ' صورة بنجاح.');
      if (!this.destroyed) await this.load();
    } finally {
      if (!this.destroyed) { this.progress.set(''); this.setBusy(false); }
    }
  }
  askDelete(photo: ProductPhoto): void {
    if (this.disabled() || this.busy() || this.loading() || this.loadError()) return;
    this.deleteTarget.set(photo);
    this.confirm()?.nativeElement.showModal();
  }
  cancelDelete(): void {
    this.confirm()?.nativeElement.close();
    this.deleteTarget.set(null);
  }
  async deletePhoto(): Promise<void> {
    const photo = this.deleteTarget();
    if (!photo || this.disabled() || this.busy() || this.loading() || this.loadError() ||
        !this.photos().some(row => row.id === photo.id)) return;
    this.cancelDelete();
    this.setBusy(true);
    this.notice.set('');
    this.message.set('');
    this.progress.set('جارٍ حذف الصورة…');
    try {
      await firstValueFrom(this.service.removeGalleryPhoto(photo.id));
      if (!this.destroyed) this.notice.set('تم حذف الصورة من المعرض.');
    } catch {
      if (!this.destroyed) this.message.set('تعذر تأكيد حذف الصورة. تحقق من المعرض قبل إعادة المحاولة.');
    } finally {
      if (!this.destroyed) {
        await this.load();
        if (!this.destroyed) { this.progress.set(''); this.setBusy(false); }
      }
    }
  }
}
