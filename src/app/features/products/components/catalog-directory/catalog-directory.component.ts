import { Component, OnInit, OnDestroy, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { CatalogEntry, CatalogKind, catalogQuery } from '../../models/catalog-directory.model';
import { CatalogDirectoryService } from '../../services/catalog-directory.service';
import { PRODUCT_PLACEHOLDER, ProductService } from '../../services/product.service';

@Component({
  selector: 'app-catalog-directory',
  imports: [RouterLink],
  templateUrl: './catalog-directory.component.html',
  styleUrl: './catalog-directory.component.css',
})
export class CatalogDirectoryComponent implements OnInit, OnDestroy {
  readonly kind = input.required<CatalogKind>();
  private readonly directory = inject(CatalogDirectoryService);
  private readonly productService = inject(ProductService);
  private request?: Subscription;
  readonly entries = signal<CatalogEntry[]>([]);
  readonly query = signal('');
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly publicFallback = signal(false);
  readonly isCategories = computed(() => this.kind() === 'categories');
  readonly title = computed(() => this.isCategories() ? 'أقسام المتجر' : 'العلامات التجارية');
  readonly placeholder = PRODUCT_PLACEHOLDER.DEFAULT;
  readonly filtered = computed(() => {
    const q = this.query().trim().toLocaleLowerCase();
    return this.entries().filter(entry => !q ||
      [entry.nameAr, entry.nameEn].some(name => name.toLocaleLowerCase().includes(q)));
  });

  ngOnInit(): void { this.load(); }
  ngOnDestroy(): void { this.request?.unsubscribe(); }

  load(): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.failed.set(false);
    this.request = this.directory.getDirectory(this.kind()).subscribe({
      next: result => {
        this.entries.set(result.entries);
        this.publicFallback.set(result.publicFallback);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  queryParams(entry: CatalogEntry) { return catalogQuery(this.kind(), entry); }
  imageUrl(entry: CatalogEntry): string { return this.productService.imageUrl(entry.photo); }
  imageError(event: Event): void {
    const image = event.target as HTMLImageElement;
    if (!image.src.endsWith(this.placeholder)) image.src = this.placeholder;
  }
}
