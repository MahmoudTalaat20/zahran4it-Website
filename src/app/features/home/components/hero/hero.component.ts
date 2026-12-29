import { input, afterNextRender, computed, signal, inject, Component } from '@angular/core';
import type { LandingPhoto } from '../../models/home-content.model';
import { HomeContentService, imageUrl, textValue } from '../../services/home-content.service';
import type { HeroStat } from '../../models/hero.model';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-hero',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './hero.component.html',
  styleUrl: './hero.component.css',
})
export class HeroComponent {
  readonly content = inject(HomeContentService);
  readonly hasServices = input(true);
  private photos = signal<LandingPhoto[]>([]);
  private failed = signal<string[]>([]);
  index = signal(0);
  slides = computed(() => {
    const settings = this.content.settings();
    const rows = [{ photoUrl: settings.lpImagePath, title_Ar: settings.lpTitle_Ar }, ...this.photos()];
    const seen = new Set(this.failed());
    return rows.flatMap((row) => {
      const src = imageUrl(row?.photoUrl);
      if (!src || seen.has(src)) return [];
      seen.add(src);
      return [{ src, title: textValue(row.title_Ar), subtitle: textValue(row.subTitle_Ar) }];
    });
  });
  constructor() {
    afterNextRender(() => this.content.photos().subscribe((rows) => this.photos.set(rows)));
  }
  skip(src: string) {
    this.failed.update((list) => [...list, src]);
    this.index.set(0);
  }
  move(step: number) {
    const count = this.slides().length;
    if (count) this.index.update((i) => (i + step + count) % count);
  }
  readonly stats: HeroStat[] = [
    { value: '+500', label: 'عميل ونشاط تجاري', sub: 'متاجر، مطاعم، وشركات' },
    { value: '6+', label: 'أنظمة متخصصة', sub: 'كاشير، ERP، ومطاعم' },
    { value: '24/7', label: 'دعم فني وميداني', sub: 'استجابة سريعة وتدريب' },
    { value: '99.9%', label: 'استقرار الأنظمة', sub: 'نسخ احتياطي وحماية' },
  ];
}
