import { useEffect, useRef, useState } from "react";
import {
  defineZentraWidget,
  type WidgetMessage,
  type WidgetNavigationAction,
  type WidgetThemeMode,
  type ZentraWidgetElement,
} from "@zentra/widget";
import { createAssistantMessage } from "./marketing-copilot.js";
import {
  COMPARISON_ROWS,
  FAQ_ITEMS,
  PRICING_TIERS,
  calculateEstimate,
  type BillingCycle,
} from "./pricing-data.js";
import "./styles.css";

type SnippetTab = "sdk" | "assertion" | "policy";

const CODE_SNIPPETS: Record<SnippetTab, { title: string; code: string }> = {
  sdk: {
    title: "1. Embed SDK in any web app",
    code: `import { Zentra } from "@zentra/sdk";

const zentra = Zentra.init({
  appKey: "acme-crm",
  publicKey: "pk_live_acme_crm",
  apiBaseUrl: "https://api.zentra.local",
  theme: { mode: "system", accentColor: "#4f46e5" },
  getHostAssertion: () => fetch("/api/zentra-assertion").then(r => r.text()),
});

zentra.mountWidget();`,
  },
  assertion: {
    title: "2. Issue verified HS256 assertion server-side",
    code: `// Host backend resolves authenticated user & permissions
const hostAssertion = signHostAssertion({
  sub: req.session.userId,
  tenantId: req.session.tenantId,
  roles: req.session.roles,
  permissions: ["customer.read", "invoice.read"],
  ttlSeconds: 120,
});`,
  },
  policy: {
    title: "3. Policy-guarded write execution (R2)",
    code: `// Model never executes raw SQL or unverified actions
POST /v1/actions/confirm
{
  "toolName": "invoice.mark_paid",
  "riskLevel": "R2",
  "recheckPermission": "billing.admin",
  "hmacSignature": "sha256=..."
}`,
  },
};

