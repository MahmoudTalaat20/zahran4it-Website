import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  signal,
  computed,
  HostListener,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { catalogId } from '../../models/catalog-directory.model';
import { Product } from '../../models/product.model';
import { ProductService } from '../../services/product.service';
import { ProductCardComponent } from '../product-card/product-card.component';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, ProductCardComponent],
  templateUrl: './products.component.html',
  styleUrl: './products.component.scss',
})
export class ProductsComponent implements OnInit, OnDestroy {
  productService = inject(ProductService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private querySub?: Subscription;
  private productsSub?: Subscription;
  readonly categoryId = signal<number | null>(null);
  readonly categoryIds = signal<number[]>([]);
  readonly brandIds = signal<number[]>([]);
  readonly filterOpen = signal(false);
  readonly brandId = signal<number | null>(null);
  readonly categoryName = signal('');
  readonly brandName = signal('');
  readonly scopeCategoryName = computed(() => this.products().find(p => p.categoryId === this.categoryId())?.categoryName_Ar || this.categoryName() || '#' + this.categoryId());
  readonly scopeBrandName = computed(() => this.products().find(p => p.brandId === this.brandId())?.brandName_Ar || this.brandName() || '#' + this.brandId());

  readonly filterCount = computed(() => this.categoryIds().length + this.brandIds().length + Number(this.isOfferOnly()) + Number(this.isBestSellerOnly()) + Number(this.isNewArrivalOnly()));
  readonly categoryOptions = computed(() => this.options('category'));
  readonly brandOptions = computed(() => this.options('brand'));
  private options(kind: 'category' | 'brand') {
    const entries = new Map<number, string>();
    for (const product of this.products()) {
      const id = catalogId(kind === 'category' ? product.categoryId : product.brandId);
      const ar = kind === 'category' ? product.categoryName_Ar : product.brandName_Ar;
      const en = kind === 'category' ? product.categoryName_En : product.brandName_En;
      if (id) entries.set(id, (this.isArabic() ? ar || en : en || ar) || '#' + id);
    }
    for (const id of kind === 'category' ? this.categoryIds() : this.brandIds()) {
      if (!entries.has(id)) entries.set(id, (kind === 'category' ? this.categoryName() : this.brandName()) || '#' + id);
    }
    return [...entries].map(([id,name]) => ({id,name})).sort((a,b) => a.name.localeCompare(b.name, this.isArabic() ? 'ar' : 'en'));
  }
  toggleFilter(kind: 'category' | 'brand', id: number): void {
    const target = kind === 'category' ? this.categoryIds : this.brandIds;
    target.update(ids => ids.includes(id) ? ids.filter(value => value !== id) : [...ids,id]);
    this.categoryId.set(null); this.brandId.set(null);
    this.selectedCategory.set('الكل');
    this.currentPage.set(1);
    this.syncFilters();
  }
  @HostListener('document:keydown.escape')
  onEscape(): void { this.filterOpen.set(false); }
  @HostListener('document:click', ['$event'])
  onOutsideClick(event: MouseEvent): void {
    if (this.filterOpen() && !(event.target as HTMLElement)?.closest?.('.filter-anchor')) this.filterOpen.set(false);
  }
  private filterParams() {
    return {
      categoryId: this.categoryId(), brandId: this.brandId(),
      categoryName: this.categoryId() ? this.categoryName() || null : null,
      brandName: this.brandId() ? this.brandName() || null : null,
      categoryIds: this.categoryId() ? null : this.categoryIds().join(',') || null,
      brandIds: this.brandId() ? null : this.brandIds().join(',') || null,
      category: this.selectedCategory() === 'الكل' || this.selectedCategory() === 'All' ? null : this.selectedCategory(),
      q: this.searchQuery() || null,
      filter: [this.isOfferOnly() ? 'offers' : '', this.isBestSellerOnly() ? 'bestseller' : '', this.isNewArrivalOnly() ? 'new' : ''].filter(Boolean).join(',') || null,
      page: this.currentPage() > 1 ? this.currentPage() : null
    };
  }
  private syncFilters(): void {
    void this.router.navigate([], {relativeTo: this.route, queryParams: this.filterParams(), replaceUrl: true});
  }
  onSelectProduct(product: Product): void {
    void this.router.navigate(['/products', product.id], {queryParams: this.filterParams()});
  }
  // حالة اللغة
  isArabic = signal<boolean>(true);

  // حالة المنتجات والتحميل
  products = signal<Product[]>([]);
  isLoading = signal<boolean>(true);
  hasError = signal<boolean>(false);
  errorMessage = signal<string>('تعذر تحميل المنتجات، يرجى المحاولة مرة أخرى.');

  // فلاتر البحث والتصنيف
  searchQuery = signal<string>('');
  selectedCategory = signal<string>('الكل');
  isOfferOnly = signal<boolean>(false);
  isBestSellerOnly = signal<boolean>(false);
  isNewArrivalOnly = signal<boolean>(false);

  // التصفح والصفحات (Pagination)
  currentPage = signal<number>(1);
  pageSize = signal<number>(12);

  /**
   * تصفية المنتجات بناءً على البحث، الفئات، والتوجلز
   */
  filteredProducts = computed(() => {
    const list = this.products();
    const query = this.searchQuery().trim().toLowerCase();
    const cat = this.selectedCategory();
    const offer = this.isOfferOnly();
    const best = this.isBestSellerOnly();
    const arrival = this.isNewArrivalOnly();
    const isAr = this.isArabic();

    return list.filter((p) => {
      if (this.categoryIds().length && !this.categoryIds().includes(p.categoryId ?? 0)) return false;
      if (this.brandIds().length && !this.brandIds().includes(p.brandId ?? 0)) return false;
      // فلتر التصنيف
      if (cat !== 'الكل' && cat !== 'All') {
        const productCat = isAr
          ? p.categoryName_Ar || 'غير مصنف'
          : p.categoryName_En || p.categoryName_Ar || 'Uncategorized';
        if (productCat !== cat) return false;
      }

      // توجل العروض
      if (offer && !p.isOffer) return false;

      // توجل الأكثر مبيعاً
      if (best && !p.isBestSeller) return false;

      // توجل وصل حديثاً
      if (arrival && !p.isNewArrival) return false;

      // فلتر البحث بالاسم
      if (query) {
        const nameAr = (p.name_Ar || '').toLowerCase();
        const nameEn = (p.name_En || '').toLowerCase();
        const brandAr = (p.brandName_Ar || '').toLowerCase();
        const brandEn = (p.brandName_En || '').toLowerCase();
        const model = (p.modelName || '').toLowerCase();
        const matchesName =
          nameAr.includes(query) ||
          nameEn.includes(query) ||
          brandAr.includes(query) ||
          brandEn.includes(query) ||
          model.includes(query);
        if (!matchesName) return false;
      }

      return true;
    });
  });

  /**
   * إجمالي الصفحات
   */
  totalPages = computed(() => {
    const total = Math.ceil(this.filteredProducts().length / this.pageSize());
    return total > 0 ? total : 1;
  });

  /**
   * المنتجات المعروضة في الصفحة الحالية
   */
  pagedProducts = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredProducts().slice(start, start + this.pageSize());
  });

  /**
   * نطاق العناصر المعروضة (من - إلى)
   */
  paginationRange = computed(() => {
    const total = this.filteredProducts().length;
    if (total === 0) return { start: 0, end: 0, total: 0 };
    const start = (this.currentPage() - 1) * this.pageSize() + 1;
    const end = Math.min(this.currentPage() * this.pageSize(), total);
    return { start, end, total };
  });

  /**
   * أرقام الصفحات المعروضة مع النقاط (...)
   */
  visiblePages = computed(() => {
    const total = this.totalPages();
    const current = this.currentPage();
    const delta = 1;
    const pages: (number | string)[] = [];

    if (total <= 7) {
      for (let i = 1; i <= total; i++) pages.push(i);
      return pages;
    }

    const left = Math.max(2, current - delta);
    const right = Math.min(total - 1, current + delta);

    pages.push(1);
    if (left > 2) pages.push('...');
    for (let i = left; i <= right; i++) pages.push(i);
    if (right < total - 1) pages.push('...');
    pages.push(total);

    return pages;
  });

  /**
   * هل يوجد فلتر نشط حالياً؟
   */
  hasActiveFilters = computed(() => {
    return (
      this.categoryIds().length > 0 || this.brandIds().length > 0 ||
      this.selectedCategory() !== 'الكل' && this.selectedCategory() !== 'All' ||
      this.searchQuery().trim() !== '' ||
      this.isOfferOnly() ||
      this.isBestSellerOnly() ||
      this.isNewArrivalOnly()
    );
  });

  ngOnInit(): void {
    this.isArabic.set(this.productService.isArabic());
    this.querySub = this.route.queryParams.subscribe(params => {
      const categoryId = catalogId(params['categoryId']);
      const brandId = catalogId(params['brandId']);
      const textParam = (key: string): string => typeof params[key] === 'string' ? params[key] : '';
      const ids = (key: string, legacy: number | null) => [...new Set([...textParam(key).split(',').map(catalogId).filter((id): id is number => id !== null), ...(legacy ? [legacy] : [])])];
      const legacyProduct = catalogId(params['product']);
      if (legacyProduct) {
        void this.router.navigate(['/products', legacyProduct], {queryParams: {...params, product: null}, replaceUrl: true});
        return;
      }
      this.categoryId.set(categoryId);
      this.brandId.set(brandId);
      this.categoryName.set(textParam('categoryName'));
      this.brandName.set(textParam('brandName'));
      this.categoryIds.set(ids('categoryIds', categoryId));
      this.brandIds.set(ids('brandIds', brandId));
      this.searchQuery.set(textParam('q'));
      this.selectedCategory.set(categoryId ? 'الكل' : textParam('category') || 'الكل');
      const filters = textParam('filter').split(',');
      this.isOfferOnly.set(filters.includes('offers'));
      this.isBestSellerOnly.set(filters.includes('bestseller'));
      this.isNewArrivalOnly.set(filters.includes('new'));
      this.currentPage.set(catalogId(params['page']) ?? 1);
      if (!this.isLoading()) this.currentPage.update(page => Math.min(page, this.totalPages()));
    });
    if (!catalogId(this.route.snapshot.queryParams['product'])) this.loadProducts();
  }
  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
    this.productsSub?.unsubscribe();
  }

  /**
   * تحميل قائمة المنتجات من الـ API
   */
  loadProducts(): void {
    this.isLoading.set(true);
    this.hasError.set(false);

    this.productsSub?.unsubscribe();
    this.products.set([]);
    this.productsSub = this.productService.getProducts({
      sortField: 'Id', pageSize: 120, allPages: true,
    }).subscribe({
      next: (items) => {
        if (!items || items.length === 0) {
          this.products.set([]);
        } else {
          this.products.set(items);
        }
        this.currentPage.update(page => Math.min(page, this.totalPages()));
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error in loadProducts:', err);
        this.hasError.set(true);
        this.errorMessage.set(
          this.isArabic()
            ? 'تعذر الاتصال بخادم المنتجات. يرجى التحقق من اتصالك والمحاولة مجدداً.'
            : 'Could not connect to the products server. Please check your connection and retry.'
        );
        this.isLoading.set(false);
      },
    });
  }

  /**
   * تحديث نص البحث مع إعادة ضبط الصفحة للأولى
   */
  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
    this.syncFilters();
  }

  /**
   * تبديل توجل العروض مع إعادة ضبط الصفحة للأولى
   */
  toggleOfferFilter(): void {
    this.isOfferOnly.update((v) => !v);
    this.currentPage.set(1);
    this.syncFilters();
  }

  /**
   * تبديل توجل الأكثر مبيعاً مع إعادة ضبط الصفحة للأولى
   */
  toggleBestSellerFilter(): void {
    this.isBestSellerOnly.update((v) => !v);
    this.currentPage.set(1);
    this.syncFilters();
  }

  /**
   * تبديل توجل وصل حديثاً مع إعادة ضبط الصفحة للأولى
   */
  toggleNewArrivalFilter(): void {
    this.isNewArrivalOnly.update((v) => !v);
    this.currentPage.set(1);
    this.syncFilters();
  }

  /**
   * إعادة ضبط كافة الفلاتر مع إعادة الصفحة للأولى
   */
  resetFilters(): void {
    this.selectedCategory.set('الكل');
    this.searchQuery.set('');
    this.isOfferOnly.set(false);
    this.isBestSellerOnly.set(false);
    this.isNewArrivalOnly.set(false);
    this.currentPage.set(1);
    this.categoryId.set(null); this.brandId.set(null);
    this.categoryIds.set([]); this.brandIds.set([]);
    this.syncFilters();
  }

  /**
   * الانتقال لصفحة محددة
   */
  goToPage(page: number | string): void {
    if (typeof page !== 'number') return;
    if (page >= 1 && page <= this.totalPages() && page !== this.currentPage()) {
      this.currentPage.set(page);
      this.syncFilters();
    }
  }

  /**
   * الصفحة التالية
   */
  nextPage(): void {
    if (this.currentPage() < this.totalPages()) {
      this.currentPage.update((p) => p + 1);
      this.syncFilters();
    }
  }

  /**
   * الصفحة السابقة
   */
  prevPage(): void {
    if (this.currentPage() > 1) {
      this.currentPage.update((p) => p - 1);
      this.syncFilters();
    }
  }

}
