import { Component, computed, inject, signal } from "@angular/core";
import { FormField, email, form, required } from "@angular/forms/signals";
import { RouterLink } from "@angular/router";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzFormModule } from "ng-zorro-antd/form";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzInputModule } from "ng-zorro-antd/input";
import { AuthService } from "../../core/auth.service";
import { problemMessage } from "../../core/http-errors";
import { AuthLayout } from "../../shared/auth-layout";

type ErrorState = { touched(): boolean; errors(): readonly { kind: string }[] };

@Component({
  selector: "app-forgot-password",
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
      heading="Reset your password"
      subheading="Enter the email associated with your account and we'll send recovery instructions."
    >
      @if (submitted()) {
        <div class="flex flex-col gap-5" role="status" aria-live="polite">
          <div
            class="flex items-start gap-3 rounded-xl border border-(--app-outline) bg-(--app-surface-container) p-4"
          >
            <div
              class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-(--app-primary-container) text-(--app-primary)"
              aria-hidden="true"
            >
              <nz-icon nzType="mail" class="text-lg" />
            </div>
            <div class="flex flex-col gap-1">
              <p class="m-0 text-sm font-semibold text-(--app-text)">
                Check your inbox
              </p>
              <p class="m-0 text-sm leading-relaxed text-(--app-text-secondary)">
                {{ genericMessage() }}
              </p>
            </div>
          </div>

          <p class="m-0 text-xs leading-relaxed text-(--app-text-muted)">
            Didn't receive an email within a couple of minutes? Check your spam
            folder or try again with your registered email address.
          </p>

          <div class="flex flex-col gap-2.5">
            <a
              routerLink="/login"
              nz-button
              nzType="primary"
              nzBlock
              class="flex items-center justify-center gap-2"
            >
              <nz-icon nzType="arrow-left" />
              <span>Back to sign in</span>
            </a>

            <button
              nz-button
              nzType="default"
              nzBlock
              type="button"
              (click)="tryAnotherEmail()"
            >
              Use a different email
            </button>
          </div>
        </div>
      } @else {
        <form
          (submit)="submit($event)"
          novalidate
          class="flex flex-col gap-5"
        >
          <div class="flex flex-col gap-1.5">
            <label for="forgot-email" class="text-sm font-medium text-text">
              Email address
            </label>
            <nz-form-item class="mb-0!">
              <nz-form-control [nzErrorTip]="emailError() || ''">
                <input
                  id="forgot-email"
                  nz-input
                  type="email"
                  autocomplete="email"
                  [formField]="f.email"
                  placeholder="you@example.com"
                />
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
            {{ busy() ? "Sending reset link…" : "Send reset link" }}
          </button>
        </form>

        <p class="mt-5! mb-0! text-center text-sm text-text-muted">
          Remembered your password?
          <a routerLink="/login" class="font-medium text-primary hover:underline">
            Back to sign in
          </a>
        </p>
      }
    </app-auth-layout>
  `,
})
export class ForgotPasswordComponent {
  private readonly auth = inject(AuthService);

  protected readonly model = signal({ email: "" });
  protected readonly f = form(this.model, (path) => {
    required(path.email);
    email(path.email);
  });

  protected readonly busy = signal(false);
  protected readonly attempted = signal(false);
  protected readonly submitted = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly genericMessage = signal(
    "If an account exists with this email address, you will receive a password reset link.",
  );

  protected readonly emailError = computed(() =>
    this.message(this.f.email(), {
      required: "Enter your email address.",
      email: "Enter a valid email address.",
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

  protected tryAnotherEmail(): void {
    this.submitted.set(false);
    this.attempted.set(false);
    this.serverError.set(null);
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.attempted.set(true);
    if (this.f.email().invalid()) return;

    this.busy.set(true);
    this.serverError.set(null);
    try {
      const res = await this.auth.forgotPassword(this.model().email.trim());
      if (res?.message) {
        this.genericMessage.set(res.message);
      }
      this.submitted.set(true);
    } catch (err) {
      this.serverError.set(
        problemMessage(err, "Could not process your request right now."),
      );
    } finally {
      this.busy.set(false);
    }
  }
}
