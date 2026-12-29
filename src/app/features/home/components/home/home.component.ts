import { CatalogComponent } from '../catalog/catalog.component';
import { inject, Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { HomeContentService } from '../../services/home-content.service';
import type { PillarItem, StepItem } from '../../models/home.model';
import { RouterLink } from '@angular/router';
import { HeroComponent } from '../hero/hero.component';
import { CardServicesComponent } from '../card-services/card-services.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, HeroComponent, CardServicesComponent, CatalogComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent {
  readonly content = inject(HomeContentService);
  readonly pillars: PillarItem[] = [
    {
      title: 'أمان وحماية بياناتك',
      description: 'نسخ احتياطي تلقائي وصلاحيات مستخدمين دقيقة تحمي حساباتك ومبيعاتك من أي فقدان.',
      icon: 'shield',
    },
    {
      title: 'ربط سحابي للفروع',
      description: 'تابع كل فروعك ومخازنك من شاشة واحدة مع مزامنة لحظية للأسعار والكميات.',
      icon: 'sync',
    },
    {
      title: 'تقارير ذكية للقرارات',
      description: 'تحليلات فورية للأرباح والخسائر وحركة الأصناف تساعدك على تطوير مشروعك بثقة.',
      icon: 'chart',
    },
    {
      title: 'دعم وتدريب ميداني',
      description: 'نرافقك من التنصيب وتدريب الفريق وحتى الصيانة الدورية والدعم السريع.',
      icon: 'headset',
    },
  ];

  readonly steps: StepItem[] = [
    { number: '01', title: 'استشارة مجانية', detail: 'نحدد النظام والأجهزة الأنسب لنشاطك' },
    { number: '02', title: 'تجهيز وتنصيب', detail: 'تركيب البرمجيات ونقاط البيع باحترافية' },
    { number: '03', title: 'تدريب الفريق', detail: 'شرح عملي مبسط لجميع المستخدمين' },
    { number: '04', title: 'دعم مستمر', detail: 'متابعة فنية وتحديثات لضمان الاستقرار' },
  ];
}
