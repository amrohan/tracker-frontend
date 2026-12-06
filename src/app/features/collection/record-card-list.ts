import { Component, input, output, signal } from "@angular/core";
import { NzIconModule } from "ng-zorro-antd/icon";
import { formatMetric, metricLabel } from "../../core/format";
import {
  Field,
  RecordReference,
  SummaryMetric,
  TrackerRecord,
} from "../../core/models";
import { FieldValue } from "../../shared/field-value";
import { RecordActionMenu } from "../../shared/record-action-menu";
import { hasVisibleValue } from "./record-list.utils";

@Component({
  selector: "app-record-card-list",
  imports: [FieldValue, RecordActionMenu, NzIconModule],
  template: `
    <ul class="cards" role="list" [class.dim]="dimmed()" aria-label="Records">
      @for (r of items(); track r.id) {
        @let fields = visibleFieldsFor(r);
        @let expanded = isExpanded(r.id);
        @let displayFields = expanded ? fields : fields.slice(0, 3);
        @let remainingCount = fields.length - 3;

        <li
          class="card"
          (click)="open.emit(r)"
          (keydown.enter)="open.emit(r)"
          (keydown.space)="$event.preventDefault(); open.emit(r)"
          tabindex="0"
          role="button"
          [attr.aria-label]="labelOf(r)"
        >
          <!-- Compact Card Header -->
          <div class="card-head">
            <div class="title-wrap">
              @if (titleField(); as tf) {
                <span class="card-title">
                  <app-field-value
                    [field]="tf"
                    [value]="r.values[tf.key]"
                    [references]="references()"
                  />
                </span>
              }
            </div>

            <div class="head-actions" (click)="$event.stopPropagation()">
              @if (remainingCount > 0) {
                <button
                  type="button"
                  class="expand-pill"
                  (click)="toggleExpand($event, r.id)"
                  [attr.aria-label]="
                    expanded ? 'Show fewer fields' : 'Show more fields'
                  "
                >
                  <nz-icon [nzType]="expanded ? 'up' : 'down'" />
                  <span>{{ expanded ? "Less" : "+" + remainingCount }}</span>
                </button>
              }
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
            </div>
          </div>

          <!-- Compact Key Attributes (up to 3 key fields by default) -->
          @if (displayFields.length > 0) {
            <dl class="card-body">
              @for (f of displayFields; track f.id) {
                <div class="kv">
                  <dt>{{ f.name }}</dt>
                  <dd class="tabular-nums">
                    <app-field-value
                      [field]="f"
                      [value]="r.values[f.key]"
                      [references]="references()"
                    />
                  </dd>
                </div>
              }
            </dl>
          }
        </li>
      }
    </ul>

    <!-- Compact Totals Card -->
    @if (metrics().length) {
      <section class="totals" aria-label="Totals">
        <div class="totals-head">
          <nz-icon nzType="bar-chart" class="totals-icon" />
          <span class="totals-title">Summary</span>
          @if (filtered()) {
            <span class="totals-badge">filtered</span>
          }
        </div>
        <div class="totals-grid">
          @for (m of metrics(); track m.fieldId + m.aggregation) {
            <div class="total-chip">
              <span class="t-label">{{ metricLabel(m) }}</span>
              <span class="t-value">{{ formatMetric(m) }}</span>
            </div>
          }
        </div>
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .cards {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
      transition: opacity 0.16s ease;
    }

    .cards.dim {
      opacity: 0.65;
    }

    /* Compact Mobile Card (optimized to show 4+ cards at 390x844) */
    .card {
      position: relative;
      background: var(--app-surface);
      border: 1px solid var(--app-outline-variant);
      border-radius: 12px;
      padding: 10px 12px;
      cursor: pointer;
      outline: none;
      -webkit-tap-highlight-color: transparent;
      transition: background-color 0.12s ease, border-color 0.12s ease;
    }

    .card:active {
      background: var(--app-surface-container);
    }

    .card:focus-visible {
      border-color: var(--app-primary);
      box-shadow: 0 0 0 2px var(--app-primary-container);
    }

    .card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .title-wrap {
      min-width: 0;
      flex: 1;
    }

    .card-title {
      display: block;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: 0.9375rem;
      font-weight: 600;
      line-height: 1.3;
      color: var(--app-text);
    }

    .head-actions {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      flex: none;
      margin: -6px -6px -6px 0;
    }

    .expand-pill {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      height: 24px;
      padding: 0 7px;
      border: 1px solid var(--app-outline-variant);
      border-radius: 999px;
      background: var(--app-surface-container);
      color: var(--app-primary);
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }

    .card-body {
      margin: 6px 0 0;
      padding-top: 6px;
      border-top: 1px solid var(--app-outline-variant);
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 6px 10px;
    }

    @media (max-width: 360px) {
      .card-body {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    .kv {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    dt {
      font-size: 11px;
      font-weight: 500;
      color: var(--app-text-muted);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      line-height: 1.2;
    }

    dd {
      margin: 0;
      font-size: 0.8125rem;
      font-weight: 500;
      color: var(--app-text);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      line-height: 1.3;
    }

    /* Totals Section */
    .totals {
      margin-top: 10px;
      padding: 12px;
      border-radius: 12px;
      background: var(--app-surface-container-low);
      border: 1px solid var(--app-outline-variant);
    }

    .totals-head {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 8px;
    }

    .totals-icon {
      font-size: 14px;
      color: var(--app-primary);
    }

    .totals-title {
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--app-text);
    }

    .totals-badge {
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      padding: 1px 6px;
      border-radius: 999px;
      background: var(--app-surface-container-high);
      color: var(--app-text-muted);
    }

    .totals-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    .total-chip {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--app-surface);
      border: 1px solid var(--app-outline-variant);
    }

    .t-label {
      font-size: 11px;
      font-weight: 600;
      color: var(--app-text-muted);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .t-value {
      font-size: 0.9375rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: var(--app-text);
    }

    .totals-grid .total-chip:last-child:nth-child(odd) {
      grid-column: span 2;
    }
  `,
})
export class RecordCardList {
  readonly collectionId = input.required<string>();
  readonly titleField = input<Field | undefined>(undefined);
  readonly cardFields = input<Field[]>([]);
  readonly items = input<TrackerRecord[]>([]);
  readonly references = input<Record<string, RecordReference>>({});
  readonly metrics = input<SummaryMetric[]>([]);
  readonly filtered = input(false);
  readonly dimmed = input(false);
  readonly canEdit = input(true);

  readonly open = output<TrackerRecord>();
  readonly edit = output<TrackerRecord>();
  readonly share = output<TrackerRecord>();
  readonly delete = output<TrackerRecord>();

  protected readonly expandedIds = signal<Set<string>>(new Set());

  protected isExpanded(id: string): boolean {
    return this.expandedIds().has(id);
  }

  protected toggleExpand(e: Event, id: string): void {
    e.stopPropagation();
    this.expandedIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  protected readonly formatMetric = formatMetric;
  protected readonly metricLabel = metricLabel;

  protected visibleFieldsFor(r: TrackerRecord): Field[] {
    const withData = this.cardFields().filter((f) => hasVisibleValue(r, f));
    // Still show up to 3 fields (showing em dash for missing values) so cards stay predictable
    return withData.length > 0 ? withData : this.cardFields().slice(0, 3);
  }

  protected labelOf(r: TrackerRecord): string {
    const tf = this.titleField();
    const raw = tf ? r.values[tf.key] : null;
    return raw !== null && raw !== undefined && raw !== ""
      ? String(raw)
      : "this record";
  }
}
