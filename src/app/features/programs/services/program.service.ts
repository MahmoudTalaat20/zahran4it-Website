import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Observable, map, expand, EMPTY, reduce } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_GLOBAL_LOADING } from '../../../core/services/loading.service';
import { resolveUploadedFileUrl } from '../../../core/utils/media-url.util';
import {
  Program,
  ProgramPhoto,
  ProgramFeature,
  ProgramActivity,
  ProgramsResponse,
  Result,
} from '../models/program.model';

@Injectable({
  providedIn: 'root',
})
export class ProgramService {
  private http = inject(HttpClient);

  readonly baseUrl = environment.apiBase;
  private readonly endpoint = `${this.baseUrl}/api/UPrograms`;

  /**
   * جلب جميع البرامج مرتبة حسب rowNo
   */
  getPrograms(background = false): Observable<Program[]> {
    const page = (PageNumber: number) => this.http.get<ProgramsResponse>(this.endpoint, {
      params: { PageNumber, PageSize: 50, SortField: 'Id', SortDirection: 'asc' },
      context: new HttpContext().set(SKIP_GLOBAL_LOADING, background),
    });
    return page(1).pipe(
      expand((res, index) => index + 1 < (res.totalPages ?? 1) && res.items?.length ? page(index + 2) : EMPTY),
      reduce((list, res) => list.concat(res.items || []), [] as Program[]),
      map((list) => {
        return [...list].sort((a, b) => (a.rowNo ?? a.id) - (b.rowNo ?? b.id));
      })
    );
  }

  /**
   * جلب تفاصيل برنامج محدد بالـ id
   */
  getProgram(id: number): Observable<Program> {
    return this.http
      .get<Result<Program>>(`${this.endpoint}/${id}`)
      .pipe(map((res) => res.result));
  }

  /**
   * جلب صور البرنامج
   */
  getPhotos(programId: number): Observable<ProgramPhoto[]> {
    const params = new HttpParams().set('ProgramId', programId.toString());
    return this.http
      .get<Result<ProgramPhoto[]>>(`${this.endpoint}/GetPhotosByBrogramId`, { params })
      .pipe(map((res) => res?.result || []));
  }

  /**
   * جلب مميزات البرنامج
   */
  getFeatures(programId: number): Observable<ProgramFeature[]> {
    const params = new HttpParams().set('ProgramId', programId.toString());
    return this.http
      .get<Result<ProgramFeature[]>>(`${this.endpoint}/GetFeaturesByBrogramId`, { params })
      .pipe(map((res) => res?.result || []));
  }

  /**
   * جلب أنشطة البرنامج
   */
  getActivities(programId: number): Observable<ProgramActivity[]> {
    const params = new HttpParams().set('ProgramId', programId.toString());
    return this.http
      .get<Result<ProgramActivity[]>>(`${this.endpoint}/GetActivitiesByBrogramId`, { params })
      .pipe(map((res) => res?.result || []));
  }

  /**
   * تركيب الرابط النسبي للصورة على الـ Base URL
   */
  photoUrl(path: string | null | undefined): string {
    return resolveUploadedFileUrl(path) || '/logo.png';
  }
}
