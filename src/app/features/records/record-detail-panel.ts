import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { NzDatePickerModule } from "ng-zorro-antd/date-picker";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzModalService } from "ng-zorro-antd/modal";
import { NzSelectModule } from "ng-zorro-antd/select";
import { NzSwitchModule } from "ng-zorro-antd/switch";

import {
  CollectionContext,
  RecordDrawerMode,
} from "../../core/collection-context";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  parseIsoDate,
  toIsoDate,
} from "../../core/format";
import {
  fieldErrors,
  httpStatus,
  problemExtension,
  problemMessage,
} from "../../core/http-errors";
import { Field, RecordReference, TrackerRecord } from "../../core/models";
import { Notify } from "../../core/notify.service";
import { RecordsApi } from "../../core/records-api.service";
import { ChecklistDocument, checklistToSummaryText } from "../../core/checklist.utils";
import { richTextToPlainText } from "../../core/rich-text.utils";
import { WebShareService } from "../../core/web-share.service";
import { ConfirmDialog } from "../../shared/confirm-dialog";
import { FieldValue } from "../../shared/field-value";
import { RatingInput } from "../../shared/rating-input";
import { ShareDialog } from "../../shared/share-dialog";
import { recordLabel } from "../collection/record-list.utils";
import { DynamicForm } from "./dynamic-form";

