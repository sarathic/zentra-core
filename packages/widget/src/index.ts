import { LitElement, css, html, nothing } from "lit";

export interface WidgetCitation {
  kind: "manifest_module" | "manifest_route";
  key: string;
  label: string;
  path?: string;
}

export interface WidgetNavigationAction {
  routeKey: string;
  path: string;
  label: string;
}

export interface WidgetMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: WidgetCitation[];
  navigationActions?: WidgetNavigationAction[];
}

export class ZentraWidgetElement extends LitElement {
  static override properties = {
    open: { type: Boolean, reflect: true },
    titleText: { type: String },
    welcomeMessage: { type: String },
    loading: { type: Boolean },
    errorText: { type: String },
    messages: { attribute: false },
    suggestedPrompts: { attribute: false },
    draft: { state: true },
  };

  declare open: boolean;
  declare titleText: string;
  declare welcomeMessage: string;
  declare loading: boolean;
  declare errorText: string;
  declare messages: WidgetMessage[];
  declare suggestedPrompts: string[];
  declare draft: string;

  constructor() {
    super();
    this.open = false;
    this.titleText = "ZENTRA Assistant";
    this.welcomeMessage = "Ask me where a feature is, how to navigate, or what this app can do.";
    this.loading = false;
    this.errorText = "";
    this.messages = [];
    this.suggestedPrompts = [
      "Where can I manage customers?",
      "Where are invoices?",
    ];
    this.draft = "";
  }

  static override styles = css`
    :host {
      --zentra-accent: #2563eb;
      --zentra-accent-text: #ffffff;
      --zentra-bg: #ffffff;
      --zentra-surface: #f8fafc;
      --zentra-border: #e2e8f0;
      --zentra-text: #0f172a;
      --zentra-muted: #64748b;
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 9999;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: var(--zentra-text);
    }

    .launcher {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 12px 18px;
      border: none;
      border-radius: 9999px;
      background: var(--zentra-accent);
      color: var(--zentra-accent-text);
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.2);
    }

    .panel {
      width: min(380px, calc(100vw - 32px));
      height: min(540px, calc(100vh - 96px));
      display: flex;
      flex-direction: column;
      background: var(--zentra-bg);
      border: 1px solid var(--zentra-border);
      border-radius: 14px;
      box-shadow: 0 18px 42px rgba(15, 23, 42, 0.22);
      overflow: hidden;
      margin-bottom: 12px;
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 14px;
      background: var(--zentra-accent);
      color: var(--zentra-accent-text);
    }

    .header-title {
      font-size: 14px;
      font-weight: 700;
    }

    .close-btn {
      background: transparent;
      border: none;
      color: inherit;
      font-size: 18px;
      cursor: pointer;
      padding: 2px 6px;
    }

    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      background: var(--zentra-surface);
    }

    .welcome {
      font-size: 13px;
      color: var(--zentra-muted);
      line-height: 1.45;
    }

    .prompts {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 6px;
    }

    .prompt-chip {
      font-size: 12px;
      padding: 6px 10px;
      border-radius: 9999px;
      border: 1px solid var(--zentra-border);
      background: var(--zentra-bg);
      color: var(--zentra-text);
      cursor: pointer;
    }

    .msg {
      max-width: 88%;
      padding: 10px 12px;
      border-radius: 10px;
      font-size: 13px;
      line-height: 1.45;
      white-space: pre-wrap;
    }

    .msg.user {
      align-self: flex-end;
      background: var(--zentra-accent);
      color: var(--zentra-accent-text);
    }

    .msg.assistant {
      align-self: flex-start;
      background: var(--zentra-bg);
      border: 1px solid var(--zentra-border);
    }

    .actions,
    .citations {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }

    .nav-btn {
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 600;
      border-radius: 6px;
      border: 1px solid var(--zentra-accent);
      background: transparent;
      color: var(--zentra-accent);
      cursor: pointer;
    }

    .citation-tag {
      font-size: 11px;
      padding: 2px 6px;
      border-radius: 4px;
      background: var(--zentra-surface);
      border: 1px solid var(--zentra-border);
      color: var(--zentra-muted);
    }

    .error {
      padding: 8px 12px;
      font-size: 12px;
      color: #b91c1c;
      background: #fef2f2;
      border-top: 1px solid #fecaca;
    }

    .composer {
      display: flex;
      gap: 8px;
      padding: 10px;
      border-top: 1px solid var(--zentra-border);
      background: var(--zentra-bg);
    }

    .input {
      flex: 1;
      padding: 8px 10px;
      font-size: 13px;
      border-radius: 8px;
      border: 1px solid var(--zentra-border);
      outline: none;
    }

    .send-btn {
      padding: 8px 14px;
      border: none;
      border-radius: 8px;
      background: var(--zentra-accent);
      color: var(--zentra-accent-text);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }

    .send-btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
  `;

