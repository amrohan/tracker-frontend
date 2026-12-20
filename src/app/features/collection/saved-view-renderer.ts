import { Component, computed, input, output, signal } from "@angular/core";
import { formatDate, formatDateTime } from "../../core/format";
import { Field, RecordReference, SavedCollectionViewConfig, SavedCollectionViewType, TrackerRecord } from "../../core/models";
import { FieldValue } from "../../shared/field-value";
import { RecordActionMenu } from "../../shared/record-action-menu";
import { recordLabel } from "./record-list.utils";

@Component({
  selector: "app-saved-view-renderer",
  imports: [FieldValue, RecordActionMenu],
  template: `
    @switch (type()) {
      @case ("gallery") {
        <div class="scroll-area">
          <div class="gallery">
            @for (record of items(); track record.id) {
              <article class="card gallery-card" (click)="open.emit(record)" tabindex="0" (keydown.enter)="open.emit(record)">
                <header class="card-header">
                  <strong class="record-title">{{ titleOf(record) }}</strong>
                  <app-record-action-menu
                    (click)="$event.stopPropagation()"
                    [collectionId]="collectionId()"
                    [recordId]="record.id"
                    [label]="labelOf(record)"
                    [canEdit]="canEdit()"
                    (view)="open.emit(record)"
                    (edit)="edit.emit(record)"
                    (share)="share.emit(record)"
                    (delete)="delete.emit(record)"
                  />
                </header>
                @for (field of galleryFields(); track field.id) {
                  <div class="gallery-field">
                    <span class="muted">{{ field.name }}</span>
                    <app-field-value [field]="field" [value]="record.values[field.key]" [references]="references()" />
                  </div>
                }
              </article>
            }
          </div>
        </div>
      }
      @case ("kanban") {
        <div class="scroll-area">
          <div class="board">
            @for (group of groups(); track group.label) {
              <section class="board-column">
                <header class="column-header">
                  <strong>{{ group.label }}</strong>
                  <span class="count">{{ group.records.length }}</span>
                </header>
                @for (record of group.records; track record.id) {
                  <article class="card kanban-card" (click)="open.emit(record)" tabindex="0" (keydown.enter)="open.emit(record)">
                    <header class="card-header">
                      <strong class="record-title">{{ titleOf(record) }}</strong>
                      <app-record-action-menu
                        (click)="$event.stopPropagation()"
                        [collectionId]="collectionId()"
                        [recordId]="record.id"
                        [label]="labelOf(record)"
                        [canEdit]="canEdit()"
                        (view)="open.emit(record)"
                        (edit)="edit.emit(record)"
                        (share)="share.emit(record)"
                        (delete)="delete.emit(record)"
                      />
                    </header>
                    @for (field of supportingFields(); track field.id) {
                      <div class="supporting-field">
                        <span class="muted">{{ field.name }}</span>
                        <app-field-value [field]="field" [value]="record.values[field.key]" [references]="references()" />
                      </div>
                    }
                  </article>
                } @empty {
                  <p class="empty-column">No records</p>
                }
              </section>
            }
          </div>
        </div>
      }
      @case ("calendar") {
        <div class="scroll-area">
          <div class="calendar">
            <header class="calendar-toolbar">
              <button type="button" class="nav-button" (click)="shiftMonth(-1)" aria-label="Previous month">‹</button>
              <strong>{{ monthLabel() }}</strong>
              <button type="button" class="nav-button" (click)="shiftMonth(1)" aria-label="Next month">›</button>
            </header>
            @if (calendarHighlightField()) {
              <div class="calendar-legend" aria-label="Calendar highlight legend">
                <strong>{{ calendarHighlightField()?.name }}:</strong>
                @for (item of calendarLegendItems(); track item.label) {
                  <span class="legend-item">
                    <span [class]="'legend-dot ' + item.className" aria-hidden="true"></span>
                    {{ item.label }}
                  </span>
                }
              </div>
            }
            <div class="calendar-grid weekdays">
              @for (day of weekDays; track day) { <span>{{ day }}</span> }
            </div>
            <div class="calendar-grid">
              @for (day of calendarDays(); track day.key) {
                <section class="day-cell" [class.outside]="!day.inMonth">
                  <span class="day-number">{{ day.date.getDate() }}</span>
                  @for (record of recordsForDay(day.key).slice(0, 3); track record.id) {
                    <article
                      [class]="calendarEventClass(record)"
                      role="button"
                      tabindex="0"
                      [attr.aria-label]="calendarEventLabel(record)"
                      (click)="open.emit(record)"
                      (keydown.enter)="open.emit(record)"
                      (keydown.space)="$event.preventDefault(); open.emit(record)"
                    >
                      <div class="event-heading">
                        @if (calendarHighlightField()) {
                          <span class="event-dot" aria-hidden="true"></span>
                        }
                      @if (calendarTitleField(); as titleField) {
                        @if (hasCalendarTitle(record)) {
                          <app-field-value
                            class="event-title"
                            [field]="titleField"
                            [value]="record.values[titleField.key]"
                            [references]="references()"
                          />
                        } @else {
                          <strong class="event-title">{{ titleOf(record) }}</strong>
                        }
                      } @else {
                        <strong class="event-title">{{ titleOf(record) }}</strong>
                      }
                      </div>
                      @for (field of calendarFields(); track field.id) {
                        <div class="event-detail">
                          <span class="event-detail-label">{{ field.name }}:</span>
                          <app-field-value
                            class="event-detail-value"
                            [field]="field"
                            [value]="record.values[field.key]"
                            [references]="references()"
                          />
                        </div>
                      }
                    </article>
                  }
                  @if (recordsForDay(day.key).length > 3) {
                    <span class="more-events">+{{ recordsForDay(day.key).length - 3 }} more</span>
                  }
                </section>
              }
            </div>
          </div>
        </div>
      }
      @case ("timeline") {
        <div class="scroll-area">
          <div class="timeline">
            @for (record of timelineRecords(); track record.id) {
              <article class="timeline-item">
                <span class="timeline-date">{{ dateLabel(record) }}</span>
                <button type="button" class="timeline-card card" (click)="open.emit(record)">
                  <strong>{{ titleOf(record) }}</strong>
                  @for (field of supportingFields(); track field.id) {
                    <span class="timeline-value">
                      <span class="muted">{{ field.name }}:</span>
                      <app-field-value [field]="field" [value]="record.values[field.key]" [references]="references()" />
                    </span>
                  }
                </button>
                <div class="timeline-actions">
                  <app-record-action-menu
                    [collectionId]="collectionId()"
                    [recordId]="record.id"
                    [label]="labelOf(record)"
                    [canEdit]="canEdit()"
                    (view)="open.emit(record)"
                    (edit)="edit.emit(record)"
                    (share)="share.emit(record)"
                    (delete)="delete.emit(record)"
                  />
                </div>
              </article>
            } @empty {
              <p class="empty-column">No records with a date value.</p>
            }
          </div>
        </div>
      }
      @default {
        <div class="empty-column">Choose a saved view.</div>
      }
    }
  `,
  styles: `
    :host { display: flex; flex: 1 1 0%; min-height: 0; }
    .scroll-area { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 8px 2px 18px; }
    .gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); gap: 12px; align-content: start; }
    .card { min-width: 0; padding: 12px; border: 1px solid var(--app-outline-variant); border-radius: 12px; background: var(--app-surface); }
    .gallery-card, .kanban-card { cursor: pointer; }
    .card-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
    .record-title { min-width: 0; overflow-wrap: anywhere; color: var(--app-text); }
    .gallery-field, .supporting-field { display: flex; justify-content: space-between; gap: 12px; padding-top: 9px; font-size: .85rem; }
    .gallery-field > :last-child, .supporting-field > :last-child { min-width: 0; text-align: right; overflow-wrap: anywhere; }
    .muted { color: var(--app-text-muted); }
    .board { display: flex; align-items: flex-start; gap: 12px; min-height: 100%; }
    .board-column { flex: 0 0 min(300px, 85vw); min-height: 120px; padding: 9px; border-radius: 12px; background: var(--app-surface-container); }
    .column-header { display: flex; justify-content: space-between; align-items: center; padding: 3px 4px 10px; }
    .count { color: var(--app-text-muted); font-size: .8rem; }
    .kanban-card { margin-bottom: 8px; }
    .empty-column { color: var(--app-text-muted); text-align: center; padding: 22px 10px; }
    .calendar { min-width: 650px; }
    .calendar-toolbar { display: flex; justify-content: center; align-items: center; gap: 16px; margin-bottom: 10px; }
    .nav-button { border: 1px solid var(--app-outline-variant); background: var(--app-surface); color: var(--app-text); width: 32px; height: 32px; border-radius: 8px; font-size: 20px; cursor: pointer; }
    .calendar-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: 0 0 8px; color: var(--app-text-muted); font-size: .75rem; }
    .calendar-legend > strong { color: var(--app-text); }
    .legend-item { display: inline-flex; align-items: center; gap: 4px; }
    .legend-dot { --calendar-accent: var(--app-outline); width: 8px; height: 8px; border-radius: 50%; background: var(--calendar-accent); }
    .calendar-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }
    .weekdays span { padding: 7px; color: var(--app-text-muted); text-align: center; font-size: .8rem; }
    .day-cell { min-height: 132px; padding: 5px; border-top: 1px solid var(--app-outline-variant); border-right: 1px solid var(--app-outline-variant); overflow: hidden; }
    .day-cell:nth-child(7n + 1) { border-left: 1px solid var(--app-outline-variant); }
    .day-cell.outside { background: var(--app-surface-container); opacity: .65; }
    .day-number { display: block; color: var(--app-text-muted); font-size: .75rem; margin-bottom: 4px; }
    .calendar-event { --calendar-accent: var(--app-primary); display: block; width: 100%; overflow: hidden; text-align: left; border: 1px solid var(--app-outline-variant); border-left: 3px solid var(--calendar-accent); border-radius: 5px; padding: 4px 5px; margin: 2px 0; background: var(--app-surface-container); color: var(--app-text); cursor: pointer; font-size: .75rem; }
    .calendar-event:hover { background: var(--app-surface-container-high); }
    .highlight-yes { --calendar-accent: var(--app-success); }
    .highlight-no { --calendar-accent: var(--app-error); }
    .highlight-empty { --calendar-accent: var(--app-outline); }
    .highlight-choice-0 { --calendar-accent: var(--app-primary); }
    .highlight-choice-1 { --calendar-accent: var(--app-success); }
    .highlight-choice-2 { --calendar-accent: var(--app-warning); }
    .highlight-choice-3 { --calendar-accent: var(--app-tertiary); }
    .highlight-choice-4 { --calendar-accent: var(--app-error); }
    .event-heading { display: flex; align-items: flex-start; gap: 5px; min-width: 0; }
    .event-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .event-dot { flex: 0 0 7px; width: 7px; height: 7px; margin-top: 3px; border-radius: 50%; background: var(--calendar-accent); }
    .event-detail { display: flex; gap: 4px; min-width: 0; padding-top: 3px; color: var(--app-text-muted); font-size: .68rem; }
    .event-detail-label { flex: 0 0 auto; }
    .event-detail-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--app-text); }
    .more-events { font-size: .7rem; color: var(--app-text-muted); }
    .timeline { max-width: 760px; margin: 4px auto; }
    .timeline-item { display: grid; grid-template-columns: 120px minmax(0, 1fr) auto; gap: 12px; align-items: start; padding: 0 0 18px; }
    .timeline-date { text-align: right; color: var(--app-text-muted); font-size: .8rem; padding-top: 12px; }
    .timeline-card { text-align: left; color: var(--app-text); cursor: pointer; }
    .timeline-value { display: flex; gap: 5px; padding-top: 7px; font-size: .82rem; }
    .timeline-actions { padding-top: 4px; }
    @media (max-width: 560px) {
      .timeline-item { grid-template-columns: 1fr auto; gap: 4px 8px; }
      .timeline-date { grid-column: 1 / -1; text-align: left; padding-top: 0; }
    }
  `,
})
export class SavedViewRenderer {
  readonly type = input.required<SavedCollectionViewType>();
  readonly config = input.required<SavedCollectionViewConfig>();
  readonly fields = input.required<Field[]>();
  readonly items = input.required<TrackerRecord[]>();
  readonly references = input<Record<string, RecordReference>>({});
  readonly collectionId = input.required<string>();
  readonly canEdit = input(false);
  readonly open = output<TrackerRecord>();
  readonly edit = output<TrackerRecord>();
  readonly share = output<TrackerRecord>();
  readonly delete = output<TrackerRecord>();

