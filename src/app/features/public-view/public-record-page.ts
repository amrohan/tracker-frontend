import { Component, OnInit, computed, inject, signal } from "@angular/core";
import { HttpErrorResponse } from "@angular/common/http";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { firstValueFrom } from "rxjs";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzSpinModule } from "ng-zorro-antd/spin";
import { AuthService } from "../../core/auth.service";
import { coverBackground, fallbackBackground } from "../../core/cover-presets";
import { formatDate, formatDateTime } from "../../core/format";
import {
  PublicField,
  PublicRecordShare,
  RecordReference,
} from "../../core/models";
import { SharingApi } from "../../core/sharing-api.service";
import {
  isRichTextDoc,
  richTextToPlainText,
} from "../../core/rich-text.utils";
import { TrackerIcon } from "../../shared/tracker-icon";

@Component({
  selector: "app-public-record-page",
  imports: [RouterLink, NzButtonModule, NzIconModule, NzSpinModule, TrackerIcon],
  template: `
    <div class="min-h-dvh flex flex-col bg-surface-container text-text">
      <header
        class="shrink-0 h-14 md:h-16 bg-surface border-b border-outline-variant z-30"
      >
        <div
          class="h-full w-full px-3 md:px-6 flex items-center justify-between gap-2"
        >
          <a
            routerLink="/"
            class="inline-flex items-center gap-2.5 shrink-0 text-text no-underline rounded-lg"
            aria-label="Tracker home"
          >
            <span
              class="w-7 h-7 rounded-lg bg-primary text-on-primary inline-flex items-center justify-center font-bold text-sm"
              aria-hidden="true"
              >▤</span
            >
            <span class="font-bold text-base tracking-tight">Tracker</span>
          </a>
          @if (auth.isAuthenticated()) {
            <a nz-button nzType="default" routerLink="/">
              <span>Open Tracker</span>
            </a>
          } @else {
            <a
              nz-button
              nzType="default"
              routerLink="/login"
              [queryParams]="{ returnUrl: '/record/' + token }"
            >
              <nz-icon nzType="user" />
              <span>Sign in</span>
            </a>
          }
        </div>
      </header>

      <main class="flex-1 w-full max-w-3xl mx-auto p-3 md:p-6">
        @if (loading()) {
          <div
            class="min-h-60 flex flex-col items-center justify-center gap-3 text-text-muted"
          >
            <nz-spin nzSimple nzSize="large" />
            <p>Loading shared record…</p>
          </div>
        } @else if (signInRequired()) {
          <section
            class="surface-card p-6 md:p-8 text-center flex flex-col items-center gap-3"
          >
            <div class="text-3xl" aria-hidden="true">🔒</div>
            <h1 class="text-xl font-bold m-0">Sign in to view this record</h1>
            <p class="text-sm text-text-muted m-0 max-w-lg">
              The owner shared this record with signed-in users. Sign in or
              create an account to continue.
            </p>
            <a
              nz-button
              nzType="primary"
              routerLink="/login"
              [queryParams]="{ returnUrl: '/record/' + token }"
            >
              Sign in
            </a>
          </section>
        } @else if (error()) {
          <section
            class="surface-card p-6 md:p-8 text-center flex flex-col items-center gap-3"
          >
            <nz-icon nzType="lock" class="text-2xl text-text-muted" />
            <h1 class="text-xl font-bold m-0">Record unavailable</h1>
            <p class="text-sm text-text-muted m-0">{{ error() }}</p>
            <a nz-button nzType="default" routerLink="/">Go to Tracker</a>
          </section>
        } @else if (share(); as shared) {
          <section class="surface-card overflow-hidden mb-4">
            <div
              class="h-20 md:h-28"
              [style.background]="coverBg()"
              aria-hidden="true"
            ></div>
            <div class="px-4 pb-4 md:px-6 md:pb-6">
              <div class="flex items-start gap-3 -mt-7">
                <div
                  class="w-14 h-14 rounded-2xl bg-surface shadow-md border border-outline-variant flex items-center justify-center text-2xl shrink-0"
                  aria-hidden="true"
                >
                  <app-tracker-icon [icon]="shared.collection.icon" />
                </div>
                <div class="pt-8 min-w-0">
                  <h1 class="app-page-title text-xl md:text-2xl m-0">
                    {{ title() }}
                  </h1>
                  <p class="text-sm text-text-muted mt-1 mb-0">
                    {{ shared.collection.name }} · Shared by
                    {{ shared.collection.ownerDisplayName }}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section class="surface-card p-4 md:p-6">
            @for (field of shared.collection.fields; track field.id) {
              <div
                class="py-3 border-b border-outline-variant last:border-b-0 first:pt-0 last:pb-0"
              >
                <div
                  class="mb-1 text-[11px] font-bold tracking-wider uppercase text-text-muted"
                >
                  {{ field.name }}
                </div>
                <div class="text-sm md:text-base break-words">
                  @if (isEmpty(shared.record.values[field.key])) {
                    <span class="text-text-muted">—</span>
                  } @else {
                    {{ formatValue(field, shared.record.values[field.key]) }}
                  }
                </div>
              </div>
            }
            <div
              class="mt-4 pt-3 border-t border-outline-variant flex flex-wrap justify-between gap-2 text-xs text-text-muted"
            >
              <span>Created {{ formatDateTime(shared.record.createdAt) }}</span>
              <span>Updated {{ formatDateTime(shared.record.updatedAt) }}</span>
            </div>
          </section>
        }
      </main>
    </div>
  `,
})
export class PublicRecordPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly sharing = inject(SharingApi);
  readonly auth = inject(AuthService);

  readonly loading = signal(true);
  readonly signInRequired = signal(false);
  readonly error = signal<string | null>(null);
  readonly share = signal<PublicRecordShare | null>(null);
  readonly references = computed<Record<string, RecordReference>>(
    () => this.share()?.references ?? {},
  );
  token = "";

  readonly title = computed(() => {
    const shared = this.share();
    if (!shared) return "Shared record";
    const titleField = shared.collection.fields.find((field) => field.isTitle);
    const value = titleField
      ? shared.record.values[titleField.key]
      : undefined;
    return value == null || value === ""
      ? "Shared record"
      : this.formatValue(titleField!, value);
  });

  readonly coverBg = computed(() => {
    const collection = this.share()?.collection;
    if (!collection) return fallbackBackground("shared-record");
    const cover =
      collection.coverType === "gradient"
        ? coverBackground({
            type: "gradient",
            value: collection.coverValue ?? undefined,
          })
        : collection.coverType === "color"
          ? coverBackground({
              type: "color",
              value: collection.coverValue ?? undefined,
            })
          : null;
    return cover ?? fallbackBackground(collection.id);
  });

  async ngOnInit(): Promise<void> {
    this.token = this.route.snapshot.paramMap.get("token") ?? "";
    if (!this.token) {
      this.error.set("This record link is invalid, expired, or revoked.");
      this.loading.set(false);
      return;
    }

    try {
      this.share.set(
        await firstValueFrom(
          this.sharing.getSharedRecord(this.token, this.auth.isAuthenticated()),
        ),
      );
    } catch (error) {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !this.auth.isAuthenticated()
      ) {
        this.signInRequired.set(true);
      } else {
        this.error.set("This record link is invalid, expired, or revoked.");
      }
    } finally {
      this.loading.set(false);
    }
  }

  isEmpty(value: unknown): boolean {
    return (
      value === null ||
      value === undefined ||
      value === "" ||
      (Array.isArray(value) && value.length === 0)
    );
  }

  formatValue(field: PublicField, value: unknown): string {
    if (field.type === "richText" || isRichTextDoc(value)) {
      return richTextToPlainText(value) || "—";
    }
    if (field.type === "boolean") return value === true ? "Yes" : "No";
    if (field.type === "date" && typeof value === "string")
      return formatDate(value);
    if (field.type === "dateTime" && typeof value === "string")
      return formatDateTime(value);
    if (
      (field.type === "reference" || field.type === "multiReference") &&
      Array.isArray(value)
    ) {
      return value
        .map((id) => this.references()[String(id)]?.label ?? String(id))
        .join(", ");
    }
    if (field.type === "reference" && typeof value === "string")
      return this.references()[value]?.label ?? value;
    if (
      (field.type === "multiSelect" || field.type === "multiReference") &&
      Array.isArray(value)
    ) {
      return value.map(String).join(", ");
    }
    if (field.type === "rating") return `${value} ★`;
    return String(value);
  }

  formatDateTime(value: string): string {
    return formatDateTime(value);
  }
}
