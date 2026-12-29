import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HomeContentService, imageUrl, textValue } from '../../services/home-content.service';
import { CatalogItem, HomeProgram } from '../../models/home-content.model';
import { Product } from '../../../products/models/product.model';
import { ProductCardComponent } from '../../../products/components/product-card/product-card.component';

@Component({
  selector: 'app-home-catalog',
  imports: [RouterLink, ProductCardComponent],
  templateUrl: './catalog.component.html',
  styleUrl: './catalog.component.css',
})
export class CatalogComponent {
  private content = inject(HomeContentService);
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
        (rows) => this.categories.set(rows.filter((c) => c.isInTop5 && this.name(c)).slice(0, 5)),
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
      onCleanup(() => subscriptions.forEach((s) => s.unsubscribe()));
    });
  }
}
