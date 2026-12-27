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
import { TrackerIcon } from "../../shared/tracker-icon";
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
    TrackerIcon,
    RecordDetailPanel,
  ],
  template: `
    <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain">
      <div
        class="mx-auto w-full max-w-3xl px-3 sm:px-6 py-4 sm:py-6 pb-[calc(32px+env(safe-area-inset-bottom))]"
      >
        <!-- Top Back Navigation -->
        <div class="mb-3 flex items-center justify-between gap-2">
          <a
            nz-button
            nzType="text"
            class="inline-flex! items-center! gap-1.5! -ml-2! text-text-muted! hover:text-text!"
            [routerLink]="backCommands()"
          >
            <nz-icon nzType="arrow-left" />
            <span>Back to {{ collectionName() }}</span>
          </a>
        </div>

        @if (loading() && !record()) {
          <div
            class="flex min-h-60 items-center justify-center rounded-xl border border-outline-variant bg-surface"
          >
            <nz-spin nzTip="Loading record…" />
          </div>
        } @else if (error()) {
          <div
            class="empty-state w-full rounded-xl border border-outline-variant bg-surface py-12"
          >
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
        } @else if (record(); as r) {
          <article
            class="rounded-xl border border-outline-variant bg-surface shadow-xs overflow-hidden"
          >
            <!-- Record Header -->
            <header
              class="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant px-4 sm:px-6 py-4"
            >
              <div class="min-w-0 flex-1">
                @if (ctx.detail.value(); as col) {
                  <p
                    class="m-0 mb-1 flex items-center gap-1.5 text-xs font-semibold text-text-muted"
                  >
                    @if (col.icon) {
                      <app-tracker-icon [icon]="col.icon" />
                    }
                    <span class="truncate">{{ col.name }}</span>
                  </p>
                }
                <h1
                  class="m-0 text-lg sm:text-xl font-bold leading-snug text-text break-words"
                >
                  {{ title() }}
                </h1>
              </div>

              <div class="flex items-center gap-2 shrink-0">
                @if (mode() === "view") {
                  @if (ctx.canEdit()) {
                    <button
                      nz-button
                      nzType="default"
                      nzDanger
                      type="button"
                      (click)="panel()?.remove()"
                    >
                      Delete
                    </button>
                  }
                  <button
                    nz-button
                    nzType="default"
                    type="button"
                    (click)="panel()?.shareRecord()"
                    nz-tooltip="Share record"
                    aria-label="Share record"
                  >
                    <nz-icon nzType="share-alt" />
                  </button>
                  @if (ctx.canEdit()) {
                    <button
                      nz-button
                      nzType="primary"
                      type="button"
                      (click)="panel()?.switchToEdit()"
                    >
                      Edit
                    </button>
                  }
                } @else {
                  <button
                    nz-button
                    nzType="default"
                    type="button"
                    [disabled]="saving()"
                    (click)="panel()?.cancelEdit()"
                  >
                    Cancel
                  </button>
                  <button
                    nz-button
                    nzType="primary"
                    type="button"
                    [nzLoading]="saving()"
                    [disabled]="saving()"
                    (click)="panel()?.submitForm()"
                  >
                    {{ saving() ? "Saving…" : "Save changes" }}
                  </button>
                }
              </div>
            </header>

            <!-- Record Body -->
            <div class="p-4 sm:p-6">
              <app-record-detail-panel
                [mode]="mode()"
                [record]="r"
                [references]="references()"
                (saved)="onSaved($event)"
                (deleted)="onDeleted()"
                (editRequested)="switchToEdit()"
                (cancelRequested)="switchToView()"
              />
            </div>
          </article>
        }
      </div>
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
