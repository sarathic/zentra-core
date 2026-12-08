import { useCallback, useEffect, useRef, useState } from "react";
import { Zentra, type ZentraClient } from "@zentra/sdk";
import { CRM_MODULES } from "./crm-manifest.js";
import "./styles.css";

type RoutePath = "/" | "/customers" | "/invoices" | "/deals" | "/tickets" | "/settings/billing";
type ThemeMode = "light" | "dark" | "system";

interface CustomerRow {
  id: string;
  name: string;
  phone: string;
  billingCity: string;
  tier: "Enterprise" | "Growth";
}

interface InvoiceRow {
  id: string;
  customerId: string;
  customerName: string;
  amountUsd: number;
  status: "open" | "overdue" | "paid";
  daysOverdue: number;
}

interface DealRow {
  id: string;
  customerId: string;
  customerName: string;
  title: string;
  amountUsd: number;
  stage: "qualifying" | "proposal" | "negotiation" | "closed_won";
  owner: string;
}

interface TicketRow {
  id: string;
  customerId: string;
  customerName: string;
  subject: string;
  priority: "low" | "medium" | "high";
  status: "open" | "escalated" | "resolved";
}

interface ActivityRow {
  id: string;
  actor: string;
  summary: string;
  timestamp: string;
}

interface BillingPolicy {
  overdueAlertDays: number;
  autoReminders: boolean;
  financeEmail: string;
}

const PERSONA_PERMISSIONS: Record<"sales_rep" | "admin", string[]> = {
  sales_rep: ["customer.read", "invoice.read"],
  admin: ["customer.read", "customer.write", "invoice.read", "billing.admin"],
};

