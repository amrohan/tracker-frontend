import {
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import {
  FormField,
  form,
  minLength,
  required,
  validate,
} from "@angular/forms/signals";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { map } from "rxjs";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzFormModule } from "ng-zorro-antd/form";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzInputModule } from "ng-zorro-antd/input";
import { AuthService } from "../../core/auth.service";
import { fieldErrors, problemMessage } from "../../core/http-errors";
import { AuthLayout } from "../../shared/auth-layout";

type ErrorState = { touched(): boolean; errors(): readonly { kind: string }[] };

interface PasswordRule {
  label: string;
  met: boolean;
}

@Component({
  selector: "app-reset-password",
  imports: [
    FormField,
    NzFormModule,
    NzInputModule,
    NzButtonModule,
    NzIconModule,
    RouterLink,
    AuthLayout,
  ],
  template: `
    <app-auth-layout
      heading="Choose a new password"
      subheading="Create a strong, unique password for your Personal Tracker account."
    >
      @if (resetDone()) {
        <div class="flex flex-col gap-5" role="status" aria-live="polite">
          <div
            class="flex items-start gap-3 rounded-xl border border-(--app-outline) bg-(--app-success-container) p-4 text-(--app-on-success-container)"
          >
            <nz-icon
              nzType="check-circle"
              nzTheme="fill"
              class="mt-0.5 shrink-0 text-lg"
            />
            <div class="flex flex-col gap-1">
              <p class="m-0 text-sm font-semibold">Password updated</p>
              <p class="m-0 text-sm leading-relaxed">
                {{ successMessage() }}
              </p>
            </div>
          </div>

          <p class="m-0 text-xs text-(--app-text-muted)">
            Redirecting you to sign in…
          </p>

          <a
            routerLink="/login"
            [queryParams]="{ reset: 'success' }"
            nz-button
            nzType="primary"
            nzBlock
          >
            Sign in now
          </a>
        </div>
      } @else if (tokenInvalid()) {
        <div class="flex flex-col gap-5" role="alert">
          <div
            class="flex items-start gap-3 rounded-xl bg-error-container p-4 text-on-error-container"
          >
            <nz-icon
              nzType="exclamation-circle"
              nzTheme="fill"
              class="mt-0.5 shrink-0 text-lg"
            />
            <div class="flex flex-col gap-1">
              <p class="m-0 text-sm font-semibold">
                Reset link invalid or expired
              </p>
              <p class="m-0 text-sm leading-relaxed">
                {{
                  tokenErrorText() ||
                    "This password reset link is missing, invalid, or has expired. Please request a new reset link."
                }}
              </p>
            </div>
          </div>

          <div class="flex flex-col gap-2.5">
            <a
              routerLink="/forgot-password"
              nz-button
              nzType="primary"
              nzBlock
            >
              Request a new reset link
            </a>
            <a
              routerLink="/login"
              nz-button
              nzType="default"
              nzBlock
            >
              Back to sign in
            </a>
          </div>
        </div>
      } @else {
        <form
          (submit)="submit($event)"
          novalidate
          class="flex flex-col gap-5"
        >
          <!-- New Password -->
          <div class="flex flex-col gap-1.5">
            <label for="reset-new-password" class="text-sm font-medium text-text">
              New password
            </label>
            <nz-form-item class="mb-0!">
              <nz-form-control [nzErrorTip]="newPasswordError() || ''">
                <nz-input-password>
                  <input
                    id="reset-new-password"
                    nz-input
                    type="password"
                    autocomplete="new-password"
                    [formField]="f.newPassword"
                    placeholder="Enter a strong password"
                  />
                </nz-input-password>
              </nz-form-control>
            </nz-form-item>
          </div>

          <!-- Strength meter + live checklist -->
          <div
            class="rounded-xl border border-(--app-outline) bg-(--app-surface-container) p-3.5"
          >
            <div class="mb-2 flex items-center justify-between text-xs">
              <span class="font-medium text-(--app-text-secondary)">
                Password strength
              </span>
              <span class="font-semibold" [class]="strengthColorClass()">
                {{ strengthLabel() }}
              </span>
            </div>
            <div
              class="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-(--app-outline)"
              aria-hidden="true"
            >
              <div
                class="h-full transition-all duration-200"
                [class]="strengthBarClass()"
                [style.width.%]="strengthPercent()"
              ></div>
            </div>
            <ul class="m-0 grid list-none grid-cols-1 gap-1.5 p-0 sm:grid-cols-2">
              @for (rule of rules(); track rule.label) {
                <li
                  class="flex items-center gap-1.5 text-xs"
                  [class.text-(--app-success)]="rule.met"
                  [class.text-(--app-text-muted)]="!rule.met"
                >
                  <nz-icon
                    [nzType]="rule.met ? 'check-circle' : 'info-circle'"
                    [nzTheme]="rule.met ? 'fill' : 'outline'"
                    class="shrink-0 text-xs"
                  />
                  <span>{{ rule.label }}</span>
                </li>
              }
            </ul>
          </div>

          <!-- Confirm Password -->
          <div class="flex flex-col gap-1.5">
            <label
              for="reset-confirm-password"
              class="text-sm font-medium text-text"
            >
              Confirm new password
            </label>
            <nz-form-item class="mb-0!">
              <nz-form-control [nzErrorTip]="confirmPasswordError() || ''">
                <nz-input-password>
                  <input
                    id="reset-confirm-password"
                    nz-input
                    type="password"
                    autocomplete="new-password"
                    [formField]="f.confirmPassword"
                    placeholder="Re-enter your new password"
                  />
                </nz-input-password>
              </nz-form-control>
            </nz-form-item>
          </div>

          @if (serverError(); as msg) {
            <p
              class="m-0 flex items-center gap-2 rounded-xl bg-error-container px-3.5 py-2.5 text-sm text-on-error-container"
              role="alert"
            >
              <nz-icon
                nzType="exclamation-circle"
                nzTheme="fill"
                class="shrink-0"
              />
              {{ msg }}
            </p>
          }

          <button
            nz-button
            nzType="primary"
            nzBlock
            type="submit"
            [nzLoading]="busy()"
            [disabled]="busy()"
          >
            {{ busy() ? "Resetting password…" : "Reset password" }}
          </button>
        </form>

        <p class="mt-5! mb-0! text-center text-sm text-text-muted">
          <a routerLink="/login" class="font-medium text-primary hover:underline">
            Back to sign in
          </a>
        </p>
      }
    </app-auth-layout>
  `,
})
export class ResetPasswordComponent {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly tokenParam = toSignal(
    this.route.queryParamMap.pipe(
      map((params) => (params.get("token") ?? "").trim()),
    ),
    {
      initialValue: (
        this.route.snapshot.queryParamMap.get("token") ?? ""
      ).trim(),
    },
  );

