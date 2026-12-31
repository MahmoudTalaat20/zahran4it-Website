import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  signal,
  computed,
  afterNextRender,
} from '@angular/core';
import { CommonModule, ViewportScroller } from '@angular/common';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subscription, forkJoin } from 'rxjs';
import { catalogId } from '../../models/catalog-directory.model';
import { Product, ProductPhoto } from '../../models/product.model';
import { ProductService, PRODUCT_PLACEHOLDER } from '../../services/product.service';
import { CartService } from '../../../cart/services/cart.service';
import { ProductRatingService } from '../../services/product-rating.service';
import { ProductRatingItem } from '../../models/product-rating.model';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-product-details',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './product-details.component.html',
  styleUrl: './product-details.component.scss',
})
export class ProductDetailsComponent implements OnInit, OnDestroy {
  productService = inject(ProductService);
  cartService = inject(CartService);
  authService = inject(AuthService);
  private productRatingService = inject(ProductRatingService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private routeSub?: Subscription;
  private detailSub?: Subscription;
  private ratingsSub?: Subscription;
  isArabic = signal(true);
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

  readonly backParams = computed(() => this.returnFilters());
  private returnFilters = signal<Record<string, unknown>>({});
  constructor() {
    const viewport = inject(ViewportScroller);
    afterNextRender(() => viewport.scrollToPosition([0, 0]));
  }
  ngOnInit(): void {
    this.isArabic.set(this.productService.isArabic());
    this.routeSub = this.route.paramMap.subscribe(params => {
      const id = catalogId(params.get('id'));
      this.returnFilters.set({...this.route.snapshot.queryParams, product: null});
      this.detailSub?.unsubscribe();
      this.ratingsSub?.unsubscribe();
      this.selectedProduct.set(null);
      this.modalPhotos.set([]);
      this.productRatings.set([]);
      this.activePhotoUrl.set(this.placeholderImage);
      this.modalHasError.set(false);
      this.isModalLoading.set(true);
      if (!id) {
        this.modalHasError.set(true);
        this.isModalLoading.set(false);
        return;
      }
      this.loadProductRatings(id);
      this.detailSub = forkJoin({
        product: this.productService.getProduct(id),
        photos: this.productService.getProductPhotos(id),
      }).subscribe({
        next: ({product, photos}) => {
          if (!product) {
            this.modalHasError.set(true);
            this.modalErrorMessage.set(this.isArabic() ? 'المنتج المطلوب غير موجود' : 'Product not found');
          } else {
            this.selectedProduct.set(product);
            const gallery: ProductPhoto[] = [];
            const seen = new Set<string>();
            const add = (photo: ProductPhoto) => {
              const url = this.imageUrl(photo.photoURL);
              if (url === this.placeholderImage || seen.has(url)) return;
              seen.add(url); gallery.push(photo);
            };
            add({id: 0, productId: id, photoURL: product.photoURL ?? null});
            for (const photo of photos) add(photo);
            this.modalPhotos.set(gallery);
            this.activePhotoUrl.set(gallery.length ? this.imageUrl(gallery[0].photoURL) : this.placeholderImage);
          }
          this.isModalLoading.set(false);
        },
        error: () => {
          this.modalHasError.set(true);
          this.modalErrorMessage.set(this.isArabic() ? 'تعذر تحميل بيانات المنتج' : 'Failed to load product data');
          this.isModalLoading.set(false);
        }
      });
    });
  }
  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.detailSub?.unsubscribe();
    this.ratingsSub?.unsubscribe();
  }
  imageUrl(path: string | null | undefined): string { return this.productService.imageUrl(path); }
  closeModal(): void { void this.router.navigate(['/products'], {queryParams: this.backParams()}); }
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
    this.ratingsSub?.unsubscribe();
    this.ratingsSub = this.productRatingService.getRatingsByProduct(productId).subscribe((list) => {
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
