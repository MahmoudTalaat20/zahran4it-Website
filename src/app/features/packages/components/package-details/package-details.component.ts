import { Component, OnInit, OnDestroy, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription, of, switchMap, map, take, finalize } from 'rxjs';
import { PackageProduct, StorePackage, packageId, packageName, canShowPackagePrice, packagePurchaseIssue } from '../../models/package.model';
import { PackageService } from '../../services/package.service';
import { PackageCartService } from '../../services/package-cart.service';
import { CartService } from '../../../cart/services/cart.service';
import { ProductService, PRODUCT_PLACEHOLDER } from '../../../products/services/product.service';

@Component({
  selector: 'app-package-details',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './package-details.component.html',
  styleUrl: '../packages.css',
})
export class PackageDetailsComponent implements OnInit, OnDestroy {
  private readonly service = inject(PackageService);
  private readonly packageCart = inject(PackageCartService);
  private readonly cart = inject(CartService);
  private readonly images = inject(ProductService);
  private readonly route = inject(ActivatedRoute);
  private routeSub?: Subscription;
  private request?: Subscription;
  private id: number | null = null;
  readonly item = signal<StorePackage | null>(null);
  readonly products = signal<PackageProduct[]>([]);
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly adding = signal(false);
  readonly added = signal(false);
  readonly addError = signal<string | null>(null);
  readonly placeholder = PRODUCT_PLACEHOLDER.DEFAULT;
  readonly name = packageName;
  readonly showPrice = canShowPackagePrice;
  readonly purchaseIssue = computed(() => {
    const value = this.item();
    return value ? packagePurchaseIssue(value, this.products()) : 'الباقة غير متاحة.';
  });

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe(params => {
      this.id = packageId(params.get('id'));
      this.load();
    });
  }
  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.request?.unsubscribe();
  }

  load(): void {
    this.request?.unsubscribe();
    this.item.set(null);
    this.products.set([]);
    this.added.set(false);
    this.addError.set(null);
    this.failed.set(false);
    const id = this.id;
    if (!id) { this.loading.set(false); return; }
    this.loading.set(true);
    this.request = this.service.getPackage(id).pipe(switchMap(value =>
      value ? this.service.getDetails(id).pipe(map(products => ({ value, products }))) :
        of({ value: null, products: [] as PackageProduct[] })
    )).subscribe({
      next: result => { this.item.set(result.value); this.products.set(result.products); this.loading.set(false); },
      error: () => { this.failed.set(true); this.loading.set(false); },
    });
  }

  addToCart(): void {
    const value = this.item();
    if (!value || this.loading() || this.adding() || this.purchaseIssue()) return;
    this.added.set(false);
    this.addError.set(null);
    this.adding.set(true);
    const id = value.id;
    // Let an initiated cart mutation settle; never retry on an uncertain response.
    this.packageCart.add(value, this.products()).pipe(take(1), finalize(() => this.adding.set(false))).subscribe({
      next: ok => {
        if (this.id !== id) return;
        if (ok) this.added.set(true);
        else this.addError.set(this.cart.lastActionError() || 'تعذر إضافة الباقة. راجع السلة قبل المحاولة مرة أخرى.');
      },
      error: () => {
        if (this.id === id) this.addError.set('تعذر تأكيد إضافة الباقة. راجع السلة أولاً.');
      },
    });
  }

  image(path: string | null): string { return this.images.imageUrl(path); }
  imageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (!img.src.endsWith(this.placeholder)) img.src = this.placeholder;
  }
}
