import {
  Component,
  computed,
  input,
  output,
  signal,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzCheckboxModule } from "ng-zorro-antd/checkbox";
import { NzDatePickerModule } from "ng-zorro-antd/date-picker";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzInputModule } from "ng-zorro-antd/input";
import { NzSelectModule } from "ng-zorro-antd/select";
import { NzTooltipDirective } from "ng-zorro-antd/tooltip";

import {
  ChecklistDocument,
  ChecklistFilterMode,
  ChecklistGroup,
  ChecklistItem,
  addGroup,
  addItemToGroup,
  computeChecklistProgress,
  computeGroupProgress,
  countUncheckedBefore,
  filterGroupItems,
  findFirstUnchecked,
  markUpToItem,
  parseChecklist,
  removeGroup,
  removeItem,
  toggleGroup,
  toggleItem,
  updateItem,
} from "../core/checklist.utils";
import { formatDate, parseIsoDate, toIsoDate } from "../core/format";
import { RatingInput } from "./rating-input";

@Component({
  selector: "app-checklist-editor",
  imports: [
    FormsModule,
    NzButtonModule,
    NzCheckboxModule,
    NzDatePickerModule,
    NzIconModule,
    NzInputModule,
    NzSelectModule,
    NzTooltipDirective,
    RatingInput,
  ],
  template: `
    <div class="cl-root">
      <!-- ================= TOP SUMMARY BAR ================= -->
      <div class="cl-summary">
        <div class="cl-summary-top">
          <div class="cl-stats">
            <span class="cl-count tabular-nums">
              {{ progress().checked }}<span class="cl-slash">/</span>{{ progress().total }}
            </span>
            <span class="cl-percent tabular-nums">{{ progress().percent }}%</span>
            @if (progress().groupCount > 0) {
              <span class="cl-meta-dot" aria-hidden="true">·</span>
              <span class="cl-meta">
                {{ progress().groupCount }}
                {{ progress().groupCount === 1 ? groupLabelLower() : groupLabelPluralLower() }}
              </span>
            }
          </div>

          <div class="cl-actions">
            @if (progress().total > 0) {
              <nz-select
                class="cl-filter"
                nzSize="small"
                [ngModel]="filter()"
                (ngModelChange)="filter.set($event)"
                [attr.aria-label]="'Filter ' + itemLabelPluralLower()"
              >
                <nz-option nzValue="all" nzLabel="All" />
                <nz-option nzValue="unchecked" nzLabel="Remaining" />
                <nz-option nzValue="checked" [nzLabel]="doneLabelText()" />
              </nz-select>
            }

            @if (!readonly()) {
              <button
                nz-button
                nzType="primary"
                nzSize="small"
                type="button"
                class="rounded-lg!"
                (click)="toggleAddGroup()"
              >
                <nz-icon [nzType]="showAddGroup() ? 'close' : 'plus'" />
                <span>{{ showAddGroup() ? "Cancel" : "Add " + groupLabelLower() }}</span>
              </button>
            }
          </div>
        </div>

        @if (progress().total > 0) {
          <div
            class="cl-track"
            role="progressbar"
            [attr.aria-valuenow]="progress().percent"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div
              class="cl-fill"
              [style.width.%]="progress().percent"
            ></div>
          </div>
        }

        <!-- Next Unwatched Strip -->
        @if (nextUnwatched(); as next) {
          <div class="cl-next">
            <div class="cl-next-copy">
              <span class="cl-next-label">Next up</span>
              <span class="cl-next-title">
                {{ next.group.title }} · {{ next.item.title }}
              </span>
            </div>
            @if (!readonly()) {
              <button
                nz-button
                nzType="default"
                nzSize="small"
                type="button"
                class="cl-next-btn rounded-lg!"
                [disabled]="disabled()"
                (click)="onToggleItem(next.group.id, next.item.id, true)"
              >
                <nz-icon nzType="check" />
                <span>{{ doneLabelText() }}</span>
              </button>
            }
          </div>
        }

        <!-- Add Group Inline Panel -->
        @if (showAddGroup() && !readonly()) {
          <div class="cl-add-panel">
            <div class="cl-add-fields">
              <label class="cl-field">
                <span>{{ groupLabelText() }} name</span>
                <input
                  nz-input
                  type="text"
                  [placeholder]="groupLabelText() + ' 1'"
                  [ngModel]="newGroupTitle()"
                  (ngModelChange)="newGroupTitle.set($event)"
                />
              </label>
              <label class="cl-field">
                <span>{{ itemLabelPluralText() }}</span>
                <input
                  nz-input
                  type="number"
                  min="1"
                  max="500"
                  [ngModel]="newGroupCount()"
                  (ngModelChange)="newGroupCount.set($event)"
                />
              </label>
            </div>
            <div class="cl-add-footer">
              <button
                nz-button
                nzType="default"
                nzSize="small"
                type="button"
                (click)="showAddGroup.set(false)"
              >
                Cancel
              </button>
              <button
                nz-button
                nzType="primary"
                nzSize="small"
                type="button"
                (click)="onAddGroup()"
              >
                Add {{ groupLabelLower() }}
              </button>
            </div>
          </div>
        }
      </div>

      <!-- ================= EMPTY STATE ================= -->
      @if (doc().groups.length === 0) {
        <div class="cl-empty">
          <p class="m-0 text-sm text-text-muted">
            No {{ groupLabelPluralLower() }} or {{ itemLabelPluralLower() }} yet.
          </p>
          @if (!readonly()) {
            <button
              nz-button
              nzType="default"
              nzSize="small"
              type="button"
              class="mt-2.5 rounded-lg!"
              (click)="toggleAddGroup()"
            >
              <nz-icon nzType="plus" />
              <span>Add {{ groupLabelText() }} 1</span>
            </button>
          }
        </div>
      } @else {
        <!-- ================= SEASON ACCORDIONS ================= -->
        <div class="cl-groups">
          @for (group of doc().groups; track group.id) {
            @let gp = groupProgress(group);
            @let filteredItems = visibleItems(group);
            <div class="cl-group" [class.is-open]="isExpanded(group.id)">
              <div class="cl-group-head">
                @if (!readonly()) {
                  <label
                    nz-checkbox
                    class="cl-group-check"
                    [ngModel]="gp.total > 0 && gp.checked === gp.total"
                    [nzIndeterminate]="gp.checked > 0 && gp.checked < gp.total"
                    [nzDisabled]="disabled() || gp.total === 0"
                    (ngModelChange)="onToggleGroup(group.id, $event)"
                    [attr.aria-label]="'Toggle all in ' + group.title"
                  ></label>
                }

                <button
                  type="button"
                  class="cl-group-toggle"
                  [attr.aria-expanded]="isExpanded(group.id)"
                  (click)="toggleExpand(group.id)"
                >
                  <nz-icon
                    [nzType]="isExpanded(group.id) ? 'down' : 'right'"
                    class="cl-chevron"
                    aria-hidden="true"
                  />
                  <span class="cl-group-title">{{ group.title }}</span>

                  <span class="cl-group-right">
                    <span class="cl-group-track" aria-hidden="true">
                      <span
                        class="cl-group-fill"
                        [style.width.%]="gp.percent"
                      ></span>
                    </span>
                    <span class="cl-group-count tabular-nums">
                      {{ gp.checked }}/{{ gp.total }}
                    </span>
                  </span>
                </button>

                @if (!readonly()) {
                  <div class="cl-group-tools">
                    <button
                      nz-button
                      nzType="text"
                      nzSize="small"
                      type="button"
                      [disabled]="disabled()"
                      (click)="onAddItem(group.id)"
                      [attr.aria-label]="'Add item to ' + group.title"
                      title="Add item"
                    >
                      <nz-icon nzType="plus" />
                    </button>
                    <button
                      nz-button
                      nzType="text"
                      nzDanger
                      nzSize="small"
                      type="button"
                      [disabled]="disabled()"
                      (click)="onRemoveGroup(group.id)"
                      [attr.aria-label]="'Remove ' + group.title"
                      title="Remove group"
                    >
                      <nz-icon nzType="delete" />
                    </button>
                  </div>
                }
              </div>

              @if (isExpanded(group.id)) {
                @if (pendingBulk(); as bulk) {
                  @if (bulk.groupId === group.id) {
                    <div class="cl-bulk-bar" role="status">
                      <span class="cl-bulk-text">
                        {{ bulk.count }} earlier
                        {{ bulk.count === 1 ? "item is" : "items are" }}
                        remaining
                      </span>
                      <div class="cl-bulk-actions">
                        <button
                          nz-button
                          nzType="primary"
                          nzSize="small"
                          type="button"
                          class="rounded-lg!"
                          [disabled]="disabled()"
                          (click)="confirmMarkUpTo(bulk.groupId, bulk.itemId)"
                        >
                          Mark up to {{ bulk.title }}
                        </button>
                        <button
                          nz-button
                          nzType="text"
                          nzSize="small"
                          type="button"
                          (click)="pendingBulk.set(null)"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  }
                }
                @if (filteredItems.length === 0) {
                  <div class="cl-empty-filter">
                    No {{ filter() === "checked" ? "completed" : "remaining" }} items.
                  </div>
                } @else {
                  <ul class="cl-items">
                    @for (item of filteredItems; track item.id) {
                      <li
                        class="cl-item"
                        [class.is-checked]="item.checked"
                        [class.is-editing]="editingKey() === group.id + ':' + item.id"
                      >
                        @if (editingKey() === group.id + ':' + item.id) {
                          <div class="cl-editor">
                            <div class="cl-editor-top">
                              <label
                                nz-checkbox
                                [ngModel]="editChecked()"
                                (ngModelChange)="editChecked.set($event)"
                              >
                                Done
                              </label>
                              <button
                                nz-button
                                nzType="text"
                                nzDanger
                                nzSize="small"
                                type="button"
                                (click)="onRemoveItem(group.id, item.id)"
                              >
                                <nz-icon nzType="delete" />
                                <span>Delete</span>
                              </button>
                            </div>

                            <label class="cl-field mb-2.5">
                              <span>Title</span>
                              <input
                                nz-input
                                type="text"
                                placeholder="Item title"
                                [ngModel]="editTitle()"
                                (ngModelChange)="editTitle.set($event)"
                              />
                            </label>

                            <div class="cl-editor-grid">
                              <div class="cl-field">
                                <span>Date</span>
                                <nz-date-picker
                                  class="w-full"
                                  [ngModel]="editWatchedDate()"
                                  (ngModelChange)="editWatchedDate.set($event)"
                                  nzPlaceHolder="Select date"
                                  nzAllowClear
                                />
                              </div>
                              <div class="cl-field">
                                <span>Rating</span>
                                <div class="cl-rating-wrap">
                                  <app-rating-input
                                    [value]="editRating()"
                                    (valueChange)="editRating.set($event)"
                                  />
                                </div>
                              </div>
                            </div>

                            <label class="cl-field mt-2.5">
                              <span>Notes</span>
                              <textarea
                                nz-input
                                rows="2"
                                placeholder="Optional notes…"
                                [ngModel]="editNotes()"
                                (ngModelChange)="editNotes.set($event)"
                              ></textarea>
                            </label>

                            <div class="cl-editor-footer">
                              <button
                                nz-button
                                nzType="default"
                                nzSize="small"
                                type="button"
                                (click)="cancelEdit()"
                              >
                                Cancel
                              </button>
                              <button
                                nz-button
                                nzType="primary"
                                nzSize="small"
                                type="button"
                                (click)="saveEdit(group.id, item.id)"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        } @else {
                          <div class="cl-item-row">
                            <label
                              nz-checkbox
                              [ngModel]="item.checked"
                              [nzDisabled]="readonly() || disabled()"
                              (ngModelChange)="onToggleItem(group.id, item.id, $event)"
                              [attr.aria-label]="item.title"
                            ></label>

                            <div class="cl-item-body">
                              <span class="cl-item-title">{{ item.title }}</span>

                              @if (item.watchedDate || item.rating || item.notes) {
                                <div class="cl-item-chips">
                                  @if (item.watchedDate) {
                                    <span class="cl-chip">
                                      <nz-icon nzType="calendar" aria-hidden="true" />
                                      {{ formatDate(item.watchedDate) }}
                                    </span>
                                  }
                                  @if (item.rating) {
                                    <span class="cl-chip cl-chip-rating tabular-nums">
                                      ★ {{ item.rating }}
                                    </span>
                                  }
                                  @if (item.notes) {
                                    <span class="cl-chip cl-chip-note" [title]="item.notes">
                                      <nz-icon nzType="file-text" aria-hidden="true" />
                                      {{ item.notes }}
                                    </span>
                                  }
                                </div>
                              }
                            </div>

                            @if (!readonly()) {
                              <div class="cl-item-tools">
                                @if (uncheckedBeforeCount(group.id, item.id) > 0) {
                                  <button
                                    nz-button
                                    nzType="text"
                                    nzSize="small"
                                    type="button"
                                    class="cl-edit-btn"
                                    [disabled]="disabled()"
                                    (click)="confirmMarkUpTo(group.id, item.id)"
                                    nz-tooltip
                                    nzTooltipTitle="Check up to here"
                                    [attr.aria-label]="'Mark all items up to ' + item.title + ' done'"
                                  >
                                    <nz-icon nzType="vertical-align-top" />
                                  </button>
                                }
                                <button
                                  nz-button
                                  nzType="text"
                                  nzSize="small"
                                  type="button"
                                  class="cl-edit-btn"
                                  [disabled]="disabled()"
                                  (click)="startEdit(group.id, item)"
                                  [attr.aria-label]="'Edit ' + item.title"
                                >
                                  <nz-icon nzType="edit" />
                                </button>
                              </div>
                            }
                          </div>
                        }
                      </li>
                    }
                  </ul>
                }
              }
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .cl-root {
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
    }

    /* ---------------- Summary Card ---------------- */
    .cl-summary {
      padding: 14px 16px;
      border-radius: 12px;
      border: 1px solid var(--app-outline-variant);
      background: var(--app-surface-container-low);
    }

    .cl-summary-top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 10px;
    }

    .cl-stats {
      display: flex;
      align-items: baseline;
      gap: 6px;
      min-width: 0;
    }

    .cl-count {
      font-size: 1.05rem;
      font-weight: 700;
      color: var(--app-text);
    }

    .cl-slash {
      margin: 0 2px;
      color: var(--app-text-muted);
      font-weight: 500;
    }

    .cl-percent {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--app-primary);
    }

    .cl-meta-dot,
    .cl-meta {
      font-size: 0.8125rem;
      color: var(--app-text-muted);
    }

    .cl-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .cl-filter {
      width: 116px;
    }

    .cl-track {
      width: 100%;
      height: 7px;
      border-radius: 999px;
      background: var(--app-surface-container-high);
      overflow: hidden;
    }

    .cl-fill {
      height: 100%;
      border-radius: 999px;
      background: var(--app-primary);
      transition: width 220ms ease;
    }

    /* ---------------- Next Up Strip ---------------- */
    .cl-next {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-top: 12px;
      padding: 10px 12px;
      border-radius: 10px;
      background: color-mix(in srgb, var(--app-primary-container) 45%, var(--app-surface));
      border: 1px solid color-mix(in srgb, var(--app-primary) 20%, var(--app-outline-variant));
    }

    .cl-next-copy {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 0;
      flex: 1;
    }

    .cl-next-label {
      font-size: 0.6875rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--app-primary);
    }

    .cl-next-title {
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--app-text);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* ---------------- Add Season Panel ---------------- */
    .cl-add-panel {
      margin-top: 12px;
      padding: 12px;
      border-radius: 10px;
      background: var(--app-surface-container);
      border: 1px solid var(--app-outline-variant);
    }

    .cl-add-fields {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(90px, 1fr);
      gap: 10px;
    }

    .cl-add-footer {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 10px;
    }

    .cl-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--app-text-muted);
    }

    /* ---------------- Empty State ---------------- */
    .cl-empty {
      padding: 24px 16px;
      text-align: center;
      border-radius: 12px;
      border: 1px dashed var(--app-outline);
      background: var(--app-surface-container-low);
    }

    /* ---------------- Season Accordions ---------------- */
    .cl-groups {
      display: flex;
      flex-direction: column;
      border-radius: 12px;
      border: 1px solid var(--app-outline-variant);
      background: var(--app-surface-container-low);
      overflow: hidden;
    }

    .cl-group + .cl-group {
      border-top: 1px solid var(--app-outline-variant);
    }

    .cl-group-head {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 48px;
      padding: 8px 10px 8px 14px;
      transition: background-color 140ms ease;
    }

    .cl-group-head:hover {
      background: color-mix(in srgb, var(--app-surface-container) 55%, transparent);
    }

    .cl-group-toggle {
      display: flex;
      align-items: center;
      gap: 9px;
      flex: 1;
      min-width: 0;
      border: 0;
      background: transparent;
      padding: 4px 2px;
      text-align: left;
      cursor: pointer;
      border-radius: 6px;
    }

    .cl-group-toggle:focus-visible {
      outline: 2px solid var(--app-primary);
      outline-offset: 2px;
    }

    .cl-chevron {
      font-size: 11px;
      color: var(--app-text-muted);
      flex: none;
    }

    .cl-group-title {
      font-size: 0.9rem;
      font-weight: 650;
      color: var(--app-text);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      flex: 1;
      min-width: 0;
    }

    .cl-group-right {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex: none;
    }

    .cl-group-track {
      width: 56px;
      height: 5px;
      border-radius: 999px;
      background: var(--app-surface-container-high);
      overflow: hidden;
    }

    .cl-group-fill {
      display: block;
      height: 100%;
      border-radius: 999px;
      background: var(--app-primary);
      transition: width 200ms ease;
    }

    .cl-group-count {
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--app-text-muted);
      min-width: 38px;
      text-align: right;
    }

    .cl-group-tools {
      display: flex;
      align-items: center;
      gap: 2px;
      flex: none;
    }

    /* ---------------- Episode Rows ---------------- */
    .cl-empty-filter {
      padding: 12px 16px 14px 44px;
      border-top: 1px solid var(--app-outline-variant);
      font-size: 0.8rem;
      color: var(--app-text-muted);
    }

    .cl-items {
      list-style: none;
      margin: 0;
      padding: 0;
      border-top: 1px solid var(--app-outline-variant);
      background: var(--app-surface);
    }

    .cl-item + .cl-item {
      border-top: 1px solid var(--app-outline-variant);
    }

    .cl-item-row {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 9px 10px 9px 36px;
      transition: background-color 120ms ease;
    }

    .cl-item-row:hover {
      background: color-mix(in srgb, var(--app-surface-container) 45%, transparent);
    }

    .cl-item-body {
      min-width: 0;
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .cl-item-title {
      font-size: 0.875rem;
      line-height: 1.4;
      color: var(--app-text);
      overflow-wrap: anywhere;
    }

    .cl-item.is-checked .cl-item-title {
      text-decoration: line-through;
      color: var(--app-text-muted);
    }

    .cl-item-chips {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }

    .cl-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 1px 7px;
      border-radius: 999px;
      background: var(--app-surface-container);
      color: var(--app-text-muted);
      font-size: 0.72rem;
      font-weight: 500;
      max-width: 240px;
    }

    .cl-chip-note {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .cl-item-tools {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      flex: none;
    }

    .cl-bulk-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 14px 8px 36px;
      border-top: 1px solid var(--app-outline-variant);
      background: color-mix(in srgb, var(--app-primary-container) 42%, var(--app-surface));
    }

    .cl-bulk-text {
      font-size: 0.78rem;
      font-weight: 500;
      color: var(--app-text);
    }

    .cl-bulk-actions {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .cl-edit-btn {
      opacity: 0.6;
      flex: none;
    }

    .cl-item-row:hover .cl-edit-btn,
    .cl-edit-btn:focus-visible {
      opacity: 1;
    }

    /* ---------------- Inline Episode Editor ---------------- */
    .cl-editor {
      padding: 12px 14px 12px 36px;
      background: var(--app-surface-container);
    }

    .cl-editor-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
    }

    .cl-editor-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .cl-rating-wrap {
      min-height: 32px;
      display: flex;
      align-items: center;
    }

    .cl-editor-footer {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 10px;
    }

    @media (max-width: 560px) {
      .cl-root {
        gap: 8px;
      }

      .cl-summary {
        padding: 10px 10px;
        border-radius: 10px;
      }

      .cl-next {
        margin-top: 8px;
        padding: 8px 10px;
      }

      .cl-groups {
        border-radius: 10px;
      }

      .cl-group-head {
        min-height: 44px;
        padding: 6px 8px 6px 10px;
        gap: 6px;
      }

      .cl-group-track {
        display: none;
      }

      .cl-item-row {
        padding: 8px 8px 8px 12px;
      }

      .cl-bulk-bar {
        padding: 8px 10px 8px 12px;
      }

      .cl-editor {
        padding: 10px;
      }

      .cl-editor-grid,
      .cl-add-fields {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class ChecklistEditor {
  readonly value = input<unknown>(null);
  readonly readonly = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly groupLabel = input<string | null | undefined>(null);
  readonly itemLabel = input<string | null | undefined>(null);
  readonly doneLabel = input<string | null | undefined>(null);

  readonly valueChange = output<ChecklistDocument | null>();

  protected readonly formatDate = formatDate;

  protected readonly groupLabelText = computed(() => this.groupLabel()?.trim() || "Group");
  protected readonly groupLabelLower = computed(() => this.groupLabelText().toLowerCase());
  protected readonly groupLabelPluralLower = computed(() => `${this.groupLabelLower()}s`);
  protected readonly itemLabelText = computed(() => this.itemLabel()?.trim() || "Item");
  protected readonly itemLabelPluralText = computed(() => `${this.itemLabelText()}s`);
  protected readonly itemLabelPluralLower = computed(() => this.itemLabelPluralText().toLowerCase());
  protected readonly doneLabelText = computed(() => this.doneLabel()?.trim() || "Done");

  protected readonly doc = computed(() => parseChecklist(this.value()));
  protected readonly progress = computed(() => computeChecklistProgress(this.doc()));
  protected readonly nextUnwatched = computed(() => findFirstUnchecked(this.doc()));

  protected readonly filter = signal<ChecklistFilterMode>("all");
  protected readonly showAddGroup = signal(false);
  protected readonly newGroupTitle = signal("Group 1");
  protected readonly newGroupCount = signal(12);
  protected readonly pendingBulk = signal<{
    groupId: string;
    itemId: string;
    title: string;
    count: number;
  } | null>(null);

  /** Tracks explicitly toggled seasons; by default only the first season with an unchecked item is expanded. */
  private readonly expandedOverrides = signal<Map<string, boolean>>(new Map());

  protected readonly editingKey = signal<string | null>(null);
  protected readonly editTitle = signal("");
  protected readonly editChecked = signal(false);
  protected readonly editWatchedDate = signal<Date | null>(null);
  protected readonly editRating = signal<number | null>(null);
  protected readonly editNotes = signal("");

  protected groupProgress(group: ChecklistGroup) {
    return computeGroupProgress(group);
  }

  protected visibleItems(group: ChecklistGroup): ChecklistItem[] {
    return filterGroupItems(group.items, this.filter());
  }

  protected isExpanded(groupId: string): boolean {
    const overrides = this.expandedOverrides();
    if (overrides.has(groupId)) return overrides.get(groupId)!;

    // When filtering, expand all matching seasons so results are immediately visible
    if (this.filter() !== "all") return true;

    const groups = this.doc().groups;
    if (groups.length === 1) return true;
    const nextGroupId = this.nextUnwatched()?.group.id;
    if (nextGroupId) return groupId === nextGroupId;
    return groups[0]?.id === groupId;
  }

  protected toggleExpand(groupId: string): void {
    const currentlyOpen = this.isExpanded(groupId);
    this.expandedOverrides.update((prev) => {
      const next = new Map(prev);
      next.set(groupId, !currentlyOpen);
      return next;
    });
  }

  protected toggleAddGroup(): void {
    const opening = !this.showAddGroup();
    if (opening) {
      this.newGroupTitle.set(`${this.groupLabelText()} ${this.doc().groups.length + 1}`);
      this.newGroupCount.set(12);
    }
    this.showAddGroup.set(opening);
  }

  protected onAddGroup(): void {
    const next = addGroup(
      this.doc(),
      this.newGroupTitle(),
      Number(this.newGroupCount()) || 1,
      this.itemLabelText(),
    );
    const createdGroup = next.groups[next.groups.length - 1];
    if (createdGroup) {
      this.expandedOverrides.update((prev) => {
        const map = new Map(prev);
        map.set(createdGroup.id, true);
        return map;
      });
    }
    this.showAddGroup.set(false);
    this.emit(next);
  }

  protected onAddItem(groupId: string): void {
    this.expandedOverrides.update((prev) => {
      const next = new Map(prev);
      next.set(groupId, true);
      return next;
    });
    this.emit(addItemToGroup(this.doc(), groupId, undefined, this.itemLabelText()));
  }

  protected uncheckedBeforeCount(groupId: string, itemId: string): number {
    return countUncheckedBefore(this.doc(), groupId, itemId);
  }

  protected onToggleItem(
    groupId: string,
    itemId: string,
    checked: boolean,
  ): void {
    const currentDoc = this.doc();
    if (checked) {
      const earlierCount = countUncheckedBefore(currentDoc, groupId, itemId);
      if (earlierCount > 0) {
        const group = currentDoc.groups.find((g) => g.id === groupId);
        const item = group?.items.find((i) => i.id === itemId);
        this.pendingBulk.set({
          groupId,
          itemId,
          title: item?.title ?? "here",
          count: earlierCount,
        });
      } else {
        this.pendingBulk.set(null);
      }
    } else if (this.pendingBulk()?.itemId === itemId) {
      this.pendingBulk.set(null);
    }
    this.emit(toggleItem(currentDoc, groupId, itemId, checked));
  }

  protected confirmMarkUpTo(groupId: string, itemId: string): void {
    this.pendingBulk.set(null);
    this.emit(markUpToItem(this.doc(), groupId, itemId));
  }

  protected onToggleGroup(groupId: string, checked: boolean): void {
    this.emit(toggleGroup(this.doc(), groupId, checked));
  }

  protected onRemoveGroup(groupId: string): void {
    this.emit(removeGroup(this.doc(), groupId));
  }

  protected onRemoveItem(groupId: string, itemId: string): void {
    this.editingKey.set(null);
    this.emit(removeItem(this.doc(), groupId, itemId));
  }

  protected startEdit(groupId: string, item: ChecklistItem): void {
    this.editingKey.set(`${groupId}:${item.id}`);
    this.editTitle.set(item.title);
    this.editChecked.set(item.checked);
    this.editWatchedDate.set(item.watchedDate ? parseIsoDate(item.watchedDate) : null);
    this.editRating.set(item.rating ?? null);
    this.editNotes.set(item.notes ?? "");
  }

  protected cancelEdit(): void {
    this.editingKey.set(null);
  }

  protected saveEdit(groupId: string, itemId: string): void {
    const pickedDate = this.editWatchedDate();
    const next = updateItem(this.doc(), groupId, itemId, {
      title: this.editTitle(),
      checked: this.editChecked(),
      watchedDate: pickedDate ? toIsoDate(pickedDate) : null,
      rating: this.editRating(),
      notes: this.editNotes() || null,
    });
    this.editingKey.set(null);
    this.emit(next);
  }

  private emit(next: ChecklistDocument): void {
    this.valueChange.emit(next.groups.length === 0 ? null : next);
  }
}
