import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, FormsModule],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css',
})
export class NavbarComponent {
  private router = inject(Router);

  isMobileMenuOpen = signal(false);
  isSearchOpen = signal(false);
  isStoreDropdownOpen = signal(false);
  isCategoriesDropdownOpen = signal(false);
  isMobileStoreOpen = signal(false);
  isMobileCategoriesOpen = signal(false);
  searchQuery = signal('');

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
    this.isStoreDropdownOpen.update((open) => !open);
    if (this.isStoreDropdownOpen()) {
      this.isCategoriesDropdownOpen.set(false);
    }
  }

  openStoreDropdown(): void {
    this.isStoreDropdownOpen.set(true);
  }

  closeStoreDropdown(): void {
    this.isStoreDropdownOpen.set(false);
  }

  toggleCategoriesDropdown(): void {
    this.isCategoriesDropdownOpen.update((open) => !open);
    if (this.isCategoriesDropdownOpen()) {
      this.isStoreDropdownOpen.set(false);
    }
  }

  openCategoriesDropdown(): void {
    this.isCategoriesDropdownOpen.set(true);
  }

  closeCategoriesDropdown(): void {
    this.isCategoriesDropdownOpen.set(false);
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
}
