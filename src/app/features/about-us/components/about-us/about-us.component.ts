import {
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';
import { OurTeamsService } from '../../services/our-teams.service';
import { TeamMember } from '../../models/team-member.model';

@Component({
  selector: 'app-about-us',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './about-us.component.html',
  styleUrl: './about-us.component.css',
})
export class AboutUsComponent implements OnInit {
  private teamsService = inject(OurTeamsService);
  private platformId = inject(PLATFORM_ID);
  private destroyRef = inject(DestroyRef);
  private titleService = inject(Title);
  private metaService = inject(Meta);

  teamMembers = signal<TeamMember[]>([]);
  isLoading = signal<boolean>(true);
  hasError = signal<boolean>(false);
  errorMessage = signal<string>('حدث خطأ أثناء تحميل بيانات فريق العمل');
  failedPhotos = signal<Record<number, boolean>>({});

  cardsPerSlide = signal<number>(4);
  currentSlide = signal<number>(0);
  slideDirection = signal<'next' | 'prev'>('next');
  isPaused = signal<boolean>(false);

  slides = computed<TeamMember[][]>(() => {
    const members = this.teamMembers();
    const size = this.cardsPerSlide();
    if (!members.length) return [];

    const chunks: TeamMember[][] = [];
    for (let i = 0; i < members.length; i += size) {
      chunks.push(members.slice(i, i + size));
    }
    return chunks;
  });

  totalSlides = computed(() => this.slides().length);
  hasMultipleSlides = computed(() => this.totalSlides() > 1);
  trackTransform = computed(() => `translate3d(-${this.currentSlide() * 100}%, 0, 0)`);

  private autoPlayTimer: ReturnType<typeof setInterval> | null = null;
  private touchStartX: number | null = null;

  ngOnInit(): void {
    this.titleService.setTitle('من نحن | شركة زهران ZITS للبرمجيات والأنظمة المتقدمة');
    this.metaService.updateTag({
      name: 'description',
      content:
        'تعرف على شركة زهران ZITS وفريق العمل المتخصص في تقديم الحلول البرمجية وأنظمة الكاشير وإدارة الأعمال.',
    });

    if (isPlatformBrowser(this.platformId)) {
      this.updateCardsPerSlide(window.innerWidth);
      this.loadTeamMembers();
      this.startAutoPlay();

      this.destroyRef.onDestroy(() => {
        this.stopAutoPlay();
      });
    } else {
      this.isLoading.set(false);
    }
  }

  @HostListener('window:resize')
  onResize(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.updateCardsPerSlide(window.innerWidth);
  }

  loadTeamMembers(): void {
    this.isLoading.set(true);
    this.hasError.set(false);

    this.teamsService.getTeamMembers().subscribe({
      next: (items) => {
        const sorted = [...(items || [])].sort(
          (a, b) => (a.rowNo ?? a.id) - (b.rowNo ?? b.id)
        );
        this.teamMembers.set(sorted);
        this.currentSlide.set(0);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error loading team members:', err);
        this.hasError.set(true);
        this.errorMessage.set('حدث خطأ أثناء تحميل بيانات فريق العمل');
        this.isLoading.set(false);
      },
    });
  }

  nextSlide(): void {
    const total = this.totalSlides();
    if (total <= 1) return;
    this.slideDirection.set('next');
    this.currentSlide.update((idx) => (idx + 1) % total);
  }

  prevSlide(): void {
    const total = this.totalSlides();
    if (total <= 1) return;
    this.slideDirection.set('prev');
    this.currentSlide.update((idx) => (idx - 1 + total) % total);
  }

  goToSlide(index: number): void {
    const total = this.totalSlides();
    if (index < 0 || index >= total || index === this.currentSlide()) return;
    this.slideDirection.set(index > this.currentSlide() ? 'next' : 'prev');
    this.currentSlide.set(index);
  }

  pauseSlider(): void {
    this.isPaused.set(true);
  }

  resumeSlider(): void {
    this.isPaused.set(false);
  }

  onPointerDown(event: PointerEvent): void {
    this.touchStartX = event.clientX;
  }

  onPointerUp(event: PointerEvent): void {
    if (this.touchStartX === null) return;
    const deltaX = event.clientX - this.touchStartX;
    this.touchStartX = null;

    if (Math.abs(deltaX) < 40) return;
    if (deltaX < 0) {
      this.nextSlide();
    } else {
      this.prevSlide();
    }
  }

  resolvePhoto(member: TeamMember): string | null {
    if (this.failedPhotos()[member.id]) return null;
    return this.teamsService.photoUrl(member.photoURL);
  }

  onPhotoError(memberId: number): void {
    this.failedPhotos.update((prev) => ({ ...prev, [memberId]: true }));
  }

  getInitials(name: string | null | undefined): string {
    if (!name) return 'Z';
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  private updateCardsPerSlide(width: number): void {
    let nextCount = 4;
    if (width < 640) {
      nextCount = 1;
    } else if (width < 1024) {
      nextCount = 2;
    }

    if (this.cardsPerSlide() !== nextCount) {
      this.cardsPerSlide.set(nextCount);
      const maxIndex = Math.max(0, this.totalSlides() - 1);
      if (this.currentSlide() > maxIndex) {
        this.currentSlide.set(0);
      }
    }
  }

  private startAutoPlay(): void {
    this.stopAutoPlay();
    this.autoPlayTimer = setInterval(() => {
      if (!this.isPaused() && this.hasMultipleSlides()) {
        this.nextSlide();
      }
    }, 5000);
  }

  private stopAutoPlay(): void {
    if (this.autoPlayTimer) {
      clearInterval(this.autoPlayTimer);
      this.autoPlayTimer = null;
    }
  }
}
