import { Injectable, signal } from "@angular/core";

@Injectable({ providedIn: "root" })
export class QuickAddService {
  readonly pendingCollectionId = signal<string | null>(null);

  request(collectionId: string): void {
    this.pendingCollectionId.set(collectionId);
  }

  consume(collectionId: string): boolean {
    if (this.pendingCollectionId() !== collectionId) return false;
    this.pendingCollectionId.set(null);
    return true;
  }

  clear(): void {
    this.pendingCollectionId.set(null);
  }
}
