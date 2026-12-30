import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { Article, ArticleDetailResponse } from '../models/article.model';
import { environment } from '../../../../environments/environment';

interface HomeArticle extends Partial<Article> { articleId: number; }

@Injectable({ providedIn: 'root' })
export class ArticleService {
  private http = inject(HttpClient);
  readonly baseUrl = environment.apiBase;
  private readonly endpoint = `${this.baseUrl}/api/Home/GetArticles`;
  readonly fallbackImageUrl = '/assets/images/product-placeholder.svg';

  // The public Home selection is not the protected administrative article catalog.
  getArticles(): Observable<Article[]> {
    return this.http.get<{ result: HomeArticle[] }>(this.endpoint).pipe(
      map(response => {
        if (!Array.isArray(response?.result)) throw new Error('Invalid articles response');
        return response.result
          .filter(item => Number.isSafeInteger(item.articleId) && item.articleId > 0)
          .map(item => ({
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
    return this.getArticles().pipe(map(articles => {
      const index = articles.findIndex(article => article.id === id);
      if (index < 0) throw new Error('Article not available in the public list');
      return {
        result: articles[index],
        rank: index + 1,
        totalCount: articles.length,
        previousId: articles[index - 1]?.id ?? null,
        nextId: articles[index + 1]?.id ?? null,
      };
    }));
  }

  getArticle(id: number): Observable<Article> {
    return this.getArticleDetails(id).pipe(map(response => response.result));
  }

  photoUrl(path: string | null | undefined): string {
    const clean = path?.trim();
    if (!clean || /^(null|string|undefined)$/i.test(clean)) return this.fallbackImageUrl;
    if (/^https?:\/\//i.test(clean)) return clean;
    return `${this.baseUrl}${clean.startsWith('/') ? clean : '/' + clean}`;
  }
}