export function App() {
  const [route, setRoute] = useState<RoutePath>(() => {
    const path = window.location.pathname;
    if (
      path === "/customers" ||
      path === "/invoices" ||
      path === "/deals" ||
      path === "/tickets" ||
      path === "/settings/billing"
    ) {
      return path;
    }
    return "/";
  });
  const [persona, setPersona] = useState<"sales_rep" | "admin">("sales_rep");
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [deals, setDeals] = useState<DealRow[]>([]);
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [billingPolicy, setBillingPolicy] = useState<BillingPolicy>({
    overdueAlertDays: 15,
    autoReminders: true,
    financeEmail: "ar@acme-crm.test",
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [invoiceFilter, setInvoiceFilter] = useState<"all" | "overdue" | "open" | "paid">("all");
  const [newCustomer, setNewCustomer] = useState({ name: "", phone: "", billingCity: "" });
  const [newDeal, setNewDeal] = useState({ customerId: "cust_acme", title: "", amountUsd: "25000" });
  const [newTicket, setNewTicket] = useState({ customerId: "cust_acme", subject: "", priority: "medium" as "low" | "medium" | "high" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState<{
    phone: string;
    billingCity: string;
    tier: "Enterprise" | "Growth";
  }>({ phone: "", billingCity: "", tier: "Growth" });
  const [feedback, setFeedback] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>("light");
  const zentraRef = useRef<ZentraClient | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zentra:crm:theme");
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
      window.localStorage.setItem("zentra:crm:theme", themeMode);
    } catch {
      // ignore storage failure
    }
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const apply = () => {
      const resolved = themeMode === "system" ? (mq?.matches ? "dark" : "light") : themeMode;
      document.documentElement.dataset.theme = resolved;
    };
    apply();
    zentraRef.current?.setThemeMode(themeMode);
    if (mq) {
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
    return undefined;
  }, [themeMode]);

  const loadData = useCallback(async () => {
    try {
      const headers = { "x-demo-persona": persona };
      const [custRes, invRes, dealRes, tckRes, actRes, polRes] = await Promise.all([
        fetch("/api/customers", { headers }),
        fetch("/api/invoices", { headers }),
        fetch("/api/deals", { headers }),
        fetch("/api/tickets", { headers }),
        fetch("/api/activity", { headers }),
        fetch("/api/billing-policy", { headers }),
      ]);
      if (custRes.ok) {
        const cData = (await custRes.json()) as { customers: CustomerRow[] };
        setCustomers(cData.customers);
      }
      if (invRes.ok) {
        const iData = (await invRes.json()) as { invoices: InvoiceRow[] };
        setInvoices(iData.invoices);
      }
      if (dealRes.ok) {
        const dData = (await dealRes.json()) as { deals: DealRow[] };
        setDeals(dData.deals);
      }
      if (tckRes.ok) {
        const tData = (await tckRes.json()) as { tickets: TicketRow[] };
        setTickets(tData.tickets);
      }
      if (actRes.ok) {
        const aData = (await actRes.json()) as { activity: ActivityRow[] };
        setActivity(aData.activity);
      }
      if (polRes.ok) {
        const pData = (await polRes.json()) as { policy: BillingPolicy };
        setBillingPolicy(pData.policy);
      }
    } catch {
      // Ignore transient load error during initial startup
    }
  }, [persona]);

  const navigate = (nextRoute: RoutePath) => {
    window.history.pushState({}, "", nextRoute);
    setRoute(nextRoute);
    zentraRef.current?.setPageContext({ routePath: nextRoute });
  };

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const client = Zentra.init({
      appKey: "acme-crm",
      environment: "development",
      publicKey: import.meta.env.VITE_ZENTRA_PUBLIC_KEY ?? "pk_dev_acme_crm_demo",
      apiBaseUrl: import.meta.env.VITE_ZENTRA_API_URL ?? "http://localhost:4000",
      title: "Acme CRM Assistant",
      welcomeMessage:
        "I understand Acme CRM modules, can query live customers/invoices, and prepare permitted updates.",
      suggestedPrompts: [
        "Where can I manage customers?",
        "Show overdue invoices",
        "Show deals in negotiation",
        "Show escalated tickets",
        "Find customers named Acme",
        "Update Acme phone to +1-555-8899",
        "Advance deal DEAL-301",
        "Resolve ticket TCK-91",
        "Mark invoice INV-204 as paid",
      ],
      theme: { mode: themeMode, accentColor: "#1d4ed8", accentTextColor: "#ffffff" },
      onActionExecuted: () => {
        void loadData();
      },
      getHostAssertion: async () => {
        const res = await fetch("/api/zentra-assertion", {
          method: "POST",
          headers: { "x-demo-persona": persona },
        });
        if (!res.ok) {
          throw new Error("Failed to fetch CRM session assertion");
        }
        const data = (await res.json()) as { hostAssertion: string };
        return data.hostAssertion;
      },
    });

    client.registerApplication({
      name: "Acme CRM",
      version: "1.0.0",
      description: "Customer and invoice operations portal",
    });

    for (const mod of CRM_MODULES) {
      client.registerModule(mod);
    }

    client
      .registerNavigation({ routeKey: "customer-list", open: () => navigate("/customers") })
      .registerNavigation({ routeKey: "invoice-list", open: () => navigate("/invoices") })
      .registerNavigation({ routeKey: "deal-list", open: () => navigate("/deals") })
      .registerNavigation({ routeKey: "ticket-list", open: () => navigate("/tickets") })
      .registerNavigation({ routeKey: "admin-billing", open: () => navigate("/settings/billing") })
      .setPageContext({ routePath: route });

    client.mountWidget();
    zentraRef.current = client;

    return () => {
      client.unmountWidget();
      zentraRef.current = null;
    };
  }, [persona, loadData]);

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify(newCustomer),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setNewCustomer({ name: "", phone: "", billingCity: "" });
    setFeedback("Customer created.");
    await loadData();
  };

  const handleSaveCustomerEdit = async (customerId: string) => {
    setFeedback(null);
    const res = await fetch(`/api/customers/${customerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify(editingDraft),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setEditingId(null);
    setFeedback("Customer record updated.");
    await loadData();
  };

  const handleSendReminder = async (invoiceId: string) => {
    setFeedback(null);
    const res = await fetch(`/api/invoices/${invoiceId}/remind`, {
      method: "POST",
      headers: { "x-demo-persona": persona },
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Failed to send reminder");
      return;
    }
    setFeedback(`Dunning reminder logged for ${invoiceId}.`);
    await loadData();
  };

  const handleUpdateDealStage = async (dealId: string, stage: DealRow["stage"]) => {
    setFeedback(null);
    const res = await fetch(`/api/deals/${dealId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify({ stage }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setFeedback(`Updated ${dealId} stage to ${stage.replace("_", " ")}.`);
    await loadData();
  };

  const handleUpdateTicketPriority = async (ticketId: string, priority: TicketRow["priority"]) => {
    setFeedback(null);
    const res = await fetch(`/api/tickets/${ticketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify({ priority }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setFeedback(`Updated ${ticketId} priority to ${priority}.`);
    await loadData();
  };

  const handleSeedMock = async () => {
    setFeedback(null);
    const res = await fetch("/api/mock/seed", {
      method: "POST",
      headers: { "x-demo-persona": persona },
    });
    if (res.ok) {
      setFeedback("Generated fresh mock customers, invoices, deals & tickets.");
      await loadData();
    }
  };

  const handleResetMock = async () => {
    setFeedback(null);
    const res = await fetch("/api/mock/reset", {
      method: "POST",
      headers: { "x-demo-persona": persona },
    });
    if (res.ok) {
      setFeedback("Reset CRM dataset to baseline mock records.");
      await loadData();
    }
  };

  const handleMarkPaid = async (invoiceId: string) => {
    setFeedback(null);
    const res = await fetch(`/api/invoices/${invoiceId}/mark-paid`, {
      method: "POST",
      headers: { "x-demo-persona": persona },
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setFeedback(`Invoice ${invoiceId} marked as paid.`);
    await loadData();
  };

  const handleAddDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/deals", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify({
        customerId: newDeal.customerId,
        title: newDeal.title,
        amountUsd: Number(newDeal.amountUsd) || 10000,
      }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setNewDeal({ ...newDeal, title: "" });
    setFeedback("Deal added to pipeline.");
    await loadData();
  };

  const handleAdvanceDeal = async (dealId: string) => {
    setFeedback(null);
    const res = await fetch(`/api/deals/${dealId}/advance`, {
      method: "POST",
      headers: { "x-demo-persona": persona },
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setFeedback(`Deal ${dealId} advanced to next stage.`);
    await loadData();
  };

  const handleAddTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify(newTicket),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Failed to create ticket");
      return;
    }
    setNewTicket({ ...newTicket, subject: "" });
    setFeedback("Support ticket logged.");
    await loadData();
  };

  const handleResolveTicket = async (ticketId: string) => {
    setFeedback(null);
    const res = await fetch(`/api/tickets/${ticketId}/resolve`, {
      method: "POST",
      headers: { "x-demo-persona": persona },
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setFeedback(`Ticket ${ticketId} resolved.`);
    await loadData();
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/billing-policy", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify(billingPolicy),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setFeedback("Billing policy updated.");
    await loadData();
  };

  const overdueInvoices = invoices.filter((i) => i.status === "overdue");
  const overdueTotal = overdueInvoices.reduce((acc, i) => acc + i.amountUsd, 0);
  const pipelineTotal = deals.filter((d) => d.stage !== "closed_won").reduce((acc, d) => acc + d.amountUsd, 0);
  const openTicketsCount = tickets.filter((t) => t.status !== "resolved").length;
  const visibleCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.billingCity.toLowerCase().includes(searchQuery.toLowerCase()),
  );
  const visibleInvoices =
    invoiceFilter === "all" ? invoices : invoices.filter((i) => i.status === invoiceFilter);
  const perms = PERSONA_PERMISSIONS[persona];

  return (
    <div className="crm-shell">
      <div className="crm-mobile-bar">
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{ width: "26px", height: "26px", borderRadius: "7px", background: "var(--crm-accent)", color: "#ffffff", display: "grid", placeItems: "center", fontWeight: 800, fontSize: "13px" }}>A</div>
          <span style={{ fontWeight: 600, fontSize: "14px", color: "var(--crm-text)" }}>Acme CRM</span>
        </div>
        <button type="button" className="crm-btn-ghost" onClick={() => setMobileNavOpen((v) => !v)}>
          {mobileNavOpen ? "Close Menu" : "Menu"}
        </button>
      </div>

      <aside className={`crm-sidebar ${mobileNavOpen ? "open" : ""}`}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "4px 6px 14px", borderBottom: "1px solid var(--crm-border)" }}>
          <div style={{ width: "30px", height: "30px", borderRadius: "9px", background: "var(--crm-accent)", color: "#ffffff", display: "grid", placeItems: "center", fontWeight: 800, fontSize: "15px" }}>A</div>
          <div>
            <div style={{ fontWeight: 600, fontSize: "14px", color: "var(--crm-text)", letterSpacing: "-0.02em" }}>Acme CRM</div>
            <div style={{ fontSize: "11px", color: "var(--crm-muted)" }}>Revenue Operations</div>
          </div>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
          {([
            ["/", "Overview"],
            ["/customers", "Customer Directory"],
            ["/invoices", "Invoices"],
            ["/deals", "Sales Pipeline"],
            ["/tickets", "Support Queue"],
            ["/settings/billing", "Billing Settings"],
          ] as Array<[RoutePath, string]>).map(([path, label]) => (
            <button
              key={path}
              type="button"
              onClick={() => {
                navigate(path);
                setMobileNavOpen(false);
              }}
              className={`crm-nav-btn ${route === path ? "active" : ""}`}
            >
              <span style={{ width: "6px", height: "6px", borderRadius: "9999px", background: route === path ? "var(--crm-accent)" : "var(--crm-border-strong)" }} />
              {label}
            </button>
          ))}
        </nav>

        <div style={{ marginTop: "auto", padding: "12px", borderRadius: "12px", background: "var(--crm-elevated)", border: "1px solid var(--crm-border)", fontSize: "12px" }}>
          <div style={{ color: "var(--crm-muted)", fontSize: "11px", fontWeight: 600, marginBottom: "6px" }}>Granted Permissions</div>
          <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
            {perms.map((p) => (
              <span key={p} style={{ fontSize: "10.5px", padding: "2px 8px", borderRadius: "9999px", background: "var(--crm-accent-soft)", color: "var(--crm-accent-ink)", border: "1px solid var(--crm-accent-border)", fontFamily: "JetBrains Mono, monospace" }}>
                {p}
              </span>
            ))}
          </div>
        </div>
      </aside>

      <div className="crm-main-wrap">
        <header className="crm-topbar">
          <div>
            <div style={{ fontSize: "11px", color: "var(--crm-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em" }}>Acme Corp / CRM Workspace</div>
            <div style={{ fontSize: "18px", fontWeight: 600, color: "var(--crm-text)", letterSpacing: "-0.02em" }}>
              {route === "/"
                ? "Executive Overview"
                : route === "/customers"
                  ? "Customer Directory"
                  : route === "/invoices"
                    ? "Invoices & Collections"
                    : route === "/deals"
                      ? "Sales Pipeline"
                      : route === "/tickets"
                        ? "Customer Support Queue"
                        : "Billing Settings"}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <div className="crm-theme-switch" role="group" aria-label="Theme preference">
              {(["light", "dark", "system"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setThemeMode(mode)}
                  className={`crm-theme-btn ${themeMode === mode ? "active" : ""}`}
                >
                  {mode[0]!.toUpperCase() + mode.slice(1)}
                </button>
              ))}
            </div>

            <label style={{ fontSize: "13px", color: "var(--crm-secondary)", fontWeight: 500, display: "flex", alignItems: "center", gap: "8px" }}>
              Role:{" "}
              <select
                value={persona}
                onChange={(e) => setPersona(e.target.value as "sales_rep" | "admin")}
                className="crm-input"
                style={{ padding: "6px 10px" }}
              >
                <option value="sales_rep">Sales Rep (read-only)</option>
                <option value="admin">Admin (full write)</option>
              </select>
            </label>
          </div>
        </header>

        <div className="crm-content">
          <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: "12px", marginBottom: "20px" }}>
            <div className="crm-card">
              <div style={kpiLabel}>Total Customers</div>
              <div style={kpiValue}>{customers.length}</div>
            </div>
            <div className="crm-card">
              <div style={kpiLabel}>Overdue Invoices</div>
              <div style={{ ...kpiValue, color: "var(--crm-err-text)" }}>{overdueInvoices.length}</div>
            </div>
            <div className="crm-card">
              <div style={kpiLabel}>Overdue Balance</div>
              <div style={kpiValue}>${overdueTotal.toLocaleString()}</div>
            </div>
            <div className="crm-card">
              <div style={kpiLabel}>Open Pipeline</div>
              <div style={{ ...kpiValue, color: "var(--crm-accent-ink)" }}>${pipelineTotal.toLocaleString()}</div>
            </div>
            <div className="crm-card">
              <div style={kpiLabel}>Active Support Tickets</div>
              <div style={kpiValue}>{openTicketsCount}</div>
            </div>
            <div className="crm-card">
              <div style={kpiLabel}>Signed-In Persona</div>
              <div style={{ ...kpiValue, fontSize: "17px" }}>{persona === "admin" ? "Admin" : "Sales Rep"}</div>
            </div>
          </section>

          {feedback && (
            <div style={{ marginBottom: "16px", padding: "10px 14px", borderRadius: "10px", background: "var(--crm-accent-soft)", border: "1px solid var(--crm-accent-border)", color: "var(--crm-accent-ink)", fontSize: "13px", fontWeight: 500, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>{feedback}</span>
              <button type="button" onClick={() => setFeedback(null)} style={{ background: "transparent", border: "none", color: "inherit", cursor: "pointer", fontSize: "15px" }}>×</button>
            </div>
          )}

          <main data-testid="crm-view" className="crm-card" style={{ padding: "22px" }}>
            {route === "/" && (
              <div>
                <h2 style={{ marginTop: 0, fontSize: "17px", color: "var(--crm-text)", letterSpacing: "-0.015em" }}>Welcome to Acme CRM</h2>
                <p style={{ color: "var(--crm-secondary)", fontSize: "14px", lineHeight: 1.6 }}>
                  Wired to ZENTRA verified host assertions, Action Gateway, and signed host connectors.
                  Open the <strong style={{ color: "var(--crm-accent-ink)" }}>ZENTRA</strong> assistant in the bottom-right corner (`Alt+Z`) or click below:
                </p>
                <ul style={{ fontSize: "13.5px", lineHeight: 1.85, color: "var(--crm-secondary)" }}>
                  <li><strong>Navigation:</strong> <code>&quot;Where can I manage customers?&quot;</code> or <code>&quot;Open support queue&quot;</code></li>
                  <li><strong>Live R0 Read:</strong> <code>&quot;Show overdue invoices&quot;</code>, <code>&quot;Show deals in negotiation&quot;</code>, or <code>&quot;Find customers named Acme&quot;</code></li>
                  <li><strong>R1 Create:</strong> <code>&quot;Create customer Vega Robotics in Denver with phone +1-555-0177&quot;</code> (requires Admin <code>customer.write</code>)</li>
                  <li><strong>Permission-Gated R2 Write:</strong> <code>&quot;Update Acme phone to +1-555-8899&quot;</code> or <code>&quot;Mark invoice INV-204 as paid&quot;</code></li>
                </ul>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "14px" }}>
                  <button type="button" onClick={() => void handleSeedMock()} className="crm-btn-primary">
                    + Generate Mock Data Batch
                  </button>
                  <button type="button" onClick={() => void handleResetMock()} className="crm-btn-ghost">
                    Reset Baseline Dataset
                  </button>
                  <button type="button" onClick={() => zentraRef.current?.openWithPrompt("Show overdue invoices", true)} className="crm-btn-ghost">
                    Ask ZENTRA: Overdue Invoices
                  </button>
                </div>

                <h3 style={{ marginTop: "22px", marginBottom: "10px", fontSize: "14px", color: "var(--crm-text)" }}>Recent CRM Activity</h3>
                <div style={{ border: "1px solid var(--crm-border)", borderRadius: "10px", background: "var(--crm-elevated)", overflow: "hidden" }}>
                  {activity.slice(0, 6).map((item) => (
                    <div key={item.id} style={{ padding: "10px 13px", borderBottom: "1px solid var(--crm-border)", fontSize: "13px", display: "flex", justifyContent: "space-between", gap: "12px" }}>
                      <span><strong style={{ color: "var(--crm-accent-ink)" }}>{item.actor}:</strong> {item.summary}</span>
                      <span style={{ color: "var(--crm-muted)", fontSize: "11px", whiteSpace: "nowrap" }}>{new Date(item.timestamp).toLocaleTimeString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {route === "/customers" && (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "16px" }}>
                  <h2 style={{ margin: 0, fontSize: "17px", color: "var(--crm-text)" }}>Customer Directory</h2>
                  <input
                    type="search"
                    placeholder="Filter by name or city..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="crm-input"
                    style={{ minWidth: "240px" }}
                  />
                </div>

                <form onSubmit={(e) => void handleAddCustomer(e)} style={formPanelStyle}>
                <input
                  required
                  placeholder="Customer name"
                  value={newCustomer.name}
                  onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                  style={inputStyle}
                />
                <input
                  required
                  placeholder="Phone (+1-555-...)"
                  value={newCustomer.phone}
                  onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                  style={inputStyle}
                />
                <input
                  required
                  placeholder="Billing city"
                  value={newCustomer.billingCity}
                  onChange={(e) => setNewCustomer({ ...newCustomer, billingCity: e.target.value })}
                  style={inputStyle}
                />
                <button
                  type="submit"
                  className="crm-btn-primary"
                  title={persona !== "admin" ? "Requires customer.write permission" : "Add customer"}
                >
                  Add Customer
                </button>
              </form>

              <div className="crm-table-wrap">
              <table className="crm-table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Tier</th>
                    <th>City</th>
                    <th>Phone</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleCustomers.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.name}</strong>
                        <div style={{ fontSize: "11px", color: "var(--crm-muted)", fontFamily: "JetBrains Mono, monospace" }}>{c.id}</div>
                      </td>
                      <td>
                        {editingId === c.id ? (
                          <select
                            value={editingDraft.tier}
                            onChange={(e) => setEditingDraft({ ...editingDraft, tier: e.target.value as "Enterprise" | "Growth" })}
                            className="crm-input"
                            style={{ padding: "4px 8px" }}
                          >
                            <option value="Enterprise">Enterprise</option>
                            <option value="Growth">Growth</option>
                          </select>
                        ) : (
                          c.tier
                        )}
                      </td>
                      <td>
                        {editingId === c.id ? (
                          <input
                            value={editingDraft.billingCity}
                            onChange={(e) => setEditingDraft({ ...editingDraft, billingCity: e.target.value })}
                            className="crm-input"
                            style={{ padding: "4px 8px", width: "120px" }}
                          />
                        ) : (
                          c.billingCity
                        )}
                      </td>
                      <td>
                        {editingId === c.id ? (
                          <input
                            value={editingDraft.phone}
                            onChange={(e) => setEditingDraft({ ...editingDraft, phone: e.target.value })}
                            className="crm-input"
                            style={{ padding: "4px 8px", width: "140px" }}
                          />
                        ) : (
                          c.phone
                        )}
                      </td>
                      <td>
                        {editingId === c.id ? (
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button type="button" onClick={() => void handleSaveCustomerEdit(c.id)} className="crm-btn-primary" style={{ padding: "5px 11px", fontSize: "12px" }}>Save</button>
                            <button type="button" onClick={() => setEditingId(null)} className="crm-btn-ghost">Cancel</button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(c.id);
                              setEditingDraft({ phone: c.phone, billingCity: c.billingCity, tier: c.tier });
                            }}
                            className="crm-btn-ghost"
                          >
                            Edit Record
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}

          {route === "/invoices" && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
                <h2 style={{ margin: 0, fontSize: "17px", color: "var(--crm-text)" }}>Invoices</h2>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {(["all", "overdue", "open", "paid"] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setInvoiceFilter(status)}
                      className={invoiceFilter === status ? "crm-btn-primary" : "crm-btn-ghost"}
                      style={{ fontSize: "12px", padding: "5px 12px" }}
                    >
                      {status.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="crm-table-wrap">
              <table className="crm-table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td><strong>{inv.id}</strong></td>
                      <td>{inv.customerName}</td>
                      <td style={{ fontVariantNumeric: "tabular-nums" }}>${inv.amountUsd.toLocaleString()}</td>
                      <td>
                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: 600,
                            padding: "3px 9px",
                            borderRadius: "9999px",
                            background: inv.status === "overdue" ? "var(--crm-err-bg)" : inv.status === "paid" ? "var(--crm-ok-bg)" : "var(--crm-warn-bg)",
                            color: inv.status === "overdue" ? "var(--crm-err-text)" : inv.status === "paid" ? "var(--crm-ok-text)" : "var(--crm-warn-text)",
                            border: inv.status === "overdue" ? "1px solid var(--crm-err-border)" : inv.status === "paid" ? "1px solid var(--crm-ok-border)" : "1px solid var(--crm-warn-border)",
                          }}
                        >
                          {inv.status.toUpperCase()}{inv.daysOverdue > 0 ? ` (${inv.daysOverdue}d)` : ""}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          {inv.status !== "paid" && (
                            <>
                              <button type="button" onClick={() => void handleMarkPaid(inv.id)} className="crm-btn-ghost">
                                Mark Paid
                              </button>
                              <button type="button" onClick={() => void handleSendReminder(inv.id)} className="crm-btn-ghost">
                                Send Reminder
                              </button>
                            </>
                          )}
                          <button type="button" onClick={() => zentraRef.current?.openWithPrompt(`Mark invoice ${inv.id} as paid`)} className="crm-btn-ghost">
                            Ask AI
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}

          {route === "/deals" && (
            <div>
              <h2 style={{ marginTop: 0, fontSize: "17px", color: "var(--crm-text)" }}>Sales Pipeline</h2>
              <form onSubmit={(e) => void handleAddDeal(e)} style={formPanelStyle}>
                <select
                  value={newDeal.customerId}
                  onChange={(e) => setNewDeal({ ...newDeal, customerId: e.target.value })}
                  style={inputStyle}
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Deal title"
                  value={newDeal.title}
                  onChange={(e) => setNewDeal({ ...newDeal, title: e.target.value })}
                  style={{ ...inputStyle, flex: 1, minWidth: "180px" }}
                />
                <input
                  type="number"
                  required
                  min={500}
                  value={newDeal.amountUsd}
                  onChange={(e) => setNewDeal({ ...newDeal, amountUsd: e.target.value })}
                  style={{ ...inputStyle, width: "120px" }}
                />
                <button type="submit" className="crm-btn-primary">Create Deal</button>
              </form>

              <div className="crm-table-wrap">
              <table className="crm-table">
                <thead>
                  <tr>
                    <th>Deal</th>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Stage</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {deals.map((d) => (
                    <tr key={d.id}>
                      <td><strong>{d.title}</strong> <span style={{ color: "var(--crm-muted)", fontSize: "11px" }}>({d.id})</span></td>
                      <td>{d.customerName}</td>
                      <td style={{ fontVariantNumeric: "tabular-nums" }}>${d.amountUsd.toLocaleString()}</td>
                      <td>
                        <select
                          aria-label={`Stage for ${d.id}`}
                          value={d.stage}
                          onChange={(e) => void handleUpdateDealStage(d.id, e.target.value as DealRow["stage"])}
                          className="crm-input"
                          style={{ padding: "4px 8px", fontSize: "12px", fontWeight: 600 }}
                        >
                          <option value="qualifying">QUALIFYING</option>
                          <option value="proposal">PROPOSAL</option>
                          <option value="negotiation">NEGOTIATION</option>
                          <option value="closed_won">CLOSED WON</option>
                        </select>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          {d.stage !== "closed_won" && (
                            <button type="button" onClick={() => void handleAdvanceDeal(d.id)} className="crm-btn-ghost">
                              Advance Stage
                            </button>
                          )}
                          <button type="button" onClick={() => zentraRef.current?.openWithPrompt(`Advance deal ${d.id}`)} className="crm-btn-ghost">
                            Ask AI
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}

          {route === "/tickets" && (
            <div>
              <h2 style={{ marginTop: 0, fontSize: "17px", color: "var(--crm-text)" }}>Customer Support Queue</h2>
              <form onSubmit={(e) => void handleAddTicket(e)} style={formPanelStyle}>
                <select
                  value={newTicket.customerId}
                  onChange={(e) => setNewTicket({ ...newTicket, customerId: e.target.value })}
                  style={inputStyle}
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Describe customer issue..."
                  value={newTicket.subject}
                  onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                  style={{ ...inputStyle, flex: 1, minWidth: "200px" }}
                />
                <select
                  value={newTicket.priority}
                  onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value as "low" | "medium" | "high" })}
                  style={inputStyle}
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                </select>
                <button type="submit" className="crm-btn-primary">Log Ticket</button>
              </form>

              <div className="crm-table-wrap">
              <table className="crm-table">
                <thead>
                  <tr>
                    <th>Ticket</th>
                    <th>Customer</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((t) => (
                    <tr key={t.id}>
                      <td><strong>{t.subject}</strong> <span style={{ color: "var(--crm-muted)", fontSize: "11px" }}>({t.id})</span></td>
                      <td>{t.customerName}</td>
                      <td>
                        <select
                          aria-label={`Priority for ${t.id}`}
                          value={t.priority}
                          onChange={(e) => void handleUpdateTicketPriority(t.id, e.target.value as TicketRow["priority"])}
                          className="crm-input"
                          style={{ padding: "4px 8px", fontSize: "12px" }}
                        >
                          <option value="low">LOW</option>
                          <option value="medium">MEDIUM</option>
                          <option value="high">HIGH</option>
                        </select>
                      </td>
                      <td>
                        <span style={{ fontSize: "11px", fontWeight: 600, padding: "3px 9px", borderRadius: "9999px", background: t.status === "resolved" ? "var(--crm-ok-bg)" : t.status === "escalated" ? "var(--crm-err-bg)" : "var(--crm-warn-bg)", color: t.status === "resolved" ? "var(--crm-ok-text)" : t.status === "escalated" ? "var(--crm-err-text)" : "var(--crm-warn-text)", border: t.status === "resolved" ? "1px solid var(--crm-ok-border)" : t.status === "escalated" ? "1px solid var(--crm-err-border)" : "1px solid var(--crm-warn-border)" }}>
                          {t.status.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          {t.status !== "resolved" && (
                            <button type="button" onClick={() => void handleResolveTicket(t.id)} className="crm-btn-ghost">
                              Resolve
                            </button>
                          )}
                          <button type="button" onClick={() => zentraRef.current?.openWithPrompt(`Resolve ticket ${t.id}`)} className="crm-btn-ghost">
                            Ask AI
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}

          {route === "/settings/billing" && (
            <div>
              <h2 style={{ marginTop: 0, fontSize: "17px", color: "var(--crm-text)" }}>Billing Settings</h2>
              {persona !== "admin" ? (
                <div style={{ padding: "14px", borderRadius: "10px", background: "var(--crm-err-bg)", border: "1px solid var(--crm-err-border)", color: "var(--crm-err-text)", fontSize: "14px" }}>
                  Access restricted: <code>billing.admin</code> permission is required to view or modify billing settings. Switch role to <strong>Admin</strong> to unlock.
                </div>
              ) : (
                <form onSubmit={(e) => void handleSavePolicy(e)} style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "420px", fontSize: "14px", color: "var(--crm-secondary)" }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    Overdue Alert Threshold (days)
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={billingPolicy.overdueAlertDays}
                      onChange={(e) => setBillingPolicy({ ...billingPolicy, overdueAlertDays: Number(e.target.value) || 15 })}
                      style={inputStyle}
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    Finance Notification Email
                    <input
                      type="email"
                      required
                      value={billingPolicy.financeEmail}
                      onChange={(e) => setBillingPolicy({ ...billingPolicy, financeEmail: e.target.value })}
                      style={inputStyle}
                    />
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <input
                      type="checkbox"
                      checked={billingPolicy.autoReminders}
                      onChange={(e) => setBillingPolicy({ ...billingPolicy, autoReminders: e.target.checked })}
                    />
                    Send automated dunning reminders for overdue invoices
                  </label>
                  <button type="submit" className="crm-btn-primary" style={{ alignSelf: "flex-start" }}>Save Billing Policy</button>
                </form>
              )}
            </div>
          )}
          </main>
        </div>
      </div>
    </div>
  );
}

const formPanelStyle: React.CSSProperties = {
  display: "flex",
  gap: "8px",
  flexWrap: "wrap",
  marginBottom: "16px",
  padding: "12px",
  background: "var(--crm-elevated)",
  borderRadius: "12px",
  border: "1px solid var(--crm-border)",
};
const kpiLabel: React.CSSProperties = { fontSize: "11px", color: "var(--crm-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em" };
const kpiValue: React.CSSProperties = { fontSize: "24px", fontWeight: 600, marginTop: "6px", color: "var(--crm-text)", fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" };
const inputStyle: React.CSSProperties = {
  padding: "8px 12px",
  borderRadius: "9px",
  border: "1px solid var(--crm-border-strong)",
  fontSize: "13px",
  background: "var(--crm-elevated)",
  color: "var(--crm-text)",
  outline: "none",
};
