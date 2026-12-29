import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
})
export class ProfileComponent implements OnInit {
  authService = inject(AuthService);
  private fb = inject(FormBuilder);
  private router = inject(Router);

  isLoading = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  isPhotoUpdating = signal<boolean>(false);
  photoError = signal<string | null>(null);
  photoSuccess = signal<string | null>(null);
  photoLoadFailed = signal<boolean>(false);

  profilePhotoUrl = computed<string | null>(() => {
    if (this.photoLoadFailed()) return null;
    return this.authService.resolvePhotoUrl(this.authService.currentUser()?.photoURL);
  });

  changePasswordForm = this.fb.nonNullable.group({
    oldPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(6)]],
    confirmPass: ['', [Validators.required, Validators.minLength(6)]],
  });

  ngOnInit(): void {
    this.authService.fetchUserProfile().subscribe();
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    // Reset input so re-selecting the same file still fires change
    input.value = '';

    if (!file.type.startsWith('image/')) {
      this.photoError.set('يرجى اختيار ملف صورة صالح (JPG, PNG, WEBP).');
      this.photoSuccess.set(null);
      return;
    }

    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      this.photoError.set('حجم الصورة يجب ألا يتجاوز 5 ميجابايت.');
      this.photoSuccess.set(null);
      return;
    }

    this.photoError.set(null);
    this.photoSuccess.set(null);
    this.isPhotoUpdating.set(true);

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64String = result.includes(',') ? result.split(',')[1] : result;
      if (!base64String) {
        this.isPhotoUpdating.set(false);
        this.photoError.set('تعذر قراءة ملف الصورة، حاول مرة أخرى.');
        return;
      }

      this.authService.updateUserPhoto(base64String, file.name).subscribe({
        next: (res) => {
          this.isPhotoUpdating.set(false);
          this.photoLoadFailed.set(false);
          this.photoSuccess.set(res?.message || 'تم تحديث الصورة الشخصية بنجاح.');
        },
        error: (err: Error) => {
          this.isPhotoUpdating.set(false);
          this.photoError.set(err.message);
        },
      });
    };
    reader.onerror = () => {
      this.isPhotoUpdating.set(false);
      this.photoError.set('حدث خطأ أثناء قراءة الصورة.');
    };
    reader.readAsDataURL(file);
  }

  onRemovePhoto(): void {
    if (this.isPhotoUpdating()) return;
    this.isPhotoUpdating.set(true);
    this.photoError.set(null);
    this.photoSuccess.set(null);

    this.authService.deleteUserPhoto().subscribe({
      next: (res) => {
        this.isPhotoUpdating.set(false);
        this.photoLoadFailed.set(false);
        this.photoSuccess.set(res?.message || 'تم حذف الصورة الشخصية.');
      },
      error: (err: Error) => {
        this.isPhotoUpdating.set(false);
        this.photoError.set(err.message);
      },
    });
  }

  onPhotoError(): void {
    this.photoLoadFailed.set(true);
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
