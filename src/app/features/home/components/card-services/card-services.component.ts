import { HomeRevealDirective } from '../../directives/reveal.directive';
import { afterNextRender, signal, inject, Component } from '@angular/core';
import { HomeContentService, imageUrl, textValue } from '../../services/home-content.service';
import type { ServiceItem } from '../../models/card-services.model';
import { Router } from '@angular/router';

@Component({
  selector: 'app-card-services',
  standalone: true,
  imports: [HomeRevealDirective],

  templateUrl: './card-services.component.html',
  styleUrl: './card-services.component.css',
})
export class CardServicesComponent {
  readonly content = inject(HomeContentService);
  private readonly fallback: ServiceItem[] = [
    {
      id: 1,
      title: 'أنظمة نقاط البيع POS',
      description:
        'أجهزة كاشير وشاشات لمس ونقاط بيع متطورة تدعم الفاتورة الإلكترونية وقراءة الباركود، مصممة لتسريع البيع ورفع دقة الحسابات اليومية.',
      category: 'أجهزة وأنظمة',
      ctaLabel: 'تصفح أجهزة POS',
      route: '/products',
      tags: ['شاشات لمس', 'فاتورة إلكترونية', 'باركود'],
      icon: 'pos',
      spanClass: 'md:col-span-2 lg:col-span-2',
      featured: true,
    },
    {
      id: 2,
      title: 'أنظمة إدارة المطاعم والكاشير',
      description:
        'برامج متخصصة لإدارة الصالات، الطاولات، الدليفري، والمطابخ، مع ربط مباشر بطابعات الإيصالات وشاشات الطلبات.',
      category: 'برمجيات متخصصة',
      ctaLabel: 'استعرض البرامج',
      route: '/programs',
      tags: ['صالات ودليفري', 'شاشة مطبخ'],
      icon: 'restaurant',
      spanClass: 'md:col-span-1 lg:col-span-1',
    },
    {
      id: 3,
      title: 'أنظمة ERP وإدارة الأعمال',
      description:
        'حلول سحابية متكاملة لإدارة المخازن والمستودعات، الحسابات العامة، المشتريات، وإدارة الفروع في نظام واحد موحد.',
      category: 'حلول مؤسسية',
      ctaLabel: 'اكتشف أنظمة ERP',
      route: '/programs',
      tags: ['مخازن وحسابات', 'تقارير لحظية'],
      icon: 'erp',
      spanClass: 'md:col-span-1 lg:col-span-1',
    },
    {
      id: 4,
      title: 'تطوير البرمجيات والحلول المخصصة',
      description:
        'تصميم وتطوير تطبيقات ويب وموبايل وبرمجيات خاصة مفصلة على طبيعة عملك، لأتمتة العمليات وربط الأنظمة عبر APIs بأمان عالٍ.',
      category: 'برمجة وتطوير',
      ctaLabel: 'اطلب استشارة لمشروعك',
      route: '/contact',
      tags: ['تطبيقات ويب', 'موبايل', 'ربط APIs'],
      icon: 'code',
      spanClass: 'md:col-span-2 lg:col-span-2',
      featured: true,
    },
    {
      id: 5,
      title: 'حلول الأجهزة والشبكات',
      description:
        'توريد وتركيب أجهزة الحضور والانصراف، طابعات الفواتير الحرارية، قارئات الباركود، وتجهيز شبكات نقاط البيع المؤمنة.',
      category: 'بنية تحتية',
      ctaLabel: 'عرض المنتجات',
      route: '/products',
      tags: ['طابعات حرارية', 'شبكات'],
      icon: 'hardware',
      spanClass: 'md:col-span-1 lg:col-span-1',
    },
    {
      id: 6,
      title: 'الدعم الفني والصيانة المستمرة',
      description:
        'فريق مهندسين متخصص لتقديم الدعم الفني عن بُعد وميدانياً، مع تدريب كامل لموظفيك وصيانة دورية تضمن استمرارية العمل بدون أي توقف.',
      category: 'خدمات ما بعد البيع',
      ctaLabel: 'تواصل مع الدعم',
      route: '/contact',
      tags: ['دعم 24/7', 'تدريب الفريق', 'صيانة دورية'],
      icon: 'support',
      spanClass: 'md:col-span-1 lg:col-span-2',
      featured: true,
    },
  ];
  private router = inject(Router);
  services = signal<ServiceItem[]>(this.fallback);
  constructor() {
    afterNextRender(() =>
      this.content.services().subscribe((rows) => {
        if (!rows) return;
        const cards = rows.flatMap((row, id): ServiceItem[] => {
          const title = textValue(row?.title_Ar) || textValue(row?.title_En);
          if (!title) return [];
          const raw = textValue(row.url);
          const local = /^\/?(products|programs|blog|contact|about|demo-request)(?:[/?#][^\\]*)?$/.test(
            raw,
          );
          const external = /^https?:\/\/[^/\s]+/i.test(raw);
          const hardware = /شاش|كمبيوتر|حاسب|طابع|أجهزة/.test(title);
          const route = local
            ? '/' + raw.replace(/^\//, '')
            : external
              ? raw
              : hardware
                ? '/products'
                : '/contact';
          return [
            {
              id,
              title,
              description: textValue(row.subTitle_Ar) || textValue(row.subTitle_En),
              image: imageUrl(row.iconUrl),
              category: hardware ? 'أجهزة' : 'خدمات',
              ctaLabel:
                route === '/contact'
                  ? 'تواصل معنا'
                  : route === '/products'
                    ? 'تصفح المنتجات'
                    : 'عرض التفاصيل',
              route,
              tags: [],
              icon: hardware ? 'hardware' : 'code',
              spanClass: '',
              featured: id === 0,
            },
          ];
        });
        if (cards.length === 1) cards[0].spanClass = 'md:col-span-2 lg:col-span-3';
        else if (cards.length % 3 === 2) cards[0].spanClass = 'lg:col-span-2';
        this.services.set(cards);
      }),
    );
  }
  follow(event: MouseEvent, route: string) {
    if (
      !route.startsWith('/') ||
      event.ctrlKey ||
      event.shiftKey ||
      event.metaKey ||
      event.altKey ||
      event.button !== 0
    )
      return;
    event.preventDefault();
    void this.router.navigateByUrl(route);
  }
}

export type { ServiceItem } from '../../models/card-services.model';
