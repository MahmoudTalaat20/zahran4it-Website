import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface ChartBar {
  day: string;
  height: string;
  highlight?: boolean;
}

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
  readonly chartBars: ChartBar[] = [
    { day: 'س', height: '46%' },
    { day: 'ح', height: '62%' },
    { day: 'ن', height: '54%' },
    { day: 'ث', height: '78%' },
    { day: 'ر', height: '68%' },
    { day: 'خ', height: '94%', highlight: true },
    { day: 'ج', height: '74%' },
  ];

  readonly stats: HeroStat[] = [
    { value: '+500', label: 'عميل ونشاط تجاري', sub: 'متاجر، مطاعم، وشركات' },
    { value: '6+', label: 'أنظمة متخصصة', sub: 'كاشير، ERP، ومطاعم' },
    { value: '24/7', label: 'دعم فني وميداني', sub: 'استجابة سريعة وتدريب' },
    { value: '99.9%', label: 'استقرار الأنظمة', sub: 'نسخ احتياطي وحماية' },
  ];
}
