import { schema, toDoc } from "ngx-editor";

export interface RichTextMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface RichTextNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
  marks?: RichTextMark[];
  text?: string;
}

export interface RichTextDoc {
  [key: string]: unknown;
  type: "doc";
  content: RichTextNode[];
}

export const EMPTY_RICH_TEXT_DOC: RichTextDoc = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

const BLOCK_NODE_TYPES = new Set([
  "paragraph",
  "heading",
  "list_item",
  "task_item",
  "blockquote",
  "code_block",
  "horizontal_rule",
]);

export function isRichTextDoc(value: unknown): value is RichTextDoc {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    (value as { type?: unknown }).type === "doc" &&
    Array.isArray((value as { content?: unknown }).content)
  );
}

export function safeRichTextLinkUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;

  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "mailto:"
    ) {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

export function safeRichTextImageUrl(src: unknown): string | null {
  if (typeof src !== "string") return null;
  const trimmed = src.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  if (trimmed.toLowerCase().startsWith("data:")) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? trimmed
      : null;
  } catch {
    return null;
  }
}

function nodeHasContent(node: RichTextNode | undefined): boolean {
  if (!node || typeof node !== "object") return false;
  if (node.type === "text") {
    return typeof node.text === "string" && node.text.trim().length > 0;
  }
  if (node.type === "image") {
    return safeRichTextImageUrl(node.attrs?.["src"]) !== null;
  }
  if (node.type === "horizontal_rule") return true;
  if (Array.isArray(node.content)) {
    return node.content.some((child) => nodeHasContent(child));
  }
  return false;
}

export function isEmptyRichText(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return true;
  if (typeof value === "string") {
    return stripHtmlTags(value).trim().length === 0;
  }
  if (isRichTextDoc(value)) {
    return !value.content.some((node) => nodeHasContent(node));
  }
  if (typeof value === "object") {
    return Object.keys(value as Record<string, unknown>).length === 0;
  }
  return false;
}

function appendPlainText(node: RichTextNode | undefined, out: string[]): void {
  if (!node || typeof node !== "object") return;

  if (node.type === "text" && typeof node.text === "string") {
    out.push(node.text);
    return;
  }

  if (node.type === "hard_break") {
    out.push(" ");
    return;
  }

  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      appendPlainText(child, out);
    }
  }

  if (BLOCK_NODE_TYPES.has(node.type)) {
    out.push(" ");
  }
}

function stripHtmlTags(raw: string): string {
  // Simple, DOM-free tag stripping for plain-text excerpts and search previews.
  return raw
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function richTextToPlainText(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (isRichTextDoc(parsed)) {
          return richTextToPlainText(parsed);
        }
      } catch {
        // Fall through to plain/HTML stripping.
      }
    }
    return stripHtmlTags(trimmed);
  }

  if (isRichTextDoc(value)) {
    const parts: string[] = [];
    for (const child of value.content) {
      appendPlainText(child, parts);
    }
    return parts.join("").replace(/\s+/g, " ").trim();
  }

  return "";
}

export function richTextExcerpt(value: unknown, maxLength = 110): string {
  const plain = richTextToPlainText(value);
  if (!plain) return "";
  if (plain.length <= maxLength) return plain;

  const sliced = plain.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  const boundary = lastSpace > maxLength * 0.5 ? sliced.slice(0, lastSpace) : sliced;
  return `${boundary.trimEnd()}…`;
}

function sanitizeNode(node: RichTextNode): RichTextNode | null {
  if (!node || typeof node !== "object" || typeof node.type !== "string") {
    return null;
  }

  if (node.type === "image") {
    const safeSrc = safeRichTextImageUrl(node.attrs?.["src"]);
    if (!safeSrc) return null;
    return {
      type: "image",
      attrs: {
        src: safeSrc,
        ...(typeof node.attrs?.["alt"] === "string" ? { alt: node.attrs["alt"] } : {}),
        ...(typeof node.attrs?.["title"] === "string" ? { title: node.attrs["title"] } : {}),
      },
    };
  }

  const out: RichTextNode = { type: node.type };

  if (typeof node.text === "string") {
    out.text = node.text;
  }

  if (node.attrs && typeof node.attrs === "object") {
    out.attrs = { ...node.attrs };
  }

  if (Array.isArray(node.marks)) {
    const cleanMarks: RichTextMark[] = [];
    for (const mark of node.marks) {
      if (!mark || typeof mark.type !== "string") continue;
      if (mark.type === "link") {
        const safeHref = safeRichTextLinkUrl(mark.attrs?.["href"]);
        if (!safeHref) continue;
        cleanMarks.push({
          type: "link",
          attrs: {
            href: safeHref,
            target: "_blank",
            ...(typeof mark.attrs?.["title"] === "string" ? { title: mark.attrs["title"] } : {}),
          },
        });
      } else {
        cleanMarks.push({ ...mark });
      }
    }
    if (cleanMarks.length > 0) out.marks = cleanMarks;
  }

  if (Array.isArray(node.content)) {
    out.content = node.content
      .map((child) => sanitizeNode(child))
      .filter((c): c is RichTextNode => c !== null);
  }

  return out;
}

export function sanitizeRichTextDoc(doc: RichTextDoc): RichTextDoc {
  const cleanContent = doc.content
    .map((child) => sanitizeNode(child))
    .filter((c): c is RichTextNode => c !== null);

  return {
    type: "doc",
    content: cleanContent.length > 0 ? cleanContent : [{ type: "paragraph" }],
  };
}

export function normalizeRichTextForEditor(
  value: unknown,
  sanitizeHtml?: (html: string) => string | null,
): RichTextDoc {
  if (value === null || value === undefined || value === "") {
    return structuredClone(EMPTY_RICH_TEXT_DOC);
  }

  if (isRichTextDoc(value)) {
    return sanitizeRichTextDoc(value);
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return structuredClone(EMPTY_RICH_TEXT_DOC);

    if (trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (isRichTextDoc(parsed)) {
          return sanitizeRichTextDoc(parsed);
        }
      } catch {
        // Fall through to legacy HTML / plain-text conversion.
      }
    }

    if (trimmed.includes("<") && trimmed.includes(">")) {
      try {
        const cleanHtml = sanitizeHtml ? sanitizeHtml(trimmed) : trimmed;
        if (cleanHtml) {
          const parsedDoc = toDoc(cleanHtml, schema);
          if (isRichTextDoc(parsedDoc)) {
            return sanitizeRichTextDoc(parsedDoc);
          }
        }
      } catch {
        // Fall back safely to plain-text paragraphs.
      }
    }

    return {
      type: "doc",
      content: trimmed.split(/\r?\n/).map((line) =>
        line.length > 0
          ? { type: "paragraph", content: [{ type: "text", text: line }] }
          : { type: "paragraph" },
      ),
    };
  }

  return structuredClone(EMPTY_RICH_TEXT_DOC);
}
