import { Component, computed, input, output } from "@angular/core";
import { RouterLink } from "@angular/router";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzDropdownModule } from "ng-zorro-antd/dropdown";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzMenuModule } from "ng-zorro-antd/menu";
import { NzTagModule } from "ng-zorro-antd/tag";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  safeHttpUrl,
} from "../core/format";
import { Field, RecordReference } from "../core/models";
import {
  ChecklistDocument,
  checklistToSummaryText,
  computeChecklistProgress,
} from "../core/checklist.utils";
import {
  isEmptyRichText,
  isRichTextDoc,
  richTextExcerpt,
  richTextToPlainText,
} from "../core/rich-text.utils";
import { ChecklistEditor } from "./checklist-editor";
import { RichTextViewer } from "./rich-text-viewer";

@Component({
  selector: "app-field-value",
  imports: [
    RouterLink,
    NzTagModule,
    NzIconModule,
    NzButtonModule,
    NzDropdownModule,
    NzMenuModule,
    ChecklistEditor,
    RichTextViewer,
  ],
  template: `
    @if (isEmpty() && !(field().type === "checklist" && mode() === "detail")) {
      <span class="muted">—</span>
    } @else {
      @switch (field().type) {
        @case ("url") {
          @if (url(); as u) {
            <a
              class="single-value link"
              [href]="u"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ u }}
            </a>
          } @else {
            {{ text() }}
          }
        }

        @case ("boolean") {
          <nz-icon
            [nzType]="value() === true ? 'check-circle' : 'close-circle'"
            [nzTheme]="value() === true ? 'fill' : 'outline'"
            [class.bool-yes]="value() === true"
            [class.bool-no]="value() !== true"
          />
        }

        @case ("rating") {
          <span
            class="stars"
            [attr.aria-label]="value() + ' out of ' + (field().config.max ?? 5)"
          >
            @for (n of stars(); track n) {
              <nz-icon
                [nzType]="'star'"
                [nzTheme]="n <= +$any(value()) ? 'fill' : 'outline'"
                class="star"
                [class.on]="n <= +$any(value())"
              />
            }
          </span>
        }

        @case ("select") {
          <nz-tag class="chip">
            {{ text() }}
          </nz-tag>
        }

        @case ("multiSelect") {
          <div class="multi-value">
            <div class="preview">
              @for (v of visibleList(); track v) {
                <nz-tag class="chip">{{ v }}</nz-tag>
              }
            </div>

            @if (hasMore()) {
              <button
                nz-button
                nzType="text"
                nzSize="small"
                class="more-button"
                nz-dropdown
                [nzDropdownMenu]="valuesMenu"
                (click)="$event.stopPropagation()"
                aria-label="Show all values"
              >
                <nz-icon nzType="down" />
              </button>
            }
          </div>
        }

        @case ("lookup") {
          @if (field().config.relationIsMultiple) {
            <div class="multi-value">
              <div class="preview">
                @for (v of visibleList(); track $index) {
                  <nz-tag class="chip">{{ v }}</nz-tag>
                }
              </div>
              @if (hasMore()) {
                <button
                  nz-button
                  nzType="text"
                  nzSize="small"
                  class="more-button"
                  nz-dropdown
                  [nzDropdownMenu]="valuesMenu"
                  (click)="$event.stopPropagation()"
                  aria-label="Show all lookup values"
                >
                  <nz-icon nzType="down" />
                </button>
              }
            </div>
          } @else {
            {{ text() }}
          }
        }

        @case ("reference") {
          @for (r of refs(); track r.id) {
            <a
              class="chip-link"
              [routerLink]="['/collections', r.collectionId, 'records', r.id]"
            >
              <nz-tag nzColor="processing" class="chip clickable">
                {{ r.label }}
              </nz-tag>
            </a>
          }
        }

        @case ("multiReference") {
          <div class="multi-value">
            <div class="preview">
              @for (r of visibleRefs(); track r.id) {
                <a
                  class="chip-link"
                  [routerLink]="[
                    '/collections',
                    r.collectionId,
                    'records',
                    r.id,
                  ]"
                  (click)="$event.stopPropagation()"
                >
                  <nz-tag nzColor="processing" class="chip clickable">
                    {{ r.label }}
                  </nz-tag>
                </a>
              }
            </div>

            @if (hasMoreRefs()) {
              <button
                nz-button
                nzType="text"
                nzSize="small"
                class="more-button"
                nz-dropdown
                [nzDropdownMenu]="valuesMenu"
                (click)="$event.stopPropagation()"
                aria-label="Show all references"
              >
                <nz-icon nzType="down" />
              </button>
            }
          </div>
        }

        @case ("longText") {
          <span class="long">
            {{ text() }}
          </span>
        }

        @case ("richText") {
          @if (mode() === "detail") {
            <app-rich-text-viewer [value]="value()" />
          } @else {
            <span class="rich-excerpt">{{ excerpt() }}</span>
          }
        }

        @case ("checklist") {
          @if (mode() === "detail") {
            <app-checklist-editor
              [value]="value()"
              [readonly]="!interactive()"
              [groupLabel]="field().config.groupLabel"
              [itemLabel]="field().config.itemLabel"
              [doneLabel]="field().config.doneLabel"
              (valueChange)="checklistChange.emit($event)"
            />
          } @else {
            @let p = checklistProgress();
            <div
              class="checklist-grid-cell"
              [attr.aria-label]="p.checked + ' of ' + p.total + ' completed (' + p.percent + '%)'"
            >
              <div class="checklist-grid-track">
                <div
                  class="checklist-grid-fill"
                  [style.width.%]="p.percent"
                ></div>
              </div>
              <span class="checklist-grid-label tabular-nums">
                {{ p.checked }}/{{ p.total }}
              </span>
            </div>
          }
        }

        @default {
          <span>
            {{ text() }}
          </span>
        }
      }
    }

    <!-- Dropdown for more values -->
    <nz-dropdown-menu #valuesMenu="nzDropdownMenu">
      <ul nz-menu class="values-menu">
        @if (field().type === "multiSelect") {
          @for (v of list(); track v) {
            <li nz-menu-item>
              {{ v }}
            </li>
          }
        }

        @if (field().type === "lookup" && field().config.relationIsMultiple) {
          @for (v of list(); track $index) {
            <li nz-menu-item>{{ v }}</li>
          }
        }

        @if (field().type === "multiReference") {
          @for (r of refs(); track r.id) {
            <li nz-menu-item>
              <a
                [routerLink]="['/collections', r.collectionId, 'records', r.id]"
                (click)="$event.stopPropagation()"
              >
                {{ r.label }}
              </a>
            </li>
          }
        }
      </ul>
    </nz-dropdown-menu>
  `,
  styles: `
    :host {
      display: inline;
      min-width: 0;
    }

    .chip {
      margin: 2px 4px 2px 0;
      border-radius: var(--radius-sm);
      font-size: 0.78125rem;
      font-weight: 500;
      border: 1px solid var(--app-outline);
      background: var(--app-surface-container);
      color: var(--app-text);
      padding: 1px 7px;
    }

    .clickable {
      cursor: pointer;
      &:hover {
        border-color: var(--app-primary);
        color: var(--app-primary);
      }
    }

    .chip-link {
      text-decoration: none;
    }

    .multi-value {
      display: inline-flex;
      align-items: center;
      max-width: 100%;
      min-width: 0;
      vertical-align: middle;
    }

    .preview {
      display: flex;
      align-items: center;
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
    }

    .more-button {
      padding: 0 4px;
      height: 20px;
      line-height: 20px;
      font-size: 11px;
      color: var(--app-text-muted);
    }

    .stars {
      display: inline-flex;
      align-items: center;
      vertical-align: middle;
      gap: 2px;
    }

    .star {
      font-size: 14px;
      color: var(--app-outline);
    }

    .star.on {
      color: #f59e0b;
    }

    .bool-yes {
      color: var(--app-success, #10b981);
      font-size: 16px;
      vertical-align: middle;
    }

    .bool-no {
      color: var(--app-outline);
      font-size: 16px;
      vertical-align: middle;
    }

    .long {
      white-space: pre-wrap;
    }

    .rich-excerpt {
      display: block;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--app-text-secondary);
    }

    .values-menu {
      max-width: 280px;
      max-height: 320px;
      overflow-y: auto;
    }

    .checklist-grid-cell {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-width: 92px;
      max-width: 150px;
      width: 100%;
    }

    .checklist-grid-track {
      flex: 1 1 auto;
      height: 6px;
      min-width: 44px;
      border-radius: 999px;
      background: var(--app-surface-container-high);
      overflow: hidden;
    }

    .checklist-grid-fill {
      height: 100%;
      border-radius: 999px;
      background: var(--app-primary);
      transition: width 180ms ease;
    }

    .checklist-grid-label {
      flex: none;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--app-text-muted);
      white-space: nowrap;
    }
  `,
})
export class FieldValue {
  readonly field = input.required<Field>();
  readonly value = input<unknown>(undefined);
  readonly references = input<Record<string, RecordReference>>({});
  readonly mode = input<"preview" | "detail">("preview");
  readonly interactive = input<boolean>(false);

