import { Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, finalize, of, Subject, switchMap, timeout } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { DropdownItem } from '../../../../core/models/auth.model';
import { CartService } from '../../../cart/services/cart.service';
import { OrderService } from '../../services/order.service';
import { UserAddressService } from '../../../profile/services/user-address.service';
import { UserAddress } from '../../../profile/models/user-address.model';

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
  private addressService = inject(UserAddressService);

  savedAddresses = this.addressService.addresses;
  loadingAddresses = this.addressService.isLoading;
  selectedAddressId = signal<number | 'custom'>('custom');
  private pendingCityId: number | null = null;

  governments = signal<DropdownItem[]>([]);
  cities = signal<DropdownItem[]>([]);
  isLoadingCities = signal<boolean>(false);

  isSubmitting = signal<boolean>(false);
  orderSuccess = signal<boolean>(false);
  successMessage = signal('');
  readonly methodLabels: Record<string, string> = {
    'Credit Cards': 'بطاقات الائتمان',
    'Debit Cards': 'بطاقات الخصم المباشر',
    'Cash': 'الدفع النقدي',
    'Online payment platforms': 'منصات الدفع الإلكتروني',
  };
  methods = signal<DropdownItem[]>([]);
  loadingMethods = signal(false);

  loadMethods(): void {
    if (this.loadingMethods() || this.isSubmitting()) return;
    this.loadingMethods.set(true);
    this.orderService.paymentMethods().pipe(finalize(() => this.loadingMethods.set(false))).subscribe({
      next: rows => this.methods.set(rows),
      error: () => this.methods.set([]),
    });
  }
  errorMessage = signal<string | null>(null);

  items = this.cartService.items;
  totalCount = this.cartService.totalCount;
  totalPrice = this.cartService.totalPrice;
  isCartLoading = this.cartService.isLoading;

  checkoutForm = this.fb.nonNullable.group({
    clientPhone: ['', Validators.required],
    paymentMethodId: [0, Validators.min(1)],
    deliveryDate: ['', Validators.required],
    governmentId: [0, [Validators.required, Validators.min(1)]],
    cityId: [{ value: 0, disabled: true }, [Validators.required, Validators.min(1)]],
    address: ['', [Validators.required]],
    notes: [''],
  });

  ngOnInit(): void {
    if (this.cartService.pendingSync()) {
      this.cartService.syncGuestCartToServer(this.authService.getCurrentUserId()).subscribe();
    } else {
      this.cartService.getByUserId(true).subscribe();
    }
    this.authService.getGovernments().subscribe((list) => {
      this.governments.set(list);
    });

    this.loadPhones();
    this.loadMethods();
    this.loadSavedAddresses();
  }

  loadSavedAddresses(): void {
    this.addressService.getMyAddresses().subscribe({
      next: (list) => {
        if (list.length > 0 && this.selectedAddressId() === 'custom' && !this.checkoutForm.controls.address.value) {
          this.selectSavedAddress(list[0]);
        }
      },
      error: () => {},
    });
  }

  selectSavedAddress(addr: UserAddress): void {
    this.selectedAddressId.set(addr.id);
    const { governmentId, cityId, address } = this.checkoutForm.controls;
    address.setValue(addr.address);
    this.pendingCityId = addr.cityId;

    if (governmentId.value === addr.governmentId && this.cities().some((c) => c.id === addr.cityId)) {
      cityId.enable({ emitEvent: false });
      cityId.setValue(addr.cityId, { emitEvent: false });
      this.pendingCityId = null;
      return;
    }

    if (governmentId.value === addr.governmentId) {
      this.cityRequests.next(addr.governmentId);
    } else {
      governmentId.setValue(addr.governmentId);
    }
  }

  useCustomAddress(): void {
    this.selectedAddressId.set('custom');
    this.pendingCityId = null;
    this.checkoutForm.patchValue({ governmentId: 0, address: '' });
    this.checkoutForm.controls.cityId.reset({ value: 0, disabled: true }, { emitEvent: false });
  }

  addressGovName(addr: UserAddress): string {
    return (
      addr.governmentName_Ar ||
      this.governments().find((g) => g.id === addr.governmentId)?.name ||
      `محافظة #${addr.governmentId}`
    );
  }

  phones = signal<string[]>([]);
  loadingPhones = signal(false);
  listError = signal('');
  phoneError = signal('');
  busy = signal(false);
  sentTo = signal('');
  otp = signal('');
  pendingPhone = '';
  newPhone = this.fb.nonNullable.control('', Validators.pattern(/^01[0125]\d{8}$/));

  loadPhones(): void {
    if (this.loadingPhones()) return;
    this.loadingPhones.set(true);
    this.listError.set('');
    this.orderService.verifiedNumbers().pipe(finalize(() => this.loadingPhones.set(false))).subscribe({
      next: phones => {
        this.phones.set(phones);
        const control = this.checkoutForm.controls.clientPhone;
        const preferred = this.pendingPhone || control.value || this.authService.currentUser()?.mobile;
        if (this.pendingPhone && !phones.includes(this.pendingPhone)) {
          control.setValue('');
          this.listError.set('لم يظهر الرقم الجديد في القائمة بعد. أعد تحميل الأرقام.');
          return;
        }
        this.pendingPhone = '';
        control.setValue(preferred && phones.includes(preferred) ? preferred : phones[0] || '');
      },
      error: err => this.listError.set(err.message),
    });
  }

  openPhone(dialog: HTMLDialogElement): void {
    this.sentTo.set('');
    this.otp.set('');
    this.newPhone.reset();
    this.phoneError.set('');
    dialog.showModal();
  }

  submitPhone(dialog: HTMLDialogElement): void {
    if (this.busy()) return;
    const checking = !!this.sentTo();
    const phone = this.sentTo() || this.newPhone.value;
    if (checking ? this.otp().length !== 6 : !phone || this.newPhone.invalid) {
      this.phoneError.set(checking ? 'أدخل الرمز المكوّن من ٦ أرقام.' : 'أدخل رقم موبايل مصري صحيحًا.');
      return;
    }
    this.phoneError.set('');
    this.busy.set(true);
    this.orderService.verifyPhone(phone, checking ? this.otp() : undefined)
      .pipe(finalize(() => this.busy.set(false))).subscribe({
        next: () => {
          if (!checking) {
            this.sentTo.set(phone);
            setTimeout(() => dialog.querySelector<HTMLInputElement>('[autocomplete="one-time-code"]')?.focus());
            return;
          }
          dialog.close();
          this.pendingPhone = phone;
          this.checkoutForm.controls.clientPhone.setValue('');
          this.loadPhones();
        },
        error: err => this.phoneError.set(err.message),
      });
  }

  updateOtp(input: HTMLInputElement): void {
    input.value = input.value.replace(/\D/g, '').slice(0, 6);
    this.otp.set(input.value);
  }

  private readonly cityRequests = new Subject<number>();
  cityError = signal(false);
  orderUncertain = this.orderService.orderUncertain;

  constructor() {
    const { governmentId, cityId } = this.checkoutForm.controls;
    this.cityRequests.pipe(
      switchMap(id => {
        cityId.reset({ value: 0, disabled: true }, { emitEvent: false });
        this.cities.set([]);
        this.cityError.set(false);
        if (!id) return of(null);

        this.isLoadingCities.set(true);
        return this.authService.getCities(id).pipe(
          timeout(15000),
          catchError(() => of([] as DropdownItem[])),
          finalize(() => this.isLoadingCities.set(false)),
        );
      }),
      takeUntilDestroyed(),
    ).subscribe(list => {
      if (!list) return;
      this.cities.set(list);
      this.cityError.set(!list.length);
      if (list.length) {
        cityId.enable({ emitEvent: false });
        if (this.pendingCityId && list.some(c => c.id === this.pendingCityId)) {
          cityId.setValue(this.pendingCityId, { emitEvent: false });
        }
      }
      this.pendingCityId = null;
    });

    governmentId.valueChanges.pipe(distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(id => this.cityRequests.next(id));
  }

  retryCities(): void {
    if (this.cityError() && !this.isLoadingCities()) {
      this.cityRequests.next(this.checkoutForm.controls.governmentId.value);
    }
  }

  onSubmitOrder(): void {
    if (this.cartService.pendingSync() || this.cartService.isSyncing()) {
      this.errorMessage.set('يرجى العودة إلى السلة وإكمال مزامنتها قبل إتمام الطلب.');
      return;
    }
    if (this.orderSuccess() || this.orderUncertain() || this.isCartLoading() ||
        this.isLoadingCities() || this.checkoutForm.controls.cityId.disabled ||
        !this.cities().some(city => city.id === this.checkoutForm.controls.cityId.value)) return;
    if (this.loadingMethods() || !this.methods().some(m => m.id === this.checkoutForm.controls.paymentMethodId.value) ||
        this.loadingPhones() || !this.phones().includes(this.checkoutForm.controls.clientPhone.value) ||
        this.checkoutForm.invalid || this.isSubmitting() || this.items().length === 0) {
      this.checkoutForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const raw = this.checkoutForm.getRawValue();


    this.orderService
      .createOrder({
        governmentId: Number(raw.governmentId),
        cityId: Number(raw.cityId),
        clientPhone: raw.clientPhone,
        deliveryDate: new Date(raw.deliveryDate).toISOString(),
        address: raw.address.trim(),
        notes: raw.notes.trim(),
      }, raw.paymentMethodId)
      .subscribe({
        next: id => {
          this.isSubmitting.set(false);
          this.orderSuccess.set(true);
          this.successMessage.set('الطلب رقم ' + id + ' قيد الانتظار. تم تسجيل طريقة الدفع فقط، ولم يتم تأكيد التحصيل.');
        },
        error: (err: Error) => {
          this.isSubmitting.set(false);
          if (!this.orderUncertain()) this.errorMessage.set(err.message);
        },
      });
  }
}
