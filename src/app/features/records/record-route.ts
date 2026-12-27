import {
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzSpinModule } from "ng-zorro-antd/spin";
import { NzTooltipDirective } from "ng-zorro-antd/tooltip";
import { combineLatest } from "rxjs";

import { CollectionContext } from "../../core/collection-context";
import { RecordReference, TrackerRecord } from "../../core/models";
import { RecordsApi } from "../../core/records-api.service";
import { recordLabel } from "../collection/record-list.utils";
import { RecordDetailPanel } from "./record-detail-panel";

@Component({
  selector: "app-record-route",
  imports: [
    RouterLink,
    NzButtonModule,
    NzIconModule,
    NzSpinModule,
    NzTooltipDirective,
    RecordDetailPanel,
  ],
  template: `
    <div class="flex-1 min-h-0 flex flex-col bg-surface">
      @if (loading() && !record()) {
        <div class="flex-1 flex items-center justify-center p-6">
          <nz-spin nzTip="Loading record…" />
        </div>
      } @else if (error()) {
        <div class="flex-1 flex items-center justify-center p-6">
          <div class="empty-state w-full max-w-md">
            <div class="empty-icon-box error-box" aria-hidden="true">
              <nz-icon nzType="search" />
            </div>
            <h3>Record not found</h3>
            <p>{{ error() }}</p>
            <a nz-button nzType="default" [routerLink]="backCommands()">
              <nz-icon nzType="arrow-left" />
              Back to tracker
            </a>
          </div>
        </div>
      } @else if (record(); as r) {
        <!-- Sticky Full-Width Top Bar -->
        <header
          class="shrink-0 h-11 flex items-center justify-between gap-2 border-b border-outline-variant bg-surface px-3 md:px-4"
        >
          <div class="flex items-center gap-2 min-w-0 flex-1">
            <a
              nz-button
              nzType="text"
              nzSize="small"
              class="inline-flex! items-center! justify-center! w-7! h-7! p-0! rounded-md! shrink-0 text-text-muted! hover:text-text!"
              [routerLink]="backCommands()"
              [attr.aria-label]="'Back to ' + collectionName()"
              nz-tooltip
              [nzTooltipTitle]="'Back to ' + collectionName()"
            >
              <nz-icon nzType="arrow-left" />
            </a>

            <div class="min-w-0 flex-1">
              <h1
                class="app-page-title m-0! p-0! text-[15px] md:text-base leading-none! truncate"
              >
                {{ title() }}
              </h1>
            </div>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            @if (mode() === "view") {
              @if (ctx.canEdit()) {
                <button
                  nz-button
                  nzType="default"
                  nzDanger
                  nzSize="small"
                  type="button"
                  class="h-7! px-2.5! rounded-md! text-xs! font-medium!"
                  (click)="panel()?.remove()"
                >
                  Delete
                </button>
              }
              <button
                nz-button
                nzType="default"
                nzSize="small"
                type="button"
                class="inline-flex! items-center! justify-center! w-7! h-7! p-0! rounded-md!"
                (click)="panel()?.shareRecord()"
                nz-tooltip="Share record"
                aria-label="Share record"
              >
                <nz-icon nzType="share-alt" class="text-[13px]" />
              </button>
              @if (ctx.canEdit()) {
                <button
                  nz-button
                  nzType="primary"
                  nzSize="small"
                  type="button"
                  class="h-7! px-2.5! rounded-md! text-xs! font-semibold!"
                  (click)="panel()?.switchToEdit()"
                >
                  Edit
                </button>
              }
            } @else {
              <button
                nz-button
                nzType="default"
                nzSize="small"
                type="button"
                class="h-7! px-2.5! rounded-md! text-xs! font-medium!"
                [disabled]="saving()"
                (click)="panel()?.cancelEdit()"
              >
                Cancel
              </button>
              <button
                nz-button
                nzType="primary"
                nzSize="small"
                type="button"
                class="h-7! px-2.5! rounded-md! text-xs! font-semibold!"
                [nzLoading]="saving()"
                [disabled]="saving()"
                (click)="panel()?.submitForm()"
              >
                {{ saving() ? "Saving…" : "Save changes" }}
              </button>
            }
          </div>
        </header>

        <!-- Full-Page Scrollable Body -->
        <div
          class="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-[calc(36px+env(safe-area-inset-bottom))]"
        >
          <div class="w-full max-w-6xl mx-auto">
            <app-record-detail-panel
              layout="page"
              [mode]="mode()"
              [record]="r"
              [references]="references()"
              (saved)="onSaved($event)"
              (deleted)="onDeleted()"
              (editRequested)="switchToEdit()"
              (cancelRequested)="switchToView()"
            />
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1 1 0%;
      min-height: 0;
    }
  `,
})
export class RecordRoute {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly records = inject(RecordsApi);
  protected readonly ctx = inject(CollectionContext);

