import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ProgramPhotoItem, ProgramPhotosResponse } from '../models/program-photo.model';

@Injectable({
  providedIn: 'root',
})
export class ProgramPhotoService {
  private http = inject(HttpClient);

  readonly baseUrl = environment.apiBase;
  private readonly endpoint = `${this.baseUrl}/api/ProgramPhotos`;

  /**
   * جلب قائمة صور البرامج
   * @param pageNumber رقم الصفحة (اختياري)
   * @param pageSize عدد العناصر في الصفحة (اختياري)
   */
  getPhotos(pageNumber?: number, pageSize?: number): Observable<ProgramPhotoItem[]> {
    let params = new HttpParams();
    if (pageNumber !== undefined) {
      params = params.set('PageNumber', pageNumber.toString());
    }
    if (pageSize !== undefined) {
      params = params.set('PageSize', pageSize.toString());
    }

    return this.http
      .get<ProgramPhotosResponse>(this.endpoint, { params })
      .pipe(map((res) => res?.items || []));
  }

  /**
   * جلب الـ Response الكامل مع الـ items والـ pagination metadata
   */
  getPhotosResponse(pageNumber?: number, pageSize?: number): Observable<ProgramPhotosResponse> {
    let params = new HttpParams();
    if (pageNumber !== undefined) {
      params = params.set('PageNumber', pageNumber.toString());
    }
    if (pageSize !== undefined) {
      params = params.set('PageSize', pageSize.toString());
    }

    return this.http.get<ProgramPhotosResponse>(this.endpoint, { params });
  }

  /**
   * جلب صورة محددة بالـ id
   */
  getPhotoById(id: number): Observable<ProgramPhotoItem> {
    return this.http.get<ProgramPhotoItem>(`${this.endpoint}/${id}`);
  }

  /**
   * تركيب الرابط النسبي للصورة على الـ Base URL
   */
  photoUrl(path: string | null | undefined): string {
    if (!path || path.trim() === '') {
      return '/logo.png';
    }
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${this.baseUrl}${cleanPath}`;
  }
}
