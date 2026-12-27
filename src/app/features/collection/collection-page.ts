import { Component, DestroyRef, effect, inject, input } from "@angular/core";
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from "@angular/router";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzDropdownModule } from "ng-zorro-antd/dropdown";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzMenuModule } from "ng-zorro-antd/menu";
import { NzModalService } from "ng-zorro-antd/modal";
import { NzTooltipModule } from "ng-zorro-antd/tooltip";

import { CollectionsApi } from "../../core/collections-api.service";
import { bindCollectionId } from "../../core/collection-context";
import { formatDateTime } from "../../core/format";
import { httpStatus, problemMessage } from "../../core/http-errors";
import { Cover, CoverSelection } from "../../core/models";
import { Notify } from "../../core/notify.service";
import { HeaderService } from "../../core/header.service";
import { WebShareService } from "../../core/web-share.service";
import { QuickAddService } from "../../core/quick-add.service";
import { ConfirmDialog } from "../../shared/confirm-dialog";
import { CoverPickerDialog } from "../../shared/cover-picker-dialog";
import { CoverView } from "../../shared/cover-view";
import { ShareDialog } from "../../shared/share-dialog";
import { CollaborationDialog } from "../../shared/collaboration-dialog";
import { TrackerIcon } from "../../shared/tracker-icon";
import { RecordDrawer } from "../records/record-drawer";

