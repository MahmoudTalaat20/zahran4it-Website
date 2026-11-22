import { Component } from '@angular/core';

export interface ServiceItem {
  id: number;
  title: string;
  description: string;
  category: string;
}

@Component({
  selector: 'app-card-services',
  standalone: true,
  imports: [],
  templateUrl: './card-services.component.html',
  styleUrl: './card-services.component.css',
})
export class CardServicesComponent {
  services: ServiceItem[] = [
    {
      id: 1,
      title: 'أنظمة نقاط البيع POS',
      description:
        'أجهزة كاشير وشاشات لمس ونقاط بيع متطورة تدعم الفاتورة الإلكترونية وقراءة الباركود، مصممة لتسريع العمليات ورفع دقة الحسابات.',
      category: 'أجهزة وأنظمة',
    },
    {
      id: 2,
      title: 'أنظمة إدارة المطاعم والكاشير',
      description:
        'برامج متخصصة لإدارة الصالات، الطاولات، الدليفري، والمطابخ، مع ربط مباشر بطابعات الإيصالات وشاشات العرض الذكية.',
      category: 'برمجيات متخصصة',
    },
    {
      id: 3,
      title: 'أنظمة ERP وإدارة الأعمال',
      description:
        'حلول سحابية متكاملة لإدارة المخازن والمستودعات، الحسابات العامة، المشتريات، وإدارة علاقات العملاء في نظام واحد موحد.',
      category: 'حلول مؤسسية',
    },
    {
      id: 4,
      title: 'تطوير البرمجيات والحلول المخصصة',
      description:
        'تصميم وتطوير تطبيقات وبرمجيات خاصة تناسب متطلبات نشاطك التجاري بدقة، لضمان أتمتة العمليات وتحقيق أقصى كفاءة.',
      category: 'برمجة وتطوير',
    },
    {
      id: 5,
      title: 'حلول الأجهزة والشبكات',
      description:
        'توريد وتركيب أجهزة الحضور والانصراف، طابعات الفواتير الحرارية، أجهزة قراءة الباركود، وتجهيز شبكات نقاط البيع المؤمنة.',
      category: 'بنية تحتية',
    },
    {
      id: 6,
      title: 'الدعم الفني والصيانة',
      description:
        'خدمات دعم فني متواصلة وصيانة دورية على أيدي مهندسين متخصصين لضمان استقرار أنظمتك وحل أي طارئ بسرعة واحترافية.',
      category: 'خدمات ما بعد البيع',
    },
  ];
}
