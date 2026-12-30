import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: 'admin/orders/:id', renderMode: RenderMode.Client },
  { path: 'admin/demo-requests/:id', renderMode: RenderMode.Client },
  { path: 'admin/demo-requests', renderMode: RenderMode.Client },
  { path: 'admin/contact-messages/:id', renderMode: RenderMode.Client },
  { path: 'admin/contact-messages', renderMode: RenderMode.Client },
  { path: 'admin/categories/new', renderMode: RenderMode.Client },
  { path: 'admin/categories/:categoryId/edit', renderMode: RenderMode.Client },
  { path: 'admin/categories/:categoryId/products/new', renderMode: RenderMode.Client },
  { path: 'admin/categories/:categoryId/products/:productId/edit', renderMode: RenderMode.Client },
  { path: 'admin/categories/:categoryId/products', renderMode: RenderMode.Client },
  { path: 'admin/categories', renderMode: RenderMode.Client },
  { path: 'admin/brands/new', renderMode: RenderMode.Client },
  { path: 'admin/brands/:brandId/edit', renderMode: RenderMode.Client },
  { path: 'admin/brands', renderMode: RenderMode.Client },
  { path: 'admin', renderMode: RenderMode.Client },
  // Browser-held session and cart state cannot be prerendered.
  { path: 'profile', renderMode: RenderMode.Client },
  { path: 'my-orders', renderMode: RenderMode.Client },
  { path: 'checkout', renderMode: RenderMode.Client },
  { path: 'demo-request', renderMode: RenderMode.Client },
  { path: 'cart', renderMode: RenderMode.Client },
  { path: 'wishlist', renderMode: RenderMode.Client },
  { path: 'auth', renderMode: RenderMode.Client },
  { path: 'auth/login', renderMode: RenderMode.Client },
  { path: 'auth/register', renderMode: RenderMode.Client },
  { path: 'auth/forgot-password', renderMode: RenderMode.Client },
  // Catalog directories are server-rendered on demand, not frozen at build time.
  { path: 'categories', renderMode: RenderMode.Server },
  { path: 'brands', renderMode: RenderMode.Server },
  { path: 'packages', renderMode: RenderMode.Server },
  { path: 'packages/:id', renderMode: RenderMode.Server },
  // Parameterised routes cannot be prerendered without getPrerenderParams — use SSR instead
  { path: 'products/:id', renderMode: RenderMode.Server },
  { path: 'blog/:id',     renderMode: RenderMode.Server },
  { path: 'programs/:id', renderMode: RenderMode.Server },
  // Everything else: prerender at build time
  { path: '**',           renderMode: RenderMode.Prerender },
];
