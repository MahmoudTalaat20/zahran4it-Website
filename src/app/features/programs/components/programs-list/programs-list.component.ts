import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ProgramService } from '../../services/program.service';
import { Program } from '../../models/program.model';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-programs-list',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './programs-list.component.html',
  styleUrls: ['./programs-list.component.css'],
})
export class ProgramsListComponent implements OnInit {
  programService = inject(ProgramService);
  private authService = inject(AuthService);
  private router = inject(Router);

  showAuthModal = signal<boolean>(false);

  programs = signal<Program[]>([]);
  isLoading = signal<boolean>(true);
  hasError = signal<boolean>(false);
  errorMessage = signal<string>('حدث خطأ في تحميل البرامج');

  selectedFilter = signal<string>('الكل');

  // أزرار التصنيف المطابقة للصورة
  filters = [
    { label: 'الكل', key: 'الكل' },
    { label: 'كاشير ومحلات', key: 'كاشير' },
    { label: 'مطاعم', key: 'مطاعم' },
    { label: 'صيدليات', key: 'صيدلي' },
    { label: 'مراكز تعليمية', key: 'تعليم' },
    { label: 'ملابس', key: 'ملابس' },
  ];

  filteredPrograms = computed(() => {
    const list = this.programs();
    const filter = this.selectedFilter();
    if (filter === 'الكل') {
      return list;
    }
    return list.filter((p) => {
      const text = `${p.name_Ar} ${p.name_En || ''} ${p.description1 || ''}`.toLowerCase();
      if (filter === 'كاشير') return text.includes('cashier') || text.includes('كاشير') || text.includes('محلات');
      if (filter === 'مطاعم') return text.includes('مطاعم') || text.includes('كافيه') || text.includes('click');
      if (filter === 'صيدلي') return text.includes('صيدلي') || text.includes('cure');
      if (filter === 'تعليم') return text.includes('تعليم') || text.includes('edu') || text.includes('مراكز');
      if (filter === 'ملابس') return text.includes('ملابس') || text.includes('أحذية') || text.includes('wear');
      return true;
    });
  });

  ngOnInit(): void {
    this.loadPrograms();
  }

  loadPrograms(): void {
    this.isLoading.set(true);
    this.hasError.set(false);
    this.programService.getPrograms().subscribe({
      next: (items) => {
        if (!items || items.length === 0) {
          this.programs.set([]);
          this.hasError.set(true);
          this.errorMessage.set('لا توجد برامج متاحة حالياً');
        } else {
          this.programs.set(items);
        }
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error fetching programs:', err);
        this.programs.set([]);
        this.hasError.set(true);
        this.errorMessage.set('حدث خطأ في تحميل البرامج، يرجى المحاولة مرة أخرى');
        this.isLoading.set(false);
      },
    });
  }

  stripHtml(html: string | null | undefined): string {
    if (!html) return '';
    return html.replace(/<[^>]*>?/gm, '').trim();
  }

  getBadgeText(program: Program): string {
    const name = (program.name_Ar || '').toLowerCase();
    if (name.includes('smart cashier')) return 'الأكثر انتشاراً';
    if (name.includes('one click')) return 'للمطاعم';
    if (name.includes('style soft')) return 'جديد';
    if (name.includes('edu')) return 'للمراكز';
    if (name.includes('smart cure')) return 'للصيدليات';
    if (name.includes('wearpos')) return 'للملابس';
    return program.isInTop ? 'مميز' : 'نظام متكامل';
  }

  getBullets(program: Program): string[] {
    const name = (program.name_Ar || '').toLowerCase();
    if (name.includes('cashier')) {
      return ['مبيعات ومشتريات ومخزون', 'بيع جملة / تجزئة / نصف جملة', 'تنبيهات النواقص وتقارير الأرباح'];
    }
    if (name.includes('one click')) {
      return ['صالات وطاولات وويتر أونلاين', 'تقسيم الشيكات ودمج الطاولات', 'تكلفة الصنف وحساب المكونات'];
    }
    if (name.includes('style soft')) {
      return ['تنظيم الكراسي ودور الانتظار', 'إدارة المشاغل والعمولات', 'حسابات اليوم والحضور'];
    }
    if (name.includes('edu')) {
      return ['حصص وقاعات', 'حضور وغياب', 'فواتير وتقارير مالية'];
    }
    if (name.includes('smart cure') || name.includes('صيدلي')) {
      return ['بحث بالمادة الفعالة', 'البدائل ودواعي الاستعمال', 'تاريخ الصلاحية والأسعار'];
    }
    if (name.includes('wearpos') || name.includes('ملابس')) {
      return ['مقاسات وألوان وموديلات', 'ربط الفروع', 'سرعة الباركود'];
    }
    return ['إدارة شاملة وسهلة الاستخدام', 'تقارير فورية ودقيقة', 'دعم فني وتدريب مجاني'];
  }

  getIconSymbol(program: Program): string {
    const name = (program.name_Ar || '').toLowerCase();
    if (name.includes('cashier')) return '🛒';
    if (name.includes('one click')) return '🍽️';
    if (name.includes('style soft')) return '💈';
    if (name.includes('edu')) return '🎓';
    if (name.includes('cure') || name.includes('صيدلي')) return '💊';
    if (name.includes('wear') || name.includes('ملابس')) return '👕';
    return '💻';
  }

  readonly demoUrl = signal('/demo-request');

  onRequestDemo(event: Event, programId: number): void {
    this.demoUrl.set(this.router.serializeUrl(this.router.createUrlTree(['/demo-request'], { queryParams: { programId } })));
    event.preventDefault();
    if (this.authService.isAuthenticated()) {
      this.router.navigateByUrl(this.demoUrl());
      return;
    }
    this.showAuthModal.set(true);
  }

  closeAuthModal(): void {
    this.showAuthModal.set(false);
  }
}
