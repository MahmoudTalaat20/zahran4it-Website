import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface ServiceItem {
  id: number;
  title: string;
  description: string;
  category: string;
  ctaLabel: string;
  route: string;
  tags: string[];
  icon: 'pos' | 'restaurant' | 'erp' | 'code' | 'hardware' | 'support';
  spanClass: string;
  featured?: boolean;
}

@Component({
  selector: 'app-card-services',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './card-services.component.html',
  styleUrl: './card-services.component.css',
})
export class CardServicesComponent {
  readonly services: ServiceItem[] = [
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
}
