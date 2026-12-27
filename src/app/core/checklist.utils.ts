export interface ChecklistItem {
  id: string;
  title: string;
  checked: boolean;
  watchedDate?: string | null;
  rating?: number | null;
  notes?: string | null;
}

export interface ChecklistGroup {
  id: string;
  title: string;
  items: ChecklistItem[];
}

export interface ChecklistDocument {
  type: "checklist";
  groups: ChecklistGroup[];
}

export interface ChecklistProgress {
  checked: number;
  total: number;
  percent: number;
  groupCount: number;
}

export type ChecklistFilterMode = "all" | "checked" | "unchecked";

export function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  }
  return Math.random().toString(36).slice(2, 14);
}

export function isChecklistDocument(value: unknown): value is ChecklistDocument {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as Record<string, unknown>)["type"] === "checklist" &&
    Array.isArray((value as Record<string, unknown>)["groups"])
  );
}

export function parseChecklist(value: unknown): ChecklistDocument {
  if (!isChecklistDocument(value)) {
    return { type: "checklist", groups: [] };
  }
  return {
    type: "checklist",
    groups: value.groups.map((g) => ({
      id: typeof g.id === "string" && g.id ? g.id : makeId(),
      title: typeof g.title === "string" && g.title.trim() ? g.title.trim() : "Group",
      items: Array.isArray(g.items)
        ? g.items.map((item, idx) => ({
            id: typeof item.id === "string" && item.id ? item.id : makeId(),
            title:
              typeof item.title === "string" && item.title.trim()
                ? item.title.trim()
                : `Episode ${idx + 1}`,
            checked: item.checked === true,
            watchedDate:
              typeof item.watchedDate === "string" && item.watchedDate.trim()
                ? item.watchedDate.trim()
                : null,
            rating:
              typeof item.rating === "number" && Number.isFinite(item.rating)
                ? item.rating
                : null,
            notes:
              typeof item.notes === "string" && item.notes.trim()
                ? item.notes.trim()
                : null,
          }))
        : [],
    })),
  };
}

export function computeGroupProgress(group: ChecklistGroup): ChecklistProgress {
  const total = group.items.length;
  const checked = group.items.filter((i) => i.checked).length;
  return {
    checked,
    total,
    percent: total > 0 ? Math.round((checked / total) * 100) : 0,
    groupCount: 1,
  };
}

export function computeChecklistProgress(value: unknown): ChecklistProgress {
  const doc = parseChecklist(value);
  let total = 0;
  let checked = 0;
  for (const group of doc.groups) {
    total += group.items.length;
    checked += group.items.filter((i) => i.checked).length;
  }
  return {
    checked,
    total,
    percent: total > 0 ? Math.round((checked / total) * 100) : 0,
    groupCount: doc.groups.length,
  };
}

