import { httpResource } from "@angular/common/http";
import { Component, computed, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzInputModule } from "ng-zorro-antd/input";
import { NzRadioModule } from "ng-zorro-antd/radio";
import { NzSpinModule } from "ng-zorro-antd/spin";
import { NzTooltipModule } from "ng-zorro-antd/tooltip";

import { formatDateTime, formatRelativeTime } from "../../core/format";
import { LocalStorageService } from "../../core/local-storage.service";
import { CollectionSummary } from "../../core/models";
import { QuickAddService } from "../../core/quick-add.service";
import { TrackerIcon } from "../../shared/tracker-icon";
import { CollectionCard } from "./collection-card";

type DashboardViewMode = "grid" | "list";
type OwnershipFilter = "all" | "owned" | "shared";

const VIEW_MODE_KEY = "pt-dashboard-view";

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
    TrackerIcon,
    CollectionCard,
  ],
  template: `
    <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain">
      <div
        class="w-full max-w-360 mx-auto px-3 sm:px-5 lg:px-6 pt-4 md:pt-5 pb-[calc(24px+env(safe-area-inset-bottom))]"
      >
        <!-- ================= COMPACT DASHBOARD TOP BAR ================= -->
        <header class="flex flex-col gap-3 mb-4">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5 min-w-0">
              <h1 class="app-page-title m-0! p-0! text-lg sm:text-xl leading-none!">
                Trackers
              </h1>
              @if (all().length > 0) {
                <span class="text-xs leading-none text-text-muted tabular-nums whitespace-nowrap">
                  {{ all().length }} · {{ totalRecords() }}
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
                class="inline-flex! items-center! justify-center! gap-1.5! w-8! h-8! p-0! sm:w-auto! sm:px-3! rounded-lg! font-medium shrink-0"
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
                class="inline-flex! items-center! justify-center! gap-1.5! w-8! h-8! p-0! sm:w-auto! sm:px-3! rounded-lg! font-semibold shrink-0"
              >
                <nz-icon nzType="plus" />
                <span class="hidden! sm:inline!">New tracker</span>
              </a>
            </div>
          </div>

          @if (all().length > 0) {
            <div class="flex flex-wrap items-center justify-between gap-2">
              <!-- Search + Ownership Filters -->
              <div class="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                <div class="w-full sm:w-64 shrink-0">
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

                @if (hasShared()) {
                  <div
                    class="flex items-center gap-1"
                    role="tablist"
                    aria-label="Filter trackers by ownership"
                  >
                    @for (f of ownershipFilters; track f.value) {
                      <button
                        type="button"
                        role="tab"
                        [attr.aria-selected]="ownership() === f.value"
                        class="filter-pill"
                        [class.active]="ownership() === f.value"
                        (click)="ownership.set(f.value)"
                      >
                        {{ f.label }}
                      </button>
                    }
                  </div>
                }
              </div>

              <!-- Sort + View Toggle -->
              <div class="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-between sm:justify-end">
                <nz-radio-group
                  [ngModel]="sort()"
                  (ngModelChange)="sort.set($event)"
                  nzButtonStyle="solid"
                  class="sort-segmented"
                  aria-label="Sort trackers"
                >
                  <label nz-radio-button nzValue="recent">Recent</label>
                  <label nz-radio-button nzValue="name">Name</label>
                  <label nz-radio-button nzValue="records">Records</label>
                </nz-radio-group>

                <div
                  class="view-toggle"
                  role="group"
                  aria-label="Layout view"
                >
                  <button
                    type="button"
                    class="view-btn"
                    [class.active]="viewMode() === 'grid'"
                    (click)="setViewMode('grid')"
                    nz-tooltip
                    nzTooltipTitle="Grid view"
                    aria-label="Grid view"
                  >
                    <nz-icon nzType="appstore" />
                  </button>
                  <button
                    type="button"
                    class="view-btn"
                    [class.active]="viewMode() === 'list'"
                    (click)="setViewMode('list')"
                    nz-tooltip
                    nzTooltipTitle="List view"
                    aria-label="List view"
                  >
                    <nz-icon nzType="unordered-list" />
                  </button>
                </div>

                @if (isRefreshing()) {
                  <nz-spin nzSimple nzSize="small" />
                }
              </div>
            </div>
          }
        </header>

        <!-- ================= CONTENT GRID / LIST / STATES ================= -->
        @if (isInitialLoading()) {
          <div
            class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 min-[1440px]:grid-cols-4 gap-3"
            aria-hidden="true"
          >
            @for (item of skeletonPlaceholders; track $index) {
              <div
                class="h-28 rounded-xl border border-outline-variant bg-surface overflow-hidden animate-pulse p-3.5 flex flex-col justify-between"
              >
                <div class="flex items-center gap-3">
                  <div class="w-9 h-9 rounded-lg bg-surface-container-high"></div>
                  <div class="flex-1 space-y-2">
                    <div class="h-3.5 w-3/5 rounded bg-surface-container-high"></div>
                    <div class="h-2.5 w-2/5 rounded bg-surface-container"></div>
                  </div>
                </div>
                <div class="h-2.5 w-full rounded bg-surface-container"></div>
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
            <a nz-button nzType="primary" routerLink="/collections/new">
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
            <p>No trackers matched your current search or filter.</p>
            <button
              nz-button
              nzType="default"
              type="button"
              (click)="resetFilters()"
            >
              Clear filters
            </button>
          </div>
        } @else if (viewMode() === "grid") {
          <div
            class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-3.5"
          >
            @for (c of visible(); track c.id) {
              <app-collection-card
                [collection]="c"
                (quickAdd)="onQuickAdd($event)"
              />
            }
          </div>
        } @else {
          <!-- ================= COMPACT PRODUCT LIST VIEW ================= -->
          <div class="list-surface">
            <div class="list-header" aria-hidden="true">
              <span>Tracker</span>
              <span class="hidden md:block">Description</span>
              <span class="hidden sm:block text-right">Fields</span>
              <span class="text-right">Records</span>
              <span class="hidden sm:block text-right">Last active</span>
              <span></span>
            </div>

            @for (c of visible(); track c.id) {
              <a
                class="list-row group"
                [routerLink]="['/collections', c.id]"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="list-icon" aria-hidden="true">
                    <app-tracker-icon [icon]="c.icon" />
                  </span>
                  <span class="font-semibold text-sm text-text truncate group-hover:text-primary transition-colors">
                    {{ c.name }}
                  </span>
                  @if (c.role && c.role !== "owner") {
                    <span class="role-badge shrink-0">
                      {{ c.role === "editor" ? "Editor" : "Viewer" }}
                    </span>
                  }
                </div>

                <span class="hidden md:block text-xs text-text-muted truncate">
                  {{ c.description || "—" }}
                </span>

                <span class="hidden sm:block text-xs text-text-muted tabular-nums text-right">
                  {{ c.fieldCount }}
                </span>

                <span class="text-xs font-semibold text-text tabular-nums text-right">
                  {{ c.recordCount }}
                </span>

                <span
                  class="hidden sm:block text-xs text-text-muted tabular-nums text-right truncate"
                  [title]="activityFull(c)"
                >
                  {{ activityShort(c) }}
                </span>

                <div class="flex items-center justify-end">
                  @if (c.role !== "viewer") {
                    <button
                      nz-button
                      nzType="text"
                      nzShape="circle"
                      nzSize="small"
                      type="button"
                      class="list-add-btn"
                      nz-tooltip
                      nzTooltipTitle="Add record"
                      [attr.aria-label]="'Quick add record to ' + c.name"
                      (click)="onQuickAdd(c, $event)"
                    >
                      <nz-icon nzType="plus" />
                    </button>
                  }
                </div>
              </a>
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
      height: 34px !important;
      border-radius: 8px !important;
      padding: 0 10px !important;
    }

    .filter-pill {
      height: 30px;
      padding: 0 11px;
      border-radius: 999px;
      border: 1px solid var(--app-outline-variant);
      background: var(--app-surface);
      color: var(--app-text-muted);
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: all var(--transition-fast);
    }

    .filter-pill:hover {
      color: var(--app-text);
      border-color: var(--app-outline);
    }

    .filter-pill.active {
      background: var(--app-primary-container);
      color: var(--app-on-primary-container);
      border-color: color-mix(in srgb, var(--app-primary) 35%, transparent);
      font-weight: 600;
    }

    ::ng-deep .sort-segmented.ant-radio-group {
      display: flex !important;
    }

    ::ng-deep .sort-segmented .ant-radio-button-wrapper {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      height: 32px !important;
      padding: 0 10px !important;
      font-size: 12px !important;
    }

    .view-toggle {
      display: inline-flex;
      padding: 2px;
      border-radius: 8px;
      border: 1px solid var(--app-outline-variant);
      background: var(--app-surface);
    }

    .view-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 26px;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--app-text-muted);
      cursor: pointer;
      transition: all var(--transition-fast);
    }

    .view-btn:hover {
      color: var(--app-text);
    }

    .view-btn.active {
      background: var(--app-surface-container-high);
      color: var(--app-primary);
    }

    /* ---------------- List View ---------------- */
    .list-surface {
      border: 1px solid var(--app-outline-variant);
      border-radius: 12px;
      background: var(--app-surface);
      overflow: hidden;
    }

    .list-header,
    .list-row {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(0, 1.4fr) 64px 72px 104px 36px;
      align-items: center;
      gap: 12px;
      padding: 0 14px;
    }

    .list-header {
      height: 34px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--app-text-muted);
      background: var(--app-surface-container);
      border-bottom: 1px solid var(--app-outline-variant);
    }

    .list-row {
      min-height: 48px;
      text-decoration: none;
      color: inherit;
      border-bottom: 1px solid var(--app-outline-variant);
      transition: background-color 120ms ease;
    }

    .list-row:last-child {
      border-bottom: 0;
    }

    .list-row:hover {
      background: color-mix(in srgb, var(--app-surface-container) 55%, transparent);
    }

    .list-icon {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: var(--app-surface-container);
      border: 1px solid var(--app-outline-variant);
      flex: none;
      font-size: 0.95rem;
    }

    .role-badge {
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 600;
      background: var(--app-primary-container);
      color: var(--app-on-primary-container);
    }

    .list-add-btn {
      opacity: 0;
      color: var(--app-text-muted) !important;
    }

    .list-row:hover .list-add-btn,
    .list-row:focus-within .list-add-btn {
      opacity: 1;
    }

    @media (hover: none) {
      .list-add-btn {
        opacity: 0.75;
      }
    }

    @media (max-width: 767px) {
      .list-header,
      .list-row {
        grid-template-columns: minmax(0, 1fr) 58px 64px 86px 32px;
      }
    }

    @media (max-width: 639px) {
      .list-header,
      .list-row {
        grid-template-columns: minmax(0, 1fr) 64px 32px;
        gap: 8px;
        padding: 0 12px;
      }
    }
  `,
})
export class DashboardPage {
  private readonly router = inject(Router);
  private readonly storage = inject(LocalStorageService);
  private readonly quickAdd = inject(QuickAddService);

