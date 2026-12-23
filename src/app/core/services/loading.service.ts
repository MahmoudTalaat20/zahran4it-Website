import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpContextToken } from '@angular/common/http';

export const SKIP_GLOBAL_LOADING = new HttpContextToken<boolean>(() => false);

@Injectable({
  providedIn: 'root',
})
export class LoadingService {
  private platformId = inject(PLATFORM_ID);

  private activeRequests = signal<number>(0);
  private isNavigating = signal<boolean>(false);

  readonly isLoading = computed<boolean>(() => {
    if (!isPlatformBrowser(this.platformId)) {
      return false;
    }
    return this.isNavigating() || this.activeRequests() > 0;
  });

  show(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.activeRequests.update((count) => count + 1);
  }

  hide(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.activeRequests.update((count) => Math.max(0, count - 1));
  }

  startNavigation(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.isNavigating.set(true);
  }

  stopNavigation(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.isNavigating.set(false);
  }

  reset(): void {
    this.activeRequests.set(0);
    this.isNavigating.set(false);
  }
}
