import { HomeRevealDirective } from '../../directives/reveal.directive';
import { CatalogComponent } from '../catalog/catalog.component';
import { inject, Component, CUSTOM_ELEMENTS_SCHEMA, computed, effect, signal } from '@angular/core';
import { HomeContentService, textValue, imageUrl } from '../../services/home-content.service';
import type { HomeStep } from '../../models/home-content.model';
import type { PillarItem, StepItem } from '../../models/home.model';
import { RouterLink } from '@angular/router';
import { HeroComponent } from '../hero/hero.component';
import { CardServicesComponent } from '../card-services/card-services.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [HomeRevealDirective, RouterLink, HeroComponent, CardServicesComponent, CatalogComponent],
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

  private readonly apiSteps = signal<HomeStep[]>([]);
  readonly stepImage = computed(() => imageUrl(this.content.settings().hwwSliderImagePath));
  readonly imageFailed = signal(false);
  readonly steps = computed(() => {
    const rows = this.apiSteps();
    return rows.length ? rows.map((r, i) => ({
      number: String(i + 1).padStart(2, '0'),
      title: textValue(r.title_Ar) || textValue(r.title_En),
      detail: textValue(r.discription_Ar) || textValue(r.discription_En),
    })) : this.fallbackSteps;
  });
  constructor() {
    effect(onCleanup => {
      if (!this.content.ready() || this.content.settings().showHowWeWorkInHome === false) return;
      const sub = this.content.catalog<HomeStep>('GetHWWSections').subscribe(rows => this.apiSteps.set(rows.filter(r => textValue(r.title_Ar) || textValue(r.title_En))));
      onCleanup(() => sub.unsubscribe());
    });
  }
  readonly fallbackSteps: StepItem[] = [
    { number: '01', title: 'استشارة مجانية', detail: 'نحدد النظام والأجهزة الأنسب لنشاطك' },
    { number: '02', title: 'تجهيز وتنصيب', detail: 'تركيب البرمجيات ونقاط البيع باحترافية' },
    { number: '03', title: 'تدريب الفريق', detail: 'شرح عملي مبسط لجميع المستخدمين' },
    { number: '04', title: 'دعم مستمر', detail: 'متابعة فنية وتحديثات لضمان الاستقرار' },
  ];
}
