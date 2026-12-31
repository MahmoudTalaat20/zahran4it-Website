import { input, afterNextRender, computed, signal, inject, Component, DestroyRef, effect } from '@angular/core';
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
  readonly autoplay = signal(true);
  readonly hovered = signal(false);
  readonly focused = signal(false);
  readonly reducedMotion = signal(false);
  readonly current = computed(() => this.slides()[this.index()] ?? this.slides()[0]);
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
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const subscription = this.content.photos().subscribe(rows => this.photos.set(rows));
      const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
      const sync = () => this.reducedMotion.set(media?.matches ?? false);
      sync();
      if (media?.matches) this.autoplay.set(false);
      media?.addEventListener('change', sync);
      destroy.onDestroy(() => { subscription.unsubscribe(); media?.removeEventListener('change', sync); });
    });
    effect(onCleanup => {
      if (typeof window === 'undefined' || this.reducedMotion() || !this.autoplay() || this.hovered() || this.focused() || this.slides().length < 2) return;
      this.index();
      const timer = window.setInterval(() => { if (!document.hidden) this.move(1); }, 6500);
      onCleanup(() => window.clearInterval(timer));
    });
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