  protected readonly panel = viewChild(RecordDetailPanel);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly record = signal<TrackerRecord | undefined>(undefined);
  protected readonly references = signal<Record<string, RecordReference>>({});
  private readonly requestedMode = signal<"view" | "edit">("view");

  protected readonly mode = computed<"view" | "edit">(() =>
    this.requestedMode() === "edit" && this.ctx.canEdit() ? "edit" : "view",
  );
  protected readonly saving = computed(() => this.panel()?.saving() ?? false);

  protected readonly collectionName = computed(
    () => this.ctx.detail.value()?.name ?? "tracker",
  );

  protected readonly backCommands = computed(() => {
    const id = this.ctx.id() ?? this.route.snapshot.paramMap.get("id");
    return id ? ["/collections", id] : ["/"];
  });

  protected readonly title = computed(() => {
    const r = this.record();
    const titleKey = this.ctx.titleField()?.key;
    if (this.mode() === "edit") {
      const name = r ? recordLabel(r, titleKey, "record") : "record";
      return `Edit ${name}`;
    }
    return r ? recordLabel(r, titleKey, "Record") : "Record";
  });

  private request = 0;
  private loadedRecordId: string | null = null;

  constructor() {
    const navState = this.router.currentNavigation()?.extras.state as
      | { record?: TrackerRecord; references?: Record<string, RecordReference> }
      | undefined;

    if (navState?.record) {
      this.record.set(navState.record);
      this.references.set(navState.references ?? {});
      this.loading.set(false);
    }

    combineLatest([this.route.paramMap, this.route.queryParamMap])
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(([params, queryParams]) => {
        const modeParam = queryParams.get("mode");
        this.requestedMode.set(modeParam === "edit" ? "edit" : "view");

        const recordId = params.get("recordId");
        const collectionId = params.get("id");
        if (recordId && recordId !== this.loadedRecordId) {
          this.loadedRecordId = recordId;
          void this.loadRecord(recordId, collectionId);
        }
      });
  }

  private async loadRecord(
    recordId: string,
    collectionId: string | null,
  ): Promise<void> {
    const request = ++this.request;
    this.error.set(null);

    if (this.record()?.id !== recordId) {
      this.record.set(undefined);
      this.references.set({});
      this.loading.set(true);
    }

    try {
      const detail = await this.records.get(recordId);
      if (request !== this.request) return;

      if (!collectionId || detail.record.collectionId !== collectionId) {
        this.error.set("This record does not belong to this tracker.");
        this.record.set(undefined);
        return;
      }

      this.record.set(detail.record);
      this.references.set(detail.references ?? {});
    } catch {
      if (request !== this.request) return;
      this.record.set(undefined);
      this.error.set("Could not open this record. The link may be invalid.");
    } finally {
      if (request === this.request) {
        this.loading.set(false);
      }
    }
  }

  protected switchToEdit(): void {
    this.requestedMode.set("edit");
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { mode: "edit" },
      queryParamsHandling: "merge",
      replaceUrl: true,
    });
  }

  protected switchToView(): void {
    this.requestedMode.set("view");
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { mode: null },
      queryParamsHandling: "merge",
      replaceUrl: true,
    });
  }

  protected onSaved(event: {
    record?: TrackerRecord;
    references: Record<string, RecordReference>;
    created: boolean;
  }): void {
    if (event.record) {
      this.record.set(event.record);
      this.references.set(event.references);
    }
    this.switchToView();
  }

  protected onDeleted(): void {
    void this.router.navigate(this.backCommands());
  }
}
