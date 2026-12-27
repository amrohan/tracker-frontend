export type FieldType =
  | "text"
  | "longText"
  | "richText"
  | "number"
  | "currency"
  | "date"
  | "dateTime"
  | "boolean"
  | "select"
  | "multiSelect"
  | "rating"
  | "reference"
  | "multiReference"
  | "url"
  | "formula"
  | "lookup"
  | "rollup"
  | "checklist";
export type FormulaResultType = "number" | "text" | "boolean" | "date" | "dateTime";
export type AggregationType =
  | "none"
  | "count"
  | "sum"
  | "average"
  | "min"
  | "max";
export type CoverType = "none" | "gradient" | "color" | "image";
export type ValueKind =
  | "text"
  | "number"
  | "date"
  | "dateTime"
  | "boolean"
  | "choice"
  | "multiChoice";
export type FilterOperator =
  | "contains"
  | "notContains"
  | "equal"
  | "notEqual"
  | "startsWith"
  | "greaterThan"
  | "greaterThanOrEqual"
  | "lessThan"
  | "lessThanOrEqual"
  | "between"
  | "before"
  | "after"
  | "isEmpty"
  | "isNotEmpty";

export interface User {
  id: string;
  email: string;
  displayName: string;
}
export interface AuthResponse {
  accessToken: string;
  expiresAt: string;
  user: User;
}

export interface Cover {
  type: CoverType;
  value?: string | null;
  version?: number | null;
}

export interface FieldConfig {
  options?: string[] | null;
  targetCollectionId?: string | null;
  currency?: string | null;
  min?: number | null;
  max?: number | null;
  placeholder?: string | null;
  defaultValue?: unknown;
  formula?: string | null;
  formulaResultType?: FormulaResultType | null;
  relationFieldName?: string | null;
  targetFieldKey?: string | null;
  rollupAggregation?: AggregationType | null;
  targetFieldType?: FieldType | null;
  computedValueKind?: ValueKind | null;
  relationIsMultiple?: boolean | null;
  useGrouping?: boolean | null;
  groupLabel?: string | null;
  itemLabel?: string | null;
  doneLabel?: string | null;
}

export interface Field {
  id: string;
  collectionId: string;
  name: string;
  key: string;
  description?: string | null;
  type: FieldType;
  required: boolean;
  sortOrder: number;
  config: FieldConfig;
  aggregation: AggregationType;
  isTitle: boolean;
  showInList: boolean;
}

export interface CollectionSummary {
  id: string;
  name: string;
  description?: string | null;
  icon: string;
  cover: Cover;
  recordCount: number;
  fieldCount: number;
  lastActivityAt?: string | null;
  createdAt: string;
  updatedAt: string;
  role?: 'owner' | 'editor' | 'viewer';
  ownerDisplayName?: string | null;
}

export interface CollectionDetail {
  id: string;
  name: string;
  description?: string | null;
  icon: string;
  cover: Cover;
  recordCount: number;
  lastActivityAt?: string | null;
  createdAt: string;
  updatedAt: string;
  fields: Field[];
  role?: 'owner' | 'editor' | 'viewer';
  ownerDisplayName?: string | null;
}

export interface FieldTypeInfo {
  type: FieldType;
  label: string;
  kind: ValueKind;
  operators: FilterOperator[];
  aggregations: AggregationType[];
  sortable: boolean;
  convertibleTo: FieldType[];
}

export interface TrackerRecord {
  id: string;
  collectionId: string;
  values: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  version: number;
}
export interface RecordReference {
  id: string;
  collectionId: string;
  label: string;
}
export interface RecordList {
  items: TrackerRecord[];
  total: number;
  page: number;
  pageSize: number;
  references: Record<string, RecordReference>;
}
export interface GlobalSearchRecord {
  collectionId: string;
  collectionName: string;
  collectionIcon: string;
  titleFieldKey?: string | null;
  record: TrackerRecord;
}
export interface GlobalSearchResponse {
  records: GlobalSearchRecord[];
}
export interface RecordDetail {
  record: TrackerRecord;
  references: Record<string, RecordReference>;
}
export interface LookupItem {
  id: string;
  label: string;
}

