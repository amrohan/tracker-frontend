import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from "@angular/core";
import { FieldTypeCatalog } from "../../core/field-types.service";
import { formatMetric } from "../../core/format";
import {
  Field,
  RecordReference,
  SummaryMetric,
  TrackerRecord,
} from "../../core/models";
import { FieldValue } from "../../shared/field-value";
import { RecordActionMenu } from "../../shared/record-action-menu";
import { aggregationShortLabel } from "./record-list.utils";
import { NzIconModule } from "ng-zorro-antd/icon";
import { LocalStorageService } from "../../core/local-storage.service";

@Component({
  selector: "app-record-table",
  imports: [FieldValue, RecordActionMenu, NzIconModule],
  template: `
    <div
      class="table-container"
      [class.loading-table]="loading()"
      [class.resizing-active]="activeResizingCol() !== null"
      [class.compact-density]="density() === 'compact'"
      [class.comfortable-density]="density() === 'comfortable'"
    >
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              @for (f of columns(); track f.id; let first = $first) {
                <th
                  scope="col"
                  [attr.aria-sort]="ariaSort(f)"
                  [style.width.px]="colWidth(f.id)"
                  [style.min-width.px]="colWidth(f.id) || 120"
                  [class.sticky-col]="first"
                  [class.num-col]="isNumeric(f)"
                >
                  <div class="header-cell-content" [class.num-header]="isNumeric(f)">
                    @if (catalog.sortableFor(f)) {
                      <button
                        type="button"
                        class="sort"
                        (click)="toggleSort.emit(f)"
                      >
                        <span>{{ f.name }}</span>
                        <nz-icon class="arrow" [nzType]="sortIconType(f)" />
                      </button>
                    } @else {
                      <span>{{ f.name }}</span>
                    }
                  </div>
                  <div
                    class="resize-handle"
                    [class.active]="activeResizingCol() === f.id"
                    (pointerdown)="onResizeStart($event, f.id)"
                    (click)="$event.stopPropagation()"
                  ></div>
                </th>
              }
              <th scope="col" class="actions-col sticky-end">
                <span class="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            @for (r of items(); track r.id) {
              <tr
                class="record-row"
                [class.selected]="selectedRecordId() === r.id"
                tabindex="0"
                (click)="open.emit(r)"
                (keydown.enter)="open.emit(r)"
                (keydown.space)="$event.preventDefault(); open.emit(r)"
                (keydown.arrowDown)="moveFocus($event, 1)"
                (keydown.arrowUp)="moveFocus($event, -1)"
              >
                @for (f of columns(); track f.id; let first = $first) {
                  <td
                    [style.width.px]="colWidth(f.id)"
                    [style.min-width.px]="colWidth(f.id) || 120"
                    [class.sticky-col]="first"
                    [class.num-col]="isNumeric(f)"
                  >
                    @if (first) {
                      <span class="first">
                        <app-field-value
                          [field]="f"
                          [value]="r.values[f.key]"
                          [references]="references()"
                        />
                      </span>
                    } @else {
                      <app-field-value
                        [field]="f"
                        [value]="r.values[f.key]"
                        [references]="references()"
                      />
                    }
                  </td>
                }
                <td
                  class="actions-col sticky-end"
                  (click)="$event.stopPropagation()"
                  (keydown.enter)="$event.stopPropagation()"
                >
                  <app-record-action-menu
                    [collectionId]="collectionId()"
                    [recordId]="r.id"
                    [label]="labelOf(r)"
                    [canEdit]="canEdit()"
                    (view)="open.emit(r)"
                    (edit)="edit.emit(r)"
                    (share)="share.emit(r)"
                    (delete)="delete.emit(r)"
                  />
                </td>
              </tr>
            }
          </tbody>
          @if (metrics().length) {
            <tfoot>
              <tr>
                @for (f of columns(); track f.id; let first = $first) {
                  <td
                    [style.width.px]="colWidth(f.id)"
                    [style.min-width.px]="colWidth(f.id) || 120"
                    class="footer-cell"
                    [class.sticky-col]="first"
                    [class.num-col]="isNumeric(f)"
                  >
                    @if (metricOf(f.id); as m) {
                      <span class="agg">
                        <span class="agg-label">{{
                          aggregationShortLabel(m.aggregation)
                        }}</span>
                        <span class="agg-value">{{ format(m) }}</span>
                      </span>
                    } @else if (first) {
                      <span class="agg agg-summary">
                        <span class="agg-label">Summary</span>
                      </span>
                    }
                  </td>
                }
                <td class="actions-col footer-cell sticky-end"></td>
              </tr>
            </tfoot>
          }
        </table>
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

    .table-container {
      flex: 1 1 0%;
      min-height: 0;
      display: flex;
      flex-direction: column;
      padding: 0;
      border-radius: 0;
      overflow: hidden;
      border: 0;
      background: var(--app-surface);
      transition: opacity 0.16s ease;
    }

    .table-container.loading-table {
      opacity: 0.65;
    }

    .table-container.resizing-active {
      user-select: none;
      cursor: col-resize;
    }

    .table-container.compact-density td {
      height: 32px;
      padding: 4px 10px;
    }

    .table-container.compact-density th {
      height: 32px;
    }

    .table-scroll {
      flex: 1 1 0%;
      min-height: 0;
      overflow: auto;
      overscroll-behavior: contain;
      -webkit-overflow-scrolling: touch;
    }

    table {
      width: 100%;
      min-width: 680px;
      border-collapse: separate;
      border-spacing: 0;
      background: transparent;
    }

    th,
    td {
      padding: 5px 12px;
      vertical-align: middle;
      border-bottom: 1px solid var(--app-outline-variant);
      border-right: 1px solid color-mix(in srgb, var(--app-outline-variant) 55%, transparent);
      font-size: 13px;
      box-sizing: border-box;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 320px;
    }

    th:last-child,
    td:last-child {
      border-right: 0;
    }

    td {
      height: 36px;
    }

    :host-context(html[data-theme="compact"]) td {
      height: 36px;
      padding: 5px 10px;
    }

    :host-context(html[data-theme="compact"]) .table-container.comfortable-density td {
      height: 44px;
      padding: 8px 12px;
    }

    :host-context(html[data-theme="compact"]) .table-container.compact-density td {
      height: 36px;
      padding: 5px 10px;
    }

    th {
      position: sticky;
      top: 0;
      z-index: 10;
      height: 34px;
      white-space: nowrap;
      background: var(--app-surface-container);
      color: var(--app-text-secondary);
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      border-bottom: 1px solid var(--app-outline);
    }

    .num-col {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }

    .header-cell-content {
      display: flex;
      align-items: center;
      width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .header-cell-content.num-header {
      justify-content: flex-end;
    }

    .resize-handle {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      width: 10px;
      cursor: col-resize;
      user-select: none;
      z-index: 15;
      touch-action: none;
    }

    .resize-handle::after {
      content: "";
      position: absolute;
      top: 25%;
      bottom: 25%;
      right: 2px;
      width: 2px;
      background: var(--app-outline-variant);
      border-radius: 1px;
      transition: all var(--transition-fast);
    }

    .resize-handle:hover::after,
    .resize-handle.active::after {
      background: var(--app-primary);
      width: 3px;
      top: 15%;
      bottom: 15%;
    }

    .sticky-col {
      position: sticky;
      left: 0;
      z-index: 5;
    }

    td.sticky-col {
      background: var(--app-surface);
      box-shadow: 2px 0 6px -2px rgba(0, 0, 0, 0.05);
    }

    th.sticky-col {
      background: var(--app-surface-container);
      z-index: 20;
      box-shadow: 2px 0 6px -2px rgba(0, 0, 0, 0.05);
    }

    .sticky-end {
      position: sticky;
      right: 0;
      z-index: 5;
    }

    th.sticky-end,
    th.actions-col {
      z-index: 20;
      box-shadow: -2px 0 6px -2px rgba(0, 0, 0, 0.05);
    }

    .record-row {
      cursor: pointer;
      transition: background-color var(--transition-fast);
      outline: none;
    }

    .record-row:hover > td,
    .record-row:focus-visible > td {
      background: color-mix(in srgb, var(--app-primary) 6%, var(--app-surface));
    }

    .record-row.selected > td {
      background: color-mix(in srgb, var(--app-primary) 10%, var(--app-surface));
    }

    .record-row:focus-visible > td:first-child {
      box-shadow: inset 3px 0 0 var(--app-primary);
    }

    .record-row:last-child td {
      border-bottom: 0;
    }

    .sort {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 6px;
      margin: -3px -6px;
      border: 0;
      border-radius: var(--radius-sm);
      background: transparent;
      color: inherit;
      font: inherit;
      letter-spacing: inherit;
      text-transform: inherit;
      cursor: pointer;
      transition: background-color var(--transition-fast), color var(--transition-fast);
    }

    .sort:hover {
      background: var(--app-surface-container-high);
      color: var(--app-primary);
    }

    .sort .arrow {
      opacity: 0.5;
      font-size: 13px;
    }

    .sort:hover .arrow,
    th[aria-sort] .arrow {
      opacity: 1;
    }

    th[aria-sort] .arrow {
      color: var(--app-primary);
    }

    .first {
      color: var(--app-primary);
      font-weight: 600;
      overflow-wrap: anywhere;
    }

    .record-row:hover .first {
      text-decoration: underline;
    }

    .actions-col {
      width: 48px;
      min-width: 48px;
      max-width: 48px;
      padding: 4px 6px;
      text-align: right;
      box-shadow: -1px 0 0 var(--app-outline-variant);
    }

    td.actions-col {
      background: var(--app-surface);
    }

    th.actions-col {
      background: var(--app-surface-container);
    }

    tfoot {
      position: sticky;
      bottom: 0;
      z-index: 12;
    }

    tfoot tr {
      position: sticky;
      bottom: 0;
    }

    .footer-cell {
      position: sticky;
      bottom: 0;
      z-index: 12;
      height: 40px;
      background: var(--app-surface-container);
      border-top: 1px solid var(--app-outline);
      border-bottom: 0;
      font-weight: 600;
      padding: 6px 12px;
    }

    .footer-cell.sticky-col {
      position: sticky;
      left: 0;
      bottom: 0;
      z-index: 22;
      background: var(--app-surface-container);
      box-shadow: 2px 0 6px -2px rgba(0, 0, 0, 0.06);
    }

    .footer-cell.actions-col,
    .footer-cell.sticky-end {
      position: sticky;
      right: 0;
      bottom: 0;
      z-index: 22;
      background: var(--app-surface-container);
      box-shadow: -2px 0 6px -2px rgba(0, 0, 0, 0.06);
    }

    .agg {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 2px 8px;
      border-radius: var(--radius-sm);
      background: var(--app-surface-container-high);
      white-space: nowrap;
    }

    .agg-summary {
      background: var(--app-surface-container-high);
      border: 1px solid var(--app-outline-variant);
    }

    .agg-summary .agg-label {
      color: var(--app-primary);
      font-weight: 700;
    }

    .agg-label {
      color: var(--app-text-muted);
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .agg-value {
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }
  `,
})
export class RecordTable {
  protected readonly catalog = inject(FieldTypeCatalog);
  private readonly storage = inject(LocalStorageService);

