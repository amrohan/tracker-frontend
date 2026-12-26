import { Component, computed, input } from "@angular/core";
import type { IconDefinition } from "@ant-design/icons-angular";
import {
  AccountBookOutline,
  AimOutline,
  AlertOutline,
  AmazonOutline,
  AndroidOutline,
  AppleOutline,
  ApartmentOutline,
  AudioOutline,
  BankOutline,
  BarcodeOutline,
  BellOutline,
  BookOutline,
  BugOutline,
  BuildOutline,
  CalculatorOutline,
  CarryOutOutline,
  ChromeOutline,
  CloudDownloadOutline,
  CloudServerOutline,
  CloudSyncOutline,
  ClusterOutline,
  CodeOutline,
  CommentOutline,
  ContactsOutline,
  ContainerOutline,
  CopyrightOutline,
  CreditCardOutline,
  CrownOutline,
  DashboardOutline,
  DiscordOutline,
  DesktopOutline,
  EnvironmentOutline,
  ExperimentOutline,
  FacebookOutline,
  FastForwardOutline,
  FileAddOutline,
  FileDoneOutline,
  FileExcelOutline,
  FileExclamationOutline,
  FileGifOutline,
  FileJpgOutline,
  FileMarkdownOutline,
  FilePptOutline,
  FileProtectOutline,
  FileSearchOutline,
  FileSyncOutline,
  FileUnknownOutline,
  FileWordOutline,
  FileZipOutline,
  FireOutline,
  FlagOutline,
  ForkOutline,
  GifOutline,
  GiftOutline,
  GithubOutline,
  GoldOutline,
  GoogleOutline,
  GroupOutline,
  HeatMapOutline,
  HighlightOutline,
  HourglassOutline,
  Html5Outline,
  IdcardOutline,
  InstagramOutline,
  InsuranceOutline,
  InteractionOutline,
  LayoutOutline,
  LikeOutline,
  LinuxOutline,
  ManOutline,
  MessageOutline,
  MobileOutline,
  MonitorOutline,
  MoonOutline,
  NotificationOutline,
  OpenAIOutline,
  PaperClipOutline,
  PayCircleOutline,
  PhoneOutline,
  PieChartOutline,
  PlayCircleOutline,
  ProductOutline,
  ProfileOutline,
  PushpinOutline,
  QuestionCircleOutline,
  RadarChartOutline,
  RobotOutline,
  ScanOutline,
  ScheduleOutline,
  SendOutline,
  ShopOutline,
  ShoppingOutline,
  SkinOutline,
  SlackOutline,
  SmileOutline,
  SolutionOutline,
  SoundOutline,
  SpotifyOutline,
  SunOutline,
  TagOutline,
  TagsOutline,
  ThunderboltOutline,
  TikTokOutline,
  ToolOutline,
  TranslationOutline,
  TruckOutline,
  VideoCameraOutline,
  WarningOutline,
  WifiOutline,
  WindowsOutline,
  WomanOutline,
  WhatsAppOutline,
  YoutubeOutline,
  ZoomInOutline,
  ZoomOutOutline,
} from "@ant-design/icons-angular/icons";
import { NzIconModule } from "ng-zorro-antd/icon";

export interface TrackerIconOption {
  id: string;
  label: string;
  nzType: string;
  emoji: string;
  category: string;
  popular?: boolean;
}

interface AdditionalIcon {
  definition: IconDefinition;
  id: string;
  label: string;
  category: string;
}

const categoryFallbacks: Record<string, string> = {
  People: "👥",
  Places: "📍",
  Work: "💼",
  Nature: "🌿",
  Media: "🖼️",
  Symbols: "✨",
  Objects: "📦",
  Apps: "💻",
};