  protected readonly model = signal({
    newPassword: "",
    confirmPassword: "",
  });

  protected readonly f = form(this.model, (path) => {
    required(path.newPassword);
    minLength(path.newPassword, 8);
    validate(path.newPassword, ({ value }) => {
      const v = value();
      if (!v) return null;
      if (!/[A-Z]/.test(v)) return { kind: "uppercase" };
      if (!/[a-z]/.test(v)) return { kind: "lowercase" };
      if (!/[0-9]/.test(v)) return { kind: "digit" };
      if (!/[^A-Za-z0-9]/.test(v)) return { kind: "special" };
      return null;
    });
    required(path.confirmPassword);
    validate(path.confirmPassword, ({ value }) => {
      const confirm = value();
      if (!confirm) return null;
      return confirm === this.model().newPassword ? null : { kind: "mismatch" };
    });
  });

  protected readonly busy = signal(false);
  protected readonly attempted = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly tokenRejected = signal(false);
  protected readonly tokenErrorText = signal<string | null>(null);
  protected readonly resetDone = signal(false);
  protected readonly successMessage = signal(
    "Your password has been reset successfully. You can now sign in with your new password.",
  );

  protected readonly tokenInvalid = computed(
    () => !this.tokenParam() || this.tokenRejected(),
  );

