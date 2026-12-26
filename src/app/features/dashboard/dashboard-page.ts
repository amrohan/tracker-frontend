import { httpResource } from "@angular/common/http";
import { Component, computed, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzInputModule } from "ng-zorro-antd/input";
import { NzRadioModule } from "ng-zorro-antd/radio";
import { NzSpinModule } from "ng-zorro-antd/spin";
import { NzTooltipModule } from "ng-zorro-antd/tooltip";

import { CollectionSummary } from "../../core/models";
import { CollectionCard } from "./collection-card";

@Component({
  selector: "app-dashboard-page",
  imports: [
    RouterLink,
    FormsModule,
    NzButtonModule,
    NzIconModule,
    NzInputModule,
    NzRadioModule,
    NzSpinModule,
    NzTooltipModule,
    CollectionCard,
  ],
  template: `
    <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain">
      <div
        class="w-full max-w-360 mx-auto px-3 sm:px-4 lg:px-6 pt-4 md:pt-6 pb-[calc(24px+env(safe-area-inset-bottom))]"
      >
        <!-- ================= COMPACT DASHBOARD TOP BAR ================= -->
        <header class="flex flex-col gap-3 mb-4 sm:mb-5">
          <div class="flex items-center justify-between gap-3">
            <div class="flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-3 min-w-0">
              <h1 class="m-0 text-xl sm:text-2xl font-bold tracking-tight text-text leading-tight">
                Trackers
              </h1>
              @if (all().length > 0) {
                <span class="text-xs sm:text-[13px] text-text-muted tabular-nums whitespace-nowrap">
                  {{ all().length }} {{ all().length === 1 ? "tracker" : "trackers" }} ·
                  {{ totalRecords() }}
                  {{ totalRecords() === 1 ? "record" : "records" }}
                </span>
              }
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <a
                nz-button
                nzType="default"
                routerLink="/insights"
                aria-label="Open insights"
                class="inline-flex! items-center! justify-center! gap-1.5! w-9! h-9! p-0! sm:w-auto! sm:h-9! sm:px-3.5! rounded-lg! font-medium shrink-0"
              >
                <nz-icon nzType="line-chart" />
                <span class="hidden! sm:inline!">Insights</span>
              </a>
              <a
                nz-button
                nzType="primary"
                routerLink="/collections/new"
                aria-label="New tracker"
                nz-tooltip
                nzTooltipTitle="Create new tracker"
                class="inline-flex! items-center! justify-center! gap-1.5! w-9! h-9! p-0! sm:w-auto! sm:h-9! sm:px-3.5! rounded-lg! font-semibold shrink-0"
              >
                <nz-icon nzType="plus" />
                <span class="hidden! sm:inline!">New tracker</span>
              </a>
            </div>
          </div>

          @if (all().length > 0) {
            <div
              class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <!-- Search -->
              <div class="w-full sm:max-w-76">
                <nz-input-wrapper class="w-full dash-search-wrap">
                  <input
                    nz-input
                    [value]="query()"
                    (input)="onQuery($event)"
                    (keydown.escape)="clearQuery()"
                    placeholder="Search trackers…"
                    autocomplete="off"
                  />
                  <span nzInputPrefix class="text-text-muted">
                    <nz-icon nzType="search" />
                  </span>
                  @if (query()) {
                    <span nzInputSuffix>
                      <nz-icon
                        nzType="close-circle"
                        (click)="clearQuery()"
                        class="text-text-muted cursor-pointer hover:text-text"
                        aria-label="Clear search"
                      />
                    </span>
                  }
                </nz-input-wrapper>
              </div>

              <!-- Sort -->
              <div class="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
                <nz-radio-group
                  [ngModel]="sort()"
                  (ngModelChange)="sort.set($event)"
                  nzButtonStyle="solid"
                  class="sort-segmented"
                  aria-label="Sort trackers"
                >
                  <label nz-radio-button nzValue="recent">
                    <span class="inline-flex items-center justify-center gap-1.5">
                      <nz-icon nzType="history" />
                      <span>Recent</span>
                    </span>
                  </label>
                  <label nz-radio-button nzValue="name">
                    <span class="inline-flex items-center justify-center gap-1.5">
                      <nz-icon nzType="sort-ascending" />
                      <span>Name</span>
                    </span>
                  </label>
                  <label nz-radio-button nzValue="records">
                    <span class="inline-flex items-center justify-center gap-1.5">
                      <nz-icon nzType="database" />
                      <span>Records</span>
                    </span>
                  </label>
                </nz-radio-group>

                @if (isRefreshing()) {
                  <nz-spin nzSimple nzSize="small" />
                }
              </div>
            </div>
          }
        </header>

        <!-- ================= CONTENT GRID / STATES ================= -->
        @if (isInitialLoading()) {
          <div
            class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 min-[1440px]:grid-cols-4 gap-3 sm:gap-4"
            aria-hidden="true"
          >
            @for (item of skeletonPlaceholders; track $index) {
              <div
                class="h-38 sm:h-40 rounded-xl border border-outline-variant bg-surface overflow-hidden animate-pulse flex flex-col"
              >
                <div class="h-12 sm:h-14 bg-surface-container-high"></div>
                <div class="p-3.5 sm:p-4 flex-1 flex flex-col justify-between">
                  <div class="h-4 w-3/5 rounded bg-surface-container-high"></div>
                  <div class="h-3 w-2/5 rounded bg-surface-container"></div>
                </div>
              </div>
            }
          </div>
        } @else if (collections.error()) {
          <div class="empty-state max-w-md mx-auto my-8">
            <div class="empty-icon-box error-box" aria-hidden="true">
              <nz-icon nzType="disconnect" />
            </div>
            <h3>Could not load trackers</h3>
            <p>
              Something went wrong while connecting to the server. Please try
              again.
            </p>
            <button
              nz-button
              nzType="default"
              type="button"
              (click)="collections.reload()"
            >
              <nz-icon nzType="reload" /> Try again
            </button>
          </div>
        } @else if (all().length === 0 && collections.hasValue()) {
          <div class="empty-state max-w-md mx-auto my-8">
            <div class="empty-icon-box" aria-hidden="true">
              <nz-icon nzType="appstore" />
            </div>
            <h3>No trackers yet</h3>
            <p>
              Create your first tracker to organize books, workouts, expenses,
              or projects with custom fields.
            </p>
            <a
              nz-button
              nzType="primary"
              routerLink="/collections/new"
            >
              <nz-icon nzType="plus" />
              <span>New tracker</span>
            </a>
          </div>
        } @else if (visible().length === 0) {
          <div class="empty-state max-w-md mx-auto my-8">
            <div class="empty-icon-box" aria-hidden="true">
              <nz-icon nzType="search" />
            </div>
            <h3>No matching trackers</h3>
            <p>No trackers matched "{{ query() }}".</p>
            <button
              nz-button
              nzType="default"
              type="button"
              (click)="clearQuery()"
            >
              Clear search
            </button>
          </div>
        } @else {
          <div
            class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 min-[1440px]:grid-cols-4 gap-3 sm:gap-4"
          >
            @for (c of visible(); track c.id) {
              <app-collection-card [collection]="c" />
            }
          </div>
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

    ::ng-deep .dash-search-wrap.ant-input-affix-wrapper {
      height: 36px !important;
      border-radius: var(--radius-lg) !important;
      padding: 0 12px !important;
    }

    @media (min-width: 640px) {
      ::ng-deep .dash-search-wrap.ant-input-affix-wrapper {
        height: 36px !important;
        border-radius: var(--radius-md) !important;
      }
    }

    ::ng-deep .sort-segmented.ant-radio-group {
      display: flex !important;
      width: 100%;
    }

    ::ng-deep .sort-segmented .ant-radio-button-wrapper {
      flex: 1 1 0%;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      height: 32px !important;
      padding: 0 10px !important;
      font-size: 12.5px !important;
      font-weight: 500;
    }

    @media (min-width: 640px) {
      ::ng-deep .sort-segmented.ant-radio-group {
        width: auto;
      }

      ::ng-deep .sort-segmented .ant-radio-button-wrapper {
        flex: 0 0 auto;
        height: 34px !important;
        padding: 0 12px !important;
        font-size: 12.5px !important;
      }
    }
  `,
})
export class DashboardPage {
  protected readonly collections = httpResource<CollectionSummary[]>(
    () => "/api/collections",
  );

