import { useEffect, useRef, useState, type MouseEvent } from "react";
import {
  defineZentraWidget,
  type WidgetMessage,
  type WidgetNavigationAction,
  type WidgetThemeMode,
  type ZentraWidgetElement,
} from "@zentra/widget";
import { LegalPage } from "./legal-pages.js";
import { createAssistantMessage } from "./marketing-copilot.js";
import { SettingsMenu } from "./settings-menu.js";
import { navigateTo, useMarketingPage } from "./site-path.js";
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
  theme: { mode: "light", accentColor: "#d81363" },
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
  const getLanHost = () => (typeof window !== "undefined" ? window.location.hostname : "localhost");
  const [lanHost, setLanHost] = useState("localhost");
  useEffect(() => {
    setLanHost(getLanHost());
  }, []);
  const studioUrl = import.meta.env.VITE_ZENTRA_STUDIO_URL ?? `http://${lanHost}:3100`;
  const crmUrl = import.meta.env.VITE_ZENTRA_CRM_URL ?? `http://${lanHost}:5183`;
  const hrmsUrl = import.meta.env.VITE_ZENTRA_HRMS_URL ?? `http://${lanHost}:5175`;

  const page = useMarketingPage();
  const [themeMode, setThemeMode] = useState<WidgetThemeMode>("light");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const openPage = (path: "/" | "/privacy" | "/terms") => (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    setMobileNavOpen(false);
    navigateTo(path);
  };
  const sectionHref = (id: string) => (page === "home" ? `#${id}` : `/#${id}`);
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
    document.title =
      page === "privacy"
        ? "Privacy Policy — ZENTRA"
        : page === "terms"
          ? "Terms of Use — ZENTRA"
          : "ZENTRA — Embedded Enterprise Application Intelligence";
  }, [page]);

  useEffect(() => {
    defineZentraWidget();
    const el = document.createElement("zentra-widget") as ZentraWidgetElement;
    el.titleText = "ZENTRA Product Assistant";
    el.themeMode = themeMode;
    el.style.setProperty("--zentra-accent", "#ec166e");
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
      { command: "/integration", label: "Jump to 3-Step SDK & Modes", prompt: "How do we integrate the SDK?" },
      { command: "/demos", label: "Explore Live Workspaces", prompt: "Show live CRM, HRMS & Studio demos" },
      { command: "/about", label: "About Swizzle Innovations", prompt: "Tell me about Swizzle Innovations" },
      { command: "/privacy", label: "Privacy & Data Governance", prompt: "What is your privacy policy and data retention?" },
      { command: "/contact", label: "Contact & Office Details", prompt: "How do I contact your office?" },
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
      "modes",
      "demos",
      "faq",
      "about",
      "privacy",
      "contact",
      "onboarding",
    ]);
    const onNavigate = (event: Event) => {
      const custom = event as CustomEvent<WidgetNavigationAction>;
      const path = custom.detail.path;
      if (path === "/privacy" || path === "/terms" || path === "/") {
        navigateTo(path);
        return;
      }
      if (!allowedSections.has(custom.detail.routeKey)) {
        return;
      }
      if (window.location.pathname !== "/" && window.location.pathname !== "") {
        navigateTo("/");
        window.setTimeout(() => {
          document.getElementById(custom.detail.routeKey)?.scrollIntoView({ behavior: "smooth" });
        }, 50);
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
          <a
            href={page === "home" ? "#top" : "/"}
            className="mkt-brand"
            aria-label="ZENTRA Home"
            onClick={page === "home" ? undefined : openPage("/")}
          >
            <svg width="34" height="34" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <defs>
                <radialGradient id="mktMarkBg" cx="50%" cy="35%" r="70%">
                  <stop offset="0%" stopColor="#480626" />
                  <stop offset="65%" stopColor="#150713" />
                  <stop offset="100%" stopColor="#0b0912" />
                </radialGradient>
                <linearGradient id="mktRibbonA" x1="12" y1="14" x2="48" y2="30" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#ff4796" />
                  <stop offset="100%" stopColor="#c80b57" />
                </linearGradient>
                <linearGradient id="mktRibbonB" x1="14" y1="44" x2="50" y2="20" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#ff2e85" />
                  <stop offset="100%" stopColor="#9e0644" />
                </linearGradient>
              </defs>
              <rect x="2" y="2" width="60" height="60" rx="15" fill="url(#mktMarkBg)" stroke="rgba(236, 22, 110, 0.55)" strokeWidth="2" />
              <path d="M16 16 H43 L48 21 L43 26 H25 L16 17 Z" fill="url(#mktRibbonA)" />
              <rect x="47.5" y="17.8" width="4.5" height="2.4" rx="1" fill="#ff4d94" />
              <rect x="47.5" y="22" width="4.5" height="2.4" rx="1" fill="#ff4d94" />
              <path d="M45 20.5 L23 45 H15.5 L37.5 20.5 Z" fill="url(#mktRibbonB)" />
              <path d="M15.5 41 H45.5 L42 47.5 H18.5 Z" fill="url(#mktRibbonA)" />
              <path d="M19 30 C15 30, 14 33, 13 35" stroke="#ff3b8e" strokeWidth="2" strokeLinecap="round" />
              <circle cx="12.5" cy="36" r="2.4" fill="#ff3b8e" />
              <path d="M43 46.5 H49" stroke="#ff3b8e" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="50" cy="46.5" r="2.1" fill="#ff3b8e" />
            </svg>
            <span style={{ width: "1px", height: "20px", background: "var(--mkt-border-strong)" }} aria-hidden="true" />
            <svg width="98" height="20" viewBox="0 0 180 34" fill="none" role="img" aria-label="ZENTRA">
              <path d="M4 5 H26 L10 25 H27 V29 H3 L19 9 H4 Z" fill="var(--mkt-text)" />
              <path d="M35 5 H57 V9.2 H35 Z" fill="var(--mkt-text)" />
              <path d="M35 14.8 H54 V19 H35 Z" fill="#ec166e" />
              <path d="M35 24.8 H57 V29 H35 Z" fill="var(--mkt-text)" />
              <path d="M66 29 V5 H70.5 L86 22.5 V5 H90.5 V29 H86 L70.5 11.5 V29 Z" fill="var(--mkt-text)" />
              <path d="M98 5 H122 V9.3 H112.2 V29 H107.8 V9.3 H98 Z" fill="var(--mkt-text)" />
              <path d="M128 5 H143 C148 5, 151 8, 151 12.5 C151 16.5, 148.5 19, 144.2 19.7 L151.5 29 H146.2 L139.5 20 H132.5 V29 H128 Z M132.5 9 V16.2 H142.5 C145.2 16.2, 146.6 14.8, 146.6 12.6 C146.6 10.4, 145.2 9, 142.5 9 Z" fill="var(--mkt-text)" />
              <path d="M167 5 L178 29 H173.2 L167 14.2 L160.8 29 H156 Z" fill="var(--mkt-text)" />
              <path d="M167 19.5 L171 29 H163 Z" fill="#ec166e" />
            </svg>
          </a>

          <nav className="mkt-links" aria-label="Primary navigation">
            <a href={sectionHref("architecture")}>Architecture</a>
            <a href={sectionHref("security")}>Security</a>
            <a href={sectionHref("integration")}>Integration</a>
            <a href={sectionHref("pricing")}>Pricing</a>
            <a href={sectionHref("demos")}>Demos</a>
            <a href={sectionHref("about")}>About</a>
            <a href={sectionHref("contact")}>Contact</a>
          </nav>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <SettingsMenu
              themeMode={themeMode}
              onThemeMode={setThemeMode}
              currentPage={page}
              onOpenPage={(path) => {
                setMobileNavOpen(false);
                navigateTo(path);
              }}
            />
            <a href={studioUrl} target="_blank" rel="noreferrer" className="mkt-btn-ghost" style={{ padding: "7px 12px", fontSize: "12.5px" }}>
              Open Studio
            </a>
            <a href={crmUrl} target="_blank" rel="noreferrer" className="mkt-btn-primary" style={{ padding: "8px 14px", fontSize: "12.5px" }}>
              Launch CRM Demo
            </a>
            <button
              type="button"
              className="mkt-btn-ghost mkt-mobile-toggle"
              aria-expanded={mobileNavOpen}
              aria-label="Toggle navigation menu"
              onClick={() => setMobileNavOpen((v) => !v)}
              style={{ padding: "7px 12px", fontSize: "12.5px" }}
            >
              {mobileNavOpen ? "Close" : "Menu"}
            </button>
          </div>
        </div>

        <nav className={`mkt-mobile-drawer ${mobileNavOpen ? "open" : ""}`} aria-label="Mobile navigation">
          {(
            [
              ["#architecture", "Architecture"],
              ["#security", "Security"],
              ["#integration", "Integration & Modes"],
              ["#pricing", "Pricing"],
              ["#demos", "Live Demos"],
              ["#faq", "FAQ"],
              ["#about", "About Swizzle Innovations"],
              ["/privacy", "Privacy Policy"],
              ["/terms", "Terms of Use"],
              ["#contact", "Contact & Address"],
            ] as const
          ).map(([href, label]) => (
            <a
              key={href}
              href={href}
              aria-current={href === "/privacy" && page === "privacy" || href === "/terms" && page === "terms" ? "page" : undefined}
              onClick={(event) => {
                setMobileNavOpen(false);
                if (href === "/privacy" || href === "/terms") {
                  event.preventDefault();
                  navigateTo(href);
                } else if (href.startsWith("#") && page !== "home") {
                  event.preventDefault();
                  window.location.assign(`/${href}`);
                }
              }}
            >
              {label}
            </a>
          ))}
        </nav>
      </header>

      {page === "home" ? (
      <main id="top" className="mkt-container">
        <section className="mkt-hero">
          <div className="animate-fade-up">
            <span className="mkt-pill">
              <span className="inline-block size-2 rounded-full bg-[var(--mkt-accent)] animate-pulse" aria-hidden="true" />
              Universal Application Intelligence Platform
            </span>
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
                Try Live Copilot
              </button>
              <a href="#integration" className="mkt-btn-ghost">
                Read 3-Step SDK Guide
              </a>
            </div>

            <div style={{ display: "flex", gap: "18px", flexWrap: "wrap", fontSize: "12.5px", color: "var(--mkt-muted)", fontWeight: 500 }}>
              <span>✓ Verified User Identity</span>
              <span>✓ Approval-Gated Actions</span>
              <span>✓ Light, Dark &amp; System Themes</span>
              <span>✓ No Direct Database Access</span>
            </div>
          </div>

          <div className="mkt-code-window animate-fade-up [animation-delay:80ms]">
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
                      background: snippetTab === tabKey ? "rgba(236, 22, 110, 0.24)" : "transparent",
                      borderColor: snippetTab === tabKey ? "rgba(255, 77, 148, 0.55)" : "transparent",
                      color: snippetTab === tabKey ? "#fbcfe8" : "#94a3b8",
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
            <pre key={snippetTab} className="animate-scale-in" style={{ margin: 0, padding: "6px 16px 18px", fontSize: "12.5px", lineHeight: 1.65, overflowX: "auto" }}>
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
                title: "Approval-Gated Action Gateway",
                desc: "Read-only lookups run immediately while sensitive changes pause for explicit user confirmation and re-check permissions before execution.",
              },
              {
                title: "Isolated Embeddable Widget",
                desc: "Encapsulated <zentra-widget> runs cleanly in React, Next.js, Angular, or plain HTML without CSS collisions—complete with Light, Dark, and System themes.",
              },
              {
                title: "Signed Host Connectors",
                desc: "Your API secrets and database connections stay inside your network. ZENTRA dispatches signed connector requests with safe retry protection.",
              },
              {
                title: "Permission-Filtered Knowledge",
                desc: "Help documents are indexed, filtered by workspace and user permissions, and isolated from system instructions to block prompt injection.",
              },
              {
                title: "ZENTRA Admin Studio",
                desc: "Self-serve application onboarding, automatic action discovery, explicit approve/revoke controls, Playground testing, and audit logs.",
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
                <li><strong>No raw SQL or shell access:</strong> Only schema-validated, Studio-approved actions are available.</li>
                <li><strong>Strict tenant &amp; role isolation:</strong> Every lookup checks user permissions before retrieving context.</li>
                <li><strong>Self-hostable control plane:</strong> Run the API, background worker, database, and cache inside your own private cloud.</li>
                <li><strong>Origin &amp; signature enforcement:</strong> Domain allowlists plus signed request verification on every connector call.</li>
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
                    <a href={studioUrl} target="_blank" rel="noreferrer" className="mkt-btn-ghost" style={{ width: "100%" }}>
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
                Register applications, approve or revoke actions, upload knowledge documents, and test permission policies in the Playground.
              </p>
              <a href={studioUrl} target="_blank" rel="noreferrer" className="mkt-btn-primary">
                Open Admin Studio ↗
              </a>
            </div>

            <div className="mkt-card">
              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--mkt-accent-ink)", textTransform: "uppercase" }}>Reference Host App</div>
              <h3 style={{ margin: "6px 0 8px", fontSize: "16px" }}>Acme CRM</h3>
              <p style={{ margin: "0 0 16px", fontSize: "13.5px", color: "var(--mkt-secondary)", lineHeight: 1.55 }}>
                Customer directory, overdue invoices, pipeline deals, and support tickets with Sales Rep vs. Admin permission boundaries.
              </p>
              <a href={crmUrl} target="_blank" rel="noreferrer" className="mkt-btn-ghost">
                Launch Acme CRM ↗
              </a>
            </div>

            <div className="mkt-card">
              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--mkt-accent-ink)", textTransform: "uppercase" }}>Reference Host App</div>
              <h3 style={{ margin: "6px 0 8px", fontSize: "16px" }}>Acme HRMS</h3>
              <p style={{ margin: "0 0 16px", fontSize: "13.5px", color: "var(--mkt-secondary)", lineHeight: 1.55 }}>
                Attendance tracking, leave approvals, directory lookup, and expense claims comparing Employee vs. Manager access.
              </p>
              <a href={hrmsUrl} target="_blank" rel="noreferrer" className="mkt-btn-ghost">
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
                  {expanded && <p className="mkt-faq-body animate-fade-up">{item.answer}</p>}
                </div>
              );
            })}
          </div>
        </section>

        <section id="modes" style={{ padding: "24px 0 48px" }}>
          <div className="mkt-grid-2" style={{ gap: "18px" }}>
            <div className="mkt-card">
              <div style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--mkt-accent-ink)", marginBottom: "6px" }}>
                Three Supported Integration Modes
              </div>
              <h3 style={{ margin: "0 0 12px", fontSize: "19px" }}>Flexible adoption without DOM scraping</h3>
              <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13.5px", lineHeight: 1.85, color: "var(--mkt-secondary)" }}>
                <li><strong>Mode A · Full SDK:</strong> Register modules, routes, page context, and navigation handlers directly inside your app.</li>
                <li><strong>Mode B · API Connector:</strong> Import your API spec into Studio, review discovered actions, and run signed requests.</li>
                <li><strong>Mode C · Assisted Discovery:</strong> Inspect accessible routes and documentation to speed up setup—never enabling unapproved writes automatically.</li>
              </ul>
            </div>

            <div className="mkt-card">
              <div style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--mkt-accent-ink)", marginBottom: "6px" }}>
                Deterministic Action Gateway
              </div>
              <h3 style={{ margin: "0 0 12px", fontSize: "19px" }}>Risk Tiers &amp; Confirmation Gates</h3>
              <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13.5px", lineHeight: 1.85, color: "var(--mkt-secondary)" }}>
                <li><strong>Read-Only Lookups:</strong> Authorized queries run immediately after input and permission checks.</li>
                <li><strong>Standard Writes:</strong> Reversible updates guarded by retry protection and full audit logging.</li>
                <li><strong>Sensitive Changes:</strong> Financial or approval updates pause for a confirmation preview and permission re-check.</li>
                <li><strong>High-Impact Actions:</strong> Disabled by default unless explicitly approved with elevated confirmation policies in Studio.</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="about" style={{ padding: "36px 0" }}>
          <div className="mkt-card" style={{ padding: "28px" }}>
            <div className="mkt-grid-2" style={{ alignItems: "start", gap: "24px" }}>
              <div>
                <span className="mkt-pill">About Us · Swizzle Innovations</span>
                <h2 style={{ fontSize: "24px", margin: "12px 0 10px", letterSpacing: "-0.02em" }}>
                  One Intelligence. Every Application.
                </h2>
                <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.68, color: "var(--mkt-secondary)" }}>
                  ZENTRA is engineered by <strong>Swizzle Innovations</strong> to give software teams and enterprises a reliable, security-first intelligence layer inside existing web applications—without handing raw databases or unrestricted browser control to an LLM.
                </p>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "12px" }}>
                <div style={{ padding: "14px", borderRadius: "12px", background: "var(--mkt-elevated)", border: "1px solid var(--mkt-border)" }}>
                  <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--mkt-accent-ink)", marginBottom: "4px" }}>Product Focus</div>
                  <div style={{ fontSize: "13px", color: "var(--mkt-secondary)", lineHeight: 1.55 }}>
                    Embeddable Shadow DOM widget, TypeScript SDK, Studio control plane, and signed host connectors.
                  </div>
                </div>
                <div style={{ padding: "14px", borderRadius: "12px", background: "var(--mkt-elevated)", border: "1px solid var(--mkt-border)" }}>
                  <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--mkt-accent-ink)", marginBottom: "4px" }}>Security Philosophy</div>
                  <div style={{ fontSize: "13px", color: "var(--mkt-secondary)", lineHeight: 1.55 }}>
                    Models propose actions; deterministic server code verifies identity, enforces RBAC, and logs every execution.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="policies" style={{ padding: "16px 0 36px" }}>
          <div className="mkt-card" style={{ padding: "28px" }}>
            <h2 style={{ fontSize: "23px", margin: "0 0 8px", letterSpacing: "-0.02em" }}>
              Privacy and terms live on their own pages
            </h2>
            <p style={{ margin: "0 0 16px", fontSize: "14px", lineHeight: 1.65, color: "var(--mkt-secondary)", maxWidth: "62ch" }}>
              The privacy policy describes what ZENTRA processes and how long audit records are kept. The terms of use describe acceptable use of the widget, SDK, and Studio. They are not the same document.
            </p>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <a href="/privacy" onClick={openPage("/privacy")} className="mkt-btn-primary">Privacy Policy</a>
              <a href="/terms" onClick={openPage("/terms")} className="mkt-btn-ghost">Terms of Use</a>
            </div>
          </div>
        </section>

        <section id="contact" style={{ padding: "16px 0 64px" }}>
          <div id="onboarding" className="mkt-card" style={{ padding: "28px" }}>
            <div className="mkt-grid-2" style={{ gap: "28px", alignItems: "start" }}>
              <div>
                <div style={{ fontSize: "12px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--mkt-accent-ink)" }}>
                  Contact &amp; Office Details
                </div>
                <h2 style={{ margin: "6px 0 8px", fontSize: "22px", letterSpacing: "-0.02em" }}>
                  Swizzle Innovations — ZENTRA Platform
                </h2>
                <p style={{ margin: "0 0 16px", fontSize: "13.5px", color: "var(--mkt-secondary)", lineHeight: 1.6 }}>
                  Request an architecture walkthrough, enterprise VPC onboarding, or security &amp; privacy documentation.
                </p>

                <div style={{ display: "grid", gap: "10px", fontSize: "13px", color: "var(--mkt-secondary)" }}>
                  <div style={{ padding: "12px 14px", borderRadius: "10px", background: "var(--mkt-elevated)", border: "1px solid var(--mkt-border)" }}>
                    <strong style={{ color: "var(--mkt-text)", display: "block", marginBottom: "2px" }}>Registered Office Address</strong>
                    <span>Swizzle Innovations · [Update Street Address, City, Postal Code, Country]</span>
                  </div>
                  <div style={{ padding: "12px 14px", borderRadius: "10px", background: "var(--mkt-elevated)", border: "1px solid var(--mkt-border)", display: "flex", flexDirection: "column", gap: "4px" }}>
                    <strong style={{ color: "var(--mkt-text)" }}>Direct Channels</strong>
                    <span>General &amp; Sales: <code>hello@swizzle-innovations.example</code></span>
                    <span>Privacy &amp; Security: <code>privacy@swizzle-innovations.example</code></span>
                  </div>
                </div>
              </div>

              <div>
                <h3 style={{ margin: "0 0 8px", fontSize: "17px" }}>Request Sandbox or Architecture Review</h3>
                <p style={{ margin: "0 0 14px", fontSize: "13px", color: "var(--mkt-secondary)" }}>
                  Already running on your network? Launch <a href={studioUrl} target="_blank" rel="noreferrer" style={{ color: "var(--mkt-accent-ink)", fontWeight: 600 }}>ZENTRA Studio (:3100)</a> to provision app keys immediately.
                </p>

                {selectedPlanNote && (
                  <div style={{ marginBottom: "12px", display: "inline-flex", alignItems: "center", gap: "8px", padding: "5px 10px", borderRadius: "9999px", background: "var(--mkt-accent-soft)", border: "1px solid var(--mkt-accent-border)", color: "var(--mkt-accent-ink)", fontSize: "12px", fontWeight: 600 }}>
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

                {contactSubmitted ? (
                  <div style={{ padding: "14px 16px", borderRadius: "10px", background: "var(--mkt-ok-bg)", border: "1px solid var(--mkt-ok-border)", color: "var(--mkt-ok-text)", fontSize: "13.5px", fontWeight: 600 }}>
                    Inquiry recorded for local evaluation. Open ZENTRA Studio (:3100) to generate keys right away.
                  </div>
                ) : (
                  <form onSubmit={handleContactSubmit} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <input
                      type="email"
                      required
                      aria-label="Work email"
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
                      }}
                    />
                    <input
                      type="text"
                      aria-label="Application stack or inquiry topic"
                      placeholder="App stack or inquiry (e.g. CRM, ERP, Privacy/VPC)"
                      value={contactTeam}
                      onChange={(e) => setContactTeam(e.target.value)}
                      style={{
                        padding: "10px 12px",
                        borderRadius: "9px",
                        border: "1px solid var(--mkt-border-strong)",
                        background: "var(--mkt-elevated)",
                        color: "var(--mkt-text)",
                        fontSize: "13px",
                      }}
                    />
                    <button type="submit" className="mkt-btn-primary" style={{ alignSelf: "flex-start" }}>
                      Send Onboarding / Contact Request
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
      ) : (
        <LegalPage page={page} />
      )}

      <footer className="mkt-footer">
        <div className="mkt-footer-inner">
          <div>
            <div style={{ fontWeight: 700, fontSize: "15px", color: "var(--mkt-text)", marginBottom: "8px" }}>
              ZENTRA <span style={{ fontWeight: 500, color: "var(--mkt-muted)" }}>by Swizzle Innovations</span>
            </div>
            <p style={{ margin: "0 0 12px", fontSize: "13px", lineHeight: 1.6, color: "var(--mkt-secondary)", maxWidth: "320px" }}>
              Universal Application Intelligence Platform. Grounded Q&amp;A, safe navigation, and policy-enforced action execution inside every enterprise web app.
            </p>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", fontSize: "11.5px", color: "var(--mkt-accent-ink)", fontWeight: 600 }}>
              <span>Verified Identity</span>
              <span>·</span>
              <span>Approval Gated</span>
              <span>·</span>
              <span>Audit Logged</span>
            </div>
          </div>

          <div>
            <h3 className="mkt-footer-heading">Platform</h3>
            <ul className="mkt-footer-links">
              <li><a href={sectionHref("architecture")}>Core Architecture</a></li>
              <li><a href={sectionHref("security")}>Zero Data Leak Security</a></li>
              <li><a href={sectionHref("integration")}>3-Step SDK Guide</a></li>
              <li><a href={sectionHref("modes")}>Integration Modes &amp; Safety</a></li>
              <li><a href={sectionHref("pricing")}>Pricing &amp; Estimator</a></li>
            </ul>
          </div>

          <div>
            <h3 className="mkt-footer-heading">Workspaces</h3>
            <ul className="mkt-footer-links">
              <li><a href={studioUrl} target="_blank" rel="noreferrer">ZENTRA Admin Studio ↗</a></li>
              <li><a href={crmUrl} target="_blank" rel="noreferrer">Acme CRM Demo ↗</a></li>
              <li><a href={hrmsUrl} target="_blank" rel="noreferrer">Acme HRMS Demo ↗</a></li>
              <li><a href={sectionHref("faq")}>Billing &amp; Deployment FAQ</a></li>
            </ul>
          </div>

          <div>
            <h3 className="mkt-footer-heading">Swizzle Innovations</h3>
            <ul className="mkt-footer-links">
              <li><a href={sectionHref("about")}>About Us</a></li>
              <li><a href={sectionHref("contact")}>Contact &amp; Office Address</a></li>
              <li><a href="/privacy" onClick={openPage("/privacy")}>Privacy Policy</a></li>
              <li><a href="/terms" onClick={openPage("/terms")}>Terms of Use</a></li>
              <li><a href={sectionHref("onboarding")}>Request Enterprise Quote</a></li>
            </ul>
          </div>
        </div>

        <div className="mkt-footer-bottom">
          <span>© 2026 Swizzle Innovations. All rights reserved. ZENTRA — One Intelligence. Every Application.</span>
          <span>Default Light Theme · Supports Light, Dark &amp; System</span>
        </div>
      </footer>
    </div>
  );
}
