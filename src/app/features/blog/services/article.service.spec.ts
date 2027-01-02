import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ArticleService } from './article.service';
import { AuthService } from '../../../core/services/auth.service';
import { environment } from '../../../../environments/environment';

describe('ArticleService (Photos & Favorites)', () => {
  let service: ArticleService;
  let http: HttpTestingController;
  const base = `${environment.apiBase}/api`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: () => true,
          },
        },
      ],
    });
    service = TestBed.inject(ArticleService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads article gallery photos using ArticleId and SortField=Id', () => {
    service.getArticlePhotos(7).subscribe((photos) => {
      expect(photos.length).toBe(1);
      expect(photos[0].photoURL).toBe('ArticlePhotos/p1.png');
    });

    const req = http.expectOne((r) => r.url === `${base}/ArticlePhoto`);
    expect(req.request.params.get('ArticleId')).toBe('7');
    expect(req.request.params.get('SortField')).toBe('Id');
    req.flush({
      items: [{ id: 1, articleId: 7, photoURL: 'ArticlePhotos/p1.png' }],
    });
  });

  it('loads, adds, and removes article favorites matching Swagger endpoints', () => {
    service.loadFavorites().subscribe((favs) => {
      expect(favs.length).toBe(1);
      expect(service.isFavorite(7)).toBe(true);
      expect(service.favoriteCount()).toBe(1);
    });

    const getReq = http.expectOne(`${base}/ArticleFavorite/GetArticleFavouriteByUserId`);
    getReq.flush({ result: [{ id: 55, articleId: 7, isActive: true }] });

    service.removeFavorite(7).subscribe(() => {
      expect(service.isFavorite(7)).toBe(false);
    });

    const delReq = http.expectOne(`${base}/ArticleFavorite/UnSet55`);
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({});

    service.addFavorite(9).subscribe(() => {
      expect(service.isFavorite(9)).toBe(true);
    });

    const postReq = http.expectOne((r) => r.url === `${base}/ArticleFavorite/Set`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.params.get('ArticleId')).toBe('9');
    expect(postReq.request.body).toEqual({ id: 0, isActive: true });
    postReq.flush({ result: { id: 60 } });
  });
});