  protected readonly rules = computed<PasswordRule[]>(() => {
    const pw = this.model().newPassword;
    return [
      { label: "8+ characters", met: pw.length >= 8 },
      { label: "Uppercase letter", met: /[A-Z]/.test(pw) },
      { label: "Lowercase letter", met: /[a-z]/.test(pw) },
      { label: "Number (0-9)", met: /[0-9]/.test(pw) },
      { label: "Special character", met: /[^A-Za-z0-9]/.test(pw) },
    ];
  });

  private readonly metCount = computed(
    () => this.rules().filter((r) => r.met).length,
  );

  protected readonly strengthPercent = computed(() =>
    this.model().newPassword.length === 0 ? 0 : (this.metCount() / 5) * 100,
  );

  protected readonly strengthLabel = computed(() => {
    if (this.model().newPassword.length === 0) return "Enter password";
    const count = this.metCount();
    if (count <= 2) return "Weak";
    if (count === 3) return "Fair";
    if (count === 4) return "Good";
    return "Strong";
  });

  protected readonly strengthColorClass = computed(() => {
    const count = this.metCount();
    if (this.model().newPassword.length === 0) return "text-(--app-text-muted)";
    if (count <= 2) return "text-(--app-error)";
    if (count <= 4) return "text-(--app-warning)";
    return "text-(--app-success)";
  });

  protected readonly strengthBarClass = computed(() => {
    const count = this.metCount();
    if (count <= 2) return "bg-(--app-error)";
    if (count <= 4) return "bg-(--app-warning)";
    return "bg-(--app-success)";
  });

  protected readonly newPasswordError = computed(() =>
    this.message(this.f.newPassword(), {
      required: "Enter a new password.",
      minLength: "Password must be at least 8 characters.",
      uppercase: "Include at least one uppercase letter.",
      lowercase: "Include at least one lowercase letter.",
      digit: "Include at least one number.",
      special: "Include at least one special character.",
    }),
  );

  protected readonly confirmPasswordError = computed(() =>
    this.message(this.f.confirmPassword(), {
      required: "Confirm your new password.",
      mismatch: "Passwords do not match.",
    }),
  );

  private message(
    state: ErrorState,
    texts: Record<string, string>,
  ): string | null {
    if (!this.attempted() && !state.touched()) return null;
    const kind = state.errors()[0]?.kind;
    return kind ? (texts[kind] ?? "This value is not valid.") : null;
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.attempted.set(true);

    const token = this.tokenParam();
    if (!token) {
      this.tokenRejected.set(true);
      return;
    }

    if (
      this.f.newPassword().invalid() ||
      this.f.confirmPassword().invalid() ||
      this.model().newPassword !== this.model().confirmPassword
    ) {
      return;
    }

    this.busy.set(true);
    this.serverError.set(null);
    try {
      const res = await this.auth.resetPassword({
        token,
        newPassword: this.model().newPassword,
      });
      if (res?.message) {
        this.successMessage.set(res.message);
      }
      this.resetDone.set(true);

      const timer = setTimeout(() => {
        void this.router.navigate(["/login"], {
          queryParams: { reset: "success" },
          replaceUrl: true,
        });
      }, 2000);
      this.destroyRef.onDestroy(() => clearTimeout(timer));
    } catch (err) {
      const errors = fieldErrors(err);
      if (errors["token"]?.length) {
        this.tokenErrorText.set(errors["token"][0]);
        this.tokenRejected.set(true);
      } else {
        this.serverError.set(
          problemMessage(err, "Could not reset your password."),
        );
      }
    } finally {
      this.busy.set(false);
    }
  }
}