@Component({
  selector: "app-record-detail-panel",
  imports: [
    FormsModule,
    NzDatePickerModule,
    NzIconModule,
    NzSelectModule,
    NzSwitchModule,
    FieldValue,
    RatingInput,
    DynamicForm,
  ],
  template: `
    @if (mode() === "view") {
      @if (record(); as r) {
        @if (layout() === "page" && mainFields().length > 0) {
          <!-- ================= 2-COLUMN DEDICATED PAGE LAYOUT ================= -->
          <div class="page-grid">
            <div class="page-main">
              @for (f of mainFields(); track f.id) {
                <section class="main-section">
                  <h2 class="main-section-title">
                    <nz-icon
                      class="field-icon"
                      [nzType]="typeIcon(f.type)"
                      aria-hidden="true"
                    />
                    <span>{{ f.name }}</span>
                  </h2>
                  <app-field-value
                    mode="detail"
                    [field]="f"
                    [value]="r.values[f.key]"
                    [references]="references()"
                    [interactive]="ctx.canEdit()"
                    (checklistChange)="saveChecklist(f.key, $event)"
                  />
                </section>
              }
            </div>

            <aside class="page-aside" aria-label="Record properties">
              <div class="props-card">
                <h2 class="props-heading">Details</h2>
                <dl class="props-list">
                  @for (f of propFields(); track f.id) {
                    <div class="prop-row">
                      <dt>
                        <nz-icon
                          class="field-icon"
                          [nzType]="typeIcon(f.type)"
                          aria-hidden="true"
                        />
                        <span>{{ f.name }}</span>
                      </dt>
                      <dd>
                        @if (ctx.canEdit()) {
                          @switch (f.type) {
                            @case ("rating") {
                              <app-rating-input
                                [compact]="true"
                                [max]="f.config.max ?? 5"
                                [value]="$any(r.values[f.key] ?? null)"
                                (valueChange)="saveField(f.key, $event)"
                              />
                            }
                            @case ("boolean") {
                              <nz-switch
                                nzSize="small"
                                [ngModel]="r.values[f.key] === true"
                                (ngModelChange)="saveField(f.key, $event)"
                              />
                            }
                            @case ("select") {
                              <nz-select
                                class="w-full"
                                nzSize="small"
                                nzAllowClear
                                nzPlaceHolder="Select…"
                                [ngModel]="r.values[f.key] ?? null"
                                (ngModelChange)="saveField(f.key, $event ?? null)"
                              >
                                @for (opt of f.config.options ?? []; track opt) {
                                  <nz-option [nzValue]="opt" [nzLabel]="opt" />
                                }
                              </nz-select>
                            }
                            @case ("date") {
                              <nz-date-picker
                                class="w-full"
                                nzSize="small"
                                nzAllowClear
                                nzPlaceHolder="Set date"
                                [ngModel]="toDateObj(r.values[f.key])"
                                (ngModelChange)="saveDateField(f.key, $event)"
                              />
                            }
                            @default {
                              <app-field-value
                                mode="detail"
                                [field]="f"
                                [value]="r.values[f.key]"
                                [references]="references()"
                                [interactive]="ctx.canEdit()"
                              />
                            }
                          }
                        } @else {
                          <app-field-value
                            mode="detail"
                            [field]="f"
                            [value]="r.values[f.key]"
                            [references]="references()"
                            [interactive]="false"
                          />
                        }
                      </dd>
                    </div>
                  }
                </dl>

                <div class="props-meta">
                  <span>Created {{ dateTime(r.createdAt) }}</span>
                  <span>Updated {{ dateTime(r.updatedAt) }}</span>
                </div>
              </div>
            </aside>
          </div>
        } @else {
          <div class="view-content" [class.page-single]="layout() === 'page'">
            <dl class="fields">
              @for (f of ctx.fields(); track f.id) {
                <div
                  class="item"
                  [class.item-stacked]="
                    f.type === 'richText' || f.type === 'checklist'
                  "
                >
                  <dt>
                    <nz-icon
                      class="field-icon"
                      [nzType]="typeIcon(f.type)"
                      aria-hidden="true"
                    />
                    <span>{{ f.name }}</span>
                  </dt>
                  <dd>
                    <app-field-value
                      mode="detail"
                      [field]="f"
                      [value]="r.values[f.key]"
                      [references]="references()"
                      [interactive]="ctx.canEdit()"
                      (checklistChange)="saveChecklist(f.key, $event)"
                    />
                  </dd>
                </div>
              }
            </dl>

            <div class="meta">
              <span class="meta-chip">
                <nz-icon nzType="history" aria-hidden="true" />
                Created {{ dateTime(r.createdAt) }}
              </span>
              <span class="meta-chip">
                <nz-icon nzType="clock-circle" aria-hidden="true" />
                Updated {{ dateTime(r.updatedAt) }}
              </span>
            </div>
          </div>
        }
      }
    } @else {
      <div class="form-content" [class.page-form]="layout() === 'page'">
        <app-dynamic-form
          [fields]="ctx.fields()"
          [initial]="
            mode() === 'edit'
              ? (record()?.values ?? null)
              : (initialValues() ?? null)
          "
          [references]="references()"
          [serverErrors]="serverErrors()"
          [saving]="saving()"
          [showActions]="false"
          [submitLabel]="mode() === 'edit' ? 'Save changes' : 'Add record'"
          (submitted)="save($event)"
          (cancelled)="cancelEdit()"
        />
      </div>
    }
  `,
  styles: `
    /* ---------------- 2-Column Dedicated Page Layout ---------------- */
    .page-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 336px;
      gap: 24px;
      align-items: start;
    }

    .page-main {
      display: flex;
      flex-direction: column;
      gap: 20px;
      min-width: 0;
    }

    .main-section {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-width: 0;
    }

    .main-section-title {
      display: flex;
      align-items: center;
      gap: 7px;
      margin: 0;
      font-family: var(--app-font-sans);
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--app-text-muted);
    }

    .page-aside {
      position: sticky;
      top: 0;
      min-width: 0;
    }

    .props-card {
      border: 1px solid var(--app-outline-variant);
      border-radius: 12px;
      background: var(--app-surface-container-low);
      overflow: hidden;
    }

    .props-heading {
      margin: 0;
      padding: 10px 14px;
      font-family: var(--app-font-sans);
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--app-text-muted);
      border-bottom: 1px solid var(--app-outline-variant);
      background: var(--app-surface-container);
    }

    .props-list {
      margin: 0;
    }

    .prop-row {
      display: grid;
      grid-template-columns: 102px minmax(0, 1fr);
      gap: 10px;
      align-items: center;
      padding: 9px 14px;
      border-bottom: 1px solid var(--app-outline-variant);
    }

    .prop-row dt {
      font-size: 0.8125rem;
      font-weight: 500;
      padding-top: 0;
    }

    .prop-row dd {
      font-size: 0.875rem;
    }

    .props-meta {
      display: flex;
      flex-direction: column;
      gap: 3px;
      padding: 10px 14px;
      font-size: 0.75rem;
      color: var(--app-text-muted);
    }

    .page-single {
      max-width: 780px;
      margin: 0 auto;
      width: 100%;
    }

    @media (max-width: 1023px) {
      .page-grid {
        grid-template-columns: 1fr;
        gap: 16px;
      }

      .page-aside {
        position: static;
        order: -1;
      }
    }

    /* ---------------- View Mode Fields List ---------------- */
    .view-content {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .fields {
      margin: 0;
      border: 1px solid var(--app-outline-variant);
      border-radius: 12px;
      overflow: hidden;
      background: var(--app-surface-container-low);
    }

    .item {
      display: grid;
      grid-template-columns: minmax(120px, 170px) minmax(0, 1fr);
      gap: 12px;
      align-items: start;
      padding: 9px 14px;
      border-bottom: 1px solid var(--app-outline-variant);
      transition: background-color 0.12s ease;
    }

    .item:last-child {
      border-bottom: 0;
    }

    .item.item-stacked {
      grid-template-columns: 1fr;
      gap: 8px;
      padding: 12px 14px;
    }

    .item:nth-child(even) {
      background: color-mix(
        in srgb,
        var(--app-surface-container) 45%,
        transparent
      );
    }

    dt {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.84rem;
      font-weight: 600;
      line-height: 1.4;
      color: var(--app-text-muted);
      padding-top: 1px;
    }

    .field-icon {
      font-size: 15px;
      color: var(--app-primary);
      opacity: 0.85;
      flex: none;
    }

    dd {
      margin: 0;
      line-height: 1.5;
      font-size: 0.9375rem;
      color: var(--app-text);
      overflow-wrap: anywhere;
    }

    /* ---------------- Meta Chips ---------------- */
    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .meta-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      border-radius: 999px;
      background: var(--app-surface-container);
      color: var(--app-text-muted);
      font-size: 0.8125rem;
      font-weight: 500;
    }

    /* ---------------- Form Content ---------------- */
    .form-content {
      padding: 4px 0;
    }

    .form-content.page-form {
      max-width: 720px;
      margin: 0 auto;
      width: 100%;
    }

    .form-content ::ng-deep input.ant-input:not(textarea),
    .form-content ::ng-deep .ant-select-selector,
    .form-content ::ng-deep .ant-picker {
      min-height: 38px;
    }

    .form-content ::ng-deep .cl-filter .ant-select-selector {
      min-height: 24px !important;
      height: 24px !important;
    }

    @media (max-width: 767px) {
      .form-content ::ng-deep input.ant-input:not(textarea),
      .form-content ::ng-deep .ant-select-selector,
      .form-content ::ng-deep .ant-picker {
        min-height: 44px;
      }
    }

    /* ---------------- Mobile Adjustments ---------------- */
    @media (max-width: 560px) {
      .item {
        grid-template-columns: 1fr;
        gap: 4px;
        padding: 9px 10px;
      }

      .item.item-stacked {
        padding: 9px 8px;
      }

      dt {
        font-size: 0.72rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }

      .field-icon {
        display: none;
      }
    }
  `,
})
export class RecordDetailPanel {
  readonly mode = input.required<RecordDrawerMode>();
  readonly record = input<TrackerRecord | undefined>(undefined);
  readonly references = input<Record<string, RecordReference>>({});
  readonly initialValues = input<Record<string, unknown> | undefined>(
    undefined,
  );
  readonly layout = input<"stack" | "page">("stack");

