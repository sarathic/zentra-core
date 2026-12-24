import { z } from "zod";
import {
  SDK_COMPATIBILITY_VERSION,
  validateAndNormalizeManifest,
  type ApplicationManifest,
  type ModuleManifest,
} from "@zentra/manifest";
import { EnvironmentKindSchema, type EnvironmentKind } from "@zentra/shared-types";
import {
  defineZentraWidget,
  type WidgetCitation,
  type WidgetConfirmationPreview,
  type WidgetMessage,
  type WidgetNavigationAction,
  type WidgetQuickCommand,
  type WidgetReasoningStep,
  type WidgetStructuredResult,
  type WidgetThemeMode,
  type ZentraWidgetElement,
} from "@zentra/widget";

export interface ZentraInitConfig {
  appKey: string;
  environment?: EnvironmentKind;
  publicKey: string;
  apiBaseUrl: string;
  getHostAssertion: () => Promise<string>;
  theme?: {
    mode?: WidgetThemeMode;
    accentColor?: string;
    accentTextColor?: string;
    backgroundColor?: string;
    textColor?: string;
  };
  title?: string;
  welcomeMessage?: string;
  suggestedPrompts?: string[];
  quickCommands?: WidgetQuickCommand[];
  onActionExecuted?: (event: { status: string; data?: unknown }) => void;
  fetchImpl?: typeof fetch;
}

export interface RegisterApplicationInput {
  name: string;
  version: string;
  description?: string;
  supportedLocales?: string[];
}

export interface RegisterNavigationInput {
  routeKey: string;
  open: () => void | Promise<void>;
}

export interface PageContextInput {
  routePath?: string;
  routeKey?: string;
  recordType?: string;
  recordId?: string;
}

const BootstrapResponseSchema = z.object({
  sessionToken: z.string().min(1),
  expiresAt: z.string().min(1),
});

const ChatResponseSchema = z.object({
  conversationId: z.string().min(1),
  reply: z.string(),
  citations: z
    .array(
      z.object({
        kind: z.enum(["manifest_module", "manifest_route"]),
        key: z.string(),
        label: z.string(),
        path: z.string().optional(),
      }),
    )
    .default([]),
  navigationActions: z
    .array(
      z.object({
        routeKey: z.string(),
        path: z.string(),
        label: z.string(),
      }),
    )
    .default([]),
  pendingConfirmations: z
    .array(
      z.object({
        confirmationId: z.string(),
        toolName: z.string(),
        riskLevel: z.enum(["R0", "R1", "R2", "R3"]),
        args: z.record(z.unknown()),
      }),
    )
    .default([]),
  structuredResults: z
    .array(
      z.object({
        title: z.string(),
        rows: z.array(z.record(z.unknown())),
      }),
    )
    .default([]),
  reasoningSteps: z
    .array(
      z.object({
        label: z.string(),
        status: z.enum(["allowed", "denied", "info"]),
      }),
    )
    .default([]),
});

const StoredMessagesResponseSchema = z.array(
  z.object({
    id: z.string(),
    role: z.string(),
    content: z.string(),
    citations: z
      .array(
        z.object({
          kind: z.enum(["manifest_module", "manifest_route"]),
          key: z.string(),
          label: z.string(),
          path: z.string().optional(),
        }),
      )
      .default([]),
  }),
);

const ConfirmResponseSchema = z.object({
  status: z.enum(["executed", "rejected"]),
  data: z.unknown().optional(),
});

export class ZentraClient {
  private readonly apiBaseUrl: string;
  private readonly environment: EnvironmentKind;
  private readonly fetchImpl: typeof fetch;
  private appMeta: RegisterApplicationInput = {
    name: "",
    version: "0.1.0",
    description: "",
    supportedLocales: ["en"],
  };
  private readonly modules: ModuleManifest[] = [];
  private readonly navigationHandlers = new Map<string, () => void | Promise<void>>();
  private pageContext: PageContextInput = {};
  private sessionToken: string | null = null;
  private conversationId: string | null = null;
  private widgetElement: ZentraWidgetElement | null = null;