  readonly collectionId = input.required<string>();
  readonly columns = input<Field[]>([]);
  readonly density = input<"comfortable" | "compact">("comfortable");
  readonly items = input<TrackerRecord[]>([]);
  readonly references = input<Record<string, RecordReference>>({});
  readonly metrics = input<SummaryMetric[]>([]);
  readonly sortFieldId = input<string | null>(null);
  readonly sortAscending = input(false);
  readonly loading = input(false);
  readonly canEdit = input(true);
  readonly selectedRecordId = input<string | null>(null);

  readonly toggleSort = output<Field>();
  readonly open = output<TrackerRecord>();
  readonly edit = output<TrackerRecord>();
  readonly share = output<TrackerRecord>();
  readonly delete = output<TrackerRecord>();

  protected readonly aggregationShortLabel = aggregationShortLabel;
  protected readonly columnWidths = signal<Record<string, number>>({});
  protected readonly activeResizingCol = signal<string | null>(null);

  protected readonly storageKey = computed(
    () => `record_table_widths_${this.collectionId()}`,
  );

  constructor() {
    effect(() => {
      const key = this.storageKey();
      const saved = this.storage.getItem<Record<string, number>>(key);
      this.columnWidths.set(saved ?? {});
    });
  }

  protected isNumeric(f: Field): boolean {
    return this.catalog.kindFor(f) === "number";
  }