export function toIsoDateToday(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addGroup(
  doc: ChecklistDocument,
  title: string,
  itemCount: number,
  itemPrefix = "Episode",
): ChecklistDocument {
  const count = Math.max(0, Math.min(500, Math.floor(itemCount)));
  const cleanTitle = title.trim() || `Season ${doc.groups.length + 1}`;
  const items: ChecklistItem[] = [];
  for (let i = 1; i <= count; i++) {
    items.push({
      id: makeId(),
      title: `${itemPrefix} ${i}`,
      checked: false,
      watchedDate: null,
      rating: null,
      notes: null,
    });
  }
  return {
    type: "checklist",
    groups: [
      ...doc.groups,
      { id: makeId(), title: cleanTitle, items },
    ],
  };
}

export function addItemToGroup(
  doc: ChecklistDocument,
  groupId: string,
  title?: string,
  itemPrefix = "Episode",
): ChecklistDocument {
  return {
    type: "checklist",
    groups: doc.groups.map((g) => {
      if (g.id !== groupId) return g;
      const nextNum = g.items.length + 1;
      const newItem: ChecklistItem = {
        id: makeId(),
        title: title?.trim() || `${itemPrefix} ${nextNum}`,
        checked: false,
        watchedDate: null,
        rating: null,
        notes: null,
      };
      return { ...g, items: [...g.items, newItem] };
    }),
  };
}

export function toggleItem(
  doc: ChecklistDocument,
  groupId: string,
  itemId: string,
  checked: boolean,
): ChecklistDocument {
  return {
    type: "checklist",
    groups: doc.groups.map((g) => {
      if (g.id !== groupId) return g;
      return {
        ...g,
        items: g.items.map((item) => {
          if (item.id !== itemId) return item;
          return {
            ...item,
            checked,
            watchedDate: checked
              ? item.watchedDate || toIsoDateToday()
              : null,
          };
        }),
      };
    }),
  };
}

export function toggleGroup(
  doc: ChecklistDocument,
  groupId: string,
  checked: boolean,
): ChecklistDocument {
  const today = toIsoDateToday();
  return {
    type: "checklist",
    groups: doc.groups.map((g) => {
      if (g.id !== groupId) return g;
      return {
        ...g,
        items: g.items.map((item) => ({
          ...item,
          checked,
          watchedDate: checked ? item.watchedDate || today : null,
        })),
      };
    }),
  };
}

export function countUncheckedBefore(
  doc: ChecklistDocument,
  groupId: string,
  itemId: string,
): number {
  const group = doc.groups.find((g) => g.id === groupId);
  if (!group) return 0;
  const idx = group.items.findIndex((i) => i.id === itemId);
  if (idx <= 0) return 0;
  let count = 0;
  for (let i = 0; i < idx; i++) {
    if (!group.items[i].checked) count++;
  }
  return count;
}

export function markUpToItem(
  doc: ChecklistDocument,
  groupId: string,
  itemId: string,
): ChecklistDocument {
  const today = toIsoDateToday();
  return {
    type: "checklist",
    groups: doc.groups.map((g) => {
      if (g.id !== groupId) return g;
      const idx = g.items.findIndex((i) => i.id === itemId);
      if (idx < 0) return g;
      return {
        ...g,
        items: g.items.map((item, i) =>
          i <= idx
            ? { ...item, checked: true, watchedDate: item.watchedDate || today }
            : item,
        ),
      };
    }),
  };
}

export function updateItem(
  doc: ChecklistDocument,
  groupId: string,
  itemId: string,
  patch: Partial<Pick<ChecklistItem, "title" | "checked" | "watchedDate" | "rating" | "notes">>,
): ChecklistDocument {
  return {
    type: "checklist",
    groups: doc.groups.map((g) => {
      if (g.id !== groupId) return g;
      return {
        ...g,
        items: g.items.map((item) => {
          if (item.id !== itemId) return item;
          return {
            ...item,
            ...patch,
            title:
              patch.title !== undefined
                ? patch.title.trim() || item.title
                : item.title,
          };
        }),
      };
    }),
  };
}

export function removeGroup(
  doc: ChecklistDocument,
  groupId: string,
): ChecklistDocument {
  return {
    type: "checklist",
    groups: doc.groups.filter((g) => g.id !== groupId),
  };
}

export function removeItem(
  doc: ChecklistDocument,
  groupId: string,
  itemId: string,
): ChecklistDocument {
  return {
    type: "checklist",
    groups: doc.groups.map((g) =>
      g.id === groupId
        ? { ...g, items: g.items.filter((i) => i.id !== itemId) }
        : g,
    ),
  };
}

export function filterGroupItems(
  items: ChecklistItem[],
  filter: ChecklistFilterMode,
): ChecklistItem[] {
  if (filter === "checked") return items.filter((i) => i.checked);
  if (filter === "unchecked") return items.filter((i) => !i.checked);
  return items;
}

export function findFirstUnchecked(
  doc: ChecklistDocument,
): { group: ChecklistGroup; item: ChecklistItem } | null {
  for (const group of doc.groups) {
    const item = group.items.find((i) => !i.checked);
    if (item) return { group, item };
  }
  return null;
}

export function checklistToSummaryText(value: unknown): string {
  const p = computeChecklistProgress(value);
  if (p.total === 0) return "—";
  return `${p.checked}/${p.total} (${p.percent}%)`;
}
