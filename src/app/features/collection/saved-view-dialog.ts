import { Component, computed, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzInputModule } from "ng-zorro-antd/input";
import { NZ_MODAL_DATA, NzModalRef } from "ng-zorro-antd/modal";
import { NzSelectModule } from "ng-zorro-antd/select";
import { Field, SavedCollectionViewConfig, SavedCollectionViewType } from "../../core/models";
import { FieldTypeCatalog } from "../../core/field-types.service";

export interface SavedViewDialogData {
  fields: Field[];
  initial?: {
    name: string;
    type: SavedCollectionViewType;
    config: SavedCollectionViewConfig;
  };
}

export interface SavedViewDialogResult {
  name: string;
  type: SavedCollectionViewType;
  config: SavedCollectionViewConfig;
}

@Component({
  selector: "app-saved-view-dialog",
  imports: [FormsModule, NzButtonModule, NzInputModule, NzSelectModule],
  template: `
    <div class="dialog-content">
      <label class="form-label" for="view-name">Name</label>
      <input id="view-name" nz-input maxlength="80" [ngModel]="name()" (ngModelChange)="name.set($event)" placeholder="e.g. Unpaid transactions" />

      <label class="form-label" for="view-type">Layout</label>
      <nz-select id="view-type" class="full" [ngModel]="type()" (ngModelChange)="type.set($event)">
        <nz-option nzValue="table" nzLabel="Table" />
        <nz-option nzValue="kanban" nzLabel="Kanban" />
        <nz-option nzValue="calendar" nzLabel="Calendar" />
        <nz-option nzValue="gallery" nzLabel="Gallery" />
        <nz-option nzValue="timeline" nzLabel="Timeline" />
      </nz-select>

      @if (type() === "kanban") {
        <label class="form-label">Group columns by</label>
        <nz-select class="full" [ngModel]="groupByFieldId()" (ngModelChange)="groupByFieldId.set($event)" nzPlaceHolder="Choose a select or yes/no field">
          @for (field of groupFields(); track field.id) {
            <nz-option [nzValue]="field.id" [nzLabel]="field.name" />
          }
        </nz-select>
      }

      @if (type() === "calendar" || type() === "timeline") {
        <label class="form-label">Date field</label>
        <nz-select class="full" [ngModel]="dateFieldId()" (ngModelChange)="setDateField($event)" nzPlaceHolder="Choose a date field">
          @for (field of dateFields(); track field.id) {
            <nz-option [nzValue]="field.id" [nzLabel]="field.name" />
          }
        </nz-select>
      }

      @if (type() === "calendar") {
        <label class="form-label">Event title</label>
        <nz-select
          class="full"
          [ngModel]="calendarTitleFieldId()"
          (ngModelChange)="setCalendarTitleField($event)"
          nzAllowClear
          nzPlaceHolder="Use the record title"
        >
          @for (field of calendarTitleFields(); track field.id) {
            <nz-option [nzValue]="field.id" [nzLabel]="field.name" />
          }
        </nz-select>

        <label class="form-label">Highlight events by</label>
        <nz-select
          class="full"
          [ngModel]="calendarHighlightFieldId()"
          (ngModelChange)="calendarHighlightFieldId.set($event)"
          nzAllowClear
          nzPlaceHolder="No highlighting"
        >
          @for (field of calendarHighlightFields(); track field.id) {
            <nz-option [nzValue]="field.id" [nzLabel]="field.name" />
          }
        </nz-select>

        <label class="form-label">Additional fields</label>
        <nz-select
          class="full"
          nzMode="multiple"
          [nzMaxMultipleCount]="3"
          [ngModel]="calendarFieldIds()"
          (ngModelChange)="calendarFieldIds.set($event)"
          nzPlaceHolder="Choose up to 3 fields"
        >
          @for (field of calendarFields(); track field.id) {
            <nz-option [nzValue]="field.id" [nzLabel]="field.name" />
          }
        </nz-select>
      }

      @if (type() === "gallery") {
        <label class="form-label">Card cover image</label>
        <nz-select
          class="full"
          [ngModel]="galleryCoverFieldId()"
          (ngModelChange)="galleryCoverFieldId.set($event)"
          nzAllowClear
          nzPlaceHolder="No cover image"
        >
          @for (field of galleryCoverFields(); track field.id) {
            <nz-option [nzValue]="field.id" [nzLabel]="field.name" />
          }
        </nz-select>

        <label class="form-label">Card fields</label>
        <nz-select class="full" nzMode="multiple" [nzMaxMultipleCount]="12" [ngModel]="cardFieldIds()" (ngModelChange)="cardFieldIds.set($event)" nzPlaceHolder="Choose fields to show">
          @for (field of dataFields(); track field.id) {
            <nz-option [nzValue]="field.id" [nzLabel]="field.name" />
          }
        </nz-select>
      }
      <div class="dialog-footer">
        <button nz-button nzType="default" (click)="cancel()">Cancel</button>
        <button nz-button nzType="primary" [disabled]="!canSave()" (click)="save()">
          {{ data.initial ? "Update view" : "Save view" }}
        </button>
      </div>
    </div>
  `,
  styles: `
    .dialog-content { display: flex; flex-direction: column; gap: 8px; padding: 8px 0; }
    .form-label { margin-top: 8px; font-size: .85rem; font-weight: 550; color: var(--app-text); }
    .full { width: 100%; }
    .dialog-footer { display: flex; justify-content: flex-end; gap: 8px; }
  `,
})
export class SavedViewDialog {
  protected readonly data = inject<SavedViewDialogData>(NZ_MODAL_DATA);
  private readonly modal = inject(NzModalRef);
  private readonly catalog = inject(FieldTypeCatalog);
  protected readonly name = signal(this.data.initial?.name ?? "");
  protected readonly type = signal<SavedCollectionViewType>(this.data.initial?.type ?? "gallery");
  protected readonly groupByFieldId = signal<string | null>(this.data.initial?.config.groupByFieldId ?? null);
  protected readonly dateFieldId = signal<string | null>(this.data.initial?.config.dateFieldId ?? null);
  protected readonly calendarTitleFieldId = signal<string | null>(
    this.data.initial?.config.calendarTitleFieldId ?? null,
  );
  protected readonly calendarHighlightFieldId = signal<string | null>(
    this.data.initial?.config.calendarHighlightFieldId ?? null,
  );
  protected readonly calendarFieldIds = signal<string[]>(this.data.initial?.config.calendarFieldIds ?? []);
  protected readonly galleryCoverFieldId = signal<string | null>(
    this.data.initial?.config.galleryCoverFieldId ?? null,
  );
  protected readonly cardFieldIds = signal<string[]>(this.data.initial?.config.cardFieldIds ?? []);

