import { Component, computed, input, output } from "@angular/core";
import { RouterLink } from "@angular/router";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzTooltipModule } from "ng-zorro-antd/tooltip";

import { formatDateTime, formatNumber, formatRelativeTime } from "../../core/format";
import { CollectionSummary } from "../../core/models";
import { TrackerIcon } from "../../shared/tracker-icon";

@Component({
  selector: "app-collection-card",
  imports: [RouterLink, NzButtonModule, NzIconModule, NzTooltipModule, TrackerIcon],
  template: `
    <a
      class="tracker-card group"
      [routerLink]="['/collections', collection().id]"
      [attr.aria-label]="'Open ' + collection().name"
    >
      <div class="card-top">
        <div class="card-icon" aria-hidden="true">
          <app-tracker-icon [icon]="collection().icon" />
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 min-w-0">
            <h3
              class="m-0! p-0! font-display text-[15px] leading-snug font-semibold tracking-tight text-text truncate group-hover:text-primary transition-colors"
              [title]="collection().name"
            >
              {{ collection().name }}
            </h3>
            @if (collection().role && collection().role !== "owner") {
              <span
                class="role-pill shrink-0"
                [title]="
                  collection().ownerDisplayName
                    ? 'Shared by ' + collection().ownerDisplayName
                    : 'Shared tracker'
                "
              >
                {{ collection().role === "editor" ? "Editor" : "Viewer" }}
              </span>
            }
          </div>

          @if (subtitle()) {
            <p class="m-0! mt-0.5 text-xs leading-snug text-text-muted truncate">
              {{ subtitle() }}
            </p>
          }
        </div>

        @if (collection().role !== "viewer") {
          <button
            nz-button
            nzType="text"
            nzShape="circle"
            nzSize="small"
            type="button"
            class="quick-add-btn"
            nz-tooltip
            nzTooltipTitle="Add record"
            [attr.aria-label]="'Quick add record to ' + collection().name"
            (click)="onQuickAdd($event)"
          >
            <nz-icon nzType="plus" />
          </button>
        }
      </div>

      <div class="card-footer">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="stat-item tabular-nums">
            <nz-icon nzType="database" class="text-[11px] text-text-muted" />
            <span>{{ formatCount(collection().recordCount) }}</span>
          </span>
          <span class="stat-sep" aria-hidden="true">·</span>
          <span class="text-xs text-text-muted tabular-nums">
            {{ collection().fieldCount }}
            {{ collection().fieldCount === 1 ? "field" : "fields" }}
          </span>
        </div>

        <span
          class="text-xs text-text-muted tabular-nums truncate"
          [title]="lastActivityFull()"
        >
          {{ lastActivityShort() }}
        </span>
      </div>
    </a>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }

    .tracker-card {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 16px;
      height: 100%;
      padding: 15px 16px 13px;
      border-radius: 12px;
      border: 1px solid var(--app-outline-variant);
      background: var(--app-surface);
      text-decoration: none;
      color: inherit;
      cursor: pointer;
      outline: none;
      transition:
        border-color var(--transition-fast),
        background-color var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    .tracker-card:hover {
      border-color: color-mix(in srgb, var(--app-primary) 50%, var(--app-outline));
      background: color-mix(in srgb, var(--app-surface-container) 35%, var(--app-surface));
      box-shadow: var(--app-shadow-sm);
    }

    .tracker-card:focus-visible {
      outline: 2px solid var(--app-primary);
      outline-offset: 2px;
    }

    .card-top {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }

    .card-icon {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      flex: none;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.15rem;
      background: var(--app-surface-container);
      border: 1px solid var(--app-outline-variant);
      user-select: none;
      transition: border-color var(--transition-fast);
    }

    .tracker-card:hover .card-icon {
      border-color: var(--app-outline);
    }

    .role-pill {
      display: inline-flex;
      align-items: center;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 600;
      line-height: 1.4;
      background: var(--app-primary-container);
      color: var(--app-on-primary-container);
    }

    .quick-add-btn {
      opacity: 0;
      flex: none;
      color: var(--app-text-muted) !important;
      transition: opacity var(--transition-fast), color var(--transition-fast);
    }

    .tracker-card:hover .quick-add-btn,
    .tracker-card:focus-within .quick-add-btn {
      opacity: 1;
    }

    .quick-add-btn:hover {
      color: var(--app-primary) !important;
      background: var(--app-primary-container) !important;
    }

    @media (hover: none) {
      .quick-add-btn {
        opacity: 0.7;
      }
    }

    .card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .stat-item {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 12px;
      font-weight: 600;
      color: var(--app-text);
    }

    .stat-sep {
      font-size: 12px;
      color: var(--app-outline);
    }

    @media (max-width: 639px) {
      .tracker-card {
        gap: 12px;
        padding: 13px 14px 12px;
      }

      .card-icon {
        width: 36px;
        height: 36px;
        font-size: 1.1rem;
      }
    }
  `,
})
export class CollectionCard {
  readonly collection = input.required<CollectionSummary>();
  readonly quickAdd = output<CollectionSummary>();

  protected readonly formatCount = (n: number) => formatNumber(n);

  protected readonly subtitle = computed(() => {
    const c = this.collection();
    if (c.description?.trim()) return c.description.trim();
    if (c.role && c.role !== "owner" && c.ownerDisplayName) {
      return `Shared by ${c.ownerDisplayName}`;
    }
    return null;
  });

  protected readonly lastActivityFull = computed(() => {
    const raw =
      this.collection().lastActivityAt ?? this.collection().updatedAt;
    return raw ? formatDateTime(raw) : "No activity yet";
  });

  protected readonly lastActivityShort = computed(() => {
    const raw =
      this.collection().lastActivityAt ?? this.collection().updatedAt;
    return raw ? formatRelativeTime(raw) : "New";
  });

  protected onQuickAdd(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.quickAdd.emit(this.collection());
  }
}