  protected readonly skeletonPlaceholders = Array(8).fill(null);
  protected readonly query = signal("");
  protected readonly sort = signal<"recent" | "name" | "records">("recent");

  protected readonly all = computed(() => this.collections.value() ?? []);

  protected readonly totalRecords = computed(() =>
    this.all().reduce((sum, c) => sum + (c.recordCount ?? 0), 0),
  );

  protected readonly isInitialLoading = computed(
    () => this.collections.isLoading() && !this.collections.hasValue(),
  );

  protected readonly isRefreshing = computed(
    () => this.collections.isLoading() && this.collections.hasValue(),
  );

  protected readonly visible = computed(() => {
    const rawQuery = this.query().trim().toLowerCase();
    const tokens = rawQuery ? rawQuery.split(/\s+/) : [];

    const list = this.all().filter((c) => {
      if (!tokens.length) return true;
      const searchable = `${c.name} ${c.description ?? ""}`.toLowerCase();
      return tokens.every((token) => searchable.includes(token));
    });

    if (this.sort() === "name") {
      return [...list].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: "base",
        }),
      );
    }

    if (this.sort() === "records") {
      return [...list].sort(
        (a, b) => (b.recordCount ?? 0) - (a.recordCount ?? 0),
      );
    }

    const toTimestamp = (c: CollectionSummary) => {
      const raw = c.lastActivityAt ?? c.updatedAt;
      return raw ? Date.parse(raw) || 0 : 0;
    };

    return [...list].sort((a, b) => toTimestamp(b) - toTimestamp(a));
  });

  protected onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected clearQuery(): void {
    this.query.set("");
  }
}