  private constructor(private readonly config: ZentraInitConfig) {
    EnvironmentKindSchema.parse(config.environment ?? "development");
    if (!config.publicKey.trim()) {
      throw new Error("Zentra.init requires a non-empty publicKey");
    }
    this.apiBaseUrl = config.apiBaseUrl.replace(/\/$/, "");
    this.environment = config.environment ?? "development";
    this.fetchImpl = config.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
    this.appMeta.name = config.appKey;
  }

  static init(config: ZentraInitConfig): ZentraClient {
    return new ZentraClient(config);
  }

  registerApplication(input: RegisterApplicationInput): this {
    this.appMeta = {
      name: input.name,
      version: input.version,
      description: input.description ?? "",
      supportedLocales: input.supportedLocales ?? ["en"],
    };
    return this;
  }

  registerModule(moduleInput: ModuleManifest): this {
    const existingIndex = this.modules.findIndex((m) => m.key === moduleInput.key);
    if (existingIndex >= 0) {
      this.modules[existingIndex] = moduleInput;
    } else {
      this.modules.push(moduleInput);
    }
    return this;
  }

  registerNavigation(input: RegisterNavigationInput): this {
    this.navigationHandlers.set(input.routeKey, input.open);
    return this;
  }

  setPageContext(context: PageContextInput): this {
    this.pageContext = { ...context };
    if (this.widgetElement) {
      this.widgetElement.currentRouteLabel = context.routePath ?? "";
    }
    return this;
  }

  buildManifest(): ApplicationManifest {
    const { manifest, issues } = validateAndNormalizeManifest({
      appKey: this.config.appKey,
      name: this.appMeta.name,
      version: this.appMeta.version,
      environment: this.environment,
      sdkVersion: SDK_COMPATIBILITY_VERSION,
      description: this.appMeta.description ?? "",
      supportedLocales: this.appMeta.supportedLocales ?? ["en"],
      modules: this.modules,
      tools: [],
    });

    if (issues.length > 0) {
      throw new Error(`Invalid ZENTRA manifest: ${issues.join("; ")}`);
    }

    return manifest;
  }

