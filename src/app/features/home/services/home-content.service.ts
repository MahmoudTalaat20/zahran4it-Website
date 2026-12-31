import { afterNextRender, computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { catchError, map, of, timeout } from 'rxjs';
import { resolveUploadedFileUrl } from '../../../core/utils/media-url.util';
import { environment } from '../../../../environments/environment';
import { SKIP_GLOBAL_LOADING } from '../../../core/services/loading.service';
import type { CurrentService, HomeSettings, LandingPhoto } from '../models/home-content.model';

export function textValue(value: unknown) {
  return typeof value === 'string' && !/^(string|null|undefined)$/i.test(value.trim()) ? value.trim() : '';
}
export function imageUrl(value: unknown) {
  const path = textValue(value);
  if (!path || !/^(?:https?:\/\/|\/(?!\/)|[\w-]+\/)/i.test(path) || path.includes('\\')) return '';
  try {
    const resolved = resolveUploadedFileUrl(path);
    if (!resolved) return '';
    const u = new URL(resolved, environment.apiBase + '/');
    return ['http:', 'https:'].includes(u.protocol) ? u.href : '';
  } catch {
    return '';
  }
}
function social(value: unknown, fallback: string, hosts: string[]) {
  try {
    const url = new URL(textValue(value));
    if (
      url.protocol === 'https:' &&
      hosts.includes(url.hostname.replace(/^www\./, '')) &&
      url.pathname.length > 1
    )
      return url.href;
  } catch {}
  return fallback;
}
@Injectable({ providedIn: 'root' })
export class HomeContentService {
  private http = inject(HttpClient);
  private config = signal<HomeSettings>({});
  readonly ready = signal(false);
  readonly settings = this.config.asReadonly();
  readonly address = computed(
    () => textValue(this.settings().address) || 'المنطقة 12، بجوار سيتي مول، مدينة السادات، المنوفية',
  );
  readonly phones = computed(() => {
    const numbers = textValue(this.settings().ourNumbers)
      .split(/[,،;|\n/]+/)
      .map((n) => n.replace(/[\s()-]/g, ''))
      .filter((n) => /^\+?\d{7,15}$/.test(n));
    return numbers.length
      ? [...new Set(numbers)]
      : ['01063917687', '01080036398', '01080036399', '01095693139'];
  });
  readonly links = computed(() => {
    const s = this.settings();
    return {
      facebook: social(s.facebookLink, 'https://www.facebook.com/Zahran4it/', ['facebook.com']),
      instagram: social(s.instgramLink, 'https://www.instagram.com/zahran.it/', ['instagram.com']),
      tiktok: social(s.tiktokLink, 'https://www.tiktok.com/@zahran4itsolutions', ['tiktok.com']),
      youtube: social(s.youtubeLink, 'https://www.youtube.com/@zahran4ti', ['youtube.com']),
      whatsapp: social(s.whatsappLink, 'https://wa.me/201063917687', [
        'wa.me',
        'api.whatsapp.com',
        'whatsapp.com',
      ]),
    };
  });
  private refreshVersion = 0;
  constructor() {
    afterNextRender(() => this.refresh());
  }
  refresh() {
    const version = ++this.refreshVersion;
    this.read<HomeSettings & { isDeleted?: boolean }>('GetHomeSettings').subscribe((s) => {
      if (version !== this.refreshVersion) return;
      if (s && !s.isDeleted) {
        const clean = Object.fromEntries(
          Object.entries(s).filter(([, v]) => textValue(v) || typeof v === 'boolean' || typeof v === 'number'),
        );
        this.config.set(clean);
      }
      this.ready.set(true);
    });
  }

  private read<T>(path: string) {
    return this.http
      .get<T>(environment.apiBase + '/api/Home/' + path, {
        context: new HttpContext().set(SKIP_GLOBAL_LOADING, true),
        ...(path === 'GetHomeSettings' ? {cache: 'no-store' as const} : {}),
      })
      .pipe(
        timeout(10000),
        catchError(() => of(null)),
      );
  }
  photos() {
    return this.read<{ result?: LandingPhoto[]; items?: LandingPhoto[] }>('GetLandSectionPhotos').pipe(
      map((r) => {
        if (Array.isArray(r?.result)) return r.result.filter(Boolean);
        return Array.isArray(r?.items) ? r.items.filter(Boolean) : [];
      }),
    );
  }
  services() {
    return this.read<{ result: CurrentService[] }>('GetAllCurrentServices').pipe(
      map((r) => (Array.isArray(r?.result) ? r.result : null)),
    );
  }
  catalog<T>(path: string) {
    return this.read<{result?: T[]; items?: T[]}>(path).pipe(
      map(r => {
        const rows = r?.result ?? r?.items;
        return Array.isArray(rows) ? rows.filter(Boolean) : [];
      }),
    );
  }
}