@Component({
  selector: "app-collection-page",
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NzButtonModule,
    NzIconModule,
    NzDropdownModule,
    NzMenuModule,
    NzTooltipModule,
    CoverView,
    TrackerIcon,
    RecordDrawer,
  ],
  template: `
    @if (ctx.detail.value(); as c) {
      <div class="flex-1 min-h-0 flex flex-col bg-surface-container">
        <!-- ================= SINGLE-ROW COMPACT COLLECTION HEADER (shrink-0) ================= -->
        <header class="shrink-0 h-10 bg-surface border-b border-outline-variant">
          <div class="h-full px-3 md:px-4 flex items-center justify-between gap-2">
            <!-- Left: Cover Thumbnail + Icon + Title + Count Chip + Inline View Tabs -->
            <div class="flex items-center gap-2.5 min-w-0 h-full">
              <div
                class="relative w-7 h-7 rounded-md overflow-hidden shrink-0 border border-outline-variant flex items-center justify-center bg-surface-container"
                aria-hidden="true"
              >
                <app-cover-view
                  [cover]="c.cover"
                  [collectionId]="c.id"
                  class="absolute inset-0 opacity-85"
                />
                <app-tracker-icon
                  [icon]="c.icon"
                  class="relative z-10 text-sm drop-shadow-xs select-none"
                />
              </div>

              <div class="flex items-center gap-2 min-w-0 h-full">
                <h1
                  class="app-page-title m-0! p-0! text-[15px] md:text-base leading-none! truncate"
                  [title]="c.name"
                >
                  {{ c.name }}
                </h1>

                @if (c.role && c.role !== "owner") {
                  <span
                    class="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] leading-none font-semibold bg-primary-container text-on-primary-container shrink-0"
                  >
                    <nz-icon [nzType]="c.role === 'editor' ? 'edit' : 'eye'" />
                    <span>{{ c.role === "editor" ? "Editor" : "Viewer" }}</span>
                  </span>
                }

                <span
                  class="inline-flex items-center justify-center px-2 h-5 rounded-full bg-surface-container border border-outline-variant text-[11px] leading-none font-medium text-text-muted tabular-nums shrink-0"
                >
                  {{ c.recordCount }}
                </span>
              </div>

              <span class="hidden sm:block h-4 w-px bg-outline-variant mx-1 shrink-0" aria-hidden="true"></span>

              <!-- Inline View Tabs -->
              <nav
                class="flex items-center gap-3 sm:gap-4 h-full shrink-0"
                role="tablist"
                aria-label="Collection views"
              >
                <a
                  class="h-full inline-flex items-center gap-1.5 text-xs md:text-[13px] border-b-2 transition-colors no-underline"
                  [routerLink]="['/collections', c.id]"
                  routerLinkActive
                  #tableLink="routerLinkActive"
                  [routerLinkActiveOptions]="{ exact: true }"
                  [class.border-primary]="tableLink.isActive"
                  [class.text-text]="tableLink.isActive"
                  [class.font-semibold]="tableLink.isActive"
                  [class.border-transparent]="!tableLink.isActive"
                  [class.text-text-muted]="!tableLink.isActive"
                  [class.hover:text-text]="!tableLink.isActive"
                  role="tab"
                  [attr.aria-selected]="tableLink.isActive"
                >
                  <nz-icon nzType="unordered-list" />
                  <span class="hidden sm:inline">Table</span>
                </a>

                <a
                  class="h-full inline-flex items-center gap-1.5 text-xs md:text-[13px] border-b-2 transition-colors no-underline"
                  [routerLink]="['/collections', c.id, 'summary']"
                  routerLinkActive
                  #summaryLink="routerLinkActive"
                  [class.border-primary]="summaryLink.isActive"
                  [class.text-text]="summaryLink.isActive"
                  [class.font-semibold]="summaryLink.isActive"
                  [class.border-transparent]="!summaryLink.isActive"
                  [class.text-text-muted]="!summaryLink.isActive"
                  [class.hover:text-text]="!summaryLink.isActive"
                  role="tab"
                  [attr.aria-selected]="summaryLink.isActive"
                >
                  <nz-icon nzType="bar-chart" />
                  <span class="hidden sm:inline">Summary</span>
                </a>
              </nav>
            </div>

            <!-- Right: Share + Primary Add (desktop) + Options Menu -->
            <div class="flex items-center gap-1.5 shrink-0">
              @if (ctx.isOwner()) {
                <button
                  nz-button
                  nzType="text"
                  nzSize="small"
                  type="button"
                  (click)="manageSharing()"
                  class="share-desktop-btn items-center! gap-1.5! h-7! px-2! rounded-md! text-text-secondary!"
                  nz-tooltip
                  nzTooltipTitle="Share public link or invite collaborators"
                  aria-label="Share tracker"
                >
                  <nz-icon nzType="team" />
                  <span class="hidden! lg:inline! text-xs font-medium">Share</span>
                </button>
              }

              @if (ctx.canEdit()) {
                <button
                  nz-button
                  nzType="primary"
                  nzSize="small"
                  type="button"
                  [disabled]="c.fields.length === 0"
                  (click)="ctx.openCreate()"
                  class="add-desktop-btn items-center! gap-1.5! h-7! px-2.5! rounded-md! text-xs! font-semibold!"
                >
                  <nz-icon nzType="plus" />
                  <span>Add record</span>
                </button>
              }

              <button
                nz-button
                nzType="text"
                nzShape="circle"
                type="button"
                class="inline-flex! items-center! justify-center! w-8! h-8! p-0! text-text-muted!"
                nz-dropdown
                [nzDropdownMenu]="optionsMenu"
                nzTrigger="click"
                nzPlacement="bottomRight"
                aria-label="Collection options"
                nz-tooltip
                nzTooltipTitle="Collection options"
              >
                <nz-icon nzType="more" />
              </button>

              <nz-dropdown-menu #optionsMenu="nzDropdownMenu">
                <ul nz-menu>
                  @if (ctx.isOwner()) {
                    <li nz-menu-item (click)="changeCover()">
                      <div class="flex items-center gap-2">
                        <nz-icon nzType="picture" />
                        <span>Change cover</span>
                      </div>
                    </li>
                  }
                  <li nz-menu-item (click)="shareTracker()">
                    <div class="flex items-center gap-2">
                      <nz-icon nzType="share-alt" />
                      <span>Share as text / image / PDF</span>
                    </div>
                  </li>
                  @if (ctx.isOwner()) {
                    <li nz-menu-item (click)="manageSharing()">
                      <div class="flex items-center gap-2">
                        <nz-icon nzType="team" />
                        <span>Share links &amp; collaborators</span>
                      </div>
                    </li>
                    <li nz-menu-item>
                      <a
                        class="flex items-center gap-2 text-inherit"
                        [routerLink]="['/collections', c.id, 'edit']"
                      >
                        <nz-icon nzType="setting" />
                        <span>Edit fields &amp; details</span>
                      </a>
                    </li>
                  }
                  @if (ctx.canEdit()) {
                    <li nz-menu-item>
                      <a
                        class="flex items-center gap-2 text-inherit"
                        [routerLink]="['/collections', c.id, 'import']"
                      >
                        <nz-icon nzType="upload" />
                        <span>Import records</span>
                      </a>
                    </li>
                  }
                  @if (ctx.isOwner()) {
                    <li nz-menu-divider></li>
                    <li nz-menu-item nzDanger (click)="removeColl()">
                      <div class="flex items-center gap-2">
                        <nz-icon nzType="delete" />
                        <span>Delete tracker</span>
                      </div>
                    </li>
                  }
                </ul>
              </nz-dropdown-menu>
            </div>
          </div>
        </header>

        <!-- ================= VIEW OUTLET ================= -->
        @if (c.fields.length === 0) {
          <div class="flex-1 min-h-0 overflow-y-auto flex items-center justify-center p-4">
            <div class="empty-state w-full max-w-md">
              <div class="empty-icon-box" aria-hidden="true">
                <nz-icon nzType="setting" />
              </div>
              <h3>Add your first field</h3>
              <p>Fields define what you record — a name, a date, a rating…</p>
              @if (ctx.isOwner()) {
                <a
                  nz-button
                  nzType="primary"
                  [routerLink]="['/collections', c.id, 'edit']"
                >
                  Add fields
                </a>
              }
            </div>
          </div>
        } @else {
          <div class="flex-1 min-h-0 flex flex-col overflow-hidden">
            <router-outlet />
          </div>
        }

        <!-- ================= MOBILE ADD RECORD FAB (< 768px) ================= -->
        @if (c.fields.length > 0 && ctx.canEdit()) {
          <button
            nz-button
            nzType="primary"
            nzShape="circle"
            type="button"
            class="add-mobile-fab md:hidden! fixed! right-4 bottom-[calc(58px+env(safe-area-inset-bottom))] z-30 w-12! h-12! p-0! flex! items-center! justify-center! shadow-lg! text-lg!"
            (click)="ctx.openCreate()"
            aria-label="Add record"
          >
            <nz-icon nzType="plus" />
          </button>
        }

        <!-- Overlay Record Drawer (preserves underlying grid mount & scroll) -->
        <app-record-drawer />
      </div>
    } @else if (ctx.detail.error()) {
      <div class="flex-1 min-h-0 overflow-y-auto flex items-center justify-center p-4">
        <div class="empty-state w-full max-w-md">
          <div class="empty-icon-box error-box" aria-hidden="true">
            <nz-icon nzType="search" />
          </div>
          <h3>
            {{
              notFound() ? "Tracker not found" : "Could not load this tracker"
            }}
          </h3>
          <p>
            We couldn't load this tracker. It may have been removed or the link
            might be broken.
          </p>
          <a nz-button nzType="default" routerLink="/">
            <nz-icon nzType="arrow-left" />
            Back to my trackers
          </a>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1 1 0%;
      min-height: 0;
    }

    @media (max-width: 767px) {
      .share-desktop-btn,
      .add-desktop-btn {
        display: none !important;
      }
    }

    @media (min-width: 768px) {
      .add-mobile-fab {
        display: none !important;
      }
    }
  `,
})
export class CollectionPage {
  readonly id = input.required<string>();