const additionalIcons: AdditionalIcon[] = [
  { definition: AccountBookOutline, id: "pt:account-book", label: "Account book", category: "Work" },
  { definition: AimOutline, id: "pt:aim", label: "Aim", category: "Symbols" },
  { definition: AlertOutline, id: "pt:alert", label: "Alert", category: "Symbols" },
  { definition: ApartmentOutline, id: "pt:apartment", label: "Apartment", category: "Places" },
  { definition: AudioOutline, id: "pt:audio", label: "Audio", category: "Media" },
  { definition: BankOutline, id: "pt:bank", label: "Bank", category: "Work" },
  { definition: BarcodeOutline, id: "pt:barcode", label: "Barcode", category: "Objects" },
  { definition: BellOutline, id: "pt:bell", label: "Bell", category: "Objects" },
  { definition: BookOutline, id: "pt:book-outline", label: "Book", category: "Media" },
  { definition: BugOutline, id: "pt:bug", label: "Bug", category: "Nature" },
  { definition: BuildOutline, id: "pt:build", label: "Build", category: "Work" },
  { definition: CalculatorOutline, id: "pt:calculator", label: "Calculator", category: "Work" },
  { definition: CarryOutOutline, id: "pt:carry-out", label: "Task complete", category: "Work" },
  { definition: ClusterOutline, id: "pt:cluster", label: "Cluster", category: "Work" },
  { definition: CodeOutline, id: "pt:code", label: "Code", category: "Objects" },
  { definition: CommentOutline, id: "pt:comment", label: "Comment", category: "People" },
  { definition: ContactsOutline, id: "pt:contacts", label: "Contacts", category: "People" },
  { definition: ContainerOutline, id: "pt:container", label: "Container", category: "Objects" },
  { definition: CopyrightOutline, id: "pt:copyright", label: "Copyright", category: "Symbols" },
  { definition: CrownOutline, id: "pt:crown", label: "Crown", category: "Symbols" },
  { definition: CreditCardOutline, id: "pt:credit-card", label: "Credit card", category: "Work" },
  { definition: DashboardOutline, id: "pt:dashboard", label: "Dashboard", category: "Work" },
  { definition: DesktopOutline, id: "pt:desktop", label: "Desktop", category: "Objects" },
  { definition: EnvironmentOutline, id: "pt:environment", label: "Environment", category: "Nature" },
  { definition: ExperimentOutline, id: "pt:experiment", label: "Experiment", category: "Work" },
  { definition: FileAddOutline, id: "pt:file-add", label: "New file", category: "Media" },
  { definition: FileDoneOutline, id: "pt:file-done", label: "Completed file", category: "Media" },
  { definition: FileExcelOutline, id: "pt:file-excel", label: "Spreadsheet", category: "Media" },
  { definition: FileExclamationOutline, id: "pt:file-error", label: "File alert", category: "Media" },
  { definition: FileGifOutline, id: "pt:file-gif", label: "GIF file", category: "Media" },
  { definition: FileJpgOutline, id: "pt:file-jpg", label: "Image file", category: "Media" },
  { definition: FileMarkdownOutline, id: "pt:file-markdown", label: "Markdown file", category: "Media" },
  { definition: FilePptOutline, id: "pt:file-ppt", label: "Presentation", category: "Media" },
  { definition: FileProtectOutline, id: "pt:file-protect", label: "Protected file", category: "Media" },
  { definition: FileSearchOutline, id: "pt:file-search", label: "Search files", category: "Media" },
  { definition: FileSyncOutline, id: "pt:file-sync", label: "Sync files", category: "Media" },
  { definition: FileUnknownOutline, id: "pt:file-unknown", label: "Unknown file", category: "Media" },
  { definition: FileWordOutline, id: "pt:file-word", label: "Document", category: "Media" },
  { definition: FileZipOutline, id: "pt:file-zip", label: "Archive", category: "Media" },
  { definition: FireOutline, id: "pt:fire", label: "Fire", category: "Nature" },
  { definition: FlagOutline, id: "pt:flag", label: "Flag", category: "Symbols" },
  { definition: ForkOutline, id: "pt:fork", label: "Fork", category: "Objects" },
  { definition: GifOutline, id: "pt:gif", label: "GIF", category: "Media" },
  { definition: GiftOutline, id: "pt:gift", label: "Gift", category: "Objects" },
  { definition: GoldOutline, id: "pt:gold", label: "Gold", category: "Work" },
  { definition: GroupOutline, id: "pt:group", label: "Group", category: "People" },
  { definition: HeatMapOutline, id: "pt:heat-map", label: "Heat map", category: "Work" },
  { definition: HighlightOutline, id: "pt:highlight", label: "Highlight", category: "Symbols" },
  { definition: HourglassOutline, id: "pt:hourglass", label: "Hourglass", category: "Objects" },
  { definition: IdcardOutline, id: "pt:idcard", label: "ID card", category: "People" },
  { definition: InsuranceOutline, id: "pt:insurance", label: "Insurance", category: "Work" },
  { definition: InteractionOutline, id: "pt:interaction", label: "Interaction", category: "People" },
  { definition: LayoutOutline, id: "pt:layout", label: "Layout", category: "Objects" },
  { definition: LikeOutline, id: "pt:like", label: "Like", category: "Symbols" },
  { definition: ManOutline, id: "pt:man", label: "Man", category: "People" },
  { definition: MessageOutline, id: "pt:message", label: "Message", category: "People" },
  { definition: MobileOutline, id: "pt:mobile", label: "Mobile phone", category: "Objects" },
  { definition: MonitorOutline, id: "pt:monitor", label: "Monitor", category: "Objects" },
  { definition: MoonOutline, id: "pt:moon", label: "Moon", category: "Nature" },
  { definition: NotificationOutline, id: "pt:notification", label: "Notification", category: "Symbols" },
  { definition: PaperClipOutline, id: "pt:paperclip", label: "Attachment", category: "Objects" },
  { definition: PayCircleOutline, id: "pt:payment", label: "Payment", category: "Work" },
  { definition: PhoneOutline, id: "pt:phone", label: "Phone", category: "People" },
  { definition: PieChartOutline, id: "pt:pie-chart", label: "Pie chart", category: "Work" },
  { definition: PlayCircleOutline, id: "pt:play-circle", label: "Play", category: "Media" },
  { definition: ProductOutline, id: "pt:product", label: "Product", category: "Work" },
  { definition: ProfileOutline, id: "pt:profile", label: "Profile", category: "People" },
  { definition: PushpinOutline, id: "pt:pushpin", label: "Pin", category: "Symbols" },
  { definition: QuestionCircleOutline, id: "pt:question", label: "Question", category: "Symbols" },
  { definition: RadarChartOutline, id: "pt:radar-chart", label: "Radar chart", category: "Work" },
  { definition: RobotOutline, id: "pt:robot", label: "Robot", category: "Objects" },
  { definition: ScanOutline, id: "pt:scan", label: "Scan", category: "Objects" },
  { definition: ScheduleOutline, id: "pt:schedule", label: "Schedule", category: "Work" },
  { definition: SendOutline, id: "pt:send", label: "Send", category: "People" },
  { definition: ShopOutline, id: "pt:shop", label: "Shop", category: "Places" },
  { definition: ShoppingOutline, id: "pt:shopping", label: "Shopping bag", category: "Objects" },
  { definition: SkinOutline, id: "pt:skin", label: "Skin care", category: "People" },
  { definition: SmileOutline, id: "pt:smile", label: "Smile", category: "People" },
  { definition: SolutionOutline, id: "pt:solution", label: "Solution", category: "Work" },
  { definition: SoundOutline, id: "pt:sound", label: "Sound", category: "Media" },
  { definition: TagOutline, id: "pt:tag", label: "Tag", category: "Objects" },
  { definition: TagsOutline, id: "pt:tags", label: "Tags", category: "Objects" },
  { definition: ToolOutline, id: "pt:tool", label: "Tool", category: "Objects" },
  { definition: TranslationOutline, id: "pt:translation", label: "Translation", category: "People" },
  { definition: TruckOutline, id: "pt:truck", label: "Truck", category: "Places" },
  { definition: VideoCameraOutline, id: "pt:video-camera", label: "Video camera", category: "Media" },
  { definition: WarningOutline, id: "pt:warning", label: "Warning", category: "Symbols" },
  { definition: WifiOutline, id: "pt:wifi", label: "Wi-Fi", category: "Objects" },
  { definition: WomanOutline, id: "pt:woman", label: "Woman", category: "People" },
  { definition: ZoomInOutline, id: "pt:zoom-in", label: "Zoom in", category: "Symbols" },
  { definition: ZoomOutOutline, id: "pt:zoom-out", label: "Zoom out", category: "Symbols" },
  { definition: CloudSyncOutline, id: "pt:cloud-sync", label: "Cloud sync", category: "Nature" },
  { definition: CloudDownloadOutline, id: "pt:cloud-down", label: "Cloud download", category: "Nature" },
  { definition: CloudServerOutline, id: "pt:cloud-server", label: "Cloud server", category: "Objects" },
  { definition: FastForwardOutline, id: "pt:fast-forward", label: "Fast forward", category: "Media" },
  { definition: SunOutline, id: "pt:sun", label: "Sun", category: "Nature" },
  { definition: AmazonOutline, id: "pt:amazon", label: "Amazon", category: "Apps" },
  { definition: AndroidOutline, id: "pt:android", label: "Android", category: "Apps" },
  { definition: AppleOutline, id: "pt:apple", label: "Apple", category: "Apps" },
  { definition: ChromeOutline, id: "pt:chrome", label: "Chrome", category: "Apps" },
  { definition: DiscordOutline, id: "pt:discord", label: "Discord", category: "Apps" },
  { definition: FacebookOutline, id: "pt:facebook", label: "Facebook", category: "Apps" },
  { definition: GithubOutline, id: "pt:github", label: "GitHub", category: "Apps" },
  { definition: GoogleOutline, id: "pt:google", label: "Google", category: "Apps" },
  { definition: Html5Outline, id: "pt:html5", label: "HTML5", category: "Apps" },
  { definition: InstagramOutline, id: "pt:instagram", label: "Instagram", category: "Apps" },
  { definition: LinuxOutline, id: "pt:linux", label: "Linux", category: "Apps" },
  { definition: OpenAIOutline, id: "pt:openai", label: "OpenAI", category: "Apps" },
  { definition: SlackOutline, id: "pt:slack", label: "Slack", category: "Apps" },
  { definition: SpotifyOutline, id: "pt:spotify", label: "Spotify", category: "Apps" },
  { definition: TikTokOutline, id: "pt:tiktok", label: "TikTok", category: "Apps" },
  { definition: WhatsAppOutline, id: "pt:whatsapp", label: "WhatsApp", category: "Apps" },
  { definition: WindowsOutline, id: "pt:windows", label: "Windows", category: "Apps" },
  { definition: YoutubeOutline, id: "pt:youtube", label: "YouTube", category: "Apps" },
];