export function App() {
  const [themeMode, setThemeMode] = useState<WidgetThemeMode>("light");
  const [snippetTab, setSnippetTab] = useState<SnippetTab>("sdk");
  const [copiedCode, setCopiedCode] = useState(false);
  const [contactEmail, setContactEmail] = useState("");
  const [contactTeam, setContactTeam] = useState("");
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("annual");
  const [estApps, setEstApps] = useState(2);
  const [estActions, setEstActions] = useState(35_000);
  const [estVpc, setEstVpc] = useState(false);
  const [selectedPlanNote, setSelectedPlanNote] = useState<string | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0]?.id ?? null);
  const widgetRef = useRef<ZentraWidgetElement | null>(null);

  const estimate = calculateEstimate({
    apps: estApps,
    monthlyActions: estActions,
    requireVpc: estVpc,
    billingCycle,
  });

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zentra:marketing:theme");
      if (saved === "light" || saved === "dark" || saved === "system") {
        setThemeMode(saved);
      }
    } catch {
      // ignore storage failure
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem("zentra:marketing:theme", themeMode);
    } catch {
      // ignore storage failure
    }
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const apply = () => {
      const resolved = themeMode === "system" ? (mq?.matches ? "dark" : "light") : themeMode;
      document.documentElement.dataset.theme = resolved;
    };
    apply();
    if (widgetRef.current) {
      widgetRef.current.themeMode = themeMode;
    }
    if (mq) {
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
    return undefined;
  }, [themeMode]);

  useEffect(() => {
    defineZentraWidget();
    const el = document.createElement("zentra-widget") as ZentraWidgetElement;
    el.titleText = "ZENTRA Product Assistant";
    el.themeMode = themeMode;
    el.style.setProperty("--zentra-accent", "#4f46e5");
    el.style.setProperty("--zentra-accent-text", "#ffffff");
    el.welcomeMessage =
      "Ask about ZENTRA architecture, zero data leak security, 3-step SDK embedding, or jump directly to our live CRM, HRMS, and Studio demos.";
    el.suggestedPrompts = [
      "How does ZENTRA prevent data leaks?",
      "What plans and pricing do you offer?",
      "How do we integrate the SDK?",
      "Show live CRM, HRMS & Studio demos",
    ];
    el.quickCommands = [
      { command: "/pricing", label: "Jump to Pricing & Estimator", prompt: "What plans and pricing do you offer?" },
      { command: "/security", label: "Jump to Security Architecture", prompt: "How does ZENTRA prevent data leaks?" },
      { command: "/integration", label: "Jump to 3-Step SDK Integration", prompt: "How do we integrate the SDK?" },
      { command: "/demos", label: "Explore Live Workspaces", prompt: "Show live CRM, HRMS & Studio demos" },
      { command: "/clear", label: "Start a fresh conversation", action: "reset" },
    ];

    const onSend = (event: Event) => {
      const custom = event as CustomEvent<{ message: string }>;
      const userMsg: WidgetMessage = {
        id: `u_${Date.now()}`,
        role: "user",
        content: custom.detail.message,
      };
      el.messages = [...el.messages, userMsg];
      el.loading = true;
      setTimeout(() => {
        const assistantMsg = createAssistantMessage(custom.detail.message);
        el.messages = [...el.messages, assistantMsg];
        el.loading = false;
      }, 280);
    };

    const allowedSections = new Set([
      "architecture",
      "security",
      "pricing",
      "integration",
      "demos",
      "faq",
      "onboarding",
    ]);
    const onNavigate = (event: Event) => {
      const custom = event as CustomEvent<WidgetNavigationAction>;
      if (!allowedSections.has(custom.detail.routeKey)) {
        return;
      }
      const target = document.getElementById(custom.detail.routeKey);
      target?.scrollIntoView({ behavior: "smooth" });
    };

    const onReset = () => {
      el.messages = [];
      el.errorText = "";
    };

    const onThemeChange = (event: Event) => {
      const custom = event as CustomEvent<{ mode: WidgetThemeMode }>;
      setThemeMode(custom.detail.mode);
    };

    el.addEventListener("zentra-send", onSend);
    el.addEventListener("zentra-navigate", onNavigate);
    el.addEventListener("zentra-reset", onReset);
    el.addEventListener("zentra-theme-change", onThemeChange);

    document.body.appendChild(el);
    widgetRef.current = el;

    return () => {
      el.removeEventListener("zentra-send", onSend);
      el.removeEventListener("zentra-navigate", onNavigate);
      el.removeEventListener("zentra-reset", onReset);
      el.removeEventListener("zentra-theme-change", onThemeChange);
      el.remove();
      widgetRef.current = null;
    };
  }, []);

  const openWidgetWithPrompt = (prompt?: string) => {
    const el = widgetRef.current;
    if (!el) return;
    el.open = true;
    if (prompt) {
      el.draft = prompt;
    }
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard?.writeText(CODE_SNIPPETS[snippetTab].code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1400);
    } catch {
      // ignore clipboard errors
    }
  };

  const selectPlanForOnboarding = (summary: string) => {
    setSelectedPlanNote(summary.slice(0, 140));
    setContactSubmitted(false);
    document.getElementById("onboarding")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = contactEmail.trim().slice(0, 120);
    if (!cleanEmail) return;
    setContactSubmitted(true);
    setContactEmail("");
    setContactTeam("");
  };

  return (
    <div>
      <header className="mkt-nav">
        <div className="mkt-nav-inner">
          <a href="#top" className="mkt-brand">
            <span className="mkt-brand-mark">Z</span>
            <span>ZENTRA</span>
          </a>

          <nav className="mkt-links" aria-label="Primary navigation">
            <a href="#architecture">Architecture</a>
            <a href="#security">Security</a>
            <a href="#pricing">Pricing</a>
            <a href="#integration">Integration</a>
            <a href="#demos">Live Demos</a>
            <a href="#faq">FAQ</a>
          </nav>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <div className="mkt-theme-switch" role="group" aria-label="Theme preference">
              {(["light", "dark", "system"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setThemeMode(mode)}
                  className={`mkt-theme-btn ${themeMode === mode ? "active" : ""}`}
                >
                  {mode[0]!.toUpperCase() + mode.slice(1)}
                </button>
              ))}
            </div>
            <a href="http://localhost:3100" target="_blank" rel="noreferrer" className="mkt-btn-ghost" style={{ padding: "7px 12px", fontSize: "12.5px" }}>
              Open Studio
            </a>
            <a href="http://localhost:5183" target="_blank" rel="noreferrer" className="mkt-btn-primary" style={{ padding: "8px 14px", fontSize: "12.5px" }}>
              Launch CRM Demo
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="mkt-container">
        <section className="mkt-hero">
          <div>
            <span className="mkt-pill">Universal Application Intelligence Platform</span>
            <h1 style={{ fontSize: "clamp(2rem, 3.8vw, 3.1rem)", lineHeight: 1.1, letterSpacing: "-0.035em", margin: "16px 0 16px", fontWeight: 700 }}>
              Embed a permission-enforced AI copilot inside every enterprise app.
            </h1>
            <p style={{ fontSize: "16px", lineHeight: 1.65, color: "var(--mkt-secondary)", margin: "0 0 24px", maxWidth: "560px" }}>
              ZENTRA adds grounded Q&amp;A, in-app navigation, and policy-gated action execution to your CRM, ERP, or HRMS—without exposing database credentials or trusting client-side roles.
            </p>

            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "24px" }}>
              <button
                type="button"
                className="mkt-btn-primary"
                onClick={() => openWidgetWithPrompt("How does ZENTRA prevent data leaks?")}
              >
                Try Live Copilot (`Alt+Z`)
              </button>
              <a href="#integration" className="mkt-btn-ghost">
                Read 3-Step SDK Guide
              </a>
            </div>

            <div style={{ display: "flex", gap: "18px", flexWrap: "wrap", fontSize: "12.5px", color: "var(--mkt-muted)", fontWeight: 500 }}>
              <span>✓ HS256 Verified Identity</span>
              <span>✓ R0–R3 Risk Tiering</span>
              <span>✓ Light, Dark &amp; System Themes</span>
              <span>✓ Zero Raw SQL / Shell</span>
            </div>
          </div>

          <div className="mkt-code-window">
            <div style={{ padding: "10px 14px", borderBottom: "1px solid rgba(255,255,255,0.1)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {(["sdk", "assertion", "policy"] as const).map((tabKey) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setSnippetTab(tabKey)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "7px",
                      border: "1px solid transparent",
                      background: snippetTab === tabKey ? "rgba(99, 102, 241, 0.25)" : "transparent",
                      borderColor: snippetTab === tabKey ? "rgba(129, 140, 248, 0.5)" : "transparent",
                      color: snippetTab === tabKey ? "#e0e7ff" : "#94a3b8",
                      fontSize: "11.5px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {tabKey === "sdk" ? "Widget SDK" : tabKey === "assertion" ? "Host Auth" : "Action Gate"}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void handleCopySnippet()}
                style={{
                  padding: "4px 10px",
                  borderRadius: "7px",
                  border: "1px solid rgba(255,255,255,0.18)",
                  background: "rgba(255,255,255,0.06)",
                  color: "#f8fafc",
                  fontSize: "11px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {copiedCode ? "Copied" : "Copy"}
              </button>
            </div>
            <div style={{ padding: "12px 16px 6px", fontSize: "11.5px", color: "#94a3b8", fontWeight: 600 }}>
              {CODE_SNIPPETS[snippetTab].title}
            </div>
            <pre style={{ margin: 0, padding: "6px 16px 18px", fontSize: "12.5px", lineHeight: 1.65, overflowX: "auto" }}>
              {CODE_SNIPPETS[snippetTab].code}
            </pre>
          </div>
        </section>

        <section id="architecture" style={{ padding: "48px 0" }}>
          <div style={{ marginBottom: "22px" }}>
            <div style={{ fontSize: "12px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--mkt-accent-ink)" }}>
              Core Architecture
            </div>
            <h2 style={{ fontSize: "26px", margin: "6px 0 8px", letterSpacing: "-0.025em" }}>
              Built for production software, not toy wrappers.
            </h2>
            <p style={{ margin: 0, color: "var(--mkt-secondary)", fontSize: "14.5px", maxWidth: "680px" }}>
              Every layer enforces schema validation, least-privilege authorization, and deterministic auditability across host applications.
            </p>
          </div>

          <div className="mkt-grid-3">
            {[
              {
                title: "Verified Identity Boundary",
                desc: "Browser claims are never trusted. Host backends mint short-lived HS256 assertions exchanged via POST /v1/bootstrap for tenant-scoped sessions.",
              },
              {
                title: "R0–R3 Action Gateway",
                desc: "Read-only tools run immediately while state-changing R2/R3 writes pause for explicit confirmation cards and re-check host permissions before dispatch.",
              },
              {
                title: "Shadow DOM Web Component",
                desc: "Encapsulated <zentra-widget> runs cleanly in React, Next.js, Angular, or plain HTML without CSS collisions—complete with Light, Dark, and System themes.",
              },
              {
                title: "Signed Host Connectors",
                desc: "Your API secrets and database pools stay inside your network. ZENTRA dispatches HMAC-signed connector requests with idempotency keys.",
              },
              {
                title: "Permission-Filtered RAG",
                desc: "Knowledge documents are chunked, embedded, filtered by tenant and caller permissions, and fenced in <untrusted_doc> tags to block prompt injection.",
              },
              {
                title: "ZENTRA Admin Studio",
                desc: "Self-serve application onboarding, OpenAPI candidate tool discovery, explicit tool approve/revoke governance, AI Playground, and audit logs.",
              },
            ].map((item) => (
              <div key={item.title} className="mkt-card">
                <h3 style={{ margin: "0 0 8px", fontSize: "15.5px", fontWeight: 600 }}>{item.title}</h3>
                <p style={{ margin: 0, fontSize: "13.5px", lineHeight: 1.6, color: "var(--mkt-secondary)" }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="security" style={{ padding: "48px 0" }}>
          <div className="mkt-card" style={{ padding: "28px" }}>
            <div className="mkt-grid-2" style={{ alignItems: "center" }}>
              <div>
                <span className="mkt-pill" style={{ background: "var(--mkt-ok-bg)", borderColor: "var(--mkt-ok-border)", color: "var(--mkt-ok-text)" }}>
                  Zero Data Leak Architecture
                </span>
                <h2 style={{ fontSize: "24px", margin: "12px 0 10px", letterSpacing: "-0.02em" }}>
                  How customer data stays protected inside your system
                </h2>
                <p style={{ fontSize: "14px", lineHeight: 1.65, color: "var(--mkt-secondary)", margin: 0 }}>
                  Adopting an embedded assistant shouldn&apos;t mean handing your production database to third-party model providers. ZENTRA isolates credentials, scopes retrieval per permission, and gates every mutation behind host authorization.
                </p>
              </div>
              <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13.5px", lineHeight: 1.9, color: "var(--mkt-secondary)" }}>
                <li><strong>No raw SQL or shell tools:</strong> Only Zod-validated, Studio-approved tools are exposed.</li>
                <li><strong>Strict tenant &amp; RBAC isolation:</strong> Every query and RAG lookup checks caller permissions before context assembly.</li>
                <li><strong>Self-hostable control plane:</strong> Run Platform API, Worker, Postgres/pgvector, and Redis inside your own VPC.</li>
                <li><strong>Origin &amp; HMAC enforcement:</strong> Environment domain allowlists + HMAC-SHA256 connector verification.</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="integration" style={{ padding: "48px 0" }}>
          <div style={{ marginBottom: "22px" }}>
            <div style={{ fontSize: "12px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--mkt-accent-ink)" }}>
              Developer Integration
            </div>
            <h2 style={{ fontSize: "26px", margin: "6px 0 0", letterSpacing: "-0.025em" }}>
              Onboard any product in 3 steps
            </h2>
          </div>

          <div className="mkt-grid-3">
            {[
              {
                step: "01",
                title: "Register App in Studio",
                body: "Create an application in ZENTRA Admin Studio, specify allowed origins, and copy your environment publicKey.",
              },
              {
                step: "02",
                title: "Sign Host Assertions",
                body: "Expose a lightweight backend endpoint that signs the authenticated user's roles and permissions with HS256.",
              },
              {
                step: "03",
                title: "Mount SDK & Connectors",
                body: "Register routes in Zentra.init(), connect your HMAC-verified API endpoint, and approve discovered tools in Studio.",
              },
            ].map((s) => (
              <div key={s.step} className="mkt-card">
                <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: "12px", fontWeight: 700, color: "var(--mkt-accent-ink)", marginBottom: "8px" }}>
                  STEP {s.step}
                </div>
                <h3 style={{ margin: "0 0 8px", fontSize: "15.5px" }}>{s.title}</h3>
                <p style={{ margin: 0, fontSize: "13.5px", lineHeight: 1.6, color: "var(--mkt-secondary)" }}>{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="pricing" style={{ padding: "48px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "16px", marginBottom: "24px" }}>
            <div>
              <div style={{ fontSize: "12px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--mkt-accent-ink)" }}>
                Transparent Pricing
              </div>
              <h2 style={{ fontSize: "26px", margin: "6px 0 8px", letterSpacing: "-0.025em" }}>
                Predictable pricing from local POC to private VPC
              </h2>
              <p style={{ margin: 0, color: "var(--mkt-secondary)", fontSize: "14px", maxWidth: "600px" }}>
                Start forever free self-hosted, scale per connected application on Team, or isolate everything inside your own Enterprise VPC.
              </p>
            </div>

            <div className="mkt-billing-toggle" role="group" aria-label="Billing interval">
              <button
                type="button"
                className={`mkt-billing-btn ${billingCycle === "monthly" ? "active" : ""}`}
                onClick={() => setBillingCycle("monthly")}
              >
                Monthly
              </button>
              <button
                type="button"
                className={`mkt-billing-btn ${billingCycle === "annual" ? "active" : ""}`}
                onClick={() => setBillingCycle("annual")}
              >
                Annual <span className="mkt-save-tag">Save 20%</span>
              </button>
            </div>
          </div>

          <div className="mkt-grid-3">
            {PRICING_TIERS.map((tier) => {
              const displayPrice =
                billingCycle === "annual" ? tier.annualPricePerApp : tier.monthlyPricePerApp;
              return (
                <div
                  key={tier.id}
                  className={`mkt-card mkt-tier-card ${tier.featured ? "mkt-tier-featured" : ""}`}
                >
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                      <h3 style={{ margin: 0, fontSize: "18px", fontWeight: 700 }}>{tier.name}</h3>
                      <span className="mkt-pill" style={{ fontSize: "11px", padding: "3px 9px" }}>{tier.badge}</span>
                    </div>

                    <div style={{ display: "flex", alignItems: "baseline", gap: "8px", margin: "12px 0 8px" }}>
                      <span style={{ fontSize: "34px", fontWeight: 800, letterSpacing: "-0.03em" }}>
                        {displayPrice === null ? "Custom" : `$${displayPrice}`}
                      </span>
                      <span style={{ fontSize: "12.5px", color: "var(--mkt-muted)", fontWeight: 500 }}>
                        {displayPrice === null
                          ? tier.priceUnit
                          : displayPrice === 0
                            ? tier.priceUnit
                            : billingCycle === "annual"
                              ? `${tier.priceUnit} (billed annually)`
                              : tier.priceUnit}
                      </span>
                    </div>

                    <p style={{ margin: "0 0 18px", fontSize: "13px", lineHeight: 1.55, color: "var(--mkt-secondary)" }}>
                      {tier.tagline}
                    </p>

                    <ul className="mkt-tier-list">
                      {tier.highlights.map((feat) => (
                        <li key={feat}>
                          <span style={{ color: "var(--mkt-accent-ink)", fontWeight: 700 }}>✓</span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {tier.ctaMode === "studio" ? (
                    <a href="http://localhost:3100" target="_blank" rel="noreferrer" className="mkt-btn-ghost" style={{ width: "100%" }}>
                      {tier.ctaLabel} ↗
                    </a>
                  ) : (
                    <button
                      type="button"
                      className={tier.featured ? "mkt-btn-primary" : "mkt-btn-ghost"}
                      style={{ width: "100%" }}
                      onClick={() =>
                        selectPlanForOnboarding(
                          `${tier.name} (${billingCycle}${displayPrice !== null ? `, $${displayPrice}/mo per app` : ", Custom VPC"})`,
                        )
                      }
                    >
                      {tier.ctaLabel}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mkt-card" style={{ marginTop: "20px", padding: "26px" }}>
            <div className="mkt-grid-2" style={{ alignItems: "center", gap: "28px" }}>
              <div>
                <div style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "var(--mkt-accent-ink)", marginBottom: "6px" }}>
                  Interactive Usage Estimator
                </div>
                <h3 style={{ margin: "0 0 14px", fontSize: "19px", fontWeight: 700 }}>
                  Estimate your monthly ZENTRA footprint
                </h3>

                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                      <label htmlFor="est-apps-slider">Connected Host Applications</label>
                      <span>{estApps} {estApps === 1 ? "app" : "apps"}</span>
                    </div>
                    <input
                      id="est-apps-slider"
                      className="mkt-estimator-slider"
                      type="range"
                      min={1}
                      max={15}
                      step={1}
                      value={estApps}
                      onChange={(e) => setEstApps(Number(e.target.value))}
                    />
                  </div>

                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                      <label htmlFor="est-actions-slider">Guarded AI Actions / Month</label>
                      <span>{estActions.toLocaleString()}</span>
                    </div>
                    <input
                      id="est-actions-slider"
                      className="mkt-estimator-slider"
                      type="range"
                      min={1000}
                      max={300000}
                      step={2500}
                      value={estActions}
                      onChange={(e) => setEstActions(Number(e.target.value))}
                    />
                  </div>

                  <label style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", fontWeight: 500, color: "var(--mkt-secondary)", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={estVpc}
                      onChange={(e) => setEstVpc(e.target.checked)}
                    />
                    Require private VPC / air-gapped deployment &amp; 99.99% SLA
                  </label>
                </div>
              </div>

              <div style={{ padding: "20px", borderRadius: "14px", background: "var(--mkt-elevated)", border: "1px solid var(--mkt-border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--mkt-muted)", textTransform: "uppercase" }}>
                    Recommended Plan
                  </span>
                  <span className="mkt-pill" style={{ fontSize: "11px" }}>
                    {estimate.recommendedTier === "developer"
                      ? "Developer"
                      : estimate.recommendedTier === "team"
                        ? "Team"
                        : "Enterprise"}
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "baseline", gap: "8px", margin: "8px 0 6px" }}>
                  <span style={{ fontSize: "32px", fontWeight: 800, letterSpacing: "-0.03em" }}>
                    {estimate.monthlyEquivalent === null ? "Custom Quote" : `$${estimate.monthlyEquivalent}/mo`}
                  </span>
                  {estimate.monthlyEquivalent !== null && estimate.monthlyEquivalent > 0 && (
                    <span style={{ fontSize: "12.5px", color: "var(--mkt-muted)" }}>
                      ({billingCycle} billing)
                    </span>
                  )}
                </div>

                <p style={{ margin: "0 0 12px", fontSize: "13px", color: "var(--mkt-secondary)", lineHeight: 1.55 }}>
                  {estimate.reason}
                </p>

                {estimate.recommendedTier === "team" && billingCycle === "annual" && (
                  <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--mkt-ok-text)", marginBottom: "14px" }}>
                    Annual billing saves ${estimate.annualSavings.toLocaleString()}/year across {estApps} apps.
                  </div>
                )}

                <button
                  type="button"
                  className="mkt-btn-primary"
                  style={{ width: "100%" }}
                  onClick={() =>
                    selectPlanForOnboarding(
                      `${estimate.recommendedTier.toUpperCase()} estimate: ${estApps} app(s), ${estActions.toLocaleString()} actions/mo (${estimate.monthlyEquivalent === null ? "Custom VPC" : `$${estimate.monthlyEquivalent}/mo ${billingCycle}`})`,
                    )
                  }
                >
                  Apply Estimate to Onboarding Request
                </button>
              </div>
            </div>
          </div>

          <div style={{ marginTop: "24px" }}>
            <h3 style={{ margin: "0 0 12px", fontSize: "17px", fontWeight: 700 }}>
              Plan Comparison &amp; Security Guarantees
            </h3>
            <div className="mkt-table-wrap">
              <table className="mkt-table">
                <thead>
                  <tr>
                    <th>Capability</th>
                    <th>Developer</th>
                    <th>Team</th>
                    <th>Enterprise</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature}>
                      <td style={{ fontWeight: 600 }}>{row.feature}</td>
                      <td style={{ color: "var(--mkt-secondary)" }}>{row.developer}</td>
                      <td style={{ color: "var(--mkt-secondary)" }}>{row.team}</td>
                      <td style={{ color: "var(--mkt-secondary)" }}>{row.enterprise}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="demos" style={{ padding: "48px 0" }}>
          <div style={{ marginBottom: "22px" }}>
            <div style={{ fontSize: "12px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--mkt-accent-ink)" }}>
              Live Reference Ecosystem
            </div>
            <h2 style={{ fontSize: "26px", margin: "6px 0 8px", letterSpacing: "-0.025em" }}>
              Explore the running platform &amp; demo host apps
            </h2>
            <p style={{ margin: 0, color: "var(--mkt-secondary)", fontSize: "14px" }}>
              Every workspace below supports Light, Dark, and System themes and includes real persona switching and permission enforcement.
            </p>
          </div>

          <div className="mkt-grid-3">
            <div className="mkt-card">
              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--mkt-accent-ink)", textTransform: "uppercase" }}>Control Plane</div>
              <h3 style={{ margin: "6px 0 8px", fontSize: "16px" }}>ZENTRA Admin Studio</h3>
              <p style={{ margin: "0 0 16px", fontSize: "13.5px", color: "var(--mkt-secondary)", lineHeight: 1.55 }}>
                Register applications, approve or revoke tools, ingest RAG documents, and simulate RBAC policies in the AI Playground.
              </p>
              <a href="http://localhost:3100" target="_blank" rel="noreferrer" className="mkt-btn-primary">
                Open Admin Studio ↗
              </a>
            </div>

            <div className="mkt-card">
              <div style={{ fontSize: "11px", fontWeight: 700, color: "#1d4ed8", textTransform: "uppercase" }}>Reference Host App</div>
              <h3 style={{ margin: "6px 0 8px", fontSize: "16px" }}>Acme CRM</h3>
              <p style={{ margin: "0 0 16px", fontSize: "13.5px", color: "var(--mkt-secondary)", lineHeight: 1.55 }}>
                Customer directory, overdue invoices, pipeline deals, and support tickets with Sales Rep vs. Admin permission boundaries.
              </p>
              <a href="http://localhost:5183" target="_blank" rel="noreferrer" className="mkt-btn-ghost">
                Launch Acme CRM ↗
              </a>
            </div>

            <div className="mkt-card">
              <div style={{ fontSize: "11px", fontWeight: 700, color: "#0f766e", textTransform: "uppercase" }}>Reference Host App</div>
              <h3 style={{ margin: "6px 0 8px", fontSize: "16px" }}>Acme HRMS</h3>
              <p style={{ margin: "0 0 16px", fontSize: "13.5px", color: "var(--mkt-secondary)", lineHeight: 1.55 }}>
                Attendance tracking, leave approvals, directory lookup, and expense claims comparing Employee vs. Manager access.
              </p>
              <a href="http://localhost:5175" target="_blank" rel="noreferrer" className="mkt-btn-ghost">
                Launch Acme HRMS ↗
              </a>
            </div>
          </div>
        </section>

        <section id="faq" style={{ padding: "32px 0 16px" }}>
          <div style={{ marginBottom: "20px" }}>
            <div style={{ fontSize: "12px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--mkt-accent-ink)" }}>
              Frequently Asked Questions
            </div>
            <h2 style={{ fontSize: "24px", margin: "6px 0 0", letterSpacing: "-0.025em" }}>
              Billing, compliance, and deployment details
            </h2>
          </div>

          <div className="mkt-faq-list">
            {FAQ_ITEMS.map((item) => {
              const expanded = openFaqId === item.id;
              return (
                <div key={item.id} className="mkt-faq-item">
                  <button
                    type="button"
                    className="mkt-faq-trigger"
                    aria-expanded={expanded}
                    onClick={() => setOpenFaqId(expanded ? null : item.id)}
                  >
                    <span>{item.question}</span>
                    <span style={{ fontSize: "18px", color: "var(--mkt-muted)" }}>{expanded ? "−" : "+"}</span>
                  </button>
                  {expanded && <p className="mkt-faq-body">{item.answer}</p>}
                </div>
              );
            })}
          </div>
        </section>

        <section id="onboarding" style={{ padding: "36px 0 72px" }}>
          <div className="mkt-card" style={{ padding: "28px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "20px" }}>
            <div style={{ maxWidth: "460px" }}>
              <h2 style={{ margin: "0 0 8px", fontSize: "21px", letterSpacing: "-0.02em" }}>
                Ready to deploy ZENTRA in your stack?
              </h2>
              <p style={{ margin: 0, fontSize: "13.5px", color: "var(--mkt-secondary)", lineHeight: 1.6 }}>
                Request an architecture walkthrough or generate sandbox credentials for your engineering team.
              </p>
              {selectedPlanNote && (
                <div style={{ marginTop: "10px", display: "inline-flex", alignItems: "center", gap: "8px", padding: "5px 10px", borderRadius: "9999px", background: "var(--mkt-accent-soft)", border: "1px solid var(--mkt-accent-border)", color: "var(--mkt-accent-ink)", fontSize: "12px", fontWeight: 600 }}>
                  <span>Selected: {selectedPlanNote}</span>
                  <button
                    type="button"
                    aria-label="Clear selected plan"
                    onClick={() => setSelectedPlanNote(null)}
                    style={{ border: "none", background: "transparent", color: "inherit", cursor: "pointer", fontWeight: 700, padding: 0 }}
                  >
                    ×
                  </button>
                </div>
              )}
            </div>

            {contactSubmitted ? (
              <div style={{ padding: "12px 16px", borderRadius: "10px", background: "var(--mkt-ok-bg)", border: "1px solid var(--mkt-ok-border)", color: "var(--mkt-ok-text)", fontSize: "13.5px", fontWeight: 600 }}>
                Request recorded for local evaluation. Open ZENTRA Studio (:3100) to issue keys right away.
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                <input
                  type="email"
                  required
                  placeholder="Work email (you@company.com)"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  style={{
                    padding: "10px 12px",
                    borderRadius: "9px",
                    border: "1px solid var(--mkt-border-strong)",
                    background: "var(--mkt-elevated)",
                    color: "var(--mkt-text)",
                    fontSize: "13px",
                    minWidth: "220px",
                  }}
                />
                <input
                  type="text"
                  placeholder="App stack (e.g. CRM / ERP)"
                  value={contactTeam}
                  onChange={(e) => setContactTeam(e.target.value)}
                  style={{
                    padding: "10px 12px",
                    borderRadius: "9px",
                    border: "1px solid var(--mkt-border-strong)",
                    background: "var(--mkt-elevated)",
                    color: "var(--mkt-text)",
                    fontSize: "13px",
                    width: "180px",
                  }}
                />
                <button type="submit" className="mkt-btn-primary">Request Onboarding</button>
              </form>
            )}
          </div>
        </section>
      </main>

      <footer style={{ borderTop: "1px solid var(--mkt-border)", padding: "24px", textAlign: "center", fontSize: "12.5px", color: "var(--mkt-muted)" }}>
        ZENTRA Universal Application Intelligence · Built with verified identity boundaries, Zod-validated tools, and Light/Dark/System theme support.
      </footer>
    </div>
  );
}
