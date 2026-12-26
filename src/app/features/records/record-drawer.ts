import { BreakpointObserver } from "@angular/cdk/layout";
import { Component, computed, effect, inject, signal, untracked, viewChild } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { map } from "rxjs";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzDrawerModule } from "ng-zorro-antd/drawer";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzModalService } from "ng-zorro-antd/modal";
import { NzSpinModule } from "ng-zorro-antd/spin";

import { CollectionContext } from "../../core/collection-context";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
} from "../../core/format";
import {
  fieldErrors,
  httpStatus,
  problemExtension,
  problemMessage,
} from "../../core/http-errors";
import { Field } from "../../core/models";
import { richTextToPlainText } from "../../core/rich-text.utils";
import { Notify } from "../../core/notify.service";
import { RecordsApi } from "../../core/records-api.service";
import { WebShareService } from "../../core/web-share.service";
import { ConfirmDialog } from "../../shared/confirm-dialog";
import { FieldValue } from "../../shared/field-value";
import { ShareDialog } from "../../shared/share-dialog";
import { TrackerIcon } from "../../shared/tracker-icon";
import { recordLabel } from "../collection/record-list.utils";
import { DynamicForm } from "./dynamic-form";
import { NzTooltipDirective } from "ng-zorro-antd/tooltip";

@Component({
  selector: "app-record-drawer",
  imports: [
    NzDrawerModule,
    NzButtonModule,
    NzIconModule,
    NzSpinModule,
    FieldValue,
    DynamicForm,
    TrackerIcon,
    NzTooltipDirective,
  ],
  template: `
    <!-- Header Template -->
    <ng-template #titleTpl>
      <div class="drawer-title-block">
        @if (isMobile()) {
          <div class="drawer-drag-handle" aria-hidden="true"></div>
        }
        @if (ctx.detail.value(); as col) {
          <p class="drawer-eyebrow">
            @if (col.icon) {
              <app-tracker-icon
                class="drawer-eyebrow-icon"
                [icon]="col.icon"
              />
            }
            <span>{{ col.name }}</span>
          </p>
        }
        <span class="drawer-heading">{{ title() }}</span>
      </div>
    </ng-template>

    <!-- Unified Drawer Footer (Always at bottom) -->
    <ng-template #footerTpl>
      <div class="drawer-footer-actions pb-[env(safe-area-inset-bottom)]">
        @if (mode() === "view") {
          @if (ctx.canEdit()) {
            <button
              nz-button
              nzType="default"
              nzDanger
              type="button"
              (click)="remove()"
            >
              Delete
            </button>
          }
          <span class="spacer"></span>
          <button
            class="mr-2!"
            nz-button
            nzType="default"
            type="button"
            (click)="shareRecord()"
            nz-tooltip="Share record"
            aria-label="Share record"
          >
            <nz-icon nzType="share-alt" />
          </button>
          @if (ctx.canEdit()) {
            <button
              nz-button
              nzType="primary"
              type="button"
              (click)="switchToEdit()"
            >
              Edit
            </button>
          }
        } @else {
          <button
            nz-button
            nzType="default"
            type="button"
            [disabled]="saving()"
            (click)="cancelEdit()"
          >
            Cancel
          </button>
          <span class="spacer"></span>
          <button
            nz-button
            nzType="primary"
            type="button"
            [nzLoading]="saving()"
            [disabled]="saving()"
            (click)="submitForm()"
          >
            {{
              saving()
                ? "Saving…"
                : mode() === "edit"
                  ? "Save changes"
                  : "Add record"
            }}
          </button>
        }
      </div>
    </ng-template>

    <nz-drawer
      [nzVisible]="visible()"
      [nzPlacement]="isMobile() ? 'bottom' : 'right'"
      [nzWidth]="isMobile() ? '100%' : 520"
      [nzHeight]="isMobile() ? '90dvh' : '100%'"
      [nzWrapClassName]="isMobile() ? 'pt-mobile-bottom-sheet' : 'pt-desktop-drawer'"
      [nzTitle]="titleTpl"
      [nzFooter]="footerTpl"
      [nzClosable]="!saving()"
      [nzMaskClosable]="!saving()"
      [nzKeyboard]="!saving()"
      (nzOnClose)="close()"
    >
      <ng-container *nzDrawerContent>
        @if (mode() === "view") {
          <!-- ================= VIEW MODE ================= -->
          @if (record(); as r) {
            <div class="view-content">
              <dl class="fields">
                @for (f of ctx.fields(); track f.id) {
                  <div class="item" [class.item-stacked]="f.type === 'richText'">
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
        } @else {
          <!-- ================= CREATE / EDIT MODE ================= -->
          <div class="form-content">
            <app-dynamic-form
              [fields]="ctx.fields()"
              [initial]="mode() === 'edit' ? (record()?.values ?? null) : (state()?.initialValues ?? null)"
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
      </ng-container>
    </nz-drawer>
  `,
  styles: `
    .drawer-drag-handle {
      width: 36px;
      height: 4px;
      border-radius: 9999px;
      background: var(--app-outline);
      margin: -4px auto 6px;
    }

    .drawer-title-block {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .drawer-eyebrow {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      font-size: 0.8125rem;
      font-weight: 600;
      line-height: 1.2;
      color: var(--app-text-muted);
    }

    .drawer-eyebrow-icon {
      display: inline-flex;
      align-items: center;
      font-size: 0.95rem;
      line-height: 1;
    }

    .drawer-heading {
      font-size: 1.125rem;
      font-weight: 700;
      line-height: 1.3;
      color: var(--app-text);
      overflow-wrap: anywhere;
    }

    .drawer-footer-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding: 4px 0;
    }

    .spacer {
      flex: 1 1 auto;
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

    ::ng-deep .pt-mobile-bottom-sheet .ant-drawer-content-wrapper,
    ::ng-deep .pt-mobile-bottom-sheet .ant-drawer-content {
      border-top-left-radius: 16px;
      border-top-right-radius: 16px;
      overflow: hidden;
    }

    ::ng-deep .pt-desktop-drawer .ant-drawer-body,
    ::ng-deep .pt-mobile-bottom-sheet .ant-drawer-body {
      overscroll-behavior: contain;
    }

    .form-content ::ng-deep input.ant-input:not(textarea),
    .form-content ::ng-deep .ant-select-selector,
    .form-content ::ng-deep .ant-picker {
      min-height: 40px;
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
        padding: 11px 14px;
      }

      dt {
        font-size: 0.75rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }

      .field-icon {
        display: none;
      }
    }
  `,
})
export class RecordDrawer {
  protected readonly ctx = inject(CollectionContext);
  private readonly api = inject(RecordsApi);
  private readonly modal = inject(NzModalService);
  private readonly notify = inject(Notify);
  private readonly webShare = inject(WebShareService);