  readonly saved = output<{
    record?: TrackerRecord;
    references: Record<string, RecordReference>;
    created: boolean;
  }>();
  readonly deleted = output<void>();
  readonly editRequested = output<void>();
  readonly cancelRequested = output<void>();

  protected readonly ctx = inject(CollectionContext);
  private readonly api = inject(RecordsApi);
  private readonly modal = inject(NzModalService);
  private readonly notify = inject(Notify);
  private readonly webShare = inject(WebShareService);

  private readonly dynamicForm = viewChild(DynamicForm);

  protected readonly dateTime = formatDateTime;

  readonly saving = signal(false);
  readonly serverErrors = signal<Record<string, string[]>>({});

  protected readonly mainFields = computed(() =>
    this.ctx
      .fields()
      .filter((f) => f.type === "checklist" || f.type === "richText" || f.type === "longText"),
  );

  protected readonly propFields = computed(() => {
    const titleId = this.ctx.titleField()?.id;
    return this.ctx
      .fields()
      .filter(
        (f) =>
          f.id !== titleId &&
          f.type !== "checklist" &&
          f.type !== "richText" &&
          f.type !== "longText",
      );
  });

  readonly title = computed(() => {
    const m = this.mode();
    const r = this.record();
    const titleKey = this.ctx.titleField()?.key;

    if (m === "create") return "New record";
    if (m === "edit") {
      const name = r ? recordLabel(r, titleKey, "record") : "record";
      return `Edit ${name}`;
    }
    return r ? recordLabel(r, titleKey, "Record") : "Record";
  });

  clearErrors(): void {
    this.serverErrors.set({});
  }

  submitForm(): void {
    this.dynamicForm()?.submit();
  }

  switchToEdit(): void {
    if (this.record()) {
      this.serverErrors.set({});
      this.editRequested.emit();
    }
  }

  cancelEdit(): void {
    this.serverErrors.set({});
    this.cancelRequested.emit();
  }

  protected async saveChecklist(
    fieldKey: string,
    nextChecklist: ChecklistDocument | null,
  ): Promise<void> {
    await this.saveField(fieldKey, nextChecklist, "Could not update checklist.");
  }

  protected toDateObj(value: unknown): Date | null {
    return typeof value === "string" ? parseIsoDate(value) : null;
  }

  protected async saveDateField(fieldKey: string, value: Date | null): Promise<void> {
    await this.saveField(fieldKey, value ? toIsoDate(value) : null);
  }

