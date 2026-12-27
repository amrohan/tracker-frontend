import { NgTemplateOutlet } from "@angular/common";
import { BreakpointObserver } from "@angular/cdk/layout";
import { httpResource } from "@angular/common/http";
import {
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { toSignal } from "@angular/core/rxjs-interop";

import { map } from "rxjs";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzCheckboxModule } from "ng-zorro-antd/checkbox";
import { NzDrawerModule } from "ng-zorro-antd/drawer";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzPaginationModule } from "ng-zorro-antd/pagination";
import { NzSpinModule } from "ng-zorro-antd/spin";
import { NzModalService } from "ng-zorro-antd/modal";
import { NzSelectModule } from "ng-zorro-antd/select";
import { NzDropdownModule } from "ng-zorro-antd/dropdown";
import { NzMenuModule } from "ng-zorro-antd/menu";
import { NzPopoverModule } from "ng-zorro-antd/popover";
import { NzRadioModule } from "ng-zorro-antd/radio";

import { CollectionContext } from "../../core/collection-context";
import { FieldTypeCatalog } from "../../core/field-types.service";
import {
  httpStatus,
  problemExtension,
  problemMessage,
} from "../../core/http-errors";
import {
  ApiFilter,
  Field,
  RecordList,
  RecordReference,
  SavedFilter,
  SavedCollectionView,
  SavedCollectionViewConfig,
  SavedCollectionViewType,
  FilterOperator,
  SummaryReport,
  TrackerRecord,
} from "../../core/models";
import { LocalStorageService } from "../../core/local-storage.service";
import { Notify } from "../../core/notify.service";
import { RecordsApi } from "../../core/records-api.service";
import { SavedFiltersApi } from "../../core/saved-filters-api.service";
import { SavedCollectionViewsApi } from "../../core/saved-collection-views-api.service";
import { ConfirmDialog } from "../../shared/confirm-dialog";
import { ShareDialog } from "../../shared/share-dialog";
import {
  SavedViewDialog,
  SavedViewDialogData,
  SavedViewDialogResult,
} from "./saved-view-dialog";
import { SavedViewRenderer } from "./saved-view-renderer";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  toIsoDate,
} from "../../core/format";

import { recordLabel } from "./record-list.utils";
import { richTextToPlainText } from "../../core/rich-text.utils";
import { RecordCardList } from "./record-card-list";
import { FilterPanel } from "./filter-panel";
import { FilterDraft, toApiFilters } from "./filters";
import { RecordTable } from "./record-table";
import { RecordToolbar } from "./record-toolbar";

export interface TrackerViewPreferences {
  sortBy?: string | null;
  sortDir?: "asc" | "desc";
  filters?: FilterDraft[];
  activeSavedFilterId?: string | null;
  activeViewId?: string | null;
  visibleColumnIds?: string[];
  tableDensity?: "comfortable" | "compact";
}

const savedViewOperators = new Set<FilterOperator>([
  "contains",
  "notContains",
  "equal",
  "notEqual",
  "startsWith",
  "greaterThan",
  "greaterThanOrEqual",
  "lessThan",
  "lessThanOrEqual",
  "between",
  "before",
  "after",
  "isEmpty",
  "isNotEmpty",
]);
const CALENDAR_PAGE_SIZE = 200;
const TIMELINE_PAGE_SIZE = 50;

function parseSavedViewConfig(json: string): SavedCollectionViewConfig {
  const parsed: unknown = JSON.parse(json);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    throw new Error("Saved view settings are not an object.");
  const source = parsed as Record<string, unknown>;
  const filters = source["filters"];
  if (filters !== undefined && !Array.isArray(filters))
    throw new Error("Saved view filters are invalid.");
  const restoredFilters = (filters as unknown[] | undefined)?.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item))
      throw new Error("Saved view filter is invalid.");
    const filter = item as Record<string, unknown>;
    const fieldId = filter["fieldId"];
    const op = filter["op"];
    if (
      typeof fieldId !== "string" ||
      typeof op !== "string" ||
      !savedViewOperators.has(op as FilterOperator)
    )
      throw new Error("Saved view filter is invalid.");
    return {
      fieldId,
      op: op as FilterOperator,
      value: filter["value"],
      value2: filter["value2"],
    };
  });
  const stringValue = (key: string): string | null => {
    const value = source[key];
    if (value === undefined || value === null) return null;
    if (typeof value !== "string")
      throw new Error(`Saved view ${key} is invalid.`);
    return value;
  };
  const cardFieldIds = source["cardFieldIds"];
  if (
    cardFieldIds !== undefined &&
    (!Array.isArray(cardFieldIds) ||
      cardFieldIds.some((id) => typeof id !== "string"))
  )
    throw new Error("Saved gallery fields are invalid.");
  const calendarFieldIds = source["calendarFieldIds"];
  if (
    calendarFieldIds !== undefined &&
    (!Array.isArray(calendarFieldIds) ||
      calendarFieldIds.some((id) => typeof id !== "string"))
  )
    throw new Error("Saved calendar fields are invalid.");
  const galleryCoverFieldId = stringValue("galleryCoverFieldId");
  return {
    groupByFieldId: stringValue("groupByFieldId"),
    dateFieldId: stringValue("dateFieldId"),
    calendarTitleFieldId: stringValue("calendarTitleFieldId"),
    calendarHighlightFieldId: stringValue("calendarHighlightFieldId"),
    calendarFieldIds: calendarFieldIds as string[] | undefined,
    galleryCoverFieldId,
    sortBy: stringValue("sortBy"),
    sortDir: source["sortDir"] === "asc" ? "asc" : "desc",
    search: typeof source["search"] === "string" ? source["search"] : "",
    cardFieldIds: cardFieldIds as string[] | undefined,
    filters: restoredFilters,
  };
}

