import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, finalize, map, tap } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';
import { CreateUserAddressRequest, UserAddress } from '../models/user-address.model';

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function str(obj: Record<string, unknown>, key: string): string | null {
  const val = obj[key];
  return typeof val === 'string' && val.trim() !== '' && val.trim() !== 'string' ? val.trim() : null;
}

function num(obj: Record<string, unknown>, key: string): number {
  const val = Number(obj[key]);
  return Number.isSafeInteger(val) && val > 0 ? val : 0;
}

function parseAddress(raw: unknown): UserAddress | null {
  const row = record(raw);
  const id = num(row, 'id');
  const governmentId = num(row, 'governmentId');
  const cityId = num(row, 'cityId');
  const address = str(row, 'address') || '';
  if (!id || !address) return null;

  return {
    id,
    userId: num(row, 'userId'),
    governmentId,
    governmentName_Ar: str(row, 'governmentName_Ar') ?? str(row, 'governmentName'),
    governmentName_En: str(row, 'governmentName_En'),
    cityId,
    cityName_Ar: str(row, 'cityName_Ar') ?? str(row, 'citiyName_Ar') ?? str(row, 'cityName'),
    cityName_En: str(row, 'cityName_En'),
    address,
  };
}

@Injectable({
  providedIn: 'root',
})
export class UserAddressService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private platformId = inject(PLATFORM_ID);

  private readonly endpoint = `${environment.apiBase}/api/UsersAddress`;

  readonly addresses = signal<UserAddress[]>([]);
  readonly isLoading = signal<boolean>(false);

  getMyAddresses(): Observable<UserAddress[]> {
    if (!isPlatformBrowser(this.platformId) || !this.authService.isAuthenticated()) {
      this.addresses.set([]);
      return of([]);
    }

    this.isLoading.set(true);
    return this.http.get<unknown>(`${this.endpoint}/GetByUserId`).pipe(
      map((raw) => {
        const root = record(raw);
        const result = root['result'] ?? root['data'] ?? raw;
        const nested = record(result);
        const items = Array.isArray(result) ? result : nested['items'];
        if (!Array.isArray(items)) return [];
        return items
          .map(parseAddress)
          .filter((item): item is UserAddress => item !== null);
      }),
      tap((list) => this.addresses.set(list)),
      catchError((err) => this.handleError(err)),
      finalize(() => this.isLoading.set(false)),
    );
  }

  addAddress(payload: CreateUserAddressRequest): Observable<UserAddress | null> {
    const userId = payload.userId || this.authService.getCurrentUserId() || 0;
    if (!userId) {
      return throwError(() => new Error('تعذر تحديد معرف المستخدم الحالي.'));
    }

    const body = {
      userId,
      governmentId: Number(payload.governmentId),
      cityId: Number(payload.cityId),
      address: payload.address.trim(),
    };

    return this.http.post<unknown>(this.endpoint, body).pipe(
      map((raw) => {
        const root = record(raw);
        return parseAddress(root['result'] ?? root['data'] ?? raw);
      }),
      tap((created) => {
        if (created) {
          this.addresses.update((prev) => [created, ...prev.filter((a) => a.id !== created.id)]);
        }
      }),
      catchError((err) => this.handleError(err)),
    );
  }

  deleteAddress(addressId: number): Observable<void> {
    if (!Number.isSafeInteger(addressId) || addressId <= 0) {
      return throwError(() => new Error('معرّف العنوان غير صالح.'));
    }

    return this.http.delete<unknown>(`${this.endpoint}/${addressId}`).pipe(
      tap(() => {
        this.addresses.update((prev) => prev.filter((item) => item.id !== addressId));
      }),
      map(() => void 0),
      catchError((err) => this.handleError(err)),
    );
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    let message = 'حدث خطأ أثناء معالجة العنوان، يرجى المحاولة مرة أخرى.';
    if (error.status === 401 || error.status === 403) {
      message = 'يرجى تسجيل الدخول للمتابعة.';
    } else if (error.error && typeof error.error === 'object' && 'message' in error.error) {
      const apiMsg = (error.error as { message?: unknown }).message;
      if (typeof apiMsg === 'string' && apiMsg.trim() !== '') {
        message = apiMsg;
      }
    } else if (typeof error.error === 'string' && error.error.trim() !== '') {
      message = error.error;
    } else if (error.status === 0) {
      message = 'تعذر الاتصال بالخادم، تحقق من اتصال الشبكة.';
    }
    return throwError(() => new Error(message));
  }
}
