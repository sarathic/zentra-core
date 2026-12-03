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
  type WidgetMessage,
  type WidgetNavigationAction,
  type ZentraWidgetElement,
} from "@zentra/widget";

export interface ZentraInitConfig {
  appKey: string;
  environment?: EnvironmentKind;
  publicKey: string;
  apiBaseUrl: string;
  getHostAssertion: () => Promise<string>;
  theme?: {
    accentColor?: string;
    backgroundColor?: string;
    textColor?: string;
  };
  title?: string;
  welcomeMessage?: string;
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
    this.fetchImpl = config.fetchImpl ?? fetch;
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
    this.conversationId = parsed.conversationId;
    return parsed;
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
    if (this.config.theme?.accentColor) {
      el.style.setProperty("--zentra-accent", this.config.theme.accentColor);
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

    container.appendChild(el);
    this.widgetElement = el;
    return el;
  }

  unmountWidget(): void {
    if (this.widgetElement) {
      this.widgetElement.remove();
      this.widgetElement = null;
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
      };
      el.messages = [...el.messages, assistantMsg];
    } catch (err) {
      el.errorText = err instanceof Error ? err.message : "Failed to get response";
    } finally {
      el.loading = false;
    }
  }
}

export const Zentra = {
  init: ZentraClient.init,
};
