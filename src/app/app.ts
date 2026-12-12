import {
  AfterViewInit,
  Component,
  TemplateRef,
  inject,
  viewChild,
} from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzNotificationComponent } from "ng-zorro-antd/notification";
import { AppUpdateService } from "./core/app-update.service";
import { ThemeService } from "./core/theme.service";

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NzButtonModule],
  template: `
    <router-outlet />
    <ng-template #updateActions let-notification>
      <div class="app-update-actions">
        <button
          nz-button
          nzType="primary"
          [nzLoading]="updates.updating()"
          (click)="updates.updateNow()"
        >
          {{ updates.updating() ? "Updating..." : "Update Now" }}
        </button>
        <button
          nz-button
          nzType="default"
          [disabled]="updates.updating()"
          (click)="notification.close()"
        >
          Later
        </button>
      </div>
    </ng-template>
  `,
  styles: [
    `
      .app-update-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 12px;
      }
    `,
  ],
})
export class App implements AfterViewInit {
  // Instantiating the service applies the saved theme.
  private readonly theme = inject(ThemeService);
  readonly updates = inject(AppUpdateService);
  private readonly updateActions = viewChild.required<
    TemplateRef<{ $implicit: NzNotificationComponent }>
  >("updateActions");

  ngAfterViewInit(): void {
    this.updates.start(this.updateActions());
  }
}
