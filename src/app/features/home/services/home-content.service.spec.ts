import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { HomeComponent } from '../components/home/home.component';
import { HomeContentService } from './home-content.service';

describe('Home API', () => {
  function setup() {
    TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const request = (name: string) => http.expectOne((r) => r.url.endsWith('/api/Home/' + name));
    return {
      fixture,
      http,
      request,
      el: fixture.nativeElement as HTMLElement,
      content: TestBed.inject(HomeContentService),
    };
  }
  it('uses result slides when the settings image fails and skips null URLs', () => {
    const { fixture, http, request, el } = setup();
    request('GetHomeSettings').flush({ lpImagePath: '/HomeSettings/unavailable.png' });
    request('GetAllCurrentServices').flush({ result: [] });
    fixture.detectChanges();
    el.querySelector('figure img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    request('GetLandSectionPhotos').flush({
      result: [
        { photoUrl: '/LandSectionPhotos/first.png' },
        { photoUrl: null },
        { photoUrl: '/LandSectionPhotos/last.png' },
      ],
    });
    fixture.detectChanges();
    const src = () => el.querySelector('figure img')?.getAttribute('src');
    expect(src()).toContain('/uploadedFiles/LandSectionPhotos/first.png');
    const next = el.querySelector<HTMLButtonElement>('figcaption > button:last-child')!;
    next.click();
    fixture.detectChanges();
    expect(src()).toContain('/LandSectionPhotos/last.png');
    next.click();
    fixture.detectChanges();
    expect(src()).toContain('/uploadedFiles/LandSectionPhotos/first.png');
    flushCatalog(http);
    flushCatalog(http);
    http.match(r => r.url.endsWith('/api/UPrograms')).forEach(r => r.flush({ items: [] }));
    http.match(r => r.url.includes('/api/ProductRating')).forEach(r => r.flush({ result: [] }));
    http.verify();
  });

  it('renders the three response formats and skips missing photos', () => {
    const { fixture, http, request, el, content } = setup();
    request('GetHomeSettings').flush({
      lpTitle_Ar: 'عنوان تجريبي',
      lpImagePath: '/HomeSettings/test.png',
      ourNumbers: '+20 100 000 0000',
      facebookLink: 'https://www.facebook.com/',
      showHowWeWorkInHome: false,
    });
    request('GetLandSectionPhotos').flush({
      items: [{ photoUrl: null }, { photoUrl: '/LandSectionPhotos/second.png' }],
    });
    request('GetAllCurrentServices').flush({
      result: [{ title_Ar: 'شاشات', url: 'Screens', iconUrl: 'Screens' }],
    });
    fixture.detectChanges();
    expect(el.querySelector('h1')?.textContent).toContain('عنوان تجريبي');
    expect(content.phones()[0]).toBe('+201000000000');
    expect(content.links().facebook).toContain('Zahran4it');
    expect(el.querySelector('figure img')?.getAttribute('src')).toContain('/HomeSettings/test.png');
    el.querySelector('figure img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(el.querySelector('figure img')?.getAttribute('src')).toContain(
      '/LandSectionPhotos/second.png',
    );
    expect(el.querySelectorAll('.service-bento-card').length).toBe(1);
    expect(el.querySelector('.service-bento-card')?.getAttribute('href')).toBe('/products');
    expect(el.querySelector('.service-bento-card img')).toBeNull();
    flushCatalog(http);
    flushCatalog(http);
    http.match(r => r.url.includes('/api/ProductRating')).forEach(r => r.flush({ result: [] }));
    http.verify();
  });
  it('isolates network failures and hides empty services', () => {
    const { fixture, http, request, el } = setup();
    for (const name of ['GetHomeSettings', 'GetLandSectionPhotos'])
      request(name).flush(null, { status: 500, statusText: 'Error' });
    request('GetAllCurrentServices').flush({ result: [] });
    fixture.detectChanges();
    expect(el.querySelector('h1')?.textContent).toContain('أنظمة ذكية');
    expect(el.querySelector('figure')).toBeNull();
    expect(el.querySelector('#services')).toBeNull();
    expect(el.querySelector('a[href="#services"]')).toBeNull();
    flushCatalog(http);
    flushCatalog(http);
    http.match(r => r.url.includes('/api/ProductRating')).forEach(r => r.flush({ result: [] }));
    http.verify();
  });
  function flushCatalog(http: HttpTestingController) {
    http
      .match((r) =>
        /\/Home\/Get(Programs|Brands|Categories|Articles|Clients|Reviews|HWWSections|AllPackages|All(Offer|BestSeller|NewArrival)Products)(\?|$)/.test(
          r.url,
        ),
      )
      .forEach((r) => r.flush({ result: [] }));
  }
  it('renders featured categories, preferred program and product tabs independently', () => {
    const { fixture, http, request, el } = setup();
    request('GetHomeSettings').flush({ defaultProgrammId: 1 });
    request('GetAllCurrentServices').flush({ result: [] });
    request('GetLandSectionPhotos').flush({ result: [] });
    fixture.detectChanges();
    request('GetPrograms').flush({
      result: [
        { programId: 2, name_Ar: 'second' },
        { programId: 1, name_Ar: 'first' },
      ],
    });
    http
      .expectOne((r) => r.url.includes('/GetCategories?'))
      .flush({
        items: [
          { id: 1, name_EN: 'POS', isInTop5: true },
          { id: 2, name_Ar: 'Other', isInTop5: false },
        ],
      });
    request('GetBrands').flush(null, { status: 500, statusText: 'Error' });
    for (const [i, path] of ['Offer', 'NewArrival', 'BestSeller'].entries()) {
      request('GetAll' + path + 'Products').flush({
        result: [
          { id: i + 1, name_Ar: path, photoURL: 'string', oldPrice: 10, newPrice: 20, isOffer: true },
        ],
      });
    }
    fixture.detectChanges();
    const root = el.querySelector('app-home-catalog')!;
    expect(root.querySelector('h3')?.textContent).toContain('first');
    http.expectOne(r => r.url.endsWith('/api/UPrograms')).flush({ items: [{ id: 1, programId: 2, description1: '<p>Real program description</p>' }] });
    fixture.detectChanges();
    expect(root.querySelector('.excerpt')?.textContent).toContain('Real program description');
    expect(root.querySelectorAll('a[href*="categoryId="]').length).toBe(1);
    expect(root.querySelector('.tile img')).toBeNull();
    expect(root.querySelector('app-product-card')?.textContent).toContain('Offer');
    root.querySelectorAll<HTMLButtonElement>('button')[2].click();
    fixture.detectChanges();
    expect(root.querySelector('app-product-card')?.textContent).toContain('BestSeller');
    flushCatalog(http);
    http.match(r => r.url.includes('/api/ProductRating')).forEach(r => r.flush({ result: [] }));
    http.verify();
  });
  it('renders configured content and counts without exposing client contact details', () => {
    const { fixture, http, request, el } = setup();
    request('GetHomeSettings').flush({ showArticlesInHome: true, homeArticlesCount: 1,
      showClientsInHome: true, homeClientsCount: 1, showClientsReviews: false });
    request('GetAllCurrentServices').flush({ result: [] });
    request('GetLandSectionPhotos').flush({ result: [] });
    fixture.detectChanges();
    request('GetArticles').flush({ result: [{ articleId: 1, title_Ar: 'First article' }, { articleId: 2, title_Ar: 'Second article' }] });
    request('GetClients').flush({ result: [{ companyName: 'First client', phone: '01234567890' }, { companyName: 'Second client' }] });
    request('GetHWWSections').flush({ result: [{ title_Ar: 'First step', discription_Ar: 'Step body' }] });
    request('GetAllPackages').flush({ result: [{ id: 9, name_Ar: 'Valid package', final: 100, isValid: true }, { id: 10, name_Ar: 'Invalid package', final: 0, isValid: false }] });
    http.expectNone(r => r.url.endsWith('/GetReviews'));
    flushCatalog(http);
    fixture.detectChanges();
    expect(el.textContent).toContain('First article');
    expect(el.textContent).not.toContain('Second article');
    expect(el.textContent).toContain('First client');
    expect(el.textContent).not.toContain('Second client');
    expect(el.textContent).not.toContain('01234567890');
    expect(el.textContent).toContain('First step');
    expect(el.textContent).toContain('Valid package');
    expect(el.textContent).not.toContain('Invalid package');
    http.verify();
  });
  it('skips disabled groups and hides empty sections', () => {
    const { fixture, http, request, el } = setup();
    request('GetHomeSettings').flush({
      showOurProgrammesInHome: false,
      showTodayOffer: false,
      showBestSeller: false,
      showRecentlyArrived: false,
    });
    request('GetAllCurrentServices').flush({ result: [] });
    request('GetLandSectionPhotos').flush({ result: [] });
    fixture.detectChanges();
    request('GetBrands').flush({ result: [] });
    http.expectOne((r) => r.url.includes('/GetCategories?')).flush({ items: [] });
    fixture.detectChanges();
    expect(el.querySelector('app-home-catalog section')).toBeNull();
    flushCatalog(http);
    http.match(r => r.url.includes('/api/ProductRating')).forEach(r => r.flush({ result: [] }));
    http.verify();
  });
});
