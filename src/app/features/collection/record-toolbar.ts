import { Component, computed, input, output } from "@angular/core";
import { RouterLink } from "@angular/router";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzDropdownModule } from "ng-zorro-antd/dropdown";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzInputModule } from "ng-zorro-antd/input";
import { NzMenuModule } from "ng-zorro-antd/menu";
import { NzTooltipModule } from "ng-zorro-antd/tooltip";
import { Field, SavedFilter } from "../../core/models";
import { OP_LABELS } from "../../core/labels";
import { FilterDraft, NO_OPERAND } from "./filters";

export interface ActiveFilterChip {
  index: number;
  fieldName: string;
  opLabel: string;
  valueLabel: string | null;
}

@Component({
  selector: "app-record-toolbar",
  imports: [
    RouterLink,
    NzButtonModule,
    NzDropdownModule,
    NzIconModule,
    NzInputModule,
    NzMenuModule,
    NzTooltipModule,
  ],
  template: `
    <section class="flex flex-col gap-2" aria-label="Record controls">
      @if (compact()) {
        <!-- ================= MOBILE COMPACT 2-ROW TOOLBAR (< 768px) ================= -->
        <div class="flex items-center gap-1.5">
          <div class="flex-1 min-w-0">
            <nz-input-wrapper class="mobile-search-wrap">
              <input
                nz-input
                placeholder="Search records…"
                [value]="searchValue()"
                (input)="search.emit(text($event))"
                autocomplete="off"
                class="mobile-search-input"
              />
              @if (searchValue()) {
                <nz-icon
                  nzType="close-circle"
                  class="search-suffix clear-search"
                  (click)="search.emit('')"
                  aria-label="Clear search"
                />
              } @else {
                <nz-icon nzType="search" class="search-icon search-suffix" />
              }
            </nz-input-wrapper>
          </div>

          <button
            nz-button
            nzType="default"
            type="button"
            class="tool-btn mobile-btn"
            [class.on]="filtersOpen() || activeFilterCount() > 0"
            (click)="toggleFilters.emit()"
            [attr.aria-expanded]="filtersOpen()"
            aria-label="Filters"
          >
            <nz-icon nzType="filter" />
            <span>Filters</span>
            @if (activeFilterCount() > 0) {
              <span class="count-badge">{{ activeFilterCount() }}</span>
            }
          </button>
        </div>

        <div class="flex items-center justify-between gap-1.5">
          <div class="flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto no-scrollbar">
            <button
              nz-button
              nzType="default"
              type="button"
              class="tool-btn mobile-row2-btn"
              [class.on]="!!sortField()"
              nz-dropdown
              [nzDropdownMenu]="sortMenu"
              nzTrigger="click"
              aria-label="Sort records"
            >
              <nz-icon nzType="swap" [nzRotate]="90" />
              <span class="truncate max-w-28">{{
                sortField()?.name ?? "Sort"
              }}</span>
            </button>

            @if (activeSavedFilterId()) {
              <div
                class="active-preset-chip mobile-preset-chip shrink-0"
                [title]="'Preset: ' + activeSavedFilterName()"
              >
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 min-w-0 flex-1 bg-transparent border-0 p-0 text-inherit font-inherit cursor-pointer"
                  (click)="toggleSavedFilters.emit()"
                  aria-label="Saved filters"
                >
                  <nz-icon nzType="star" nzTheme="fill" class="preset-star" />
                  <span class="preset-title">{{ activeSavedFilterName() }}</span>
                </button>
                <button
                  type="button"
                  class="preset-clear-btn"
                  (click)="clearSavedFilter.emit()"
                  aria-label="Clear saved filter preset"
                >
                  <nz-icon nzType="close" />
                </button>
              </div>
            } @else {
              <button
                nz-button
                nzType="default"
                type="button"
                class="tool-btn mobile-row2-btn"
                [class.on]="savedFiltersOpen()"
                (click)="toggleSavedFilters.emit()"
                aria-label="Saved filters"
              >
                <nz-icon nzType="star" nzTheme="outline" />
                <span>Saved</span>
                @if (savedFiltersCount() > 0) {
                  <span class="text-xs text-text-muted tabular-nums">({{
                    savedFiltersCount()
                  }})</span>
                }
              </button>
            }
          </div>

          <button
            nz-button
            nzType="text"
            nzShape="circle"
            type="button"
            class="w-8! h-8! p-0! shrink-0 text-text-secondary!"
            nz-dropdown
            [nzDropdownMenu]="moreMenu"
            nzTrigger="click"
            nzPlacement="bottomRight"
            aria-label="Import and export actions"
          >
            <nz-icon nzType="more" />
          </button>
        </div>
      } @else {
        <!-- ================= DESKTOP / TABLET SINGLE-ROW TOOLBAR ================= -->
        <div class="flex items-center gap-2 min-h-9">
          <div class="flex-1 max-w-105 min-w-44">
            <nz-input-wrapper>
              <input
                nz-input
                placeholder="Search records…"
                [value]="searchValue()"
                (input)="search.emit(text($event))"
                autocomplete="off"
                class="desktop-search-input"
              />
              @if (searchValue()) {
                <nz-icon
                  nzType="close-circle"
                  class="search-suffix clear-search"
                  (click)="search.emit('')"
                  aria-label="Clear search"
                />
              } @else {
                <nz-icon nzType="search" class="search-icon search-suffix" />
              }
            </nz-input-wrapper>
          </div>

          <!-- Filters -->
          <button
            nz-button
            nzType="default"
            type="button"
            class="tool-btn"
            [class.on]="filtersOpen() || activeFilterCount() > 0"
            (click)="toggleFilters.emit()"
            [attr.aria-expanded]="filtersOpen()"
            nz-tooltip
            nzTooltipTitle="Filter records"
            aria-label="Filter records"
          >
            <nz-icon nzType="filter" />
            <span class="hidden! lg:inline!">Filters</span>
            @if (activeFilterCount() > 0) {
              <span class="count-badge" aria-label="Active filters">{{
                activeFilterCount()
              }}</span>
            }
          </button>

          <!-- Saved Filters -->
          @if (savedFilters().length > 0) {
            <div class="flex items-center gap-1 min-w-0" role="group" aria-label="Saved filters">
              @if (activeSavedFilterId()) {
                <div
                  class="active-preset-chip"
                  [title]="'Preset: ' + activeSavedFilterName()"
                >
                  <nz-icon nzType="star" nzTheme="fill" class="preset-star" />
                  <span class="preset-title">{{ activeSavedFilterName() }}</span>
                  <button
                    type="button"
                    class="preset-clear-btn"
                    (click)="clearSavedFilter.emit()"
                    aria-label="Clear active preset"
                    nz-tooltip
                    nzTooltipTitle="Clear preset"
                  >
                    <nz-icon nzType="close" />
                  </button>
                </div>
              } @else {
                <div class="hidden xl:flex items-center gap-1">
                  @for (sf of savedFilters().slice(0, 2); track sf.id) {
                    <button
                      nz-button
                      nzType="default"
                      nzSize="small"
                      type="button"
                      class="preset-pill-btn"
                      (click)="selectSavedFilter.emit(sf)"
                      nz-tooltip
                      [nzTooltipTitle]="'Apply: ' + sf.name"
                    >
                      {{ sf.name }}
                    </button>
                  }
                </div>
              }

              <button
                nz-button
                nzType="default"
                type="button"
                class="tool-btn"
                [class.on]="savedFiltersOpen()"
                (click)="toggleSavedFilters.emit()"
                nz-tooltip
                nzTooltipTitle="Saved filter presets"
                aria-label="Saved filter presets"
              >
                <nz-icon nzType="folder-open" />
                <span class="hidden! lg:inline!">Saved</span>
              </button>
            </div>
          } @else {
            <button
              nz-button
              nzType="default"
              type="button"
              class="tool-btn"
              [class.on]="savedFiltersOpen()"
              (click)="toggleSavedFilters.emit()"
              nz-tooltip
              nzTooltipTitle="Saved filter presets"
              aria-label="Saved filter presets"
            >
              <nz-icon nzType="star" nzTheme="outline" />
              <span class="hidden! lg:inline!">Saved</span>
            </button>
          }

          <!-- Sort Dropdown -->
          <button
            nz-button
            nzType="default"
            type="button"
            class="tool-btn"
            [class.on]="!!sortField()"
            nz-dropdown
            [nzDropdownMenu]="sortMenu"
            nzTrigger="click"
            nz-tooltip
            nzTooltipTitle="Sort records"
            aria-label="Sort records"
          >
            <nz-icon nzType="swap" [nzRotate]="90" />
            <span class="hidden! lg:inline! truncate max-w-28">{{
              sortField()?.name ?? "Sort"
            }}</span>
          </button>

          <span class="flex-1"></span>

          <!-- Import & Export -->
          <a
            nz-button
            nzType="default"
            class="tool-btn"
            [routerLink]="['/collections', collectionId(), 'import']"
            nz-tooltip
            nzTooltipTitle="Import CSV or Excel"
            aria-label="Import records"
          >
            <nz-icon nzType="upload" />
            <span class="hidden! lg:inline!">Import</span>
          </a>

          <button
            nz-button
            nzType="default"
            type="button"
            class="tool-btn"
            [disabled]="!canExport()"
            (click)="export.emit()"
            nz-tooltip
            nzTooltipTitle="Export filtered records to CSV"
            aria-label="Export CSV"
          >
            <nz-icon nzType="download" />
            <span class="hidden! lg:inline!">Export</span>
          </button>
        </div>
      }

      <!-- Active Filter Chips Strip -->
      @if (activeFilterChips().length > 0) {
        <div
          class="flex items-center gap-2 py-0.5"
          role="region"
          aria-label="Active filters"
        >
          <div
            class="flex items-center gap-1.5 flex-1 min-w-0 overflow-x-auto md:flex-wrap no-scrollbar"
          >
            <span
              class="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-text-muted shrink-0 mr-0.5"
            >
              <nz-icon nzType="filter" class="text-[11px]" />
              <span>Filtered:</span>
            </span>

            @for (chip of activeFilterChips(); track chip.index) {
              <span class="active-chip">
                <span class="font-semibold text-text">{{ chip.fieldName }}</span>
                <span class="text-text-muted">{{ chip.opLabel }}</span>
                @if (chip.valueLabel) {
                  <span
                    class="font-semibold text-primary truncate max-w-32 sm:max-w-44"
                    [title]="chip.valueLabel"
                  >{{ chip.valueLabel }}</span>
                }
                <button
                  type="button"
                  class="chip-delete-btn"
                  (click)="removeFilter.emit(chip.index)"
                  [attr.aria-label]="'Remove filter for ' + chip.fieldName"
                  nz-tooltip
                  nzTooltipTitle="Remove filter"
                >
                  <nz-icon nzType="close" />
                </button>
              </span>
            }
          </div>

          <button
            type="button"
            class="clear-all-btn"
            (click)="clearAllFilters.emit()"
            aria-label="Clear all filters"
          >
            <nz-icon nzType="close-circle" class="text-xs" />
            <span>Clear all</span>
          </button>
        </div>
      }
    </section>

    <!-- Sort Menu -->
    <nz-dropdown-menu #sortMenu="nzDropdownMenu">
      <ul nz-menu>
        <li nz-menu-item (click)="sortReset.emit()">
          <div class="flex items-center gap-2">
            <nz-icon [nzType]="sortField() ? '' : 'check'" />
            <span>Default order</span>
          </div>
        </li>
        @for (f of sortableFields(); track f.id) {
          <li nz-menu-item (click)="sortPick.emit(f)">
            <div class="flex items-center gap-2">
              <nz-icon
                [nzType]="
                  sortField()?.id === f.id
                    ? sortAscending()
                      ? 'arrow-up'
                      : 'arrow-down'
                    : ''
                "
              />
              <span>{{ f.name }}</span>
            </div>
          </li>
        }
      </ul>
    </nz-dropdown-menu>

    <!-- Mobile More Menu -->
    <nz-dropdown-menu #moreMenu="nzDropdownMenu">
      <ul nz-menu>
        <li nz-menu-item>
          <a
            class="flex items-center gap-2.5 text-inherit"
            [routerLink]="['/collections', collectionId(), 'import']"
          >
            <nz-icon nzType="upload" />
            <span>Import records</span>
          </a>
        </li>
        <li
          nz-menu-item
          [nzDisabled]="!canExport()"
          (click)="canExport() && export.emit()"
        >
          <div class="flex items-center gap-2.5">
            <nz-icon nzType="download" />
            <span>Export CSV</span>
          </div>
        </li>
      </ul>
    </nz-dropdown-menu>
  `,
  styles: `
    :host {
      display: block;
    }

    .no-scrollbar {
      scrollbar-width: none;
      -webkit-overflow-scrolling: touch;
    }
    .no-scrollbar::-webkit-scrollbar {
      display: none;
    }

    .desktop-search-input {
      height: 34px !important;
      border-radius: var(--radius-md) !important;
      font-size: 0.875rem !important;
    }

    ::ng-deep .mobile-search-wrap.ant-input-affix-wrapper {
      height: 34px !important;
      padding: 0 10px !important;
      display: inline-flex !important;
      align-items: center !important;
      border-radius: var(--radius-md) !important;
    }

    .mobile-search-input {
      font-size: 0.875rem !important;
      padding: 1 !important;
    }

    .search-icon {
      color: var(--app-text-muted);
      opacity: 0.75;
    }

    .clear-search {
      color: var(--app-text-muted);
      cursor: pointer;
    }
    .clear-search:hover {
      color: var(--app-text);
    }

    .tool-btn {
      height: 34px !important;
      padding: 0 10px !important;
      border-radius: var(--radius-md) !important;
      font-size: 0.8125rem !important;
      font-weight: 500 !important;
      display: inline-flex !important;
      align-items: center !important;
      gap: 6px !important;
      background: var(--app-surface) !important;
      border: 1px solid var(--app-outline) !important;
      color: var(--app-text) !important;
      flex-shrink: 0;
    }

    .tool-btn:hover,
    .tool-btn.on {
      border-color: var(--app-primary) !important;
      color: var(--app-primary) !important;
      background: var(--app-primary-container) !important;
    }

    .tool-btn.on {
      font-weight: 600 !important;
    }

    .mobile-btn {
      height: 34px !important;
      min-width: 34px !important;
      padding: 0 10px !important;
    }

    .mobile-row2-btn {
      height: 32px !important;
      min-width: 0 !important;
      padding: 0 10px !important;
    }

    .count-badge {
      min-width: 18px;
      height: 18px;
      display: inline-grid;
      place-items: center;
      padding: 0 5px;
      border-radius: var(--radius-full);
      background: var(--app-primary);
      color: var(--app-on-primary);
      font-size: 0.6875rem;
      font-weight: 700;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }

    .preset-pill-btn {
      height: 28px !important;
      padding: 0 10px !important;
      border-radius: var(--radius-full) !important;
      font-size: 0.75rem !important;
      max-width: 112px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      border-color: var(--app-outline-variant) !important;
    }

    .active-preset-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 30px;
      padding: 0 6px 0 10px;
      border-radius: var(--radius-full);
      background: var(--app-primary-container);
      border: 1px solid var(--app-primary);
      color: var(--app-on-primary-container);
      font-size: 0.75rem;
      font-weight: 600;
      max-width: 180px;
      min-width: 0;
    }

    .mobile-preset-chip {
      height: 32px;
      max-width: 165px;
      border-radius: var(--radius-md);
      padding: 0 6px 0 10px;
    }

    .preset-star {
      font-size: 12px;
      color: var(--app-primary);
      flex-shrink: 0;
    }

    .preset-title {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      flex: 1;
      min-width: 0;
    }

    .preset-clear-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      border: none;
      background: color-mix(in srgb, var(--app-primary) 14%, transparent);
      color: var(--app-primary);
      cursor: pointer;
      padding: 0;
      font-size: 10px;
      flex-shrink: 0;
      transition: all var(--transition-fast);
    }
    .preset-clear-btn:hover,
    .preset-clear-btn:active {
      background: var(--app-primary);
      color: var(--app-on-primary);
    }

    .active-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 28px;
      padding: 0 5px 0 10px;
      border-radius: var(--radius-full);
      background: var(--app-surface);
      border: 1px solid var(--app-outline);
      font-size: 0.75rem;
      line-height: 1;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .chip-delete-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 19px;
      height: 19px;
      border-radius: 50%;
      border: none;
      background: var(--app-surface-container-high);
      color: var(--app-text-secondary);
      cursor: pointer;
      padding: 0;
      font-size: 9px;
      margin-left: 2px;
      flex-shrink: 0;
      transition: all var(--transition-fast);
    }
    .chip-delete-btn:hover,
    .chip-delete-btn:active {
      background: var(--app-error-container);
      color: var(--app-on-error-container);
    }

    .clear-all-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 28px;
      padding: 0 10px;
      border-radius: var(--radius-full);
      border: 1px solid var(--app-outline-variant);
      background: var(--app-surface);
      color: var(--app-text-secondary);
      font-size: 0.75rem;
      font-weight: 500;
      white-space: nowrap;
      flex-shrink: 0;
      cursor: pointer;
      transition: all var(--transition-fast);
    }
    .clear-all-btn:hover,
    .clear-all-btn:active {
      border-color: var(--app-error);
      background: var(--app-error-container);
      color: var(--app-on-error-container);
    }

    @media (min-width: 768px) {
      .active-chip,
      .clear-all-btn {
        height: 26px;
      }
    }
  `,
})
export class RecordToolbar {
  readonly collectionId = input.required<string>();
  readonly compact = input(false);
  readonly searchValue = input("");
  readonly filtersOpen = input(false);
  readonly activeFilterCount = input(0);
  readonly savedFiltersOpen = input(false);
  readonly savedFiltersCount = input(0);
  readonly savedFilters = input<SavedFilter[]>([]);
  readonly activeSavedFilterId = input<string | null>(null);

