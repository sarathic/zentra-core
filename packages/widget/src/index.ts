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

export type WidgetThemeMode = "light" | "dark" | "system";

export class ZentraWidgetElement extends LitElement {
  static override properties = {
    open: { type: Boolean, reflect: true },
    expanded: { type: Boolean, reflect: true },
    themeMode: { type: String },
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
    selectedSlashIndex: { state: true },
    closingPulse: { state: true },
    respondingPulse: { state: true },
  };

  declare open: boolean;
  declare expanded: boolean;
  declare themeMode: WidgetThemeMode;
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
  declare selectedSlashIndex: number;
  declare closingPulse: boolean;
  declare respondingPulse: boolean;

  private thinkingTimer: ReturnType<typeof setInterval> | null = null;
  private closingTimer: ReturnType<typeof setTimeout> | null = null;
  private respondingTimer: ReturnType<typeof setTimeout> | null = null;
  private themeMediaQuery: MediaQueryList | null = null;

  constructor() {
    super();
    this.open = false;
    this.expanded = false;
    this.themeMode = "light";
    this.titleText = "ZENTRA AI";
    this.welcomeMessage =
      "Embedded ZENTRA Copilot. Ask where features live, inspect live workspace data, or run policy-checked actions.";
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
    this.selectedSlashIndex = 0;
    this.closingPulse = false;
    this.respondingPulse = false;
  }