  readonly checklistChange = output<ChecklistDocument | null>();

  protected readonly checklistProgress = computed(() =>
    computeChecklistProgress(this.value()),
  );

  protected readonly isEmpty = computed(() => {
    const v = this.value();
    if (this.field().type === "checklist") {
      return computeChecklistProgress(v).total === 0;
    }
    if (this.field().type === "richText" || isRichTextDoc(v)) {
      return isEmptyRichText(v);
    }
    return (
      v === null ||
      v === undefined ||
      v === "" ||
      (Array.isArray(v) && v.length === 0)
    );
  });

  protected readonly excerpt = computed(() =>
    richTextExcerpt(this.value(), 110),
  );

  protected readonly url = computed(() => safeHttpUrl(this.value()));

  protected readonly list = computed(() =>
    Array.isArray(this.value()) ? (this.value() as unknown[]).map(String) : [],
  );

  protected readonly refs = computed(() => {
    const v = this.value();
    const ids = Array.isArray(v)
      ? (v as string[])
      : typeof v === "string"
        ? [v]
        : [];
    const map = this.references();
    return ids.map((id) => map[id]).filter((r): r is RecordReference => !!r);
  });

  protected readonly stars = computed(() =>
    Array.from(
      { length: this.field().config.max ?? 5 },
      (_, i) => i + 1,
    ),
  );

