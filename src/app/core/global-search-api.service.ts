import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { GlobalSearchResponse } from './models';

@Service()
export class GlobalSearchApi {
  private readonly http = inject(HttpClient);

  search$(query: string): Observable<GlobalSearchResponse> {
    return this.http.get<GlobalSearchResponse>('/api/search', {
      params: { q: query },
    });
  }
}