  static override styles = css`
    :host {
      --zentra-accent: #d81363;
      --zentra-accent-2: #ff2e85;
      --zentra-accent-text: #ffffff;
      --zentra-bg: #ffffff;
      --zentra-surface: #fcfafc;
      --zentra-elevated: #f6f1f5;
      --zentra-border: #eadfe7;
      --zentra-border-strong: #d8c6d3;
      --zentra-text: #110d14;
      --zentra-muted: #6b5e6d;
      --zentra-header-bg: linear-gradient(135deg, #130914 0%, #3d0928 58%, var(--zentra-accent) 165%);
      --zentra-header-text: #ffffff;
      --zentra-header-muted: rgba(255, 255, 255, 0.8);
      --zentra-think-bg: #fdf2f8;
      --zentra-think-border: #fbcfe8;
      --zentra-think-text: #831843;
      --zentra-confirm-bg: #fffbeb;
      --zentra-confirm-border: #f59e0b;
      --zentra-confirm-text: #451a03;
      --zentra-shadow: 0 22px 54px -14px rgba(17, 13, 20, 0.24), 0 4px 16px -4px rgba(17, 13, 20, 0.08);
      position: fixed;
      right: 24px;
      bottom: 24px;
      z-index: 9999;
      font-family: "Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: var(--zentra-text);
    }

    :host([data-theme="dark"]) {
      --zentra-accent: #ec166e;
      --zentra-accent-2: #ff4d94;
      --zentra-accent-text: #ffffff;
      --zentra-bg: #09090f;
      --zentra-surface: #101018;
      --zentra-elevated: #181724;
      --zentra-border: rgba(255, 255, 255, 0.09);
      --zentra-border-strong: rgba(255, 255, 255, 0.16);
      --zentra-text: #f8fafc;
      --zentra-muted: #9ca3af;
      --zentra-header-bg: linear-gradient(135deg, #0c0a12 0%, #2c071d 55%, var(--zentra-accent) 175%);
      --zentra-header-text: #f8fafc;
      --zentra-header-muted: rgba(249, 168, 212, 0.82);
      --zentra-think-bg: rgba(236, 22, 110, 0.14);
      --zentra-think-border: rgba(236, 22, 110, 0.36);
      --zentra-think-text: #fbcfe8;
      --zentra-confirm-bg: rgba(245, 158, 11, 0.1);
      --zentra-confirm-border: rgba(245, 158, 11, 0.45);
      --zentra-confirm-text: #fef3c7;
      --zentra-shadow: 0 32px 72px -14px rgba(0, 0, 0, 0.84), 0 0 0 1px rgba(236, 22, 110, 0.14);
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

    @keyframes zentraListen {
      0%,
      100% {
        transform: translateY(0px) rotate(0deg);
      }
      35% {
        transform: translateY(-1.5px) rotate(-4deg);
      }
      70% {
        transform: translateY(-1px) rotate(3deg);
      }
    }

    @keyframes zentraScan {
      0%,
      100% {
        transform: translateX(0px) scale(1);
      }
      25% {
        transform: translateX(-2px) rotate(-5deg) scale(1.03);
      }
      75% {
        transform: translateX(2px) rotate(5deg) scale(1.03);
      }
    }

    @keyframes zentraEyeScan {
      0%,
      100% {
        transform: translateX(0px);
      }
      25% {
        transform: translateX(-2.2px);
      }
      75% {
        transform: translateX(2.2px);
      }
    }

    @keyframes zentraRespond {
      0%,
      100% {
        transform: translateY(0px) scale(1);
      }
      30% {
        transform: translateY(-3.5px) scale(1.08);
      }
      60% {
        transform: translateY(0px) scale(0.97);
      }
      80% {
        transform: translateY(-2px) scale(1.04);
      }
    }

    @keyframes zentraFarewell {
      0% {
        transform: rotate(0deg) scale(1);
      }
      25% {
        transform: rotate(-14deg) translateY(-3px) scale(1.06);
      }
      50% {
        transform: rotate(12deg) translateY(-3px) scale(1.06);
      }
      75% {
        transform: rotate(-8deg) translateY(-1.5px) scale(1.02);
      }
      100% {
        transform: rotate(0deg) scale(1);
      }
    }

    @keyframes zentraAntennaPulse {
      0%,
      100% {
        opacity: 0.9;
        transform: scale(1);
      }
      50% {
        opacity: 1;
        transform: scale(1.28);
      }
    }

    @keyframes zentraRadar {
      0% {
        box-shadow: 0 0 0 0 rgba(255, 46, 133, 0.55);
      }
      100% {
        box-shadow: 0 0 0 8px rgba(255, 46, 133, 0);
      }
    }

    .launcher-wrap {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }

    .bot-launcher {
      position: relative;
      width: 62px;
      height: 62px;
      padding: 0;
      border: 1.5px solid rgba(255, 46, 133, 0.65);
      border-radius: 18px;
      background: radial-gradient(circle at 50% 35%, #5c0732 0%, #1d0718 58%, #0c0911 100%);
      color: var(--zentra-accent-text);
      cursor: pointer;
      display: grid;
      place-items: center;
      box-shadow:
        0 14px 32px -6px rgba(0, 0, 0, 0.55),
        0 0 22px -6px rgba(236, 22, 110, 0.65);
      transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 180ms ease;
    }

    :host([data-theme="dark"]) .bot-launcher {
      border-color: rgba(255, 46, 133, 0.72);
      box-shadow:
        0 16px 38px -6px rgba(0, 0, 0, 0.82),
        0 0 24px -5px rgba(236, 22, 110, 0.65);
    }

    .bot-launcher::after {
      content: "";
      position: absolute;
      inset: -4px;
      border-radius: 21px;
      border: 1px solid rgba(236, 22, 110, 0.25);
      pointer-events: none;
    }

    .bot-launcher .bot-svg {
      width: 42px;
      height: 42px;
      animation: zentraFloat 3.6s ease-in-out infinite;
    }

    .bot-launcher .bot-svg.gesture-typing {
      animation: zentraListen 1.2s ease-in-out infinite;
    }

    .bot-launcher .bot-svg.gesture-searching {
      animation: zentraScan 1s ease-in-out infinite;
    }

    .bot-launcher .bot-svg.gesture-responding {
      animation: zentraRespond 0.7s ease-in-out infinite;
    }

    .bot-launcher .bot-svg.gesture-closing {
      animation: zentraFarewell 0.75s ease-in-out 1;
    }

    .bot-launcher:hover {
      transform: translateY(-2px) scale(1.04);
      box-shadow:
        0 16px 36px -6px rgba(0, 0, 0, 0.6),
        0 0 26px -2px var(--zentra-accent);
    }

    .bot-launcher.thinking::before {
      content: "";
      position: absolute;
      inset: -6px;
      border-radius: 22px;
      border: 2.5px solid transparent;
      border-top-color: var(--zentra-accent);
      border-right-color: var(--zentra-accent-2);
      animation: zentraOrbit 1s linear infinite;
    }

    .bot-badge {
      position: absolute;
      top: -1px;
      right: -1px;
      width: 14px;
      height: 14px;
      border-radius: 9999px;
      background: #22c55e;
      border: 2px solid var(--zentra-bg);
      box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.3);
    }

    .bot-svg {
      width: 36px;
      height: 36px;
      display: block;
      flex-shrink: 0;
      transform-origin: center;
    }

    .bot-antenna-orb {
      transform-origin: 42.5px 6.5px;
    }

    .bot-svg.gesture-typing .bot-antenna-orb,
    .bot-svg.gesture-searching .bot-antenna-orb,
    .bot-svg.gesture-responding .bot-antenna-orb {
      animation: zentraAntennaPulse 0.85s ease-in-out infinite;
    }

    .bot-eye {
      transform-origin: center;
      animation: zentraBlink 4.5s infinite;
    }

    .bot-svg.gesture-searching .bot-eye {
      animation: zentraEyeScan 0.9s ease-in-out infinite;
    }

    .bot-svg.gesture-responding .bot-eye {
      animation: zentraRespond 0.65s ease-in-out infinite;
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
      width: min(432px, calc(100vw - 32px));
      height: min(630px, calc(100vh - 104px));
      display: flex;
      flex-direction: column;
      background: var(--zentra-bg);
      border: 1px solid var(--zentra-border-strong);
      border-radius: 18px;
      box-shadow: var(--zentra-shadow);
      overflow: hidden;
      margin-bottom: 14px;
      animation: zentraSlideUp 180ms cubic-bezier(0.16, 1, 0.3, 1);
      transition: width 180ms cubic-bezier(0.16, 1, 0.3, 1), height 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .panel.expanded {
      width: min(580px, calc(100vw - 32px));
      height: min(740px, calc(100vh - 96px));
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 12px 14px;
      background: var(--zentra-header-bg);
      border-bottom: 1px solid rgba(255, 255, 255, 0.12);
      color: var(--zentra-header-text);
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
      flex: 1;
    }

    .header-text {
      min-width: 0;
      flex: 1;
    }

    .header-bot {
      width: 36px;
      height: 36px;
      flex-shrink: 0;
      border-radius: 11px;
      background: radial-gradient(circle at 50% 35%, rgba(236, 22, 110, 0.42), rgba(15, 10, 20, 0.85));
      border: 1px solid rgba(255, 77, 148, 0.45);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      overflow: hidden;
    }

    .header-bot .bot-svg {
      width: 26px;
      height: 26px;
      margin: 0 auto;
    }

    .header-bot.gesture-searching {
      animation: zentraRadar 1.2s ease-out infinite;
    }

    .header-bot .bot-svg.gesture-idle {
      animation: zentraFloat 3.6s ease-in-out infinite;
    }

    .header-bot .bot-svg.gesture-typing {
      animation: zentraListen 1.2s ease-in-out infinite;
    }

    .header-bot .bot-svg.gesture-searching {
      animation: zentraScan 1s ease-in-out infinite;
    }

    .header-bot .bot-svg.gesture-responding {
      animation: zentraRespond 0.7s ease-in-out infinite;
    }

    .header-title {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: -0.015em;
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .studio-dot {
      width: 6px;
      height: 6px;
      flex-shrink: 0;
      border-radius: 9999px;
      background: #4ade80;
      box-shadow: 0 0 6px #4ade80;
    }

    .header-sub {
      font-size: 11px;
      color: var(--zentra-header-muted);
      margin-top: 2px;
      display: flex;
      align-items: center;
      gap: 5px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }

    .reset-btn,
    .close-btn {
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.18);
      color: var(--zentra-header-text);
      font-size: 11px;
      font-weight: 600;
      border-radius: 7px;
      cursor: pointer;
      padding: 4px 8px;
      line-height: 1.25;
      white-space: nowrap;
      transition: background 140ms ease;
    }

    .close-btn {
      font-size: 14px;
      line-height: 1;
      padding: 4px 8px;
    }

    .reset-btn:hover,
    .close-btn:hover {
      background: rgba(255, 255, 255, 0.25);
    }

    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      background: var(--zentra-surface);
      scroll-behavior: smooth;
    }

    .welcome-card {
      background: var(--zentra-bg);
      border: 1px solid var(--zentra-border);
      border-radius: 14px;
      padding: 15px;
    }

    .welcome {
      font-size: 13px;
      color: var(--zentra-text);
      opacity: 0.88;
      line-height: 1.55;
    }

    .prompts-label {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--zentra-muted);
      margin-top: 14px;
      margin-bottom: 8px;
    }

    .prompts {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .prompt-chip {
      font-size: 12px;
      padding: 6px 11px;
      border-radius: 9999px;
      border: 1px solid var(--zentra-border-strong);
      background: var(--zentra-surface);
      color: var(--zentra-text);
      cursor: pointer;
      transition: border-color 140ms ease, background 140ms ease;
    }

    .prompt-chip:hover {
      border-color: var(--zentra-accent);
      background: var(--zentra-elevated);
    }

    .msg {
      display: flex;
      flex-direction: column;
      gap: 8px;
      flex-shrink: 0;
      max-width: 88%;
      padding: 10px 13px;
      border-radius: 13px;
      font-size: 13px;
      line-height: 1.5;
      white-space: normal;
      word-break: break-word;
    }

    .msg-text {
      white-space: pre-wrap;
      margin: 0;
    }

    .msg.user {
      align-self: flex-end;
      background: var(--zentra-accent);
      color: var(--zentra-accent-text);
      font-weight: 500;
      border-bottom-right-radius: 4px;
      box-shadow: 0 3px 10px -2px rgba(236, 22, 110, 0.35);
    }

    .msg.assistant {
      align-self: flex-start;
      background: var(--zentra-bg);
      border: 1px solid var(--zentra-border);
      color: var(--zentra-text);
      border-bottom-left-radius: 4px;
    }

    .thinking-card {
      align-self: flex-start;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 13px;
      border-radius: 12px;
      background: var(--zentra-think-bg);
      border: 1px solid var(--zentra-think-border);
      font-size: 12px;
      color: var(--zentra-think-text);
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
      border: 1px solid var(--zentra-border-strong);
      border-radius: 10px;
      overflow: hidden;
      background: var(--zentra-surface);
    }

    .structured-title {
      padding: 6px 10px;
      font-size: 11px;
      font-weight: 600;
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
      background: var(--zentra-elevated);
      border-bottom: 1px solid var(--zentra-border);
      color: var(--zentra-text);
    }

    .structured-row {
      padding: 8px 10px;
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
      font-size: 11.5px;
      color: var(--zentra-text);
    }

    .kv-key {
      color: var(--zentra-muted);
      font-weight: 600;
    }

    .reasoning-details {
      font-size: 11px;
      color: var(--zentra-muted);
    }

    .reasoning-summary {
      cursor: pointer;
      font-weight: 600;
      user-select: none;
      color: var(--zentra-text);
      opacity: 0.85;
      text-align: left;
      line-height: 1.4;
    }

    .reasoning-list {
      margin-top: 6px;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--zentra-surface);
      border: 1px solid var(--zentra-border);
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
    }

    .step-allowed {
      color: #16a34a;
    }

    :host([data-theme="dark"]) .step-allowed {
      color: #4ade80;
    }

    .step-denied {
      color: #dc2626;
    }

    :host([data-theme="dark"]) .step-denied {
      color: #f87171;
    }

    .actions,
    .citations,
    .msg-footer {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }

    .msg-footer {
      justify-content: flex-end;
      border-top: 1px solid var(--zentra-border);
      padding-top: 8px;
      margin-top: 2px;
    }

    .mini-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 4px 10px;
      font-size: 11px;
      font-weight: 500;
      line-height: 1.2;
      white-space: nowrap;
      border-radius: 6px;
      border: 1px solid var(--zentra-border);
      background: var(--zentra-surface);
      color: var(--zentra-muted);
      cursor: pointer;
      transition: border-color 120ms ease, color 120ms ease;
    }

    .mini-btn:hover {
      color: var(--zentra-text);
      border-color: var(--zentra-border-strong);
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
      border-radius: 8px;
      border: 1px solid var(--zentra-accent);
      background: transparent;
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
      padding: 12px;
      border-radius: 11px;
      border: 1px solid var(--zentra-confirm-border);
      background: var(--zentra-confirm-bg);
      font-size: 12px;
      color: var(--zentra-confirm-text);
    }

    .confirm-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 7px;
      gap: 8px;
    }

    .confirm-meta {
      font-weight: 700;
    }

    .risk-badge {
      font-size: 10px;
      font-weight: 700;
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
      padding: 2px 8px;
      border-radius: 9999px;
      background: rgba(245, 158, 11, 0.2);
      border: 1px solid var(--zentra-confirm-border);
    }

    .confirm-args {
      margin: 4px 0 9px;
      padding: 8px 9px;
      border-radius: 7px;
      background: var(--zentra-bg);
      border: 1px solid var(--zentra-border-strong);
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
      font-size: 11px;
      overflow-x: auto;
      color: var(--zentra-text);
    }

    .confirm-btn {
      padding: 6px 13px;
      border-radius: 7px;
      border: none;
      background: var(--zentra-accent);
      color: var(--zentra-accent-text);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }

    .reject-btn {
      padding: 6px 12px;
      border-radius: 7px;
      border: 1px solid var(--zentra-border-strong);
      background: var(--zentra-bg);
      color: var(--zentra-text);
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
    }

    .status-pill {
      display: inline-block;
      font-size: 11px;
      font-weight: 600;
      padding: 2px 9px;
      border-radius: 9999px;
      background: var(--zentra-elevated);
      color: var(--zentra-text);
    }

    .citation-tag {
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 6px;
      background: var(--zentra-surface);
      border: 1px solid var(--zentra-border);
      color: var(--zentra-muted);
    }

    .error {
      padding: 9px 12px;
      font-size: 12px;
      color: #b91c1c;
      background: #fef2f2;
      border-top: 1px solid #fecaca;
    }

    :host([data-theme="dark"]) .error {
      color: #fecaca;
      background: rgba(239, 68, 68, 0.14);
      border-top: 1px solid rgba(239, 68, 68, 0.35);
    }

    .composer {
      display: flex;
      gap: 8px;
      padding: 11px 12px;
      border-top: 1px solid var(--zentra-border);
      background: var(--zentra-bg);
    }

    .input {
      flex: 1;
      padding: 9px 12px;
      font-size: 13px;
      border-radius: 10px;
      border: 1px solid var(--zentra-border-strong);
      background: var(--zentra-surface);
      color: var(--zentra-text);
      outline: none;
    }

    .input::placeholder {
      color: var(--zentra-muted);
    }

    .send-btn {
      padding: 9px 15px;
      border: none;
      border-radius: 10px;
      background: var(--zentra-accent);
      color: var(--zentra-accent-text);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: filter 140ms ease;
    }

    .send-btn:hover:not(:disabled) {
      filter: brightness(1.06);
    }

    .send-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    .slash-menu {
      margin: 0 12px 6px;
      border: 1px solid var(--zentra-border-strong);
      border-radius: 11px;
      background: var(--zentra-bg);
      box-shadow: var(--zentra-shadow);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .slash-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 11px;
      border: none;
      border-bottom: 1px solid var(--zentra-border);
      background: transparent;
      color: var(--zentra-text);
      font-size: 12px;
      text-align: left;
      cursor: pointer;
    }

    .slash-item:last-child {
      border-bottom: none;
    }

    .slash-item:hover,
    .slash-item.active {
      background: var(--zentra-elevated);
    }

    .slash-cmd {
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
      font-weight: 700;
      color: var(--zentra-accent);
    }

    .bot-tooltip {
      position: absolute;
      right: 74px;
      top: 50%;
      transform: translateY(-50%) translateX(6px);
      background: #0b0910;
      border: 1px solid rgba(236, 22, 110, 0.4);
      color: #ffffff;
      font-size: 11px;
      font-weight: 600;
      padding: 5px 10px;
      border-radius: 8px;
      white-space: nowrap;
      opacity: 0;
      pointer-events: none;
      transition: opacity 150ms ease, transform 150ms ease;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);
    }

    .bot-launcher:hover .bot-tooltip {
      opacity: 1;
      transform: translateY(-50%) translateX(0);
    }
  `;

