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
import { Subscription, forkJoin } from 'rxjs';
import { catalogId } from '../../models/catalog-directory.model';
import { Product, ProductPhoto } from '../../models/product.model';
import { ProductService, PRODUCT_PLACEHOLDER } from '../../services/product.service';
import { ProductCardComponent } from '../product-card/product-card.component';
import { CartService } from '../../../cart/services/cart.service';
import { ProductRatingService } from '../../services/product-rating.service';
import { ProductRatingItem } from '../../models/product-rating.model';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, ProductCardComponent],
  templateUrl: './products.component.html',
  styleUrl: './products.component.scss',
})
export class ProductsComponent implements OnInit, OnDestroy {
  productService = inject(ProductService);
  cartService = inject(CartService);
  authService = inject(AuthService);
  private productRatingService = inject(ProductRatingService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private querySub?: Subscription;
  private productsSub?: Subscription;
  private lastRouteProduct: number | null = null;
  private lastRouteFilters = '';
  readonly categoryId = signal<number | null>(null);
  readonly brandId = signal<number | null>(null);
  readonly categoryName = signal('');
  readonly brandName = signal('');
  readonly scopeCategoryName = computed(() => this.products().find(p => p.categoryId === this.categoryId())?.categoryName_Ar || this.categoryName() || '#' + this.categoryId());
  readonly scopeBrandName = computed(() => this.products().find(p => p.brandId === this.brandId())?.brandName_Ar || this.brandName() || '#' + this.brandId());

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

  // حالة المودال (Product Details Modal)
  isModalOpen = signal<boolean>(false);
  selectedProduct = signal<Product | null>(null);
  modalPhotos = signal<ProductPhoto[]>([]);
  activePhotoUrl = signal<string>('');
  isModalLoading = signal<boolean>(false);
  modalHasError = signal<boolean>(false);
  modalErrorMessage = signal<string>('تعذر تحميل تفاصيل المنتج');
  isAddingModalToCart = signal<boolean>(false);
  addedModalToCart = signal<boolean>(false);
  addModalFailed = signal<boolean>(false);

  // تقييمات المنتج
  productRatings = signal<ProductRatingItem[]>([]);
  isRatingsLoading = signal<boolean>(false);
  selectedRatingValue = signal<number>(5);
  hoveredStar = signal<number>(0);
  isSubmittingRating = signal<boolean>(false);
  ratingMessage = signal<string | null>(null);
  ratingError = signal<string | null>(null);

  averageRating = computed<number>(() => {
    const list = this.productRatings();
    if (list.length === 0) return 0;
    const sum = list.reduce((acc, item) => acc + (item.rating || 0), 0);
    return Math.round((sum / list.length) * 10) / 10;
  });

  currentUserRating = computed<ProductRatingItem | null>(() => {
    const userId = this.authService.getCurrentUserId();
    if (!userId) return null;
    return this.productRatings().find((r) => r.userId === userId) || null;
  });

  // مسار الـ Placeholder الثابت
  readonly placeholderImage = PRODUCT_PLACEHOLDER.DEFAULT;

  /**
   * استخراج الفئات المميزة ديناميكياً مع عدد المنتجات في كل فئة
   */
  categoryChips = computed(() => {
    const list = this.products();
    const isAr = this.isArabic();
    const counts: Record<string, number> = {};

    for (const p of list) {
      const cat = isAr
        ? p.categoryName_Ar || 'غير مصنف'
        : p.categoryName_En || p.categoryName_Ar || 'Uncategorized';
      counts[cat] = (counts[cat] || 0) + 1;
    }

    const chips = Object.entries(counts).map(([name, count]) => ({
      name,
      count,
    }));

    return chips;
  });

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
      if (this.categoryId() !== null && p.categoryId !== this.categoryId()) return false;
      if (this.brandId() !== null && p.brandId !== this.brandId()) return false;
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
      this.categoryId() !== null || this.brandId() !== null ||
      this.selectedCategory() !== 'الكل' && this.selectedCategory() !== 'All' ||
      this.searchQuery().trim() !== '' ||
      this.isOfferOnly() ||
      this.isBestSellerOnly() ||
      this.isNewArrivalOnly()
    );
  });

  ngOnInit(): void {
    this.isArabic.set(this.productService.isArabic());
    let initial = true;
    this.querySub = this.route.queryParams.subscribe(params => {
      const categoryId = catalogId(params['categoryId']);
      const brandId = catalogId(params['brandId']);
      const textParam = (key: string): string => typeof params[key] === 'string' ? params[key] : '';
      const routeFilters = JSON.stringify([categoryId, brandId, textParam('category'), textParam('q'), textParam('filter')]);
      const scopeChanged = initial || categoryId !== this.categoryId() || brandId !== this.brandId();
      this.categoryId.set(categoryId);
      this.brandId.set(brandId);
      this.categoryName.set(textParam('categoryName'));
      this.brandName.set(textParam('brandName'));

      if (initial || this.lastRouteFilters !== routeFilters) {
        this.lastRouteFilters = routeFilters;
        this.searchQuery.set(textParam('q'));
        this.selectedCategory.set(categoryId ? 'الكل' : textParam('category') || 'الكل');
        this.isOfferOnly.set(params['filter'] === 'offers');
        this.isBestSellerOnly.set(params['filter'] === 'bestseller');
        this.isNewArrivalOnly.set(params['filter'] === 'new');
        this.currentPage.set(1);
      }
      if (scopeChanged) this.loadProducts();
      initial = false;
      const productId = catalogId(params['product']);
      if (productId && this.lastRouteProduct !== productId) this.openProductModalById(productId);
      this.lastRouteProduct = productId;
    });

    // فحص المسار المباشر إذا كان /products/:id
    const routeId = this.route.snapshot.paramMap.get('id');
    if (routeId) {
      const prodId = Number(routeId);
      if (!isNaN(prodId) && prodId > 0) {
        this.openProductModalById(prodId);
      }
    }
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
    this.productsSub?.unsubscribe();
    this.lockBodyScroll(false);
  }

  /**
   * تحميل قائمة المنتجات من الـ API
   */
  loadProducts(): void {
    this.isLoading.set(true);
    this.hasError.set(false);

    this.productsSub?.unsubscribe();
    this.products.set([]);
    this.currentPage.set(1);
    const categoryId = this.categoryId() ?? undefined;
    const brandId = this.brandId() ?? undefined;
    this.productsSub = this.productService.getProducts({
      sortField: 'Id', pageSize: 120, categoryId, brandId,
      allPages: categoryId !== undefined || brandId !== undefined,
    }).subscribe({
      next: (items) => {
        if (!items || items.length === 0) {
          this.products.set([]);
        } else {
          this.products.set(items);
        }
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
  }

  /**
   * تفعيل / إلغاء فئة مع إعادة ضبط الصفحة للأولى
   */
  selectCategory(category: string): void {
    this.selectedCategory.set(category);
    this.currentPage.set(1);
  }

  /**
   * تبديل توجل العروض مع إعادة ضبط الصفحة للأولى
   */
  toggleOfferFilter(): void {
    this.isOfferOnly.update((v) => !v);
    this.currentPage.set(1);
  }

  /**
   * تبديل توجل الأكثر مبيعاً مع إعادة ضبط الصفحة للأولى
   */
  toggleBestSellerFilter(): void {
    this.isBestSellerOnly.update((v) => !v);
    this.currentPage.set(1);
  }

  /**
   * تبديل توجل وصل حديثاً مع إعادة ضبط الصفحة للأولى
   */
  toggleNewArrivalFilter(): void {
    this.isNewArrivalOnly.update((v) => !v);
    this.currentPage.set(1);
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
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { categoryId: null, brandId: null, categoryName: null, brandName: null, category: null, q: null, filter: null },
      queryParamsHandling: 'merge',
    });
  }

  /**
   * الانتقال لصفحة محددة
   */
  goToPage(page: number | string): void {
    if (typeof page !== 'number') return;
    if (page >= 1 && page <= this.totalPages() && page !== this.currentPage()) {
      this.currentPage.set(page);
    }
  }

  /**
   * الصفحة التالية
   */
  nextPage(): void {
    if (this.currentPage() < this.totalPages()) {
      this.currentPage.update((p) => p + 1);
    }
  }

  /**
   * الصفحة السابقة
   */
  prevPage(): void {
    if (this.currentPage() > 1) {
      this.currentPage.update((p) => p - 1);
    }
  }

  /**
   * معرض صور المودال (الصور من GetPhotosByProductId)
   */
  modalGalleryPhotos = computed(() => this.modalPhotos());

  /**
   * بناء مسار الصورة باستخدام imageUrl
   */
  imageUrl(path: string | null | undefined): string {
    return this.productService.imageUrl(path);
  }

  /**
   * فتح نافذة تفاصيل المنتج عند النقر على كارت
   */
  onSelectProduct(product: Product): void {
    this.openProductModal(product);
  }

  /**
   * فتح المودال مباشرة بواسطة الكائن
   */
  openProductModal(product: Product): void {
    this.selectedProduct.set(product);
    this.isModalOpen.set(true);
    this.isModalLoading.set(true);
    this.modalHasError.set(false);
    this.modalPhotos.set([]);
    this.activePhotoUrl.set(this.placeholderImage);

    // قفل شريط التمرير للصفحة
    this.lockBodyScroll(true);

    // جلب التفاصيل المحدثة والصور والتقييمات بالتوازي من الـ API
    this.loadProductRatings(product.id);
    forkJoin({
      details: this.productService.getProduct(product.id),
      photos: this.productService.getProductPhotos(product.id),
    }).subscribe({
      next: ({ details, photos }) => {
        if (details) {
          this.selectedProduct.set(details);
        }
        const validPhotos = (photos || []).filter(
          (p) => p.photoURL && p.photoURL.trim() !== '' && p.photoURL !== 'null'
        );
        this.modalPhotos.set(validPhotos);
        if (validPhotos.length > 0) {
          this.activePhotoUrl.set(this.imageUrl(validPhotos[0].photoURL));
        } else {
          this.activePhotoUrl.set(this.placeholderImage);
        }
        this.isModalLoading.set(false);
      },
      error: (err) => {
        console.error('Error fetching modal details:', err);
        this.modalPhotos.set([]);
        this.activePhotoUrl.set(this.placeholderImage);
        this.isModalLoading.set(false);
      },
    });
  }

  /**
   * فتح المودال بواسطة معرف المنتج (للروابط المباشرة)
   */
  openProductModalById(id: number): void {
    this.isModalOpen.set(true);
    this.isModalLoading.set(true);
    this.modalHasError.set(false);
    this.selectedProduct.set(null);
    this.modalPhotos.set([]);
    this.activePhotoUrl.set(this.placeholderImage);
    this.lockBodyScroll(true);
    this.loadProductRatings(id);

    forkJoin({
      product: this.productService.getProduct(id),
      photos: this.productService.getProductPhotos(id),
    }).subscribe({
      next: ({ product, photos }) => {
        if (!product) {
          this.modalHasError.set(true);
          this.modalErrorMessage.set(
            this.isArabic() ? 'المنتج المطلوب غير موجود' : 'Product not found'
          );
        } else {
          this.selectedProduct.set(product);
          const validPhotos = (photos || []).filter(
            (p) => p.photoURL && p.photoURL.trim() !== '' && p.photoURL !== 'null'
          );
          this.modalPhotos.set(validPhotos);
          if (validPhotos.length > 0) {
            this.activePhotoUrl.set(this.imageUrl(validPhotos[0].photoURL));
          } else {
            this.activePhotoUrl.set(this.placeholderImage);
          }
        }
        this.isModalLoading.set(false);
      },
      error: (err) => {
        console.error('Error opening product by ID:', err);
        this.modalHasError.set(true);
        this.modalErrorMessage.set(
          this.isArabic()
            ? 'تعذر تحميل بيانات المنتج'
            : 'Failed to load product data'
        );
        this.modalPhotos.set([]);
        this.activePhotoUrl.set(this.placeholderImage);
        this.isModalLoading.set(false);
      },
    });
  }

  /**
   * إغلاق نافذة تفاصيل المنتج
   */
  closeModal(): void {
    this.isModalOpen.set(false);
    this.selectedProduct.set(null);
    this.modalPhotos.set([]);
    this.activePhotoUrl.set(this.placeholderImage);
    this.lockBodyScroll(false);

    // إزالة query param إذا كان مفتوحاً برابط
    if (this.route.snapshot.queryParams['product']) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { product: null },
        queryParamsHandling: 'merge',
      });
    }
  }

  /**
   * بناء مسار الصورة بصورة صحيحة
   */
  getPhotoUrl(photoPath: string | null | undefined): string {
    return this.imageUrl(photoPath);
  }

  /**
   * اختيار صورة نشطة من المعرض
   */
  setActivePhoto(photoPath: string | null | undefined): void {
    if (photoPath) {
      this.activePhotoUrl.set(this.imageUrl(photoPath));
    }
  }

  /**
   * التحقق إن كانت الصورة هي النشطة حالياً
   */
  isActivePhoto(photoPath: string | null | undefined): boolean {
    if (!photoPath) return false;
    return this.activePhotoUrl() === this.imageUrl(photoPath);
  }

  /**
   * معالجة خطأ تحميل الصورة الرئيسية والتبديل للصورة البديلة
   */
  onMainImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img && !img.src.endsWith(this.placeholderImage)) {
      img.src = this.placeholderImage;
    }
  }

  /**
   * معالجة خطأ تحميل الصور المصغرة والتبديل للصورة البديلة
   */
  onThumbnailError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img && !img.src.endsWith(this.placeholderImage)) {
      img.src = this.placeholderImage;
    }
  }

  /**
   * تنظيف الـ HTML وعزل الخصائص اللونية المضمنة واستخدام DomSanitizer
   */
  getSanitizedDescription(html: string | null | undefined): string {
    if (!html || html.trim() === '') {
      return '';
    }

    // إزالة الخصائص اللونية وخلفيات الـ inline styles حتى تتوافق مع الثيم
    const cleaned = html
      .replace(/\s*style\s*=\s*(['"])(.*?)\1/gi, (match, quote, content) => {
        const filtered = content
          .replace(/(^|;)\s*color\s*:[^;]+/gi, '')
          .replace(/(^|;)\s*background(-color)?\s*:[^;]+/gi, '')
          .replace(/(^|;)\s*font-family\s*:[^;]+/gi, '')
          .replace(/^;+|;+$/g, '')
          .trim();
        return filtered ? ` style="${filtered}"` : '';
      })
      .replace(/\s*style\s*=\s*["']\s*["']/gi, '')
      .trim();

    // Angular sanitizes the string at the [innerHTML] binding.
    return cleaned;
  }

  /**
   * قفل التمرير عند فتح المودال
   */
  private lockBodyScroll(lock: boolean): void {
    if (typeof document !== 'undefined') {
      if (lock) {
        document.body.classList.add('overflow-hidden');
      } else {
        document.body.classList.remove('overflow-hidden');
      }
    }
  }

  /**
   * إغلاق بالـ ESC
   */
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isModalOpen()) {
      this.closeModal();
    }
  }

  /**
   * مساعدات الترجمة والعرض الآمن للنصوص
   */
  getProductName(p: Product | null): string {
    if (!p) return '';
    return this.isArabic()
      ? p.name_Ar || p.name_En || ''
      : p.name_En || p.name_Ar || '';
  }

  getProductBrand(p: Product | null): string {
    if (!p) return '';
    return this.isArabic()
      ? p.brandName_Ar || p.brandName_En || ''
      : p.brandName_En || p.brandName_Ar || '';
  }

  getProductCategory(p: Product | null): string {
    if (!p) return '';
    return this.isArabic()
      ? p.categoryName_Ar || p.categoryName_En || ''
      : p.categoryName_En || p.categoryName_Ar || '';
  }

  getProductRawSpecs(p: Product | null): string {
    if (!p) return '';
    return this.isArabic()
      ? p.specfication_Ar || p.specfication_En || ''
      : p.specfication_En || p.specfication_Ar || '';
  }

  getProductCountry(p: Product | null): string {
    if (!p) return '';
    return this.isArabic()
      ? p.countryName_Ar || p.countryName_En || ''
      : p.countryName_En || p.countryName_Ar || '';
  }

  getProductStatus(p: Product | null): string {
    if (!p) return '';
    return this.isArabic()
      ? p.productStatusName_Ar || (this.isProductAvailable(p) ? 'متوفر' : 'غير متاح')
      : p.productStatusName_En || (this.isProductAvailable(p) ? 'Available' : 'Out of Stock');
  }

  isProductAvailable(p: Product | null): boolean {
    if (!p) return false;
    if (p.statusId === 1) return true;
    if (p.statusId === 2) return false;
    const s = (p.productStatusName_Ar || '').toLowerCase();
    if (s.includes('غير') || s.includes('لا') || s.includes('unavail') || s.includes('out')) {
      return false;
    }
    return s.includes('متوفر') || s.includes('متاح') || s.includes('avail');
  }

  getDiscountPercent(p: Product | null): number {
    if (p && p.oldPrice && p.newPrice && p.oldPrice > p.newPrice) {
      return Math.round(((p.oldPrice - p.newPrice) / p.oldPrice) * 100);
    }
    return 0;
  }

  getSavedAmount(p: Product | null): number {
    if (p && p.oldPrice && p.newPrice && p.oldPrice > p.newPrice) {
      return p.oldPrice - p.newPrice;
    }
    return 0;
  }

  addModalProductToCart(p: Product | null): void {
    if (!p || !this.isProductAvailable(p) || this.isAddingModalToCart()) {
      return;
    }
    this.isAddingModalToCart.set(true);
    this.addModalFailed.set(false);
    this.cartService
      .addToCart(
        { productId: p.id, packageId: null },
        {
          name_Ar: p.name_Ar,
          name_En: p.name_En,
          productURL: p.photoURL,
          productPrice: p.newPrice ?? p.oldPrice ?? 0,
        }
      )
      .subscribe((ok) => {
        this.isAddingModalToCart.set(false);
        if (ok) {
          this.addedModalToCart.set(true);
          setTimeout(() => {
            this.addedModalToCart.set(false);
          }, 1800);
        } else {
          this.addModalFailed.set(true);
          setTimeout(() => {
            this.addModalFailed.set(false);
          }, 2200);
        }
      });
  }

  loadProductRatings(productId: number): void {
    this.isRatingsLoading.set(true);
    this.ratingMessage.set(null);
    this.ratingError.set(null);
    this.productRatingService.getRatingsByProduct(productId).subscribe((list) => {
      this.productRatings.set(list);
      const mine = this.currentUserRating();
      this.selectedRatingValue.set(mine ? mine.rating : 5);
      this.isRatingsLoading.set(false);
    });
  }

  submitProductRating(productId: number): void {
    if (!this.authService.isAuthenticated() || this.isSubmittingRating()) {
      return;
    }

    const rating = this.selectedRatingValue();
    if (rating < 1 || rating > 5) {
      return;
    }

    this.isSubmittingRating.set(true);
    this.ratingMessage.set(null);
    this.ratingError.set(null);

    const existing = this.currentUserRating();
    const request$ = existing
      ? this.productRatingService.updateRating(existing.id, rating)
      : this.productRatingService.addRating(productId, rating);

    request$.subscribe({
      next: () => {
        this.isSubmittingRating.set(false);
        this.ratingMessage.set(
          existing
            ? this.isArabic()
              ? 'تم تحديث تقييمك بنجاح.'
              : 'Your rating was updated.'
            : this.isArabic()
              ? 'شكراً لك! تم إضافة تقييمك بنجاح.'
              : 'Thank you! Your rating was submitted.'
        );
        this.loadProductRatings(productId);
      },
      error: (err: Error) => {
        this.isSubmittingRating.set(false);
        this.ratingError.set(err.message);
      },
    });
  }

  deleteMyRating(productId: number): void {
    const existing = this.currentUserRating();
    if (!existing || this.isSubmittingRating()) {
      return;
    }

    this.isSubmittingRating.set(true);
    this.ratingMessage.set(null);
    this.ratingError.set(null);

    this.productRatingService.deleteRating(existing.id).subscribe({
      next: () => {
        this.isSubmittingRating.set(false);
        this.ratingMessage.set(
          this.isArabic() ? 'تم حذف تقييمك.' : 'Your rating was removed.'
        );
        this.loadProductRatings(productId);
      },
      error: (err: Error) => {
        this.isSubmittingRating.set(false);
        this.ratingError.set(err.message);
      },
    });
  }
}
