import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ArticleService } from '../../services/article.service';
import { Article } from '../../models/article.model';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-blog-list',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './blog-list.component.html',
  styleUrls: ['./blog-list.component.css'],
})
export class BlogListComponent implements OnInit {
  articleService = inject(ArticleService);
  authService = inject(AuthService);

  articles = signal<Article[]>([]);
  isLoading = signal<boolean>(true);
  hasError = signal<boolean>(false);
  errorMessage = signal<string>('حدث خطأ في تحميل المقالات');
  searchQuery = signal<string>('');
  selectedCategory = signal<string>('');
  showSavedOnly = signal<boolean>(false);
  favoriteBusyId = signal<number | null>(null);
  favoriteNotice = signal<string | null>(null);

  // Pagination: 9 per page
  currentPage = signal<number>(1);
  readonly pageSize = 9;

  // استخراج الفئات ديناميكياً من المقالات المحملة مع حساب عدد كل فئة
  categories = computed(() => {
    const counts: Record<string, number> = {};
    for (const article of this.articles()) {
      const cat = this.getArticleCategory(article);
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  });

  // المقال الرئيسي المميز
  featuredArticle = computed(() => {
    if (this.searchQuery().trim() || this.selectedCategory().trim()) return null;
    const list = this.articles();
    if (list.length === 0) return null;
    return list.find((a) => a.isInTop) || list[0] || null;
  });

  // تصفية المقالات بناءً على البحث والفئة المحددة والمحفوظات
  filteredArticles = computed(() => {
    const featured = this.featuredArticle();
    const query = this.searchQuery().trim().toLowerCase();
    const cat = this.selectedCategory().trim();
    const savedOnly = this.showSavedOnly();

    let list = this.articles();
    if (featured && !savedOnly) {
      list = list.filter((a) => a.id !== featured.id);
    }

    if (savedOnly) {
      list = list.filter((a) => this.articleService.isFavorite(a.id));
    }

    if (cat) {
      list = list.filter((a) => this.getArticleCategory(a) === cat);
    }

    if (query) {
      list = list.filter(
        (a) =>
          a.title_Ar?.toLowerCase().includes(query) ||
          a.discription_Ar?.toLowerCase().includes(query)
      );
    }

    return list;
  });

  // إجمالي الصفحات
  totalPages = computed(() => {
    const total = Math.ceil(this.filteredArticles().length / this.pageSize);
    return total > 0 ? total : 1;
  });

  pages = computed(() => {
    return Array.from({ length: this.totalPages() }, (_, i) => i + 1);
  });

  // مقالات الصفحة الحالية (9 في كل صفحة)
  pagedArticles = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredArticles().slice(start, start + this.pageSize);
  });

  // المقالات الأكثر قراءة للسيدبار
  topReadArticles = computed(() => {
    return [...this.articles()]
      .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
      .slice(0, 3);
  });

  ngOnInit(): void {
    this.loadArticles();
    if (this.authService.isAuthenticated()) {
      this.articleService.loadFavorites().subscribe();
    }
  }

  toggleSavedOnly(): void {
    this.showSavedOnly.update((v) => !v);
    this.currentPage.set(1);
  }

  onToggleFavorite(articleId: number, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.authService.isAuthenticated()) {
      this.favoriteNotice.set('يرجى تسجيل الدخول لحفظ المقالات في المفضلة.');
      return;
    }
    if (this.favoriteBusyId()) return;
    this.favoriteNotice.set(null);
    this.favoriteBusyId.set(articleId);
    this.articleService.toggleFavorite(articleId).subscribe({
      next: () => this.favoriteBusyId.set(null),
      error: (err: Error) => {
        this.favoriteBusyId.set(null);
        this.favoriteNotice.set(err.message);
      },
    });
  }

  loadArticles(): void {
    this.isLoading.set(true);
    this.hasError.set(false);
    this.articleService.getArticles().subscribe({
      next: (items) => {
        this.articles.set(items ?? []);
        this.currentPage.set(1);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error loading articles from API:', err);
        this.articles.set([]);
        this.hasError.set(true);
        this.errorMessage.set('حدث خطأ في تحميل المقالات');
        this.isLoading.set(false);
      },
    });
  }

  onSearchChange(value: string): void {
    this.searchQuery.set(value);
    this.currentPage.set(1);
  }

  toggleCategory(categoryName: string): void {
    if (this.selectedCategory() === categoryName) {
      this.selectedCategory.set('');
    } else {
      this.selectedCategory.set(categoryName);
    }
    this.currentPage.set(1);
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  prevPage(): void {
    if (this.currentPage() > 1) {
      this.currentPage.update((p) => p - 1);
    }
  }

  nextPage(): void {
    if (this.currentPage() < this.totalPages()) {
      this.currentPage.update((p) => p + 1);
    }
  }

  onImageError(event: Event): void {
    const image = event.target as HTMLImageElement;
    if (image.getAttribute('src') !== this.articleService.fallbackImageUrl) {
      image.src = this.articleService.fallbackImageUrl;
    }
  }

  stripHtml(html: string | null | undefined): string {
    if (!html) return '';
    return html.replace(/<[^>]*>?/gm, '').trim();
  }

  getArticleCategory(article: Article): string {
    if (article.photoTitle) return article.photoTitle;
    if (article.title_Ar.includes('مطاعم') || article.title_Ar.includes('كافيه')) return 'المطاعم';
    if (article.title_Ar.includes('صيدلي')) return 'الصيدليات';
    if (article.title_Ar.includes('ملابس')) return 'الملابس';
    if (article.title_Ar.includes('مكتب')) return 'المكتبات';
    if (article.title_Ar.includes('تحديث')) return 'تحديثاتنا';
    return 'أنظمة الكاشير';
  }

  formatArabicDate(dateStr: string | undefined): string {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return '';
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(date);
    } catch {
      const months = [
        'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
        'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
      ];
      return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
    }
  }
}