export interface SummaryMetric {
  fieldId: string;
  fieldName: string;
  fieldType: FieldType;
  aggregation: AggregationType;
  currency?: string | null;
  value?: number | string | null;
}
export interface SummaryReport {
  recordCount: number;
  lastActivityAt?: string | null;
  metrics: SummaryMetric[];
}

export interface ApiFilter {
  fieldId: string;
  operator: FilterOperator;
  value?: unknown;
  value2?: unknown;
}

export interface FieldInput {
  name: string;
  type: FieldType;
  required: boolean;
  config: FieldConfig | null;
  aggregation: AggregationType;
  isTitle: boolean;
  showInList: boolean;
  description: string | null;
}

/** What the cover picker returns. */
export type CoverSelection =
  | { type: "none" }
  | { type: "gradient" | "color"; value: string }
  | { type: "image"; blob: Blob };

export type MissingPolicy = "error" | "skip" | "create";

export interface ImportRequest {
  mappings: {
    column: number;
    fieldId: string;
    dateOrder: string | null;
    decimalComma: boolean;
  }[];
  rows: (string | null)[][];
  options: {
    skipInvalidRows: boolean;
    missingReference: MissingPolicy;
    missingOption: MissingPolicy;
    timeZone: string;
  };
  dryRun: boolean;
}
export interface ImportRowError {
  row: number;
  field: string;
  message: string;
}
export interface ImportResult {
  total: number;
  valid: number;
  imported: number;
  errorCount: number;
  errors: ImportRowError[];
  committed: boolean;
}

export interface SavedFilter {
  id: string;
  collectionId: string;
  name: string;
  filtersJson: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedFilterRequest {
  name: string;
  filtersJson: string;
}

export type SavedCollectionViewType = "table" | "kanban" | "calendar" | "gallery" | "timeline";

export interface SavedCollectionViewConfig {
  groupByFieldId?: string | null;
  dateFieldId?: string | null;
  calendarTitleFieldId?: string | null;
  calendarHighlightFieldId?: string | null;
  calendarFieldIds?: string[];
  galleryCoverFieldId?: string | null;
  cardFieldIds?: string[];
  filters?: SavedCollectionViewFilter[];
  sortBy?: string | null;
  sortDir?: "asc" | "desc";
  search?: string;
}

export interface SavedCollectionViewFilter {
  fieldId: string | null;
  op: FilterOperator | null;
  value: unknown;
  value2: unknown;
}

export interface SavedCollectionView {
  id: string;
  collectionId: string;
  name: string;
  type: SavedCollectionViewType;
  configJson: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedCollectionViewRequest {
  name: string;
  type: SavedCollectionViewType;
  configJson: string;
}

// ─── Sharing ──────────────────────────────────────────────────────────────────

export interface ShareLink {
  id: string;
  collectionId: string;
  token: string;
  label?: string | null;
  expiresAt?: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface CreateShareLinkRequest {
  label?: string | null;
  expiresAt?: string | null;
}

export interface Collaborator {
  id: string;
  collectionId: string;
  inviteEmail: string;
  collaboratorDisplayName?: string | null;
  role: 'viewer' | 'editor';
  accepted: boolean;
  createdAt: string;
  inviteToken?: string | null;
  collectionName?: string | null;
  collectionIcon?: string | null;
}

export interface InviteCollaboratorRequest {
  email: string;
  role: 'viewer' | 'editor';
}

// ─── Public view (anonymous) ──────────────────────────────────────────────────

export interface PublicField {
  id: string;
  name: string;
  key: string;
  type: string;
  isTitle: boolean;
  showInList: boolean;
}

export interface PublicCollection {
  id: string;
  name: string;
  description?: string | null;
  icon: string;
  coverType: string;
  coverValue?: string | null;
  coverVersion?: number | null;
  fields: PublicField[];
  ownerDisplayName: string;
}

export interface PublicRecord {
  id: string;
  values: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface PublicRecordList {
  items: PublicRecord[];
  total: number;
  page: number;
  pageSize: number;
  references: Record<string, RecordReference>;
}

export interface RecordShareLink {
  id: string;
  recordId: string;
  token: string;
  requiresSignIn: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface PublicRecordShare {
  collection: PublicCollection;
  record: PublicRecord;
  references: Record<string, RecordReference>;
}
