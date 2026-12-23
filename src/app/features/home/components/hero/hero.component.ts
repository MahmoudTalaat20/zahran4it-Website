import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface HeroStat {
  value: string;
  label: string;
  sub: string;
}

@Component({
  selector: 'app-hero',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './hero.component.html',
  styleUrl: './hero.component.css',
})
export class HeroComponent {
  readonly stats: HeroStat[] = [
    { value: '+500', label: 'عميل ونشاط تجاري', sub: 'متاجر، مطاعم، وشركات' },
    { value: '6+', label: 'أنظمة متخصصة', sub: 'كاشير، ERP، ومطاعم' },
    { value: '24/7', label: 'دعم فني وميداني', sub: 'استجابة سريعة وتدريب' },
    { value: '99.9%', label: 'استقرار الأنظمة', sub: 'نسخ احتياطي وحماية' },
  ];
}