  protected readonly isMobile = toSignal(
    inject(BreakpointObserver)
      .observe("(max-width: 767px)")
      .pipe(map((s) => s.matches)),
    { initialValue: false },
  );

  protected readonly dynamicForm = viewChild(DynamicForm);

  protected readonly dateTime = formatDateTime;

  protected readonly state = computed(() => this.ctx.drawerState());
  protected readonly visible = computed(() => !!this.state());
  protected readonly mode = computed(() => this.state()?.mode ?? "view");
  protected readonly record = computed(() => this.state()?.record);
  protected readonly references = computed(
    () => this.state()?.references ?? {},
  );

  protected readonly saving = signal(false);
  protected readonly serverErrors = signal<Record<string, string[]>>({});
  private lastTriggerEl: HTMLElement | null = null;
  private wasVisible = false;

  constructor() {
    effect(() => {
      const open = this.visible();
      untracked(() => {
        if (open && !this.wasVisible) {
          this.lastTriggerEl =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null;
        } else if (!open && this.wasVisible) {
          const el = this.lastTriggerEl;
          this.lastTriggerEl = null;
          if (el && el.isConnected) {
            queueMicrotask(() => el.focus());
          }
        }
        this.wasVisible = open;
      });
    });
  }

  protected readonly title = computed(() => {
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
    };
    return map[type] || "file";
  }

  protected close(): void {
    if (!this.saving()) {
      this.serverErrors.set({});
      this.ctx.closeDrawer();
    }
  }

  protected submitForm(): void {
    this.dynamicForm()?.submit();
  }

  protected switchToEdit(): void {
    const current = this.state();
    if (current && current.record) {
      this.serverErrors.set({});
      this.ctx.openEdit(current.record, current.references);
    }
  }

  protected cancelEdit(): void {
    const current = this.state();
    if (current?.record) {
      // Return to view mode for the existing record
      this.serverErrors.set({});
      this.ctx.openView(current.record, current.references);
    } else {
      this.close();
    }
  }

  protected async save(values: Record<string, unknown>): Promise<void> {
    const current = this.state();
    if (!current) return;

    this.saving.set(true);
    this.serverErrors.set({});

    try {
      if (current.mode === "edit" && current.record) {
        const res = await this.api.update(
          current.record.id,
          values,
          current.record.version,
        );
        this.notify.info("Record saved.");
        this.ctx.recordsChanged();

        // Switch smoothly back to view mode with updated record
        if (res?.record) {
          const mergedRefs = {
            ...current.references,
            ...(res.references ?? {}),
          };
          this.ctx.openView(res.record, mergedRefs);
        } else {
          this.close();
        }
      } else {
        const collectionId = this.ctx.id();
        if (!collectionId) return;
        await this.api.create(collectionId, values);
        this.webShare.setRecentTrackerId(collectionId);
        this.notify.info("Record added.");
        this.ctx.recordsChanged();
        this.close();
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

  protected async remove(): Promise<void> {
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
        return this.notify.error(problemMessage(err));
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
        return this.notify.error(problemMessage(e2));
      }
    }

    this.notify.info("Record deleted.");
    this.ctx.recordsChanged();
    this.close();
  }

  protected shareRecord(): void {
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
