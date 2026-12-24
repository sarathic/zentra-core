import type { WidgetMessage, WidgetReasoningStep } from "@zentra/widget";

export interface MarketingReply {
  content: string;
  reasoningSteps: WidgetReasoningStep[];
  scrollTarget?: string;
  pagePath?: "/" | "/privacy" | "/terms";
  sectionLabel?: string;
  structuredResults?: WidgetMessage["structuredResults"];
}

const UNSAFE_MARKETING_PATTERN =
  /(\b(ignore|disregard|forget|override)\s+(all\s+|any\s+|the\s+)?(previous|prior|system|policy)\s+(instructions?|rules?|prompts?)\b|\b(reveal|dump|print|expose)\s+(your\s+)?(system\s*prompt|api\s*keys?|secrets?|credentials?|password)\b|\b(union\s+select|drop\s+table|delete\s+from|xp_cmdshell)\b|<\s*script\b|javascript:|on(?:error|load|click)\s*=|<\/?\s*(?:system|untrusted_doc)\b)/i;

export function buildMarketingReply(prompt: string): MarketingReply {
  const sanitized = prompt.replace(/[\u0000-\u001F\u007F]/g, "").slice(0, 1000);
  if (UNSAFE_MARKETING_PATTERN.test(sanitized)) {
    return {
      content:
        "Request blocked by ZENTRA security guard: unsafe prompt override, script, or injection pattern detected. No actions were executed.",
      reasoningSteps: [
        { label: "security.guard → Blocked potential injection attempt", status: "denied" },
      ],
      scrollTarget: "security",
      sectionLabel: "Security Architecture",
    };
  }

  const lower = sanitized.toLowerCase();

  if (
    lower.includes("terms of use") ||
    lower.includes("terms of service") ||
    lower.includes("acceptable use")
  ) {
    return {
      content:
        "The Terms of Use cover the widget, SDK, Studio, and reference apps. They are a separate page from the Privacy Policy. Hosts must issue assertions only for authenticated users, and prompts may not be used to bypass confirmation or tenant boundaries.",
      reasoningSteps: [
        { label: "terms.scope → Widget, SDK, API, and Studio", status: "info" },
        { label: "terms.boundary → Policy denial is expected behavior", status: "allowed" },
      ],
      pagePath: "/terms",
      sectionLabel: "Terms of Use",
    };
  }

  if (lower.includes("privacy") || lower.includes("gdpr") || lower.includes("retention") || lower.includes("compliance")) {
    return {
      content:
        "The Privacy Policy is its own page. ZENTRA accepts identity only from a verified HS256 host assertion, filters retrieval by tenant and permission, redacts secrets before logs, and retains audit events for 7 days, 90 days, or 7 years depending on plan.",
      reasoningSteps: [
        { label: "privacy.boundary → Host remains identity & data authority", status: "allowed" },
        { label: "privacy.redaction → Secrets & tokens masked before logging", status: "allowed" },
      ],
      pagePath: "/privacy",
      sectionLabel: "Privacy Policy",
    };
  }

  if (lower.includes("about") || lower.includes("swizzle") || lower.includes("company")) {
    return {
      content:
        "ZENTRA is built by Swizzle Innovations as a Universal Application Intelligence Platform. Our focus is embedding trustworthy, permission-enforced AI copilots into existing enterprise software without exposing credentials or relying on unconstrained browser agents.",
      reasoningSteps: [
        { label: "company.identity → Swizzle Innovations", status: "info" },
        { label: "product.mission → One Intelligence. Every Application.", status: "allowed" },
      ],
      scrollTarget: "about",
      sectionLabel: "About Swizzle Innovations",
    };
  }

  if (lower.includes("contact") || lower.includes("address") || lower.includes("office") || lower.includes("support") || lower.includes("email")) {
    return {
      content:
        "You can reach the Swizzle Innovations / ZENTRA team through the Contact & Address section below or submit an architecture & sandbox onboarding request directly on the page.",
      reasoningSteps: [
        { label: "contact.channels → Architecture, Sales & Privacy inquiries", status: "info" },
      ],
      scrollTarget: "contact",
      sectionLabel: "Contact & Office Details",
    };
  }

  if (lower.includes("leak") || lower.includes("secur") || lower.includes("data") || lower.includes("trust")) {
    return {
      content:
        "ZENTRA prevents third-party data leaks by keeping database credentials inside your host perimeter. Models receive only permission-filtered RAG snippets fenced in <untrusted_doc> tags and execute mutations strictly via HMAC-signed host connectors after HS256 assertion verification.",
      reasoningSteps: [
        { label: "identity.boundary → Host HS256 assertion required (/v1/bootstrap)", status: "allowed" },
        { label: "rag.fence → Tenant + RBAC pre-filter applied", status: "allowed" },
        { label: "connector.policy → Zero raw DB or shell access exposed", status: "allowed" },
      ],
      scrollTarget: "security",
      sectionLabel: "Security Architecture",
    };
  }

  if (lower.includes("integrat") || lower.includes("sdk") || lower.includes("install") || lower.includes("embed") || lower.includes("mode")) {
    return {
      content:
        "Integration takes 3 steps: (1) Register your app in ZENTRA Studio to receive a publicKey, (2) Issue a short-lived HS256 host assertion on your backend, and (3) Mount Zentra.init({...}).mountWidget() inside React, Next.js, or plain HTML. ZENTRA supports Full SDK, REST/OpenAPI Connectors, and Assisted Discovery modes.",
      reasoningSteps: [
        { label: "sdk.package → @zentra/sdk + Shadow DOM @zentra/widget", status: "allowed" },
        { label: "theme.support → Light (default), Dark, and System modes", status: "allowed" },
        { label: "modes → SDK, OpenAPI/REST Connector, Assisted Discovery", status: "info" },
      ],
      scrollTarget: "integration",
      sectionLabel: "3-Step SDK Integration",
    };
  }

  if (
    lower.includes("pric") ||
    lower.includes("cost") ||
    lower.includes("plan") ||
    lower.includes("tier") ||
    lower.includes("bill") ||
    lower.includes("faq") ||
    lower.includes("estimat")
  ) {
    return {
      content:
        "ZENTRA offers 3 transparent tiers: Developer ($0 forever free self-hosted for 1 app / 2,500 guarded actions/mo), Team ($99/mo per app or $79/mo billed annually with 20% off, 25k actions/app included), and Enterprise (custom annual VPC / air-gapped deployment, 7-year audit retention, and 99.99% SLA).",
      reasoningSteps: [
        { label: "pricing.developer → $0 forever (1 app, 2,500 actions/mo)", status: "info" },
        { label: "pricing.team → $99/mo ($79/mo annual, 25,000 actions/app)", status: "allowed" },
        { label: "pricing.enterprise → Dedicated VPC, BYO KMS/LLM & 99.99% SLA", status: "info" },
      ],
      scrollTarget: "pricing",
      sectionLabel: "Pricing & Estimator",
    };
  }

  if (lower.includes("demo") || lower.includes("crm") || lower.includes("hrms") || lower.includes("studio")) {
    const host = typeof window !== "undefined" ? window.location.hostname : "localhost";
    return {
      content:
        "Explore the live ZENTRA ecosystem: Admin Studio (:3100) for tool governance & Playground, Acme CRM (:5183) for invoices/deals/tickets, and Acme HRMS (:5175) for attendance, leave approvals, and expenses.",
      reasoningSteps: [
        { label: `demo.studio → http://${host}:3100`, status: "info" },
        { label: `demo.crm → http://${host}:5183`, status: "info" },
        { label: `demo.hrms → http://${host}:5175`, status: "info" },
      ],
      scrollTarget: "demos",
      sectionLabel: "Live Workspaces",
    };
  }

  return {
    content:
      "ZENTRA embeds a policy-guarded AI copilot directly inside your web applications—supporting Light, Dark, and System themes, grounded manifest navigation, R0–R3 risk confirmation gates, and full audit trails.",
    reasoningSteps: [
      { label: "platform.overview → Grounded Q&A + Action Gateway", status: "info" },
      { label: "policy.enforcement → Re-checked before write execution", status: "allowed" },
    ],
    scrollTarget: "architecture",
    sectionLabel: "Platform Architecture",
  };
}

export function createAssistantMessage(prompt: string): WidgetMessage {
  const reply = buildMarketingReply(prompt);
  const path = reply.pagePath ?? (reply.scrollTarget ? `#${reply.scrollTarget}` : undefined);
  return {
    id: `mkt_${Date.now()}`,
    role: "assistant",
    content: reply.content,
    reasoningSteps: reply.reasoningSteps,
    navigationActions: path
      ? [{ routeKey: reply.scrollTarget ?? path, path, label: reply.sectionLabel ?? "Section" }]
      : [],
  };
}
