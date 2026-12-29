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
    expect(src()).toContain('/LandSectionPhotos/first.png');
    const next = el.querySelector<HTMLButtonElement>('figcaption button:last-child')!;
    next.click();
    fixture.detectChanges();
    expect(src()).toContain('/LandSectionPhotos/last.png');
    next.click();
    fixture.detectChanges();
    expect(src()).toContain('/LandSectionPhotos/first.png');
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
    http.verify();
  });
});
