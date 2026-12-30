import { Component, Input, Output, EventEmitter, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Product } from '../../models/product.model';
import { ProductService, PRODUCT_PLACEHOLDER } from '../../services/product.service';
import { CartService } from '../../../cart/services/cart.service';
import { ProductRatingService } from '../../services/product-rating.service';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './product-card.component.html',
  styleUrl: './product-card.component.css',
})
export class ProductCardComponent implements OnInit {
  productService = inject(ProductService);
  cartService = inject(CartService);
  private productRatingService = inject(ProductRatingService);

  @Input({ required: true }) product!: Product;
  @Input() isArabic: boolean = true;

  @Output() viewDetails = new EventEmitter<Product>();

  imageFailed = signal<boolean>(false);
  isAddingToCart = signal<boolean>(false);
  addedToCart = signal<boolean>(false);
  addToCartFailed = signal<boolean>(false);
  readonly placeholderPath = PRODUCT_PLACEHOLDER.DEFAULT;

  ratingSummary = computed(() => {
    if (!this.product?.id) return { average: 0, count: 0 };
    return this.productRatingService.getRatingSummary(this.product.id) ?? { average: 0, count: 0 };
  });

  ngOnInit(): void {
    if (this.product?.id) {
      this.productRatingService.ensureProductRating(this.product.id);
    }
  }

  get displayName(): string {
    if (!this.product) return '';
    return this.isArabic
      ? this.product.name_Ar || this.product.name_En || ''
      : this.product.name_En || this.product.name_Ar || '';
  }

  get displayBrand(): string {
    if (!this.product) return '';
    return this.isArabic
      ? this.product.brandName_Ar || this.product.brandName_En || ''
      : this.product.brandName_En || this.product.brandName_Ar || '';
  }

  get displayCategory(): string {
    if (!this.product) return '';
    return this.isArabic
      ? this.product.categoryName_Ar || this.product.categoryName_En || ''
      : this.product.categoryName_En || this.product.categoryName_Ar || '';
  }

  get displayStatus(): string {
    if (!this.product) return '';
    return this.isArabic
      ? this.product.productStatusName_Ar || (this.isAvailable ? 'متوفر' : 'غير متوفر')
      : this.product.productStatusName_En || (this.isAvailable ? 'Available' : 'Out of stock');
  }

  get displaySpecs(): string {
    if (!this.product) return '';
    return this.isArabic
      ? this.product.specfication_Ar || this.product.specfication_En || ''
      : this.product.specfication_En || this.product.specfication_Ar || '';
  }

  get isAvailable(): boolean {
    if (!this.product) return false;
    if (this.product.statusId === 1) return true;
    const status = (this.product.productStatusName_Ar || '').toLowerCase();
    return status.includes('متوفر') && !status.includes('غير');
  }

  get hasValidImage(): boolean {
    return !!(this.product?.photoURL && this.product.photoURL.trim() !== '' && !this.imageFailed());
  }

  get imageUrl(): string {
    if (!this.hasValidImage) {
      return this.placeholderPath;
    }
    return this.productService.photoUrl(this.product.photoURL);
  }

  get discountPercent(): number {
    if (
      this.product?.isOffer &&
      this.product?.oldPrice &&
      this.product?.newPrice &&
      this.product.oldPrice > this.product.newPrice
    ) {
      return Math.round(
        ((this.product.oldPrice - this.product.newPrice) / this.product.oldPrice) * 100
      );
    }
    return 0;
  }

  onImageError(): void {
    this.imageFailed.set(true);
  }

  onCardClick(): void {
    this.viewDetails.emit(this.product);
  }

  onAddToCart(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.product || !this.isAvailable || this.isAddingToCart()) {
      return;
    }

    this.isAddingToCart.set(true);
    this.addToCartFailed.set(false);
    this.cartService
      .addToCart(
        { productId: this.product.id, packageId: null },
        {
          name_Ar: this.product.name_Ar,
          name_En: this.product.name_En,
          productURL: this.product.photoURL,
          productPrice: this.product.newPrice ?? this.product.oldPrice ?? 0,
        }
      )
      .subscribe((ok) => {
        this.isAddingToCart.set(false);
        if (ok) {
          this.addedToCart.set(true);
          setTimeout(() => {
            this.addedToCart.set(false);
          }, 1600);
        } else {
          this.addToCartFailed.set(true);
          setTimeout(() => {
            this.addToCartFailed.set(false);
          }, 2000);
        }
      });
  }
}
