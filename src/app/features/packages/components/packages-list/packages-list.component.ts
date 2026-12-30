import { Component, OnInit, OnDestroy, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { StorePackage, canShowPackagePrice, packageName } from '../../models/package.model';
import { PackageService } from '../../services/package.service';
import { ProductService, PRODUCT_PLACEHOLDER } from '../../../products/services/product.service';

@Component({
  selector: 'app-packages-list',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './packages-list.component.html',
  styleUrl: '../packages.css',
})
export class PackagesListComponent implements OnInit, OnDestroy {
  private readonly service = inject(PackageService);
  private readonly images = inject(ProductService);
  private request?: Subscription;
  readonly items = signal<StorePackage[]>([]);
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly query = signal('');
  readonly placeholder = PRODUCT_PLACEHOLDER.DEFAULT;
  readonly name = packageName;
  readonly showPrice = canShowPackagePrice;
  readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.items().filter(p => !query || [packageName(p), p.name_En, p.description_Ar, p.description_En].some(s => s.toLowerCase().includes(query)))
      .sort((a, b) => Number(b.isValid && canShowPackagePrice(b)) - Number(a.isValid && canShowPackagePrice(a)));
  });

  ngOnInit(): void { this.load(); }
  ngOnDestroy(): void { this.request?.unsubscribe(); }

  load(): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.failed.set(false);
    this.request = this.service.getPackages().subscribe({
      next: items => { this.items.set(items); this.loading.set(false); },
      error: () => { this.failed.set(true); this.loading.set(false); },
    });
  }

  image(path: string | null): string { return this.images.imageUrl(path); }
  imageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (!img.src.endsWith(this.placeholder)) img.src = this.placeholder;
  }
}
