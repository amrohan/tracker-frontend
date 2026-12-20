import {
  Component,
  ElementRef,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzDatePickerModule } from "ng-zorro-antd/date-picker";
import { NzDropdownModule } from "ng-zorro-antd/dropdown";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzMenuModule } from "ng-zorro-antd/menu";
import { formatDate, formatDateTime, safeHttpUrl } from "../../core/format";
import {
  Field,
  RecordReference,
  SavedCollectionViewConfig,
  SavedCollectionViewType,
  TrackerRecord,
} from "../../core/models";
import { FieldValue } from "../../shared/field-value";
import { RecordActionMenu } from "../../shared/record-action-menu";
import { recordLabel } from "./record-list.utils";

@Component({
  selector: "app-saved-view-renderer",
  imports: [
    FieldValue,
    RecordActionMenu,
    FormsModule,
    NzButtonModule,
    NzDatePickerModule,
    NzDropdownModule,
    NzIconModule,
    NzMenuModule,
  ],
  template: `
    @switch (type()) {
      @case ("gallery") {
        <div class="scroll-area">
          <div class="gallery">
            @for (record of items(); track record.id) {
              <article
                class="card gallery-card"
                (click)="open.emit(record)"
                tabindex="0"
                (keydown.enter)="open.emit(record)"
              >
                @if (galleryCoverUrl(record); as coverUrl) {
                  <div class="gallery-cover">
                    <img [src]="coverUrl" alt="" loading="lazy" />
                  </div>
                }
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
                    <app-field-value
                      [field]="field"
                      [value]="record.values[field.key]"
                      [references]="references()"
                    />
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
              <section
                class="board-column"
                [class.drop-target]="dropTargetLabel() === group.label"
                (dragover)="allowGroupDrop($event, group.label)"
                (dragleave)="leaveGroupDrop(group.label)"
                (drop)="dropOnGroup($event, group)"
              >
                <header class="column-header">
                  <strong>{{ group.label }}</strong>
                  <span class="count">{{ group.records.length }}</span>
                </header>
                @for (record of group.records; track record.id) {
                  <article
                    class="card kanban-card"
                    [class.dragging]="draggedRecordId() === record.id"
                    [draggable]="canEdit()"
                    (dragstart)="startDragging($event, record)"
                    (dragend)="endDragging()"
                    (click)="openKanbanRecord(record)"
                    tabindex="0"
                    (keydown.enter)="open.emit(record)"
                  >
                    <header class="card-header">
                      <strong class="record-title">{{
                        titleOf(record)
                      }}</strong>
                      @if (canEdit()) {
                        <button
                          type="button"
                          class="move-button"
                          nz-dropdown
                          [nzDropdownMenu]="moveMenu"
                          nzPlacement="bottomRight"
                          aria-label="Move card to another group"
                          (click)="$event.stopPropagation()"
                        >
                          <nz-icon nzType="swap" />
                        </button>
                        <nz-dropdown-menu #moveMenu="nzDropdownMenu">
                          <ul nz-menu>
                            @for (
                              destination of groups();
                              track destination.label
                            ) {
                              @if (destination.label !== group.label) {
                                <li
                                  nz-menu-item
                                  (click)="moveToGroup(record, destination)"
                                >
                                  Move to {{ destination.label }}
                                </li>
                              }
                            }
                          </ul>
                        </nz-dropdown-menu>
                      }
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
                        <app-field-value
                          [field]="field"
                          [value]="record.values[field.key]"
                          [references]="references()"
                        />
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
              <button
                type="button"
                class="nav-button"
                (click)="shiftMonth(-1)"
                aria-label="Previous month"
              >
                ‹
              </button>
              <nz-month-picker
                class="month-picker"
                [ngModel]="monthValue()"
                (ngModelChange)="selectMonth($event)"
                nzFormat="MMM yyyy"
                aria-label="Choose calendar month"
              />
              <button
                type="button"
                class="nav-button"
                (click)="shiftMonth(1)"
                aria-label="Next month"
              >
                ›
              </button>
              <button
                type="button"
                class="today-button"
                (click)="goToCurrentMonth()"
              >
                Today
              </button>
            </header>
            @if (calendarHighlightField()) {
              <div
                class="calendar-legend"
                aria-label="Calendar highlight legend"
              >
                <strong>{{ calendarHighlightField()?.name }}:</strong>
                @for (item of calendarLegendItems(); track item.label) {
                  <span class="legend-item">
                    <span
                      [class]="'legend-dot ' + item.className"
                      aria-hidden="true"
                    ></span>
                    {{ item.label }}
                  </span>
                }
              </div>
            }
            @if (loadError()) {
              <div class="calendar-error" role="alert">
                <span>{{ loadError() }}</span>
                <button type="button" (click)="retry.emit()">Retry</button>
              </div>
            }
            @if (loading()) {
              <p class="calendar-loading" role="status">Loading events…</p>
            }
            <div class="calendar-grid weekdays">
              @for (day of weekDays; track day) {
                <span>{{ day }}</span>
              }
            </div>
            <div class="calendar-grid">
              @for (day of calendarDays(); track day.key) {
                <section
                  class="day-cell"
                  [class.outside]="!day.inMonth"
                  [class.in-month]="day.inMonth"
                  [class.has-events]="recordsForDay(day.key).length > 0"
                  [class.can-add]="canAddCalendarEntry() && day.inMonth"
                >
                  <div class="day-header">
                    @if (canAddCalendarEntry() && day.inMonth) {
                      <button
                        nz-button
                        nzType="text"
                        nzShape="circle"
                        nzSize="small"
                        type="button"
                        class="day-create-button"
                        [attr.aria-label]="'Add record on ' + day.key"
                        (click)="createOnDate.emit(day.date)"
                      >
                        <span class="day-number">{{ day.date.getDate() }}</span>
                        <nz-icon nzType="plus" aria-hidden="true" />
                      </button>
                    } @else {
                      <span class="day-number">{{ day.date.getDate() }}</span>
                    }
                  </div>
                  @for (
                    record of recordsForDay(day.key);
                    track record.id;
                    let eventIndex = $index
                  ) {
                    <article
                      [class]="calendarEventClass(record)"
                      [class.desktop-overflow-event]="eventIndex >= 3"
                      role="button"
                      tabindex="0"
                      [attr.aria-label]="calendarEventLabel(record)"
                      (click)="open.emit(record)"
                      (keydown.enter)="open.emit(record)"
                      (keydown.space)="
                        $event.preventDefault(); open.emit(record)
                      "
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
                            <strong class="event-title">{{
                              titleOf(record)
                            }}</strong>
                          }
                        } @else {
                          <strong class="event-title">{{
                            titleOf(record)
                          }}</strong>
                        }
                      </div>
                      @for (field of calendarFields(); track field.id) {
                        <div class="event-detail">
                          <span class="event-detail-label"
                            >{{ field.name }}:</span
                          >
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
                    <span class="more-events"
                      >+{{ recordsForDay(day.key).length - 3 }} more</span
                    >
                  }
                </section>
              }
            </div>
            @if (!loading() && !loadError() && !hasMonthEvents()) {
              <p class="mobile-calendar-empty">No events this month.</p>
            }
          </div>
        </div>
      }
      @case ("timeline") {
        <div class="scroll-area" #timelineScroller>
          <div class="timeline-view">
            <header class="timeline-header">
              <div class="timeline-heading">
                <span class="timeline-heading-icon" aria-hidden="true">
                  <nz-icon nzType="clock-circle" />
                </span>
                <div class="timeline-heading-copy">
                  <h2>Timeline</h2>
                  <p>
                    Sorted by {{ timelineSortLabel() ?? timelineDateField()?.name ?? "date" }}.
                    Use Filters in the toolbar to set a date range.
                  </p>
                </div>
              </div>
              <div class="timeline-header-actions">
                <span class="timeline-count">
                  {{ timelineRecords().length }}
                  {{ timelineRecords().length === 1 ? "record" : "records" }}
                </span>
              </div>
            </header>
            @if (loadError()) {
              <div class="timeline-load-error" role="alert">
                <span>{{ loadError() }}</span>
                <button
                  nz-button
                  nzType="default"
                  nzSize="small"
                  type="button"
                  (click)="retry.emit()"
                >
                  Retry
                </button>
              </div>
            }
            @if (loading() && timelineRecords().length === 0) {
              <p class="timeline-loading" role="status">
                Loading timeline…
              </p>
            }
            <div class="timeline">
              @for (record of timelineRecords(); track record.id) {
                <article class="timeline-item">
                  <span class="timeline-date">{{ dateLabel(record) }}</span>
                  <span class="timeline-rail" aria-hidden="true">
                    <span class="timeline-dot"></span>
                  </span>
                  <button
                    type="button"
                    class="timeline-card card"
                    (click)="open.emit(record)"
                  >
                    <strong>{{ titleOf(record) }}</strong>
                    @for (field of supportingFields(); track field.id) {
                      <span class="timeline-value">
                        <span class="muted">{{ field.name }}:</span>
                        <app-field-value
                          [field]="field"
                          [value]="record.values[field.key]"
                          [references]="references()"
                        />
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
                @if (!loading() && !loadError()) {
                  <p class="timeline-empty">
                    No dated records match the current filters.
                  </p>
                }
              }
            </div>
            @if (hasMore() || loadingMore() || loadMoreError()) {
              <div
                #timelineSentinel
                class="timeline-sentinel"
                aria-live="polite"
              >
                @if (loadingMore()) {
                  <span role="status">Loading more records…</span>
                } @else if (loadMoreError()) {
                  <span role="alert">{{ loadMoreError() }}</span>
                  <button
                    nz-button
                    nzType="default"
                    nzSize="small"
                    type="button"
                    (click)="loadMore.emit()"
                  >
                    Retry
                  </button>
                } @else {
                  <span>Scroll to load more</span>
                }
              </div>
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
    :host {
      display: flex;
      flex: 1 1 0%;
      min-height: 0;
    }
    .scroll-area {
      flex: 1;
      min-height: 0;
      overflow: auto;
      overscroll-behavior: contain;
      padding: 8px 2px 18px;
    }
    .gallery {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
      gap: 12px;
      align-content: start;
    }
    .card {
      min-width: 0;
      padding: 12px;
      border: 1px solid var(--app-outline-variant);
      border-radius: 12px;
      background: var(--app-surface);
    }
    .gallery-card,
    .kanban-card {
      cursor: pointer;
    }
    .gallery-cover {
      height: 140px;
      margin: -12px -12px 12px;
      overflow: hidden;
      border-radius: 11px 11px 0 0;
      background: var(--app-surface-container);
    }
    .gallery-cover img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .card-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
    }
    .record-title {
      min-width: 0;
      overflow-wrap: anywhere;
      color: var(--app-text);
    }
    .gallery-field,
    .supporting-field {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding-top: 9px;
      font-size: 0.85rem;
    }
    .gallery-field > :last-child,
    .supporting-field > :last-child {
      min-width: 0;
      text-align: right;
      overflow-wrap: anywhere;
    }
    .muted {
      color: var(--app-text-muted);
    }
    .board {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      min-height: 100%;
    }
    .board-column {
      flex: 0 0 min(300px, 85vw);
      min-height: 120px;
      padding: 9px;
      border: 1px solid transparent;
      border-radius: 12px;
      background: var(--app-surface-container);
      transition:
        border-color 0.15s,
        background-color 0.15s;
    }
    .board-column.drop-target {
      border-color: var(--app-primary);
      background: var(--app-primary-container);
    }
    .column-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 3px 4px 10px;
    }
    .count {
      color: var(--app-text-muted);
      font-size: 0.8rem;
    }
    .kanban-card {
      margin-bottom: 8px;
    }
    .kanban-card.dragging {
      opacity: 0.45;
    }
    .move-button {
      flex: 0 0 auto;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--app-text-muted);
      padding: 5px;
      cursor: pointer;
    }
    .move-button:hover {
      background: var(--app-surface-container-high);
      color: var(--app-primary);
    }
    .empty-column {
      color: var(--app-text-muted);
      text-align: center;
      padding: 22px 10px;
    }
    .calendar {
      width: 100%;
      min-width: 0;
    }
    .calendar-toolbar {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 10px;
      margin-bottom: 10px;
    }
    .nav-button {
      border: 1px solid var(--app-outline-variant);
      background: var(--app-surface);
      color: var(--app-text);
      width: 32px;
      height: 32px;
      border-radius: 8px;
      font-size: 20px;
      cursor: pointer;
    }
    .month-picker {
      width: 10rem;
    }
    .today-button {
      border: 0;
      background: transparent;
      color: var(--app-primary);
      font: inherit;
      font-size: 0.82rem;
      cursor: pointer;
    }
    .calendar-legend {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
      margin: 0 0 8px;
      color: var(--app-text-muted);
      font-size: 0.75rem;
    }
    .calendar-legend > strong {
      color: var(--app-text);
    }
    .legend-item {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .legend-dot {
      --calendar-accent: var(--app-outline);
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--calendar-accent);
    }
    .calendar-error {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin: 0 0 8px;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--app-error-container);
      color: var(--app-error);
      font-size: 0.82rem;
    }
    .calendar-error button {
      border: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      font-weight: 600;
      cursor: pointer;
      text-decoration: underline;
    }
    .calendar-loading {
      margin: 0 0 8px;
      color: var(--app-text-muted);
      text-align: center;
      font-size: 0.82rem;
    }
    .calendar-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
    }
    .weekdays span {
      padding: 7px;
      color: var(--app-text-muted);
      text-align: center;
      font-size: 0.8rem;
    }
    .day-cell {
      min-height: 132px;
      padding: 5px;
      border-top: 1px solid var(--app-outline-variant);
      border-right: 1px solid var(--app-outline-variant);
      overflow: hidden;
    }
    .day-cell:nth-child(7n + 1) {
      border-left: 1px solid var(--app-outline-variant);
    }
    .day-cell.outside {
      background: var(--app-surface-container);
    }
    .day-cell.outside .day-number {
      color: var(--app-text-muted);
      opacity: 0.75;
    }
    .day-cell.in-month {
      background: var(--app-surface);
    }
    .day-cell.in-month .day-number {
      color: var(--app-text);
      font-weight: 600;
    }
    .day-header {
      min-height: 26px;
    }
    .day-create-button {
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
      height: 26px;
      padding: 0 3px;
      border: 0;
      box-shadow: none;
      color: var(--app-primary);
    }
    .day-create-button .day-number {
      margin: 0;
    }
    .day-create-button nz-icon {
      opacity: 0;
      transition: opacity 0.15s ease;
    }
    .day-cell:hover .day-create-button nz-icon,
    .day-create-button:focus-visible nz-icon {
      opacity: 1;
    }
    .day-number {
      display: block;
      color: var(--app-text-muted);
      font-size: 0.75rem;
      margin-bottom: 4px;
    }
    .calendar-event {
      --calendar-accent: var(--app-primary);
      display: block;
      width: 100%;
      overflow: hidden;
      text-align: left;
      border: 1px solid var(--app-outline-variant);
      border-left: 3px solid var(--calendar-accent);
      border-radius: 5px;
      padding: 4px 5px;
      margin: 2px 0;
      background: var(--app-surface-container);
      color: var(--app-text);
      cursor: pointer;
      font-size: 0.75rem;
    }
    .desktop-overflow-event {
      display: none;
    }
    .calendar-event:hover {
      background: var(--app-surface-container-high);
    }
    .highlight-yes {
      --calendar-accent: var(--app-success);
    }
    .highlight-no {
      --calendar-accent: var(--app-error);
    }
    .highlight-empty {
      --calendar-accent: var(--app-outline);
    }
    .highlight-choice-0 {
      --calendar-accent: var(--app-primary);
    }
    .highlight-choice-1 {
      --calendar-accent: var(--app-success);
    }
    .highlight-choice-2 {
      --calendar-accent: var(--app-warning);
    }
    .highlight-choice-3 {
      --calendar-accent: var(--app-tertiary);
    }
    .highlight-choice-4 {
      --calendar-accent: var(--app-error);
    }
    .event-heading {
      display: flex;
      align-items: flex-start;
      gap: 5px;
      min-width: 0;
    }
    .event-title {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .event-dot {
      flex: 0 0 7px;
      width: 7px;
      height: 7px;
      margin-top: 3px;
      border-radius: 50%;
      background: var(--calendar-accent);
    }
    .event-detail {
      display: flex;
      gap: 4px;
      min-width: 0;
      padding-top: 3px;
      color: var(--app-text-muted);
      font-size: 0.68rem;
    }
    .event-detail-label {
      flex: 0 0 auto;
    }
    .event-detail-value {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--app-text);
    }
    .more-events {
      font-size: 0.7rem;
      color: var(--app-text-muted);
    }
    .mobile-calendar-empty {
      display: none;
    }
    .timeline-view {
      max-width: 860px;
      margin: 0 auto;
    }
    .timeline-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin: 4px auto 22px;
      padding: 14px 16px;
      border: 1px solid var(--app-outline-variant);
      border-radius: 14px;
      background: var(--app-surface-container);
    }
    .timeline-heading,
    .timeline-header-actions {
      display: flex;
      align-items: center;
    }
    .timeline-heading {
      gap: 12px;
      min-width: 0;
    }
    .timeline-heading-icon {
      display: grid;
      flex: 0 0 38px;
      width: 38px;
      height: 38px;
      place-items: center;
      border-radius: 12px;
      background: var(--app-primary-container);
      color: var(--app-primary);
      font-size: 1rem;
    }
    .timeline-heading-copy {
      min-width: 0;
    }
    .timeline-heading h2 {
      margin: 0;
      color: var(--app-text);
      font-size: 1rem;
      font-weight: 650;
    }
    .timeline-heading p {
      margin: 3px 0 0;
      color: var(--app-text-muted);
      font-size: 0.8rem;
    }
    .timeline-header-actions {
      flex: 0 0 auto;
      gap: 12px;
    }
    .timeline-count {
      color: var(--app-text-muted);
      font-size: 0.78rem;
    }
    .timeline {
      max-width: 800px;
      margin: 4px auto;
    }
    .timeline-item {
      display: grid;
      grid-template-columns: 112px 20px minmax(0, 1fr) auto;
      gap: 0 12px;
      align-items: stretch;
      padding: 0 0 16px;
    }
    .timeline-date {
      text-align: right;
      color: var(--app-text-muted);
      font-size: 0.8rem;
      padding-top: 9px;
    }
    .timeline-rail {
      position: relative;
      display: flex;
      justify-content: center;
    }
    .timeline-rail::before {
      position: absolute;
      top: -16px;
      bottom: -16px;
      width: 2px;
      background: var(--app-outline-variant);
      content: "";
    }
    .timeline-item:first-child .timeline-rail::before {
      top: 10px;
    }
    .timeline-item:last-child .timeline-rail::before {
      bottom: calc(100% - 10px);
    }
    .timeline-dot {
      z-index: 1;
      flex: 0 0 10px;
      width: 10px;
      height: 10px;
      margin-top: 10px;
      border: 2px solid var(--app-surface);
      border-radius: 50%;
      background: var(--app-primary);
      box-shadow: 0 0 0 1px var(--app-primary);
    }
    .timeline-card {
      grid-column: 3;
      min-width: 0;
      text-align: left;
      color: var(--app-text);
      cursor: pointer;
      transition:
        border-color 0.15s ease,
        box-shadow 0.15s ease,
        transform 0.15s ease;
    }
    .timeline-card:hover {
      border-color: var(--app-primary);
      box-shadow: var(--app-shadow-md);
      transform: translateY(-1px);
    }
    .timeline-value {
      display: flex;
      gap: 5px;
      min-width: 0;
      padding-top: 7px;
      font-size: 0.82rem;
    }
    .timeline-value > :last-child {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .timeline-actions {
      grid-column: 4;
      padding-top: 4px;
    }
    .timeline-empty {
      padding: 28px 16px;
      border: 1px dashed var(--app-outline-variant);
      border-radius: 12px;
      color: var(--app-text-muted);
      text-align: center;
    }
    .timeline-loading,
    .timeline-sentinel {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 10px;
      padding: 14px 10px;
      color: var(--app-text-muted);
      text-align: center;
      font-size: 0.8rem;
    }
    .timeline-load-error {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin: 0 auto 12px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--app-error-container);
      color: var(--app-error);
      font-size: 0.82rem;
    }
    @media (max-width: 560px) {
      .timeline-header {
        align-items: flex-start;
        margin-bottom: 16px;
        padding: 12px;
      }
      .timeline-heading {
        align-items: flex-start;
        gap: 8px;
      }
      .timeline-heading-icon {
        flex-basis: 32px;
        width: 32px;
        height: 32px;
        border-radius: 10px;
      }
      .timeline-heading p {
        font-size: 0.74rem;
      }
      .timeline-header-actions {
        flex-direction: column-reverse;
        align-items: flex-end;
        gap: 6px;
      }
      .timeline-count {
        font-size: 0.7rem;
      }
      .calendar-toolbar {
        gap: 5px;
      }
      .month-picker {
        width: 140px;
      }
      .today-button {
        padding: 0 4px;
      }
      .calendar-grid.weekdays {
        display: none;
      }
      .calendar-grid:not(.weekdays) {
        display: flex;
        flex-direction: column;
      }
      .day-cell {
        display: none;
        min-height: 0;
        border-right: 0;
        border-left: 0;
        padding: 9px 5px;
      }
      .day-cell.in-month.has-events,
      .day-cell.in-month.can-add {
        display: block;
        border-bottom: 1px solid var(--app-outline-variant);
      }
      .day-cell.in-month.can-add:not(.has-events) {
        min-height: 42px;
      }
      .desktop-overflow-event {
        display: block;
      }
      .more-events {
        display: none;
      }
      .day-cell:nth-child(7n + 1) {
        border-left: 0;
      }
      .day-number {
        margin-bottom: 6px;
        color: var(--app-text);
        font-size: 0.82rem;
        font-weight: 600;
      }
      .day-header {
        min-height: 28px;
      }
      .day-create-button {
        height: 28px;
        padding: 0 4px;
      }
      .day-create-button nz-icon {
        opacity: 1;
      }
      .mobile-calendar-empty {
        display: block;
        padding: 24px 12px;
        color: var(--app-text-muted);
        text-align: center;
      }
      .timeline-item {
        grid-template-columns: 16px minmax(0, 1fr) auto;
        gap: 0 8px;
        padding-bottom: 14px;
      }
      .timeline-date {
        grid-column: 2 / 4;
        grid-row: 1;
        text-align: left;
        padding: 0 0 5px;
      }
      .timeline-rail {
        grid-column: 1;
        grid-row: 1 / span 2;
      }
      .timeline-dot {
        margin-top: 3px;
      }
      .timeline-card {
        grid-column: 2;
        grid-row: 2;
        padding: 10px;
      }
      .timeline-actions {
        grid-column: 3;
        grid-row: 2;
      }
    }
  `,
})
export class SavedViewRenderer {
  readonly type = input.required<SavedCollectionViewType>();
  readonly config = input.required<SavedCollectionViewConfig>();
  readonly fields = input.required<Field[]>();
  readonly items = input.required<TrackerRecord[]>();
  readonly references = input<Record<string, RecordReference>>({});
  readonly calendarMonth = input.required<Date>();
  readonly loading = input(false);
  readonly loadError = input<string | null>(null);
  readonly hasMore = input(false);
  readonly loadingMore = input(false);
  readonly loadMoreError = input<string | null>(null);
  readonly timelineSortLabel = input<string | null>(null);
  readonly collectionId = input.required<string>();
  readonly canEdit = input(false);
  readonly open = output<TrackerRecord>();
  readonly edit = output<TrackerRecord>();
  readonly share = output<TrackerRecord>();
  readonly delete = output<TrackerRecord>();
  readonly moveRecord = output<{ record: TrackerRecord; value: unknown }>();
  readonly calendarMonthChange = output<Date>();
  readonly retry = output<void>();
  readonly createOnDate = output<Date>();
  readonly loadMore = output<void>();