  protected colWidth(fieldId: string): number | null {
    return this.columnWidths()[fieldId] ?? null;
  }

  protected onResizeStart(event: PointerEvent, fieldId: string): void {
    event.preventDefault();
    event.stopPropagation();

    const th = (event.target as HTMLElement).closest("th");
    if (!th) return;

    const startX = event.clientX;
    const startWidth = th.getBoundingClientRect().width;
    this.activeResizingCol.set(fieldId);

    const onPointerMove = (moveEvent: PointerEvent) => {
      const delta = moveEvent.clientX - startX;
      const newWidth = Math.max(80, Math.min(600, Math.round(startWidth + delta)));
      this.columnWidths.update((prev) => ({
        ...prev,
        [fieldId]: newWidth,
      }));
    };

    const onPointerUp = () => {
      this.activeResizingCol.set(null);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      this.storage.setItem(this.storageKey(), this.columnWidths());
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  }

  private readonly metricsByField = computed(() => {
    const map = new Map<string, SummaryMetric>();
    for (const m of this.metrics()) map.set(m.fieldId, m);
    return map;
  });

  protected metricOf(fieldId: string): SummaryMetric | undefined {
    return this.metricsByField().get(fieldId);
  }

  protected format(m: SummaryMetric): string {
    return formatMetric(m);
  }

  protected labelOf(r: TrackerRecord): string {
    const firstKey = this.columns()[0]?.key;
    const raw = firstKey ? r.values[firstKey] : null;
    return raw !== null && raw !== undefined && raw !== ""
      ? String(raw)
      : "this record";
  }

  protected ariaSort(f: Field): "ascending" | "descending" | null {
    if (this.sortFieldId() !== f.id) return null;
    return this.sortAscending() ? "ascending" : "descending";
  }

  protected sortIconType(f: Field): string {
    if (this.sortFieldId() !== f.id) return "swap";
    return this.sortAscending() ? "arrow-up" : "arrow-down";
  }

  protected moveFocus(event: Event, delta: 1 | -1): void {
    const row = event.currentTarget as HTMLElement | null;
    if (!row) return;
    event.preventDefault();
    const sibling =
      delta === 1 ? row.nextElementSibling : row.previousElementSibling;
    if (sibling instanceof HTMLElement && sibling.matches("tr.record-row")) {
      sibling.focus();
    }
  }
}
