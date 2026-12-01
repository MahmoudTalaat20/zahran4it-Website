import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { Article, ArticleDetailResponse, ArticlesResponse } from '../models/article.model';
import { environment } from '../../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class ArticleService {
  private http = inject(HttpClient);

  readonly baseUrl = environment.apiBase;
  private readonly endpoint = `${this.baseUrl}/api/UArticles`;
  readonly fallbackImageUrl = '/assets/images/product-placeholder.svg';

  /**
   * جلب جميع المقالات
   */
  getArticles(): Observable<Article[]> {
    return this.http.get<ArticlesResponse>(this.endpoint).pipe(
      map((response) => response?.items || [])
    );
  }

  /**
   * جلب تفاصيل مقال محدد بالـ id مع rank و totalCount
   */
  getArticleDetails(id: number): Observable<ArticleDetailResponse> {
    return this.http.get<ArticleDetailResponse>(`${this.endpoint}/${id}`);
  }

  /**
   * جلب تفاصيل مقال محدد بالـ id
   */
  getArticle(id: number): Observable<Article> {
    return this.getArticleDetails(id).pipe(
      map((response) => response?.result ?? (response as unknown as Article))
    );
  }

  /**
   * تركيب المسار النسبي للصورة على الـ Base URL
   */
  photoUrl(path: string | null | undefined): string {
    if (!path) {
      return this.fallbackImageUrl;
    }
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${this.baseUrl}${cleanPath}`;
  }
}
