import { Component, computed, inject, signal } from "@angular/core";
import { toObservable, takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzInputModule } from "ng-zorro-antd/input";
import { NzModalRef, NZ_MODAL_DATA } from "ng-zorro-antd/modal";
import { NzSpinModule } from "ng-zorro-antd/spin";
import {
  EMPTY,
  Observable,
  combineLatest,
  of,
  timer,
  catchError,
  distinctUntilChanged,
  finalize,
  map,
  switchMap,
  tap,
} from "rxjs";

import { CollectionSummary, TrackerRecord } from "../core/models";
import { GlobalSearchApi } from "../core/global-search-api.service";
import { recordLabel } from "../features/collection/record-list.utils";
import { TrackerIcon } from "./tracker-icon";

export interface GlobalSearchDialogData {
  collections: CollectionSummary[];
}

export type GlobalSearchSelection =
  | { type: "collection"; collectionId: string }
  | { type: "record"; collectionId: string; recordId: string };

interface GlobalRecordResult {
  collection: Pick<CollectionSummary, "id" | "name" | "icon">;
  record: TrackerRecord;
  label: string;
}

@Component({
  selector: "app-global-search-dialog",
  imports: [NzIconModule, NzInputModule, NzSpinModule, TrackerIcon],
  template: `
    <div class="search-dialog">
      <header class="search-header">
        <div class="search-mark" aria-hidden="true">
          <nz-icon nzType="search" />
        </div>
        <div class="search-heading">
          <h2>Search Personal Tracker</h2>
          <p>Find trackers and records in one place.</p>
        </div>
      </header>

      <label class="search-input-wrap">
        <nz-icon nzType="search" aria-hidden="true" />
        <input
          nz-input
          type="search"
          [value]="query()"
          (input)="query.set(text($event))"
          placeholder="Search trackers and records…"
          aria-label="Search trackers and records"
          autocomplete="off"
        />
        @if (loading()) {
          <nz-spin nzSimple nzSize="small" aria-label="Searching" />
        }
      </label>

      @if (query().trim().length < 2) {
        <div class="search-hint">
          <nz-icon nzType="file-search" />
          <span>Type at least 2 characters to search.</span>
        </div>
      } @else {
        <div class="results" aria-live="polite">
          @if (matchingCollections().length > 0) {
            <section aria-label="Matching trackers">
              <h3>Trackers</h3>
              @for (collection of matchingCollections(); track collection.id) {
                <button
                  type="button"
                  class="result-row"
                  (click)="selectCollection(collection.id)"
                >
                  <span class="result-icon">
                    <app-tracker-icon [icon]="collection.icon" />
                  </span>
                  <span class="result-copy">
                    <strong>{{ collection.name }}</strong>
                    <span>{{ collection.description || "Tracker" }}</span>
                  </span>
                  <nz-icon nzType="right" class="result-trailing" />
                </button>
              }
            </section>
          }

          @if (recordResults().length > 0) {
            <section aria-label="Matching records">
              <h3>Records</h3>
              @for (result of recordResults(); track result.record.id) {
                <button
                  type="button"
                  class="result-row"
                  (click)="selectRecord(result)"
                >
                  <span class="result-icon">
                    <app-tracker-icon [icon]="result.collection.icon" />
                  </span>
                  <span class="result-copy">
                    <strong>{{ result.label }}</strong>
                    <span>{{ result.collection.name }}</span>
                  </span>
                  <nz-icon nzType="right" class="result-trailing" />
                </button>
              }
            </section>
          }

          @if (error()) {
            <p class="search-error" role="status">
              Search could not be completed.
              <button type="button" (click)="retry()">Try again</button>
            </p>
          }

          @if (
            !loading() &&
            !error() &&
            matchingCollections().length === 0 &&
            recordResults().length === 0
          ) {
            <div class="search-empty">
              <span class="empty-icon" aria-hidden="true">
                <nz-icon nzType="file-search" />
              </span>
              <strong>No matches found</strong>
              <span>Try another name or keyword.</span>
            </div>
          }
        </div>
      }

      <footer>
        <span>Searches tracker names and record fields</span>
      </footer>
    </div>
  `,
  styles: `
    .search-dialog {
      display: flex;
      flex-direction: column;
      max-height: 82dvh;
      overflow: hidden;
      color: var(--app-text);
    }

    .search-header {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 18px 52px 14px 20px;
      border-bottom: 1px solid var(--app-outline-variant);
    }

    .search-mark {
      display: grid;
      place-items: center;
      width: 38px;
      height: 38px;
      flex: 0 0 auto;
      border-radius: 12px;
      background: var(--app-primary-container);
      color: var(--app-primary);
      font-size: 17px;
    }

    .search-heading {
      min-width: 0;
      flex: 1;
    }

    h2 {
      margin: 0;
      font-size: 0.96rem;
      font-weight: 700;
    }

    .search-heading p {
      margin: 2px 0 0;
      color: var(--app-text-muted);
      font-size: 0.78rem;
    }

    kbd {
      padding: 2px 6px;
      border: 1px solid var(--app-outline-variant);
      border-radius: 5px;
      color: var(--app-text-muted);
      font: inherit;
      font-size: 0.68rem;
    }

    .search-input-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 52px;
      padding: 0 20px;
      border-bottom: 1px solid var(--app-outline-variant);
      color: var(--app-text-muted);
      font-size: 16px;
      transition: border-color 140ms ease;
    }

    .search-input-wrap:focus-within {
      border-bottom-color: var(--app-primary);
    }

    .search-input-wrap:focus-within > nz-icon {
      color: var(--app-primary);
    }

    .search-input-wrap input {
      min-width: 0;
      padding: 0;
      border: 0;
      background: transparent;
      box-shadow: none;
      color: var(--app-text);
      font-size: 0.95rem;
    }

    :host ::ng-deep .search-input-wrap input.ant-input:focus {
      outline: 0;
      border-color: transparent;
      box-shadow: none;
    }

    .results {
      min-height: 0;
      flex: 0 1 auto;
      max-height: min(50dvh, 420px);
      overflow-y: auto;
      padding: 8px 10px 12px;
      overscroll-behavior: contain;
    }

    section + section {
      margin-top: 10px;
    }

    h3 {
      margin: 9px 10px 5px;
      color: var(--app-text-muted);
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.07em;
      text-transform: uppercase;
    }

    .result-row {
      display: flex;
      align-items: center;
      gap: 11px;
      width: 100%;
      min-height: 56px;
      padding: 7px 10px;
      border: 1px solid transparent;
      border-radius: 10px;
      background: transparent;
      color: var(--app-text);
      text-align: left;
      cursor: pointer;
    }

    .result-row:hover,
    .result-row:focus-visible {
      border-color: var(--app-outline-variant);
      background: var(--app-surface-container);
      outline: none;
    }

    .result-icon {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      flex: 0 0 auto;
      border-radius: 10px;
      background: var(--app-surface-container-high);
      font-size: 17px;
    }

    .result-copy {
      display: grid;
      gap: 2px;
      min-width: 0;
      flex: 1;
    }

    .result-copy strong,
    .result-copy span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .result-copy strong {
      font-size: 0.86rem;
      font-weight: 600;
    }

    .result-copy span,
    .result-trailing {
      color: var(--app-text-muted);
      font-size: 0.76rem;
    }

    .search-hint,
    .search-empty {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 9px;
      min-height: 120px;
      padding: 24px;
      color: var(--app-text-muted);
      font-size: 0.86rem;
      text-align: center;
    }

    .search-empty {
      flex-direction: column;
      gap: 5px;
    }

    .empty-icon {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      margin-bottom: 5px;
      border-radius: 12px;
      background: var(--app-surface-container);
      font-size: 18px;
    }

    .search-empty strong {
      color: var(--app-text);
      font-size: 0.9rem;
    }

    .search-empty span:last-child {
      font-size: 0.8rem;
    }

    .search-error {
      margin: 10px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--app-error-container);
      color: var(--app-on-error-container);
      font-size: 0.8rem;
    }

    .search-error button {
      margin-left: 4px;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      font-weight: 700;
      text-decoration: underline;
      cursor: pointer;
    }

    footer {
      padding: 9px 20px;
      border-top: 1px solid var(--app-outline-variant);
      color: var(--app-text-muted);
      font-size: 0.68rem;
    }

    @media (max-width: 520px) {
      .search-dialog {
        max-height: 82dvh;
      }

      .search-header {
        padding-left: 16px;
        padding-right: 48px;
      }

      .search-input-wrap {
        padding-inline: 16px;
      }
    }
  `,
})
export class GlobalSearchDialog {
  protected readonly data = inject<GlobalSearchDialogData>(NZ_MODAL_DATA);
  private readonly modalRef = inject(NzModalRef);
  private readonly globalSearchApi = inject(GlobalSearchApi);
  protected readonly query = signal("");
  protected readonly recordResults = signal<GlobalRecordResult[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal(false);
  private readonly retryCount = signal(0);

  protected readonly matchingCollections = computed(() => {
    const query = this.query().trim().toLowerCase();
    if (query.length < 2) return [];
    return this.data.collections
      .filter((collection) =>
        `${collection.name} ${collection.description ?? ""}`
          .toLowerCase()
          .includes(query),
      )
      .slice(0, 5);
  });

  constructor() {
    combineLatest([toObservable(this.query), toObservable(this.retryCount)])
      .pipe(
        map(([query, retry]) => ({ query: query.trim(), retry })),
        distinctUntilChanged(
          (previous, current) =>
            previous.query === current.query && previous.retry === current.retry,
        ),
        switchMap(({ query }) => {
          this.recordResults.set([]);
          this.error.set(false);

          if (query.length < 2) {
            this.loading.set(false);
            return EMPTY;
          }

          this.loading.set(false);
          return timer(500).pipe(
            tap(() => this.loading.set(true)),
            switchMap(() => this.searchRecords(query)),
            tap(({ results, failed }) => {
              this.recordResults.set(results);
              this.error.set(failed);
            }),
            catchError((error: unknown) => {
              console.error("Global search failed.", error);
              this.error.set(true);
              return of({ results: [], failed: true });
            }),
            finalize(() => this.loading.set(false)),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  protected text(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected selectCollection(collectionId: string): void {
    this.modalRef.close({ type: "collection", collectionId } satisfies GlobalSearchSelection);
  }

  protected selectRecord(result: GlobalRecordResult): void {
    this.modalRef.close({
      type: "record",
      collectionId: result.collection.id,
      recordId: result.record.id,
    } satisfies GlobalSearchSelection);
  }

  protected retry(): void {
    this.retryCount.update((count) => count + 1);
  }

  private searchRecords(
    query: string,
  ): Observable<{ results: GlobalRecordResult[]; failed: boolean }> {
    return this.globalSearchApi.search$(query).pipe(
      map((response) => ({
        results: response.records.map((result) => ({
          collection: {
            id: result.collectionId,
            name: result.collectionName,
            icon: result.collectionIcon,
          },
          record: result.record,
          label: recordLabel(
            result.record,
            result.titleFieldKey ?? undefined,
            "Untitled record",
          ),
        })),
        failed: false,
      })),
    );
  }
}