  protected readonly groupFields = computed(() => this.data.fields.filter((field) => {
    const kind = this.catalog.kindFor(field);
    return kind === "choice" || kind === "boolean";
  }));
  protected readonly dateFields = computed(() => this.data.fields.filter((field) => {
    const kind = this.catalog.kindFor(field);
    return kind === "date" || kind === "dateTime";
  }));
  protected readonly calendarHighlightFields = computed(() => this.data.fields.filter((field) => {
    const kind = this.catalog.kindFor(field);
    return kind === "choice" || kind === "boolean";
  }));
  protected readonly calendarTitleFields = computed(() =>
    this.data.fields.filter((field) => field.id !== this.dateFieldId()),
  );
  protected readonly calendarFields = computed(() =>
    this.data.fields.filter((field) =>
      !field.isTitle &&
      field.id !== this.dateFieldId() &&
      field.id !== this.calendarTitleFieldId()),
  );
  protected readonly dataFields = computed(() =>
    this.data.fields.filter((field) => !["formula", "lookup", "rollup"].includes(field.type)),
  );
  protected readonly galleryCoverFields = computed(() =>
    this.data.fields.filter((field) => field.type === "url"),
  );
  protected readonly canSave = computed(() =>
    !!this.name().trim() &&
    (this.type() !== "kanban" || !!this.groupByFieldId()) &&
    (!["calendar", "timeline"].includes(this.type()) || !!this.dateFieldId()),
  );

  protected cancel(): void {
    this.modal.close();
  }

  protected setDateField(fieldId: string | null): void {
    this.dateFieldId.set(fieldId);
    this.calendarFieldIds.update((ids) => ids.filter((id) => id !== fieldId));
    if (this.calendarTitleFieldId() === fieldId) this.calendarTitleFieldId.set(null);
  }

  protected setCalendarTitleField(fieldId: string | null): void {
    this.calendarTitleFieldId.set(fieldId);
    this.calendarFieldIds.update((ids) => ids.filter((id) => id !== fieldId));
  }

  protected save(): void {
    if (!this.canSave()) return;
    const config: SavedCollectionViewConfig = {
      ...(this.type() === "kanban" ? { groupByFieldId: this.groupByFieldId() } : {}),
      ...(["calendar", "timeline"].includes(this.type()) ? { dateFieldId: this.dateFieldId() } : {}),
      ...(this.type() === "calendar" ? {
        calendarTitleFieldId: this.calendarTitleFieldId(),
        calendarHighlightFieldId: this.calendarHighlightFieldId(),
        calendarFieldIds: this.calendarFieldIds(),
      } : {}),
      ...(this.type() === "gallery" ? {
        galleryCoverFieldId: this.galleryCoverFieldId(),
        cardFieldIds: this.cardFieldIds(),
      } : {}),
    };
    this.modal.close({ name: this.name().trim(), type: this.type(), config } satisfies SavedViewDialogResult);
  }
}
