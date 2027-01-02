import { AdminAccess } from '../../services/admin-access.service';
import { Component, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  AdminPackage,
  AdminPackageDetail,
  PackageProductOption,
} from '../../models/admin-package.model';
import { AdminPackagesService } from '../../services/admin-packages.service';

@Component({
  selector: 'app-admin-package-details',
  standalone: true,
  imports: [DecimalPipe, FormsModule, RouterLink],
  templateUrl: './admin-package-details.component.html',
  styleUrl: './admin-package-details.component.css',
})
export class AdminPackageDetailsComponent implements OnInit {
  readonly access = inject(AdminAccess);
  readonly api = inject(AdminPackagesService);
  private route = inject(ActivatedRoute);

  readonly packageId = signal(Number(this.route.snapshot.paramMap.get('packageId')));
  pkg = signal<AdminPackage | null>(null);
  rows = signal<AdminPackageDetail[]>([]);
  products = signal<PackageProductOption[]>([]);

  loading = signal(false);
  busy = signal(false);
  error = signal(false);
  message = signal('');
  notice = signal('');

  selectedProductId = 0;
  quantity = 1;
  productSearch = '';

  confirm = viewChild<ElementRef<HTMLDialogElement>>('confirm');
  deleteTarget = signal<AdminPackageDetail | null>(null);

  ngOnInit(): void {
    void this.initialize();
  }

  async initialize(): Promise<void> {
    const id = this.packageId();
    if (!Number.isSafeInteger(id) || id <= 0) {
      this.error.set(true);
      this.message.set('رقم الباقة غير صالح.');
      return;
    }
    this.loading.set(true);
    this.error.set(false);
    this.message.set('');
    try {
      const [pkg, details, products] = await Promise.all([
        firstValueFrom(this.api.detail(id)),
        firstValueFrom(this.api.listDetails(id)),
        firstValueFrom(this.api.listProducts()),
      ]);
      this.pkg.set(pkg);
      this.rows.set(details);
      this.products.set(products);
    } catch {
      this.error.set(true);
      this.message.set('تعذّر تحميل تفاصيل الباقة ومنتجاتها.');
    } finally {
      this.loading.set(false);
    }
  }

  async reloadDetails(): Promise<void> {
    const id = this.packageId();
    if (!Number.isSafeInteger(id) || id <= 0) return;
    const [pkg, details] = await Promise.all([
      firstValueFrom(this.api.detail(id)),
      firstValueFrom(this.api.listDetails(id)),
    ]);
    this.pkg.set(pkg);
    this.rows.set(details);
  }

  filteredProducts(): PackageProductOption[] {
    const q = this.productSearch.trim().toLowerCase();
    const list = this.products();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.name_Ar.toLowerCase().includes(q) ||
        p.name_En.toLowerCase().includes(q),
    );
  }

  async addProduct(): Promise<void> {
    if (this.busy()) return;
    const packageId = this.packageId();
    const productId = Number(this.selectedProductId);
    const quantity = Number(this.quantity);
    if (!Number.isSafeInteger(productId) || productId <= 0) {
      this.message.set('اختر منتجاً لإضافته إلى الباقة.');
      return;
    }
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      this.message.set('الكمية يجب أن تكون رقماً صحيحاً أكبر من صفر.');
      return;
    }
    this.busy.set(true);
    this.message.set('');
    this.notice.set('');
    try {
      await firstValueFrom(
        this.api.addDetail({
          id: 0,
          packageId,
          productId,
          quantity,
        }),
      );
      this.selectedProductId = 0;
      this.quantity = 1;
      await this.reloadDetails();
      this.notice.set('تمت إضافة المنتج إلى الباقة.');
    } catch {
      this.message.set('تعذّر إضافة المنتج إلى الباقة. تأكد أن المنتج غير مكرر أو راجع البيانات.');
    } finally {
      this.busy.set(false);
    }
  }

  async updateQuantity(item: AdminPackageDetail): Promise<void> {
    if (this.busy()) return;
    const quantity = Number(item.quantity);
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      this.message.set('الكمية يجب أن تكون رقماً صحيحاً أكبر من صفر.');
      return;
    }
    this.busy.set(true);
    this.message.set('');
    this.notice.set('');
    try {
      await firstValueFrom(
        this.api.updateDetail(item.id, {
          id: item.id,
          packageId: this.packageId(),
          productId: item.productId,
          quantity,
        }),
      );
      await this.reloadDetails();
      this.notice.set('تم تحديث الكمية بنجاح.');
    } catch {
      this.message.set('تعذّر تحديث كمية المنتج.');
    } finally {
      this.busy.set(false);
    }
  }

  askRemove(item: AdminPackageDetail): void {
    if (this.busy()) return;
    this.deleteTarget.set(item);
    this.confirm()?.nativeElement.showModal();
  }

  async removeConfirmed(): Promise<void> {
    const item = this.deleteTarget();
    if (!item || this.busy()) return;
    this.confirm()?.nativeElement.close();
    this.busy.set(true);
    this.message.set('');
    this.notice.set('');
    try {
      await firstValueFrom(this.api.removeDetail(item.id));
      await this.reloadDetails();
      this.notice.set('تم حذف المنتج من الباقة.');
    } catch {
      this.message.set('تعذّر حذف المنتج من الباقة.');
    } finally {
      this.busy.set(false);
    }
  }
}
