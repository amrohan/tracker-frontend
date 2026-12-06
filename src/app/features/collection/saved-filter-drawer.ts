import { NgTemplateOutlet } from "@angular/common";
import {
  Component,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from "@angular/core";
import { FormsModule } from "@angular/forms";

import { NzButtonModule } from "ng-zorro-antd/button";
import { NzDrawerModule } from "ng-zorro-antd/drawer";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzInputModule } from "ng-zorro-antd/input";
import { NzSpinModule } from "ng-zorro-antd/spin";
import { NzPopconfirmModule } from "ng-zorro-antd/popconfirm";
import { NzTagModule } from "ng-zorro-antd/tag";
import { NzTooltipModule } from "ng-zorro-antd/tooltip";
import { NzEmptyModule } from "ng-zorro-antd/empty";
import { SavedFiltersApi } from "../../core/saved-filters-api.service";
import { Notify } from "../../core/notify.service";
import { problemMessage } from "../../core/http-errors";
import { ApiFilter, SavedFilter } from "../../core/models";
import { FilterDraft, newFilter } from "./filters";
import { FieldTypeCatalog } from "../../core/field-types.service";
import { Field } from "../../core/models";

@Component({
  selector: "app-saved-filter-drawer",
  imports: [
    NgTemplateOutlet,
    FormsModule,
    NzButtonModule,
    NzDrawerModule,
    NzIconModule,
    NzInputModule,
    NzSpinModule,
    NzPopconfirmModule,
    NzTagModule,
    NzTooltipModule,
    NzEmptyModule,
  ],
  template: `
    @if (embedded()) {
      <ng-container *ngTemplateOutlet="savedBodyTpl" />
    } @else {
      <nz-drawer
        [nzVisible]="open()"
        nzPlacement="left"
        nzTitle="Saved Filters"
        [nzExtra]="extraTpl"
        (nzOnClose)="open.set(false)"
      >
        <ng-template nzDrawerContent>
          <ng-container *ngTemplateOutlet="savedBodyTpl" />
        </ng-template>
      </nz-drawer>
    }

    <ng-template #savedBodyTpl>
      <div class="drawer-body" [class.embedded-body]="embedded()">
        <!-- Saved filters list -->
        @if (loading()) {
          <div class="loading">
            <nz-spin nzSimple />
          </div>
        } @else if (savedFilters().length === 0) {
          <div class="empty-compact">
            <div class="empty-icon-sm">
              <nz-icon nzType="filter" />
            </div>
            <div class="min-w-0 flex-1">
              <p class="empty-title">No saved filters yet</p>
              <p class="empty-sub">
                Add filters below, then save them here for one-tap access.
              </p>
            </div>
          </div>
        } @else {
          <div class="list-section">
            <div class="section-header-row">
              <p class="section-label m-0">
                <nz-icon nzType="filter" /> Saved filters ({{
                  savedFilters().length
                }})
              </p>
              @if (activeFilterId()) {
                <button
                  type="button"
                  class="text-xs font-medium text-primary hover:underline bg-transparent border-0 p-0 cursor-pointer"
                  (click)="clearSelection()"
                >
                  Clear selection
                </button>
              }
            </div>

            <div class="filter-list">
              @for (sf of savedFilters(); track sf.id) {
                <div
                  class="filter-card"
                  [class.selected]="isActive(sf)"
                  (click)="toggleApply(sf)"
                  role="button"
                  tabindex="0"
                  (keydown.enter)="toggleApply(sf)"
                  (keydown.space)="$event.preventDefault(); toggleApply(sf)"
                  [attr.aria-pressed]="isActive(sf)"
                >
                  <div class="filter-icon-pill" [class.active]="isActive(sf)" aria-hidden="true">
                    <nz-icon
                      [nzType]="'filter'"
                      [nzTheme]="isActive(sf) ? 'fill' : 'outline'"
                    />
                  </div>

                  <div class="filter-card-info">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <span class="filter-name">{{ sf.name }}</span>
                      @if (isActive(sf)) {
                        <span class="selected-badge">
                          <nz-icon nzType="check" class="text-[10px]" />
                          Selected
                        </span>
                      }
                    </div>
                    <span class="filter-count tabular-nums">
                      {{ filterCount(sf) }}
                      {{ filterCount(sf) === 1 ? "condition" : "conditions" }}
                    </span>
                  </div>

                  <div
                    class="filter-card-actions"
                    (click)="$event.stopPropagation()"
                  >
                    @if (currentFilters().length > 0) {
                      <button
                        nz-button
                        nzType="text"
                        nzSize="small"
                        type="button"
                        nz-tooltip
                        nzTooltipTitle="Update with current filters"
                        aria-label="Update saved filter"
                        (click)="updateFilter(sf)"
                        class="action-btn"
                      >
                        <nz-icon nzType="sync" />
                      </button>
                    }

                    <button
                      nz-button
                      nzType="text"
                      nzSize="small"
                      nzDanger
                      type="button"
                      nz-popconfirm
                      nzPopconfirmTitle="Delete this saved filter?"
                      nzPopconfirmPlacement="right"
                      aria-label="Delete saved filter"
                      (nzOnConfirm)="deleteFilter(sf)"
                      class="action-btn delete-btn"
                    >
                      <nz-icon nzType="delete" />
                    </button>
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- Save current filters section -->
        @if (currentFilters().length > 0) {
          <div class="save-section">
            <p class="section-label">
              <nz-icon nzType="save" /> Save current filter
            </p>
            <div class="save-row">
              <input
                nz-input
                placeholder="Filter preset name…"
                [(ngModel)]="newName"
                (keydown.enter)="saveCurrentFilters()"
                class="save-input"
                maxlength="100"
              />
              <button
                nz-button
                nzType="primary"
                type="button"
                [disabled]="!newName().trim() || saving()"
                (click)="saveCurrentFilters()"
                class="save-btn"
              >
                @if (saving()) {
                  <nz-icon nzType="loading" />
                } @else {
                  Save
                }
              </button>
            </div>
          </div>
        }
      </div>
    </ng-template>

    <ng-template #extraTpl>
      @if (savedFilters().length > 0) {
        <button
          nz-button
          nzType="text"
          nzSize="small"
          type="button"
          (click)="loadFilters()"
          nz-tooltip
          nzTooltipTitle="Refresh list"
        >
          <nz-icon nzType="reload" />
        </button>
      }
    </ng-template>
  `,
  styles: `
    .drawer-body {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 4px 0;
    }

    .drawer-body.embedded-body {
      padding: 0;
      gap: 14px;
    }

    .section-header-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }

    .section-label {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0 0 8px;
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--app-text-muted);
    }

    .section-header-row .section-label {
      margin-bottom: 0;
    }

    /* Save current section */
    .save-section {
      background: var(--app-surface-container-low);
      border: 1px solid var(--app-outline-variant);
      border-radius: 12px;
      padding: 12px;
    }

    .save-row {
      display: flex;
      gap: 8px;
    }

    .save-input {
      flex: 1 1 auto;
      min-width: 0;
    }

    .save-btn {
      flex-shrink: 0;
    }

    /* Loading */
    .loading {
      display: flex;
      justify-content: center;
      padding: 20px 0;
    }

    /* Empty */
    .empty-compact {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      border-radius: 12px;
      border: 1px dashed var(--app-outline-variant);
      background: var(--app-surface-container-low);
    }

    .empty-icon-sm {
      width: 36px;
      height: 36px;
      display: grid;
      place-items: center;
      border-radius: 10px;
      background: var(--app-surface-container);
      color: var(--app-text-muted);
      font-size: 16px;
      flex-shrink: 0;
    }

    .empty-title {
      margin: 0;
      font-size: 0.84375rem;
      font-weight: 600;
      color: var(--app-text);
    }

    .empty-sub {
      margin: 2px 0 0;
      font-size: 0.75rem;
      color: var(--app-text-muted);
      line-height: 1.4;
    }

    /* Filter list */
    .list-section {
      display: flex;
      flex-direction: column;
    }

    .filter-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .filter-card {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 12px;
      border: 1px solid var(--app-outline-variant);
      background: var(--app-surface);
      cursor: pointer;
      user-select: none;
      transition:
        border-color var(--transition-fast),
        background var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    .filter-card:hover {
      border-color: var(--app-outline);
      background: var(--app-surface-container-low);
    }

    .filter-card.selected {
      border-color: var(--app-primary);
      background: var(--app-primary-container);
    }

    .filter-icon-pill {
      width: 32px;
      height: 32px;
      border-radius: 9px;
      display: grid;
      place-items: center;
      background: var(--app-surface-container);
      color: var(--app-text-muted);
      font-size: 14px;
      flex-shrink: 0;
      transition: all var(--transition-fast);
    }

    .filter-icon-pill.active {
      background: var(--app-primary);
      color: var(--app-on-primary);
    }

    .filter-card-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      flex: 1;
    }

    .filter-name {
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--app-text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .selected-badge {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 0.6875rem;
      font-weight: 600;
      background: var(--app-primary);
      color: var(--app-on-primary);
      flex-shrink: 0;
    }

    .filter-count {
      font-size: 0.75rem;
      color: var(--app-text-muted);
    }

    .filter-card-actions {
      display: flex;
      align-items: center;
      gap: 2px;
      flex-shrink: 0;
    }

    .action-btn {
      color: var(--app-text-muted) !important;
    }

    .action-btn:hover {
      color: var(--app-primary) !important;
    }

    .delete-btn:hover {
      color: var(--app-error) !important;
    }
  `,
})
export class SavedFilterDrawer {
  readonly collectionId = input.required<string>();
  readonly fields = input<Field[]>([]);
  readonly currentFilters = input<FilterDraft[]>([]);
  readonly embedded = input(false);
  readonly open = model(false);

