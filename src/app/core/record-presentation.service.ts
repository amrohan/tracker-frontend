import { Injectable, inject, signal } from "@angular/core";
import { LocalStorageService } from "./local-storage.service";

export type RecordOpeningMode = "drawer" | "modal" | "page";

export interface RecordOpeningOption {
  value: RecordOpeningMode;
  label: string;
  description: string;
  icon: string;
}

export const RECORD_OPENING_STORAGE_KEY = "pt-record-opening-mode";

export const RECORD_OPENING_OPTIONS: readonly RecordOpeningOption[] = [
  {
    value: "drawer",
    label: "Side drawer",
    description: "Slide-over panel on desktop and bottom sheet on mobile.",
    icon: "menu",
  },
  {
    value: "modal",
    label: "Centered modal",
    description: "Focused dialog centered over your tracker.",
    icon: "appstore",
  },
  {
    value: "page",
    label: "Dedicated page",
    description: "Full page view with a stable, shareable URL.",
    icon: "file-text",
  },
];

function isRecordOpeningMode(value: unknown): value is RecordOpeningMode {
  return value === "drawer" || value === "modal" || value === "page";
}

@Injectable({ providedIn: "root" })
export class RecordPresentationService {
  private readonly storage = inject(LocalStorageService);

  readonly mode = signal<RecordOpeningMode>(this.readMode());

  setMode(mode: RecordOpeningMode): void {
    this.mode.set(mode);
    this.storage.setItem(RECORD_OPENING_STORAGE_KEY, mode);
  }

  private readMode(): RecordOpeningMode {
    const stored = this.storage.getItem<unknown>(RECORD_OPENING_STORAGE_KEY);
    return isRecordOpeningMode(stored) ? stored : "drawer";
  }
}