  protected readonly text = computed(() => {
    const v = this.value();
    const f = this.field();

    switch (f.type) {
      case "number": {
        const useGrouping =
          f.config.useGrouping === true
            ? true
            : f.config.useGrouping === false
              ? false
              : f.name.trim().toLowerCase() !== "year";
        return formatNumber(Number(v), useGrouping);
      }
      case "currency":
        return formatCurrency(Number(v), f.config.currency ?? "USD");
      case "date":
        return formatDate(String(v));
      case "dateTime":
        return formatDateTime(String(v));
      case "formula":
        switch (f.config.formulaResultType) {
          case "number":
            return formatNumber(Number(v));
          case "date":
            return formatDate(String(v));
          case "dateTime":
            return formatDateTime(String(v));
          case "boolean":
            return v === true ? "Yes" : "No";
          default:
            return String(v);
        }
      case "lookup":
      case "rollup":
        if (Array.isArray(v)) return v.map(String).join(", ");
        switch (f.config.computedValueKind) {
          case "number": return formatNumber(Number(v));
          case "date": return formatDate(String(v));
          case "dateTime": return formatDateTime(String(v));
          case "boolean": return v === true ? "Yes" : "No";
          default: return isRichTextDoc(v) ? richTextToPlainText(v) : String(v);
        }
      case "richText":
        return richTextToPlainText(v);
      case "checklist":
        return checklistToSummaryText(v);
      default:
        return isRichTextDoc(v) ? richTextToPlainText(v) : String(v);
    }
  });

  protected readonly visibleList = computed(() => this.list().slice(0, 2));
  protected readonly visibleRefs = computed(() => this.refs().slice(0, 2));
  protected readonly hasMore = computed(() => this.list().length > 2);
  protected readonly hasMoreRefs = computed(() => this.refs().length > 2);
}
