import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { CartService } from '../../services/cart.service';
import { CartItem } from '../../models/cart-item.model';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './cart.component.html',
  styleUrl: './cart.component.css',
})
export class CartComponent implements OnInit {
  cartService = inject(CartService);
  authService = inject(AuthService);
  private router = inject(Router);

  isArabic = signal<boolean>(true);
  removingIds = signal<Set<number>>(new Set());
  failedImageIds = signal<Set<number>>(new Set());
  highlightedItemId = signal<number | null>(null);
  toastMessage = signal<string | null>(null);
  toastType = signal<'success' | 'error'>('success');

  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private highlightTimer: ReturnType<typeof setTimeout> | null = null;

  items = this.cartService.items;
  totalCount = this.cartService.totalCount;
  totalPrice = this.cartService.totalPrice;
  isLoading = this.cartService.isLoading;
  hasError = this.cartService.hasError;
  errorMessage = this.cartService.errorMessage;

  whatsappOrderUrl = computed(() => {
    const list = this.items();
    const total = this.totalPrice();
    const lines = list.map((item, idx) => {
      const name = this.cartService.getItemName(item, true);
      const itemTotal = this.cartService.getItemTotal(item);
      return `${idx + 1}. ${name} × ${item.quantity} (${itemTotal} ج.م)`;
    });
    const text = `مرحباً، أود إتمام طلب من سلة المشتريات:\n${lines.join('\n')}\nالإجمالي: ${total} ج.م`;
    return `https://wa.me/201063917687?text=${encodeURIComponent(text)}`;
  });

  ngOnInit(): void {
    this.detectLanguage();
    this.loadCart();
  }

  loadCart(): void {
    if (this.authService.isAuthenticated() && this.cartService.pendingSync()) {
      this.retrySync();
      return;
    }
    this.cartService.getByUserId(true).subscribe();
  }

  retrySync(): void {
    if (!this.authService.validateSession()) return;
    this.cartService.syncGuestCartToServer(this.authService.getCurrentUserId()).subscribe();
  }

  discardPendingSync(): void {
    this.cartService.discardPendingSync();
  }

  incrementQuantity(item: CartItem): void {
    if (this.cartService.isItemUpdating(item.id) || this.isRemoving(item.id)) {
      return;
    }
    const nextQty = (item.quantity || 1) + 1;
    this.updateQuantity(item, nextQty);
  }

  decrementQuantity(item: CartItem): void {
    if (this.cartService.isItemUpdating(item.id) || this.isRemoving(item.id)) {
      return;
    }
    const currentQty = item.quantity || 1;
    if (currentQty <= 1) {
      this.removeItem(item);
      return;
    }
    this.updateQuantity(item, currentQty - 1);
  }

  private updateQuantity(item: CartItem, quantity: number): void {
    this.cartService
      .updateCartItem(item.id, {
        productId: item.productId ?? 0,
        packageId: item.packageId ?? 0,
        quantity,
      })
      .subscribe((ok) => {
        if (ok) {
          this.triggerHighlight(item.id);
          this.showToast(
            this.isArabic() ? 'تم تحديث الكمية بنجاح' : 'Quantity updated',
            'success'
          );
        } else {
          this.showToast(
            this.isArabic() ? 'تعذر تحديث الكمية، حاول مرة أخرى' : 'Failed to update quantity',
            'error'
          );
        }
      });
  }

  removeItem(item: CartItem): void {
    if (this.cartService.isItemUpdating(item.id) || this.isRemoving(item.id)) {
      return;
    }

    this.removingIds.update((set) => {
      const next = new Set(set);
      next.add(item.id);
      return next;
    });

    setTimeout(() => {
      this.cartService.deleteCartItem(item.id).subscribe((ok) => {
        this.removingIds.update((set) => {
          const next = new Set(set);
          next.delete(item.id);
          return next;
        });

        if (ok) {
          this.showToast(
            this.isArabic() ? 'تم حذف العنصر من السلة' : 'Item removed from cart',
            'success'
          );
        } else {
          this.showToast(
            this.isArabic() ? 'تعذر حذف العنصر، حاول مرة أخرى' : 'Failed to remove item',
            'error'
          );
        }
      });
    }, 260);
  }

  isRemoving(id: number): boolean {
    return this.removingIds().has(id);
  }

  hasValidImage(item: CartItem): boolean {
    return this.cartService.hasCustomImage(item) && !this.failedImageIds().has(item.id);
  }

  onImageError(id: number): void {
    this.failedImageIds.update((set) => {
      const next = new Set(set);
      next.add(id);
      return next;
    });
  }

  private triggerHighlight(id: number): void {
    if (this.highlightTimer) {
      clearTimeout(this.highlightTimer);
    }
    this.highlightedItemId.set(id);
    this.highlightTimer = setTimeout(() => {
      this.highlightedItemId.set(null);
    }, 550);
  }

  private showToast(message: string, type: 'success' | 'error'): void {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
    }
    this.toastType.set(type);
    this.toastMessage.set(message);
    this.toastTimer = setTimeout(() => {
      this.toastMessage.set(null);
    }, 2800);
  }

  private detectLanguage(): void {
    if (typeof document !== 'undefined') {
      const lang = document.documentElement.lang?.toLowerCase();
      this.isArabic.set(!lang || !lang.startsWith('en'));
    }
  }

  proceedToCheckout(): void {
    if (this.authService.validateSession()) {
      if (this.cartService.pendingSync() || this.cartService.isSyncing()) {
        this.showToast(this.isArabic() ? 'أكمل مزامنة السلة أولاً' : 'Complete cart synchronization first', 'error');
        return;
      }
      this.router.navigate(['/checkout']);
      return;
    }

    this.showToast(
      this.isArabic()
        ? 'يرجى تسجيل الدخول أو إنشاء حساب أولاً لإتمام الطلب'
        : 'Please login or register first to place your order',
      'error'
    );
    setTimeout(() => {
      this.router.navigate(['/auth/login'], { queryParams: { returnUrl: '/checkout' } });
    }, 900);
  }
}
