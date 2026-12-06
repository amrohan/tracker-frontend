import {
  Component,
  DestroyRef,
  SecurityContext,
  effect,
  inject,
  input,
  model,
  untracked,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { DomSanitizer } from "@angular/platform-browser";
import { Editor, NgxEditorModule, Toolbar, schema } from "ngx-editor";
import {
  EMPTY_RICH_TEXT_DOC,
  RichTextDoc,
  isEmptyRichText,
  isRichTextDoc,
  normalizeRichTextForEditor,
  sanitizeRichTextDoc,
} from "../core/rich-text.utils";

const RICH_TEXT_TOOLBAR: Toolbar =
  [
    ['bold', 'italic'],
    ['underline', 'strike'],
    ['code', 'blockquote'],
    ['ordered_list', 'bullet_list'],
    [{ heading: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] }],
    ['link', 'image'],
    ['text_color', 'background_color'],
    ['align_left', 'align_center', 'align_right', 'align_justify'],
  ];

@Component({
  selector: "app-rich-text-editor",
  imports: [NgxEditorModule],
  template: `
    <div
      class="rt-editor-shell"
      [class.has-error]="hasError()"
      [class.compact-editor]="compact()"
      [class.is-disabled]="disabled()"
      [attr.aria-label]="ariaLabel()"
    >
      <div class="NgxEditor__Wrapper">
        <ngx-editor-menu
          [editor]="editor"
          [toolbar]="toolbar"
          [disabled]="disabled()"
        />
        <ngx-editor
          [editor]="editor"
          [placeholder]="placeholder()"
          [outputFormat]="'doc'"
        />
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }

    .rt-editor-shell.is-disabled {
      opacity: 0.65;
      pointer-events: none;
    }
  `,
})
export class RichTextEditor {
  readonly value = model<unknown>(null);
  readonly placeholder = input("Write formatted content…");
  readonly ariaLabel = input("Rich text editor");
  readonly hasError = input(false);
  readonly compact = input(false);
  readonly disabled = input(false);

  private readonly destroyRef = inject(DestroyRef);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly toolbar: Toolbar = RICH_TEXT_TOOLBAR;

  // Single editor instance per field mount; never recreated across change detection cycles.
  protected readonly editor: Editor = new Editor({
    schema,
    history: true,
    keyboardShortcuts: true,
    inputRules: true,
    features: {
      linkOnPaste: true,
      resizeImage: false,
    },
    content: structuredClone(EMPTY_RICH_TEXT_DOC),
  });

  private lastSyncedJson = "null";

  constructor() {
    // Dispatch editable metadata cleanly when disabled() changes without overwriting editor plugins.
    effect(() => {
      const editable = !this.disabled();
      untracked(() => {
        const { state, dispatch } = this.editor.view;
        dispatch(state.tr.setMeta("UPDATE_EDITABLE", editable));
      });
    });

    this.editor.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((rawDoc) => {
        if (!isRichTextDoc(rawDoc)) return;
        const sanitized = sanitizeRichTextDoc(rawDoc);

        // If base64 images or unsafe links were stripped, reflect the cleaned AST immediately.
        if (JSON.stringify(sanitized) !== JSON.stringify(rawDoc)) {
          this.editor.setContent(sanitized, { addToHistory: false });
        }

        const nextValue: RichTextDoc | null = isEmptyRichText(sanitized)
          ? null
          : sanitized;
        const serialized = JSON.stringify(nextValue);

        if (serialized !== this.lastSyncedJson) {
          this.lastSyncedJson = serialized;
          this.value.set(nextValue);
        }
      });

    effect(() => {
      const incoming = this.value();
      const serialized = JSON.stringify(incoming ?? null);
      if (serialized === this.lastSyncedJson) return;

      untracked(() => {
        const normalized = normalizeRichTextForEditor(incoming, (rawHtml) =>
          this.sanitizer.sanitize(SecurityContext.HTML, rawHtml),
        );
        this.lastSyncedJson = JSON.stringify(
          isEmptyRichText(normalized) ? null : normalized,
        );
        this.editor.setContent(normalized, { addToHistory: false });
      });
    });

    this.destroyRef.onDestroy(() => {
      this.editor.destroy();
    });
  }
}