  /** Emitted when user wants to apply a saved filter set */
  readonly applyFilter = output<FilterDraft[]>();

  private readonly api = inject(SavedFiltersApi);
  private readonly catalog = inject(FieldTypeCatalog);
  private readonly notify = inject(Notify);

  readonly savedFilters = signal<SavedFilter[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly newName = signal("");
  /** Two-way bindable active filter id */
  readonly activeFilterId = model<string | null>(null);

  constructor() {
    let wasOpen = false;
    effect(() => {
      const isOpen = this.open();
      if (isOpen && !wasOpen) untracked(() => this.loadFilters());
      wasOpen = isOpen;
    });
  }

  ngOnInit() {
    this.loadFilters();
  }

  /** Called externally or when drawer first opens */
  async loadFilters(): Promise<void> {
    this.loading.set(true);
    try {
      const list = await this.api.list(this.collectionId());
      this.savedFilters.set(list);
    } catch (err) {
      this.notify.error(problemMessage(err, "Could not load saved filters."));
    } finally {
      this.loading.set(false);
    }
  }

  protected isActive(sf: SavedFilter): boolean {
    return this.activeFilterId() === sf.id;
  }

  protected filterCount(sf: SavedFilter): number {
    try {
      const arr = JSON.parse(sf.filtersJson);
      return Array.isArray(arr) ? arr.length : 0;
    } catch {
      return 0;
    }
  }

  protected clearSelection(): void {
    this.activeFilterId.set(null);
    this.applyFilter.emit([]);
  }

  protected toggleApply(sf: SavedFilter): void {
    if (this.activeFilterId() === sf.id) {
      // clear
      this.activeFilterId.set(null);
      this.applyFilter.emit([]);
      return;
    }

    try {
      const apiFilters: ApiFilter[] = JSON.parse(sf.filtersJson);
      const drafts = this.apiFiltersToDrafts(apiFilters);
      this.activeFilterId.set(sf.id);
      this.applyFilter.emit(drafts);
    } catch {
      this.notify.error("Could not parse this saved filter.");
    }
  }

  protected async saveCurrentFilters(): Promise<void> {
    const name = this.newName().trim();
    if (!name) return;

    const filtersJson = this.buildFiltersJson();
    this.saving.set(true);
    try {
      const created = await this.api.create(this.collectionId(), {
        name,
        filtersJson,
      });
      this.savedFilters.update((list) =>
        [...list, created].sort((a, b) => a.name.localeCompare(b.name)),
      );
      this.newName.set("");
      this.notify.info(`Filter "${name}" saved.`);
    } catch (err) {
      this.notify.error(problemMessage(err, "Could not save filter."));
    } finally {
      this.saving.set(false);
    }
  }

  protected async updateFilter(sf: SavedFilter): Promise<void> {
    const filtersJson = this.buildFiltersJson();
    try {
      const updated = await this.api.updateById(this.collectionId(), sf.id, {
        name: sf.name,
        filtersJson,
      });
      this.savedFilters.update((list) =>
        list.map((f) => (f.id === updated.id ? updated : f)),
      );
      this.notify.info(`"${sf.name}" updated.`);
    } catch (err) {
      this.notify.error(problemMessage(err, "Could not update filter."));
    }
  }

  protected async deleteFilter(sf: SavedFilter): Promise<void> {
    try {
      await this.api.delete(this.collectionId(), sf.id);
      this.savedFilters.update((list) => list.filter((f) => f.id !== sf.id));
      if (this.activeFilterId() === sf.id) {
        this.activeFilterId.set(null);
        this.applyFilter.emit([]);
      }
      this.notify.info(`"${sf.name}" deleted.`);
    } catch (err) {
      this.notify.error(problemMessage(err, "Could not delete filter."));
    }
  }

  private buildFiltersJson(): string {
    const fieldsById = new Map(this.fields().map((f) => [f.id, f]));
    const apiFilters = this.currentFilters()
      .filter((d) => d.fieldId && d.op)
      .map((d) => {
        const f: ApiFilter = {
          fieldId: d.fieldId!,
          operator: d.op!,
          value: d.value ?? undefined,
          value2: d.value2 ?? undefined,
        };
        return f;
      });
    return JSON.stringify(apiFilters);
  }

  private apiFiltersToDrafts(apiFilters: ApiFilter[]): FilterDraft[] {
    return apiFilters.map((f) => ({
      id: crypto.randomUUID(),
      fieldId: f.fieldId,
      op: f.operator,
      value: f.value ?? null,
      value2: f.value2 ?? null,
    }));
  }
}