  protected async saveField(
    fieldKey: string,
    value: unknown,
    errorFallback = "Could not update field.",
  ): Promise<void> {
    const currentRecord = this.record();
    if (!currentRecord || !this.ctx.canEdit()) return;

    const nextValues: Record<string, unknown> = {
      ...currentRecord.values,
      [fieldKey]: value,
    };

    try {
      const res = await this.api.update(
        currentRecord.id,
        nextValues,
        currentRecord.version,
      );
      this.ctx.recordsChanged();
      const mergedRefs = {
        ...this.references(),
        ...(res?.references ?? {}),
      };
      this.saved.emit({
        record: res?.record,
        references: mergedRefs,
        created: false,
      });
    } catch (err) {
      this.notify.error(problemMessage(err, errorFallback));
    }
  }

  protected typeIcon(type: string): string {
    const map: Record<string, string> = {
      text: "font-size",
      longText: "file-text",
      richText: "form",
      number: "number",
      currency: "dollar",
      date: "calendar",
      dateTime: "clock-circle",
      boolean: "check-square",
      select: "down-circle",
      multiSelect: "unordered-list",
      rating: "star",
      reference: "link",
      multiReference: "share-alt",
      url: "global",
      checklist: "check-square",
    };
    return map[type] || "file";
  }

  protected async save(values: Record<string, unknown>): Promise<void> {
    const currentMode = this.mode();
    const currentRecord = this.record();

    this.saving.set(true);
    this.serverErrors.set({});

    try {
      if (currentMode === "edit" && currentRecord) {
        const res = await this.api.update(
          currentRecord.id,
          values,
          currentRecord.version,
        );
        this.notify.info("Record saved.");
        this.ctx.recordsChanged();

        const mergedRefs = {
          ...this.references(),
          ...(res?.references ?? {}),
        };
        this.saved.emit({
          record: res?.record,
          references: mergedRefs,
          created: false,
        });
      } else {
        const collectionId = this.ctx.id();
        if (!collectionId) return;
        await this.api.create(collectionId, values);
        this.webShare.setRecentTrackerId(collectionId);
        this.notify.info("Record added.");
        this.ctx.recordsChanged();
        this.saved.emit({ references: {}, created: true });
      }
    } catch (err) {
      if (httpStatus(err) === 400) {
        this.serverErrors.set(fieldErrors(err));
      }
      this.notify.error(problemMessage(err, "Could not save the record."));
    } finally {
      this.saving.set(false);
    }
  }

  async remove(): Promise<void> {
    const r = this.record();
    if (!r) return;

    const name = recordLabel(r, this.ctx.titleField()?.key, "record");
    const ok = await this.confirm(
      "Delete record?",
      `"${name}" will be permanently deleted.`,
      "Delete",
    );
    if (!ok) return;

    try {
      await this.api.remove(r.id, false);
    } catch (err) {
      if (httpStatus(err) !== 409) {
        this.notify.error(problemMessage(err));
        return;
      }

      const count = problemExtension<number>(err, "referenceCount") ?? 0;
      const again = await this.confirm(
        "This record is referenced elsewhere",
        `${count} other record(s) point to "${name}". Deleting it will clear those references.`,
        "Delete anyway",
      );
      if (!again) return;

      try {
        await this.api.remove(r.id, true);
      } catch (e2) {
        this.notify.error(problemMessage(e2));
        return;
      }
    }

    this.notify.info("Record deleted.");
    this.ctx.recordsChanged();
    this.deleted.emit();
  }

  shareRecord(): void {
    const r = this.record();
    const col = this.ctx.detail.value();
    if (!r || !col) return;

    const titleKey = this.ctx.titleField()?.key;
    const title = recordLabel(r, titleKey, "Record");
    const fieldsList = col.fields.map((f) => ({
      label: f.name,
      value: this.formatShareValue(f, r.values[f.key]),
    }));

    this.modal.create({
      nzContent: ShareDialog,
      nzData: {
        type: "record",
        title,
        subtitle: col.name,
        icon: col.icon,
        fields: fieldsList,
        recordId: r.id,
      },
      nzFooter: null,
      nzWidth: 620,
      nzStyle: { maxWidth: "95vw" },
    });
  }

  private formatShareValue(f: Field, v: unknown): string {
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
      return this.references()[v]?.label ?? String(v);
    }
    if (f.type === "multiReference" && Array.isArray(v)) {
      return v
        .map((id) => this.references()[id]?.label ?? String(id))
        .join(", ");
    }
    if (f.type === "richText") {
      return richTextToPlainText(v) || "—";
    }
    if (f.type === "checklist") {
      return checklistToSummaryText(v);
    }
    return String(v);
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
      modalRef.afterClose.subscribe((val) => resolve(val === true));
    });
  }
}
