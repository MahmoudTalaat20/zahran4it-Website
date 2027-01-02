import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { AuthService } from '../../../../core/services/auth.service';
import { DropdownItem } from '../../../../core/models/auth.model';
import { UserAddressService } from '../../services/user-address.service';
import { UserAddress } from '../../models/user-address.model';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
})
export class ProfileComponent implements OnInit {
  authService = inject(AuthService);
  addressService = inject(UserAddressService);
  private fb = inject(FormBuilder);
  private router = inject(Router);

  isLoading = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  isEditingProfile = signal<boolean>(false);
  isSavingProfile = signal<boolean>(false);
  profileError = signal<string | null>(null);
  profileSuccess = signal<string | null>(null);

  governments = signal<DropdownItem[]>([]);
  cities = signal<DropdownItem[]>([]);
  isLoadingCities = signal<boolean>(false);
  isAddressFormOpen = signal<boolean>(false);
  isSavingAddress = signal<boolean>(false);
  deletingAddressId = signal<number | null>(null);
  confirmDeleteAddressId = signal<number | null>(null);
  addressError = signal<string | null>(null);
  addressSuccess = signal<string | null>(null);

  isPhotoUpdating = signal<boolean>(false);
  photoError = signal<string | null>(null);
  photoSuccess = signal<string | null>(null);
  photoLoadFailed = signal<boolean>(false);

  profilePhotoUrl = computed<string | null>(() => {
    if (this.photoLoadFailed()) return null;
    return this.authService.resolvePhotoUrl(this.authService.currentUser()?.photoURL);
  });

  validMobile = computed<string | null>(() =>
    this.authService.sanitizePhoneNumber(this.authService.currentUser()?.mobile) ?? null
  );

  profileForm = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    mobile: ['', [Validators.required, Validators.pattern(/^01[0125]\d{8}$/)]],
  });

  addressForm = this.fb.nonNullable.group({
    governmentId: [0, [Validators.required, Validators.min(1)]],
    cityId: [{ value: 0, disabled: true }, [Validators.required, Validators.min(1)]],
    address: ['', [Validators.required, Validators.minLength(5)]],
  });

  changePasswordForm = this.fb.nonNullable.group({
    oldPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(6)]],
    confirmPass: ['', [Validators.required, Validators.minLength(6)]],
  });

  ngOnInit(): void {
    this.authService.fetchUserProfile().subscribe((user) => {
      if (user) {
        this.syncProfileForm();
      }
    });
    this.syncProfileForm();
    this.authService.getGovernments().subscribe((list) => this.governments.set(list));
    this.loadAddresses();
  }

  private syncProfileForm(): void {
    const user = this.authService.currentUser();
    this.profileForm.patchValue({
      fullName: user?.fullName || '',
      email: user?.email || '',
      mobile: this.validMobile() || '',
    });
  }

  startEditProfile(): void {
    this.syncProfileForm();
    this.profileError.set(null);
    this.profileSuccess.set(null);
    this.isEditingProfile.set(true);
  }

  cancelEditProfile(): void {
    this.isEditingProfile.set(false);
    this.profileError.set(null);
    this.syncProfileForm();
  }

  onSaveProfile(): void {
    if (this.profileForm.invalid || this.isSavingProfile()) {
      this.profileForm.markAllAsTouched();
      return;
    }

    const raw = this.profileForm.getRawValue();
    this.isSavingProfile.set(true);
    this.profileError.set(null);
    this.profileSuccess.set(null);

    this.authService
      .updateUserProfile({
        fullName: raw.fullName,
        email: raw.email,
        mobile: raw.mobile,
      })
      .pipe(finalize(() => this.isSavingProfile.set(false)))
      .subscribe({
        next: (res) => {
          this.isEditingProfile.set(false);
          this.profileSuccess.set(res?.message || 'تم تحديث بياناتك الشخصية بنجاح.');
        },
        error: (err: Error) => {
          this.profileError.set(err.message);
        },
      });
  }

  loadAddresses(): void {
    this.addressError.set(null);
    this.addressService.getMyAddresses().subscribe({
      error: (err: Error) => this.addressError.set(err.message),
    });
  }

  toggleAddressForm(): void {
    const next = !this.isAddressFormOpen();
    this.isAddressFormOpen.set(next);
    this.addressError.set(null);
    this.addressSuccess.set(null);
    if (next) {
      this.addressForm.reset({ governmentId: 0, cityId: 0, address: '' });
      this.addressForm.controls.cityId.disable();
      this.cities.set([]);
    }
  }

  onGovernmentChange(): void {
    const govId = Number(this.addressForm.controls.governmentId.value);
    const cityControl = this.addressForm.controls.cityId;
    cityControl.reset(0);
    cityControl.disable();
    this.cities.set([]);

    if (!govId || govId <= 0) return;

    this.isLoadingCities.set(true);
    this.authService
      .getCities(govId)
      .pipe(finalize(() => this.isLoadingCities.set(false)))
      .subscribe({
        next: (list) => {
          this.cities.set(list);
          if (list.length > 0) {
            cityControl.enable();
          }
        },
        error: () => this.cities.set([]),
      });
  }

  onAddAddress(): void {
    if (this.addressForm.invalid || this.isSavingAddress()) {
      this.addressForm.markAllAsTouched();
      return;
    }

    const raw = this.addressForm.getRawValue();
    this.isSavingAddress.set(true);
    this.addressError.set(null);
    this.addressSuccess.set(null);

    this.addressService
      .addAddress({
        governmentId: Number(raw.governmentId),
        cityId: Number(raw.cityId),
        address: raw.address,
      })
      .pipe(finalize(() => this.isSavingAddress.set(false)))
      .subscribe({
        next: () => {
          this.isAddressFormOpen.set(false);
          this.addressForm.reset({ governmentId: 0, cityId: 0, address: '' });
          this.addressForm.controls.cityId.disable();
          this.addressSuccess.set('تمت إضافة العنوان بنجاح.');
          this.loadAddresses();
        },
        error: (err: Error) => {
          this.addressError.set(err.message);
        },
      });
  }

  askDeleteAddress(id: number): void {
    this.confirmDeleteAddressId.set(id);
    this.addressError.set(null);
  }

  cancelDeleteAddress(): void {
    this.confirmDeleteAddressId.set(null);
  }

  confirmDeleteAddress(id: number): void {
    if (this.deletingAddressId()) return;
    this.deletingAddressId.set(id);
    this.addressError.set(null);
    this.addressSuccess.set(null);

    this.addressService
      .deleteAddress(id)
      .pipe(finalize(() => this.deletingAddressId.set(null)))
      .subscribe({
        next: () => {
          this.confirmDeleteAddressId.set(null);
          this.addressSuccess.set('تم حذف العنوان بنجاح.');
        },
        error: (err: Error) => {
          this.addressError.set(err.message);
        },
      });
  }

  addressGovName(addr: UserAddress): string {
    return (
      addr.governmentName_Ar ||
      this.governments().find((g) => g.id === addr.governmentId)?.name ||
      `محافظة #${addr.governmentId}`
    );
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
