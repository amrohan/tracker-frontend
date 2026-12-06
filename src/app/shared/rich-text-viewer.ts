import { NgTemplateOutlet } from "@angular/common";
import {
  Component,
  SecurityContext,
  computed,
  inject,
  input,
} from "@angular/core";
import { DomSanitizer } from "@angular/platform-browser";
import { NzIconModule } from "ng-zorro-antd/icon";
import {
  RichTextMark,
  RichTextNode,
  isEmptyRichText,
  normalizeRichTextForEditor,
  safeRichTextImageUrl,
  safeRichTextLinkUrl,
} from "../core/rich-text.utils";

@Component({
  selector: "app-rich-text-viewer",
  imports: [NgTemplateOutlet, NzIconModule],
  template: `
    @if (empty()) {
      <span class="rt-empty">—</span>
    } @else {
      <div class="rt-prose">
        @for (node of doc().content; track $index) {
          <ng-container
            *ngTemplateOutlet="blockNodeTpl; context: { $implicit: node }"
          />
        }
      </div>
    }

    <ng-template #blockNodeTpl let-node>
      @switch (node.type) {
        @case ("heading") {
          @switch (headingLevel(node)) {
            @case (1) {
              <h1>
                <ng-container
                  *ngTemplateOutlet="childrenTpl; context: { $implicit: node.content }"
                />
              </h1>
            }
            @case (2) {
              <h2>
                <ng-container
                  *ngTemplateOutlet="childrenTpl; context: { $implicit: node.content }"
                />
              </h2>
            }
            @default {
              <h3>
                <ng-container
                  *ngTemplateOutlet="childrenTpl; context: { $implicit: node.content }"
                />
              </h3>
            }
          }
        }

        @case ("paragraph") {
          <p [style.text-align]="textAlign(node)">
            @if (node.content?.length) {
              <ng-container
                *ngTemplateOutlet="childrenTpl; context: { $implicit: node.content }"
              />
            } @else {
              <br />
            }
          </p>
        }

        @case ("blockquote") {
          <blockquote>
            <ng-container
              *ngTemplateOutlet="childrenTpl; context: { $implicit: node.content }"
            />
          </blockquote>
        }

        @case ("bullet_list") {
          <ul>
            <ng-container
              *ngTemplateOutlet="childrenTpl; context: { $implicit: node.content }"
            />
          </ul>
        }

        @case ("ordered_list") {
          <ol [attr.start]="orderedStart(node)">
            <ng-container
              *ngTemplateOutlet="childrenTpl; context: { $implicit: node.content }"
            />
          </ol>
        }

        @case ("list_item") {
          <li>
            <ng-container
              *ngTemplateOutlet="childrenTpl; context: { $implicit: node.content }"
            />
          </li>
        }

        @case ("task_list") {
          <ul class="rt-task-list">
            <ng-container
              *ngTemplateOutlet="childrenTpl; context: { $implicit: node.content }"
            />
          </ul>
        }

        @case ("task_item") {
          <li class="rt-task-item" [class.checked]="isTaskChecked(node)">
            <span
              class="rt-task-box"
              [class.checked]="isTaskChecked(node)"
              role="checkbox"
              [attr.aria-checked]="isTaskChecked(node)"
              aria-readonly="true"
            >
              @if (isTaskChecked(node)) {
                <nz-icon nzType="check" class="text-[10px]" />
              }
            </span>
            <div class="rt-task-item-content">
              <ng-container
                *ngTemplateOutlet="childrenTpl; context: { $implicit: node.content }"
              />
            </div>
          </li>
        }

        @case ("code_block") {
          <pre class="rt-code-block"><code><ng-container *ngTemplateOutlet="childrenTpl; context: { $implicit: node.content }" /></code></pre>
        }

        @case ("horizontal_rule") {
          <hr class="rt-hr" />
        }

        @case ("hard_break") {
          <br />
        }

        @case ("image") {
          @if (safeImageSrc(node); as src) {
            <img
              class="rt-image"
              [src]="src"
              [attr.alt]="node.attrs?.['alt'] || ''"
              [attr.title]="node.attrs?.['title'] || null"
              loading="lazy"
            />
          }
        }

        @case ("text") {
          <ng-container
            *ngTemplateOutlet="
              textMarksTpl;
              context: { text: node.text || '', marks: node.marks || [], idx: 0 }
            "
          />
        }

        @default {
          @if (node.content?.length) {
            <ng-container
              *ngTemplateOutlet="childrenTpl; context: { $implicit: node.content }"
            />
          }
        }
      }
    </ng-template>

    <ng-template #childrenTpl let-children>
      @for (child of children ?? []; track $index) {
        <ng-container
          *ngTemplateOutlet="blockNodeTpl; context: { $implicit: child }"
        />
      }
    </ng-template>

    <ng-template #textMarksTpl let-text="text" let-marks="marks" let-idx="idx">
      @if (idx >= marks.length) {
        {{ text }}
      } @else {
        @let mark = marks[idx];
        @switch (mark.type) {
          @case ("strong") {
            <strong>
              <ng-container
                *ngTemplateOutlet="
                  textMarksTpl;
                  context: { text, marks, idx: idx + 1 }
                "
              />
            </strong>
          }
          @case ("em") {
            <em>
              <ng-container
                *ngTemplateOutlet="
                  textMarksTpl;
                  context: { text, marks, idx: idx + 1 }
                "
              />
            </em>
          }
          @case ("u") {
            <u>
              <ng-container
                *ngTemplateOutlet="
                  textMarksTpl;
                  context: { text, marks, idx: idx + 1 }
                "
              />
            </u>
          }
          @case ("s") {
            <s>
              <ng-container
                *ngTemplateOutlet="
                  textMarksTpl;
                  context: { text, marks, idx: idx + 1 }
                "
              />
            </s>
          }
          @case ("code") {
            <code class="rt-inline-code">
              <ng-container
                *ngTemplateOutlet="
                  textMarksTpl;
                  context: { text, marks, idx: idx + 1 }
                "
              />
            </code>
          }
          @case ("sup") {
            <sup>
              <ng-container
                *ngTemplateOutlet="
                  textMarksTpl;
                  context: { text, marks, idx: idx + 1 }
                "
              />
            </sup>
          }
          @case ("sub") {
            <sub>
              <ng-container
                *ngTemplateOutlet="
                  textMarksTpl;
                  context: { text, marks, idx: idx + 1 }
                "
              />
            </sub>
          }
          @case ("link") {
            @if (safeHref(mark); as href) {
              <a
                [href]="href"
                target="_blank"
                rel="noopener noreferrer"
                [attr.title]="mark.attrs?.['title'] || null"
              >
                <ng-container
                  *ngTemplateOutlet="
                    textMarksTpl;
                    context: { text, marks, idx: idx + 1 }
                  "
                />
              </a>
            } @else {
              <ng-container
                *ngTemplateOutlet="
                  textMarksTpl;
                  context: { text, marks, idx: idx + 1 }
                "
              />
            }
          }
          @default {
            <ng-container
              *ngTemplateOutlet="
                textMarksTpl;
                context: { text, marks, idx: idx + 1 }
              "
            />
          }
        }
      }
    </ng-template>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }

    .rt-empty {
      color: var(--app-text-muted);
    }

    .rt-prose {
      color: var(--app-text);
      font-size: 0.9375rem;
      line-height: 1.65;
      overflow-wrap: anywhere;
    }

    .rt-task-list {
      list-style: none;
      padding-left: 0;
      margin: 0.35em 0 0.65em;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .rt-task-item {
      display: flex;
      align-items: flex-start;
      gap: 8px;
    }

    .rt-task-box {
      margin-top: 4px;
      width: 16px;
      height: 16px;
      border-radius: 4px;
      border: 1.5px solid var(--app-outline);
      background: var(--app-surface);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: var(--app-on-primary);
    }

    .rt-task-box.checked {
      background: var(--app-primary);
      border-color: var(--app-primary);
    }

    .rt-task-item.checked .rt-task-item-content {
      text-decoration: line-through;
      color: var(--app-text-muted);
    }

    .rt-task-item-content {
      flex: 1 1 auto;
      min-width: 0;
    }

    .rt-inline-code {
      padding: 1px 5px;
      border-radius: var(--radius-xs);
      background: var(--app-surface-container-high);
      border: 1px solid var(--app-outline-variant);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.85em;
    }

    .rt-code-block {
      margin: 0.6em 0;
      padding: 10px 12px;
      border-radius: var(--radius-md);
      background: var(--app-surface-container-high);
      border: 1px solid var(--app-outline-variant);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.84em;
      overflow-x: auto;
    }

    .rt-hr {
      border: 0;
      border-top: 1px solid var(--app-outline-variant);
      margin: 0.85em 0;
    }

    .rt-image {
      display: block;
      max-width: 100%;
      height: auto;
      border-radius: var(--radius-md);
      margin: 0.5em 0;
    }
  `,
})
export class RichTextViewer {
  readonly value = input<unknown>(null);

