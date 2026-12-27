import { Component, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { NzAvatarModule } from "ng-zorro-antd/avatar";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzRadioModule } from "ng-zorro-antd/radio";
import { AuthService } from "../../core/auth.service";
import { COLOR_THEMES } from "../../core/color-themes";
import {
  RECORD_OPENING_OPTIONS,
  RecordPresentationService,
} from "../../core/record-presentation.service";
import { NzThemeType, ThemeService } from "../../core/theme.service";

@Component({
  selector: "app-settings-page",
  imports: [
    FormsModule,
    NzRadioModule,
    NzIconModule,
    NzButtonModule,
    NzAvatarModule,
  ],
  template: `
    <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain">
      <div
        class="max-w-3xl mx-auto w-full px-3 sm:px-4 lg:px-6 pt-5 pb-[calc(24px+env(safe-area-inset-bottom))]"
      >
        <!-- Page Header -->
        <header class="mb-5">
          <h1
            class="app-page-title m-0 text-xl md:text-2xl"
          >
            Settings
          </h1>
          <p class="m-0 mt-1 text-sm text-text-muted">
            Customize your workspace appearance and manage your account.
          </p>
        </header>

        <!-- Account Profile Section -->
        @if (auth.user(); as u) {
          <section
            class="mb-4 rounded-xl border border-outline-variant bg-surface p-4 sm:p-5"
            aria-labelledby="account-h"
          >
            <div class="flex items-center justify-between gap-4 flex-wrap">
              <div class="flex items-center gap-3.5 min-w-0">
                <nz-avatar
                  nzSize="large"
                  [nzText]="initials()"
                  class="font-bold! bg-primary! text-on-primary! shrink-0"
                />
                <div class="min-w-0 pt-4">
                  <h2
                    id="account-h"
                    class="text-base font-semibold text-text m-0 truncate"
                  >
                    {{ u.displayName || "User" }}
                  </h2>
                  <p
                    class="text-xs sm:text-sm text-text-muted m-0 mt-0.5 truncate"
                  >
                    {{ u.email }}
                  </p>
                </div>
              </div>

              <button
                nz-button
                nzType="default"
                nzDanger
                type="button"
                (click)="auth.logout()"
                class="rounded-lg! inline-flex! items-center! gap-2!"
              >
                <nz-icon nzType="logout" />
                <span>Sign out</span>
              </button>
            </div>
          </section>
        }

        <!-- Interface Theme -->
        <section
          class="mb-4 rounded-xl border border-outline-variant bg-surface p-4 sm:p-5"
          aria-labelledby="appearance-h"
        >
          <div class="mb-3.5">
            <h2 id="appearance-h" class="m-0 text-base font-semibold text-text">
              Interface Theme
            </h2>
            <p class="m-0 mt-0.5 text-xs sm:text-sm text-text-muted">
              Choose your preferred light, dark, or compact density mode.
            </p>
          </div>

          <nz-radio-group
            class="flex! w-full! flex-wrap! gap-2!"
            [ngModel]="theme.nzTheme()"
            (ngModelChange)="theme.nzTheme.set($event)"
            nzButtonStyle="solid"
          >
            @for (m of officialThemes; track m.type) {
              <label nz-radio-button [nzValue]="m.type">
                <div class="flex items-center gap-2">
                  <nz-icon [nzType]="m.icon" />
                  <span>{{ m.label }}</span>
                </div>
              </label>
            }
          </nz-radio-group>
        </section>

        <!-- Accent Color -->
        <section
          class="mb-4 rounded-xl border border-outline-variant bg-surface p-4 sm:p-5"
          aria-labelledby="color-h"
        >
          <div class="mb-3.5">
            <h2 id="color-h" class="m-0 text-base font-semibold text-text">
              Accent Palette
            </h2>
            <p class="m-0 mt-0.5 text-xs sm:text-sm text-text-muted">
              Select an accent color for active buttons, badges, links and
              highlights.
            </p>
          </div>

          <div
            class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
            role="radiogroup"
            aria-labelledby="color-h"
          >
            @for (t of colorThemes; track t.key) {
              <button
                type="button"
                role="radio"
                [attr.aria-checked]="theme.colorTheme() === t.key"
                (click)="theme.colorTheme.set(t.key)"
                class="group relative flex min-h-12 w-full min-w-0 items-center gap-3 rounded-xl border border-outline-variant bg-surface px-3 py-2.5 text-left text-text transition-colors hover:border-primary hover:bg-surface-container-high focus:outline-none focus-visible:ring-2 focus-visible:ring-primary aria-checked:border-primary aria-checked:bg-primary-container"
              >
                <span class="relative size-6 shrink-0" aria-hidden="true">
                  <span
                    class="absolute left-0 top-0 size-4.5 rounded-full shadow-[0_0_0_2px_var(--app-surface)]"
                    [style.background]="t.primary"
                  ></span>
                  <span
                    class="absolute left-2 top-2 size-4.5 rounded-full shadow-[0_0_0_2px_var(--app-surface)]"
                    [style.background]="t.tertiary"
                  ></span>
                </span>

                <span class="min-w-0 flex-1 truncate text-sm font-medium">
                  {{ t.label }}
                </span>

                @if (theme.colorTheme() === t.key) {
                  <nz-icon
                    nzType="check-circle"
                    nzTheme="fill"
                    class="shrink-0 text-base text-primary!"
                  />
                }
              </button>
            }
          </div>
        </section>

        <!-- Record Opening Preference -->
        <section
          class="rounded-xl border border-outline-variant bg-surface p-4 sm:p-5"
          aria-labelledby="record-opening-h"
        >
          <div class="mb-3.5">
            <h2
              id="record-opening-h"
              class="m-0 text-base font-semibold text-text"
            >
              Record Opening
            </h2>
            <p class="m-0 mt-0.5 text-xs sm:text-sm text-text-muted">
              Choose how records open when you select one from a tracker.
            </p>
          </div>

          <div
            class="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
            role="radiogroup"
            aria-labelledby="record-opening-h"
          >
            @for (opt of recordOpeningOptions; track opt.value) {
              <button
                type="button"
                role="radio"
                [attr.aria-checked]="recordPresentation.mode() === opt.value"
                (click)="recordPresentation.setMode(opt.value)"
                class="group relative flex min-h-14 w-full min-w-0 flex-col items-start gap-1 rounded-xl border border-outline-variant bg-surface px-3.5 py-3 text-left text-text transition-colors hover:border-primary hover:bg-surface-container-high focus:outline-none focus-visible:ring-2 focus-visible:ring-primary aria-checked:border-primary aria-checked:bg-primary-container"
              >
                <div class="flex w-full items-center gap-2">
                  <nz-icon
                    [nzType]="opt.icon"
                    class="shrink-0 text-base text-primary!"
                    aria-hidden="true"
                  />
                  <span class="min-w-0 flex-1 truncate text-sm font-semibold">
                    {{ opt.label }}
                  </span>
                  @if (recordPresentation.mode() === opt.value) {
                    <nz-icon
                      nzType="check-circle"
                      nzTheme="fill"
                      class="shrink-0 text-base text-primary!"
                      aria-hidden="true"
                    />
                  }
                </div>
                <span class="text-xs leading-snug text-text-muted">
                  {{ opt.description }}
                </span>
              </button>
            }
          </div>
        </section>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1 1 0%;
      min-height: 0;
    }
  `,
})
export class SettingsPage {
  protected readonly theme = inject(ThemeService);
  protected readonly auth = inject(AuthService);
  protected readonly recordPresentation = inject(RecordPresentationService);
  protected readonly colorThemes = COLOR_THEMES;
  protected readonly recordOpeningOptions = RECORD_OPENING_OPTIONS;

  protected readonly officialThemes: {
    type: NzThemeType;
    label: string;
    icon: string;
  }[] = [
    {
      type: "default",
      label: "Default (Light)",
      icon: "bulb",
    },
    {
      type: "dark",
      label: "Dark",
      icon: "bulb",
    },
    {
      type: "compact",
      label: "Compact",
      icon: "table",
    },
    {
      type: "aliyun",
      label: "Aliyun",
      icon: "cloud",
    },
    {
      type: "system",
      label: "System",
      icon: "setting",
    },
  ];

  protected initials(): string {
    const name = this.auth.user()?.displayName?.trim();
    if (!name) return "?";
    const parts = name.split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
}
