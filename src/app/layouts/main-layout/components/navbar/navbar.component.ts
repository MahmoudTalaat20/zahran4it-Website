import { HomeContentService } from '../../../../features/home/services/home-content.service';
import { Component, inject, signal, computed, OnInit, OnDestroy, HostListener } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../../../features/cart/services/cart.service';
import { CatalogEntry, catalogQuery } from '../../../../features/products/models/catalog-directory.model';
import { CatalogDirectoryService } from '../../../../features/products/services/catalog-directory.service';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, FormsModule],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css',
})
export class NavbarComponent implements OnInit, OnDestroy {
  readonly content = inject(HomeContentService);
  private router = inject(Router);
  cartService = inject(CartService);
  authService = inject(AuthService);

  private readonly directory = inject(CatalogDirectoryService);
  private directoryRequest?: Subscription;
  private directoryLoading = false;
  private directoryLoaded = false;
  readonly menuCategories = signal<CatalogEntry[]>([]);
  categoryLink(category: CatalogEntry) { return catalogQuery('categories', category); }

  private loadMenuCategories(): void {
    if (this.directoryLoading || this.directoryLoaded) return;
    this.directoryLoading = true;
    this.directoryRequest = this.directory.getDirectory('categories').subscribe({
      next: result => {
        this.menuCategories.set(result.entries.slice(0, 5));
        this.directoryLoaded = true;
        this.directoryLoading = false;
      },
      error: () => { this.directoryLoading = false; },
    });
  }

  isMobileMenuOpen = signal(false);
  isSearchOpen = signal(false);
  isStoreDropdownOpen = signal(false);
  isCategoriesDropdownOpen = signal(false);
  isUserDropdownOpen = signal(false);
  isMobileStoreOpen = signal(false);
  isMobileCategoriesOpen = signal(false);
  searchQuery = signal('');

  userPhotoUrl = computed<string | null>(() =>
    this.authService.resolvePhotoUrl(this.authService.currentUser()?.photoURL)
  );
  userInitial = computed<string>(() => {
    const name = (this.authService.displayName() || 'Z').trim();
    return name.charAt(0).toUpperCase();
  });

  private storeTimeout: any = null;
  private categoriesTimeout: any = null;

  ngOnInit(): void {
    this.cartService.getByUserId(false).subscribe();
  }

  ngOnDestroy(): void {
    this.clearDropdownTimeouts();
    this.directoryRequest?.unsubscribe();
    this.setBodyScrollLock(false);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isMobileMenuOpen()) {
      this.closeMobileMenu();
    }
    if (this.isUserDropdownOpen()) {
      this.closeUserDropdown();
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (!this.isUserDropdownOpen()) return;
    const target = event.target as HTMLElement | null;
    if (!target?.closest('[data-user-menu]')) {
      this.closeUserDropdown();
    }
  }

  toggleUserDropdown(event: Event): void {
    event.stopPropagation();
    this.isUserDropdownOpen.update((open) => !open);
    if (this.isUserDropdownOpen()) {
      this.isStoreDropdownOpen.set(false);
      this.isCategoriesDropdownOpen.set(false);
    }
  }

  closeUserDropdown(): void {
    this.isUserDropdownOpen.set(false);
  }

  toggleMobileMenu(): void {
    this.isMobileMenuOpen.update((open) => !open);
    if (this.isMobileMenuOpen()) {
      this.isSearchOpen.set(false);
    }
    this.setBodyScrollLock(this.isMobileMenuOpen());
  }

  closeMobileMenu(): void {
    this.isMobileMenuOpen.set(false);
    this.isMobileStoreOpen.set(false);
    this.isMobileCategoriesOpen.set(false);
    this.setBodyScrollLock(false);
  }

  private setBodyScrollLock(locked: boolean): void {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = locked ? 'hidden' : '';
    }
  }

  toggleSearch(): void {
    this.isSearchOpen.update((open) => !open);
    if (this.isSearchOpen()) {
      this.isMobileMenuOpen.set(false);
    }
  }

  closeSearch(): void {
    this.isSearchOpen.set(false);
  }

  toggleStoreDropdown(): void {
    this.clearDropdownTimeouts();
    this.isStoreDropdownOpen.update((open) => !open);
    if (this.isStoreDropdownOpen()) {
      this.isCategoriesDropdownOpen.set(false);
    }
  }

  openStoreDropdown(): void {
    if (this.storeTimeout) {
      clearTimeout(this.storeTimeout);
      this.storeTimeout = null;
    }
    this.isStoreDropdownOpen.set(true);
  }

  closeStoreDropdown(delay: number = 200): void {
    if (this.storeTimeout) {
      clearTimeout(this.storeTimeout);
    }
    if (delay === 0) {
      this.isStoreDropdownOpen.set(false);
      this.storeTimeout = null;
    } else {
      this.storeTimeout = setTimeout(() => {
        this.isStoreDropdownOpen.set(false);
        this.storeTimeout = null;
      }, delay);
    }
  }

  toggleCategoriesDropdown(): void {
    this.clearDropdownTimeouts();
    this.isCategoriesDropdownOpen.update((open) => !open);
    if (this.isCategoriesDropdownOpen()) {
      this.loadMenuCategories();
      this.isStoreDropdownOpen.set(false);
    }
  }

  openCategoriesDropdown(): void {
    if (this.categoriesTimeout) {
      clearTimeout(this.categoriesTimeout);
      this.categoriesTimeout = null;
    }
    this.isCategoriesDropdownOpen.set(true);
    this.loadMenuCategories();
  }

  closeCategoriesDropdown(delay: number = 200): void {
    if (this.categoriesTimeout) {
      clearTimeout(this.categoriesTimeout);
    }
    if (delay === 0) {
      this.isCategoriesDropdownOpen.set(false);
      this.categoriesTimeout = null;
    } else {
      this.categoriesTimeout = setTimeout(() => {
        this.isCategoriesDropdownOpen.set(false);
        this.categoriesTimeout = null;
      }, delay);
    }
  }

  private clearDropdownTimeouts(): void {
    if (this.storeTimeout) {
      clearTimeout(this.storeTimeout);
      this.storeTimeout = null;
    }
    if (this.categoriesTimeout) {
      clearTimeout(this.categoriesTimeout);
      this.categoriesTimeout = null;
    }
  }

  toggleMobileStore(): void {
    this.isMobileStoreOpen.update((open) => !open);
  }

  toggleMobileCategories(): void {
    this.isMobileCategoriesOpen.update((open) => !open);
    if (this.isMobileCategoriesOpen()) this.loadMenuCategories();
  }

  clearSearch(): void {
    this.searchQuery.set('');
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchQuery.set(target.value);
  }

  executeSearch(): void {
    const query = this.searchQuery().trim();
    if (query) {
      this.router.navigate(['/products'], { queryParams: { q: query } });
      this.closeSearch();
      this.closeMobileMenu();
    }
  }

  onSearchKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      this.executeSearch();
    } else if (event.key === 'Escape') {
      this.closeSearch();
      this.closeStoreDropdown();
      this.closeCategoriesDropdown();
    }
  }

  logout(): void {
    this.closeUserDropdown();
    this.authService.logout();
    this.closeMobileMenu();
    this.router.navigate(['/home']);
  }
}