  private getActiveGesture(): "idle" | "typing" | "searching" | "responding" | "closing" {
    if (this.closingPulse && !this.open) {
      return "closing";
    }
    if (this.loading) {
      return this.thinkingPhase >= 2 ? "responding" : "searching";
    }
    if (this.respondingPulse) {
      return "responding";
    }
    if (this.draft.trim().length > 0) {
      return "typing";
    }
    return "idle";
  }

  private renderBotAvatar(sizeClass = "bot-svg", gradId = "launcher", gesture = "idle") {
    const ribbonId = `zentraBotRibbon-${gradId}`;
    return html`
      <svg class=${`${sizeClass} gesture-${gesture}`} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id=${ribbonId} x1="8" y1="54" x2="58" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#ff2e85" />
            <stop offset="100%" stop-color="#be0952" />
          </linearGradient>
        </defs>
        <!-- Orbiting pink ZENTRA ribbon -->
        <path
          d="M11 43 C4 48, 12 56, 30 53 C46 50, 58 41, 56 32 C54 27, 48 26, 44 28"
          stroke=${`url(#${ribbonId})`}
          stroke-width="4.2"
          stroke-linecap="round"
        />
        <!-- Antenna -->
        <line x1="33" y1="15" x2="41" y2="7" stroke="#f1f5f9" stroke-width="2.4" stroke-linecap="round" />
        <circle class="bot-antenna-orb" cx="42.5" cy="6.5" r="4" fill="#ff2e85" />
        <!-- Ear pods -->
        <rect x="10" y="25" width="5" height="11" rx="2.5" fill="#cbd5e1" />
        <rect x="49" y="25" width="5" height="11" rx="2.5" fill="#cbd5e1" />
        <!-- Robot head -->
        <rect x="13" y="14" width="38" height="28" rx="14" fill="#ffffff" />
        <!-- Dark visor -->
        <rect x="17.5" y="18.5" width="29" height="19" rx="9.5" fill="#0d0b14" />
        <!-- Happy pink crescent eyes -->
        <path
          class="bot-eye"
          d="M22.5 29.5 C23.8 26.2, 27.6 26.2, 29 29.5"
          stroke="#ff2e85"
          stroke-width="2.7"
          stroke-linecap="round"
        />
        <path
          class="bot-eye"
          d="M35 29.5 C36.4 26.2, 40.2 26.2, 41.5 29.5"
          stroke="#ff2e85"
          stroke-width="2.7"
          stroke-linecap="round"
        />
        <!-- Torso + plug icon -->
        <path d="M21 43 C21 40, 43 40, 43 43 L41 53 C40.5 55, 23.5 55, 23 53 Z" fill="#f8fafc" />
        <rect x="29.5" y="45.5" width="5" height="4.2" rx="1.2" fill="#ec166e" />
        <line x1="30.8" y1="43.5" x2="30.8" y2="45.6" stroke="#ec166e" stroke-width="1.3" stroke-linecap="round" />
        <line x1="33.2" y1="43.5" x2="33.2" y2="45.6" stroke="#ec166e" stroke-width="1.3" stroke-linecap="round" />
      </svg>
    `;
  }

  private readonly applyResolvedTheme = (): void => {
    const prefersDark =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    const resolved: "light" | "dark" =
      this.themeMode === "system" ? (prefersDark ? "dark" : "light") : this.themeMode;
    this.setAttribute("data-theme", resolved);
  };

  override updated(changedProps: Map<string, unknown>): void {
    if (changedProps.has("themeMode")) {
      this.applyResolvedTheme();
    }

    if (changedProps.has("open")) {
      const wasOpen = changedProps.get("open") as boolean | undefined;
      if (wasOpen === true && !this.open) {
        this.closingPulse = true;
        if (this.closingTimer) {
          clearTimeout(this.closingTimer);
        }
        this.closingTimer = setTimeout(() => {
          this.closingPulse = false;
          this.closingTimer = null;
        }, 750);
      } else if (this.open) {
        this.closingPulse = false;
      }
    }

    if (changedProps.has("loading")) {
      if (this.loading && !this.thinkingTimer) {
        this.thinkingPhase = 0;
        this.respondingPulse = false;
        this.thinkingTimer = setInterval(() => {
          this.thinkingPhase = (this.thinkingPhase + 1) % 3;
        }, 700);
      } else if (!this.loading && this.thinkingTimer) {
        clearInterval(this.thinkingTimer);
        this.thinkingTimer = null;
        if (this.messages.some((m) => m.role === "assistant")) {
          this.respondingPulse = true;
          if (this.respondingTimer) {
            clearTimeout(this.respondingTimer);
          }
          this.respondingTimer = setTimeout(() => {
            this.respondingPulse = false;
            this.respondingTimer = null;
          }, 1250);
        }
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
    this.applyResolvedTheme();
    if (typeof window !== "undefined") {
      window.addEventListener("keydown", this.handleWindowKeyDown);
      if (typeof window.matchMedia === "function") {
        this.themeMediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
        this.themeMediaQuery.addEventListener("change", this.applyResolvedTheme);
      }
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (typeof window !== "undefined") {
      window.removeEventListener("keydown", this.handleWindowKeyDown);
    }
    if (this.themeMediaQuery) {
      this.themeMediaQuery.removeEventListener("change", this.applyResolvedTheme);
      this.themeMediaQuery = null;
    }
    if (this.thinkingTimer) {
      clearInterval(this.thinkingTimer);
      this.thinkingTimer = null;
    }
    if (this.closingTimer) {
      clearTimeout(this.closingTimer);
      this.closingTimer = null;
    }
    if (this.respondingTimer) {
      clearTimeout(this.respondingTimer);
      this.respondingTimer = null;
    }
  }

  private cycleThemeMode(): void {
    const order: WidgetThemeMode[] = ["light", "dark", "system"];
    const next = order[(order.indexOf(this.themeMode) + 1) % order.length] ?? "light";
    this.themeMode = next;
    this.dispatchEvent(
      new CustomEvent("zentra-theme-change", { detail: { mode: next }, bubbles: true, composed: true }),
    );
  }

  private toggleOpen(): void {
    this.open = !this.open;
  }

  private toggleExpanded(): void {
    this.expanded = !this.expanded;
  }

  private getFilteredCommands(): WidgetQuickCommand[] {
    if (!this.draft.startsWith("/")) {
      return [];
    }
    const prefix = this.draft.toLowerCase();
    return this.quickCommands.filter((c) => c.command.toLowerCase().startsWith(prefix));
  }

  private handleReset(): void {
    this.dispatchEvent(new CustomEvent("zentra-reset", { bubbles: true, composed: true }));
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (event.key === "Escape" && this.open) {
      this.open = false;
      return;
    }
    const matches = this.getFilteredCommands();
    if (matches.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        this.selectedSlashIndex = (this.selectedSlashIndex + 1) % matches.length;
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        this.selectedSlashIndex = (this.selectedSlashIndex - 1 + matches.length) % matches.length;
      } else if (event.key === "Enter" && !event.shiftKey) {
        const chosen = matches[this.selectedSlashIndex] ?? matches[0];
        if (chosen && this.draft !== chosen.prompt) {
          event.preventDefault();
          this.runQuickCommand(chosen);
        }
      }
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
    const safePath = action.path.trim();
    if (!(safePath.startsWith("/") && !safePath.startsWith("//")) && !safePath.startsWith("#")) {
      return;
    }
    this.dispatchEvent(
      new CustomEvent("zentra-navigate", {
        detail: { ...action, path: safePath },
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
      "Checking permissions & context…",
      "Searching knowledge & approved actions…",
      "Synthesizing grounded response…",
    ];
    const activeThinkingLabel = thinkingLabels[this.thinkingPhase] ?? thinkingLabels[0];
    const slashMatches = this.getFilteredCommands();
    const gesture = this.getActiveGesture();
    const statusLabel =
      gesture === "searching"
        ? "Searching knowledge & actions…"
        : gesture === "responding"
          ? this.loading
            ? "Synthesizing response…"
            : "Response ready"
          : gesture === "typing"
            ? "Listening to your prompt…"
            : this.currentRouteLabel
              ? `Viewing ${this.currentRouteLabel}`
              : "Ready to assist";

    return html`
      <div class="launcher-wrap" @keydown=${this.handleKeyDown}>
        ${this.open
          ? html`
              <section class="panel ${this.expanded ? "expanded" : ""}" role="dialog" aria-label=${this.titleText}>
                <header class="header">
                  <div class="header-left">
                    <div class=${`header-bot gesture-${gesture}`}>${this.renderBotAvatar("bot-svg", "header", gesture)}</div>
                    <div class="header-text">
                      <div class="header-title">${this.titleText}</div>
                      <div class="header-sub">
                        <span class="studio-dot" aria-hidden="true"></span>
                        <span>${statusLabel}</span>
                      </div>
                    </div>
                  </div>
                  <div class="header-actions">
                    <button
                      class="reset-btn"
                      type="button"
                      aria-label=${`Theme: ${this.themeMode}`}
                      title="Switch theme (Light / Dark / System)"
                      @click=${this.cycleThemeMode}
                    >
                      ${this.themeMode === "light" ? "Light" : this.themeMode === "dark" ? "Dark" : "System"}
                    </button>
                    <button
                      class="reset-btn"
                      type="button"
                      aria-label=${this.expanded ? "Compact panel" : "Expand panel"}
                      @click=${this.toggleExpanded}
                    >
                      ${this.expanded ? "Compact" : "Expand"}
                    </button>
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
                        <div class="msg-text">${msg.content}</div>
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

                ${slashMatches.length > 0
                  ? html`
                      <div class="slash-menu" role="listbox" aria-label="Quick commands">
                        ${slashMatches.map(
                          (cmd, idx) => html`
                            <button
                              class="slash-item ${idx === this.selectedSlashIndex ? "active" : ""}"
                              type="button"
                              @click=${() => this.runQuickCommand(cmd)}
                            >
                              <span class="slash-cmd">${cmd.command}</span>
                              <span>${cmd.label}</span>
                            </button>
                          `,
                        )}
                      </div>
                    `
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
                      this.selectedSlashIndex = 0;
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
          ${this.renderBotAvatar("bot-svg", "launcher", gesture)}
          <span class="bot-badge" aria-hidden="true"></span>
          <span class="bot-tooltip" aria-hidden="true">Ask ZENTRA Assistant</span>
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
