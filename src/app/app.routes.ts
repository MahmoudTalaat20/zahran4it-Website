import { permissionGuard } from './features/admin/services/admin-access.service';
import { Routes } from '@angular/router';
import { MainLayoutComponent } from './layouts/main-layout/main-layout.component';
import { AuthLayoutComponent } from './layouts/auth-layout/auth-layout.component';
import { adminGuard, authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'admin',
    canActivateChild: [permissionGuard],
    // Keep the shell and its list filters alive while viewing a single order.
    children: [
      {
        path: 'demo-requests',
        canActivate: [authGuard, adminGuard],
        loadComponent: () => import('./features/admin/components/demo-requests/demo-requests.component').then(m => m.DemoRequestsComponent),
        children: [{
          path: ':id',
          canActivate: [authGuard, adminGuard],
          loadComponent: () => import('./features/admin/components/demo-request-details/demo-request-details.component').then(m => m.DemoRequestDetailsComponent),
        }],
      },
      {
        path: 'contact-messages',
        canActivate: [authGuard, adminGuard],
        loadComponent: () => import('./features/admin/components/contact-messages/contact-messages.component').then(m => m.ContactMessagesComponent),
        children: [{
          path: ':id',
          canActivate: [authGuard, adminGuard],
          loadComponent: () => import('./features/admin/components/contact-message-details/contact-message-details.component').then(m => m.ContactMessageDetailsComponent),
        }],
      },
      {
        path: 'categories',
        canActivate: [authGuard, adminGuard],
        children: [
          { path: '', pathMatch: 'full', loadComponent: () => import('./features/admin/components/categories/categories.component').then(m => m.AdminCategoriesComponent) },
          { path: 'new', data: { mode: 'new' }, loadComponent: () => import('./features/admin/components/categories/categories.component').then(m => m.AdminCategoriesComponent) },
          { path: ':categoryId/edit', data: { mode: 'edit' }, loadComponent: () => import('./features/admin/components/categories/categories.component').then(m => m.AdminCategoriesComponent) },
          { path: ':categoryId/products/new', data: { mode: 'new' }, loadComponent: () => import('./features/admin/components/category-products/category-products.component').then(m => m.CategoryProductsComponent) },
          { path: ':categoryId/products/:productId/edit', data: { mode: 'edit' }, loadComponent: () => import('./features/admin/components/category-products/category-products.component').then(m => m.CategoryProductsComponent) },
          { path: ':categoryId/products', loadComponent: () => import('./features/admin/components/category-products/category-products.component').then(m => m.CategoryProductsComponent) },
        ],
      },
      {
        path: 'brands',
        canActivate: [authGuard, adminGuard],
        children: [
          { path: '', pathMatch: 'full', loadComponent: () => import('./features/admin/components/admin-brands/admin-brands.component').then(m => m.AdminBrandsComponent) },
          { path: 'new', data: { mode: 'new' }, loadComponent: () => import('./features/admin/components/admin-brands/admin-brands.component').then(m => m.AdminBrandsComponent) },
          { path: ':brandId/edit', data: { mode: 'edit' }, loadComponent: () => import('./features/admin/components/admin-brands/admin-brands.component').then(m => m.AdminBrandsComponent) },
        ],
      },
      {
        path: 'packages',
        canActivate: [authGuard, adminGuard],
        children: [
          { path: '', pathMatch: 'full', loadComponent: () => import('./features/admin/components/admin-packages/admin-packages.component').then(m => m.AdminPackagesComponent) },
          { path: 'new', data: { mode: 'new' }, loadComponent: () => import('./features/admin/components/admin-packages/admin-packages.component').then(m => m.AdminPackagesComponent) },
          { path: ':packageId/edit', data: { mode: 'edit' }, loadComponent: () => import('./features/admin/components/admin-packages/admin-packages.component').then(m => m.AdminPackagesComponent) },
          { path: ':packageId/details', loadComponent: () => import('./features/admin/components/admin-package-details/admin-package-details.component').then(m => m.AdminPackageDetailsComponent) },
        ],
      },
      {
        path: 'programs',
        canActivate: [authGuard, adminGuard],
        children: [
          { path: '', pathMatch: 'full', loadComponent: () => import('./features/admin/components/admin-programs/admin-programs.component').then(m => m.AdminProgramsComponent) },
          { path: 'new', data: { mode: 'new' }, loadComponent: () => import('./features/admin/components/admin-programs/admin-programs.component').then(m => m.AdminProgramsComponent) },
          { path: ':programId/edit', data: { mode: 'edit' }, loadComponent: () => import('./features/admin/components/admin-programs/admin-programs.component').then(m => m.AdminProgramsComponent) },
          { path: ':programId/features', data: { mode: 'features' }, loadComponent: () => import('./features/admin/components/admin-programs/admin-programs.component').then(m => m.AdminProgramsComponent) },
          { path: ':programId/activities', data: { mode: 'activities' }, loadComponent: () => import('./features/admin/components/admin-programs/admin-programs.component').then(m => m.AdminProgramsComponent) },
          { path: ':programId/photos', data: { mode: 'photos' }, loadComponent: () => import('./features/admin/components/admin-programs/admin-programs.component').then(m => m.AdminProgramsComponent) },
        ],
      },
      {
        path: 'articles',
        canActivate: [authGuard, adminGuard],
        children: [
          { path: '', pathMatch: 'full', loadComponent: () => import('./features/admin/components/admin-articles/admin-articles.component').then(m => m.AdminArticlesComponent) },
          { path: 'new', data: { mode: 'new' }, loadComponent: () => import('./features/admin/components/admin-articles/admin-articles.component').then(m => m.AdminArticlesComponent) },
          { path: ':articleId/edit', data: { mode: 'edit' }, loadComponent: () => import('./features/admin/components/admin-articles/admin-articles.component').then(m => m.AdminArticlesComponent) },
          { path: ':articleId/photos', data: { mode: 'photos' }, loadComponent: () => import('./features/admin/components/admin-articles/admin-articles.component').then(m => m.AdminArticlesComponent) },
        ],
      },
      { path: 'home-settings', canActivate: [authGuard, adminGuard], loadComponent: () => import('./features/admin/components/admin-home-settings/admin-home-settings.component').then(m => m.AdminHomeSettingsComponent) },
      {
        path: 'home-content',
        canActivate: [authGuard, adminGuard],
        children: [
          { path: '', pathMatch: 'full', loadComponent: () => import('./features/admin/components/admin-home-content/admin-home-content.component').then(m => m.AdminHomeContentComponent) },
          { path: 'slides', data: { section: 'slides' }, loadComponent: () => import('./features/admin/components/admin-home-content/admin-home-content.component').then(m => m.AdminHomeContentComponent) },
          { path: 'slides/new', data: { section: 'slides', mode: 'new' }, loadComponent: () => import('./features/admin/components/admin-home-content/admin-home-content.component').then(m => m.AdminHomeContentComponent) },
          { path: 'slides/:contentId/edit', data: { section: 'slides', mode: 'edit' }, loadComponent: () => import('./features/admin/components/admin-home-content/admin-home-content.component').then(m => m.AdminHomeContentComponent) },
          { path: 'services', data: { section: 'services' }, loadComponent: () => import('./features/admin/components/admin-home-content/admin-home-content.component').then(m => m.AdminHomeContentComponent) },
          { path: 'services/new', data: { section: 'services', mode: 'new' }, loadComponent: () => import('./features/admin/components/admin-home-content/admin-home-content.component').then(m => m.AdminHomeContentComponent) },
          { path: 'services/:contentId/edit', data: { section: 'services', mode: 'edit' }, loadComponent: () => import('./features/admin/components/admin-home-content/admin-home-content.component').then(m => m.AdminHomeContentComponent) },
          { path: 'clients', data: { section: 'clients' }, loadComponent: () => import('./features/admin/components/admin-home-content/admin-home-content.component').then(m => m.AdminHomeContentComponent) },
          { path: 'clients/new', data: { section: 'clients', mode: 'new' }, loadComponent: () => import('./features/admin/components/admin-home-content/admin-home-content.component').then(m => m.AdminHomeContentComponent) },
          { path: 'clients/:contentId/edit', data: { section: 'clients', mode: 'edit' }, loadComponent: () => import('./features/admin/components/admin-home-content/admin-home-content.component').then(m => m.AdminHomeContentComponent) },
          { path: 'reviews', data: { section: 'reviews' }, loadComponent: () => import('./features/admin/components/admin-home-content/admin-home-content.component').then(m => m.AdminHomeContentComponent) },
          { path: 'reviews/new', data: { section: 'reviews', mode: 'new' }, loadComponent: () => import('./features/admin/components/admin-home-content/admin-home-content.component').then(m => m.AdminHomeContentComponent) },
          { path: 'reviews/:contentId/edit', data: { section: 'reviews', mode: 'edit' }, loadComponent: () => import('./features/admin/components/admin-home-content/admin-home-content.component').then(m => m.AdminHomeContentComponent) },
        ],
      },
      {
        path: 'users',
        canActivate: [authGuard, adminGuard],
        children: [
          { path: '', pathMatch: 'full', loadComponent: () => import('./features/admin/components/admin-users/admin-users.component').then(m => m.AdminUsersComponent) },
          { path: ':userId', loadComponent: () => import('./features/admin/components/admin-users/admin-users.component').then(m => m.AdminUsersComponent) },
        ],
      },
      {
        path: 'permissions',
        canActivate: [authGuard, adminGuard],
        loadComponent: () => import('./features/admin/components/admin-permissions/admin-permissions.component').then(m => m.AdminPermissionsComponent),
      },
      {
        path: 'team',
        canActivate: [authGuard, adminGuard],
        loadComponent: () => import('./features/admin/components/admin-team/admin-team.component').then(m => m.AdminTeamComponent),
      },
      {
        path: 'working-hours',
        canActivate: [authGuard, adminGuard],
        loadComponent: () => import('./features/admin/components/admin-hours/admin-hours.component').then(m => m.AdminHoursComponent),
      },
      { path: 'orders/:id', canActivate: [authGuard, adminGuard], children: [] },
    ],
    canActivate: [authGuard, adminGuard, permissionGuard],
    loadComponent: () => import('./features/admin/admin.component').then(m => m.AdminComponent),
  },
  {
    path: '',
    component: MainLayoutComponent,
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      {
        path: 'home',
        loadComponent: () =>
          import('./features/home/components/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'products',
        loadComponent: () =>
          import('./features/products/components/products/products.component').then((m) => m.ProductsComponent),
      },
      {
        path: 'products/:id',
        loadComponent: () =>
          import('./features/products/components/product-details/product-details.component').then((m) => m.ProductDetailsComponent),
      },
      {
        path: 'categories',
        loadComponent: () =>
          import('./features/categories/components/categories/categories.component').then((m) => m.CategoriesComponent),
      },
      {
        path: 'brands',
        loadComponent: () =>
          import('./features/brands/components/brands/brands.component').then((m) => m.BrandsComponent),
      },
      {
        path: 'packages',
        loadComponent: () =>
          import('./features/packages/components/packages-list/packages-list.component').then(m => m.PackagesListComponent),
      },
      {
        path: 'packages/:id',
        loadComponent: () =>
          import('./features/packages/components/package-details/package-details.component').then(m => m.PackageDetailsComponent),
      },
      {
        path: 'cart',
        loadComponent: () =>
          import('./features/cart/components/cart/cart.component').then((m) => m.CartComponent),
      },
      {
        path: 'wishlist',
        loadComponent: () =>
          import('./features/wishlist/components/wishlist/wishlist.component').then((m) => m.WishlistComponent),
      },
      {
        path: 'checkout',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/checkout/components/checkout/checkout.component').then((m) => m.CheckoutComponent),
      },
      {
        path: 'profile',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/profile/components/profile/profile.component').then((m) => m.ProfileComponent),
      },
      {
        path: 'my-orders',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/my-orders/components/my-orders/my-orders.component').then((m) => m.MyOrdersComponent),
      },
      {
        path: 'blog',
        loadComponent: () =>
          import('./features/blog/components/blog-list/blog-list.component').then((m) => m.BlogListComponent),
      },
      {
        path: 'blog/:id',
        loadComponent: () =>
          import('./features/blog/components/blog-details/blog-details.component').then((m) => m.BlogDetailsComponent),
      },
      {
        path: 'programs',
        loadComponent: () =>
          import('./features/programs/components/programs-list/programs-list.component').then(
            (m) => m.ProgramsListComponent
          ),
      },
      {
        path: 'programs/:id',
        loadComponent: () =>
          import('./features/programs/components/program-details/program-details.component').then(
            (m) => m.ProgramDetailsComponent
          ),
      },
      {
        path: 'demo-request',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/demo-request/components/demo-request/demo-request.component').then(
            (m) => m.DemoRequestComponent
          ),
      },
      {
        path: 'contact',
        loadComponent: () =>
          import('./features/contact/components/contact/contact.component').then((m) => m.ContactComponent),
      },
      {
        path: 'about',
        loadComponent: () =>
          import('./features/about-us/components/about-us/about-us.component').then((m) => m.AboutUsComponent),
      },

    ],
  },
  {
    path: '',
    component: AuthLayoutComponent,
    children: [
      {
        path: 'auth',
        loadComponent: () =>
          import('./features/auth/components/auth/auth.component').then((m) => m.AuthComponent),
      },
      {
        path: 'auth/login',
        data: { mode: 'login' },
        loadComponent: () =>
          import('./features/auth/components/auth/auth.component').then((m) => m.AuthComponent),
      },
      {
        path: 'auth/register',
        data: { mode: 'register' },
        loadComponent: () =>
          import('./features/auth/components/auth/auth.component').then((m) => m.AuthComponent),
      },
      {
        path: 'auth/forgot-password',
        data: { mode: 'forgot' },
        loadComponent: () =>
          import('./features/auth/components/auth/auth.component').then((m) => m.AuthComponent),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'home',
  },
];