  protected readonly ctx = bindCollectionId(this.id);

  private readonly api = inject(CollectionsApi);
  private readonly modal = inject(NzModalService);
  private readonly notify = inject(Notify);
  private readonly router = inject(Router);
  private readonly header = inject(HeaderService);
  private readonly webShare = inject(WebShareService);
  private readonly quickAdd = inject(QuickAddService);

  constructor() {
    effect(() => {
      const c = this.ctx.detail.value();
      if (c) {
        this.header.set({ icon: c.icon, title: c.name, backLink: "/" });
        this.webShare.setRecentTrackerId(c.id);
      } else {
        this.header.clear();
      }
    });

    effect(() => {
      const collection = this.ctx.detail.value();
      if (!collection || !this.quickAdd.consume(collection.id)) return;
      if (collection.fields.length > 0 && collection.role !== "viewer") {
        this.ctx.openCreate();
      }
    });

    effect(() => {
      if (
        this.ctx.detail.error() &&
        this.quickAdd.pendingCollectionId() === this.id()
      ) {
        this.quickAdd.clear();
      }
    });

    inject(DestroyRef).onDestroy(() => this.header.clear());
  }

  protected shareTracker(): void {
    const c = this.ctx.detail.value();
    if (!c) return;

    const fieldsList = [
      {
        label: "Total Records",
        value: `${c.recordCount} ${c.recordCount === 1 ? "record" : "records"}`,
      },
      {
        label: "Total Fields",
        value: `${c.fields.length} ${c.fields.length === 1 ? "field" : "fields"}`,
      },
      {
        label: "Created Date",
        value: new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
          new Date(c.createdAt),
        ),
      },
    ];
    if (c.lastActivityAt) {
      fieldsList.push({
        label: "Last Activity",
        value: formatDateTime(c.lastActivityAt),
      });
    }

