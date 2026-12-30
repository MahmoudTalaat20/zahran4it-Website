import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ArticleService } from './article.service';

describe('ArticleService public contract', () => {
  let service: ArticleService;
  let http: HttpTestingController;
  const articles = [{ articleId: 7, title_Ar: 'Article', insertedDate: '2026-12-22', viewsCount: 6 }, { articleId: 9, title_Ar: 'Next' }];
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ArticleService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('maps the public articleId and insertedDate without calling the admin API', () => {
    service.getArticles().subscribe(rows => {
      expect(rows.map(row => row.id)).toEqual([7, 9]);
      expect(rows[0].creationDate).toBe('2026-12-22');
    });
    http.expectOne(r => r.url.endsWith('/api/Home/GetArticles')).flush({ result: articles });
  });
  it('uses real IDs for adjacent public articles', () => {
    service.getArticleDetails(7).subscribe(detail => {
      expect(detail.result.id).toBe(7);
      expect(detail.nextId).toBe(9);
      expect(detail.previousId).toBeNull();
    });
    http.expectOne(r => r.url.endsWith('/api/Home/GetArticles')).flush({ result: articles });
  });
  it('does not substitute a different article for an unavailable ID', () => {
    service.getArticleDetails(8).subscribe({
      next: () => { throw new Error('Unexpected article'); },
      error: error => expect(error.message).toContain('not available'),
    });
    http.expectOne(r => r.url.endsWith('/api/Home/GetArticles')).flush({ result: articles });
  });
  it('supports a valid empty list and rejects an invalid response', () => {
    service.getArticles().subscribe(rows => expect(rows).toEqual([]));
    http.expectOne(r => r.url.endsWith('/api/Home/GetArticles')).flush({ result: [] });
    service.getArticles().subscribe({ error: error => expect(error.message).toContain('Invalid') });
    http.expectOne(r => r.url.endsWith('/api/Home/GetArticles')).flush({});
  });
});
