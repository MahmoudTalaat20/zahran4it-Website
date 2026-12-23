import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { DropdownItem } from '../../core/models/auth.model';
import { CartService } from '../cart/services/cart.service';
import { OrderService } from './services/order.service';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.css',
})
export class CheckoutComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  cartService = inject(CartService);
  private orderService = inject(OrderService);

  governments = signal<DropdownItem[]>([]);
  cities = signal<DropdownItem[]>([]);
  isLoadingCities = signal<boolean>(false);

  isSubmitting = signal<boolean>(false);
  orderSuccess = signal<boolean>(false);
  successMessage = signal<string>('تم استلام طلبك بنجاح! سيتواصل معك فريق المبيعات قريباً.');
  errorMessage = signal<string | null>(null);

  items = this.cartService.items;
  totalCount = this.cartService.totalCount;
  totalPrice = this.cartService.totalPrice;
  isCartLoading = this.cartService.isLoading;

  checkoutForm = this.fb.nonNullable.group({
    phone: ['', [Validators.required, Validators.minLength(8)]],
    clientMobile2: [''],
    governmentId: [0, [Validators.required, Validators.min(1)]],
    cityId: [0, [Validators.required, Validators.min(1)]],
    address: ['', [Validators.required]],
    notes: [''],
  });

  ngOnInit(): void {
    this.cartService.getByUserId(true).subscribe();
    this.authService.getGovernments().subscribe((list) => {
      this.governments.set(list);
    });

    const userMobile = this.authService.currentUser()?.mobile;
    if (userMobile && /^\d{8,}$/.test(userMobile)) {
      this.checkoutForm.patchValue({ phone: userMobile });
    }
  }

  onGovernmentChange(govIdValue: number): void {
    const govId = Number(govIdValue) || 0;
    this.checkoutForm.patchValue({ governmentId: govId, cityId: 0 });
    this.cities.set([]);
    if (!govId) return;

    this.isLoadingCities.set(true);
    this.authService.getCities(govId).subscribe((list) => {
      this.cities.set(list);
      this.isLoadingCities.set(false);
    });
  }

  onSubmitOrder(): void {
    if (this.checkoutForm.invalid || this.isSubmitting() || this.items().length === 0) {
      this.checkoutForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const raw = this.checkoutForm.getRawValue();
    const primaryPhone = raw.phone.trim();

    this.orderService
      .createOrder({
        governmentId: Number(raw.governmentId),
        cityId: Number(raw.cityId),
        phone: primaryPhone,
        clientPhone: primaryPhone,
        clientMobile1: primaryPhone,
        clientMobile2: raw.clientMobile2.trim() || null,
        address: raw.address.trim(),
        notes: raw.notes.trim() || null,
      })
      .subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          this.orderSuccess.set(true);
          if (res?.message) {
            this.successMessage.set(res.message);
          }
        },
        error: (err: Error) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(err.message);
        },
      });
  }
}