@Component({
  selector: "app-table-view",
  imports: [
    NgTemplateOutlet,
    FormsModule,
    NzButtonModule,
    NzCheckboxModule,
    NzDrawerModule,
    NzIconModule,
    NzPaginationModule,
    NzSpinModule,
    NzSelectModule,
    NzDropdownModule,
    NzMenuModule,
    NzPopoverModule,
    NzRadioModule,
    FilterPanel,
    RecordToolbar,
    RecordCardList,
    RecordTable,
    SavedViewRenderer,
  ],
  template: `
    <div class="flex-1 min-h-0 flex flex-col">
      <!-- ================= UNIFIED SINGLE-ROW COMMAND BAR (Supabase style) ================= -->
      <div class="unified-bar">
        <div class="unified-left">
          <nz-select
            class="saved-view-select"
            nzSize="small"
            [ngModel]="activeViewId()"
            (ngModelChange)="selectView($event)"
            aria-label="Collection view"
          >
            <nz-option nzValue="table" nzLabel="Table" />
            @for (view of savedViews(); track view.id) {
              <nz-option
                [nzValue]="view.id"
                [nzLabel]="view.name + ' · ' + view.type"
              />
            }
          </nz-select>
          <button
            nz-button
            nzType="text"
            nzSize="small"
            type="button"
            class="bar-icon-btn"
            (click)="saveView()"
            nz-tooltip
            nzTooltipTitle="New view"
            aria-label="Create a new view"
          >
            <nz-icon nzType="plus" />
          </button>
          @if (activeViewType() === "table") {
            @if (isMobile()) {
              <button
                nz-button
                nzType="text"
                nzSize="small"
                type="button"
                class="bar-icon-btn"
                aria-label="Table options"
                (click)="showTableOptions.set(true)"
              >
                <nz-icon nzType="setting" />
              </button>
            } @else {
              <button
                nz-button
                nzType="text"
                nzSize="small"
                type="button"
                class="bar-text-btn"
                nz-popover
                [nzPopoverContent]="tableOptionsContent"
                nzPopoverTrigger="click"
                nzPopoverPlacement="bottomLeft"
                nzPopoverTitle="Table options"
                aria-label="Table options"
              >
                <nz-icon nzType="setting" />
                <span class="hidden lg:inline">Columns</span>
              </button>
            }
          }
          @if (activeView()) {
            <button
              nz-button
              nzType="text"
              nzSize="small"
              type="button"
              class="bar-icon-btn"
              nz-dropdown
              [nzDropdownMenu]="savedViewActionsMenu"
              nzPlacement="bottomRight"
              aria-label="Saved view actions"
            >
              <nz-icon nzType="more" />
            </button>
            <nz-dropdown-menu #savedViewActionsMenu="nzDropdownMenu">
              <ul nz-menu>
                <li nz-menu-item (click)="editViewSettings()">
                  <span>Edit view settings</span>
                </li>
                <li nz-menu-item (click)="saveCurrentView()">
                  <span>Update this view</span>
                </li>
                <li nz-menu-divider></li>
                <li nz-menu-item nzDanger (click)="deleteView()">
                  <span>Delete view</span>
                </li>
              </ul>
            </nz-dropdown-menu>
          }
        </div>

        <app-record-toolbar
          class="unified-toolbar"
          [collectionId]="collectionId()"
          [compact]="isMobile()"
          [searchValue]="searchInput()"
          (search)="searchInput.set($event)"
          [filtersOpen]="showFilters()"
          (toggleFilters)="showFilters.set(!showFilters())"
          [activeFilterCount]="activeFilters().length"
          [activeFilterName]="activeSavedFilterName()"
          [filters]="filters()"
          [fields]="ctx.fields()"
          (removeFilter)="removeFilterByIndex($event)"
          (clearAllFilters)="clearAllFilters()"
          [sortableFields]="sortableColumns()"
          [sortField]="sortField()"
          [sortAscending]="sortDir() === 'asc'"
          (sortReset)="resetSort()"
          (sortPick)="pickSort($event)"
          [canExport]="!!data()?.total"
          (export)="export()"
        />
      </div>
      <ng-template #tableOptionsContent>
        <div class="table-options-popover-content">
          <ng-container [ngTemplateOutlet]="tableOptionsControls" />
        </div>
      </ng-template>
      <ng-template #tableOptionsControls>
        <div class="table-options-section-heading">Visible columns</div>
        <div class="column-options">
          @for (field of availableColumns(); track field.id) {
            <label
              nz-checkbox
              [ngModel]="isColumnVisible(field)"
              [nzDisabled]="isPinnedColumn(field)"
              (ngModelChange)="setColumnVisibility(field, $event)"
            >
              <span>{{ field.name }}</span>
            </label>
          }
        </div>
        <div class="density-option">
          <span>Row density</span>
          <nz-radio-group
            class="density-options"
            [ngModel]="tableDensity()"
            (ngModelChange)="setTableDensity($event)"
            nzButtonStyle="solid"
            aria-label="Row density"
          >
            <label nz-radio-button nzValue="comfortable">Comfortable</label>
            <label nz-radio-button nzValue="compact">Compact</label>
          </nz-radio-group>
        </div>
      </ng-template>

      <nz-drawer
        [nzVisible]="showTableOptions()"
        nzPlacement="bottom"
        [nzHeight]="'min(70dvh, 560px)'"
        nzTitle="Table options"
        [nzBodyStyle]="{
          padding: '12px 16px calc(16px + env(safe-area-inset-bottom))',
        }"
        (nzOnClose)="showTableOptions.set(false)"
      >
        <ng-container *nzDrawerContent>
          <div class="table-options-drawer">
            <ng-container [ngTemplateOutlet]="tableOptionsControls" />
          </div>
        </ng-container>
      </nz-drawer>

      <!-- ================= DATA GRID REGION (flex-1 min-h-0) ================= -->
      <div class="flex-1 min-h-0 flex flex-col relative overflow-hidden">
        <!-- Non-shifting top progress bar while refreshing existing data -->
        @if (list.isLoading() && data()) {
          <div
            class="loading-track absolute top-0 left-0 right-0 h-0.5 bg-primary-container z-30 overflow-hidden"
            role="progressbar"
            aria-label="Refreshing records"
          >
            <div class="loading-bar-indeterminate h-full bg-primary"></div>
          </div>
        }

        @if (list.isLoading() && !data()) {
          <div class="flex-1 min-h-0 flex items-center justify-center">
            <nz-spin nzSimple />
          </div>
        } @else if (list.error() && !data()) {
          <div
            class="flex-1 min-h-0 overflow-y-auto flex items-center justify-center p-4"
          >
            <div class="empty-state w-full max-w-md">
              <div class="empty-icon-box error-box" aria-hidden="true">
                <nz-icon nzType="disconnect" />
              </div>
              <h3>Could not load records</h3>
              <p>Something went wrong while loading the records.</p>
              <button
                nz-button
                nzType="default"
                type="button"
                (click)="list.reload()"
              >
                <nz-icon nzType="reload" /> Try again
              </button>
            </div>
          </div>
        } @else if (data(); as d) {
          @if (d.total === 0 && !hasQuery()) {
            <div
              class="flex-1 min-h-0 overflow-y-auto flex items-center justify-center p-4"
            >
              <div class="empty-state w-full max-w-md">
                <div class="empty-icon-box" aria-hidden="true">
                  <nz-icon nzType="file-text" />
                </div>
                <h3>No records yet</h3>
                <p>Add your first entry to {{ ctx.detail.value()?.name }}.</p>
                @if (ctx.canEdit()) {
                  <button
                    nz-button
                    nzType="primary"
                    type="button"
                    (click)="ctx.openCreate()"
                  >
                    Add a record
                  </button>
                }
              </div>
            </div>
          } @else if (d.total === 0) {
            <div
              class="flex-1 min-h-0 overflow-y-auto flex items-center justify-center p-4"
            >
              <div class="empty-state w-full max-w-md">
                <div class="empty-icon-box" aria-hidden="true">
                  <nz-icon nzType="search" />
                </div>
                <h3>Nothing matches</h3>
                <p>Try changing your search or filters.</p>
                <button
                  nz-button
                  nzType="default"
                  type="button"
                  (click)="clearAll()"
                >
                  <nz-icon nzType="filter" /> Clear search and filters
                </button>
              </div>
            </div>
          } @else if (activeViewType() !== "table") {
            <app-saved-view-renderer
              [type]="activeViewType()"
              [config]="activeViewConfig()"
              [fields]="ctx.fields()"
              [items]="
                activeViewType() === 'calendar'
                  ? (calendarData()?.items ?? [])
                  : activeViewType() === 'timeline'
                    ? timelineItems()
                    : d.items
              "
              [references]="
                activeViewType() === 'calendar'
                  ? (calendarData()?.references ?? {})
                  : activeViewType() === 'timeline'
                    ? timelineReferences()
                    : d.references
              "
              [calendarMonth]="calendarMonth()"
              [loading]="
                activeViewType() === 'calendar'
                  ? calendarLoading()
                  : activeViewType() === 'timeline' && timelineLoading()
              "
              [loadError]="
                activeViewType() === 'calendar'
                  ? calendarError()
                  : activeViewType() === 'timeline'
                    ? timelineError()
                    : null
              "
              [hasMore]="activeViewType() === 'timeline' && timelineHasMore()"
              [loadingMore]="
                activeViewType() === 'timeline' && timelineLoadingMore()
              "
              [loadMoreError]="
                activeViewType() === 'timeline' ? timelineLoadMoreError() : null
              "
              [timelineSortLabel]="timelineSortLabel()"
              [collectionId]="collectionId()"
              [canEdit]="ctx.canEdit()"
              (open)="
                openView(
                  $event,
                  activeViewType() === 'calendar'
                    ? (calendarData()?.references ?? {})
                    : d.references
                )
              "
              (edit)="
                openEdit(
                  $event,
                  activeViewType() === 'calendar'
                    ? (calendarData()?.references ?? {})
                    : d.references
                )
              "
              (share)="
                shareRecord(
                  $event,
                  activeViewType() === 'calendar'
                    ? (calendarData()?.references ?? {})
                    : d.references
                )
              "
              (delete)="remove($event)"
              (moveRecord)="moveKanbanRecord($event)"
              (calendarMonthChange)="calendarMonth.set($event)"
              (retry)="
                activeViewType() === 'calendar'
                  ? reloadCalendar()
                  : reloadTimeline()
              "
              (loadMore)="loadMoreTimeline()"
              (createOnDate)="createCalendarEntry($event)"
            />
          } @else if (isMobile()) {
            <div
              class="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-20"
            >
              <app-record-card-list
                [collectionId]="collectionId()"
                [titleField]="titleCol()"
                [cardFields]="cardFields()"
                [items]="d.items"
                [references]="d.references"
                [metrics]="metrics()"
                [filtered]="hasQuery()"
                [dimmed]="list.isLoading()"
                [canEdit]="ctx.canEdit()"
                (open)="openView($event, d.references)"
                (edit)="openEdit($event, d.references)"
                (share)="shareRecord($event, d.references)"
                (delete)="remove($event)"
              />
            </div>
          } @else {
            <app-record-table
              class="flex-1 min-h-0 flex flex-col"
              [collectionId]="collectionId()"
              [columns]="columns()"
              [density]="tableDensity()"
              [items]="d.items"
              [references]="d.references"
              [metrics]="metrics()"
              [sortFieldId]="sortBy()"
              [sortAscending]="sortDir() === 'asc'"
              [loading]="list.isLoading()"
              [canEdit]="ctx.canEdit()"
              [selectedRecordId]="ctx.drawerState()?.record?.id ?? null"
              (toggleSort)="toggleSort($event)"
              (open)="openView($event, d.references)"
              (edit)="openEdit($event, d.references)"
              (share)="shareRecord($event, d.references)"
              (delete)="remove($event)"
            />
          }
        }
      </div>

      <!-- ================= FIXED FOOTER (shrink-0) ================= -->
      <footer
        class="shrink-0 h-9 px-3 md:px-4 bg-surface flex items-center justify-between gap-2 pb-[env(safe-area-inset-bottom)] border-t border-outline-variant"
      >
        <div
          class="text-xs text-text-muted tabular-nums truncate"
          aria-live="polite"
        >
          @if (activeViewType() === "calendar") {
            @if (calendarLoading()) {
              Loading calendar events…
            } @else if (calendarError()) {
              Calendar events could not be loaded
            } @else if (calendarData(); as calendar) {
              {{ calendar.total }} events this month
            } @else {
              Loading calendar events…
            }
          } @else if (activeViewType() === "timeline") {
            @if (timelineLoading() && timelineItems().length === 0) {
              Loading timeline…
            } @else if (timelineError()) {
              Timeline records could not be loaded
            } @else {
              {{ timelineItems().length }} records loaded
              @if (timelineHasMore()) {
                · scroll for more
              }
            }
          } @else {
            @if (data(); as d) {
              @if (hasQuery() && total()) {
                {{ d.total }} of {{ total() }} match
              } @else if (d.total > 0) {
                Showing {{ rangeStart() }}–{{ rangeEnd() }} of {{ d.total }}
              } @else {
                0 records
              }
            } @else {
              Loading…
            }
          }
        </div>

        @if (
          activeViewType() !== "calendar" && activeViewType() !== "timeline"
        ) {
          @if (data(); as d) {
            @if (d.total > 0) {
              @if (isMobile()) {
                <div class="flex items-center gap-1 shrink-0">
                  <button
                    nz-button
                    nzType="text"
                    type="button"
                    class="w-8! h-8! p-0! inline-flex! items-center! justify-center!"
                    [disabled]="page() <= 1"
                    (click)="page.set(page() - 1)"
                    aria-label="Previous page"
                  >
                    <nz-icon nzType="left" />
                  </button>
                  <span
                    class="text-xs font-medium text-text tabular-nums px-1.5"
                  >
                    {{ page() }} / {{ totalPages() }}
                  </span>
                  <button
                    nz-button
                    nzType="text"
                    type="button"
                    class="w-8! h-8! p-0! inline-flex! items-center! justify-center!"
                    [disabled]="page() >= totalPages()"
                    (click)="page.set(page() + 1)"
                    aria-label="Next page"
                  >
                    <nz-icon nzType="right" />
                  </button>
                </div>
              } @else {
                <nz-pagination
                  nzSize="small"
                  [nzTotal]="d.total"
                  [nzPageIndex]="page()"
                  [nzPageSize]="pageSize()"
                  [nzPageSizeOptions]="[10, 25, 50, 100]"
                  [nzShowSizeChanger]="true"
                  [nzShowQuickJumper]="isDesktop()"
                  (nzPageIndexChange)="page.set($event)"
                  (nzPageSizeChange)="pageSize.set($event)"
                />
              }
            }
          }
        }
      </footer>
    </div>

    <!-- Unified Left Slide-In Filter & Presets Drawer -->
    <nz-drawer
      [nzVisible]="showFilters()"
      nzPlacement="left"
      [nzWidth]="isMobile() ? '88vw' : 420"
      [nzBodyStyle]="{ padding: '16px' }"
      [nzTitle]="filterDrawerTitleTpl"
      (nzOnClose)="showFilters.set(false)"
    >
      <ng-template #filterDrawerTitleTpl>
        <div class="flex items-center gap-2">
          <nz-icon
            nzType="filter"
            [nzTheme]="
              filters().length > 0 || activeSavedFilterId() ? 'fill' : 'outline'
            "
            class="text-primary"
          />
          <span class="font-semibold text-base text-text">Filters</span>
          @if (filters().length > 0) {
            <span
              class="px-2 py-0.5 rounded-full text-xs font-semibold bg-primary-container text-on-primary-container tabular-nums"
            >
              {{ filters().length }}
            </span>
          }
        </div>
      </ng-template>
      <ng-container *nzDrawerContent>
        @if (activeViewType() === "timeline") {
          <div class="timeline-filter-hint">
            <nz-icon nzType="info-circle" />
            <span>
              To narrow the timeline by date, add a condition for its date field
              and choose <strong>Between</strong>.
            </span>
          </div>
        }
        <app-filter-panel
          [collectionId]="collectionId()"
          [fields]="ctx.fields()"
          [inDrawer]="true"
          [drawerOpen]="showFilters()"
          [(savedFilters)]="savedFilters"
          [(filters)]="filters"
          [(activeSavedFilterId)]="activeSavedFilterId"
          (close)="showFilters.set(false)"
        />
      </ng-container>
    </nz-drawer>
  `,
  styles: `
    .unified-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: nowrap;
      min-height: 40px;
      padding: 4px 12px;
      background: var(--app-surface);
      border-bottom: 1px solid var(--app-outline-variant);
      flex-shrink: 0;
    }

    .unified-left {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }

    .unified-toolbar {
      flex: 1 1 auto;
      min-width: 0;
    }

    .bar-icon-btn {
      width: 28px !important;
      height: 28px !important;
      padding: 0 !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      color: var(--app-text-secondary) !important;
      border-radius: 6px !important;
    }

    .bar-text-btn {
      height: 28px !important;
      padding: 0 8px !important;
      font-size: 12.5px !important;
      display: inline-flex !important;
      align-items: center !important;
      gap: 5px !important;
      color: var(--app-text-secondary) !important;
      border-radius: 6px !important;
    }

    .saved-view-select {
      width: 150px;
      min-width: 110px;
      max-width: 180px;
    }

    @media (max-width: 767px) {
      .unified-bar {
        flex-direction: column;
        align-items: stretch;
        gap: 4px;
        padding: 6px 10px;
      }

      .saved-view-select {
        flex: 1 1 auto;
        width: auto;
        max-width: none;
      }
    }

    @media (min-width: 768px) {
      .unified-bar {
        padding: 4px 16px;
      }
    }

    .table-options-popover-content {
      width: 280px;
      max-width: calc(100vw - 40px);
    }

    .table-options-section-heading {
      margin-bottom: 8px;
      color: var(--app-text);
      font-size: 0.86rem;
      font-weight: 600;
    }

    .table-options-drawer {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-height: 100%;
    }

    .column-options {
      display: flex;
      flex-direction: column;
      gap: 3px;
      max-height: 220px;
      overflow: auto;
      margin: 8px 0 14px;
    }

    .column-options label,
    .density-option {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      color: var(--app-text-secondary);
      font-size: 0.82rem;
    }

    .column-options label {
      box-sizing: border-box;
      width: 100%;
      min-height: 32px;
      gap: 10px;
      margin: 0;
      padding: 6px 8px;
      border-radius: var(--radius-sm);
      cursor: pointer;
    }

    .column-options label:hover {
      background: var(--app-surface-container);
    }

    .column-options label > span:last-child {
      flex: 1 1 auto;
      min-width: 0;
      padding-inline: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .density-option {
      justify-content: space-between;
      padding-top: 10px;
      border-top: 1px solid var(--app-outline-variant);
    }

    .density-options {
      display: flex;
      flex: 0 0 auto;
    }

    .density-options label {
      padding-inline: 8px;
      font-size: 0.78rem;
    }

    .timeline-filter-hint {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin-bottom: 12px;
      padding: 10px 12px;
      border: 1px solid var(--app-outline-variant);
      border-radius: var(--radius-md);
      background: var(--app-primary-container);
      color: var(--app-on-primary-container);
      font-size: 0.8rem;
      line-height: 1.45;
    }

    .timeline-filter-hint nz-icon {
      flex: 0 0 auto;
      margin-top: 2px;
    }

    @media (max-width: 560px) {
      .saved-view-new-button span {
        display: none;
      }

      .saved-view-bar {
        gap: 6px;
      }

      .saved-view-select {
        flex-basis: 42%;
        max-width: none;
      }

      .table-options-drawer .column-options {
        max-height: min(38dvh, 300px);
      }

      .density-option {
        align-items: flex-start;
      }
    }

    :host {
      display: flex;
      flex-direction: column;
      flex: 1 1 0%;
      min-height: 0;
    }

    .loading-bar-indeterminate {
      width: 38%;
      animation: pt-indeterminate 1.2s ease-in-out infinite;
    }

    @keyframes pt-indeterminate {
      0% {
        transform: translateX(-100%);
      }
      100% {
        transform: translateX(300%);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .loading-bar-indeterminate {
        animation: none;
        width: 100%;
      }
    }
  `,
})
export class TableView {
  protected readonly ctx = inject(CollectionContext);
  protected readonly catalog = inject(FieldTypeCatalog);
  private readonly records = inject(RecordsApi);
  private readonly savedFiltersApi = inject(SavedFiltersApi);
  private readonly savedViewsApi = inject(SavedCollectionViewsApi);
  private readonly modal = inject(NzModalService);
  private readonly notify = inject(Notify);
  private readonly storage = inject(LocalStorageService);
  private seenVersion = untracked(() => this.ctx.recordsVersion());
  private lastLoadedCollectionId: string | null = untracked(
    () => this.ctx.id() ?? null,
  );
  private timelineGeneration = 0;
  private timelineLoadRequestId = 0;
  private isRestoring = false;

