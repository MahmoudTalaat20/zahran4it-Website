import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../../../features/cart/services/cart.service';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, FormsModule],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css',
})
export class NavbarComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  cartService = inject(CartService);
  authService = inject(AuthService);

  isMobileMenuOpen = signal(false);
  isSearchOpen = signal(false);
  isStoreDropdownOpen = signal(false);
  isCategoriesDropdownOpen = signal(false);
  isMobileStoreOpen = signal(false);
  isMobileCategoriesOpen = signal(false);
  searchQuery = signal('');

  private storeTimeout: any = null;
  private categoriesTimeout: any = null;

  ngOnInit(): void {
    this.cartService.getByUserId(false).subscribe();
  }

  ngOnDestroy(): void {
    this.clearDropdownTimeouts();
  }

  toggleMobileMenu(): void {
    this.isMobileMenuOpen.update((open) => !open);
    if (this.isMobileMenuOpen()) {
      this.isSearchOpen.set(false);
    }
  }

  closeMobileMenu(): void {
    this.isMobileMenuOpen.set(false);
    this.isMobileStoreOpen.set(false);
    this.isMobileCategoriesOpen.set(false);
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
      this.isStoreDropdownOpen.set(false);
    }
  }

  openCategoriesDropdown(): void {
    if (this.categoriesTimeout) {
      clearTimeout(this.categoriesTimeout);
      this.categoriesTimeout = null;
    }
    this.isCategoriesDropdownOpen.set(true);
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
    this.authService.logout();
    this.closeMobileMenu();
    this.router.navigate(['/home']);
  }
}
