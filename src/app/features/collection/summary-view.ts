import { httpResource } from "@angular/common/http";
import { Component, effect, inject, untracked } from "@angular/core";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzSpinModule } from "ng-zorro-antd/spin";

import { CollectionContext } from "../../core/collection-context";
import { formatDateTime, formatMetric, metricLabel } from "../../core/format";
import { SummaryReport } from "../../core/models";

@Component({
  selector: "app-summary-view",
  imports: [NzIconModule, NzSpinModule, NzButtonModule],
  template: `
    <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain">
      <div
        class="w-full px-3 md:px-6 pt-4 pb-[calc(24px+env(safe-area-inset-bottom))]"
      >
        @if (summary.isLoading() && !summary.value()) {
          <div class="flex justify-center py-8">
            <nz-spin nzSimple />
          </div>
        }

        @if (summary.value(); as s) {
          @if (s.recordCount === 0) {
            <div class="empty-state max-w-md mx-auto my-6">
              <div class="empty-icon-box" aria-hidden="true">
                <nz-icon nzType="line-chart" />
              </div>
              <h3>Nothing to summarize yet</h3>
              <p>
                Add a few records and totals, averages and dates will show up
                here.
              </p>
            </div>
          } @else {
            <section
              class="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4"
              aria-label="Collection summary metrics"
            >
              <article
                class="min-w-0 flex flex-col justify-between gap-2.5 p-4 rounded-xl bg-surface border border-primary/50"
              >
                <div class="flex items-start justify-between gap-2">
                  <span class="text-xs font-semibold text-text-secondary">
                    Total records
                  </span>
                  <span
                    class="w-7 h-7 rounded-lg bg-primary-container text-on-primary-container inline-flex items-center justify-center text-sm shrink-0"
                    aria-hidden="true"
                  >
                    <nz-icon nzType="database" />
                  </span>
                </div>
                <span
                  class="text-2xl md:text-3xl font-bold tracking-tight text-text tabular-nums"
                >
                  {{ s.recordCount }}
                </span>
              </article>

              @if (s.lastActivityAt) {
                <article
                  class="min-w-0 flex flex-col justify-between gap-2.5 p-4 rounded-xl bg-surface border border-outline-variant"
                >
                  <div class="flex items-start justify-between gap-2">
                    <span class="text-xs font-semibold text-text-muted">
                      Last activity
                    </span>
                    <span
                      class="w-7 h-7 rounded-lg bg-surface-container-high text-text-secondary inline-flex items-center justify-center text-sm shrink-0"
                      aria-hidden="true"
                    >
                      <nz-icon nzType="clock-circle" />
                    </span>
                  </div>
                  <span class="text-sm md:text-base font-semibold text-text tabular-nums">
                    {{ dateTime(s.lastActivityAt) }}
                  </span>
                </article>
              }

              @for (m of s.metrics; track m.fieldId + ":" + m.aggregation) {
                <article
                  class="min-w-0 flex flex-col justify-between gap-2.5 p-4 rounded-xl bg-surface border border-outline-variant"
                >
                  <div class="flex items-start justify-between gap-2">
                    <span
                      class="text-xs font-semibold text-text-muted line-clamp-2"
                      [title]="label(m)"
                    >
                      {{ label(m) }}
                    </span>
                    <span
                      class="w-7 h-7 rounded-lg bg-surface-container-high text-text-secondary inline-flex items-center justify-center text-sm shrink-0"
                      aria-hidden="true"
                    >
                      <nz-icon [nzType]="metricIcon(m.aggregation)" />
                    </span>
                  </div>
                  <span
                    class="text-xl md:text-2xl font-bold tracking-tight text-text tabular-nums truncate"
                    [title]="format(m)"
                  >
                    {{ format(m) }}
                  </span>
                </article>
              }
            </section>

            @if (s.metrics.length === 0) {
              <div
                class="mt-4 p-4 rounded-xl bg-surface border border-outline-variant flex items-start gap-3"
              >
                <span
                  class="w-8 h-8 rounded-lg bg-primary-container text-on-primary-container inline-flex items-center justify-center text-base shrink-0"
                  aria-hidden="true"
                >
                  <nz-icon nzType="bulb" />
                </span>
                <div class="min-w-0">
                  <strong class="block text-sm font-semibold text-text mb-0.5">
                    Add summary calculations
                  </strong>
                  <p class="m-0 text-xs text-text-muted leading-relaxed">
                    Turn on a "Summary calculation" for any number, currency or
                    rating field — like Sum for expenses or Average for ratings —
                    and it will appear here automatically.
                  </p>
                </div>
              </div>
            }
          }
        } @else if (summary.error()) {
          <div class="empty-state max-w-md mx-auto my-6">
            <div class="empty-icon-box error-box" aria-hidden="true">
              <nz-icon nzType="disconnect" />
            </div>
            <h3>Could not load the summary</h3>
            <p>Something went wrong while calculating the summary metrics.</p>
            <button
              nz-button
              nzType="default"
              type="button"
              (click)="summary.reload()"
            >
              <nz-icon nzType="reload" /> Try again
            </button>
          </div>
        }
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
export class SummaryView {
  private readonly ctx = inject(CollectionContext);
  private seenVersion = 0;

  protected readonly summary = httpResource<SummaryReport>(() => {
    const id = this.ctx.id();
    return id ? `/api/collections/${id}/summary` : undefined;
  });

  constructor() {
    effect(() => {
      const version = this.ctx.recordsVersion();
      untracked(() => {
        if (version === this.seenVersion) return;
        this.seenVersion = version;
        this.summary.reload();
      });
    });
  }

  protected readonly format = formatMetric;
  protected readonly label = metricLabel;
  protected readonly dateTime = formatDateTime;

  protected metricIcon(aggregation?: string): string {
    switch (aggregation?.toLowerCase()) {
      case "sum":
        return "number";
      case "avg":
      case "average":
        return "line-chart";
      case "min":
        return "arrow-down";
      case "max":
        return "arrow-up";
      case "count":
        return "filter";
      default:
        return "bar-chart";
    }
  }
}
