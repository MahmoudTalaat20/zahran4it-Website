import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpContext, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import {
  Article,
  ArticleDetailResponse,
  ArticleFavoriteItem,
  ArticlePhoto,
} from '../models/article.model';
import { environment } from '../../../../environments/environment';
import { resolveUploadedFileUrl } from '../../../core/utils/media-url.util';
import { AuthService } from '../../../core/services/auth.service';
import { SKIP_GLOBAL_LOADING } from '../../../core/services/loading.service';

interface HomeArticle extends Partial<Article> {
  articleId: number;
}

function record(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
}

function unwrap(raw: unknown): unknown {
  const r = record(raw);
  return r['result'] ?? r['data'] ?? raw;
}

@Injectable({ providedIn: 'root' })
export class ArticleService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private platformId = inject(PLATFORM_ID);

  readonly baseUrl = environment.apiBase;
  private readonly endpoint = `${this.baseUrl}/api/Home/GetArticles`;
  private readonly photosEndpoint = `${this.baseUrl}/api/ArticlePhoto`;
  private readonly favoriteEndpoint = `${this.baseUrl}/api/ArticleFavorite`;
  readonly fallbackImageUrl = '/assets/images/product-placeholder.svg';

  readonly favorites = signal<ArticleFavoriteItem[]>([]);
  private readonly favoriteIdByArticle = signal<Record<number, number>>({});
  readonly favoriteCount = computed(() => Object.keys(this.favoriteIdByArticle()).length);

  // The public Home selection is not the protected administrative article catalog.
  getArticles(): Observable<Article[]> {
    return this.http.get<{ result: HomeArticle[] }>(this.endpoint).pipe(
      map((response) => {
        if (!Array.isArray(response?.result)) throw new Error('Invalid articles response');
        return response.result
          .filter((item) => Number.isSafeInteger(item.articleId) && item.articleId > 0)
          .map((item) => ({
            ...item,
            id: item.articleId,
            title_Ar: item.title_Ar || item.title_En || '',
            discription_Ar: item.discription_Ar || '',
            creationDate: item.creationDate || item.insertedDate || '',
            creator: item.creator || '',
            viewsCount: item.viewsCount ?? 0,
            isInTop: item.isInTop ?? false,
            isArabic: item.isArabic ?? true,
            photoURL: item.photoURL ?? null,
          }));
      })
    );
  }

  getArticleDetails(id: number): Observable<ArticleDetailResponse> {
    return this.getArticles().pipe(
      map((articles) => {
        const index = articles.findIndex((article) => article.id === id);
        if (index < 0) throw new Error('Article not available in the public list');
        return {
          result: articles[index],
          rank: index + 1,
          totalCount: articles.length,
          previousId: articles[index - 1]?.id ?? null,
          nextId: articles[index + 1]?.id ?? null,
        };
      })
    );
  }

  getArticle(id: number): Observable<Article> {
    return this.getArticleDetails(id).pipe(map((response) => response.result));
  }

  /**
   * GET /api/ArticlePhoto?ArticleId={articleId}&SortField=Id
   */
  getArticlePhotos(articleId: number): Observable<ArticlePhoto[]> {
    if (!Number.isSafeInteger(articleId) || articleId <= 0) {
      return of([]);
    }
    const params = new HttpParams()
      .set('ArticleId', articleId.toString())
      .set('PageNumber', '1')
      .set('PageSize', '50')
      .set('SortField', 'Id')
      .set('SortDirection', 'asc');

    return this.http
      .get<unknown>(this.photosEndpoint, {
        params,
        context: new HttpContext().set(SKIP_GLOBAL_LOADING, true),
      })
      .pipe(
        map((raw) => {
          const data = unwrap(raw);
          const body = record(data);
          const items = Array.isArray(data) ? data : body['items'];
          if (!Array.isArray(items)) return [];
          return items
            .map((item): ArticlePhoto | null => {
              const row = record(item);
              const id = Number(row['id']);
              const photoURL = typeof row['photoURL'] === 'string' ? row['photoURL'].trim() : '';
              if (!Number.isSafeInteger(id) || id <= 0 || !photoURL) return null;
              return {
                id,
                articleId: Number(row['articleId']) || articleId,
                photoURL,
                photoTitle: typeof row['photoTitle'] === 'string' ? row['photoTitle'] : null,
                photoDiscription:
                  typeof row['photoDiscription'] === 'string' ? row['photoDiscription'] : null,
              };
            })
            .filter((p): p is ArticlePhoto => p !== null);
        }),
        catchError(() => of([] as ArticlePhoto[]))
      );
  }

  /**
   * GET /api/ArticleFavorite/GetArticleFavouriteByUserId
   */
  loadFavorites(): Observable<ArticleFavoriteItem[]> {
    if (!isPlatformBrowser(this.platformId) || !this.authService.isAuthenticated()) {
      this.favorites.set([]);
      this.favoriteIdByArticle.set({});
      return of([]);
    }

    return this.http
      .get<unknown>(`${this.favoriteEndpoint}/GetArticleFavouriteByUserId`, {
        context: new HttpContext().set(SKIP_GLOBAL_LOADING, true),
      })
      .pipe(
        map((raw) => {
          const data = unwrap(raw);
          const body = record(data);
          const items = Array.isArray(data) ? data : body['items'];
          if (!Array.isArray(items)) return [];
          return items
            .map((item): ArticleFavoriteItem | null => {
              const row = record(item);
              const id = Number(row['id']);
              const articleId = Number(row['articleId']);
              if (!Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(articleId) || articleId <= 0) {
                return null;
              }
              return {
                id,
                articleId,
                userId: Number(row['userId']) || undefined,
                isActive: row['isActive'] !== false,
                title_Ar: typeof row['title_Ar'] === 'string' ? row['title_Ar'] : null,
                title_En: typeof row['title_En'] === 'string' ? row['title_En'] : null,
                discription_Ar: typeof row['discription_Ar'] === 'string' ? row['discription_Ar'] : null,
                photoURL: typeof row['photoURL'] === 'string' ? row['photoURL'] : null,
                creationDate: typeof row['creationDate'] === 'string' ? row['creationDate'] : null,
                viewsCount: typeof row['viewsCount'] === 'number' ? row['viewsCount'] : null,
              };
            })
            .filter((item): item is ArticleFavoriteItem => item !== null && item.isActive !== false);
        }),
        tap((list) => {
          this.favorites.set(list);
          const mapByArticle: Record<number, number> = {};
          for (const item of list) {
            mapByArticle[item.articleId] = item.id;
          }
          this.favoriteIdByArticle.set(mapByArticle);
        }),
        catchError(() => of([] as ArticleFavoriteItem[]))
      );
  }

  isFavorite(articleId: number): boolean {
    return !!this.favoriteIdByArticle()[articleId];
  }

  /**
   * POST /api/ArticleFavorite/Set?ArticleId={articleId}
   */
  addFavorite(articleId: number): Observable<unknown> {
    if (!this.authService.isAuthenticated()) {
      return throwError(() => new Error('يرجى تسجيل الدخول لحفظ المقالات.'));
    }
    const params = new HttpParams().set('ArticleId', articleId.toString());
    return this.http
      .post<unknown>(`${this.favoriteEndpoint}/Set`, { id: 0, isActive: true }, { params })
      .pipe(
        tap((raw) => {
          const data = record(unwrap(raw));
          const createdId = Number(data['id']) || articleId;
          this.favoriteIdByArticle.update((prev) => ({ ...prev, [articleId]: createdId }));
        }),
        catchError((err) => this.handleFavoriteError(err))
      );
  }

  /**
   * DELETE /api/ArticleFavorite/UnSet{id}
   */
  removeFavorite(articleId: number): Observable<unknown> {
    if (!this.authService.isAuthenticated()) {
      return throwError(() => new Error('يرجى تسجيل الدخول لإدارة المقالات المحفوظة.'));
    }
    const favoriteId = this.favoriteIdByArticle()[articleId];
    if (!favoriteId) {
      return of(null);
    }
    return this.http.delete<unknown>(`${this.favoriteEndpoint}/UnSet${favoriteId}`).pipe(
      tap(() => {
        this.favoriteIdByArticle.update((prev) => {
          const next = { ...prev };
          delete next[articleId];
          return next;
        });
        this.favorites.update((prev) => prev.filter((item) => item.articleId !== articleId));
      }),
      catchError((err) => this.handleFavoriteError(err))
    );
  }

  toggleFavorite(articleId: number): Observable<unknown> {
    return this.isFavorite(articleId)
      ? this.removeFavorite(articleId)
      : this.addFavorite(articleId);
  }

  private handleFavoriteError(error: HttpErrorResponse): Observable<never> {
    if (error.status === 401 || error.status === 403) {
      return throwError(() => new Error('يرجى تسجيل الدخول لحفظ المقالات.'));
    }
    return throwError(() => new Error('تعذّر تحديث المفضلة، يرجى المحاولة مرة أخرى.'));
  }

  photoUrl(path: string | null | undefined): string {
    return resolveUploadedFileUrl(path) || this.fallbackImageUrl;
  }
}
