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

export interface WidgetConfirmationPreview {
  confirmationId: string;
  toolName: string;
  riskLevel: "R0" | "R1" | "R2" | "R3";
  args: Record<string, unknown>;
  resolvedStatus?: "confirmed" | "rejected";
}

export interface WidgetStructuredResult {
  title: string;
  rows: Array<Record<string, unknown>>;
}

export interface WidgetReasoningStep {
  label: string;
  status: "allowed" | "denied" | "info";
}

export interface WidgetQuickCommand {
  command: string;
  label: string;
  prompt?: string;
  action?: "reset";
}

export interface WidgetMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: WidgetCitation[];
  navigationActions?: WidgetNavigationAction[];
  pendingConfirmations?: WidgetConfirmationPreview[];
  structuredResults?: WidgetStructuredResult[];
  reasoningSteps?: WidgetReasoningStep[];
  feedbackGiven?: "up" | "down";
}

export class ZentraWidgetElement extends LitElement {
  static override properties = {
    open: { type: Boolean, reflect: true },
    titleText: { type: String },
    welcomeMessage: { type: String },
    currentRouteLabel: { type: String },
    loading: { type: Boolean },
    errorText: { type: String },
    messages: { attribute: false },
    suggestedPrompts: { attribute: false },
    quickCommands: { attribute: false },
    draft: { state: true },
    thinkingPhase: { state: true },
    copiedId: { state: true },
  };

  declare open: boolean;
  declare titleText: string;
  declare welcomeMessage: string;
  declare currentRouteLabel: string;
  declare loading: boolean;
  declare errorText: string;
  declare messages: WidgetMessage[];
  declare suggestedPrompts: string[];
  declare quickCommands: WidgetQuickCommand[];
  declare draft: string;
  declare thinkingPhase: number;
  declare copiedId: string;

