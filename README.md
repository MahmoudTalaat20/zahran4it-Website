# Zahran4it

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.2.4.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.


## Phase 1 — release readiness

- Public blog uses `GET /api/Home/GetArticles` (maps `articleId` and `insertedDate`); only the articles exposed by this endpoint are available. Public paginated list and individual article endpoints are still needed from the backend. Do not use admin article routes for visitors.
- Store retains the existing catalog endpoints and falls back to the published Home products only on 401/403. A complete anonymous, paginated/filterable catalog, product details and photos are needed for full guest browsing.
- Authenticated pages and cart use client rendering because the current session lives in browser storage. Public pages retain their existing SSR/prerender modes.
- The development API address is unchanged. Production requires an approved HTTPS API origin (or same-origin reverse proxy), static image URLs, appropriate CORS, and deployment validation. Do not deploy using the private LAN address.
- Backend follow-up: order 23 returned an empty order-details result while order 21 returned products; verify persistence and ownership on the server. Confirm atomic checkout/payment handling, gateway verification, idempotency, authorization, and correct image paths. Frontend fallbacks must never fabricate order items or successful payments.
- Approved privacy/terms content and routes remain pending; public category/brand pages and favorites are separate roadmap tasks. CompanySystem is out of scope.
