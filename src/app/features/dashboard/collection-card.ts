import { Component, computed, input } from "@angular/core";
import { RouterLink } from "@angular/router";
import { NzIconModule } from "ng-zorro-antd/icon";

import { formatDateTime } from "../../core/format";
import { CollectionSummary } from "../../core/models";
import { CoverView } from "../../shared/cover-view";
import { TrackerIcon } from "../../shared/tracker-icon";

@Component({
  selector: "app-collection-card",
  imports: [RouterLink, CoverView, NzIconModule, TrackerIcon],
  template: `
    <a
      class="tracker-card group"
      [routerLink]="['/collections', collection().id]"
      [attr.aria-label]="'Open ' + collection().name"
    >
      <!-- Refined Cover Strip -->
      <div class="relative h-12 sm:h-14 w-full overflow-hidden bg-surface-container">
        <app-cover-view
          [cover]="collection().cover"
          [collectionId]="collection().id"
          class="block w-full h-full"
        />
        <div
          class="cover-fade-overlay"
          aria-hidden="true"
        ></div>
      </div>

      <!-- Tracker Icon Squircle -->
      <div class="card-icon-squircle group-hover:scale-105" aria-hidden="true">
        <app-tracker-icon [icon]="collection().icon" />
      </div>

      <!-- Card Body -->
      <div class="pt-5 sm:pt-5.5 px-3.5 sm:px-4 pb-3 sm:pb-3.5 flex flex-col justify-between flex-1 min-w-0 gap-2.5">
        <div class="min-w-0">
          <div class="flex items-center justify-between gap-2 min-w-0">
            <div class="flex items-center gap-1.5 min-w-0">
              <h3
                class="m-0 text-[15px] sm:text-base font-semibold tracking-tight text-text truncate group-hover:text-primary transition-colors"
              >
                {{ collection().name }}
              </h3>
              @if (collection().role && collection().role !== "owner") {
                <span
                  class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary-container text-on-primary-container shrink-0"
                >
                  <nz-icon
                    [nzType]="collection().role === 'editor' ? 'edit' : 'eye'"
                  />
                  <span>{{
                    collection().role === "editor" ? "Editor" : "Viewer"
                  }}</span>
                </span>
              }
            </div>

            <nz-icon
              nzType="right"
              class="text-[11px] text-text-muted opacity-0 sm:group-hover:opacity-100 -translate-x-0.5 sm:group-hover:translate-x-0 transition-all shrink-0"
            />
          </div>

          @if (collection().description || (collection().role && collection().role !== "owner" && collection().ownerDisplayName)) {
            <p class="m-0 mt-1 text-xs sm:text-[13px] text-text-muted line-clamp-2 leading-snug">
              @if (collection().role && collection().role !== "owner" && collection().ownerDisplayName) {
                <span class="text-primary font-medium"
                  >Shared by {{ collection().ownerDisplayName }}</span
                >
                @if (collection().description) {
                  <span> · </span>
                }
              }
              {{ collection().description }}
            </p>
          }
        </div>

        <!-- Card Footer: Record Count + Last Activity -->
        <div
          class="pt-2.5 border-t border-outline-variant flex items-center justify-between gap-2 text-xs text-text-muted"
        >
          <span
            class="inline-flex items-center gap-1.5 font-medium text-text tabular-nums shrink-0"
          >
            <nz-icon nzType="database" class="text-[11px] text-text-muted" />
            <span>{{ collection().recordCount }}</span>
            <span class="text-text-muted font-normal">{{
              collection().recordCount === 1 ? "record" : "records"
            }}</span>
          </span>

          <span class="truncate tabular-nums text-[11px] sm:text-xs" [title]="lastActivityFull()">
            {{ lastActivityLabel() }}
          </span>
        </div>
      </div>
    </a>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }

    .tracker-card {
      position: relative;
      display: flex;
      flex-direction: column;
      height: 100%;
      border-radius: var(--radius-xl);
      border: 1px solid var(--app-outline-variant);
      background: var(--app-surface);
      box-shadow: var(--app-shadow-xs);
      overflow: hidden;
      text-decoration: none;
      color: inherit;
      cursor: pointer;
      outline: none;
      transition:
        border-color var(--transition-fast),
        box-shadow var(--transition-fast),
        transform var(--transition-fast);
    }

    .tracker-card:hover {
      border-color: var(--app-primary);
      box-shadow: var(--app-shadow-sm);
    }

    .tracker-card:focus-visible {
      outline: 2px solid var(--app-primary);
      outline-offset: 2px;
    }

    .cover-fade-overlay {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: linear-gradient(
        to bottom,
        transparent 15%,
        color-mix(in srgb, var(--app-surface) 92%, transparent) 100%
      );
    }

    .card-icon-squircle {
      position: absolute;
      top: 22px;
      left: 14px;
      width: 38px;
      height: 38px;
      border-radius: var(--radius-lg);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.2rem;
      background: var(--app-surface);
      border: 1px solid var(--app-outline-variant);
      box-shadow: var(--app-shadow-sm);
      z-index: 10;
      user-select: none;
      transition: transform var(--transition-fast);
    }

    @media (min-width: 640px) {
      .card-icon-squircle {
        top: 26px;
        left: 16px;
        width: 40px;
        height: 40px;
        font-size: 1.25rem;
      }
    }
  `,
})
export class CollectionCard {
  readonly collection = input.required<CollectionSummary>();

  protected readonly lastActivityFull = computed(() => {
    const raw =
      this.collection().lastActivityAt ?? this.collection().updatedAt;
    return raw ? formatDateTime(raw) : "No activity yet";
  });

  protected readonly lastActivityLabel = computed(() => {
    const c = this.collection();
    if (c.lastActivityAt) return `Active ${formatDateTime(c.lastActivityAt)}`;
    if (c.updatedAt) return `Updated ${formatDateTime(c.updatedAt)}`;
    return "No activity yet";
  });
}