  private storageKey(id: string): string {
    return `tracker_view_pref_${id}`;
  }

  private loadPreferences(id: string): TrackerViewPreferences | null {
    if (!id) return null;
    return this.storage.getItem<TrackerViewPreferences>(this.storageKey(id));
  }

  private readonly initialPref = this.loadPreferences(
    untracked(() => this.ctx.id() ?? ""),
  );

  /** Phones get cards; tablets and desktops get the table. */
  protected readonly isMobile = toSignal(
    inject(BreakpointObserver)
      .observe("(max-width: 767px)")
      .pipe(map((s) => s.matches)),
    { initialValue: false },
  );

  protected readonly isDesktop = toSignal(
    inject(BreakpointObserver)
      .observe("(min-width: 1024px)")
      .pipe(map((s) => s.matches)),
    { initialValue: true },
  );

  protected readonly collectionId = computed(() => this.ctx.id() ?? "");

  /* ------------------------------ query state ------------------------------ */
  protected readonly searchInput = signal("");
  protected readonly search = signal("");
  protected readonly sortBy = signal<string | null>(
    this.initialPref?.sortBy ?? null,
  );
  protected readonly sortDir = signal<"asc" | "desc">(
    this.initialPref?.sortDir ?? "desc",
  );
  protected readonly page = signal(1);
  protected readonly pageSize = signal(25);
  protected readonly filters = signal<FilterDraft[]>(
    this.initialPref?.filters ?? [],
  );
  protected readonly showFilters = signal(false);
  protected readonly showTableOptions = signal(false);
  protected readonly savedFilters = signal<SavedFilter[]>([]);
  /** Currently selected saved filter name shown inside the unified Filters button */
  protected readonly activeSavedFilterName = computed(() => {
    const id = this.activeSavedFilterId();
    if (!id) return null;
    return this.savedFilters().find((f) => f.id === id)?.name ?? null;
  });
  /** Currently applied saved filter id (tracked at this level for toolbar) */
  protected readonly activeSavedFilterId = signal<string | null>(
    this.initialPref?.activeSavedFilterId ?? null,
  );
  protected readonly savedViews = signal<SavedCollectionView[]>([]);
  protected readonly visibleColumnIds = signal<string[]>(
    this.initialPref?.visibleColumnIds ?? [],
  );
  protected readonly tableDensity = signal<"comfortable" | "compact">(
    this.initialPref?.tableDensity === "compact" ? "compact" : "comfortable",
  );
  protected readonly activeViewId = signal<string>(
    this.initialPref?.activeViewId ?? "table",
  );
  protected readonly activeView = computed(
    () =>
      this.savedViews().find((view) => view.id === this.activeViewId()) ?? null,
  );
  protected readonly activeViewType = computed<SavedCollectionViewType>(
    () => this.activeView()?.type ?? "table",
  );
  protected readonly activeViewConfig = signal<SavedCollectionViewConfig>({});
  protected readonly timelineSortLabel = computed(() => {
    const fieldId = this.sortBy() ?? this.activeViewConfig().dateFieldId;
    return fieldId ? (this.ctx.fieldsById().get(fieldId)?.name ?? null) : null;
  });
  protected readonly calendarMonth = signal(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  protected readonly calendarData = signal<RecordList | null>(null);
  protected readonly calendarLoading = signal(false);
  protected readonly calendarError = signal<string | null>(null);
  private readonly calendarReloadVersion = signal(0);
  protected readonly timelineItems = signal<TrackerRecord[]>([]);
  protected readonly timelineReferences = signal<
    Record<string, RecordReference>
  >({});
  protected readonly timelinePage = signal(0);
  protected readonly timelineHasMore = signal(false);
  protected readonly timelineLoading = signal(false);
  protected readonly timelineLoadingMore = signal(false);
  protected readonly timelineError = signal<string | null>(null);
  protected readonly timelineLoadMoreError = signal<string | null>(null);
  private readonly timelineReloadVersion = signal(0);

  /* -------------------------- derived from fields --------------------------- */
  protected readonly availableColumns = computed<Field[]>(() =>
    this.ctx.fields().filter((field) => field.showInList),
  );
  protected readonly columns = computed<Field[]>(() => {
    const available = this.availableColumns();
    const selectedIds = this.visibleColumnIds();
    if (!selectedIds.length) return available;
    const visible = new Set(selectedIds);
    if (available[0]) visible.add(available[0].id);
    return available.filter((field) => visible.has(field.id));
  });
  protected isColumnVisible(field: Field): boolean {
    return this.columns().some((column) => column.id === field.id);
  }
  protected isPinnedColumn(field: Field): boolean {
    return this.availableColumns()[0]?.id === field.id;
  }
  protected setColumnVisibility(field: Field, visible: boolean): void {
    if (this.isPinnedColumn(field)) return;
    const visibleIds = new Set(this.columns().map((column) => column.id));
    if (visible) visibleIds.add(field.id);
    else visibleIds.delete(field.id);
    this.visibleColumnIds.set(
      this.availableColumns()
        .filter((column) => visibleIds.has(column.id))
        .map((column) => column.id),
    );
  }
  protected setTableDensity(value: unknown): void {
    if (value === "compact" || value === "comfortable")
      this.tableDensity.set(value);
  }
  protected readonly titleCol = computed<Field | undefined>(
    () => this.columns()[0],
  );
  protected readonly cardFields = computed<Field[]>(() =>
    this.columns().slice(1),
  );
  protected readonly sortableColumns = computed<Field[]>(() =>
    this.columns().filter((f) => this.catalog.sortableFor(f)),
  );
  protected readonly sortField = computed<Field | null>(() => {
    const id = this.sortBy();
    return id ? (this.ctx.fieldsById().get(id) ?? null) : null;
  });
  protected readonly activeFilters = computed(() =>
    toApiFilters(this.filters(), this.ctx.fieldsById(), this.catalog),
  );
  protected readonly hasQuery = computed(
    () => !!this.search() || this.activeFilters().length > 0,
  );
  /** Total records in the collection (for "3 of 24 match"). */
  protected readonly total = computed(
    () => this.ctx.detail.value()?.recordCount ?? 0,
  );

  /* --------------------------- request parameters --------------------------- */
  private readonly baseParams = computed(() => {
    const p: Record<string, string | number> = {};
    if (this.search()) p["search"] = this.search();
    const f = this.activeFilters();
    if (f.length) p["filters"] = JSON.stringify(f);
    return p;
  });

  private readonly listParams = computed(() => {
    const p: Record<string, string | number> = {
      ...this.baseParams(),
      page: this.page(),
      pageSize: this.pageSize(),
    };
    const by = this.sortBy();
    if (by) {
      p["sortBy"] = by;
      p["sortDir"] = this.sortDir();
    }
    return p;
  });

  /* -------------------------------- data ------------------------------------ */
  protected readonly list = httpResource<RecordList>(() => {
    const id = this.ctx.id();
    return id
      ? { url: `/api/collections/${id}/records`, params: this.listParams() }
      : undefined;
  });

  /** Same search and filters, so totals always describe what the list shows. */
  protected readonly summary = httpResource<SummaryReport>(() => {
    const id = this.ctx.id();
    return id
      ? { url: `/api/collections/${id}/summary`, params: this.baseParams() }
      : undefined;
  });

  /** Keeps the previous page on screen while the next one loads. */
  protected readonly data = linkedSignal<
    RecordList | undefined,
    RecordList | undefined
  >({
    source: () => this.list.value(),
    computation: (next, previous) => next ?? previous?.value,
  });

  protected readonly metrics = computed(
    () => this.summary.value()?.metrics ?? [],
  );

  protected readonly totalPages = computed(() => {
    const total = this.data()?.total ?? 0;
    return Math.max(1, Math.ceil(total / this.pageSize()));
  });

  protected readonly rangeStart = computed(() => {
    const total = this.data()?.total ?? 0;
    if (total === 0) return 0;
    return (this.page() - 1) * this.pageSize() + 1;
  });

  protected readonly rangeEnd = computed(() => {
    const total = this.data()?.total ?? 0;
    return Math.min(this.page() * this.pageSize(), total);
  });

  constructor() {
    // reload the list and totals when a drawer saved or deleted a record
    effect(() => {
      const version = this.ctx.recordsVersion();
      untracked(() => {
        if (version === this.seenVersion) return;
        this.seenVersion = version;
        this.list.reload();
        this.summary.reload();
      });
    });

    // Load saved filters whenever the collection switches so active filter name stays visible even when drawer is closed
    effect(() => {
      const colId = this.collectionId();
      if (!colId) {
        untracked(() => {
          this.savedFilters.set([]);
          this.savedViews.set([]);
        });
        return;
      }
      untracked(() => {
        this.savedFiltersApi
          .list(colId)
          .then((list) => {
            if (this.collectionId() === colId) {
              this.savedFilters.set(list);
            }
          })
          .catch(() => {
            // Silently ignore background list fetch failures here; FilterPanel surfaces errors if opened
          });
        this.savedViewsApi
          .list(colId)
          .then((list) => {
            if (this.collectionId() !== colId) return;
            this.savedViews.set(list);
            const preferred = this.loadPreferences(colId)?.activeViewId;
            if (preferred && list.some((view) => view.id === preferred))
              this.selectView(preferred);
            else if (!list.some((view) => view.id === this.activeViewId()))
              this.selectView("table");
          })
          .catch((err) => {
            if (this.collectionId() === colId)
              this.notify.error(
                problemMessage(err, "Could not load saved views."),
              );
          });
      });
    });

    effect((onCleanup) => {
      const collectionId = this.collectionId();
      const viewType = this.activeViewType();
      const dateFieldId = this.activeViewConfig().dateFieldId;
      const month = this.calendarMonth();
      const reloadVersion = this.calendarReloadVersion();
      const recordsVersion = this.ctx.recordsVersion();

      if (viewType !== "calendar" || !collectionId) {
        this.calendarData.set(null);
        this.calendarLoading.set(false);
        this.calendarError.set(null);
        return;
      }

      const dateField = dateFieldId
        ? this.ctx.fieldsById().get(dateFieldId)
        : undefined;
      const dateKind = dateField ? this.catalog.kindFor(dateField) : undefined;
      if (!dateField || (dateKind !== "date" && dateKind !== "dateTime")) {
        this.calendarData.set(null);
        this.calendarLoading.set(false);
        this.calendarError.set(
          "Choose a date or date-time field in this calendar's settings.",
        );
        return;
      }

      let cancelled = false;
      onCleanup(() => {
        cancelled = true;
      });

      this.calendarData.set(null);
      this.calendarLoading.set(true);
      this.calendarError.set(null);
      const params = this.calendarParams(dateField, month);
      void this.fetchCalendarRecords(
        collectionId,
        dateField,
        month,
        params,
        () => cancelled,
      )
        .then((result) => {
          if (!cancelled && result) this.calendarData.set(result);
        })
        .catch((error: unknown) => {
          if (!cancelled)
            this.calendarError.set(
              problemMessage(error, "Could not load calendar events."),
            );
        })
        .finally(() => {
          if (!cancelled) this.calendarLoading.set(false);
        });
      void reloadVersion;
      void recordsVersion;
    });

    effect((onCleanup) => {
      const collectionId = this.collectionId();
      const viewType = this.activeViewType();
      const dateFieldId = this.activeViewConfig().dateFieldId;
      const search = this.search();
      const filters = this.activeFilters();
      const requestedSortBy = this.sortBy();
      const requestedSortDir = this.sortDir();
      const reloadVersion = this.timelineReloadVersion();
      const recordsVersion = this.ctx.recordsVersion();

      if (viewType !== "timeline" || !collectionId) {
        this.timelineItems.set([]);
        this.timelineReferences.set({});
        this.timelinePage.set(0);
        this.timelineHasMore.set(false);
        this.timelineLoading.set(false);
        this.timelineLoadingMore.set(false);
        this.timelineError.set(null);
        this.timelineLoadMoreError.set(null);
        return;
      }

      const dateField = dateFieldId
        ? this.ctx.fieldsById().get(dateFieldId)
        : undefined;
      const dateKind = dateField ? this.catalog.kindFor(dateField) : undefined;
      if (!dateField || (dateKind !== "date" && dateKind !== "dateTime")) {
        this.timelineItems.set([]);
        this.timelineReferences.set({});
        this.timelinePage.set(0);
        this.timelineHasMore.set(false);
        this.timelineLoading.set(false);
        this.timelineLoadingMore.set(false);
        this.timelineError.set(
          "Choose a date or date-time field in this timeline's settings.",
        );
        this.timelineLoadMoreError.set(null);
        return;
      }

      const generation = ++this.timelineGeneration;
      let cancelled = false;
      onCleanup(() => {
        cancelled = true;
        if (this.timelineGeneration === generation)
          this.timelineGeneration += 1;
        this.timelineLoadRequestId += 1;
      });

      this.timelineItems.set([]);
      this.timelineReferences.set({});
      this.timelinePage.set(0);
      this.timelineHasMore.set(false);
      this.timelineLoading.set(true);
      this.timelineLoadingMore.set(false);
      this.timelineError.set(null);
      this.timelineLoadMoreError.set(null);

      const params = this.timelineParams(
        dateField.id,
        search,
        filters,
        requestedSortBy,
        requestedSortDir,
      );
      void this.records
        .list(collectionId, { ...params, page: 1 })
        .then((result) => {
          if (cancelled) return;
          this.timelineItems.set(result.items);
          this.timelineReferences.set(result.references);
          this.timelinePage.set(result.page);
          this.timelineHasMore.set(
            result.items.length > 0 &&
              result.page * result.pageSize < result.total,
          );
        })
        .catch((error: unknown) => {
          if (!cancelled)
            this.timelineError.set(
              problemMessage(error, "Could not load timeline records."),
            );
        })
        .finally(() => {
          if (!cancelled) this.timelineLoading.set(false);
        });

      void reloadVersion;
      void recordsVersion;
    });

    // Restore saved preferences whenever the collection id switches
    effect(() => {
      const currentId = this.collectionId();
      if (!currentId) return;

      if (currentId !== this.lastLoadedCollectionId) {
        this.lastLoadedCollectionId = currentId;
        const pref = this.loadPreferences(currentId);
        untracked(() => {
          this.isRestoring = true;
          this.sortBy.set(pref?.sortBy ?? null);
          this.sortDir.set(pref?.sortDir ?? "desc");
          this.filters.set(pref?.filters ?? []);
          this.activeSavedFilterId.set(pref?.activeSavedFilterId ?? null);
          this.activeViewId.set(pref?.activeViewId ?? "table");
          this.visibleColumnIds.set(pref?.visibleColumnIds ?? []);
          this.tableDensity.set(
            pref?.tableDensity === "compact" ? "compact" : "comfortable",
          );
          this.activeViewConfig.set({});
          this.isRestoring = false;
        });
      }
    });

    // Validate restored preferences against schema fields when loaded
    effect(() => {
      const fields = this.ctx.fields();
      if (!fields || fields.length === 0) return;

      const fieldIds = new Set(fields.map((f) => f.id));

      untracked(() => {
        const currentSortBy = this.sortBy();
        if (currentSortBy && !fieldIds.has(currentSortBy)) {
          this.sortBy.set(null);
        }

        const currentFilters = this.filters();
        if (currentFilters.length > 0) {
          const validFilters = currentFilters.filter(
            (f) => !f.fieldId || fieldIds.has(f.fieldId),
          );
          if (validFilters.length !== currentFilters.length) {
            this.filters.set(validFilters);
            if (validFilters.length === 0 && this.activeSavedFilterId()) {
              this.activeSavedFilterId.set(null);
            }
          }
        }
      });
    });

    // Persist preferences to localStorage whenever sorting or filters change
    effect(() => {
      const colId = this.collectionId();
      const by = this.sortBy();
      const dir = this.sortDir();
      const f = this.filters();
      const savedId = this.activeSavedFilterId();
      const activeView = this.activeViewId();

      if (!colId || this.isRestoring) return;

      const pref: TrackerViewPreferences = {
        sortBy: by,
        sortDir: dir,
        filters: f,
        activeSavedFilterId: savedId,
        activeViewId: activeView,
        visibleColumnIds: this.visibleColumnIds(),
        tableDensity: this.tableDensity(),
      };

      this.storage.setItem(this.storageKey(colId), pref);
    });

    // debounce the search box
    effect((onCleanup) => {
      const value = this.searchInput().trim();
      const timer = setTimeout(() => this.search.set(value), 300);
      onCleanup(() => clearTimeout(timer));
    });

    // any query / sort change returns to the first page
    effect(() => {
      this.search();
      this.activeFilters();
      this.sortBy();
      this.sortDir();
      untracked(() => this.page.set(1));
    });

    // the server clamps out-of-range pages
    effect(() => {
      const d = this.list.value();
      if (d && d.page !== untracked(this.page))
        untracked(() => this.page.set(d.page));
    });
  }

  /* -------------------------------- sort -------------------------------- */
  /** Desktop header click: asc -> desc -> default. */
  protected toggleSort(field: Field): void {
    if (this.sortBy() !== field.id) {
      this.sortBy.set(field.id);
      this.sortDir.set("asc");
    } else if (this.sortDir() === "asc") {
      this.sortDir.set("desc");
    } else {
      this.resetSort();
    }
  }

  /** Mobile menu: choosing the same field again flips the direction. */
  protected pickSort(field: Field): void {
    if (this.sortBy() !== field.id) {
      this.sortBy.set(field.id);
      this.sortDir.set("asc");
    } else {
      this.sortDir.set(this.sortDir() === "asc" ? "desc" : "asc");
    }
  }

  protected resetSort(): void {
    this.sortBy.set(null);
    this.sortDir.set("desc");
  }

  protected reloadCalendar(): void {
    this.calendarReloadVersion.update((version) => version + 1);
  }

  protected reloadTimeline(): void {
    this.timelineReloadVersion.update((version) => version + 1);
  }

  protected async loadMoreTimeline(): Promise<void> {
    const collectionId = this.collectionId();
    const dateFieldId = this.activeViewConfig().dateFieldId;
    if (
      !collectionId ||
      this.activeViewType() !== "timeline" ||
      !dateFieldId ||
      !this.timelineHasMore() ||
      this.timelineLoadingMore()
    )
      return;

    const generation = this.timelineGeneration;
    const requestId = ++this.timelineLoadRequestId;
    const page = this.timelinePage() + 1;
    this.timelineLoadingMore.set(true);
    this.timelineLoadMoreError.set(null);
    try {
      const result = await this.records.list(collectionId, {
        ...this.timelineParams(
          dateFieldId,
          this.search(),
          this.activeFilters(),
          this.sortBy(),
          this.sortDir(),
        ),
        page,
      });
      if (
        generation !== this.timelineGeneration ||
        requestId !== this.timelineLoadRequestId
      )
        return;

      this.timelineItems.update((current) => {
        const ids = new Set(current.map((record) => record.id));
        return [
          ...current,
          ...result.items.filter((record) => {
            if (ids.has(record.id)) return false;
            ids.add(record.id);
            return true;
          }),
        ];
      });
      this.timelineReferences.update((current) => ({
        ...current,
        ...result.references,
      }));
      this.timelinePage.set(result.page);
      this.timelineHasMore.set(
        result.items.length > 0 && result.page * result.pageSize < result.total,
      );
    } catch (error) {
      if (
        generation === this.timelineGeneration &&
        requestId === this.timelineLoadRequestId
      )
        this.timelineLoadMoreError.set(
          problemMessage(error, "Could not load more timeline records."),
        );
    } finally {
      if (
        generation === this.timelineGeneration &&
        requestId === this.timelineLoadRequestId
      )
        this.timelineLoadingMore.set(false);
    }
  }

  private timelineParams(
    dateFieldId: string,
    search: string,
    filters: ApiFilter[],
    sortBy: string | null,
    sortDir: "asc" | "desc",
  ): Record<string, string | number> {
    const params: Record<string, string | number> = {
      pageSize: TIMELINE_PAGE_SIZE,
      sortBy: sortBy ?? dateFieldId,
      sortDir: sortBy ? sortDir : "asc",
    };
    if (search) params["search"] = search;
    if (filters.length) params["filters"] = JSON.stringify(filters);
    return params;
  }

  protected createCalendarEntry(date: Date): void {
    if (!this.ctx.canEdit()) return;
    const fieldId = this.activeViewConfig().dateFieldId;
    const field = fieldId ? this.ctx.fieldsById().get(fieldId) : undefined;
    if (!field || (field.type !== "date" && field.type !== "dateTime")) {
      this.notify.error(
        "Choose an editable date field in the calendar settings before adding records by date.",
      );
      return;
    }

    const initialValue =
      field.type === "date"
        ? toIsoDate(date)
        : new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate(),
          ).toISOString();
    this.ctx.openCreate({ [field.key]: initialValue });
  }