  protected readonly weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  private readonly month = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  protected readonly titleField = computed(() =>
    this.fields().find((field) => field.isTitle) ?? this.fields().find((field) => field.showInList),
  );
  protected readonly galleryFields = computed(() => {
    const ids = this.config().cardFieldIds ?? [];
    return (ids.length ? this.fields().filter((field) => ids.includes(field.id)) : this.fields().filter((field) => field.showInList))
      .filter((field) => field.id !== this.titleField()?.id)
      .slice(0, 12);
  });
  protected readonly groupingField = computed(() =>
    this.fields().find((field) => field.id === this.config().groupByFieldId),
  );
  protected readonly calendarDateField = computed(() =>
    this.fields().find((field) => field.id === this.config().dateFieldId),
  );
  protected readonly calendarHighlightField = computed(() =>
    this.fields().find((field) => field.id === this.config().calendarHighlightFieldId),
  );
  protected readonly calendarTitleField = computed(() =>
    this.fields().find((field) => field.id === this.config().calendarTitleFieldId),
  );
  protected readonly calendarLegendItems = computed(() => {
    const field = this.calendarHighlightField();
    if (!field) return [];
    if (field.type === "boolean") {
      return [
        { label: "Yes", className: "highlight-yes" },
        { label: "No", className: "highlight-no" },
        { label: "No value", className: "highlight-empty" },
      ];
    }
    return [
      ...(field.config.options ?? []).map((label) => ({
        label,
        className: `highlight-choice-${this.choiceColorIndex(label)}`,
      })),
      { label: "No value", className: "highlight-empty" },
    ];
  });
  protected readonly calendarFields = computed(() => {
    const ids = new Set(this.config().calendarFieldIds ?? []);
    return this.fields()
      .filter((field) =>
        ids.has(field.id) &&
        field.id !== this.titleField()?.id &&
        field.id !== this.calendarTitleField()?.id &&
        field.id !== this.calendarDateField()?.id)
      .slice(0, 3);
  });
  protected readonly supportingFields = computed(() =>
    this.fields().filter((field) => field.showInList && field.id !== this.titleField()?.id && field.id !== this.groupingField()?.id).slice(0, 3),
  );
  protected readonly groups = computed(() => {
    const field = this.groupingField();
    if (!field) return [];
    const labels = field.type === "boolean" ? ["Yes", "No"] : field.config.options ?? [];
    const grouped = new Map(labels.map((label) => [label, [] as TrackerRecord[]]));
    const empty: TrackerRecord[] = [];
    for (const record of this.items()) {
      const value = record.values[field.key];
      const label = field.type === "boolean"
        ? value === true ? "Yes" : value === false ? "No" : ""
        : value == null ? "" : String(value);
      if (!label) empty.push(record);
      else {
        if (!grouped.has(label)) grouped.set(label, []);
        grouped.get(label)!.push(record);
      }
    }
    const result = [...grouped].map(([label, records]) => ({ label, records }));
    if (empty.length) result.push({ label: "No value", records: empty });
    return result;
  });
  protected readonly monthLabel = computed(() =>
    new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(this.month()),
  );
  protected readonly calendarDays = computed(() => {
    const month = this.month();
    const start = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (start.getDay() + 6) % 7;
    const first = new Date(start.getFullYear(), start.getMonth(), 1 - offset);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + index);
      return { date, key: this.dateKey(date), inMonth: date.getMonth() === month.getMonth() };
    });
  });
  private readonly calendarRecords = computed(() => {
    const field = this.calendarDateField();
    const map = new Map<string, TrackerRecord[]>();
    if (!field) return map;
    for (const record of this.items()) {
      const value = record.values[field.key];
      if (typeof value !== "string" || !value) continue;
      const date = this.calendarDate(value, field.type === "date");
      if (Number.isNaN(date.getTime())) continue;
      const key = this.dateKey(date);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(record);
    }
    return map;
  });
  protected readonly timelineRecords = computed(() => {
    const field = this.fields().find((item) => item.id === this.config().dateFieldId);
    if (!field) return [];
    return [...this.items()].sort((a, b) => {
      const aDate = Date.parse(String(a.values[field.key] ?? ""));
      const bDate = Date.parse(String(b.values[field.key] ?? ""));
      return (Number.isNaN(aDate) ? Infinity : aDate) - (Number.isNaN(bDate) ? Infinity : bDate);
    });
  });

  protected recordsForDay(key: string): TrackerRecord[] {
    return this.calendarRecords().get(key) ?? [];
  }
  protected calendarEventClass(record: TrackerRecord): string {
    const field = this.calendarHighlightField();
    if (!field) return "calendar-event";
    const value = record.values[field.key];
    if (field.type === "boolean") {
      return `calendar-event ${value === true ? "highlight-yes" : value === false ? "highlight-no" : "highlight-empty"}`;
    }
    if (typeof value !== "string" || !value) return "calendar-event highlight-empty";
    return `calendar-event highlight-choice-${this.choiceColorIndex(value)}`;
  }
  protected calendarEventLabel(record: TrackerRecord): string {
    const field = this.calendarHighlightField();
    const titleField = this.calendarTitleField();
    const title = titleField ? this.calendarTitleText(record, titleField) : this.titleOf(record);
    if (!field) return title;
    const value = record.values[field.key];
    const label = field.type === "boolean"
      ? value === true ? "Yes" : value === false ? "No" : "No value"
      : value == null || value === "" ? "No value" : String(value);
    return `${title}, ${field.name}: ${label}`;
  }
  protected hasCalendarTitle(record: TrackerRecord): boolean {
    const field = this.calendarTitleField();
    if (!field) return false;
    const value = record.values[field.key];
    return value !== null && value !== undefined && value !== "" &&
      (!Array.isArray(value) || value.length > 0);
  }
  private calendarTitleText(record: TrackerRecord, field: Field): string {
    const value = record.values[field.key];
    if (field.type === "reference" && typeof value === "string")
      return this.references()[value]?.label ?? "Untitled record";
    if (field.type === "multiReference" && Array.isArray(value)) {
      const labels = value
        .map((id) => typeof id === "string" ? this.references()[id]?.label : null)
        .filter((label): label is string => !!label);
      return labels.join(", ") || "Untitled record";
    }
    if (value === null || value === undefined || value === "") return "Untitled record";
    if (Array.isArray(value)) return value.map(String).join(", ") || "Untitled record";
    if (typeof value === "boolean") return value ? "Yes" : "No";
    return String(value);
  }
  protected shiftMonth(amount: number): void {
    const current = this.month();
    this.month.set(new Date(current.getFullYear(), current.getMonth() + amount, 1));
  }
  protected dateLabel(record: TrackerRecord): string {
    const field = this.fields().find((item) => item.id === this.config().dateFieldId);
    const value = field ? record.values[field.key] : null;
    if (typeof value !== "string") return "No date";
    return field?.type === "dateTime" ? formatDateTime(value) : formatDate(value);
  }
  protected titleOf(record: TrackerRecord): string {
    const field = this.titleField();
    const value = field ? record.values[field.key] : null;
    return value == null || value === "" ? "Untitled record" : String(value);
  }
  protected labelOf(record: TrackerRecord): string {
    return recordLabel(record, this.titleField()?.key);
  }
  private dateKey(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  private choiceColorIndex(value: string): number {
    let hash = 0;
    for (const character of value) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
    return hash % 5;
  }

  private calendarDate(value: string, dateOnly: boolean): Date {
    if (dateOnly) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
      if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }
    return new Date(value);
  }
}
