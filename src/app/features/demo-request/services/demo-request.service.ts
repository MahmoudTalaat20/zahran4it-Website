import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { DemoRequestPayload } from '../models/demo-request.model';

@Injectable({
  providedIn: 'root',
})
export class DemoRequestService {
  private http = inject(HttpClient);
  private readonly endpoint = `${environment.apiBase}/api/DemoRequests`;

  /**
   * POST /api/DemoRequests
   * Sends the exact customer demo request body without extra fields.
   */
  submitDemoRequest(payload: Omit<DemoRequestPayload, 'id'>): Observable<unknown> {
    const body: DemoRequestPayload = {
      id: 0,
      name: payload.name.trim(),
      email: payload.email.trim(),
      phone: payload.phone.trim(),
      activityType: payload.activityType.trim(),
      companyName: payload.companyName.trim(),
    };

    return this.http.post<unknown>(this.endpoint, body).pipe(
      catchError((error: HttpErrorResponse) => {
        let message = 'تعذر إرسال طلب النسخة التجريبية، يرجى المحاولة مرة أخرى.';
        if (error.error && typeof error.error === 'object') {
          const errObj = error.error as { message?: unknown; title?: unknown };
          if (typeof errObj.message === 'string' && errObj.message.trim() !== '') {
            message = errObj.message;
          } else if (typeof errObj.title === 'string' && errObj.title.trim() !== '') {
            message = errObj.title;
          }
        } else if (typeof error.error === 'string' && error.error.trim() !== '') {
          message = error.error;
        } else if (error.status === 0) {
          message = 'تعذر الاتصال بالخادم، تحقق من اتصال الشبكة.';
        }
        return throwError(() => new Error(message));
      })
    );
  }
}
