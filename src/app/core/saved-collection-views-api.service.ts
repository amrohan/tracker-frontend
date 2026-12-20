import { HttpClient } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";
import { firstValueFrom } from "rxjs";
import { SavedCollectionView, SavedCollectionViewRequest } from "./models";

@Injectable({ providedIn: "root" })
export class SavedCollectionViewsApi {
  private readonly http = inject(HttpClient);

  list(collectionId: string): Promise<SavedCollectionView[]> {
    return firstValueFrom(
      this.http.get<SavedCollectionView[]>(`/api/collections/${collectionId}/saved-views`),
    );
  }

  create(collectionId: string, request: SavedCollectionViewRequest): Promise<SavedCollectionView> {
    return firstValueFrom(
      this.http.post<SavedCollectionView>(`/api/collections/${collectionId}/saved-views`, request),
    );
  }

  update(
    collectionId: string,
    viewId: string,
    request: SavedCollectionViewRequest,
  ): Promise<SavedCollectionView> {
    return firstValueFrom(
      this.http.put<SavedCollectionView>(
        `/api/collections/${collectionId}/saved-views/${viewId}`,
        request,
      ),
    );
  }

  delete(collectionId: string, viewId: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/api/collections/${collectionId}/saved-views/${viewId}`),
    );
  }
}
