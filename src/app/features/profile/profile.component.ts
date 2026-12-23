import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { OrderService } from '../checkout/services/order.service';
import { OrderSummary } from '../checkout/models/order.model';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
})
export class ProfileComponent implements OnInit {
  authService = inject(AuthService);
  private orderService = inject(OrderService);
  private fb = inject(FormBuilder);
  private router = inject(Router);

  isLoading = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  orders = signal<OrderSummary[]>([]);
  isOrdersLoading = signal<boolean>(true);

  changePasswordForm = this.fb.nonNullable.group({
    oldPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(6)]],
    confirmPass: ['', [Validators.required, Validators.minLength(6)]],
  });

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    this.isOrdersLoading.set(true);
    this.orderService.getMyOrders().subscribe((list) => {
      this.orders.set(list);
      this.isOrdersLoading.set(false);
    });
  }

  onChangePassword(): void {
    if (this.changePasswordForm.invalid || this.isLoading()) {
      this.changePasswordForm.markAllAsTouched();
      return;
    }

    const { oldPassword, newPassword, confirmPass } = this.changePasswordForm.getRawValue();
    if (newPassword !== confirmPass) {
      this.errorMessage.set('كلمتا المرور الجديدتان غير متطابقتين.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    this.authService.changePassword({ oldPassword, newPassword, confirmPass }).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.changePasswordForm.reset();
        this.successMessage.set(res?.message || 'تم تغيير كلمة المرور بنجاح.');
      },
      error: (err: Error) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.message);
      },
    });
  }

  onLogout(): void {
    this.authService.logout();
    this.router.navigate(['/home']);
  }
}