  async ensureSession(): Promise<string> {
    if (this.sessionToken) {
      return this.sessionToken;
    }

    const hostAssertion = await this.config.getHostAssertion();
    const res = await this.fetchImpl(`${this.apiBaseUrl}/v1/bootstrap`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        publicKey: this.config.publicKey,
        hostAssertion,
      }),
    });

    if (!res.ok) {
      throw new Error(`Bootstrap failed (${res.status})`);
    }

    const parsed = BootstrapResponseSchema.parse(await res.json());
    this.sessionToken = parsed.sessionToken;
    return parsed.sessionToken;
  }

  async sendMessage(message: string): Promise<{
    conversationId: string;
    reply: string;
    citations: WidgetCitation[];
    navigationActions: WidgetNavigationAction[];
    pendingConfirmations: WidgetConfirmationPreview[];
    structuredResults: WidgetStructuredResult[];
    reasoningSteps: WidgetReasoningStep[];
  }> {
    const token = await this.ensureSession();
    const res = await this.fetchImpl(`${this.apiBaseUrl}/v1/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...(this.conversationId ? { conversationId: this.conversationId } : {}),
        message,
        pageContext: this.pageContext,
      }),
    });

    if (res.status === 401) {
      this.sessionToken = null;
      throw new Error("Session expired; please retry");
    }
    if (!res.ok) {
      throw new Error(`Chat request failed (${res.status})`);
    }

    const parsed = ChatResponseSchema.parse(await res.json());
    this.saveConversationId(parsed.conversationId);
    return parsed;
  }

  async submitFeedback(messageId: string, rating: "up" | "down"): Promise<void> {
    if (!this.conversationId) {
      return;
    }
    const token = await this.ensureSession();
    await this.fetchImpl(
      `${this.apiBaseUrl}/v1/conversations/${encodeURIComponent(this.conversationId)}/feedback`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ messageId, rating }),
      },
    );
  }

  private getStorageKey(): string {
    return `zentra:conv:${this.config.appKey}:${this.environment}`;
  }

  private loadStoredConversationId(): string | null {
    try {
      return typeof sessionStorage !== "undefined"
        ? sessionStorage.getItem(this.getStorageKey())
        : null;
    } catch {
      return null;
    }
  }

  private saveConversationId(id: string | null): void {
    this.conversationId = id;
    try {
      if (typeof sessionStorage !== "undefined") {
        if (id) {
          sessionStorage.setItem(this.getStorageKey(), id);
        } else {
          sessionStorage.removeItem(this.getStorageKey());
        }
      }
    } catch {
      // ignore storage restrictions
    }
  }

  private async restoreConversationHistory(el: ZentraWidgetElement): Promise<void> {
    const storedId = this.loadStoredConversationId();
    if (!storedId) {
      return;
    }
    try {
      const token = await this.ensureSession();
      const res = await this.fetchImpl(
        `${this.apiBaseUrl}/v1/conversations/${encodeURIComponent(storedId)}/messages`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!res.ok) {
        this.saveConversationId(null);
        return;
      }
      const rows = StoredMessagesResponseSchema.parse(await res.json());
      this.conversationId = storedId;
      el.messages = rows
        .filter((r) => r.role === "user" || r.role === "assistant")
        .map((r) => ({
          id: r.id,
          role: r.role as "user" | "assistant",
          content: r.content,
          citations: r.citations,
        }));
    } catch {
      // ignore restore failure
    }
  }

  async confirmAction(
    confirmationId: string,
    decision: "confirm" | "reject",
  ): Promise<{ status: "executed" | "rejected"; data?: unknown }> {
    const token = await this.ensureSession();
    const res = await this.fetchImpl(`${this.apiBaseUrl}/v1/actions/confirm`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ confirmationId, decision }),
    });

    if (res.status === 401) {
      this.sessionToken = null;
      throw new Error("Session expired; please retry");
    }
    if (!res.ok) {
      throw new Error(`Confirmation request failed (${res.status})`);
    }

    return ConfirmResponseSchema.parse(await res.json());
  }

  async navigateToRoute(action: WidgetNavigationAction): Promise<boolean> {
    const manifest = this.buildManifest();
    const isRegisteredInManifest = manifest.modules.some((m) =>
      m.routes.some((r) => r.key === action.routeKey && r.path === action.path),
    );
    if (!isRegisteredInManifest) {
      return false;
    }

    const handler = this.navigationHandlers.get(action.routeKey);
    if (!handler) {
      return false;
    }

    await handler();
    return true;
  }

  mountWidget(container: HTMLElement = document.body): ZentraWidgetElement {
    if (this.widgetElement) {
      return this.widgetElement;
    }

    defineZentraWidget();
    const el = document.createElement("zentra-widget") as ZentraWidgetElement;
    if (this.config.title) {
      el.titleText = this.config.title;
    }
    if (this.config.welcomeMessage) {
      el.welcomeMessage = this.config.welcomeMessage;
    }
    if (this.config.suggestedPrompts && this.config.suggestedPrompts.length > 0) {
      el.suggestedPrompts = this.config.suggestedPrompts;
    }
    const routeCommands: WidgetQuickCommand[] = this.modules.flatMap((mod) =>
      mod.routes.map((r) => ({
        command: `/${r.key}`,
        label: `Open ${r.label}`,
        prompt: `Where is ${r.label}?`,
      })),
    );
    el.quickCommands = [
      ...(this.config.quickCommands ?? []),
      ...routeCommands,
      { command: "/clear", label: "Start a fresh conversation", action: "reset" },
    ];
    if (this.pageContext.routePath) {
      el.currentRouteLabel = this.pageContext.routePath;
    }
    if (this.config.theme?.mode) {
      el.themeMode = this.config.theme.mode;
    }
    if (this.config.theme?.accentColor) {
      el.style.setProperty("--zentra-accent", this.config.theme.accentColor);
    }
    if (this.config.theme?.accentTextColor) {
      el.style.setProperty("--zentra-accent-text", this.config.theme.accentTextColor);
    }
    if (this.config.theme?.backgroundColor) {
      el.style.setProperty("--zentra-bg", this.config.theme.backgroundColor);
    }
    if (this.config.theme?.textColor) {
      el.style.setProperty("--zentra-text", this.config.theme.textColor);
    }

    el.addEventListener("zentra-send", (event: Event) => {
      const custom = event as CustomEvent<{ message: string }>;
      void this.handleWidgetSend(el, custom.detail.message);
    });

    el.addEventListener("zentra-navigate", (event: Event) => {
      const custom = event as CustomEvent<WidgetNavigationAction>;
      void this.navigateToRoute(custom.detail);
    });

    el.addEventListener("zentra-confirm", (event: Event) => {
      const custom = event as CustomEvent<{ confirmationId: string; decision: "confirm" | "reject" }>;
      void this.handleWidgetConfirm(el, custom.detail.confirmationId, custom.detail.decision);
    });

    el.addEventListener("zentra-reset", () => {
      this.saveConversationId(null);
      el.messages = [];
      el.errorText = "";
    });

    el.addEventListener("zentra-feedback", (event: Event) => {
      const custom = event as CustomEvent<{ messageId: string; rating: "up" | "down" }>;
      el.messages = el.messages.map((m) =>
        m.id === custom.detail.messageId ? { ...m, feedbackGiven: custom.detail.rating } : m,
      );
      void this.submitFeedback(custom.detail.messageId, custom.detail.rating);
    });

    container.appendChild(el);
    this.widgetElement = el;
    void this.restoreConversationHistory(el);
    return el;
  }

  unmountWidget(): void {
    if (this.widgetElement) {
      this.widgetElement.remove();
      this.widgetElement = null;
    }
  }

  /** Updates the mounted widget's color theme mode ('light' | 'dark' | 'system'). */
  setThemeMode(mode: WidgetThemeMode): void {
    if (this.widgetElement) {
      this.widgetElement.themeMode = mode;
    }
  }

  /** Opens the mounted widget and optionally prefills or sends a contextual prompt. */
  openWithPrompt(prompt?: string, autoSend = false): void {
    if (!this.widgetElement) {
      return;
    }
    this.widgetElement.open = true;
    if (prompt && prompt.trim()) {
      if (autoSend) {
        void this.handleWidgetSend(this.widgetElement, prompt.trim());
      } else {
        this.widgetElement.draft = prompt.trim();
      }
    }
  }

  private async handleWidgetSend(el: ZentraWidgetElement, text: string): Promise<void> {
    const userMsg: WidgetMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content: text,
    };
    el.messages = [...el.messages, userMsg];
    el.loading = true;
    el.errorText = "";

    try {
      const response = await this.sendMessage(text);
      const assistantMsg: WidgetMessage = {
        id: `a_${Date.now()}`,
        role: "assistant",
        content: response.reply,
        citations: response.citations,
        navigationActions: response.navigationActions,
        pendingConfirmations: response.pendingConfirmations,
        structuredResults: response.structuredResults,
        reasoningSteps: response.reasoningSteps,
      };
      el.messages = [...el.messages, assistantMsg];
      this.config.onActionExecuted?.({ status: "chat_completed" });
    } catch (err) {
      el.errorText = err instanceof Error ? err.message : "Failed to get response";
    } finally {
      el.loading = false;
    }
  }

  private async handleWidgetConfirm(
    el: ZentraWidgetElement,
    confirmationId: string,
    decision: "confirm" | "reject",
  ): Promise<void> {
    el.loading = true;
    el.errorText = "";
    try {
      const result = await this.confirmAction(confirmationId, decision);
      const resolvedStatus = result.status === "executed" ? "confirmed" : "rejected";
      el.messages = el.messages.map((msg) => ({
        ...msg,
        pendingConfirmations: msg.pendingConfirmations?.map((c) =>
          c.confirmationId === confirmationId ? { ...c, resolvedStatus } : c,
        ),
      }));
      el.messages = [
        ...el.messages,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          content:
            result.status === "executed"
              ? "Action confirmed and executed successfully."
              : "Action was cancelled.",
        },
      ];
      if (result.status === "executed") {
        this.config.onActionExecuted?.({ status: "executed", data: result.data });
      }
    } catch (err) {
      el.errorText = err instanceof Error ? err.message : "Confirmation failed";
    } finally {
      el.loading = false;
    }
  }
}

export const Zentra = {
  init: ZentraClient.init,
};
