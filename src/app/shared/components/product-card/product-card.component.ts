import { Component, Input, Output, EventEmitter, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Product } from '../../../features/products/models/product.model';
import { ProductService, PRODUCT_PLACEHOLDER } from '../../../features/products/services/product.service';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './product-card.component.html',
  styleUrl: './product-card.component.css',
})
export class ProductCardComponent {
  productService = inject(ProductService);

  @Input({ required: true }) product!: Product;
  @Input() isArabic: boolean = true;

  @Output() viewDetails = new EventEmitter<Product>();

  imageFailed = signal<boolean>(false);
  readonly placeholderPath = PRODUCT_PLACEHOLDER.DEFAULT;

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
}
