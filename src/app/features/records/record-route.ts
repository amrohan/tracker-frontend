import { Component, DestroyRef, inject } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";
import { Notify } from "../../core/notify.service";
import { RecordsApi } from "../../core/records-api.service";
import { CollectionContext } from "../../core/collection-context";

@Component({
  selector: "app-record-route",
  template: "",
})
export class RecordRoute {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly records = inject(RecordsApi);
  private readonly context = inject(CollectionContext);
  private readonly notify = inject(Notify);
  private request = 0;

  constructor() {
    this.route.paramMap
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((params) => {
        const recordId = params.get("recordId");
        if (recordId) void this.openRecord(recordId);
      });
  }

  private async openRecord(recordId: string): Promise<void> {
    const request = ++this.request;
    try {
      const detail = await this.records.get(recordId);
      if (request !== this.request) return;

      const collectionId = this.route.snapshot.paramMap.get("id");
      if (!collectionId || detail.record.collectionId !== collectionId) {
        throw new Error("The record does not belong to this tracker.");
      }

      this.context.openView(detail.record, detail.references);
      await this.router.navigate(["/collections", collectionId], {
        replaceUrl: true,
      });
    } catch {
      if (request !== this.request) return;
      this.notify.error("Could not open this record. The link may be invalid.");
      const collectionId = this.route.snapshot.paramMap.get("id");
      if (collectionId) {
        await this.router.navigate(["/collections", collectionId], {
          replaceUrl: true,
        });
      }
    }
  }
}
