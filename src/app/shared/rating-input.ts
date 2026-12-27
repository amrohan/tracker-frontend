import { Component, input, model } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { NzRateModule } from "ng-zorro-antd/rate";

@Component({
  selector: "app-rating-input",
  imports: [FormsModule, NzRateModule],
  template: `
    <div class="rating-wrap" [class.is-compact]="compact()" [attr.aria-label]="label()">
      <nz-rate
        [ngModel]="value()"
        (ngModelChange)="value.set($event)"
        [nzCount]="max()"
        [nzAllowClear]="true"
        class="custom-rate"
      />
      @if (value()) {
        <button type="button" class="clear-btn" (click)="value.set(null)" aria-label="Clear rating">
          Clear
        </button>
      }
    </div>
  `,
  styles: `
    .rating-wrap {
      display: inline-flex;
      align-items: center;
      flex-wrap: nowrap;
      gap: 8px;
      max-width: 100%;
    }

    .custom-rate {
      color: #f59e0b;
      font-size: 18px;
      line-height: 1;
      white-space: nowrap;
      flex: none;
    }

    .rating-wrap.is-compact {
      gap: 6px;
    }

    .rating-wrap.is-compact .custom-rate {
      font-size: 16px;
    }

    .rating-wrap.is-compact ::ng-deep .ant-rate-star:not(:last-child) {
      margin-right: 4px;
    }

    .clear-btn {
      background: none;
      border: 0;
      cursor: pointer;
      color: var(--app-text-muted);
      font-size: 0.72rem;
      font-weight: 500;
      text-decoration: underline;
      white-space: nowrap;
      flex: none;
      padding: 2px 3px;
      border-radius: var(--radius-xs);
      transition: color var(--transition-fast);

      &:hover {
        color: var(--app-error);
      }
    }
  `,
})
export class RatingInput {
  readonly value = model<number | null>(null);
  readonly max = input(5);
  readonly label = input("Rating");
  readonly compact = input(false);
}