  readonly filters = input<FilterDraft[]>([]);
  readonly fields = input<Field[]>([]);

  readonly activeSavedFilterName = computed(() => {
    const id = this.activeSavedFilterId();
    if (!id) return null;
    return this.savedFilters().find((f) => f.id === id)?.name ?? null;
  });

  /** Human-readable active filter chips */
  protected readonly activeFilterChips = computed<ActiveFilterChip[]>(() => {
    const drafts = this.filters();
    const fieldsList = this.fields();
    const chips: ActiveFilterChip[] = [];

    drafts.forEach((d, idx) => {
      if (!d.fieldId || !d.op) return;
      const f = fieldsList.find((x) => x.id === d.fieldId);
      if (!f) return;

      const opLabel = OP_LABELS[d.op] ?? d.op;
      let valueLabel: string | null = null;

      if (!NO_OPERAND.includes(d.op)) {
        if (d.value !== null && d.value !== undefined && d.value !== "") {
          if (d.op === "between" && d.value2) {
            valueLabel = `${d.value} – ${d.value2}`;
          } else {
            valueLabel = String(d.value);
          }
        }
      }

      chips.push({
        index: idx,
        fieldName: f.name,
        opLabel,
        valueLabel,
      });
    });

    return chips;
  });

  readonly sortableFields = input<Field[]>([]);
  readonly sortField = input<Field | null>(null);
  readonly sortAscending = input(false);
  readonly canExport = input(false);

  readonly search = output<string>();
  readonly toggleFilters = output<void>();
  readonly toggleSavedFilters = output<void>();
  readonly selectSavedFilter = output<SavedFilter>();
  readonly clearSavedFilter = output<void>();
  readonly removeFilter = output<number>();
  readonly clearAllFilters = output<void>();
  readonly sortReset = output<void>();
  readonly sortPick = output<Field>();
  readonly export = output<void>();

  protected text(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }
}
