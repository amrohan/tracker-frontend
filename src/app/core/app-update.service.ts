import { DestroyRef, Injectable, TemplateRef, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { SwUpdate, VersionReadyEvent } from "@angular/service-worker";
import {
  NzNotificationComponent,
  NzNotificationService,
} from "ng-zorro-antd/notification";
import { filter, fromEvent, interval, merge } from "rxjs";
import { Notify } from "./notify.service";

const UPDATE_CHECK_INTERVAL = 5 * 60 * 1000;
const UPDATE_NOTIFICATION_KEY = "app-update-available";

@Injectable({ providedIn: "root" })
export class AppUpdateService {
  readonly updating = signal(false);

  private readonly swUpdate = inject(SwUpdate);
  private readonly notifications = inject(NzNotificationService);
  private readonly notify = inject(Notify);
  private readonly destroyRef = inject(DestroyRef);

  private started = false;
  private checking = false;
  private lastNotifiedHash: string | null = null;
  private notificationId: string | null = null;
  private actionsTemplate?: TemplateRef<{ $implicit: NzNotificationComponent }>;

  start(
    actionsTemplate: TemplateRef<{ $implicit: NzNotificationComponent }>,
  ): void {
    if (this.started || !this.swUpdate.isEnabled) return;

    this.started = true;
    this.actionsTemplate = actionsTemplate;

    this.swUpdate.versionUpdates
      .pipe(
        filter(
          (event): event is VersionReadyEvent => event.type === "VERSION_READY",
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => this.showUpdate(event.latestVersion.hash));

    merge(
      interval(UPDATE_CHECK_INTERVAL),
      fromEvent(document, "visibilitychange").pipe(
        filter(() => document.visibilityState === "visible"),
      ),
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => void this.checkForUpdate());

    void this.checkForUpdate();
  }

  async updateNow(): Promise<void> {
    if (this.updating()) return;

    this.updating.set(true);
    try {
      const activated = await this.swUpdate.activateUpdate();
      if (activated) {
        window.location.reload();
      } else {
        this.notify.error("The update could not be activated. Please try again.");
      }
    } catch {
      this.notify.error("The update could not be activated. Please try again.");
    } finally {
      this.updating.set(false);
    }
  }

  private async checkForUpdate(): Promise<void> {
    if (!this.swUpdate.isEnabled || this.checking) return;

    this.checking = true;
    try {
      await this.swUpdate.checkForUpdate();
    } catch {
      // Background checks are best-effort; network failures must not interrupt the app.
    } finally {
      this.checking = false;
    }
  }

  private showUpdate(versionHash: string): void {
    if (versionHash === this.lastNotifiedHash || !this.actionsTemplate) return;

    this.lastNotifiedHash = versionHash;
    if (this.notificationId) {
      this.notifications.remove(this.notificationId);
    }

    const notification = this.notifications.info(
      "New version available",
      "A new version of Personal Tracker is ready. Update now to get the latest improvements.",
      {
        nzButton: this.actionsTemplate,
        nzDuration: 0,
        nzKey: UPDATE_NOTIFICATION_KEY,
        nzPlacement: "topRight",
      },
    );
    this.notificationId = notification.messageId;
    notification.onClose
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.notificationId === notification.messageId) {
          this.notificationId = null;
        }
      });
  }
}
