import { httpResource } from "@angular/common/http";
import {
  Component,
  DestroyRef,
  HostListener,
  computed,
  inject,
  signal,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from "@angular/router";
import { NzAvatarModule } from "ng-zorro-antd/avatar";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzDrawerModule } from "ng-zorro-antd/drawer";
import { NzDropdownModule } from "ng-zorro-antd/dropdown";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzMenuModule } from "ng-zorro-antd/menu";
import { NzModalService } from "ng-zorro-antd/modal";
import { NzTooltipModule } from "ng-zorro-antd/tooltip";

import { AuthService } from "../../core/auth.service";
import { HeaderService } from "../../core/header.service";
import { LocalStorageService } from "../../core/local-storage.service";
import { CollectionSummary } from "../../core/models";
import { Notify } from "../../core/notify.service";
import { QuickAddService } from "../../core/quick-add.service";
import { NzThemeType, ThemeService } from "../../core/theme.service";
import { GlobalSearchDialog, GlobalSearchSelection } from "../../shared/global-search-dialog";
import { QuickAddDialog } from "../../shared/quick-add-dialog";
import { TrackerIcon } from "../../shared/tracker-icon";

@Component({
  selector: "app-shell",
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NzAvatarModule,
    NzButtonModule,
    NzDrawerModule,
    NzDropdownModule,
    NzIconModule,
    NzMenuModule,
    NzTooltipModule,
    TrackerIcon,
  ],
  template: `
    <div class="h-dvh flex flex-col overflow-hidden bg-surface-container text-text">
      <!-- ================= FIXED SHELL HEADER ================= -->
      <header
        class="shrink-0 h-12 bg-surface border-b border-outline-variant z-30"
      >
        <div
          class="h-full w-full px-2.5 sm:px-3.5 md:px-4 flex items-center justify-between gap-2"
        >
          <!-- Left: Menu toggle (mobile), Sidebar toggle (desktop), Brand, Collection Switcher -->
          <div class="flex items-center gap-1.5 sm:gap-2 min-w-0 h-full">
            <button
              nz-button
              nzType="text"
              type="button"
              class="md:hidden! inline-flex! items-center! justify-center! w-8! h-8! p-0! rounded-lg! text-text-secondary!"
              (click)="mobileMenuOpen.set(true)"
              aria-label="Open navigation menu"
            >
              <nz-icon nzType="menu" class="text-[17px]" />
            </button>

            <button
              nz-button
              nzType="text"
              type="button"
              class="hidden! lg:inline-flex! items-center! justify-center! w-8! h-8! p-0! rounded-lg! text-text-secondary!"
              (click)="toggleSidebar()"
              [attr.aria-label]="sidebarCollapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
              nz-tooltip
              [nzTooltipTitle]="sidebarCollapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
            >
              <nz-icon [nzType]="sidebarCollapsed() ? 'right' : 'left'" class="text-xs" />
            </button>

            <a
              routerLink="/"
              class="inline-flex items-center gap-2 shrink-0 text-text hover:text-text no-underline rounded-lg focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Tracker home"
            >
              <span
                class="brand-mark inline-flex items-center justify-center font-bold text-xs select-none"
                aria-hidden="true"
                >▤</span
              >
              <span
                class="hidden min-[380px]:inline font-bold text-[15px] leading-none tracking-tight text-text"
                >Tracker</span
              >
            </a>

            <!-- Breadcrumb & Switcher (shown on mobile only when inside a tracker, always on md+) -->
            <div
              class="items-center gap-1 min-w-0"
              [class.hidden]="!header.detail()"
              [class.flex]="!!header.detail()"
              [class.md:flex]="true"
            >
              <span class="text-outline select-none px-0.5 leading-none" aria-hidden="true">/</span>
              <button
                nz-button
                nzType="text"
                type="button"
                nz-dropdown
                [nzDropdownMenu]="switcherMenu"
                nzTrigger="click"
                nzPlacement="bottomLeft"
                class="switcher-trigger inline-flex! items-center! gap-1.5! px-2! h-8! rounded-lg! max-w-44 sm:max-w-64 md:max-w-72"
                aria-label="Switch tracker"
              >
                @if (header.detail(); as d) {
                  <app-tracker-icon [icon]="d.icon" class="text-sm shrink-0 leading-none" />
                  <span class="truncate font-semibold text-[13px] leading-none text-text">{{
                    d.title
                  }}</span>
                } @else {
                  <nz-icon nzType="appstore" class="text-text-muted text-sm" />
                  <span class="font-medium text-[13px] leading-none text-text-secondary"
                    >All trackers</span
                  >
                }
                <nz-icon
                  nzType="down"
                  class="text-[10px] text-text-muted shrink-0"
                />
              </button>
            </div>
          </div>

          <!-- Right: Search, Quick add (outside tracker), Theme, Account -->
          <div class="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              nz-button
              nzType="text"
              type="button"
              (click)="openGlobalSearch()"
              aria-label="Search trackers and records"
              [disabled]="globalSearchOpen()"
              nz-tooltip
              nzTooltipTitle="Search (⌘K / Ctrl+K)"
              class="header-action inline-flex! items-center! justify-center! gap-1.5! h-8! rounded-lg! text-text-secondary!"
              [class.w-8!]="!!header.detail()"
              [class.p-0!]="!!header.detail()"
              [class.px-2!]="!header.detail()"
            >
              <nz-icon nzType="search" class="text-[15px]" />
              @if (!header.detail()) {
                <span class="hidden sm:inline text-xs leading-none font-medium">Search</span>
              }
            </button>

            @if (!header.detail()) {
              <button
                nz-button
                nzType="primary"
                type="button"
                (click)="openQuickAdd()"
                aria-label="Quick add a record"
                [disabled]="quickAddOpen()"
                nz-tooltip
                nzTooltipTitle="Quick add"
                class="header-action header-quick-add inline-flex! items-center! justify-center! gap-1.5! h-8! px-2.5! rounded-lg!"
              >
                <nz-icon nzType="plus" class="text-[13px]" />
                <span class="hidden sm:inline text-xs leading-none font-semibold">Quick add</span>
              </button>
            }

            <button
              nz-button
              nzType="text"
              type="button"
              nz-dropdown
              [nzDropdownMenu]="themeMenu"
              nzTrigger="click"
              nzPlacement="bottomRight"
              aria-label="Switch theme"
              nz-tooltip
              nzTooltipTitle="Switch theme"
              class="inline-flex! items-center! justify-center! w-8! h-8! p-0! rounded-lg! text-text-secondary!"
            >
              <nz-icon [nzType]="icon()" class="text-[15px]" />
            </button>

            <button
              nz-button
              nzType="text"
              type="button"
              nz-dropdown
              [nzDropdownMenu]="userMenu"
              nzTrigger="click"
              nzPlacement="bottomRight"
              aria-label="Account options"
              nz-tooltip
              nzTooltipTitle="Account"
              class="inline-flex! items-center! justify-center! w-8! h-8! p-0! rounded-lg!"
            >
              <nz-avatar class="header-avatar" [nzText]="initials()" />
            </button>
          </div>
        </div>
      </header>

      <!-- ================= BODY: SIDEBAR + CONTENT HOST ================= -->
      <div class="flex-1 min-h-0 flex overflow-hidden">
        <!-- Collapsible Desktop Sidebar (>= 1024px) -->
        <aside
          class="workspace-sidebar hidden lg:flex flex-col shrink-0 bg-surface border-r border-outline-variant overflow-hidden"
          [class.is-collapsed]="sidebarCollapsed()"
          aria-label="Workspace navigation"
        >
          <nav class="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 flex flex-col gap-0.5">
            <a
              routerLink="/"
              routerLinkActive="nav-active"
              [routerLinkActiveOptions]="{ exact: true }"
              class="sidebar-link"
              [nz-tooltip]="sidebarCollapsed() ? 'All trackers' : null"
              nzTooltipPlacement="right"
            >
              <nz-icon nzType="appstore" class="shrink-0 text-[15px]" />
              @if (!sidebarCollapsed()) {
                <span class="truncate flex-1">All trackers</span>
              }
            </a>

            <a
              routerLink="/insights"
              routerLinkActive="nav-active"
              class="sidebar-link"
              [nz-tooltip]="sidebarCollapsed() ? 'Insights' : null"
              nzTooltipPlacement="right"
            >
              <nz-icon nzType="line-chart" class="shrink-0 text-[15px]" />
              @if (!sidebarCollapsed()) {
                <span class="truncate flex-1">Insights</span>
              }
            </a>

            @if (!sidebarCollapsed()) {
              <div class="sidebar-section-head">
                <span>Trackers</span>
                <a
                  routerLink="/collections/new"
                  class="sidebar-add-icon"
                  nz-tooltip
                  nzTooltipTitle="New tracker"
                  aria-label="New tracker"
                >
                  <nz-icon nzType="plus" />
                </a>
              </div>
            } @else {
              <div class="my-1.5 border-t border-outline-variant"></div>
            }

            @for (c of collectionsList(); track c.id) {
              <a
                [routerLink]="['/collections', c.id]"
                class="sidebar-link"
                [class.nav-active]="isActiveCollection(c.id)"
                [nz-tooltip]="sidebarCollapsed() ? c.name : null"
                nzTooltipPlacement="right"
              >
                <app-tracker-icon [icon]="c.icon" class="shrink-0 text-[15px]" />
                @if (!sidebarCollapsed()) {
                  <span class="truncate flex-1">{{ c.name }}</span>
                  <span class="text-[11px] text-text-muted tabular-nums shrink-0">{{
                    c.recordCount
                  }}</span>
                }
              </a>
            }
          </nav>

          <div class="shrink-0 p-2 border-t border-outline-variant flex flex-col gap-0.5">
            <a
              routerLink="/settings"
              routerLinkActive="nav-active"
              class="sidebar-link"
              [nz-tooltip]="sidebarCollapsed() ? 'Settings' : null"
              nzTooltipPlacement="right"
            >
              <nz-icon nzType="setting" class="shrink-0 text-[15px]" />
              @if (!sidebarCollapsed()) {
                <span class="truncate flex-1">Settings</span>
              }
            </a>
          </div>
        </aside>

        <main class="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          <router-outlet />
        </main>
      </div>
    </div>

    <!-- Desktop Collection Switcher Menu -->
    <nz-dropdown-menu #switcherMenu="nzDropdownMenu">
      <ul nz-menu class="switcher-menu">
        <li nz-menu-item>
          <a routerLink="/" class="flex items-center gap-2.5 text-inherit">
            <nz-icon nzType="appstore" />
            <span class="font-medium">All trackers</span>
          </a>
        </li>
        <li nz-menu-item>
          <a routerLink="/insights" class="flex items-center gap-2.5 text-inherit">
            <nz-icon nzType="line-chart" />
            <span class="font-medium">Insights</span>
          </a>
        </li>
        @if (collectionsList().length > 0) {
          <li nz-menu-divider></li>
          <li nz-menu-group nzTitle="Trackers">
            <ul>
              @for (c of collectionsList(); track c.id) {
                <li
                  nz-menu-item
                  [nzSelected]="isActiveCollection(c.id)"
                >
                  <a
                    [routerLink]="['/collections', c.id]"
                    class="flex items-center justify-between gap-4 text-inherit"
                  >
                    <span class="flex items-center gap-2 min-w-0">
                      <app-tracker-icon [icon]="c.icon" class="shrink-0" />
                      <span class="truncate">{{ c.name }}</span>
                    </span>
                    <span class="text-xs text-text-muted tabular-nums shrink-0">{{
                      c.recordCount
                    }}</span>
                  </a>
                </li>
              }
            </ul>
          </li>
        }
        <li nz-menu-divider></li>
        <li nz-menu-item>
          <a
            routerLink="/collections/new"
            class="flex items-center gap-2.5 text-primary font-medium"
          >
            <nz-icon nzType="plus" />
            <span>New tracker</span>
          </a>
        </li>
      </ul>
    </nz-dropdown-menu>

    <!-- Theme Menu -->
    <nz-dropdown-menu #themeMenu="nzDropdownMenu">
      <ul nz-menu>
        <li nz-menu-group nzTitle="Theme Appearance">
          <ul>
            @for (opt of themes; track opt.type) {
              <li
                nz-menu-item
                [nzSelected]="theme.nzTheme() === opt.type"
                (click)="theme.nzTheme.set(opt.type)"
              >
                <div class="flex items-center gap-2">
                  <nz-icon [nzType]="opt.icon" />
                  <span>{{ opt.label }}</span>
                </div>
              </li>
            }
          </ul>
        </li>
      </ul>
    </nz-dropdown-menu>

    <!-- Account Menu -->
    <nz-dropdown-menu #userMenu="nzDropdownMenu">
      <ul nz-menu>
        <li nz-menu-item class="user-info-item" [nzDisabled]="true">
          <div class="flex items-center gap-2.5">
            <nz-avatar class="menu-avatar" [nzText]="initials()" />
            <div class="flex flex-col leading-tight">
              <strong class="text-sm text-text">{{
                auth.user()?.displayName || "User"
              }}</strong>
              <span class="text-xs text-text-muted">{{
                auth.user()?.email
              }}</span>
            </div>
          </div>
        </li>
        <li nz-menu-divider></li>
        <li nz-menu-item>
          <a routerLink="/settings" class="flex items-center gap-2 text-inherit">
            <nz-icon nzType="setting" />
            <span>Settings</span>
          </a>
        </li>
        <li nz-menu-divider></li>
        <li nz-menu-item nzDanger (click)="auth.logout()">
          <div class="flex items-center gap-2">
            <nz-icon nzType="logout" />
            <span>Sign out</span>
          </div>
        </li>
      </ul>
    </nz-dropdown-menu>

    <!-- Mobile Navigation Drawer (focus-trapped + Escape-dismissible via nz-drawer) -->
    <nz-drawer
      [nzVisible]="mobileMenuOpen()"
      nzPlacement="left"
      [nzWidth]="'min(84vw, 310px)'"
      [nzTitle]="mobileTitleTpl"
      [nzFooter]="mobileFooterTpl"
      (nzOnClose)="mobileMenuOpen.set(false)"
    >
      <ng-template #mobileTitleTpl>
        <div class="flex items-center gap-2.5">
          <span
            class="w-7 h-7 rounded-lg bg-primary text-on-primary inline-flex items-center justify-center font-bold text-sm"
            aria-hidden="true"
            >▤</span
          >
          <span class="font-bold text-base text-text">Tracker</span>
        </div>
      </ng-template>

      <ng-container *nzDrawerContent>
        <nav class="flex flex-col gap-1" aria-label="Mobile Navigation">
          <a
            routerLink="/"
            (click)="mobileMenuOpen.set(false)"
            routerLinkActive="bg-primary-container text-on-primary-container font-semibold"
            [routerLinkActiveOptions]="{ exact: true }"
            class="flex items-center gap-3 px-3 py-2.5 min-h-11 rounded-lg text-text no-underline hover:bg-surface-container-high"
          >
            <nz-icon nzType="appstore" />
            <span>All trackers</span>
          </a>

          <a
            routerLink="/insights"
            (click)="mobileMenuOpen.set(false)"
            routerLinkActive="bg-primary-container text-on-primary-container font-semibold"
            class="flex items-center gap-3 px-3 py-2.5 min-h-11 rounded-lg text-text no-underline hover:bg-surface-container-high"
          >
            <nz-icon nzType="line-chart" />
            <span>Insights</span>
          </a>

          <a
            routerLink="/collections/new"
            (click)="mobileMenuOpen.set(false)"
            class="flex items-center gap-3 px-3 py-2.5 min-h-11 rounded-lg text-primary font-medium no-underline hover:bg-primary-container"
          >
            <nz-icon nzType="plus" />
            <span>New tracker</span>
          </a>

          <a
            routerLink="/settings"
            (click)="mobileMenuOpen.set(false)"
            routerLinkActive="bg-primary-container text-on-primary-container font-semibold"
            class="flex items-center gap-3 px-3 py-2.5 min-h-11 rounded-lg text-text no-underline hover:bg-surface-container-high"
          >
            <nz-icon nzType="setting" />
            <span>Settings</span>
          </a>

          <div
            class="mt-4 px-3 py-1.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-text-muted"
          >
            <span>Trackers</span>
            <span class="tabular-nums">{{ collectionsList().length }}</span>
          </div>

          @for (c of collectionsList(); track c.id) {
            <a
              [routerLink]="['/collections', c.id]"
              (click)="mobileMenuOpen.set(false)"
              routerLinkActive="bg-primary-container text-on-primary-container font-semibold"
              class="flex items-center justify-between gap-2 px-3 py-2.5 min-h-11 rounded-lg text-text no-underline hover:bg-surface-container-high"
            >
              <span class="flex items-center gap-2.5 min-w-0">
                <app-tracker-icon [icon]="c.icon" class="shrink-0" />
                <span class="truncate text-sm">{{ c.name }}</span>
              </span>
              <span class="text-xs text-text-muted tabular-nums shrink-0">{{
                c.recordCount
              }}</span>
            </a>
          }
        </nav>
      </ng-container>

      <ng-template #mobileFooterTpl>
        <div class="flex items-center justify-between gap-2 w-full">
          <div class="flex items-center gap-2.5 min-w-0">
            <nz-avatar class="header-avatar" [nzText]="initials()" />
            <div class="min-w-0 text-xs">
              <div class="font-semibold text-text truncate">
                {{ auth.user()?.displayName }}
              </div>
              <div class="text-text-muted truncate">
                {{ auth.user()?.email }}
              </div>
            </div>
          </div>
          <button
            nz-button
            nzType="text"
            nzDanger
            type="button"
            (click)="auth.logout()"
            aria-label="Sign out"
            class="w-9! h-9! p-0!"
          >
            <nz-icon nzType="logout" />
          </button>
        </div>
      </ng-template>
    </nz-drawer>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100dvh;
      overflow: hidden;
    }

    .brand-mark {
      width: 26px;
      height: 26px;
      border-radius: 7px;
      background: var(--app-primary);
      color: var(--app-on-primary);
      line-height: 1;
      flex: none;
    }

    .header-quick-add {
      border-radius: 8px !important;
    }

    .switcher-trigger:hover {
      background: var(--app-surface-container-high) !important;
    }

    .switcher-menu {
      min-width: 240px;
      max-width: 320px;
      max-height: 70dvh;
      overflow-y: auto;
    }

    .header-avatar {
      background: var(--app-primary);
      color: var(--app-on-primary);
      font-size: 11px;
      font-weight: 700;
      width: 26px;
      height: 26px;
      line-height: 26px;
      flex-shrink: 0;
    }

    .menu-avatar {
      background: var(--app-primary);
      color: var(--app-on-primary);
      font-size: 13px;
      font-weight: 700;
      width: 34px;
      height: 34px;
      line-height: 34px;
      flex-shrink: 0;
    }

    .user-info-item {
      cursor: default !important;
      padding: 8px 12px !important;
    }

    /* ---------------- Desktop Collapsible Sidebar ---------------- */
    .workspace-sidebar {
      width: 224px;
      transition: width 160ms var(--ease-standard);
    }

    .workspace-sidebar.is-collapsed {
      width: 52px;
    }

    .sidebar-link {
      display: flex;
      align-items: center;
      gap: 9px;
      height: 34px;
      padding: 0 9px;
      border-radius: 8px;
      color: var(--app-text-secondary);
      font-size: 13px;
      font-weight: 500;
      text-decoration: none;
      transition:
        background-color var(--transition-fast),
        color var(--transition-fast);
    }

    .workspace-sidebar.is-collapsed .sidebar-link {
      justify-content: center;
      padding: 0;
    }

    .sidebar-link:hover {
      background: var(--app-surface-container-high);
      color: var(--app-text);
    }

    .sidebar-link.nav-active {
      background: var(--app-primary-container);
      color: var(--app-on-primary-container);
      font-weight: 600;
    }

    .sidebar-section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 9px 4px;
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--app-text-muted);
    }

    .sidebar-add-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      border-radius: 5px;
      color: var(--app-text-muted);
      text-decoration: none;
    }

    .sidebar-add-icon:hover {
      background: var(--app-surface-container-high);
      color: var(--app-primary);
    }
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  protected readonly header = inject(HeaderService);
  private readonly router = inject(Router);
  private readonly modal = inject(NzModalService);
  private readonly quickAdd = inject(QuickAddService);
  private readonly notify = inject(Notify);
  private readonly storage = inject(LocalStorageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly collections = httpResource<CollectionSummary[]>(
    () => "/api/collections",
  );

  protected readonly collectionsList = computed(
    () => this.collections.value() ?? [],
  );

  protected readonly sidebarCollapsed = signal<boolean>(
    this.storage.getItem<boolean>("pt-sidebar-collapsed") === true,
  );
  protected readonly mobileMenuOpen = signal<boolean>(false);
  protected readonly globalSearchOpen = signal(false);
  protected readonly quickAddOpen = signal(false);

  protected toggleSidebar(): void {
    const next = !this.sidebarCollapsed();
    this.sidebarCollapsed.set(next);
    this.storage.setItem("pt-sidebar-collapsed", next);
  }

  @HostListener("window:keydown", ["$event"])
  protected onGlobalShortcut(event: KeyboardEvent): void {
    if (
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      event.key.toLowerCase() === "k"
    ) {
      event.preventDefault();
      this.openGlobalSearch();
    }
  }

  protected openGlobalSearch(): void {
    if (this.globalSearchOpen()) return;
    this.globalSearchOpen.set(true);
    const modalRef = this.modal.create<
      GlobalSearchDialog,
      { collections: CollectionSummary[] },
      GlobalSearchSelection
    >({
      nzContent: GlobalSearchDialog,
      nzData: { collections: this.collectionsList() },
      nzFooter: null,
      nzWidth: 680,
      nzStyle: { maxWidth: "95vw" },
      nzBodyStyle: { padding: "0", overflow: "hidden" },
    });

    modalRef.afterClose
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((selection) => {
        this.globalSearchOpen.set(false);
        if (selection) void this.openSearchSelection(selection);
      });
  }

  protected openQuickAdd(): void {
    if (this.quickAddOpen()) return;
    this.quickAddOpen.set(true);
    const modalRef = this.modal.create<
      QuickAddDialog,
      { collections: CollectionSummary[] },
      string
    >({
      nzContent: QuickAddDialog,
      nzData: { collections: this.collectionsList() },
      nzFooter: null,
      nzWidth: 440,
      nzStyle: { maxWidth: "95vw" },
    });

    modalRef.afterClose
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((collectionId) => {
        this.quickAddOpen.set(false);
        if (collectionId) void this.navigateToQuickAdd(collectionId);
      });
  }

  private async navigateToQuickAdd(collectionId: string): Promise<void> {
    try {
      const navigated = await this.router.navigate(["/collections", collectionId]);
      if (!navigated) {
        this.notify.error("Could not open that tracker.");
        return;
      }
      this.quickAdd.request(collectionId);
    } catch {
      this.notify.error("Could not open that tracker.");
    }
  }

  private async openSearchSelection(
    selection: GlobalSearchSelection,
  ): Promise<void> {
    try {
      const commands =
        selection.type === "record"
          ? [
              "/collections",
              selection.collectionId,
              "records",
              selection.recordId,
            ]
          : ["/collections", selection.collectionId];
      const navigated = await this.router.navigate(commands);
      if (!navigated) this.notify.error("Could not open that search result.");
    } catch {
      this.notify.error("Could not open that search result.");
    }
  }

  protected readonly themes: {
    type: NzThemeType;
    label: string;
    icon: string;
  }[] = [
    { type: "default", label: "Default (Light)", icon: "bulb" },
    { type: "dark", label: "Dark", icon: "bulb" },
    { type: "compact", label: "Compact", icon: "table" },
    { type: "aliyun", label: "Aliyun (Enterprise)", icon: "cloud" },
    { type: "system", label: "Match System", icon: "setting" },
  ];

  protected isActiveCollection(id: string): boolean {
    return this.router.url.startsWith(`/collections/${id}`);
  }

  protected icon(): string {
    const t = this.theme.nzTheme();
    return this.themes.find((x) => x.type === t)?.icon ?? "bulb";
  }

  protected initials(): string {
    const name = this.auth.user()?.displayName?.trim();
    if (!name) return "?";
    const parts = name.split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
}