  private readonly timelineScroller =
    viewChild<ElementRef<HTMLElement>>("timelineScroller");
  private readonly timelineSentinel =
    viewChild<ElementRef<HTMLElement>>("timelineSentinel");

  protected readonly weekDays = [
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
    "Sat",
    "Sun",
  ];
  protected readonly draggedRecordId = signal<string | null>(null);
  protected readonly dropTargetLabel = signal<string | null>(null);
  private suppressDraggedClick = false;

  constructor() {
    effect((onCleanup) => {
      const root = this.timelineScroller()?.nativeElement;
      const target = this.timelineSentinel()?.nativeElement;
      const canLoad = this.hasMore();
      const isLoading = this.loading() || this.loadingMore();
      const hasError = !!this.loadMoreError();
      if (
        !root ||
        !target ||
        !canLoad ||
        isLoading ||
        hasError ||
        typeof IntersectionObserver === "undefined"
      )
        return;

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting))
            this.loadMore.emit();
        },
        { root, rootMargin: "240px 0px" },
      );
      observer.observe(target);
      onCleanup(() => observer.disconnect());
    });
  }

  protected readonly titleField = computed(
    () =>
      this.fields().find((field) => field.isTitle) ??
      this.fields().find((field) => field.showInList),
  );
  protected readonly galleryFields = computed(() => {
    const ids = this.config().cardFieldIds ?? [];
    return (
      ids.length
        ? this.fields().filter((field) => ids.includes(field.id))
        : this.fields().filter((field) => field.showInList)
    )
      .filter((field) => field.id !== this.titleField()?.id)
      .slice(0, 12);
  });
  protected readonly galleryCoverField = computed(() =>
    this.fields().find(
      (field) => field.id === this.config().galleryCoverFieldId,
    ),
  );
  protected readonly groupingField = computed(() =>
    this.fields().find((field) => field.id === this.config().groupByFieldId),
  );
  protected readonly calendarDateField = computed(() =>
    this.fields().find((field) => field.id === this.config().dateFieldId),
  );
  protected readonly timelineDateField = computed(() =>
    this.fields().find((field) => field.id === this.config().dateFieldId),
  );
  protected readonly canAddCalendarEntry = computed(() => {
    const field = this.calendarDateField();
    return (
      this.canEdit() &&
      (field?.type === "date" || field?.type === "dateTime")
    );
  });
  protected readonly calendarHighlightField = computed(() =>
    this.fields().find(
      (field) => field.id === this.config().calendarHighlightFieldId,
    ),
  );
  protected readonly calendarTitleField = computed(() =>
    this.fields().find(
      (field) => field.id === this.config().calendarTitleFieldId,
    ),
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
      .filter(
        (field) =>
          ids.has(field.id) &&
          field.id !== this.titleField()?.id &&
          field.id !== this.calendarTitleField()?.id &&
          field.id !== this.calendarDateField()?.id,
      )
      .slice(0, 3);
  });
  protected readonly supportingFields = computed(() =>
    this.fields()
      .filter(
        (field) =>
          field.showInList &&
          field.id !== this.titleField()?.id &&
          field.id !== this.groupingField()?.id,
      )
      .slice(0, 3),
  );
  protected readonly groups = computed(() => {
    const field = this.groupingField();
    if (!field) return [];
    const labels =
      field.type === "boolean" ? ["Yes", "No"] : (field.config.options ?? []);
    const grouped = new Map(
      labels.map((label) => [label, [] as TrackerRecord[]]),
    );
    const empty: TrackerRecord[] = [];
    for (const record of this.items()) {
      const value = record.values[field.key];
      const label =
        field.type === "boolean"
          ? value === true
            ? "Yes"
            : value === false
              ? "No"
              : ""
          : value == null
            ? ""
            : String(value);
      if (!label) empty.push(record);
      else {
        if (!grouped.has(label)) grouped.set(label, []);
        grouped.get(label)!.push(record);
      }
    }
    const result: {
      label: string;
      value: unknown;
      records: TrackerRecord[];
    }[] = [...grouped].map(([label, records]) => ({
      label,
      value: field.type === "boolean" ? label === "Yes" : label,
      records,
    }));
    if (empty.length)
      result.push({ label: "No value", value: null, records: empty });
    return result;
  });
  protected readonly monthValue = computed(() => this.calendarMonth());
  protected readonly calendarDays = computed(() => {
    const month = this.calendarMonth();
    const start = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (start.getDay() + 6) % 7;
    const first = new Date(start.getFullYear(), start.getMonth(), 1 - offset);
    const dayCount = new Date(
      month.getFullYear(),
      month.getMonth() + 1,
      0,
    ).getDate();
    const visibleDayCount = Math.ceil((offset + dayCount) / 7) * 7;
    return Array.from({ length: visibleDayCount }, (_, index) => {
      const date = new Date(
        first.getFullYear(),
        first.getMonth(),
        first.getDate() + index,
      );
      return {
        date,
        key: this.dateKey(date),
        inMonth: date.getMonth() === month.getMonth(),
      };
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
    const field = this.timelineDateField();
    if (!field) return [];
    return this.items().filter((record) => {
      const value = record.values[field.key];
      if (typeof value !== "string" || !value) return false;
      return !Number.isNaN(
        this.calendarDate(value, field.type === "date").getTime(),
      );
    });
  });

  protected recordsForDay(key: string): TrackerRecord[] {
    return this.calendarRecords().get(key) ?? [];
  }
  protected galleryCoverUrl(record: TrackerRecord): string | null {
    const field = this.galleryCoverField();
    return field ? safeHttpUrl(record.values[field.key]) : null;
  }
  protected allowGroupDrop(event: DragEvent, label: string): void {
    if (!this.canEdit()) return;
    event.preventDefault();
    this.dropTargetLabel.set(label);
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
  }
  protected leaveGroupDrop(label: string): void {
    if (this.dropTargetLabel() === label) this.dropTargetLabel.set(null);
  }
  protected startDragging(event: DragEvent, record: TrackerRecord): void {
    if (!this.canEdit()) return;
    this.suppressDraggedClick = true;
    this.draggedRecordId.set(record.id);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", record.id);
    }
  }
  protected endDragging(): void {
    this.draggedRecordId.set(null);
    this.dropTargetLabel.set(null);
    setTimeout(() => {
      this.suppressDraggedClick = false;
    });
  }
  protected openKanbanRecord(record: TrackerRecord): void {
    if (this.suppressDraggedClick) {
      this.suppressDraggedClick = false;
      return;
    }
    this.open.emit(record);
  }
  protected dropOnGroup(
    event: DragEvent,
    group: { label: string; value: unknown; records: TrackerRecord[] },
  ): void {
    event.preventDefault();
    this.dropTargetLabel.set(null);
    const recordId =
      event.dataTransfer?.getData("text/plain") || this.draggedRecordId();
    const record = this.items().find((item) => item.id === recordId);
    if (record) this.moveToGroup(record, group);
  }
  protected moveToGroup(
    record: TrackerRecord,
    group: { label: string; value: unknown; records: TrackerRecord[] },
  ): void {
    const field = this.groupingField();
    if (!this.canEdit() || !field || record.values[field.key] === group.value)
      return;
    this.moveRecord.emit({ record, value: group.value });
  }
  protected calendarEventClass(record: TrackerRecord): string {
    const field = this.calendarHighlightField();
    if (!field) return "calendar-event";
    const value = record.values[field.key];
    if (field.type === "boolean") {
      return `calendar-event ${value === true ? "highlight-yes" : value === false ? "highlight-no" : "highlight-empty"}`;
    }
    if (typeof value !== "string" || !value)
      return "calendar-event highlight-empty";
    return `calendar-event highlight-choice-${this.choiceColorIndex(value)}`;
  }
  protected calendarEventLabel(record: TrackerRecord): string {
    const field = this.calendarHighlightField();
    const titleField = this.calendarTitleField();
    const title = titleField
      ? this.calendarTitleText(record, titleField)
      : this.titleOf(record);
    if (!field) return title;
    const value = record.values[field.key];
    const label =
      field.type === "boolean"
        ? value === true
          ? "Yes"
          : value === false
            ? "No"
            : "No value"
        : value == null || value === ""
          ? "No value"
          : String(value);
    return `${title}, ${field.name}: ${label}`;
  }
  protected hasCalendarTitle(record: TrackerRecord): boolean {
    const field = this.calendarTitleField();
    if (!field) return false;
    const value = record.values[field.key];
    return (
      value !== null &&
      value !== undefined &&
      value !== "" &&
      (!Array.isArray(value) || value.length > 0)
    );
  }
  private calendarTitleText(record: TrackerRecord, field: Field): string {
    const value = record.values[field.key];
    if (field.type === "reference" && typeof value === "string")
      return this.references()[value]?.label ?? "Untitled record";
    if (field.type === "multiReference" && Array.isArray(value)) {
      const labels = value
        .map((id) =>
          typeof id === "string" ? this.references()[id]?.label : null,
        )
        .filter((label): label is string => !!label);
      return labels.join(", ") || "Untitled record";
    }
    if (value === null || value === undefined || value === "")
      return "Untitled record";
    if (Array.isArray(value))
      return value.map(String).join(", ") || "Untitled record";
    if (typeof value === "boolean") return value ? "Yes" : "No";
    return String(value);
  }
  protected shiftMonth(amount: number): void {
    const current = this.calendarMonth();
    this.calendarMonthChange.emit(
      new Date(current.getFullYear(), current.getMonth() + amount, 1),
    );
  }
  protected selectMonth(value: Date | null): void {
    if (!value || Number.isNaN(value.getTime())) return;
    this.calendarMonthChange.emit(
      new Date(value.getFullYear(), value.getMonth(), 1),
    );
  }
  protected goToCurrentMonth(): void {
    const today = new Date();
    this.calendarMonthChange.emit(
      new Date(today.getFullYear(), today.getMonth(), 1),
    );
  }
  protected hasMonthEvents(): boolean {
    return this.calendarDays().some(
      (day) => day.inMonth && this.recordsForDay(day.key).length > 0,
    );
  }
  protected dateLabel(record: TrackerRecord): string {
    const field = this.fields().find(
      (item) => item.id === this.config().dateFieldId,
    );
    const value = field ? record.values[field.key] : null;
    if (typeof value !== "string") return "No date";
    return field?.type === "dateTime"
      ? formatDateTime(value)
      : formatDate(value);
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
    for (const character of value)
      hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
    return hash % 5;
  }

  private calendarDate(value: string, dateOnly: boolean): Date {
    if (dateOnly) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
      if (match)
        return new Date(
          Number(match[1]),
          Number(match[2]) - 1,
          Number(match[3]),
        );
    }
    return new Date(value);
  }
}
