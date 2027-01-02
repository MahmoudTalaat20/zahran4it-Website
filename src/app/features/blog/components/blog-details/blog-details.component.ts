import { Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DOCUMENT } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ArticleService } from '../../services/article.service';
import { Article, ArticlePhoto } from '../../models/article.model';
import { AuthService } from '../../../../core/services/auth.service';
import {
  cleanEnglishDescription,
  cleanEnglishTitle,
  prepareArticleBodyHtml,
} from '../../utils/article-text.utils';

@Component({
  selector: 'app-blog-details',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './blog-details.component.html',
  styleUrls: ['./blog-details.component.css'],
})
export class BlogDetailsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  private titleService = inject(Title);
  private metaService = inject(Meta);
  private document = inject(DOCUMENT);
  articleService = inject(ArticleService);
  authService = inject(AuthService);

  @Input() id?: string;

  article = signal<Article | null>(null);
  galleryPhotos = signal<ArticlePhoto[]>([]);
  rank = signal<number | null>(null);
  totalCount = signal<number | null>(null);
  previousArticleId = signal<number | null>(null);
  nextArticleId = signal<number | null>(null);

  isLoading = signal<boolean>(true);
  hasError = signal<boolean>(false);
  errorMessage = signal<string>('حدث خطأ في تحميل تفاصيل المقال');
  isCopied = signal<boolean>(false);
  imageSrc = signal<string>(this.articleService.fallbackImageUrl);
  isFavoriteBusy = signal<boolean>(false);
  favoriteMessage = signal<string | null>(null);

  activeLang = signal<'ar' | 'en'>(this.detectLanguage());
  isEnglish = computed(() => this.activeLang() === 'en');

  displayTitle = computed(() => {
    const art = this.article();
    if (!art) return '';
    if (this.isEnglish()) {
      const cleanedEn = cleanEnglishTitle(art.title_En);
      return cleanedEn || art.title_Ar || '';
    }
    return art.title_Ar || cleanEnglishTitle(art.title_En) || '';
  });

  displayBodyHtml = computed(() => {
    const art = this.article();
    if (!art) return '';
    let rawBody = '';
    if (this.isEnglish()) {
      const cleanedEn = cleanEnglishDescription(art.discription_En);
      rawBody = cleanedEn || art.discription_Ar || '';
    } else {
      rawBody = art.discription_Ar || cleanEnglishDescription(art.discription_En) || '';
    }
    return prepareArticleBodyHtml(rawBody);
  });

  imageAlt = computed(() => {
    const art = this.article();
    if (!art) return '';
    return art.photoTitle?.trim() || this.displayTitle();
  });

  formattedDate = computed(() => {
    const art = this.article();
    return this.formatDate(art?.creationDate);
  });

  hasPrevNextNav = computed(
    () => this.previousArticleId() !== null || this.nextArticleId() !== null
  );

  private currentArticleId = 0;
  private requestVersion = 0;

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.articleService.loadFavorites().subscribe();
    }
    if (this.id) {
      this.fetchArticle(Number(this.id));
      return;
    }

    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const rawId = params.get('id');
        this.fetchArticle(Number(rawId));
      });
  }

  fetchArticle(id: number): void {
    const requestVersion = ++this.requestVersion;
    if (!id || isNaN(id)) {
      this.hasError.set(true);
      this.errorMessage.set(
        this.isEnglish() ? 'Invalid article ID' : 'رقم المقال غير صحيح'
      );
      this.isLoading.set(false);
      return;
    }

    this.currentArticleId = id;
    this.isLoading.set(true);
    this.hasError.set(false);
    this.article.set(null);
    this.galleryPhotos.set([]);
    this.rank.set(null);
    this.totalCount.set(null);
    this.previousArticleId.set(null);
    this.nextArticleId.set(null);
    this.favoriteMessage.set(null);

    this.articleService.getArticlePhotos(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((photos) => {
      if (requestVersion === this.requestVersion) {
        this.galleryPhotos.set(photos);
      }
    });

    this.articleService.getArticleDetails(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (requestVersion !== this.requestVersion) return;
        const data = response?.result;
        if (data) {
          this.article.set(data);
          this.rank.set(typeof response.rank === 'number' ? response.rank : null);
          this.totalCount.set(
            typeof response.totalCount === 'number' ? response.totalCount : null
          );
          this.previousArticleId.set(response.previousId ?? null);
          this.nextArticleId.set(response.nextId ?? null);
          this.imageSrc.set(this.articleService.photoUrl(data.photoURL));
          this.updateSeoTags(data);
        } else {
          this.hasError.set(true);
          this.errorMessage.set(
            this.isEnglish() ? 'Article not found' : 'المقال المطلوب غير متوفر'
          );
        }
        this.isLoading.set(false);
      },
      error: (err) => {
        if (requestVersion !== this.requestVersion) return;
        console.error('Error fetching article detail:', err);
        this.hasError.set(true);
        this.errorMessage.set(
          this.isEnglish()
            ? 'Failed to load article details'
            : 'حدث خطأ في تحميل تفاصيل المقال'
        );
        this.isLoading.set(false);
      },
    });
  }

  selectGalleryPhoto(photoUrl: string): void {
    this.imageSrc.set(this.articleService.photoUrl(photoUrl));
  }

  onToggleFavorite(): void {
    const art = this.article();
    if (!art) return;
    if (!this.authService.isAuthenticated()) {
      this.favoriteMessage.set(
        this.isEnglish()
          ? 'Please sign in to save articles.'
          : 'يرجى تسجيل الدخول لحفظ المقالات في المفضلة.'
      );
      return;
    }
    if (this.isFavoriteBusy()) return;
    this.favoriteMessage.set(null);
    this.isFavoriteBusy.set(true);
    this.articleService.toggleFavorite(art.id).subscribe({
      next: () => this.isFavoriteBusy.set(false),
      error: (err: Error) => {
        this.isFavoriteBusy.set(false);
        this.favoriteMessage.set(err.message);
      },
    });
  }

  retry(): void {
    this.fetchArticle(this.currentArticleId);
  }

  onImageError(): void {
    if (this.imageSrc() !== this.articleService.fallbackImageUrl) {
      this.imageSrc.set(this.articleService.fallbackImageUrl);
    }
  }

  formatDate(dateStr: string | undefined): string {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return '';

    const locale = this.isEnglish() ? 'en-US' : 'ar-EG';
    try {
      return new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(date);
    } catch {
      return date.toDateString();
    }
  }

  copyUrl(): void {
    if (typeof window !== 'undefined' && navigator?.clipboard) {
      navigator.clipboard.writeText(window.location.href).then(() => {
        this.isCopied.set(true);
        setTimeout(() => this.isCopied.set(false), 2000);
      });
    }
  }

  private detectLanguage(): 'ar' | 'en' {
    const htmlLang = this.document?.documentElement?.lang?.toLowerCase() ?? 'ar';
    return htmlLang.startsWith('en') ? 'en' : 'ar';
  }

  private updateSeoTags(article: Article): void {
    const title = this.displayTitle();
    if (!title) return;

    const brand = this.isEnglish() ? 'Zahran ZITS' : 'شركة زهران ZITS';
    this.titleService.setTitle(`${title} | ${brand}`);
    this.metaService.updateTag({
      name: 'description',
      content: article.photoDiscription?.trim() || title,
    });
  }
}