  private readonly sanitizer = inject(DomSanitizer);

  protected readonly empty = computed(() => isEmptyRichText(this.value()));
  protected readonly doc = computed(() =>
    normalizeRichTextForEditor(this.value(), (rawHtml) =>
      this.sanitizer.sanitize(SecurityContext.HTML, rawHtml),
    ),
  );

  protected headingLevel(node: RichTextNode): number {
    const lvl = Number(node.attrs?.["level"] ?? 1);
    return lvl >= 1 && lvl <= 3 ? lvl : 3;
  }

  protected orderedStart(node: RichTextNode): number | null {
    const order = Number(node.attrs?.["order"] ?? 1);
    return Number.isFinite(order) && order > 1 ? order : null;
  }

  protected isTaskChecked(node: RichTextNode): boolean {
    return Boolean(node.attrs?.["checked"]);
  }

  protected textAlign(node: RichTextNode): string | null {
    const a = node.attrs?.["align"];
    return typeof a === "string" && ["left", "center", "right", "justify"].includes(a)
      ? a
      : null;
  }

  protected safeHref(mark: RichTextMark): string | null {
    return safeRichTextLinkUrl(mark.attrs?.["href"]);
  }

  protected safeImageSrc(node: RichTextNode): string | null {
    return safeRichTextImageUrl(node.attrs?.["src"]);
  }
}
