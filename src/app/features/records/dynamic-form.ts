import {
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from "@angular/core";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzIconModule } from "ng-zorro-antd/icon";
import { safeHttpUrl } from "../../core/format";
import { Field, RecordReference } from "../../core/models";
import { isEmptyRichText, isRichTextDoc } from "../../core/rich-text.utils";
import { DynamicField } from "./dynamic-field";

function isEmpty(v: unknown): boolean {
  if (isRichTextDoc(v)) return isEmptyRichText(v);
  return (
    v === null ||
    v === undefined ||
    v === "" ||
    (Array.isArray(v) && v.length === 0)
  );
}

function isComputedField(type: Field["type"]): boolean {
  return type === "formula" || type === "lookup" || type === "rollup";
}

function buildInitial(
  fields: Field[],
  initial: Record<string, unknown> | null,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const v = initial?.[f.key];
    if (v !== undefined) {
      out[f.key] = v;
    } else if (f.type === "boolean") {
      out[f.key] = false;
    } else if (f.type === "richText" && f.config?.defaultValue) {
      out[f.key] = structuredClone(f.config.defaultValue);
    } else {
      out[f.key] = null;
    }
  }
  return out;
}

/** One generic form for every collection: the fields array is the only input that varies. */
@Component({
  selector: "app-dynamic-form",
  imports: [DynamicField, NzButtonModule, NzIconModule],
  template: `
    <form
      (submit)="onSubmit($event)"
      (keydown.control.enter)="onShortcutSubmit($event)"
      (keydown.meta.enter)="onShortcutSubmit($event)"
      novalidate
      class="form-layout"
    >
      <div class="fields-list">
        @for (f of fields(); track f.id) {
          <div class="field-item">
            <app-dynamic-field
              [field]="f"
              [value]="values()[f.key]"
              (valueChange)="setValue(f.key, $event)"
              [error]="errorFor(f)"
              [references]="references()"
            />
          </div>
        }
      </div>

      @if (attempted() && errorCount() > 0) {
        <div class="form-alert" role="alert">
          <nz-icon
            nzType="exclamation-circle"
            class="alert-icon"
            aria-hidden="true"
          />
          <span>
            Please correct the
            {{
              errorCount() === 1 ? "required field" : errorCount() + " fields"
            }}
            highlighted above.
          </span>
        </div>
      }

      @if (showActions()) {
        <div class="flex justify-between">
          <button
            nz-button
            nzType="default"
            type="button"
            [disabled]="saving()"
            (click)="cancelled.emit()"
          >
            Cancel
          </button>
          <button
            nz-button
            nzType="primary"
            type="submit"
            [nzLoading]="saving()"
            [disabled]="saving()"
          >
            {{ saving() ? "Saving…" : submitLabel() }}
          </button>
        </div>
      }
    </form>
  `,
  styles: `
    :host {
      display: block;
    }

    .form-layout {
      display: flex;
      flex-direction: column;
    }

    /* ---------------- fields ---------------- */
    .fields-list {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .field-item {
      width: 100%;
    }

    /* ---------------- validation summary ---------------- */
    .form-alert {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 12px;
      padding: 12px 16px;
      border-radius: 12px;
      background: var(--app-error-container, #ffdad6);
      color: var(--app-on-error-container, #410002);
      font-size: 0.875rem;
      font-weight: 500;
      line-height: 1.4;
    }
    .alert-icon {
      font-size: 20px;
      flex: none;
    }

    @media (max-width: 600px) {
      .fields-list {
        gap: 14px;
      }

      .actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }
      .cancel-btn,
      .submit-btn {
        width: 100%;
        min-height: 44px;
        justify-content: center;
      }
    }

    @media (max-width: 380px) {
      .actions {
        grid-template-columns: 1fr;
      }
      .cancel-btn {
        order: 2;
      }
      .submit-btn {
        order: 1;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .cancel-btn,
      .submit-btn {
        transition: none;
      }
    }
  `,
})
export class DynamicForm {
  readonly fields = input.required<Field[]>();
  readonly initial = input<Record<string, unknown> | null>(null);
  readonly references = input<Record<string, RecordReference>>({});
  readonly serverErrors = input<Record<string, string[]>>({});
  readonly saving = input(false);
  readonly submitLabel = input("Save");
  readonly showActions = input(true);

  readonly submitted = output<Record<string, unknown>>();
  readonly cancelled = output<void>();

  /** Re-seeds whenever the field list or the initial record changes. */
  protected readonly values = linkedSignal<Record<string, unknown>>(() =>
    buildInitial(this.fields(), this.initial()),
  );
  protected readonly attempted = linkedSignal<boolean>(() => {
    this.fields();
    return false;
  });
  private readonly edited = linkedSignal<ReadonlySet<string>>(() => {
    this.serverErrors();
    return new Set<string>();
  });

  protected readonly clientErrors = computed(() => {
    const errors: Record<string, string> = {};
    const values = this.values();
    for (const f of this.fields()) {
      if (isComputedField(f.type)) continue;
      const v = values[f.key];
      if (isEmpty(v)) {
        if (f.required && f.type !== "boolean")
          errors[f.key] = `${f.name} is required.`;
        continue;
      }
      if (
        (f.type === "number" || f.type === "currency") &&
        typeof v === "number"
      ) {
        if (f.config.min != null && v < f.config.min)
          errors[f.key] = `Must be at least ${f.config.min}.`;
        else if (f.config.max != null && v > f.config.max)
          errors[f.key] = `Must be at most ${f.config.max}.`;
      }
      if (f.type === "url" && !safeHttpUrl(v))
        errors[f.key] =
          "Enter a full web address starting with http:// or https://.";
    }
    return errors;
  });

  protected readonly errorCount = computed(
    () => Object.keys(this.clientErrors()).length,
  );

  protected errorFor(f: Field): string | null {
    if (this.attempted() && this.clientErrors()[f.key])
      return this.clientErrors()[f.key];
    if (this.edited().has(f.key)) return null;
    return this.serverErrors()[f.key]?.[0] ?? null;
  }

  protected setValue(key: string, value: unknown): void {
    this.values.update((v) => ({ ...v, [key]: value }));
    this.edited.update((s) => new Set([...s, key])); // editing a field dismisses its server error
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.submit();
  }

  protected onShortcutSubmit(event: Event): void {
    if (this.saving()) return;
    event.preventDefault();
    this.submit();
  }

  submit(): void {
    this.attempted.set(true);
    if (Object.keys(this.clientErrors()).length > 0) return;

    const out: Record<string, unknown> = {};
    const values = this.values();
    for (const f of this.fields()) {
      if (isComputedField(f.type)) continue;
      out[f.key] = isEmpty(values[f.key]) ? null : values[f.key]; // null clears a value on PATCH
    }
    this.submitted.emit(out);
  }
}