  private toggleOpen(): void {
    this.open = !this.open;
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (event.key === "Escape" && this.open) {
      this.open = false;
    }
  }

  private submitMessage(text: string): void {
    const trimmed = text.trim();
    if (!trimmed || this.loading) {
      return;
    }
    this.draft = "";
    this.dispatchEvent(
      new CustomEvent("zentra-send", {
        detail: { message: trimmed },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private handleFormSubmit(event: Event): void {
    event.preventDefault();
    this.submitMessage(this.draft);
  }

  private handleNavigate(action: WidgetNavigationAction): void {
    this.dispatchEvent(
      new CustomEvent("zentra-navigate", {
        detail: action,
        bubbles: true,
        composed: true,
      }),
    );
  }

  override render() {
    return html`
      <div @keydown=${this.handleKeyDown}>
        ${this.open
          ? html`
              <section class="panel" role="dialog" aria-label=${this.titleText}>
                <header class="header">
                  <span class="header-title">${this.titleText}</span>
                  <button
                    class="close-btn"
                    type="button"
                    aria-label="Close assistant"
                    @click=${this.toggleOpen}
                  >
                    ×
                  </button>
                </header>

                <div class="messages">
                  ${this.messages.length === 0
                    ? html`
                        <div class="welcome">${this.welcomeMessage}</div>
                        <div class="prompts">
                          ${this.suggestedPrompts.map(
                            (prompt) => html`
                              <button
                                class="prompt-chip"
                                type="button"
                                @click=${() => this.submitMessage(prompt)}
                              >
                                ${prompt}
                              </button>
                            `,
                          )}
                        </div>
                      `
                    : nothing}
                  ${this.messages.map(
                    (msg) => html`
                      <div class="msg ${msg.role}">
                        <div>${msg.content}</div>
                        ${msg.navigationActions && msg.navigationActions.length > 0
                          ? html`
                              <div class="actions">
                                ${msg.navigationActions.map(
                                  (action) => html`
                                    <button
                                      class="nav-btn"
                                      type="button"
                                      @click=${() => this.handleNavigate(action)}
                                    >
                                      Open ${action.label}
                                    </button>
                                  `,
                                )}
                              </div>
                            `
                          : nothing}
                        ${msg.citations && msg.citations.length > 0
                          ? html`
                              <div class="citations">
                                ${msg.citations.map(
                                  (cit) => html`
                                    <span class="citation-tag"
                                      >${cit.label}${cit.path ? ` (${cit.path})` : ""}</span
                                    >
                                  `,
                                )}
                              </div>
                            `
                          : nothing}
                      </div>
                    `,
                  )}
                  ${this.loading ? html`<div class="msg assistant">Thinking…</div>` : nothing}
                </div>

                ${this.errorText ? html`<div class="error">${this.errorText}</div>` : nothing}

                <form class="composer" @submit=${this.handleFormSubmit}>
                  <input
                    class="input"
                    type="text"
                    aria-label="Ask ZENTRA"
                    placeholder="Ask a question..."
                    .value=${this.draft}
                    @input=${(e: InputEvent) => {
                      this.draft = (e.target as HTMLInputElement).value;
                    }}
                  />
                  <button class="send-btn" type="submit" ?disabled=${this.loading}>Send</button>
                </form>
              </section>
            `
          : nothing}

        <button
          class="launcher"
          type="button"
          aria-label="Open ZENTRA Assistant"
          aria-expanded=${String(this.open)}
          @click=${this.toggleOpen}
        >
          ZENTRA
        </button>
      </div>
    `;
  }
}

export function defineZentraWidget(tagName = "zentra-widget"): void {
  if (typeof customElements !== "undefined" && !customElements.get(tagName)) {
    customElements.define(tagName, ZentraWidgetElement);
  }
}
