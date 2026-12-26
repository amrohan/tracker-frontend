import { httpResource } from "@angular/common/http";
import { Component, computed } from "@angular/core";
import { RouterLink } from "@angular/router";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzSpinModule } from "ng-zorro-antd/spin";

import { CollectionSummary } from "../../core/models";
import { TrackerIcon } from "../../shared/tracker-icon";

@Component({
  selector: "app-insights-page",
  imports: [RouterLink, NzButtonModule, NzIconModule, NzSpinModule, TrackerIcon],
  template: `
    <div class="page-scroll">
      <div class="page-content">
        <header class="page-header">
          <div class="title-group">
            <a
              nz-button
              nzType="text"
              nzShape="circle"
              routerLink="/"
              aria-label="Back to trackers"
            >
              <nz-icon nzType="arrow-left" />
            </a>
            <div>
              <span class="app-eyebrow">OVERVIEW</span>
              <h1 class="app-page-title text-[clamp(1.65rem,3vw,2rem)]">
                Insights
              </h1>
              <p class="app-page-description">
                See how your trackers are growing and changing.
              </p>
            </div>
          </div>
        </header>

        @if (collections.isLoading() && !collections.hasValue()) {
          <div class="loading-state">
            <nz-spin nzSimple />
            <span>Loading insights…</span>
          </div>
        } @else if (collections.error()) {
          <section class="empty-state" role="alert">
            <span class="empty-icon error">
              <nz-icon nzType="disconnect" />
            </span>
            <h2>Insights couldn’t load</h2>
            <p>We couldn’t retrieve your tracker data. Please try again.</p>
            <button
              nz-button
              nzType="primary"
              type="button"
              (click)="collections.reload()"
            >
              <nz-icon nzType="reload" />
              <span>Try again</span>
            </button>
          </section>
        } @else if (all().length === 0) {
          <section class="empty-state">
            <span class="empty-icon">
              <nz-icon nzType="line-chart" />
            </span>
            <h2>Your insights will appear here</h2>
            <p>Create a tracker and add records to start seeing an overview.</p>
            <a nz-button nzType="primary" routerLink="/collections/new">
              <nz-icon nzType="plus" />
              <span>Create a tracker</span>
            </a>
          </section>
        } @else {
          <section class="metrics" aria-label="Tracker totals">
            <article class="metric-card primary">
              <span class="metric-icon"><nz-icon nzType="appstore" /></span>
              <span class="metric-copy">
                <span>Trackers</span>
                <strong>{{ all().length }}</strong>
              </span>
            </article>
            <article class="metric-card">
              <span class="metric-icon"><nz-icon nzType="database" /></span>
              <span class="metric-copy">
                <span>Total records</span>
                <strong>{{ totalRecords() }}</strong>
              </span>
            </article>
            <article class="metric-card">
              <span class="metric-icon"><nz-icon nzType="thunderbolt" /></span>
              <span class="metric-copy">
                <span>Active in last 30 days</span>
                <strong>{{ recentlyActiveCount() }}</strong>
              </span>
            </article>
          </section>

          <section class="charts" aria-label="Tracker charts">
            <article class="chart-card">
              <header class="chart-header">
                <div>
                  <h2 class="app-section-title">Records by tracker</h2>
                  <p class="app-section-description">
                    Your five largest trackers and the remaining total.
                  </p>
                </div>
                <span class="chart-icon"><nz-icon nzType="bar-chart" /></span>
              </header>

              @if (recordDistribution().length > 0) {
                <div class="record-bars">
                  @for (item of recordDistribution(); track item.id ?? item.label) {
                    <div class="record-row">
                      @if (item.id) {
                        <a
                          class="record-name"
                          [routerLink]="['/collections', item.id]"
                          [title]="item.label"
                        >{{ item.label }}</a>
                      } @else {
                        <span class="record-name" [title]="item.label">
                          {{ item.label }}
                        </span>
                      }
                      <span class="record-track">
                        <span
                          class="record-fill"
                          [style.width.%]="item.percent"
                        ></span>
                      </span>
                      <strong>{{ item.value }}</strong>
                    </div>
                  }
                </div>
              } @else {
                <div class="chart-placeholder">
                  <nz-icon nzType="database" />
                  <span>Add records to see tracker comparisons.</span>
                </div>
              }
            </article>

            <article class="chart-card">
              <header class="chart-header">
                <div>
                  <h2 class="app-section-title">Latest tracker activity</h2>
                  <p class="app-section-description">
                    Trackers grouped by the week of their latest activity.
                  </p>
                </div>
                <span class="chart-icon"><nz-icon nzType="line-chart" /></span>
              </header>

              <div
                class="activity-chart"
                role="img"
                [attr.aria-label]="activityChartLabel()"
              >
                @for (week of activityByWeek(); track week.label) {
                  <div
                    class="activity-column"
                    [title]="week.label + ': ' + week.value + ' trackers'"
                  >
                    <strong>{{ week.value || "" }}</strong>
                    <span class="activity-track">
                      <span
                        class="activity-fill"
                        [style.height.%]="week.percent"
                      ></span>
                    </span>
                    <span class="activity-label">{{ week.label }}</span>
                  </div>
                }
              </div>
              <p class="chart-note">
                @if (noRecentActivity()) {
                  No trackers have activity in the last six weeks.
                } @else {
                  Each tracker is counted once, by its most recent activity.
                }
              </p>
            </article>
          </section>

          <section class="detail-section" aria-label="Tracker details">
            <header>
              <div>
                <h2 class="app-section-title">Your trackers</h2>
                <p class="app-section-description">
                  Open a tracker to continue working with its records.
                </p>
              </div>
              <a nz-button nzType="text" routerLink="/">
                Browse all
                <nz-icon nzType="right" />
              </a>
            </header>
            <div class="tracker-list">
              @for (collection of orderedCollections(); track collection.id) {
                <a
                  class="tracker-row"
                  [routerLink]="['/collections', collection.id]"
                >
                  <app-tracker-icon
                    class="tracker-emoji"
                    [icon]="collection.icon"
                  />
                  <span class="tracker-name">{{ collection.name }}</span>
                  <span class="tracker-record-count">
                    {{ collection.recordCount }}
                    {{ collection.recordCount === 1 ? "record" : "records" }}
                  </span>
                  <nz-icon nzType="right" class="tracker-arrow" />
                </a>
              }
            </div>
          </section>
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex: 1 1 0%;
      flex-direction: column;
      min-height: 0;
    }

    .page-scroll {
      flex: 1;
      min-height: 0;
      overflow: auto;
      overscroll-behavior: contain;
    }

    .page-content {
      width: 100%;
      max-width: 1200px;
      margin: 0 auto;
      padding: 28px 24px calc(32px + env(safe-area-inset-bottom));
    }

    .page-header {
      margin-bottom: 20px;
    }

    .title-group {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }

    .title-group h1 {
      margin: 1px 0 2px;
    }

    .title-group p {
      margin: 4px 0 0;
    }

    .metrics {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
    }

    .metric-card,
    .chart-card,
    .detail-section {
      min-width: 0;
      border: 1px solid var(--app-outline);
      border-radius: var(--radius-xl);
      background: var(--app-surface);
      box-shadow: var(--app-shadow-xs);
    }

    .metric-card {
      display: flex;
      align-items: center;
      gap: 13px;
      min-height: 100px;
      padding: 18px;
      transition:
        border-color var(--transition-fast),
        background-color var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    .metric-card.primary {
      border-color: color-mix(in srgb, var(--app-primary) 30%, var(--app-outline));
      background: color-mix(in srgb, var(--app-primary-container) 30%, var(--app-surface));
    }

    .metric-icon,
    .chart-icon {
      display: grid;
      flex: 0 0 42px;
      width: 42px;
      height: 42px;
      place-items: center;
      border-radius: 13px;
      background: var(--app-surface-container);
      color: var(--app-primary);
      font-size: 1rem;
    }

    .primary .metric-icon {
      background: var(--app-primary-container);
      color: var(--app-on-primary-container);
    }

    .metric-copy {
      display: grid;
      gap: 7px;
      min-width: 0;
    }

    .metric-copy > span {
      color: var(--app-text-secondary);
      font-size: 0.82rem;
      font-weight: 500;
      line-height: 1.35;
    }

    .metric-copy strong {
      color: var(--app-text);
      font-size: 1.65rem;
      font-variant-numeric: tabular-nums;
      line-height: 1.1;
      letter-spacing: -0.035em;
    }

    .charts {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: stretch;
      gap: 16px;
      margin-top: 16px;
    }

    .chart-card {
      display: flex;
      flex-direction: column;
      min-height: 280px;
      padding: 20px;
    }

    .chart-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 22px;
    }

    .chart-header > div {
      min-width: 0;
    }

    .chart-header h2,
    .detail-section > header h2 {
      margin: 0;
    }

    .chart-icon {
      flex-basis: 34px;
      width: 34px;
      height: 34px;
      border-radius: 10px;
      font-size: 0.9rem;
    }

    .record-bars {
      display: flex;
      flex-direction: column;
      gap: 13px;
    }

    .record-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(52px, 1.35fr) auto;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .record-name {
      overflow: hidden;
      color: var(--app-text-secondary);
      font-size: 0.78rem;
      text-decoration: none;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    a.record-name:hover {
      color: var(--app-primary);
      text-decoration: underline;
    }

    .record-track,
    .activity-track {
      overflow: hidden;
      border-radius: 999px;
      background: var(--app-surface-container);
    }

    .record-track {
      height: 9px;
    }

    .record-fill {
      display: block;
      height: 100%;
      min-width: 2px;
      border-radius: inherit;
      background: var(--app-primary);
    }

    .record-row strong {
      color: var(--app-text);
      font-size: 0.78rem;
      font-variant-numeric: tabular-nums;
    }

    .activity-chart {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      align-items: end;
      gap: 12px;
      height: 150px;
      margin-top: auto;
    }

    .activity-column {
      display: grid;
      grid-template-rows: 18px minmax(0, 1fr) 30px;
      justify-items: center;
      align-items: end;
      gap: 5px;
      height: 100%;
      min-width: 0;
    }

    .activity-column > strong {
      color: var(--app-text-secondary);
      font-size: 0.72rem;
      font-variant-numeric: tabular-nums;
    }

    .activity-track {
      display: flex;
      align-items: flex-end;
      width: min(100%, 30px);
      height: 100%;
      border-radius: 7px 7px 3px 3px;
    }

    .activity-fill {
      display: block;
      width: 100%;
      min-height: 2px;
      border-radius: inherit;
      background: var(--app-primary);
      transition: height 0.2s ease;
    }

    .activity-label {
      max-width: 100%;
      color: var(--app-text-muted);
      font-size: 0.7rem;
      line-height: 1.2;
      text-align: center;
      overflow-wrap: anywhere;
    }

    .chart-note {
      margin: 16px 0 0;
      color: var(--app-text-muted);
      font-size: 0.75rem;
      line-height: 1.5;
    }

    .chart-placeholder {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 96px;
      color: var(--app-text-muted);
      font-size: 0.8rem;
    }

    .detail-section {
      margin-top: 14px;
      padding: 20px 22px 8px;
    }

    .detail-section > header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      padding-bottom: 14px;
    }

    .detail-section > header p {
      margin-top: 3px;
    }

    .tracker-list {
      border-top: 1px solid var(--app-outline-variant);
    }

    .tracker-row {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 58px;
      border-bottom: 1px solid var(--app-outline-variant);
      color: var(--app-text);
      text-decoration: none;
      transition: color var(--transition-fast);
    }

    .tracker-row:last-child {
      border-bottom: 0;
    }

    .tracker-row:hover .tracker-name,
    .tracker-row:hover .tracker-arrow {
      color: var(--app-primary);
    }

    .tracker-emoji {
      flex: 0 0 30px;
      width: 30px;
      text-align: center;
      font-size: 1.2rem;
    }

    .tracker-name {
      flex: 1 1 auto;
      min-width: 0;
      overflow: hidden;
      font-size: 0.9rem;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .tracker-record-count {
      color: var(--app-text-muted);
      font-size: 0.75rem;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .tracker-arrow {
      color: var(--app-text-muted);
      font-size: 0.72rem;
    }

    .loading-state,
    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }

    .loading-state {
      gap: 12px;
      min-height: 280px;
      color: var(--app-text-muted);
    }

    .empty-state {
      max-width: 440px;
      min-height: 360px;
      margin: 24px auto;
      padding: 30px;
      border: 1px dashed var(--app-outline-variant);
      border-radius: 18px;
      background: var(--app-surface);
    }

    .empty-icon {
      display: grid;
      width: 52px;
      height: 52px;
      place-items: center;
      border-radius: 16px;
      background: var(--app-primary-container);
      color: var(--app-primary);
      font-size: 1.35rem;
    }

    .empty-icon.error {
      background: var(--app-error-container);
      color: var(--app-error);
    }

    .empty-state h2 {
      margin: 16px 0 5px;
      color: var(--app-text);
      font-size: 1.05rem;
    }

    .empty-state p {
      margin: 0 0 18px;
      color: var(--app-text-muted);
      font-size: 0.84rem;
      line-height: 1.5;
    }

    @media (max-width: 767px) {
      .page-content {
        padding: 20px 16px calc(28px + env(safe-area-inset-bottom));
      }

      .page-header {
        margin-bottom: 18px;
      }

      .title-group {
        align-items: flex-start;
        gap: 10px;
      }

      .title-group p {
        max-width: 34ch;
      }

      .metrics {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }

      .metric-card {
        min-height: 84px;
        gap: 10px;
        padding: 13px;
      }

      .metric-icon {
        flex-basis: 34px;
        width: 34px;
        height: 34px;
        border-radius: 11px;
        font-size: 0.9rem;
      }

      .metric-copy > span {
        font-size: 0.76rem;
      }

      .metric-copy strong {
        font-size: 1.35rem;
      }

      .metric-card:last-child {
        grid-column: 1 / -1;
      }

      .charts {
        grid-template-columns: 1fr;
        gap: 12px;
        margin-top: 12px;
      }

      .chart-card {
        min-height: 250px;
        padding: 17px;
      }

      .chart-header {
        margin-bottom: 18px;
      }

      .activity-chart {
        height: 140px;
        gap: 8px;
      }

      .detail-section {
        padding: 16px 16px 4px;
      }

      .detail-section > header {
        gap: 10px;
      }

      .detail-section > header > div {
        min-width: 0;
      }

      .tracker-row {
        gap: 8px;
        min-height: 54px;
      }

      .tracker-record-count {
        font-size: 0.68rem;
      }
    }

    @media (max-width: 380px) {
      .metrics {
        grid-template-columns: 1fr;
      }

      .metric-card:last-child {
        grid-column: auto;
      }

      .activity-chart {
        gap: 5px;
      }
    }

    @media (max-width: 480px) {
      .detail-section > header {
        align-items: flex-start;
        flex-direction: column;
      }
    }
  `,
})
export class InsightsPage {
  protected readonly collections = httpResource<CollectionSummary[]>(
    () => "/api/collections",
  );
  protected readonly all = computed(() => this.collections.value() ?? []);
  protected readonly orderedCollections = computed(() =>
    [...this.all()].sort((a, b) => b.recordCount - a.recordCount),
  );
  protected readonly totalRecords = computed(() =>
    this.all().reduce((sum, collection) => sum + (collection.recordCount ?? 0), 0),
  );
  protected readonly recentlyActiveCount = computed(() => {
    const now = Date.now();
    const cutoff = now - 30 * 24 * 60 * 60 * 1000;
    return this.all().filter((collection) => {
      const timestamp = Date.parse(
        collection.lastActivityAt ?? collection.updatedAt,
      );
      return Number.isFinite(timestamp) && timestamp >= cutoff && timestamp <= now;
    }).length;
  });
  protected readonly recordDistribution = computed(() => {
    const collections = [...this.all()]
      .filter((collection) => collection.recordCount > 0)
      .sort((a, b) => b.recordCount - a.recordCount);
    const top: { id: string | null; label: string; value: number }[] =
      collections.slice(0, 5).map((collection) => ({
      id: collection.id,
      label: collection.name,
      value: collection.recordCount,
      }));
    const rest = collections.slice(5);
    if (rest.length) {
      top.push({
        id: null,
        label: "Other trackers",
        value: rest.reduce((sum, collection) => sum + collection.recordCount, 0),
      });
    }
    const max = Math.max(1, ...top.map((item) => item.value));
    return top.map((item) => ({
      ...item,
      percent: Math.max(2, (item.value / max) * 100),
    }));
  });
  protected readonly activityByWeek = computed(() => {
    const today = new Date();
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const weeks = Array.from({ length: 6 }, (_, index) => {
      const start = new Date(monday);
      start.setDate(monday.getDate() - (5 - index) * 7);
      const end = new Date(start);
      end.setDate(start.getDate() + 7);
      return {
        start,
        end,
        label: index === 5 ? "This week" : this.weekLabel(start),
        value: 0,
      };
    });

    for (const collection of this.all()) {
      const raw = collection.lastActivityAt ?? collection.updatedAt;
      const timestamp = raw ? Date.parse(raw) : Number.NaN;
      if (!Number.isFinite(timestamp)) continue;
      const week = weeks.find(
        (candidate) =>
          timestamp >= candidate.start.getTime() &&
          timestamp < candidate.end.getTime(),
      );
      if (week) week.value += 1;
    }

    const max = Math.max(1, ...weeks.map((week) => week.value));
    return weeks.map((week) => ({
      ...week,
      percent: week.value === 0 ? 0 : Math.max(5, (week.value / max) * 100),
    }));
  });
  protected readonly noRecentActivity = computed(() =>
    this.activityByWeek().every((week) => week.value === 0),
  );

  protected activityChartLabel(): string {
    return this.activityByWeek()
      .map((week) => `${week.label}: ${week.value} trackers`)
      .join(". ");
  }

  private weekLabel(date: Date): string {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
    }).format(date);
  }
}
