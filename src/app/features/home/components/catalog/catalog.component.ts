import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HomeContentService, imageUrl, textValue } from '../../services/home-content.service';
import { PackageService } from '../../../packages/services/package.service';
import { StorePackage, packageName } from '../../../packages/models/package.model';
import { catchError, of } from 'rxjs';
import { CatalogItem, HomeProgram, HomeArticle, HomeClient, HomeReview } from '../../models/home-content.model';
import { Product } from '../../../products/models/product.model';
import { ProductCardComponent } from '../../../products/components/product-card/product-card.component';

@Component({
  selector: 'app-home-catalog',
  imports: [RouterLink, ProductCardComponent],
  templateUrl: './catalog.component.html',
  styleUrl: './catalog.component.css',
})
export class CatalogComponent {
  readonly content = inject(HomeContentService);
  private packageService = inject(PackageService);
  readonly packages = signal<StorePackage[]>([]);
  readonly articles = signal<HomeArticle[]>([]);
  readonly clients = signal<HomeClient[]>([]);
  readonly reviews = signal<HomeReview[]>([]);
  readonly text = textValue;
  readonly packageName = packageName;
  clientName(c: HomeClient) { return textValue(c.companyName) || textValue(c.name); }
  private limit(value: unknown, fallback: number) {
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? Math.min(value, 30) : fallback;
  }
  readonly router = inject(Router);
  readonly programs = signal<HomeProgram[]>([]);
  readonly categories = signal<CatalogItem[]>([]);
  readonly brands = signal<CatalogItem[]>([]);
  readonly expanded = signal(false);
  readonly selected = signal('');
  readonly pending = signal(0);
  readonly image = imageUrl;
  readonly tabs = [
    {
      key: 'offers',
      label: 'عروض اليوم',
      path: 'GetAllOfferProducts',
      flag: 'showTodayOffer',
      rows: signal<Product[]>([]),
    },
    {
      key: 'new',
      label: 'وصل حديثًا',
      path: 'GetAllNewArrivalProducts',
      flag: 'showRecentlyArrived',
      rows: signal<Product[]>([]),
    },
    {
      key: 'bestseller',
      label: 'الأكثر مبيعًا',
      path: 'GetAllBestSellerProducts',
      flag: 'showBestSeller',
      rows: signal<Product[]>([]),
    },
  ] as const;
  readonly visible = computed(() => this.tabs.filter((t) => t.rows().length));
  readonly active = computed(
    () => this.visible().find((t) => t.key === this.selected()) ?? this.visible()[0],
  );
  name(item: Omit<CatalogItem, 'id'>) {
    return textValue(item.name_Ar) || textValue(item.name_En) || textValue(item.name_EN);
  }
  constructor() {
    effect((onCleanup) => {
      if (!this.content.ready()) return;
      const settings = this.content.settings();
      const subscriptions: { unsubscribe(): void }[] = [];
      const load = <T>(path: string, apply: (rows: T[]) => void) => {
        this.pending.update((n) => n + 1);
        subscriptions.push(
          this.content.catalog<T>(path).subscribe((rows) => {
            apply(rows);
            this.pending.update((n) => n - 1);
          }),
        );
      };
      if (settings.showOurProgrammesInHome !== false)
        load<HomeProgram>('GetPrograms', (rows) =>
          this.programs.set(
            rows
              .filter((p) => p.programId > 0 && this.name(p))
              .sort(
                (a, b) =>
                  Number(b.programId === settings.defaultProgrammId) -
                  Number(a.programId === settings.defaultProgrammId),
              )
              .slice(0, 4),
          ),
        );
      load<CatalogItem>(
        'GetCategories?PageNumber=1&PageSize=10&SortField=Id&SortDirection=desc',
        (rows) => this.categories.set(rows.filter((c) => c.id > 0 && c.isInTop5 && this.name(c)).slice(0, 5)),
      );
      load<CatalogItem>('GetBrands', (rows) =>
        this.brands.set(rows.filter((b) => b.id > 0 && this.name(b))),
      );
      for (const tab of this.tabs) {
        if (settings[tab.flag] !== false)
          load<Product>(tab.path, (rows) =>
            tab.rows.set(
              rows
                .filter((p) => p.id > 0 && this.name(p))
                .slice(0, 4)
                .map((p) => ({
                  ...p,
                  photoURL: imageUrl(p.photoURL) ? p.photoURL : null,
                })),
            ),
          );
      }
      this.pending.update(n => n + 1);
      subscriptions.push(this.packageService.getPackages().pipe(catchError(() => of([]))).subscribe(rows => {
        this.packages.set(rows.filter(p => p.isValid && p.final !== null && p.final > 0).slice(0, 4));
        this.pending.update(n => n - 1);
      }));
      if (settings.showArticlesInHome !== false && this.limit(settings.homeArticlesCount, 3) > 0)
        load<HomeArticle>('GetArticles', rows => this.articles.set(rows.filter(a => a.articleId > 0 && (textValue(a.title_Ar) || textValue(a.title_En))).slice(0, this.limit(settings.homeArticlesCount, 3))));
      if (settings.showClientsInHome !== false && this.limit(settings.homeClientsCount, 6) > 0)
        load<HomeClient>('GetClients', rows => this.clients.set(rows.filter(c => this.clientName(c)).slice(0, this.limit(settings.homeClientsCount, 6))));
      if (settings.showClientsReviews !== false)
        load<HomeReview>('GetReviews', rows => this.reviews.set(rows.filter(r => textValue(r.clientName) && (textValue(r.softwareName) || textValue(r.activityType))).slice(0, 6)));
      onCleanup(() => {
        subscriptions.forEach(s => s.unsubscribe());
        this.pending.set(0);
      });
    });
  }
}