  private thinkingTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    super();
    this.open = false;
    this.titleText = "ZENTRA AI";
    this.welcomeMessage =
      "Hi! I am your embedded ZENTRA companion. Ask where features live, inspect live data, or prepare safe actions.";
    this.currentRouteLabel = "";
    this.loading = false;
    this.errorText = "";
    this.messages = [];
    this.suggestedPrompts = [
      "Where can I manage customers?",
      "Show overdue invoices",
      "Find customers named Acme",
    ];
    this.quickCommands = [
      { command: "/clear", label: "Start a fresh conversation", action: "reset" },
    ];
    this.draft = "";
    this.thinkingPhase = 0;
    this.copiedId = "";
  }

  static override styles = css`
    :host {
      --zentra-accent: #1d4ed8;
      --zentra-accent-2: #0ea5e9;
      --zentra-accent-text: #ffffff;
      --zentra-bg: #ffffff;
      --zentra-surface: #f8fafc;
      --zentra-border: #e2e8f0;
      --zentra-text: #0f172a;
      --zentra-muted: #64748b;
      position: fixed;
      right: 24px;
      bottom: 24px;
      z-index: 9999;
      font-family: "Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: var(--zentra-text);
    }

    @keyframes zentraSlideUp {
      from {
        opacity: 0;
        transform: translateY(12px) scale(0.97);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    @keyframes zentraFloat {
      0%,
      100% {
        transform: translateY(0px);
      }
      50% {
        transform: translateY(-4px);
      }
    }

    @keyframes zentraBlink {
      0%,
      92%,
      100% {
        transform: scaleY(1);
      }
      96% {
        transform: scaleY(0.12);
      }
    }

    @keyframes zentraOrbit {
      from {
        transform: rotate(0deg);
      }
      to {
        transform: rotate(360deg);
      }
    }

    @keyframes zentraPulse {
      0%,
      80%,
      100% {
        opacity: 0.35;
        transform: scale(0.85);
      }
      40% {
        opacity: 1;
        transform: scale(1.05);
      }
    }

    .launcher-wrap {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }

    .bot-launcher {
      position: relative;
      width: 60px;
      height: 60px;
      padding: 0;
      border: 2px solid #ffffff;
      border-radius: 9999px;
      background: linear-gradient(145deg, var(--zentra-accent), #0f172a 135%);
      color: var(--zentra-accent-text);
      cursor: pointer;
      display: grid;
      place-items: center;
      box-shadow:
        0 10px 28px -4px rgba(15, 23, 42, 0.35),
        0 4px 10px -2px rgba(15, 23, 42, 0.16);
      transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 180ms ease;
    }

    .bot-launcher::after {
      content: "";
      position: absolute;
      inset: -4px;
      border-radius: 9999px;
      border: 1px solid rgba(15, 23, 42, 0.12);
      pointer-events: none;
    }

    .bot-launcher .bot-svg {
      animation: zentraFloat 3.6s ease-in-out infinite;
    }

    .bot-launcher:hover {
      transform: translateY(-2px) scale(1.04);
      box-shadow:
        0 16px 36px -6px rgba(15, 23, 42, 0.42),
        0 6px 14px -2px rgba(15, 23, 42, 0.2);
    }

    .bot-launcher.thinking::before {
      content: "";
      position: absolute;
      inset: -6px;
      border-radius: 9999px;
      border: 2.5px solid transparent;
      border-top-color: var(--zentra-accent-2);
      border-right-color: var(--zentra-accent);
      animation: zentraOrbit 1s linear infinite;
    }

    .bot-badge {
      position: absolute;
      top: -2px;
      right: -2px;
      width: 15px;
      height: 15px;
      border-radius: 9999px;
      background: #22c55e;
      border: 2px solid #ffffff;
      box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.3);
    }

    .bot-svg {
      width: 40px;
      height: 40px;
      display: block;
    }

    .bot-eye {
      transform-origin: center;
      animation: zentraBlink 4.5s infinite;
    }

    .bot-launcher:focus-visible,
    .close-btn:focus-visible,
    .reset-btn:focus-visible,
    .prompt-chip:focus-visible,
    .nav-btn:focus-visible,
    .confirm-btn:focus-visible,
    .reject-btn:focus-visible,
    .mini-btn:focus-visible,
    .send-btn:focus-visible,
    .input:focus-visible {
      outline: 2px solid var(--zentra-accent);
      outline-offset: 2px;
    }

    .panel {
      width: min(430px, calc(100vw - 32px));
      height: min(610px, calc(100vh - 104px));
      display: flex;
      flex-direction: column;
      background: var(--zentra-bg);
      border: 1px solid rgba(15, 23, 42, 0.12);
      border-radius: 16px;
      box-shadow:
        0 24px 56px -12px rgba(15, 23, 42, 0.24),
        0 4px 16px -4px rgba(15, 23, 42, 0.08);
      overflow: hidden;
      margin-bottom: 14px;
      animation: zentraSlideUp 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 13px 16px;
      background: linear-gradient(135deg, #0f172a, var(--zentra-accent) 160%);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      color: var(--zentra-accent-text);
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .header-bot {
      width: 30px;
      height: 30px;
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.16);
      display: grid;
      place-items: center;
    }

    .header-title {
      font-size: 14px;
      font-weight: 700;
      line-height: 1.2;
    }

    .header-sub {
      font-size: 11px;
      opacity: 0.85;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .reset-btn,
    .close-btn {
      background: rgba(255, 255, 255, 0.14);
      border: none;
      color: inherit;
      font-size: 12px;
      font-weight: 600;
      border-radius: 7px;
      cursor: pointer;
      padding: 5px 9px;
      transition: background 140ms ease;
    }

    .close-btn {
      font-size: 16px;
      line-height: 1;
      padding: 5px 9px;
    }

    .reset-btn:hover,
    .close-btn:hover {
      background: rgba(255, 255, 255, 0.26);
    }

    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      background: var(--zentra-surface);
      scroll-behavior: smooth;
    }

    .welcome-card {
      background: #ffffff;
      border: 1px solid var(--zentra-border);
      border-radius: 12px;
      padding: 14px;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
    }

    .welcome {
      font-size: 13px;
      color: #475569;
      line-height: 1.55;
    }

    .prompts-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--zentra-muted);
      margin-top: 12px;
      margin-bottom: 7px;
    }

    .prompts {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .prompt-chip {
      font-size: 12px;
      padding: 5px 11px;
      border-radius: 9999px;
      border: 1px solid var(--zentra-border);
      background: var(--zentra-surface);
      color: #0f172a;
      cursor: pointer;
      transition: border-color 140ms ease, background 140ms ease;
    }

    .prompt-chip:hover {
      border-color: var(--zentra-accent);
      background: #ffffff;
    }

    .msg {
      max-width: 92%;
      padding: 10px 13px;
      border-radius: 12px;
      font-size: 13px;
      line-height: 1.55;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .msg.user {
      align-self: flex-end;
      background: var(--zentra-accent);
      color: var(--zentra-accent-text);
      border-bottom-right-radius: 4px;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.1);
    }

    .msg.assistant {
      align-self: flex-start;
      background: #ffffff;
      border: 1px solid var(--zentra-border);
      color: var(--zentra-text);
      border-bottom-left-radius: 4px;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
    }

    .thinking-card {
      align-self: flex-start;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 13px;
      border-radius: 12px;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      font-size: 12px;
      color: #1e3a8a;
      max-width: 90%;
    }

    .thinking-dots {
      display: inline-flex;
      gap: 3px;
    }

    .thinking-dots span {
      width: 5px;
      height: 5px;
      border-radius: 9999px;
      background: var(--zentra-accent);
      animation: zentraPulse 1.1s infinite ease-in-out;
    }

    .thinking-dots span:nth-child(2) {
      animation-delay: 0.15s;
    }

    .thinking-dots span:nth-child(3) {
      animation-delay: 0.3s;
    }

    .structured-card {
      margin-top: 9px;
      border: 1px solid var(--zentra-border);
      border-radius: 9px;
      overflow: hidden;
      background: var(--zentra-surface);
    }

    .structured-title {
      padding: 6px 10px;
      font-size: 11px;
      font-weight: 700;
      background: #f1f5f9;
      border-bottom: 1px solid var(--zentra-border);
      color: #334155;
      letter-spacing: 0.01em;
    }

    .structured-row {
      padding: 7px 10px;
      font-size: 12px;
      border-bottom: 1px solid var(--zentra-border);
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .structured-row:last-child {
      border-bottom: none;
    }

    .kv-pill {
      font-size: 11px;
      color: #1e293b;
    }

    .kv-key {
      color: var(--zentra-muted);
      font-weight: 600;
    }

    .reasoning-details {
      margin-top: 8px;
      font-size: 11px;
      color: var(--zentra-muted);
    }

    .reasoning-summary {
      cursor: pointer;
      font-weight: 600;
      user-select: none;
      color: #475569;
    }

    .reasoning-list {
      margin-top: 5px;
      padding: 7px 9px;
      border-radius: 7px;
      background: var(--zentra-surface);
      border: 1px solid var(--zentra-border);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .step-allowed {
      color: #15803d;
    }

    .step-denied {
      color: #b91c1c;
    }

    .actions,
    .citations,
    .msg-footer {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }

    .msg-footer {
      align-items: center;
      justify-content: flex-end;
      border-top: 1px solid #f1f5f9;
      padding-top: 7px;
    }

    .mini-btn {
      padding: 3px 8px;
      font-size: 11px;
      border-radius: 5px;
      border: 1px solid var(--zentra-border);
      background: var(--zentra-surface);
      color: var(--zentra-muted);
      cursor: pointer;
    }

    .mini-btn.active {
      border-color: var(--zentra-accent);
      color: var(--zentra-accent);
      font-weight: 600;
    }

    .nav-btn {
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 600;
      border-radius: 7px;
      border: 1px solid var(--zentra-accent);
      background: rgba(29, 78, 216, 0.07);
      color: var(--zentra-accent);
      cursor: pointer;
      transition: background 140ms ease, color 140ms ease;
    }

    .nav-btn:hover {
      background: var(--zentra-accent);
      color: var(--zentra-accent-text);
    }

    .confirm-card {
      margin-top: 10px;
      padding: 11px;
      border-radius: 10px;
      border: 1px solid #f59e0b;
      background: #fffbeb;
      font-size: 12px;
      color: #451a03;
    }

    .confirm-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 6px;
    }

    .confirm-meta {
      font-weight: 700;
    }

    .risk-badge {
      font-size: 10px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 9999px;
      background: #fef3c7;
      border: 1px solid #f59e0b;
      color: #92400e;
    }

    .confirm-args {
      margin: 4px 0 8px;
      padding: 7px 8px;
      border-radius: 6px;
      background: #ffffff;
      border: 1px solid #fde68a;
      font-family: ui-monospace, SFMono-Regular, monospace;
      font-size: 11px;
      overflow-x: auto;
      color: #0f172a;
    }

    .confirm-btn {
      padding: 6px 12px;
      border-radius: 6px;
      border: none;
      background: var(--zentra-accent);
      color: #ffffff;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    .reject-btn {
      padding: 6px 12px;
      border-radius: 6px;
      border: 1px solid var(--zentra-border);
      background: #ffffff;
      color: var(--zentra-text);
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
    }

    .status-pill {
      display: inline-block;
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 9999px;
      background: #e2e8f0;
      color: #334155;
    }

    .citation-tag {
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 5px;
      background: var(--zentra-surface);
      border: 1px solid var(--zentra-border);
      color: #475569;
    }

    .error {
      padding: 8px 12px;
      font-size: 12px;
      color: #991b1b;
      background: #fef2f2;
      border-top: 1px solid #fecaca;
    }

    .composer {
      display: flex;
      gap: 8px;
      padding: 10px 12px;
      border-top: 1px solid var(--zentra-border);
      background: #ffffff;
    }

    .input {
      flex: 1;
      padding: 9px 11px;
      font-size: 13px;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      background: var(--zentra-surface);
      color: var(--zentra-text);
      outline: none;
    }

    .send-btn {
      padding: 9px 15px;
      border: none;
      border-radius: 8px;
      background: var(--zentra-accent);
      color: var(--zentra-accent-text);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }

    .send-btn:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .slash-menu {
      margin: 0 12px 6px;
      border: 1px solid var(--zentra-border);
      border-radius: 10px;
      background: #ffffff;
      box-shadow: 0 12px 30px rgba(15, 23, 42, 0.12);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .slash-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 10px;
      border: none;
      border-bottom: 1px solid #f1f5f9;
      background: transparent;
      color: var(--zentra-text);
      font-size: 12px;
      text-align: left;
      cursor: pointer;
    }

    .slash-item:last-child {
      border-bottom: none;
    }

    .slash-item:hover {
      background: var(--zentra-surface);
    }

    .slash-cmd {
      font-family: ui-monospace, SFMono-Regular, monospace;
      font-weight: 700;
      color: var(--zentra-accent);
    }

    .bot-tooltip {
      position: absolute;
      right: 74px;
      top: 50%;
      transform: translateY(-50%) translateX(6px);
      background: #0f172a;
      color: #ffffff;
      font-size: 11px;
      font-weight: 600;
      padding: 5px 9px;
      border-radius: 7px;
      white-space: nowrap;
      opacity: 0;
      pointer-events: none;
      transition: opacity 150ms ease, transform 150ms ease;
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.2);
    }

    .bot-launcher:hover .bot-tooltip {
      opacity: 1;
      transform: translateY(-50%) translateX(0);
    }
  `;

  private renderBotAvatar(sizeClass = "bot-svg") {
    return html`
      <svg class=${sizeClass} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <line x1="32" y1="7" x2="32" y2="15" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
        <circle cx="32" cy="6" r="4" fill="#fde047" />
        <rect x="12" y="15" width="40" height="32" rx="14" fill="#ffffff" />
        <rect x="17" y="21" width="30" height="17" rx="8" fill="#0f172a" />
        <circle class="bot-eye" cx="26" cy="29.5" r="3.4" fill="#38bdf8" />
        <circle class="bot-eye" cx="38" cy="29.5" r="3.4" fill="#38bdf8" />
        <path d="M26 41.5 C28.5 44, 35.5 44, 38 41.5" stroke="#1d4ed8" stroke-width="2.5" stroke-linecap="round" />
        <circle cx="10" cy="31" r="3.5" fill="#e0f2fe" />
        <circle cx="54" cy="31" r="3.5" fill="#e0f2fe" />
      </svg>
    `;
  }

  override updated(changedProps: Map<string, unknown>): void {
    if (changedProps.has("loading")) {
      if (this.loading && !this.thinkingTimer) {
        this.thinkingPhase = 0;
        this.thinkingTimer = setInterval(() => {
          this.thinkingPhase = (this.thinkingPhase + 1) % 3;
        }, 700);
      } else if (!this.loading && this.thinkingTimer) {
        clearInterval(this.thinkingTimer);
        this.thinkingTimer = null;
      }
    }

    if (changedProps.has("messages") || changedProps.has("loading") || changedProps.has("open")) {
      const container = this.renderRoot.querySelector(".messages");
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    }
  }

  private readonly handleWindowKeyDown = (event: KeyboardEvent): void => {
    if (event.altKey && event.key.toLowerCase() === "z") {
      event.preventDefault();
      this.open = !this.open;
    }
  };

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof window !== "undefined") {
      window.addEventListener("keydown", this.handleWindowKeyDown);
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (typeof window !== "undefined") {
      window.removeEventListener("keydown", this.handleWindowKeyDown);
    }
    if (this.thinkingTimer) {
      clearInterval(this.thinkingTimer);
      this.thinkingTimer = null;
    }
  }

  private toggleOpen(): void {
    this.open = !this.open;
  }

  private handleReset(): void {
    this.dispatchEvent(new CustomEvent("zentra-reset", { bubbles: true, composed: true }));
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
    if (trimmed === "/clear") {
      this.draft = "";
      this.handleReset();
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

  private runQuickCommand(cmd: WidgetQuickCommand): void {
    this.draft = "";
    if (cmd.action === "reset") {
      this.handleReset();
      return;
    }
    if (cmd.prompt) {
      this.submitMessage(cmd.prompt);
    }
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

  private handleConfirm(confirmationId: string, decision: "confirm" | "reject"): void {
    this.dispatchEvent(
      new CustomEvent("zentra-confirm", {
        detail: { confirmationId, decision },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private handleFeedback(messageId: string, rating: "up" | "down"): void {
    this.dispatchEvent(
      new CustomEvent("zentra-feedback", {
        detail: { messageId, rating },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private async handleCopy(msg: WidgetMessage): Promise<void> {
    try {
      await navigator.clipboard?.writeText(msg.content);
      this.copiedId = msg.id;
      setTimeout(() => {
        if (this.copiedId === msg.id) {
          this.copiedId = "";
        }
      }, 1400);
    } catch {
      // ignore clipboard denial in headless browsers
    }
  }

  override render() {
    const thinkingLabels = [
      "Checking permissions & manifest…",
      "Searching knowledge & approved tools…",
      "Synthesizing grounded response…",
    ];
    const activeThinkingLabel = thinkingLabels[this.thinkingPhase] ?? thinkingLabels[0];

    return html`
      <div class="launcher-wrap" @keydown=${this.handleKeyDown}>
        ${this.open
          ? html`
              <section class="panel" role="dialog" aria-label=${this.titleText}>
                <header class="header">
                  <div class="header-left">
                    <div class="header-bot">${this.renderBotAvatar("bot-svg")}</div>
                    <div>
                      <div class="header-title">${this.titleText}</div>
                      <div class="header-sub">
                        ${this.loading
                          ? "Thinking…"
                          : this.currentRouteLabel
                            ? `Viewing ${this.currentRouteLabel}`
                            : "Connected & policy-guarded"}
                      </div>
                    </div>
                  </div>
                  <div class="header-actions">
                    ${this.messages.length > 0
                      ? html`
                          <button
                            class="reset-btn"
                            type="button"
                            aria-label="New conversation"
                            @click=${this.handleReset}
                          >
                            Reset
                          </button>
                        `
                      : nothing}
                    <button
                      class="close-btn"
                      type="button"
                      aria-label="Close assistant"
                      @click=${this.toggleOpen}
                    >
                      ×
                    </button>
                  </div>
                </header>

                <div class="messages">
                  ${this.messages.length === 0
                    ? html`
                        <div class="welcome-card">
                          <div class="welcome">${this.welcomeMessage}</div>
                          <div class="prompts-label">Try asking</div>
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
                        </div>
                      `
                    : nothing}
                  ${this.messages.map(
                    (msg) => html`
                      <div class="msg ${msg.role}">
                        <div>${msg.content}</div>
                        ${msg.structuredResults && msg.structuredResults.length > 0
                          ? msg.structuredResults.map(
                              (card) => html`
                                <div class="structured-card">
                                  <div class="structured-title">${card.title}</div>
                                  ${card.rows.map(
                                    (row) => html`
                                      <div class="structured-row">
                                        ${Object.entries(row).map(
                                          ([k, v]) => html`
                                            <span class="kv-pill"
                                              ><span class="kv-key">${k}:</span> ${String(v)}</span
                                            >
                                          `,
                                        )}
                                      </div>
                                    `,
                                  )}
                                </div>
                              `,
                            )
                          : nothing}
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
                        ${msg.pendingConfirmations && msg.pendingConfirmations.length > 0
                          ? msg.pendingConfirmations.map(
                              (conf) => html`
                                <div class="confirm-card">
                                  <div class="confirm-header">
                                    <span class="confirm-meta">Confirm ${conf.toolName} (${conf.riskLevel})</span>
                                    <span class="risk-badge">${conf.riskLevel} Write</span>
                                  </div>
                                  <pre class="confirm-args">${JSON.stringify(conf.args, null, 2)}</pre>
                                  ${conf.resolvedStatus
                                    ? html`<span class="status-pill">Status: ${conf.resolvedStatus}</span>`
                                    : html`
                                        <div class="actions">
                                          <button
                                            class="confirm-btn"
                                            type="button"
                                            ?disabled=${this.loading}
                                            @click=${() =>
                                              this.handleConfirm(conf.confirmationId, "confirm")}
                                          >
                                            Confirm
                                          </button>
                                          <button
                                            class="reject-btn"
                                            type="button"
                                            ?disabled=${this.loading}
                                            @click=${() =>
                                              this.handleConfirm(conf.confirmationId, "reject")}
                                          >
                                            Reject
                                          </button>
                                        </div>
                                      `}
                                </div>
                              `,
                            )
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
                        ${msg.reasoningSteps && msg.reasoningSteps.length > 0
                          ? html`
                              <details class="reasoning-details">
                                <summary class="reasoning-summary">
                                  Reasoning &amp; Policy Checks (${msg.reasoningSteps.length})
                                </summary>
                                <div class="reasoning-list">
                                  ${msg.reasoningSteps.map(
                                    (s) => html`
                                      <div class="step-${s.status}">
                                        ${s.status === "allowed" ? "✓" : s.status === "denied" ? "✗" : "•"}
                                        ${s.label}
                                      </div>
                                    `,
                                  )}
                                </div>
                              </details>
                            `
                          : nothing}
                        ${msg.role === "assistant"
                          ? html`
                              <div class="msg-footer">
                                <button
                                  class="mini-btn"
                                  type="button"
                                  @click=${() => void this.handleCopy(msg)}
                                >
                                  ${this.copiedId === msg.id ? "Copied" : "Copy"}
                                </button>
                                <button
                                  class="mini-btn ${msg.feedbackGiven === "up" ? "active" : ""}"
                                  type="button"
                                  aria-label="Helpful"
                                  @click=${() => this.handleFeedback(msg.id, "up")}
                                >
                                  Helpful
                                </button>
                                <button
                                  class="mini-btn ${msg.feedbackGiven === "down" ? "active" : ""}"
                                  type="button"
                                  aria-label="Not helpful"
                                  @click=${() => this.handleFeedback(msg.id, "down")}
                                >
                                  Issue
                                </button>
                              </div>
                            `
                          : nothing}
                      </div>
                    `,
                  )}
                  ${this.loading
                    ? html`
                        <div class="thinking-card" aria-label="Thinking">
                          <div class="thinking-dots"><span></span><span></span><span></span></div>
                          <span>${activeThinkingLabel}</span>
                        </div>
                      `
                    : nothing}
                </div>

                ${this.errorText ? html`<div class="error">${this.errorText}</div>` : nothing}

                ${this.draft.startsWith("/")
                  ? (() => {
                      const prefix = this.draft.toLowerCase();
                      const matches = this.quickCommands.filter((c) =>
                        c.command.toLowerCase().startsWith(prefix),
                      );
                      if (matches.length === 0) return nothing;
                      return html`
                        <div class="slash-menu" role="listbox" aria-label="Quick commands">
                          ${matches.map(
                            (cmd) => html`
                              <button
                                class="slash-item"
                                type="button"
                                @click=${() => this.runQuickCommand(cmd)}
                              >
                                <span class="slash-cmd">${cmd.command}</span>
                                <span>${cmd.label}</span>
                              </button>
                            `,
                          )}
                        </div>
                      `;
                    })()
                  : nothing}

                <form class="composer" @submit=${this.handleFormSubmit}>
                  <input
                    class="input"
                    type="text"
                    aria-label="Ask ZENTRA"
                    placeholder="Ask ZENTRA or type / for quick commands..."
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
          class="bot-launcher ${this.loading ? "thinking" : ""}"
          type="button"
          aria-label="Open ZENTRA Assistant"
          aria-expanded=${String(this.open)}
          @click=${this.toggleOpen}
        >
          ${this.renderBotAvatar("bot-svg")}
          <span class="bot-badge" aria-hidden="true"></span>
          <span class="bot-tooltip" aria-hidden="true">Ask ZENTRA AI (Alt+Z)</span>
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