export const TRACKER_ICON_DEFINITIONS = additionalIcons.map(
  (option) => option.definition,
);

export const TRACKER_ICON_OPTIONS: TrackerIconOption[] = [
  { id: "pt:book", label: "Books and reading", nzType: "read", emoji: "📚", category: "Media", popular: true },
  { id: "pt:home", label: "Home", nzType: "home", emoji: "🏠", category: "Places", popular: true },
  { id: "pt:heart", label: "Health and wellness", nzType: "heart", emoji: "❤️", category: "People", popular: true },
  { id: "pt:car", label: "Car and travel", nzType: "car", emoji: "🚗", category: "Places", popular: true },
  { id: "pt:coffee", label: "Food and drink", nzType: "coffee", emoji: "☕", category: "Objects", popular: true },
  { id: "pt:camera", label: "Photography", nzType: "camera", emoji: "📷", category: "Media", popular: true },
  { id: "pt:cart", label: "Shopping", nzType: "shopping-cart", emoji: "🛍️", category: "Objects", popular: true },
  { id: "pt:health", label: "Medicine", nzType: "medicine-box", emoji: "🩺", category: "Objects", popular: true },
  { id: "pt:laptop", label: "Technology", nzType: "laptop", emoji: "💻", category: "Objects", popular: true },
  { id: "pt:rocket", label: "Goals and launches", nzType: "rocket", emoji: "🚀", category: "Work", popular: true },
  { id: "pt:idea", label: "Ideas", nzType: "bulb", emoji: "💡", category: "Objects", popular: true },
  { id: "pt:calendar", label: "Calendar and habits", nzType: "calendar", emoji: "📅", category: "Work", popular: true },
  { id: "pt:money", label: "Money", nzType: "dollar", emoji: "💰", category: "Work", popular: true },
  { id: "pt:team", label: "People and teams", nzType: "team", emoji: "👥", category: "People", popular: true },
  { id: "pt:star", label: "Favorites", nzType: "star", emoji: "⭐", category: "Symbols", popular: true },
  { id: "pt:folder", label: "General and folders", nzType: "folder", emoji: "📁", category: "Objects", popular: true },
  { id: "pt:photo", label: "Images", nzType: "picture", emoji: "🖼️", category: "Media", popular: true },
  { id: "pt:project", label: "Projects", nzType: "project", emoji: "📋", category: "Work", popular: true },
  { id: "pt:award", label: "Achievements", nzType: "trophy", emoji: "🏆", category: "Work", popular: true },
  { id: "pt:wallet", label: "Wallet and expenses", nzType: "wallet", emoji: "👛", category: "Work", popular: true },
  { id: "pt:travel", label: "Places and travel", nzType: "compass", emoji: "🧭", category: "Places", popular: true },
  ...additionalIcons.map(({ definition, id, label, category }) => ({
    id,
    label,
    nzType: definition.name,
    emoji: categoryFallbacks[category],
    category,
  })),
];

const trackerIconsById = new Map(
  TRACKER_ICON_OPTIONS.map((option) => [option.id, option]),
);

export function trackerIconOption(
  value: string | null | undefined,
): TrackerIconOption | undefined {
  return value ? trackerIconsById.get(value) : undefined;
}

export function trackerIconFallback(value: string | null | undefined): string {
  if (!value) return "📁";
  return trackerIconOption(value)?.emoji ?? (value.startsWith("pt:") ? "📁" : value);
}

@Component({
  selector: "app-tracker-icon",
  imports: [NzIconModule],
  template: `
    @if (iconType(); as type) {
      <nz-icon [nzType]="type" />
    } @else {
      <span>{{ fallback() }}</span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      vertical-align: middle;
      line-height: 1;
    }

    nz-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
  `,
  host: {
    "aria-hidden": "true",
  },
})
export class TrackerIcon {
  readonly icon = input("📁");

  protected readonly iconType = computed(
    () => trackerIconOption(this.icon())?.nzType ?? null,
  );
  protected readonly fallback = computed(() =>
    trackerIconFallback(this.icon()),
  );
}
