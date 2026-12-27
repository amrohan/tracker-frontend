import { BreakpointObserver } from "@angular/cdk/layout";
import {
  Component,
  computed,
  effect,
  inject,
  untracked,
  viewChild,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { map } from "rxjs";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzDrawerModule } from "ng-zorro-antd/drawer";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzModalModule } from "ng-zorro-antd/modal";
import { NzTooltipDirective } from "ng-zorro-antd/tooltip";

import { CollectionContext } from "../../core/collection-context";
import { RecordReference, TrackerRecord } from "../../core/models";
import { RecordPresentationService } from "../../core/record-presentation.service";
import { TrackerIcon } from "../../shared/tracker-icon";
import { recordLabel } from "../collection/record-list.utils";
import { RecordDetailPanel } from "./record-detail-panel";

@Component({
  selector: "app-record-drawer",
  imports: [
    NzDrawerModule,
    NzModalModule,
    NzButtonModule,
    NzIconModule,
    NzTooltipDirective,
    TrackerIcon,
    RecordDetailPanel,
  ],
  template: `
    <!-- Shared Header Template -->
    <ng-template #titleTpl>
      <div class="drawer-title-block">
        @if (!useModal() && isMobile()) {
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

    <!-- Shared Footer Template -->
    <ng-template #footerTpl>
      <div
        class="drawer-footer-actions"
        [class.pb-[env(safe-area-inset-bottom)]]="!useModal()"
      >
        @if (mode() === "view") {
          @if (ctx.canEdit()) {
            <button
              nz-button
              nzType="default"
              nzDanger
              type="button"
              (click)="panel()?.remove()"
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
            (click)="panel()?.shareRecord()"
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
              (click)="panel()?.switchToEdit()"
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
            (click)="panel()?.cancelEdit()"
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
            (click)="panel()?.submitForm()"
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

    @if (useModal()) {
      <nz-modal
        [nzVisible]="visible()"
        [nzCentered]="true"
        [nzWidth]="isMobile() ? 'calc(100vw - 24px)' : 640"
        [nzTitle]="titleTpl"
        [nzFooter]="footerTpl"
        [nzClosable]="!saving()"
        [nzMaskClosable]="!saving()"
        [nzKeyboard]="!saving()"
        nzWrapClassName="pt-record-modal"
        (nzOnCancel)="close()"
      >
        <ng-container *nzModalContent>
          <div class="modal-scroll-body">
            @if (visible()) {
              <app-record-detail-panel
                [mode]="mode()"
                [record]="record()"
                [references]="references()"
                [initialValues]="state()?.initialValues"
                (saved)="onSaved($event)"
                (deleted)="close()"
                (editRequested)="switchToEdit()"
                (cancelRequested)="cancelEdit()"
              />
            }
          </div>
        </ng-container>
      </nz-modal>
    } @else {
      <nz-drawer
        [nzVisible]="visible()"
        [nzPlacement]="isMobile() ? 'bottom' : 'right'"
        [nzWidth]="isMobile() ? '100%' : 520"
        [nzHeight]="isMobile() ? '90dvh' : '100%'"
        [nzWrapClassName]="
          isMobile() ? 'pt-mobile-bottom-sheet' : 'pt-desktop-drawer'
        "
        [nzTitle]="titleTpl"
        [nzFooter]="footerTpl"
        [nzClosable]="!saving()"
        [nzMaskClosable]="!saving()"
        [nzKeyboard]="!saving()"
        (nzOnClose)="close()"
      >
        <ng-container *nzDrawerContent>
          <app-record-detail-panel
            [mode]="mode()"
            [record]="record()"
            [references]="references()"
            [initialValues]="state()?.initialValues"
            (saved)="onSaved($event)"
            (deleted)="close()"
            (editRequested)="switchToEdit()"
            (cancelRequested)="cancelEdit()"
          />
        </ng-container>
      </nz-drawer>
    }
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
      padding-right: 28px;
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

    .modal-scroll-body {
      max-height: min(68dvh, 640px);
      overflow-y: auto;
      overscroll-behavior: contain;
      padding-right: 2px;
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

    ::ng-deep .pt-mobile-bottom-sheet .ant-drawer-body {
      padding: 12px;
    }

    ::ng-deep .pt-mobile-bottom-sheet .ant-drawer-header,
    ::ng-deep .pt-mobile-bottom-sheet .ant-drawer-footer {
      padding: 12px 14px;
    }

    ::ng-deep .pt-record-modal .ant-modal-content {
      border-radius: 16px;
      overflow: hidden;
    }

    @media (max-width: 560px) {
      ::ng-deep .pt-record-modal .ant-modal-body {
        padding: 12px;
      }
    }
  `,
})
export class RecordDrawer {
  protected readonly ctx = inject(CollectionContext);
  private readonly recordPrefs = inject(RecordPresentationService);

  protected readonly isMobile = toSignal(
    inject(BreakpointObserver)
      .observe("(max-width: 767px)")
      .pipe(map((s) => s.matches)),
    { initialValue: false },
  );

  protected readonly panel = viewChild(RecordDetailPanel);

  protected readonly state = computed(() => this.ctx.drawerState());
  protected readonly visible = computed(() => !!this.state());
  protected readonly mode = computed(() => this.state()?.mode ?? "view");
  protected readonly record = computed(() => this.state()?.record);
  protected readonly references = computed(
    () => this.state()?.references ?? {},
  );
  protected readonly useModal = computed(
    () => this.recordPrefs.mode() !== "drawer",
  );
  protected readonly saving = computed(() => this.panel()?.saving() ?? false);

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

  protected close(): void {
    if (!this.saving()) {
      this.panel()?.clearErrors();
      this.ctx.closeDrawer();
    }
  }

  protected switchToEdit(): void {
    const current = this.state();
    if (current?.record) {
      this.ctx.drawerState.set({
        mode: "edit",
        record: current.record,
        references: current.references,
      });
    }
  }

  protected cancelEdit(): void {
    const current = this.state();
    if (current?.record) {
      this.ctx.drawerState.set({
        mode: "view",
        record: current.record,
        references: current.references,
      });
    } else {
      this.close();
    }
  }

  protected onSaved(event: {
    record?: TrackerRecord;
    references: Record<string, RecordReference>;
    created: boolean;
  }): void {
    if (!event.created && event.record) {
      this.ctx.drawerState.set({
        mode: "view",
        record: event.record,
        references: event.references,
      });
    } else {
      this.close();
    }
  }
}