    this.modal.create({
      nzContent: ShareDialog,
      nzData: {
        type: "collection",
        title: c.name,
        subtitle: c.description || `${c.recordCount} records tracked`,
        icon: c.icon,
        fields: fieldsList,
        url: window.location.href,
      },
      nzFooter: null,
      nzWidth: 620,
      nzStyle: { maxWidth: "95vw" },
    });
  }

  protected manageSharing(): void {
    const c = this.ctx.detail.value();
    if (!c) return;
    this.modal.create({
      nzContent: CollaborationDialog,
      nzData: { collectionId: c.id, collectionName: c.name, collectionIcon: c.icon },
      nzFooter: null,
      nzWidth: 680,
      nzStyle: { maxWidth: "95vw" },
    });
  }

  protected notFound(): boolean {
    return httpStatus(this.ctx.detail.error()) === 404;
  }

  protected async changeCover(): Promise<void> {
    const c = this.ctx.detail.value();
    if (!c) return;

    const selection = await new Promise<CoverSelection | undefined>(
      (resolve) => {
        const modalRef = this.modal.create<
          CoverPickerDialog,
          { cover: Cover; collectionId: string | null },
          CoverSelection
        >({
          nzContent: CoverPickerDialog,
          nzData: { cover: c.cover, collectionId: c.id },
          nzFooter: null,
          nzWidth: 560,
          nzStyle: { maxWidth: "95vw" },
        });
        modalRef.afterClose.subscribe((value) => resolve(value));
      },
    );

    if (!selection) return;

    try {
      await this.api.applyCover(c.id, selection);
      this.ctx.detail.reload();
      this.notify.info("Cover updated.");
    } catch (err) {
      this.notify.error(problemMessage(err, "Could not update the cover."));
    }
  }

  protected async removeColl(): Promise<void> {
    const c = this.ctx.detail.value();
    if (!c) return;

    const ok = await new Promise<boolean>((resolve) => {
      const modalRef = this.modal.create<ConfirmDialog, unknown, boolean>({
        nzContent: ConfirmDialog,
        nzData: {
          title: `Delete "${c.name}"?`,
          message:
            `This permanently deletes the tracker ` +
            `and all ${c.recordCount} of its records. ` +
            `This cannot be undone.`,
          confirmLabel: "Delete tracker",
          destructive: true,
        },
        nzFooter: null,
        nzWidth: 420,
      });
      modalRef.afterClose.subscribe((value) => resolve(value === true));
    });

    if (!ok) return;

    try {
      await this.api.remove(c.id);
      this.notify.info("Tracker deleted.");
      await this.router.navigateByUrl("/");
    } catch (err) {
      this.notify.error(problemMessage(err, "Could not delete the tracker."));
    }
  }
}
