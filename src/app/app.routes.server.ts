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
  // Parameterised routes cannot be prerendered without getPrerenderParams — use SSR instead
  { path: 'products/:id', renderMode: RenderMode.Server },
  { path: 'blog/:id',     renderMode: RenderMode.Server },
  { path: 'programs/:id', renderMode: RenderMode.Server },
  // Everything else: prerender at build time
  { path: '**',           renderMode: RenderMode.Prerender },
];