  private calendarParams(
    field: Field,
    month: Date,
  ): Record<string, string | number> {
    const filters = [...this.activeFilters()];
    if (filters.length < 20) {
      const year = month.getFullYear();
      const monthIndex = month.getMonth();
      const start = new Date(year, monthIndex, 1);
      const nextMonth = new Date(year, monthIndex + 1, 1);
      const dateOnly = this.catalog.kindFor(field) === "date";
      const dateValue = (date: Date) =>
        `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      filters.push({
        fieldId: field.id,
        operator: "between",
        value: dateOnly ? dateValue(start) : start.toISOString(),
        value2: dateOnly
          ? dateValue(new Date(year, monthIndex + 1, 0))
          : new Date(nextMonth.getTime() - 1).toISOString(),
      });
    }

    const params: Record<string, string | number> = {
      ...this.baseParams(),
      page: 1,
      pageSize: CALENDAR_PAGE_SIZE,
    };
    if (filters.length) params["filters"] = JSON.stringify(filters);
    else delete params["filters"];

    const sortBy = this.sortBy();
    if (sortBy) {
      params["sortBy"] = sortBy;
      params["sortDir"] = this.sortDir();
    }
    return params;
  }

  private async fetchCalendarRecords(
    collectionId: string,
    dateField: Field,
    month: Date,
    params: Record<string, string | number>,
    isCancelled: () => boolean,
  ): Promise<RecordList | null> {
    const records = new Map<string, TrackerRecord>();
    const references: Record<string, RecordReference> = {};
    let total = 0;
    let page = 1;

    while (true) {
      if (isCancelled()) return null;
      const result = await this.records.list(collectionId, { ...params, page });
      if (isCancelled()) return null;
      const previousCount = records.size;
      total = result.total;
      for (const record of result.items) records.set(record.id, record);
      Object.assign(references, result.references);
      if (
        records.size >= total ||
        result.items.length === 0 ||
        records.size === previousCount
      )
        break;
      page += 1;
    }

    const items = [...records.values()].filter((record) =>
      this.recordIsInCalendarMonth(record, dateField, month),
    );
    return {
      items,
      total: items.length,
      page: 1,
      pageSize: CALENDAR_PAGE_SIZE,
      references,
    };
  }

  private recordIsInCalendarMonth(
    record: TrackerRecord,
    field: Field,
    month: Date,
  ): boolean {
    const value = record.values[field.key];
    if (typeof value !== "string" || !value) return false;
    const dateOnly = this.catalog.kindFor(field) === "date";
    let date: Date;
    if (dateOnly) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
      date = match
        ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
        : new Date(value);
    } else {
      date = new Date(value);
    }
    return (
      !Number.isNaN(date.getTime()) &&
      date.getFullYear() === month.getFullYear() &&
      date.getMonth() === month.getMonth()
    );
  }

  protected selectView(id: string): void {
    if (id === "table") {
      this.activeViewId.set("table");
      this.activeViewConfig.set({});
      this.activeSavedFilterId.set(null);
      return;
    }
    const view = this.savedViews().find((item) => item.id === id);
    if (!view) return;
    try {
      const config = parseSavedViewConfig(view.configJson);
      this.activeViewId.set(view.id);
      this.activeViewConfig.set(config);
      this.searchInput.set(config.search ?? "");
      this.search.set(config.search ?? "");
      this.sortBy.set(config.sortBy ?? null);
      this.sortDir.set(config.sortDir ?? "desc");
      this.filters.set(
        (config.filters ?? []).map((filter) => ({
          id: crypto.randomUUID(),
          fieldId: filter.fieldId,
          op: filter.op,
          value: filter.value ?? null,
          value2: filter.value2 ?? null,
        })),
      );
      this.activeSavedFilterId.set(null);
    } catch (error) {
      this.notify.error(
        problemMessage(error, "This saved view has invalid settings."),
      );
      this.selectView("table");
    }
  }

  protected async saveView(): Promise<void> {
    const collectionId = this.collectionId();
    if (!collectionId) return;
    const result = await this.showViewDialog();
    if (!result) return;
    const config: SavedCollectionViewConfig = {
      ...result.config,
      filters: this.filters()
        .filter((filter) => filter.fieldId && filter.op)
        .map(({ fieldId, op, value, value2 }) => ({
          fieldId,
          op,
          value,
          value2,
        })),
      sortBy: this.sortBy(),
      sortDir: this.sortDir(),
      search: this.search(),
    };
    try {
      const created = await this.savedViewsApi.create(collectionId, {
        name: result.name,
        type: result.type,
        configJson: JSON.stringify(config),
      });
      this.savedViews.update((views) =>
        [...views, created].sort((a, b) => a.name.localeCompare(b.name)),
      );
      this.selectView(created.id);
      this.notify.info("View saved.");
    } catch (err) {
      this.notify.error(problemMessage(err, "Could not save this view."));
    }
  }

  protected async editViewSettings(): Promise<void> {
    const collectionId = this.collectionId();
    const view = this.activeView();
    if (!collectionId || !view) return;

    const result = await this.showViewDialog({
      name: view.name,
      type: view.type,
      config: this.activeViewConfig(),
    });
    if (!result) return;

    const config: SavedCollectionViewConfig = {
      filters: this.filters()
        .filter((filter) => filter.fieldId && filter.op)
        .map(({ fieldId, op, value, value2 }) => ({
          fieldId,
          op,
          value,
          value2,
        })),
      sortBy: this.sortBy(),
      sortDir: this.sortDir(),
      search: this.search(),
      ...result.config,
    };
    try {
      const updated = await this.savedViewsApi.update(collectionId, view.id, {
        name: result.name,
        type: result.type,
        configJson: JSON.stringify(config),
      });
      this.savedViews.update((views) =>
        views.map((item) => (item.id === updated.id ? updated : item)),
      );
      this.activeViewConfig.set(config);
      this.notify.info("View settings updated.");
    } catch (err) {
      this.notify.error(problemMessage(err, "Could not update this view."));
    }
  }

  protected async moveKanbanRecord(move: {
    record: TrackerRecord;
    value: unknown;
  }): Promise<void> {
    if (!this.ctx.canEdit()) return;
    const fieldId = this.activeViewConfig().groupByFieldId;
    const field = fieldId ? this.ctx.fieldsById().get(fieldId) : undefined;
    if (!field || move.record.values[field.key] === move.value) return;
    try {
      await this.records.update(
        move.record.id,
        { ...move.record.values, [field.key]: move.value },
        move.record.version,
      );
      this.ctx.recordsChanged();
      this.notify.info("Record moved.");
    } catch (error) {
      this.notify.error(problemMessage(error, "Could not move this record."));
    }
  }

  private showViewDialog(
    initial?: SavedViewDialogData["initial"],
  ): Promise<SavedViewDialogResult | undefined> {
    return new Promise((resolve) => {
      const data: SavedViewDialogData = {
        fields: this.ctx.fields(),
        ...(initial ? { initial } : {}),
      };
      const modalRef = this.modal.create<
        SavedViewDialog,
        SavedViewDialogData,
        SavedViewDialogResult
      >({
        nzContent: SavedViewDialog,
        nzData: data,
        nzTitle: initial ? "Edit collection view" : "Save collection view",
        nzFooter: null,
        nzWidth: 460,
      });
      modalRef.afterClose.subscribe(resolve);
    });
  }

  protected async saveCurrentView(): Promise<void> {
    const collectionId = this.collectionId();
    const view = this.activeView();
    if (!collectionId || !view) return;
    const config: SavedCollectionViewConfig = {
      ...this.activeViewConfig(),
      filters: this.filters()
        .filter((filter) => filter.fieldId && filter.op)
        .map(({ fieldId, op, value, value2 }) => ({
          fieldId,
          op,
          value,
          value2,
        })),
      sortBy: this.sortBy(),
      sortDir: this.sortDir(),
      search: this.search(),
    };
    try {
      const updated = await this.savedViewsApi.update(collectionId, view.id, {
        name: view.name,
        type: view.type,
        configJson: JSON.stringify(config),
      });
      this.savedViews.update((views) =>
        views.map((item) => (item.id === updated.id ? updated : item)),
      );
      this.activeViewConfig.set(config);
      this.notify.info("View changes saved.");
    } catch (err) {
      this.notify.error(
        problemMessage(err, "Could not save changes to this view."),
      );
    }
  }

  protected async deleteView(): Promise<void> {
    const collectionId = this.collectionId();
    const view = this.activeView();
    if (!collectionId || !view) return;
    const confirmed = await this.confirm(
      "Delete saved view?",
      `"${view.name}" will be removed from your saved views.`,
      "Delete",
    );
    if (!confirmed) return;
    try {
      await this.savedViewsApi.delete(collectionId, view.id);
      this.savedViews.update((views) =>
        views.filter((item) => item.id !== view.id),
      );
      this.selectView("table");
      this.notify.info("Saved view deleted.");
    } catch (err) {
      this.notify.error(
        problemMessage(err, "Could not delete the saved view."),
      );
    }
  }

  protected clearAll(): void {
    this.searchInput.set("");
    this.search.set("");
    this.filters.set([]);
    this.activeSavedFilterId.set(null);
  }

  protected removeFilterByIndex(index: number): void {
    this.filters.update((list) => list.filter((_, idx) => idx !== index));
    if (this.filters().length === 0) {
      this.activeSavedFilterId.set(null);
    }
  }

  protected clearAllFilters(): void {
    this.filters.set([]);
    this.activeSavedFilterId.set(null);
  }

  /* ---------------------------- drawer open ------------------------------ */
  protected openView(
    record: TrackerRecord,
    references: Record<string, RecordReference>,
  ): void {
    this.ctx.openView(record, references);
  }

  protected openEdit(
    record: TrackerRecord,
    references: Record<string, RecordReference>,
  ): void {
    if (this.ctx.canEdit()) {
      this.ctx.openEdit(record, references);
    } else {
      this.ctx.openView(record, references);
    }
  }

  /* ------------------------------- export -------------------------------- */
  protected async export(): Promise<void> {
    const id = this.ctx.id();
    if (!id) return;
    try {
      await this.records.exportCsv(
        id,
        this.baseParams(),
        this.ctx.detail.value()?.name ?? "export",
      );
    } catch (err) {
      this.notify.error(problemMessage(err, "Export failed."));
    }
  }

  /* ------------------------------- delete -------------------------------- */
  protected async remove(record: TrackerRecord): Promise<void> {
    const name = recordLabel(record, this.titleCol()?.key);

    if (
      !(await this.confirm(
        "Delete record?",
        `"${name}" will be permanently deleted.`,
        "Delete",
      ))
    )
      return;

    try {
      await this.records.remove(record.id, false);
    } catch (err) {
      if (httpStatus(err) !== 409)
        return this.notify.error(problemMessage(err));

      const count = problemExtension<number>(err, "referenceCount") ?? 0;
      const again = await this.confirm(
        "This record is referenced elsewhere",
        `${count} other record(s) point to "${name}". Deleting it will clear those references.`,
        "Delete anyway",
      );
      if (!again) return;

      try {
        await this.records.remove(record.id, true);
      } catch (error) {
        return this.notify.error(problemMessage(error));
      }
    }

    this.notify.info("Record deleted.");
    this.list.reload();
    this.summary.reload();
    this.ctx.detail.reload();
  }

  private confirm(
    title: string,
    message: string,
    confirmLabel: string,
  ): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const modalRef = this.modal.create<ConfirmDialog, unknown, boolean>({
        nzContent: ConfirmDialog,
        nzData: { title, message, confirmLabel, destructive: true },
        nzFooter: null,
        nzWidth: 420,
      });
      modalRef.afterClose.subscribe((value) => resolve(value === true));
    });
  }

  protected shareRecord(
    record: TrackerRecord,
    references: Record<string, RecordReference>,
  ): void {
    const col = this.ctx.detail.value();
    if (!col) return;

    const titleKey = this.titleCol()?.key;
    const title = recordLabel(record, titleKey, "Record");
    const fieldsList = col.fields.map((f) => ({
      label: f.name,
      value: this.formatShareValue(f, record.values[f.key], references),
    }));

    this.modal.create({
      nzContent: ShareDialog,
      nzData: {
        type: "record",
        title,
        subtitle: col.name,
        icon: col.icon,
        fields: fieldsList,
        recordId: record.id,
      },
      nzFooter: null,
      nzWidth: 620,
      nzStyle: { maxWidth: "95vw" },
    });
  }

  private formatShareValue(
    f: Field,
    v: unknown,
    references: Record<string, RecordReference>,
  ): string {
    if (v === null || v === undefined || v === "") return "—";
    if (f.type === "boolean") return v === true ? "Yes" : "No";
    if (f.type === "rating") return `${v} / ${f.config?.max ?? 5} ★`;
    if (f.type === "currency")
      return formatCurrency(Number(v), f.config?.currency ?? "USD");
    if (f.type === "number") return formatNumber(Number(v));
    if (f.type === "date") return formatDate(String(v));
    if (f.type === "dateTime") return formatDateTime(String(v));
    if (f.type === "multiSelect" && Array.isArray(v)) return v.join(", ");
    if (f.type === "reference" && typeof v === "string") {
      return references[v]?.label ?? String(v);
    }
    if (f.type === "multiReference" && Array.isArray(v)) {
      return v.map((id) => references[id]?.label ?? String(id)).join(", ");
    }
    if (f.type === "richText") {
      return richTextToPlainText(v) || "—";
    }
    return String(v);
  }
}
