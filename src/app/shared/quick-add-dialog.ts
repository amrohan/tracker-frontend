import { Component, computed, inject, signal } from "@angular/core";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzInputModule } from "ng-zorro-antd/input";
import { NZ_MODAL_DATA, NzModalRef } from "ng-zorro-antd/modal";

import { CollectionSummary } from "../core/models";
import { TrackerIcon } from "./tracker-icon";

export interface QuickAddDialogData {
  collections: CollectionSummary[];
}

@Component({
  selector: "app-quick-add-dialog",
  imports: [NzButtonModule, NzIconModule, NzInputModule, TrackerIcon],
  template: `
    <div class="dialog">
      <header class="dialog-header">
        <div class="dialog-icon" aria-hidden="true">
          <nz-icon nzType="plus" />
        </div>
        <div>
          <h2>Quick add</h2>
          <p>Choose a tracker for your new record.</p>
        </div>
      </header>

      <input
        nz-input
        type="search"
        [value]="query()"
        (input)="query.set(text($event))"
        placeholder="Find a tracker"
        aria-label="Find a tracker to add a record to"
      />

      <div class="tracker-list" role="list" aria-label="Trackers">
        @for (collection of filteredCollections(); track collection.id) {
          <button
            type="button"
            class="tracker-option"
            (click)="select(collection.id)"
          >
            <span class="tracker-icon">
              <app-tracker-icon [icon]="collection.icon" />
            </span>
            <span class="tracker-info">
              <strong>{{ collection.name }}</strong>
              <span>
                {{ collection.recordCount }}
                {{ collection.recordCount === 1 ? "record" : "records" }}
              </span>
            </span>
            <nz-icon nzType="right" class="arrow" aria-hidden="true" />
          </button>
        } @empty {
          <div class="empty">
            @if (editableCollections().length === 0) {
              You don't have any editable trackers with fields yet.
            } @else {
              No trackers match that search.
            }
          </div>
        }
      </div>
      <p class="hint">Only trackers you can edit are shown.</p>
    </div>
  `,
  styles: `
    .dialog {
      display: grid;
      gap: 14px;
      padding: 4px 0 2px;
    }

    .dialog-header {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .dialog-icon {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: var(--app-primary-container);
      color: var(--app-primary);
      font-size: 18px;
    }

    h2 {
      margin: 0;
      color: var(--app-text);
      font-size: 1.05rem;
      font-weight: 700;
    }

    .dialog-header p,
    .hint {
      margin: 3px 0 0;
      color: var(--app-text-muted);
      font-size: 0.8125rem;
    }

    .tracker-list {
      display: grid;
      gap: 4px;
      max-height: min(52dvh, 390px);
      overflow-y: auto;
      overscroll-behavior: contain;
    }

    .tracker-option {
      display: flex;
      align-items: center;
      gap: 11px;
      width: 100%;
      min-height: 58px;
      padding: 8px 10px;
      border: 1px solid transparent;
      border-radius: 12px;
      background: transparent;
      color: var(--app-text);
      text-align: left;
      cursor: pointer;
    }

    .tracker-option:hover,
    .tracker-option:focus-visible {
      border-color: var(--app-outline-variant);
      background: var(--app-surface-container);
    }

    .tracker-icon {
      display: grid;
      place-items: center;
      width: 38px;
      height: 38px;
      flex: 0 0 auto;
      border-radius: 10px;
      background: var(--app-surface-container-high);
      font-size: 18px;
    }

    .tracker-info {
      display: grid;
      gap: 2px;
      min-width: 0;
      flex: 1;
    }

    .tracker-info strong {
      overflow: hidden;
      font-size: 0.9rem;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .tracker-info span,
    .arrow {
      color: var(--app-text-muted);
      font-size: 0.75rem;
    }

    .empty {
      padding: 22px 12px;
      color: var(--app-text-muted);
      font-size: 0.875rem;
      text-align: center;
    }

    .hint {
      margin: -5px 0 0;
      text-align: center;
    }
  `,
})
export class QuickAddDialog {
  protected readonly data = inject<QuickAddDialogData>(NZ_MODAL_DATA);
  private readonly modalRef = inject(NzModalRef);
  protected readonly query = signal("");

  protected readonly editableCollections = computed(() =>
    this.data.collections.filter(
      (collection) =>
        collection.fieldCount > 0 && collection.role !== "viewer",
    ),
  );

  protected readonly filteredCollections = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.editableCollections().filter((collection) =>
      `${collection.name} ${collection.description ?? ""}`
        .toLowerCase()
        .includes(query),
    );
  });

  protected text(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected select(collectionId: string): void {
    this.modalRef.close(collectionId);
  }
}
