import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { OurTeamsResponse, TeamMember } from '../models/team-member.model';

@Injectable({
  providedIn: 'root',
})
export class OurTeamsService {
  private http = inject(HttpClient);

  readonly baseUrl = environment.apiBase;
  private readonly endpoint = `${this.baseUrl}/api/OurTeams`;

  getTeamMembers(): Observable<TeamMember[]> {
    return this.http.get<OurTeamsResponse>(this.endpoint).pipe(
      map((response) => response?.items ?? [])
    );
  }

  photoUrl(path: string | null | undefined): string | null {
    if (!path) {
      return null;
    }
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${this.baseUrl}${cleanPath}`;
  }
}