  protected readonly collections = httpResource<CollectionSummary[]>(
    () => "/api/collections",
  );

  protected readonly skeletonPlaceholders = Array(8).fill(null);
  protected readonly query = signal("");
  protected readonly sort = signal<"recent" | "name" | "records">("recent");
  protected readonly ownership = signal<OwnershipFilter>("all");
  protected readonly viewMode = signal<DashboardViewMode>(this.readViewMode());

  protected readonly ownershipFilters: { value: OwnershipFilter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "owned", label: "Owned" },
    { value: "shared", label: "Shared" },
  ];

  protected readonly all = computed(() => this.collections.value() ?? []);
  protected readonly hasShared = computed(() =>
    this.all().some((c) => c.role && c.role !== "owner"),
  );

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
    const ownerFilter = this.ownership();

    const list = this.all().filter((c) => {
      const isShared = !!c.role && c.role !== "owner";
      if (ownerFilter === "owned" && isShared) return false;
      if (ownerFilter === "shared" && !isShared) return false;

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

  protected setViewMode(mode: DashboardViewMode): void {
    this.viewMode.set(mode);
    this.storage.setItem(VIEW_MODE_KEY, mode);
  }

  protected onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected clearQuery(): void {
    this.query.set("");
  }

  protected resetFilters(): void {
    this.query.set("");
    this.ownership.set("all");
  }

  protected onQuickAdd(c: CollectionSummary, event?: Event): void {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    this.quickAdd.request(c.id);
    void this.router.navigate(["/collections", c.id]);
  }

  protected activityShort(c: CollectionSummary): string {
    const raw = c.lastActivityAt ?? c.updatedAt;
    return raw ? formatRelativeTime(raw) : "New";
  }

  protected activityFull(c: CollectionSummary): string {
    const raw = c.lastActivityAt ?? c.updatedAt;
    return raw ? formatDateTime(raw) : "No activity yet";
  }

  private readViewMode(): DashboardViewMode {
    const saved = this.storage.getItem<unknown>(VIEW_MODE_KEY);
    return saved === "list" ? "list" : "grid";
  }
}
