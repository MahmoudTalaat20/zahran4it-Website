import type { AuthMode } from '../../models/auth.model';
import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs/operators';
import { AuthService } from '../../../../core/services/auth.service';
import { DropdownItem, RegisterRequest } from '../../../../core/models/auth.model';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './auth.component.html',
  styleUrl: './auth.component.css',
})
export class AuthComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  mode = signal<AuthMode>('login');
  registerStep = signal<'form' | 'otp'>('form');
  forgotStep = signal<'email' | 'reset'>('email');

  isLoading = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);
  showLoginPassword = signal<boolean>(false);
  showRegisterPassword = signal<boolean>(false);

  governments = signal<DropdownItem[]>([]);
  cities = signal<DropdownItem[]>([]);
  isLoadingCities = signal<boolean>(false);
  pendingEmail = signal<string>('');
  resendCooldown = signal<number>(0);
  otpVerified = signal<boolean>(false);
  checkoutNotice = signal<boolean>(false);
  demoNotice = signal<boolean>(false);

  private pendingRegisterData: RegisterRequest | null = null;
  private returnUrl = '/home';
  private resendTimer: ReturnType<typeof setInterval> | null = null;

  loginForm = this.fb.nonNullable.group({
    mobile: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [Validators.required, Validators.minLength(4)]],
  });

  registerForm = this.fb.nonNullable.group({
    fullName: ['', [Validators.required]],
    username: [
      '',
      [
        Validators.required,
        Validators.pattern(/^(?=.{6,20}$)(?![0-9]+$)(?!.*@)[a-zA-Z0-9._]+$/),
      ],
    ],
    mobile: ['', [Validators.required, Validators.minLength(8)]],
    mobile2: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    governmentId: [0, [Validators.required, Validators.min(1)]],
    cityId: [0, [Validators.required, Validators.min(1)]],
    address: ['', [Validators.required]],
  });

  otpForm = this.fb.nonNullable.group({
    otp: ['', [Validators.required, Validators.minLength(4)]],
  });

  forgotEmailForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  forgotResetForm = this.fb.nonNullable.group({
    otp: ['', [Validators.required, Validators.minLength(4)]],
    newPassword: ['', [Validators.required, Validators.minLength(6)]],
    confirmPass: ['', [Validators.required, Validators.minLength(6)]],
  });

  ngOnInit(): void {
    const routeMode = this.route.snapshot.data['mode'] as AuthMode | undefined;
    if (routeMode) {
      this.mode.set(routeMode);
    }

    const qReturn = this.route.snapshot.queryParamMap.get('returnUrl');
    if (qReturn && /^\/(?![\/\\])/.test(qReturn) && !/[\r\n\\]/.test(qReturn)) {
      this.returnUrl = qReturn;
      if (qReturn.includes('checkout')) {
        this.checkoutNotice.set(true);
      } else if (qReturn.includes('demo-request')) {
        this.demoNotice.set(true);
      }
    }

    if (this.authService.isAuthenticated()) {
      this.router.navigateByUrl(this.authService.isAdmin() ? '/admin' : this.returnUrl);
      return;
    }

    this.loadGovernments();
  }

  switchMode(nextMode: AuthMode): void {
    this.mode.set(nextMode);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    if (nextMode === 'register') {
      this.registerStep.set('form');
      this.otpVerified.set(false);
      this.otpForm.reset();
    } else if (nextMode === 'forgot') {
      this.forgotStep.set('email');
      this.forgotResetForm.reset();
    }
  }

  loadGovernments(): void {
    this.authService.getGovernments().subscribe((list) => {
      this.governments.set(list);
    });
  }

  onGovernmentChange(govIdValue: number): void {
    const govId = Number(govIdValue) || 0;
    this.registerForm.patchValue({ governmentId: govId, cityId: 0 });
    this.cities.set([]);
    if (!govId) return;

    this.isLoadingCities.set(true);
    this.authService.getCities(govId).subscribe((list) => {
      this.cities.set(list);
      this.isLoadingCities.set(false);
    });
  }

  onLoginSubmit(): void {
    if (this.loginForm.invalid || this.isLoading()) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const { mobile, password } = this.loginForm.getRawValue();
    this.authService.login({ mobile, password }).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        if (this.authService.isAuthenticated()) {
          this.router.navigateByUrl(this.authService.isAdmin() ? '/admin' : this.returnUrl);
        } else {
          this.errorMessage.set(
            res?.message || 'لم يتم استلام رمز الدخول من الخادم، يرجى المحاولة مرة أخرى.'
          );
        }
      },
      error: (err: Error) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.message);
      },
    });
  }

  onRegisterStep1Submit(): void {
    if (this.registerForm.invalid || this.isLoading()) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const raw = this.registerForm.getRawValue();

    this.authService.isUsernameExist(raw.username).subscribe({
      next: (checkRes) => {
        if (checkRes?.data === true) {
          this.isLoading.set(false);
          this.errorMessage.set(checkRes.message || 'اسم المستخدم مسجل بالفعل، اختر اسماً آخر.');
          return;
        }

        const registerPayload: RegisterRequest = {
          fullName: raw.fullName.trim(),
          mobile: raw.mobile.trim(),
          mobile2: raw.mobile2.trim() || null,
          password: raw.password,
          username: raw.username.trim(),
          email: raw.email.trim(),
          defaultLang: 'ar',
          photoURL: '',
          governmentId: Number(raw.governmentId),
          cityId: Number(raw.cityId),
          address: raw.address.trim(),
        };

        this.authService
          .sendOtp({
            email: registerPayload.email,
            isForRegister: true,
          })
          .subscribe({
            next: (otpRes) => {
              this.isLoading.set(false);
              this.pendingRegisterData = registerPayload;
              this.pendingEmail.set(registerPayload.email);
              this.otpVerified.set(false);
              this.otpForm.reset();
              this.registerStep.set('otp');
              this.startResendCooldown();
              this.successMessage.set(
                otpRes?.message || 'تم إرسال رمز التحقق إلى بريدك الإلكتروني.'
              );
            },
            error: (err: Error) => {
              this.isLoading.set(false);
              this.errorMessage.set(err.message);
            },
          });
      },
      error: (err: Error) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.message);
      },
    });
  }

  onVerifyRegisterOtp(): void {
    if (this.otpForm.invalid || !this.pendingRegisterData || this.isLoading()) {
      this.otpForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const rawOtp = this.otpForm.getRawValue().otp;
    const otp = this.normalizeOtp(rawOtp);
    const registerPayload = this.pendingRegisterData;

    const register$ = this.otpVerified()
      ? this.authService.register(registerPayload)
      : this.authService
          .validateOtp({
            email: registerPayload.email,
            otp,
          })
          .pipe(
            switchMap(() => {
              this.otpVerified.set(true);
              return this.authService.register(registerPayload);
            })
          );

    register$.subscribe({
      next: (regRes) => {
        this.isLoading.set(false);
        this.pendingRegisterData = null;
        this.otpVerified.set(false);
        this.otpForm.reset();
        if (this.authService.isAuthenticated()) {
          this.router.navigateByUrl(this.authService.isAdmin() ? '/admin' : this.returnUrl);
          return;
        }
        this.loginForm.patchValue({ mobile: registerPayload.username, password: '' });
        this.mode.set('login');
        this.registerStep.set('form');
        this.successMessage.set(
          regRes?.message || 'تم إنشاء الحساب بنجاح! يمكنك الآن تسجيل الدخول.'
        );
      },
      error: (err: Error) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.message);
      },
    });
  }

  resendRegisterOtp(): void {
    if (!this.pendingRegisterData || this.isLoading() || this.resendCooldown() > 0) return;
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.authService
      .sendOtp({
        email: this.pendingRegisterData.email,
        isForRegister: true,
      })
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          this.otpVerified.set(false);
          this.otpForm.reset();
          this.startResendCooldown();
          this.successMessage.set(res?.message || 'تم إعادة إرسال أحدث رمز تحقق إلى بريدك.');
        },
        error: (err: Error) => {
          this.isLoading.set(false);
          this.errorMessage.set(err.message);
        },
      });
  }

  private normalizeOtp(value: string): string {
    const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
    return value
      .replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)))
      .replace(/\s+/g, '')
      .trim();
  }

  private startResendCooldown(): void {
    if (this.resendTimer) {
      clearInterval(this.resendTimer);
    }
    this.resendCooldown.set(30);
    this.resendTimer = setInterval(() => {
      const current = this.resendCooldown();
      if (current <= 1) {
        this.resendCooldown.set(0);
        if (this.resendTimer) {
          clearInterval(this.resendTimer);
          this.resendTimer = null;
        }
      } else {
        this.resendCooldown.set(current - 1);
      }
    }, 1000);
  }

  onForgotSendOtp(): void {
    if (this.forgotEmailForm.invalid || this.isLoading()) {
      this.forgotEmailForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const { email } = this.forgotEmailForm.getRawValue();
    this.authService.sendOtp({ email, isForRegister: false }).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.pendingEmail.set(email.trim());
        this.forgotResetForm.reset();
        this.forgotStep.set('reset');
        this.startResendCooldown();
        this.successMessage.set(res?.message || 'تم إرسال رمز التحقق إلى بريدك الإلكتروني.');
      },
      error: (err: Error) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.message);
      },
    });
  }

  resendForgotOtp(): void {
    const email = this.forgotEmailForm.getRawValue().email.trim();
    if (!email || this.isLoading() || this.resendCooldown() > 0) return;

    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.authService.sendOtp({ email, isForRegister: false }).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.startResendCooldown();
        this.successMessage.set(res?.message || 'تم إعادة إرسال رمز التحقق إلى بريدك الإلكتروني.');
      },
      error: (err: Error) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.message);
      },
    });
  }

  onForgotResetSubmit(): void {
    if (this.forgotResetForm.invalid || this.isLoading()) {
      this.forgotResetForm.markAllAsTouched();
      return;
    }

    const { otp: rawOtp, newPassword, confirmPass } = this.forgotResetForm.getRawValue();
    if (newPassword !== confirmPass) {
      this.errorMessage.set('كلمتا المرور غير متطابقتين.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const email = this.forgotEmailForm.getRawValue().email.trim();
    const otp = this.normalizeOtp(rawOtp);
    this.authService
      .forgetPassword({
        email,
        otp,
        newPassword,
        confirmPass,
      })
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          this.forgotResetForm.reset();
          this.forgotStep.set('email');
          this.mode.set('login');
          this.successMessage.set(
            res?.message || 'تم تغيير كلمة المرور بنجاح! يمكنك تسجيل الدخول الآن.'
          );
        },
        error: (err: Error) => {
          this.isLoading.set(false);
          this.errorMessage.set(err.message);
        },
      });
  }
}
