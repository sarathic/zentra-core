import { useCallback, useEffect, useRef, useState } from "react";
import { Zentra, type ZentraClient } from "@zentra/sdk";
import { CRM_MODULES } from "./crm-manifest.js";
import { SettingsMenu } from "./SettingsMenu.js";
import "./styles.css";

type RoutePath =
  | "/"
  | "/customers"
  | "/invoices"
  | "/deals"
  | "/quotes"
  | "/tasks"
  | "/tickets"
  | "/settings/billing";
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
  lastRemindedAt?: string;
}

interface CustomerNoteRow {
  id: string;
  customerId: string;
  author: string;
  text: string;
  timestamp: string;
}

type AccountHealth = "healthy" | "attention" | "at_risk";

interface AccountBriefData {
  customer: CustomerRow;
  health: AccountHealth;
  overdueTotalUsd: number;
  openPipelineUsd: number;
  closedWonUsd: number;
  escalatedTickets: number;
  openTickets: number;
  notesCount: number;
  invoices: InvoiceRow[];
  deals: DealRow[];
  tickets: TicketRow[];
  notes: CustomerNoteRow[];
  tasks: TaskRow[];
  quotes: QuoteRow[];
}

interface AnalyticsSummaryData {
  totalCustomers: number;
  enterpriseCount: number;
  growthCount: number;
  overdueTotalUsd: number;
  openInvoiceUsd: number;
  paidInvoiceUsd: number;
  openPipelineUsd: number;
  weightedPipelineUsd: number;
  closedWonUsd: number;
  escalatedTickets: number;
  openTickets: number;
  openTasksCount: number;
  openQuotesTotalUsd: number;
  stageBreakdown: Array<{ stage: DealRow["stage"]; count: number; amountUsd: number; weightedUsd: number }>;
  atRiskAccounts: Array<{
    customerId: string;
    customerName: string;
    tier: "Enterprise" | "Growth";
    overdueTotalUsd: number;
    escalatedTickets: number;
    openPipelineUsd: number;
  }>;
}

const DEAL_STAGES: Array<{ key: DealRow["stage"]; label: string }> = [
  { key: "qualifying", label: "Qualifying" },
  { key: "proposal", label: "Proposal" },
  { key: "negotiation", label: "Negotiation" },
  { key: "closed_won", label: "Closed Won" },
];

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

interface DealRow {
  id: string;
  customerId: string;
  customerName: string;
  title: string;
  amountUsd: number;
  stage: "qualifying" | "proposal" | "negotiation" | "closed_won";
  probabilityPct: number;
  expectedCloseDate: string;
  owner: string;
}

interface TaskRow {
  id: string;
  customerId: string;
  customerName: string;
  title: string;
  dueDate: string;
  priority: "low" | "medium" | "high";
  status: "open" | "completed";
  assignee: string;
  linkedEntity?: string;
}

interface QuoteRow {
  id: string;
  customerId: string;
  customerName: string;
  title: string;
  amountUsd: number;
  discountPct: number;
  totalUsd: number;
  status: "draft" | "sent" | "accepted" | "converted";
  validUntil: string;
  convertedInvoiceId?: string;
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
      path === "/quotes" ||
      path === "/tasks" ||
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
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [activityQuery, setActivityQuery] = useState("");
  const [analytics, setAnalytics] = useState<AnalyticsSummaryData | null>(null);
  const [billingPolicy, setBillingPolicy] = useState<BillingPolicy>({
    overdueAlertDays: 15,
    autoReminders: true,
    financeEmail: "ar@acme-crm.test",
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [customerTierFilter, setCustomerTierFilter] = useState<"all" | "Enterprise" | "Growth">("all");
  const [customerHealthFilter, setCustomerHealthFilter] = useState<"all" | AccountHealth>("all");
  const [customerSort, setCustomerSort] = useState<"name" | "overdue" | "pipeline">("name");
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [invoiceFilter, setInvoiceFilter] = useState<"all" | "overdue" | "open" | "paid">("all");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [invoiceSort, setInvoiceSort] = useState<"default" | "amountDesc" | "overdueDesc">("default");
  const [dealViewMode, setDealViewMode] = useState<"board" | "table">("board");
  const [dealSearch, setDealSearch] = useState("");
  const [dealStageFilter, setDealStageFilter] = useState<"all" | DealRow["stage"]>("all");
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<DealRow["stage"] | null>(null);
  const [taskStatusFilter, setTaskStatusFilter] = useState<"all" | "open" | "completed">("open");
  const [taskSearch, setTaskSearch] = useState("");
  const [newTask, setNewTask] = useState({
    customerId: "cust_acme",
    title: "",
    dueDate: "2026-12-18",
    priority: "medium" as "low" | "medium" | "high",
    linkedEntity: "",
  });
  const [quoteStatusFilter, setQuoteStatusFilter] = useState<"all" | QuoteRow["status"]>("all");
  const [quoteSearch, setQuoteSearch] = useState("");
  const [newQuote, setNewQuote] = useState({
    customerId: "cust_acme",
    title: "",
    amountUsd: "25000",
    discountPct: "10",
    validUntil: "2027-01-31",
  });
  const [ticketSearch, setTicketSearch] = useState("");
  const [ticketStatusFilter, setTicketStatusFilter] = useState<"all" | TicketRow["status"]>("all");
  const [ticketPriorityFilter, setTicketPriorityFilter] = useState<"all" | TicketRow["priority"]>("all");
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [accountBrief, setAccountBrief] = useState<AccountBriefData | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [newCustomer, setNewCustomer] = useState({ name: "", phone: "", billingCity: "", tier: "Growth" as "Enterprise" | "Growth" });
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
      const [custRes, invRes, dealRes, tckRes, taskRes, quoteRes, actRes, polRes, anaRes] = await Promise.all([
        fetch("/api/customers", { headers }),
        fetch("/api/invoices", { headers }),
        fetch("/api/deals", { headers }),
        fetch("/api/tickets", { headers }),
        fetch("/api/tasks", { headers }),
        fetch("/api/quotes", { headers }),
        fetch("/api/activity", { headers }),
        fetch("/api/billing-policy", { headers }),
        fetch("/api/analytics", { headers }),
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
      if (taskRes.ok) {
        const tkData = (await taskRes.json()) as { tasks: TaskRow[] };
        setTasks(tkData.tasks);
      }
      if (quoteRes.ok) {
        const qData = (await quoteRes.json()) as { quotes: QuoteRow[] };
        setQuotes(qData.quotes);
      }
      if (actRes.ok) {
        const aData = (await actRes.json()) as { activity: ActivityRow[] };
        setActivity(aData.activity);
      }
      if (polRes.ok) {
        const pData = (await polRes.json()) as { policy: BillingPolicy };
        setBillingPolicy(pData.policy);
      }
      if (anaRes.ok) {
        const anData = (await anaRes.json()) as { analytics: AnalyticsSummaryData };
        setAnalytics(anData.analytics);
      }
    } catch {
      // Ignore transient load error during initial startup
    }
  }, [persona]);

  const loadCustomerBrief = useCallback(
    async (customerId: string) => {
      try {
        const res = await fetch(`/api/customers/${customerId}/brief`, {
          headers: { "x-demo-persona": persona },
        });
        if (res.ok) {
          const data = (await res.json()) as { brief: AccountBriefData };
          setAccountBrief(data.brief);
        }
      } catch {
        // ignore transient error
      }
    },
    [persona],
  );

  const openCustomerBrief = (customerId: string) => {
    setSelectedCustomerId(customerId);
    zentraRef.current?.setPageContext({
      routePath: route,
      recordType: "customer",
      recordId: customerId,
    });
    void loadCustomerBrief(customerId);
  };

  const closeCustomerBrief = () => {
    setSelectedCustomerId(null);
    setAccountBrief(null);
    setNoteDraft("");
    zentraRef.current?.setPageContext({ routePath: route });
  };

  const navigate = (nextRoute: RoutePath) => {
    window.history.pushState({}, "", nextRoute);
    setRoute(nextRoute);
    zentraRef.current?.setPageContext({
      routePath: nextRoute,
      ...(selectedCustomerId ? { recordType: "customer", recordId: selectedCustomerId } : {}),
    });
  };

  useEffect(() => {
    void loadData();
    if (selectedCustomerId) {
      void loadCustomerBrief(selectedCustomerId);
    }
  }, [loadData, loadCustomerBrief, selectedCustomerId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (event.key === "Escape") {
        setCommandOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const lanHost = typeof window !== "undefined" ? window.location.hostname : "localhost";
  const marketingUrl = import.meta.env.VITE_ZENTRA_MARKETING_URL ?? `http://${lanHost}:3200`;
  const studioUrl = import.meta.env.VITE_ZENTRA_STUDIO_URL ?? `http://${lanHost}:3100`;

  useEffect(() => {
    const client = Zentra.init({
      appKey: "acme-crm",
      environment: "development",
      publicKey: import.meta.env.VITE_ZENTRA_PUBLIC_KEY ?? "pk_dev_acme_crm_demo",
      apiBaseUrl: import.meta.env.VITE_ZENTRA_API_URL ?? `http://${lanHost}:4100`,
      title: "Acme CRM Assistant",
      welcomeMessage:
        "I understand Acme CRM modules, can summarize executive KPIs, prepare 360° customer briefs, query live data, and execute permitted actions.",
      suggestedPrompts: [
        "Show CRM executive summary",
        "Show CRM revenue forecast",
        "Give me an account brief for Acme",
        "Where can I manage customers?",
        "Show overdue invoices",
        "Remind invoice INV-204",
        "Show open follow-up tasks",
        "Show accepted quotes",
        "Convert quote QUO-401 to invoice",
        "Mark invoice INV-204 as paid",
      ],
      quickCommands: [
        { command: "/summary", label: "CRM executive summary & at-risk accounts", prompt: "Show CRM executive summary" },
        { command: "/forecast", label: "Weighted revenue forecast", prompt: "Show CRM revenue forecast" },
        { command: "/brief", label: "360° customer account brief (Acme)", prompt: "Give me an account brief for Acme" },
        { command: "/tasks", label: "Show open follow-up tasks", prompt: "Show open follow-up tasks" },
        { command: "/quotes", label: "Show commercial quotes", prompt: "Show commercial quotes" },
        { command: "/overdue", label: "List overdue invoices", prompt: "Show overdue invoices" },
        { command: "/at-risk", label: "Show at-risk accounts", prompt: "Show at-risk accounts analytics" },
        { command: "/deals", label: "Show deals in negotiation", prompt: "Show deals in negotiation" },
        { command: "/tickets", label: "Show escalated support tickets", prompt: "Show escalated tickets" },
      ],
      theme: { mode: themeMode, accentColor: "#ec166e", accentTextColor: "#ffffff" },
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
      .registerNavigation({ routeKey: "task-list", open: () => navigate("/tasks") })
      .registerNavigation({ routeKey: "invoice-list", open: () => navigate("/invoices") })
      .registerNavigation({ routeKey: "deal-list", open: () => navigate("/deals") })
      .registerNavigation({ routeKey: "quote-list", open: () => navigate("/quotes") })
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
    setNewCustomer({ name: "", phone: "", billingCity: "", tier: "Growth" });
    setFeedback("Customer created.");
    await loadData();
  };

  const handleAddAccountNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId || !noteDraft.trim()) return;
    setFeedback(null);
    const res = await fetch(`/api/customers/${selectedCustomerId}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify({ text: noteDraft.trim() }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setNoteDraft("");
    setFeedback("Account note added.");
    await loadCustomerBrief(selectedCustomerId);
    await loadData();
  };

  const handleRemindAllOverdue = async () => {
    setFeedback(null);
    const res = await fetch("/api/invoices/remind-overdue", {
      method: "POST",
      headers: { "x-demo-persona": persona },
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Failed to send batch reminders");
      return;
    }
    const data = (await res.json()) as { remindedCount: number };
    setFeedback(`Sent dunning reminders for ${data.remindedCount} overdue invoice(s).`);
    await loadData();
  };

  const handleEscalateTicket = async (ticketId: string) => {
    setFeedback(null);
    const res = await fetch(`/api/tickets/${ticketId}/escalate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify({ reason: "Manual escalation from Support Queue" }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setFeedback(`Ticket ${ticketId} escalated to high priority.`);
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

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify({
        customerId: newTask.customerId,
        title: newTask.title,
        dueDate: newTask.dueDate,
        priority: newTask.priority,
        ...(newTask.linkedEntity.trim() ? { linkedEntity: newTask.linkedEntity.trim() } : {}),
      }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Failed to create task");
      return;
    }
    setNewTask({ ...newTask, title: "", linkedEntity: "" });
    setFeedback("Follow-up task added.");
    await loadData();
  };

  const handleToggleTask = async (task: TaskRow) => {
    setFeedback(null);
    const endpoint = task.status === "open" ? "complete" : "reopen";
    const res = await fetch(`/api/tasks/${task.id}/${endpoint}`, {
      method: "POST",
      headers: { "x-demo-persona": persona },
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Failed to update task");
      return;
    }
    setFeedback(`Task ${task.id} ${task.status === "open" ? "completed" : "reopened"}.`);
    await loadData();
  };

  const handleAddQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/quotes", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify({
        customerId: newQuote.customerId,
        title: newQuote.title,
        amountUsd: Number(newQuote.amountUsd) || 10000,
        discountPct: Number(newQuote.discountPct) || 0,
        validUntil: newQuote.validUntil,
      }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setNewQuote({ ...newQuote, title: "" });
    setFeedback("Commercial quote created.");
    await loadData();
  };

  const handleQuoteAction = async (quoteId: string, action: "send" | "accept" | "convert-invoice") => {
    setFeedback(null);
    const res = await fetch(`/api/quotes/${quoteId}/${action}`, {
      method: "POST",
      headers: { "x-demo-persona": persona },
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    if (action === "convert-invoice") {
      const data = (await res.json()) as { invoice: InvoiceRow };
      setFeedback(`Converted ${quoteId} into invoice ${data.invoice.id} ($${data.invoice.amountUsd.toLocaleString()}).`);
    } else {
      setFeedback(`Quote ${quoteId} marked as ${action === "send" ? "sent" : "accepted"}.`);
    }
    await loadData();
  };

  const toggleCustomerSelection = (customerId: string) => {
    setSelectedCustomerIds((prev) =>
      prev.includes(customerId) ? prev.filter((id) => id !== customerId) : [...prev, customerId],
    );
  };

  const overdueInvoices = invoices.filter((i) => i.status === "overdue");
  const overdueTotal = overdueInvoices.reduce((acc, i) => acc + i.amountUsd, 0);
  const pipelineTotal = deals.filter((d) => d.stage !== "closed_won").reduce((acc, d) => acc + d.amountUsd, 0);
  const weightedPipelineTotal =
    analytics?.weightedPipelineUsd ??
    deals
      .filter((d) => d.stage !== "closed_won")
      .reduce((acc, d) => acc + Math.round((d.amountUsd * (d.probabilityPct ?? 50)) / 100), 0);
  const openTicketsCount = tickets.filter((t) => t.status !== "resolved").length;
  const openTasksCount = tasks.filter((t) => t.status === "open").length;

  const customerMetricsMap = new Map<
    string,
    { overdueUsd: number; pipelineUsd: number; escalatedCount: number; health: AccountHealth }
  >();
  for (const c of customers) {
    const overdueUsd = invoices
      .filter((i) => i.customerId === c.id && i.status === "overdue")
      .reduce((sum, i) => sum + i.amountUsd, 0);
    const pipelineUsd = deals
      .filter((d) => d.customerId === c.id && d.stage !== "closed_won")
      .reduce((sum, d) => sum + d.amountUsd, 0);
    const escalatedCount = tickets.filter((t) => t.customerId === c.id && t.status === "escalated").length;
    const health: AccountHealth =
      overdueUsd >= 5000 || escalatedCount > 0 ? "at_risk" : overdueUsd > 0 ? "attention" : "healthy";
    customerMetricsMap.set(c.id, { overdueUsd, pipelineUsd, escalatedCount, health });
  }

  const visibleCustomers = customers
    .filter((c) => {
      const q = searchQuery.toLowerCase();
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.billingCity.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q);
      const matchesTier = customerTierFilter === "all" || c.tier === customerTierFilter;
      const metrics = customerMetricsMap.get(c.id);
      const matchesHealth = customerHealthFilter === "all" || metrics?.health === customerHealthFilter;
      return matchesQuery && matchesTier && matchesHealth;
    })
    .sort((a, b) => {
      const ma = customerMetricsMap.get(a.id);
      const mb = customerMetricsMap.get(b.id);
      if (customerSort === "overdue") return (mb?.overdueUsd ?? 0) - (ma?.overdueUsd ?? 0);
      if (customerSort === "pipeline") return (mb?.pipelineUsd ?? 0) - (ma?.pipelineUsd ?? 0);
      return a.name.localeCompare(b.name);
    });

  const visibleInvoices = invoices
    .filter((i) => {
      const statusOk = invoiceFilter === "all" || i.status === invoiceFilter;
      const q = invoiceSearch.toLowerCase();
      const searchOk =
        !q || i.id.toLowerCase().includes(q) || i.customerName.toLowerCase().includes(q);
      return statusOk && searchOk;
    })
    .sort((a, b) => {
      if (invoiceSort === "amountDesc") return b.amountUsd - a.amountUsd;
      if (invoiceSort === "overdueDesc") return b.daysOverdue - a.daysOverdue;
      return 0;
    });

  const visibleDeals = deals.filter((d) => {
    const stageOk = dealStageFilter === "all" || d.stage === dealStageFilter;
    const q = dealSearch.toLowerCase();
    const searchOk =
      !q ||
      d.title.toLowerCase().includes(q) ||
      d.customerName.toLowerCase().includes(q) ||
      d.id.toLowerCase().includes(q);
    return stageOk && searchOk;
  });

  const visibleTickets = tickets.filter((t) => {
    const statusOk = ticketStatusFilter === "all" || t.status === ticketStatusFilter;
    const priorityOk = ticketPriorityFilter === "all" || t.priority === ticketPriorityFilter;
    const q = ticketSearch.toLowerCase();
    const searchOk =
      !q ||
      t.subject.toLowerCase().includes(q) ||
      t.customerName.toLowerCase().includes(q) ||
      t.id.toLowerCase().includes(q);
    return statusOk && priorityOk && searchOk;
  });

  const visibleTasks = tasks.filter((t) => {
    const statusOk = taskStatusFilter === "all" || t.status === taskStatusFilter;
    const q = taskSearch.toLowerCase();
    const searchOk =
      !q ||
      t.title.toLowerCase().includes(q) ||
      t.customerName.toLowerCase().includes(q) ||
      t.id.toLowerCase().includes(q);
    return statusOk && searchOk;
  });

  const visibleQuotes = quotes.filter((qItem) => {
    const statusOk = quoteStatusFilter === "all" || qItem.status === quoteStatusFilter;
    const q = quoteSearch.toLowerCase();
    const searchOk =
      !q ||
      qItem.title.toLowerCase().includes(q) ||
      qItem.customerName.toLowerCase().includes(q) ||
      qItem.id.toLowerCase().includes(q);
    return statusOk && searchOk;
  });

  const visibleActivity = activity.filter((a) => {
    const q = activityQuery.toLowerCase();
    return !q || a.actor.toLowerCase().includes(q) || a.summary.toLowerCase().includes(q);
  });

  const commandNeedle = commandQuery.trim().toLowerCase();
  const commandRoutes: Array<{ label: string; route: RoutePath }> = [
    { label: "Go to Executive Overview", route: "/" },
    { label: "Go to Customer Directory", route: "/customers" },
    { label: "Go to Follow-Up Tasks", route: "/tasks" },
    { label: "Go to Invoices & Collections", route: "/invoices" },
    { label: "Go to Sales Pipeline", route: "/deals" },
    { label: "Go to Quotes & Proposals", route: "/quotes" },
    { label: "Go to Support Queue", route: "/tickets" },
    { label: "Go to Billing Settings", route: "/settings/billing" },
  ];

  const stageSummary =
    analytics?.stageBreakdown ??
    DEAL_STAGES.map((st) => {
      const matched = deals.filter((d) => d.stage === st.key);
      return {
        stage: st.key,
        count: matched.length,
        amountUsd: matched.reduce((sum, d) => sum + d.amountUsd, 0),
        weightedUsd: matched.reduce((sum, d) => sum + Math.round((d.amountUsd * (d.probabilityPct ?? 50)) / 100), 0),
      };
    });
  const maxStageAmount = Math.max(1, ...stageSummary.map((s) => s.amountUsd));
  const perms = PERSONA_PERMISSIONS[persona];

  return (
    <div className="crm-shell">
      <div className="crm-mobile-bar">
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <img src="/favicon.svg" alt="" width={26} height={26} style={{ borderRadius: "7px", display: "block" }} />
          <span style={{ fontWeight: 600, fontSize: "14px", color: "var(--crm-text)" }}>Acme CRM</span>
        </div>
        <button type="button" className="crm-btn-ghost" onClick={() => setMobileNavOpen((v) => !v)}>
          {mobileNavOpen ? "Close Menu" : "Menu"}
        </button>
      </div>

      <aside className={`crm-sidebar ${mobileNavOpen ? "open" : ""}`}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "4px 6px 14px", borderBottom: "1px solid var(--crm-border)" }}>
          <img src="/favicon.svg" alt="ZENTRA" width={30} height={30} style={{ borderRadius: "8px", display: "block", flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 600, fontSize: "14px", color: "var(--crm-text)", letterSpacing: "-0.02em" }}>Acme CRM</div>
            <div style={{ fontSize: "11px", color: "var(--crm-muted)" }}>Powered by ZENTRA</div>
          </div>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
          {([
            ["/", "Overview"],
            ["/customers", "Customer Directory"],
            ["/tasks", "Follow-Up Tasks"],
            ["/invoices", "Invoices"],
            ["/deals", "Sales Pipeline"],
            ["/quotes", "Quotes & Proposals"],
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
              <span>{label}</span>
              {path === "/tasks" && openTasksCount > 0 && (
                <span className="crm-badge crm-badge-accent ml-auto">{openTasksCount}</span>
              )}
              {path === "/tickets" && openTicketsCount > 0 && (
                <span className="crm-badge crm-badge-warn ml-auto">{openTicketsCount}</span>
              )}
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
                  : route === "/tasks"
                    ? "Follow-Up Tasks"
                    : route === "/invoices"
                      ? "Invoices & Collections"
                      : route === "/deals"
                        ? "Sales Pipeline"
                        : route === "/quotes"
                          ? "Quotes & Proposals"
                          : route === "/tickets"
                            ? "Customer Support Queue"
                            : "Billing Settings"}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="crm-btn-ghost flex items-center gap-2"
              aria-label="Open Command Palette"
            >
              <span>Search / Jump</span>
              <kbd className="px-1.5 py-0.5 text-[10px] rounded border border-[var(--crm-border-strong)] bg-[var(--crm-elevated)] text-[var(--crm-muted)] font-mono">
                ⌘K
              </kbd>
            </button>

            <SettingsMenu
              themeMode={themeMode}
              onThemeMode={setThemeMode}
              privacyHref={`${marketingUrl}/privacy`}
              termsHref={`${marketingUrl}/terms`}
            />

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
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
            <div className="crm-card crm-card-interactive animate-fade-up">
              <div style={kpiLabel}>Total Customers</div>
              <div style={kpiValue}>{customers.length}</div>
            </div>
            <div className="crm-card crm-card-interactive animate-fade-up [animation-delay:40ms]">
              <div style={kpiLabel}>Overdue Invoices</div>
              <div style={{ ...kpiValue, color: "var(--crm-err-text)" }}>{overdueInvoices.length}</div>
            </div>
            <div className="crm-card crm-card-interactive animate-fade-up [animation-delay:80ms]">
              <div style={kpiLabel}>Overdue Balance</div>
              <div style={kpiValue}>${overdueTotal.toLocaleString()}</div>
            </div>
            <div className="crm-card crm-card-interactive animate-fade-up [animation-delay:120ms]">
              <div style={kpiLabel}>Open / Weighted Pipeline</div>
              <div style={{ ...kpiValue, color: "var(--crm-accent-ink)" }}>${pipelineTotal.toLocaleString()}</div>
              <div style={{ fontSize: "11px", color: "var(--crm-muted)", marginTop: "2px", fontVariantNumeric: "tabular-nums" }}>
                Weighted: ${weightedPipelineTotal.toLocaleString()}
              </div>
            </div>
            <div className="crm-card crm-card-interactive animate-fade-up [animation-delay:160ms]">
              <div style={kpiLabel}>Open Tickets / Tasks</div>
              <div style={kpiValue}>{openTicketsCount} / {openTasksCount}</div>
            </div>
            <div className="crm-card crm-card-interactive animate-fade-up [animation-delay:200ms]">
              <div style={kpiLabel} className="flex items-center gap-1.5">
                <span className="inline-block size-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                Signed-In Persona
              </div>
              <div style={{ ...kpiValue, fontSize: "17px" }}>{persona === "admin" ? "Admin" : "Sales Rep"}</div>
            </div>
          </section>

          {feedback && (
            <div className="animate-scale-in mb-4 px-3.5 py-2.5 rounded-[10px] bg-[var(--crm-accent-soft)] border border-[var(--crm-accent-border)] text-[var(--crm-accent-ink)] text-[13px] font-medium flex justify-between items-center">
              <span>{feedback}</span>
              <button type="button" onClick={() => setFeedback(null)} style={{ background: "transparent", border: "none", color: "inherit", cursor: "pointer", fontSize: "15px" }}>×</button>
            </div>
          )}

          <main key={route} data-testid="crm-view" className="crm-card animate-fade-up" style={{ padding: "22px" }}>
            {route === "/" && (
              <div>
                <h2 style={{ marginTop: 0, fontSize: "17px", color: "var(--crm-text)", letterSpacing: "-0.015em" }}>Welcome to Acme CRM</h2>
                <p style={{ color: "var(--crm-secondary)", fontSize: "14px", lineHeight: 1.6 }}>
                  Connected to ZENTRA verified user sessions and permission-checked actions.
                  Open the <strong style={{ color: "var(--crm-accent-ink)" }}>ZENTRA</strong> assistant in the bottom-right corner or click below:
                </p>
                <ul style={{ fontSize: "13.5px", lineHeight: 1.85, color: "var(--crm-secondary)" }}>
                  <li><strong>Navigation:</strong> <code>&quot;Where can I manage customers?&quot;</code> or <code>&quot;Open support queue&quot;</code></li>
                  <li><strong>Live Search:</strong> <code>&quot;Show overdue invoices&quot;</code>, <code>&quot;Show deals in negotiation&quot;</code>, or <code>&quot;Find customers named Acme&quot;</code></li>
                  <li><strong>Create Record:</strong> <code>&quot;Create customer Vega Robotics in Denver with phone +1-555-0177&quot;</code> (requires Admin access)</li>
                  <li><strong>Approval-Required Update:</strong> <code>&quot;Update Acme phone to +1-555-8899&quot;</code> or <code>&quot;Mark invoice INV-204 as paid&quot;</code></li>
                </ul>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "14px" }}>
                  <button type="button" onClick={() => void handleSeedMock()} className="crm-btn-primary">
                    + Generate Mock Data Batch
                  </button>
                  <button type="button" onClick={() => void handleResetMock()} className="crm-btn-ghost">
                    Reset Baseline Dataset
                  </button>
                  <button type="button" onClick={() => zentraRef.current?.openWithPrompt("Show CRM executive summary", true)} className="crm-btn-ghost">
                    Ask AI: Executive Summary
                  </button>
                  <button type="button" onClick={() => zentraRef.current?.openWithPrompt("Show CRM revenue forecast", true)} className="crm-btn-ghost">
                    Ask AI: Revenue Forecast
                  </button>
                  <button type="button" onClick={() => zentraRef.current?.openWithPrompt("Show overdue invoices", true)} className="crm-btn-ghost">
                    Ask AI: Overdue Invoices
                  </button>
                  <button type="button" onClick={() => zentraRef.current?.openWithPrompt("Give me an account brief for Acme", true)} className="crm-btn-ghost">
                    Ask AI: Acme 360° Brief
                  </button>
                </div>

                <div className="crm-grid-2" style={{ marginTop: "20px" }}>
                  <div style={{ border: "1px solid var(--crm-border)", borderRadius: "12px", padding: "14px", background: "var(--crm-elevated)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                      <h3 style={{ margin: 0, fontSize: "14px", color: "var(--crm-text)" }}>Pipeline Funnel by Stage</h3>
                      <button type="button" onClick={() => navigate("/deals")} className="crm-btn-ghost" style={{ padding: "4px 9px", fontSize: "11px" }}>
                        Open Pipeline →
                      </button>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      {stageSummary.map((st) => (
                        <div key={st.stage}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
                            <span style={{ fontWeight: 600, textTransform: "capitalize" }}>{st.stage.replace("_", " ")} ({st.count})</span>
                            <span style={{ color: "var(--crm-secondary)", fontVariantNumeric: "tabular-nums" }}>${st.amountUsd.toLocaleString()}</span>
                          </div>
                          <div className="crm-bar-track">
                            <div className="crm-bar-fill animate-bar-grow" style={{ width: `${Math.round((st.amountUsd / maxStageAmount) * 100)}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div style={{ border: "1px solid var(--crm-border)", borderRadius: "12px", padding: "14px", background: "var(--crm-elevated)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                      <h3 style={{ margin: 0, fontSize: "14px", color: "var(--crm-text)" }}>At-Risk Accounts</h3>
                      <span className="crm-badge crm-badge-err">{analytics?.atRiskAccounts.length ?? 0} flagged</span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {(analytics?.atRiskAccounts ?? []).slice(0, 4).map((acc) => (
                        <div key={acc.customerId} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", padding: "8px 10px", borderRadius: "9px", background: "var(--crm-card)", border: "1px solid var(--crm-border)" }}>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: "13px" }}>{acc.customerName}</div>
                            <div style={{ fontSize: "11.5px", color: "var(--crm-muted)" }}>
                              ${acc.overdueTotalUsd.toLocaleString()} overdue · {acc.escalatedTickets} escalated
                            </div>
                          </div>
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button type="button" onClick={() => openCustomerBrief(acc.customerId)} className="crm-btn-ghost" style={{ padding: "4px 9px", fontSize: "11px" }}>
                              360°
                            </button>
                            <button type="button" onClick={() => zentraRef.current?.openWithPrompt(`Give me an account brief for ${acc.customerName}`, true)} className="crm-btn-ghost" style={{ padding: "4px 9px", fontSize: "11px" }}>
                              Ask AI
                            </button>
                          </div>
                        </div>
                      ))}
                      {(analytics?.atRiskAccounts ?? []).length === 0 && (
                        <div style={{ fontSize: "12.5px", color: "var(--crm-muted)" }}>No accounts currently flagged for overdue balance or escalation.</div>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap", marginTop: "22px", marginBottom: "10px" }}>
                  <h3 style={{ margin: 0, fontSize: "14px", color: "var(--crm-text)" }}>Recent CRM Activity ({visibleActivity.length})</h3>
                  <input
                    type="search"
                    placeholder="Filter activity by actor or event..."
                    value={activityQuery}
                    onChange={(e) => setActivityQuery(e.target.value)}
                    className="crm-input"
                    style={{ minWidth: "220px", padding: "6px 10px", fontSize: "12px" }}
                  />
                </div>
                <div style={{ border: "1px solid var(--crm-border)", borderRadius: "10px", background: "var(--crm-elevated)", overflow: "hidden" }}>
                  {visibleActivity.slice(0, 8).map((item) => (
                    <div key={item.id} style={{ padding: "10px 13px", borderBottom: "1px solid var(--crm-border)", fontSize: "13px", display: "flex", justifyContent: "space-between", gap: "12px" }}>
                      <span><strong style={{ color: "var(--crm-accent-ink)" }}>{item.actor}:</strong> {item.summary}</span>
                      <span style={{ color: "var(--crm-muted)", fontSize: "11px", whiteSpace: "nowrap" }}>{new Date(item.timestamp).toLocaleTimeString()}</span>
                    </div>
                  ))}
                  {visibleActivity.length === 0 && (
                    <div style={{ padding: "12px", fontSize: "12.5px", color: "var(--crm-muted)" }}>No matching activity events.</div>
                  )}
                </div>
              </div>
            )}

            {route === "/customers" && (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "16px" }}>
                  <h2 style={{ margin: 0, fontSize: "17px", color: "var(--crm-text)" }}>Customer Directory ({visibleCustomers.length})</h2>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                    <input
                      type="search"
                      placeholder="Filter by name, city, or ID..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="crm-input"
                      style={{ minWidth: "200px" }}
                    />
                    <select
                      aria-label="Filter by customer tier"
                      value={customerTierFilter}
                      onChange={(e) => setCustomerTierFilter(e.target.value as "all" | "Enterprise" | "Growth")}
                      className="crm-input"
                    >
                      <option value="all">All Tiers</option>
                      <option value="Enterprise">Enterprise</option>
                      <option value="Growth">Growth</option>
                    </select>
                    <select
                      aria-label="Filter by account health"
                      value={customerHealthFilter}
                      onChange={(e) => setCustomerHealthFilter(e.target.value as "all" | AccountHealth)}
                      className="crm-input"
                    >
                      <option value="all">All Health</option>
                      <option value="at_risk">At Risk</option>
                      <option value="attention">Attention</option>
                      <option value="healthy">Healthy</option>
                    </select>
                    <select
                      aria-label="Sort customers"
                      value={customerSort}
                      onChange={(e) => setCustomerSort(e.target.value as "name" | "overdue" | "pipeline")}
                      className="crm-input"
                    >
                      <option value="name">Sort: Name</option>
                      <option value="overdue">Sort: Overdue Balance</option>
                      <option value="pipeline">Sort: Open Pipeline</option>
                    </select>
                    <button
                      type="button"
                      className="crm-btn-ghost"
                      onClick={() =>
                        downloadCsv(
                          "acme-crm-customers.csv",
                          ["ID", "Name", "Tier", "City", "Phone", "Health", "Overdue USD", "Pipeline USD"],
                          visibleCustomers.map((c) => {
                            const m = customerMetricsMap.get(c.id);
                            return [
                              c.id,
                              c.name,
                              c.tier,
                              c.billingCity,
                              c.phone,
                              m?.health ?? "healthy",
                              m?.overdueUsd ?? 0,
                              m?.pipelineUsd ?? 0,
                            ];
                          }),
                        )
                      }
                    >
                      Export CSV
                    </button>
                  </div>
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
                <select
                  aria-label="New customer tier"
                  value={newCustomer.tier}
                  onChange={(e) => setNewCustomer({ ...newCustomer, tier: e.target.value as "Enterprise" | "Growth" })}
                  style={inputStyle}
                >
                  <option value="Growth">Growth</option>
                  <option value="Enterprise">Enterprise</option>
                </select>
                <button
                  type="submit"
                  className="crm-btn-primary"
                  title={persona !== "admin" ? "Requires customer.write permission" : "Add customer"}
                >
                  Add Customer
                </button>
              </form>

              {selectedCustomerIds.length > 0 && (
                <div className="animate-scale-in mb-3 p-2.5 rounded-[10px] bg-[var(--crm-accent-soft)] border border-[var(--crm-accent-border)] flex items-center justify-between flex-wrap gap-2 text-[12.5px]">
                  <span className="font-semibold text-[var(--crm-accent-ink)]">
                    {selectedCustomerIds.length} customer(s) selected
                  </span>
                  <div className="flex gap-2 flex-wrap">
                    <button
                      type="button"
                      className="crm-btn-ghost"
                      onClick={() => {
                        const selected = customers.filter((c) => selectedCustomerIds.includes(c.id));
                        downloadCsv(
                          "acme-crm-selected-customers.csv",
                          ["ID", "Name", "Tier", "City", "Phone"],
                          selected.map((c) => [c.id, c.name, c.tier, c.billingCity, c.phone]),
                        );
                      }}
                    >
                      Export Selected CSV
                    </button>
                    <button
                      type="button"
                      className="crm-btn-primary"
                      style={{ padding: "5px 11px", fontSize: "12px" }}
                      onClick={() => {
                        const first = customers.find((c) => c.id === selectedCustomerIds[0]);
                        if (first) {
                          zentraRef.current?.openWithPrompt(`Give me an account brief for ${first.name}`, true);
                        }
                      }}
                    >
                      Ask AI: Brief First Selected
                    </button>
                    <button type="button" className="crm-btn-ghost" onClick={() => setSelectedCustomerIds([])}>
                      Clear
                    </button>
                  </div>
                </div>
              )}

              <div className="crm-table-wrap">
              <table className="crm-table">
                <thead>
                  <tr>
                    <th style={{ width: "32px" }}>
                      <input
                        type="checkbox"
                        aria-label="Select all visible customers"
                        checked={
                          visibleCustomers.length > 0 &&
                          visibleCustomers.every((c) => selectedCustomerIds.includes(c.id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedCustomerIds(visibleCustomers.map((c) => c.id));
                          } else {
                            setSelectedCustomerIds([]);
                          }
                        }}
                      />
                    </th>
                    <th>Account</th>
                    <th>Tier</th>
                    <th>Health</th>
                    <th>Overdue / Pipeline</th>
                    <th>City</th>
                    <th>Phone</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleCustomers.map((c) => {
                    const metrics = customerMetricsMap.get(c.id);
                    const health = metrics?.health ?? "healthy";
                    return (
                    <tr key={c.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${c.name}`}
                          checked={selectedCustomerIds.includes(c.id)}
                          onChange={() => toggleCustomerSelection(c.id)}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => openCustomerBrief(c.id)}
                          style={{ border: "none", background: "transparent", padding: 0, textAlign: "left", color: "var(--crm-accent-ink)", fontWeight: 600, fontSize: "13px", cursor: "pointer" }}
                        >
                          {c.name}
                        </button>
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
                        <span className={`crm-badge ${health === "at_risk" ? "crm-badge-err" : health === "attention" ? "crm-badge-warn" : "crm-badge-ok"}`}>
                          {health.replace("_", " ").toUpperCase()}
                        </span>
                      </td>
                      <td style={{ fontVariantNumeric: "tabular-nums", fontSize: "12px" }}>
                        <span style={{ color: (metrics?.overdueUsd ?? 0) > 0 ? "var(--crm-err-text)" : "var(--crm-muted)" }}>
                          ${(metrics?.overdueUsd ?? 0).toLocaleString()}
                        </span>
                        {" / "}
                        <span>${(metrics?.pipelineUsd ?? 0).toLocaleString()}</span>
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
                          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                            <button type="button" onClick={() => openCustomerBrief(c.id)} className="crm-btn-ghost">
                              360° View
                            </button>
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
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                  })}
                </tbody>
              </table>
              </div>
            </div>
          )}

          {route === "/invoices" && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "17px", color: "var(--crm-text)" }}>Invoices ({visibleInvoices.length})</h2>
                  <div style={{ fontSize: "12px", color: "var(--crm-muted)", marginTop: "2px" }}>
                    Filtered total: ${visibleInvoices.reduce((s, i) => s + i.amountUsd, 0).toLocaleString()}
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    type="search"
                    placeholder="Search invoice or customer..."
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                    className="crm-input"
                    style={{ minWidth: "180px" }}
                  />
                  <select
                    aria-label="Sort invoices"
                    value={invoiceSort}
                    onChange={(e) => setInvoiceSort(e.target.value as "default" | "amountDesc" | "overdueDesc")}
                    className="crm-input"
                  >
                    <option value="default">Sort: Default</option>
                    <option value="overdueDesc">Sort: Most Overdue</option>
                    <option value="amountDesc">Sort: Highest Amount</option>
                  </select>
                  <button type="button" onClick={() => void handleRemindAllOverdue()} className="crm-btn-ghost">
                    Remind All Overdue
                  </button>
                  <button
                    type="button"
                    className="crm-btn-ghost"
                    onClick={() =>
                      downloadCsv(
                        "acme-crm-invoices.csv",
                        ["Invoice ID", "Customer", "Amount USD", "Status", "Days Overdue", "Last Reminded"],
                        visibleInvoices.map((i) => [
                          i.id,
                          i.customerName,
                          i.amountUsd,
                          i.status,
                          i.daysOverdue,
                          i.lastRemindedAt ?? "",
                        ]),
                      )
                    }
                  >
                    Export CSV
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "14px" }}>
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
                      <td>
                        <strong>{inv.id}</strong>
                        {inv.lastRemindedAt && (
                          <div style={{ fontSize: "11px", color: "var(--crm-muted)" }}>
                            Reminded {new Date(inv.lastRemindedAt).toLocaleTimeString()}
                          </div>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => openCustomerBrief(inv.customerId)}
                          style={{ border: "none", background: "transparent", padding: 0, color: "var(--crm-accent-ink)", fontWeight: 500, fontSize: "13px", cursor: "pointer" }}
                        >
                          {inv.customerName}
                        </button>
                      </td>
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
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "14px" }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "17px", color: "var(--crm-text)" }}>Sales Pipeline ({visibleDeals.length})</h2>
                  <div style={{ fontSize: "12px", color: "var(--crm-muted)", marginTop: "2px" }}>
                    Filtered value: ${visibleDeals.reduce((s, d) => s + d.amountUsd, 0).toLocaleString()} · Weighted forecast: ${visibleDeals.filter((d) => d.stage !== "closed_won").reduce((s, d) => s + Math.round((d.amountUsd * (d.probabilityPct ?? 50)) / 100), 0).toLocaleString()}
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    type="search"
                    placeholder="Search deals or accounts..."
                    value={dealSearch}
                    onChange={(e) => setDealSearch(e.target.value)}
                    className="crm-input"
                  />
                  {dealViewMode === "table" && (
                    <select
                      aria-label="Filter deal stage"
                      value={dealStageFilter}
                      onChange={(e) => setDealStageFilter(e.target.value as "all" | DealRow["stage"])}
                      className="crm-input"
                    >
                      <option value="all">All Stages</option>
                      {DEAL_STAGES.map((st) => (
                        <option key={st.key} value={st.key}>{st.label}</option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    className="crm-btn-ghost"
                    onClick={() =>
                      downloadCsv(
                        "acme-crm-deals.csv",
                        ["Deal ID", "Title", "Customer", "Amount USD", "Stage", "Probability %", "Expected Close"],
                        visibleDeals.map((d) => [
                          d.id,
                          d.title,
                          d.customerName,
                          d.amountUsd,
                          d.stage,
                          d.probabilityPct ?? 50,
                          d.expectedCloseDate ?? "",
                        ]),
                      )
                    }
                  >
                    Export CSV
                  </button>
                  <div className="crm-theme-switch" role="group" aria-label="Pipeline view mode">
                    <button
                      type="button"
                      className={`crm-theme-btn ${dealViewMode === "board" ? "active" : ""}`}
                      onClick={() => setDealViewMode("board")}
                    >
                      Board
                    </button>
                    <button
                      type="button"
                      className={`crm-theme-btn ${dealViewMode === "table" ? "active" : ""}`}
                      onClick={() => setDealViewMode("table")}
                    >
                      Table
                    </button>
                  </div>
                </div>
              </div>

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

              {dealViewMode === "board" ? (
                <div className="crm-kanban">
                  {DEAL_STAGES.map((st) => {
                    const colDeals = visibleDeals.filter((d) => d.stage === st.key);
                    const colTotal = colDeals.reduce((sum, d) => sum + d.amountUsd, 0);
                    const isDropTarget = dragOverStage === st.key;
                    return (
                      <div
                        key={st.key}
                        className={`crm-kanban-col transition-colors duration-150 ${isDropTarget ? "ring-2 ring-[var(--crm-accent)] bg-[var(--crm-accent-soft)]/40" : ""}`}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dragOverStage !== st.key) setDragOverStage(st.key);
                        }}
                        onDragLeave={() => {
                          if (dragOverStage === st.key) setDragOverStage(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverStage(null);
                          if (draggedDealId) {
                            void handleUpdateDealStage(draggedDealId, st.key);
                            setDraggedDealId(null);
                          }
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <strong style={{ fontSize: "12.5px", textTransform: "uppercase", letterSpacing: "0.05em" }}>{st.label}</strong>
                          <span className="crm-badge crm-badge-accent">{colDeals.length}</span>
                        </div>
                        <div style={{ fontSize: "12px", color: "var(--crm-muted)", fontVariantNumeric: "tabular-nums" }}>
                          ${colTotal.toLocaleString()}
                        </div>
                        {colDeals.map((d) => (
                          <div
                            key={d.id}
                            draggable
                            onDragStart={() => setDraggedDealId(d.id)}
                            onDragEnd={() => {
                              setDraggedDealId(null);
                              setDragOverStage(null);
                            }}
                            className="crm-kanban-card cursor-grab active:cursor-grabbing"
                          >
                            <div style={{ fontWeight: 600, fontSize: "13px" }}>{d.title}</div>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--crm-secondary)" }}>
                              <button
                                type="button"
                                onClick={() => openCustomerBrief(d.customerId)}
                                style={{ border: "none", background: "transparent", padding: 0, color: "var(--crm-accent-ink)", cursor: "pointer", fontSize: "12px", fontWeight: 500 }}
                              >
                                {d.customerName}
                              </button>
                              <strong style={{ fontVariantNumeric: "tabular-nums" }}>${d.amountUsd.toLocaleString()}</strong>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px", color: "var(--crm-muted)" }}>
                              <span style={{ fontFamily: "JetBrains Mono, monospace" }}>{d.id}</span>
                              <span>{d.probabilityPct ?? 50}% · {d.expectedCloseDate ?? "TBD"}</span>
                            </div>
                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                              {d.stage !== "closed_won" && (
                                <button type="button" onClick={() => void handleAdvanceDeal(d.id)} className="crm-btn-ghost" style={{ padding: "4px 8px", fontSize: "11px" }}>
                                  Advance →
                                </button>
                              )}
                              <button type="button" onClick={() => zentraRef.current?.openWithPrompt(`Advance deal ${d.id}`)} className="crm-btn-ghost" style={{ padding: "4px 8px", fontSize: "11px" }}>
                                Ask AI
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              ) : (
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
                  {visibleDeals.map((d) => (
                    <tr key={d.id}>
                      <td><strong>{d.title}</strong> <span style={{ color: "var(--crm-muted)", fontSize: "11px" }}>({d.id})</span></td>
                      <td>
                        <button
                          type="button"
                          onClick={() => openCustomerBrief(d.customerId)}
                          style={{ border: "none", background: "transparent", padding: 0, color: "var(--crm-accent-ink)", fontWeight: 500, fontSize: "13px", cursor: "pointer" }}
                        >
                          {d.customerName}
                        </button>
                      </td>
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
              )}
            </div>
          )}

          {route === "/tickets" && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "14px" }}>
                <h2 style={{ margin: 0, fontSize: "17px", color: "var(--crm-text)" }}>Customer Support Queue ({visibleTickets.length})</h2>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <input
                    type="search"
                    placeholder="Search tickets or accounts..."
                    value={ticketSearch}
                    onChange={(e) => setTicketSearch(e.target.value)}
                    className="crm-input"
                  />
                  <select
                    aria-label="Filter ticket status"
                    value={ticketStatusFilter}
                    onChange={(e) => setTicketStatusFilter(e.target.value as "all" | TicketRow["status"])}
                    className="crm-input"
                  >
                    <option value="all">All Statuses</option>
                    <option value="open">Open</option>
                    <option value="escalated">Escalated</option>
                    <option value="resolved">Resolved</option>
                  </select>
                  <select
                    aria-label="Filter ticket priority"
                    value={ticketPriorityFilter}
                    onChange={(e) => setTicketPriorityFilter(e.target.value as "all" | TicketRow["priority"])}
                    className="crm-input"
                  >
                    <option value="all">All Priorities</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>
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
                  {visibleTickets.map((t) => (
                    <tr key={t.id}>
                      <td><strong>{t.subject}</strong> <span style={{ color: "var(--crm-muted)", fontSize: "11px" }}>({t.id})</span></td>
                      <td>
                        <button
                          type="button"
                          onClick={() => openCustomerBrief(t.customerId)}
                          style={{ border: "none", background: "transparent", padding: 0, color: "var(--crm-accent-ink)", fontWeight: 500, fontSize: "13px", cursor: "pointer" }}
                        >
                          {t.customerName}
                        </button>
                      </td>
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
                          {t.status === "open" && (
                            <button type="button" onClick={() => void handleEscalateTicket(t.id)} className="crm-btn-ghost">
                              Escalate
                            </button>
                          )}
                          {t.status !== "resolved" && (
                            <button type="button" onClick={() => void handleResolveTicket(t.id)} className="crm-btn-ghost">
                              Resolve
                            </button>
                          )}
                          <button type="button" onClick={() => zentraRef.current?.openWithPrompt(t.status === "open" ? `Escalate ticket ${t.id} due to priority risk` : `Resolve ticket ${t.id}`)} className="crm-btn-ghost">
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

          {route === "/tasks" && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "14px" }}>
                <h2 style={{ margin: 0, fontSize: "17px", color: "var(--crm-text)" }}>Follow-Up Tasks ({visibleTasks.length})</h2>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    type="search"
                    placeholder="Search tasks or accounts..."
                    value={taskSearch}
                    onChange={(e) => setTaskSearch(e.target.value)}
                    className="crm-input"
                  />
                  {(["all", "open", "completed"] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setTaskStatusFilter(status)}
                      className={taskStatusFilter === status ? "crm-btn-primary" : "crm-btn-ghost"}
                      style={{ fontSize: "12px", padding: "5px 12px" }}
                    >
                      {status.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={(e) => void handleAddTask(e)} style={formPanelStyle}>
                <select
                  value={newTask.customerId}
                  onChange={(e) => setNewTask({ ...newTask, customerId: e.target.value })}
                  style={inputStyle}
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Follow-up action item..."
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                  style={{ ...inputStyle, flex: 1, minWidth: "200px" }}
                />
                <input
                  type="date"
                  required
                  aria-label="Due date"
                  value={newTask.dueDate}
                  onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                  style={inputStyle}
                />
                <select
                  value={newTask.priority}
                  onChange={(e) => setNewTask({ ...newTask, priority: e.target.value as "low" | "medium" | "high" })}
                  style={inputStyle}
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                </select>
                <input
                  placeholder="Linked ID (opt)"
                  value={newTask.linkedEntity}
                  onChange={(e) => setNewTask({ ...newTask, linkedEntity: e.target.value })}
                  style={{ ...inputStyle, width: "120px" }}
                />
                <button type="submit" className="crm-btn-primary">Add Task</button>
              </form>

              <div className="crm-table-wrap">
                <table className="crm-table">
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Customer</th>
                      <th>Due Date</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleTasks.map((tk) => (
                      <tr key={tk.id}>
                        <td>
                          <strong style={{ textDecoration: tk.status === "completed" ? "line-through" : "none", opacity: tk.status === "completed" ? 0.65 : 1 }}>
                            {tk.title}
                          </strong>
                          <div style={{ fontSize: "11px", color: "var(--crm-muted)", fontFamily: "JetBrains Mono, monospace" }}>
                            {tk.id}{tk.linkedEntity ? ` · ${tk.linkedEntity}` : ""}
                          </div>
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => openCustomerBrief(tk.customerId)}
                            style={{ border: "none", background: "transparent", padding: 0, color: "var(--crm-accent-ink)", fontWeight: 500, fontSize: "13px", cursor: "pointer" }}
                          >
                            {tk.customerName}
                          </button>
                        </td>
                        <td style={{ fontVariantNumeric: "tabular-nums" }}>{tk.dueDate}</td>
                        <td>
                          <span className={`crm-badge ${tk.priority === "high" ? "crm-badge-err" : tk.priority === "medium" ? "crm-badge-warn" : "crm-badge-accent"}`}>
                            {tk.priority.toUpperCase()}
                          </span>
                        </td>
                        <td>
                          <span className={`crm-badge ${tk.status === "completed" ? "crm-badge-ok" : "crm-badge-warn"}`}>
                            {tk.status.toUpperCase()}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                            <button type="button" onClick={() => void handleToggleTask(tk)} className="crm-btn-ghost">
                              {tk.status === "open" ? "Complete" : "Reopen"}
                            </button>
                            {tk.status === "open" && (
                              <button type="button" onClick={() => zentraRef.current?.openWithPrompt(`Complete task ${tk.id}`)} className="crm-btn-ghost">
                                Ask AI
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {route === "/quotes" && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "14px" }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "17px", color: "var(--crm-text)" }}>Quotes &amp; Proposals ({visibleQuotes.length})</h2>
                  <div style={{ fontSize: "12px", color: "var(--crm-muted)", marginTop: "2px" }}>
                    Total value: ${visibleQuotes.reduce((s, q) => s + q.totalUsd, 0).toLocaleString()}
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    type="search"
                    placeholder="Search quotes or accounts..."
                    value={quoteSearch}
                    onChange={(e) => setQuoteSearch(e.target.value)}
                    className="crm-input"
                  />
                  <select
                    aria-label="Filter quote status"
                    value={quoteStatusFilter}
                    onChange={(e) => setQuoteStatusFilter(e.target.value as "all" | QuoteRow["status"])}
                    className="crm-input"
                  >
                    <option value="all">All Statuses</option>
                    <option value="draft">Draft</option>
                    <option value="sent">Sent</option>
                    <option value="accepted">Accepted</option>
                    <option value="converted">Converted</option>
                  </select>
                </div>
              </div>

              <form onSubmit={(e) => void handleAddQuote(e)} style={formPanelStyle}>
                <select
                  value={newQuote.customerId}
                  onChange={(e) => setNewQuote({ ...newQuote, customerId: e.target.value })}
                  style={inputStyle}
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Quote title (e.g. FY27 Enterprise Pack)"
                  value={newQuote.title}
                  onChange={(e) => setNewQuote({ ...newQuote, title: e.target.value })}
                  style={{ ...inputStyle, flex: 1, minWidth: "200px" }}
                />
                <input
                  type="number"
                  required
                  min={100}
                  aria-label="Subtotal USD"
                  value={newQuote.amountUsd}
                  onChange={(e) => setNewQuote({ ...newQuote, amountUsd: e.target.value })}
                  style={{ ...inputStyle, width: "110px" }}
                />
                <input
                  type="number"
                  min={0}
                  max={50}
                  aria-label="Discount percent"
                  placeholder="Disc %"
                  value={newQuote.discountPct}
                  onChange={(e) => setNewQuote({ ...newQuote, discountPct: e.target.value })}
                  style={{ ...inputStyle, width: "86px" }}
                />
                <input
                  type="date"
                  required
                  aria-label="Valid until"
                  value={newQuote.validUntil}
                  onChange={(e) => setNewQuote({ ...newQuote, validUntil: e.target.value })}
                  style={inputStyle}
                />
                <button type="submit" className="crm-btn-primary">
                  Create Quote (${Math.round((Number(newQuote.amountUsd) || 0) * (1 - Math.min(50, Math.max(0, Number(newQuote.discountPct) || 0)) / 100)).toLocaleString()})
                </button>
              </form>

              <div className="crm-table-wrap">
                <table className="crm-table">
                  <thead>
                    <tr>
                      <th>Quote</th>
                      <th>Customer</th>
                      <th>Subtotal / Disc</th>
                      <th>Net Total</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleQuotes.map((qItem) => (
                      <tr key={qItem.id}>
                        <td>
                          <strong>{qItem.title}</strong>
                          <div style={{ fontSize: "11px", color: "var(--crm-muted)", fontFamily: "JetBrains Mono, monospace" }}>
                            {qItem.id} · Valid {qItem.validUntil}{qItem.convertedInvoiceId ? ` → ${qItem.convertedInvoiceId}` : ""}
                          </div>
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => openCustomerBrief(qItem.customerId)}
                            style={{ border: "none", background: "transparent", padding: 0, color: "var(--crm-accent-ink)", fontWeight: 500, fontSize: "13px", cursor: "pointer" }}
                          >
                            {qItem.customerName}
                          </button>
                        </td>
                        <td style={{ fontVariantNumeric: "tabular-nums", fontSize: "12px", color: "var(--crm-secondary)" }}>
                          ${qItem.amountUsd.toLocaleString()} ({qItem.discountPct}% off)
                        </td>
                        <td style={{ fontVariantNumeric: "tabular-nums" }}>
                          <strong>${qItem.totalUsd.toLocaleString()}</strong>
                        </td>
                        <td>
                          <span className={`crm-badge ${qItem.status === "converted" || qItem.status === "accepted" ? "crm-badge-ok" : qItem.status === "sent" ? "crm-badge-warn" : "crm-badge-accent"}`}>
                            {qItem.status.toUpperCase()}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                            {qItem.status === "draft" && (
                              <button type="button" onClick={() => void handleQuoteAction(qItem.id, "send")} className="crm-btn-ghost">
                                Send Quote
                              </button>
                            )}
                            {qItem.status === "sent" && (
                              <button type="button" onClick={() => void handleQuoteAction(qItem.id, "accept")} className="crm-btn-ghost">
                                Mark Accepted
                              </button>
                            )}
                            {qItem.status !== "converted" && (
                              <button type="button" onClick={() => void handleQuoteAction(qItem.id, "convert-invoice")} className="crm-btn-ghost">
                                Convert to Invoice
                              </button>
                            )}
                            {qItem.status !== "converted" && (
                              <button type="button" onClick={() => zentraRef.current?.openWithPrompt(`Convert quote ${qItem.id} to invoice`)} className="crm-btn-ghost">
                                Ask AI
                              </button>
                            )}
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

          <footer
            style={{
              marginTop: "32px",
              paddingTop: "16px",
              borderTop: "1px solid var(--crm-border)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "10px",
              fontSize: "12px",
              color: "var(--crm-muted)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <strong style={{ color: "var(--crm-text)", fontWeight: 600 }}>Acme CRM</strong>
              <span>·</span>
              <span>Powered by ZENTRA (Swizzle Innovations)</span>
              <span>·</span>
              <span>Active Role: {persona === "admin" ? "Admin (Full Access)" : "Sales Rep (Standard Access)"}</span>
            </div>
            <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
              <a href={studioUrl} target="_blank" rel="noreferrer" style={{ color: "var(--crm-accent-ink)", textDecoration: "none" }}>
                Admin Studio
              </a>
              <a href={`${marketingUrl}/privacy`} target="_blank" rel="noreferrer" style={{ color: "var(--crm-secondary)", textDecoration: "none" }}>
                Privacy
              </a>
              <a href={`${marketingUrl}/terms`} target="_blank" rel="noreferrer" style={{ color: "var(--crm-secondary)", textDecoration: "none" }}>
                Terms
              </a>
              <a href={`${marketingUrl}#contact`} target="_blank" rel="noreferrer" style={{ color: "var(--crm-secondary)", textDecoration: "none" }}>
                Contact
              </a>
            </div>
          </footer>
        </div>
      </div>

      {selectedCustomerId && (
        <div
          className="crm-drawer-backdrop animate-backdrop-in"
          role="dialog"
          aria-modal="true"
          aria-label="Customer 360 Account Brief"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeCustomerBrief();
          }}
        >
          <div className="crm-drawer animate-drawer-in">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
              <div>
                <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--crm-accent-ink)" }}>
                  Customer 360° Account Brief
                </div>
                <h2 style={{ margin: "4px 0 4px", fontSize: "20px" }}>
                  {accountBrief?.customer.name ?? "Loading account..."}
                </h2>
                {accountBrief && (
                  <div style={{ fontSize: "12.5px", color: "var(--crm-muted)" }}>
                    {accountBrief.customer.id} · {accountBrief.customer.tier} · {accountBrief.customer.billingCity} · {accountBrief.customer.phone}
                  </div>
                )}
              </div>
              <button type="button" onClick={closeCustomerBrief} className="crm-btn-ghost">
                Close
              </button>
            </div>

            {accountBrief && (
              <>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <span className={`crm-badge ${accountBrief.health === "at_risk" ? "crm-badge-err" : accountBrief.health === "attention" ? "crm-badge-warn" : "crm-badge-ok"}`}>
                    Health: {accountBrief.health.replace("_", " ").toUpperCase()}
                  </span>
                  <span className="crm-badge crm-badge-accent">
                    Overdue: ${accountBrief.overdueTotalUsd.toLocaleString()}
                  </span>
                  <span className="crm-badge crm-badge-accent">
                    Open Pipeline: ${accountBrief.openPipelineUsd.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    className="crm-btn-primary"
                    style={{ padding: "5px 11px", fontSize: "12px", marginLeft: "auto" }}
                    onClick={() =>
                      zentraRef.current?.openWithPrompt(
                        `Give me an account brief for ${accountBrief.customer.name}`,
                        true,
                      )
                    }
                  >
                    Ask AI: Brief
                  </button>
                </div>

                <div>
                  <h3 style={{ margin: "0 0 8px", fontSize: "13.5px" }}>Account Notes ({accountBrief.notes.length})</h3>
                  <form onSubmit={(e) => void handleAddAccountNote(e)} style={{ display: "flex", gap: "8px", marginBottom: "10px" }}>
                    <input
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Add account note (requires Admin write)..."
                      className="crm-input"
                      style={{ flex: 1 }}
                    />
                    <button type="submit" className="crm-btn-primary" style={{ padding: "6px 12px", fontSize: "12px" }}>
                      Save Note
                    </button>
                  </form>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {accountBrief.notes.map((n) => (
                      <div key={n.id} style={{ padding: "9px 11px", borderRadius: "9px", background: "var(--crm-elevated)", border: "1px solid var(--crm-border)", fontSize: "12.5px" }}>
                        <div>{n.text}</div>
                        <div style={{ fontSize: "11px", color: "var(--crm-muted)", marginTop: "4px" }}>
                          {n.author} · {new Date(n.timestamp).toLocaleString()}
                        </div>
                      </div>
                    ))}
                    {accountBrief.notes.length === 0 && (
                      <div style={{ fontSize: "12px", color: "var(--crm-muted)" }}>No notes recorded for this customer yet.</div>
                    )}
                  </div>
                </div>

                <div>
                  <h3 style={{ margin: "0 0 8px", fontSize: "13.5px" }}>Linked Deals ({accountBrief.deals.length})</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {accountBrief.deals.map((d) => (
                      <div key={d.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", borderRadius: "9px", background: "var(--crm-elevated)", border: "1px solid var(--crm-border)", fontSize: "12.5px" }}>
                        <div>
                          <strong>{d.title}</strong> ({d.id}) · <span style={{ textTransform: "uppercase", fontSize: "11px" }}>{d.stage.replace("_", " ")}</span>
                        </div>
                        <strong>${d.amountUsd.toLocaleString()}</strong>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 style={{ margin: "0 0 8px", fontSize: "13.5px" }}>Linked Invoices ({accountBrief.invoices.length})</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {accountBrief.invoices.map((inv) => (
                      <div key={inv.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", borderRadius: "9px", background: "var(--crm-elevated)", border: "1px solid var(--crm-border)", fontSize: "12.5px" }}>
                        <div>
                          <strong>{inv.id}</strong> · {inv.status.toUpperCase()}{inv.daysOverdue > 0 ? ` (${inv.daysOverdue}d)` : ""}
                        </div>
                        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                          <strong>${inv.amountUsd.toLocaleString()}</strong>
                          {inv.status !== "paid" && (
                            <button type="button" onClick={() => void handleSendReminder(inv.id)} className="crm-btn-ghost" style={{ padding: "3px 8px", fontSize: "11px" }}>
                              Remind
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 style={{ margin: "0 0 8px", fontSize: "13.5px" }}>Linked Support Tickets ({accountBrief.tickets.length})</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {accountBrief.tickets.map((t) => (
                      <div key={t.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", padding: "8px 10px", borderRadius: "9px", background: "var(--crm-elevated)", border: "1px solid var(--crm-border)", fontSize: "12.5px" }}>
                        <div>
                          <strong>{t.id}</strong>: {t.subject}
                        </div>
                        <span className={`crm-badge ${t.status === "resolved" ? "crm-badge-ok" : t.status === "escalated" ? "crm-badge-err" : "crm-badge-warn"}`}>
                          {t.status.toUpperCase()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 style={{ margin: "0 0 8px", fontSize: "13.5px" }}>Linked Follow-Up Tasks ({accountBrief.tasks.length})</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {accountBrief.tasks.map((tk) => (
                      <div key={tk.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", padding: "8px 10px", borderRadius: "9px", background: "var(--crm-elevated)", border: "1px solid var(--crm-border)", fontSize: "12.5px" }}>
                        <div>
                          <strong>{tk.id}</strong>: {tk.title} <span style={{ color: "var(--crm-muted)" }}>({tk.dueDate})</span>
                        </div>
                        <span className={`crm-badge ${tk.status === "completed" ? "crm-badge-ok" : "crm-badge-warn"}`}>
                          {tk.status.toUpperCase()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 style={{ margin: "0 0 8px", fontSize: "13.5px" }}>Linked Quotes ({accountBrief.quotes.length})</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {accountBrief.quotes.map((qItem) => (
                      <div key={qItem.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", padding: "8px 10px", borderRadius: "9px", background: "var(--crm-elevated)", border: "1px solid var(--crm-border)", fontSize: "12.5px" }}>
                        <div>
                          <strong>{qItem.id}</strong>: {qItem.title}
                        </div>
                        <div className="flex items-center gap-2">
                          <strong>${qItem.totalUsd.toLocaleString()}</strong>
                          <span className="crm-badge crm-badge-accent">{qItem.status.toUpperCase()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {commandOpen && (
        <div
          className="fixed inset-0 z-70 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-20 px-4 animate-backdrop-in"
          role="dialog"
          aria-modal="true"
          aria-label="CRM Command Palette"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCommandOpen(false);
          }}
        >
          <div className="w-full max-w-xl rounded-2xl bg-[var(--crm-card)] border border-[var(--crm-border-strong)] shadow-2xl overflow-hidden animate-scale-in">
            <div className="p-3 border-b border-[var(--crm-border)] flex items-center gap-2">
              <input
                autoFocus
                type="search"
                aria-label="Command palette search"
                placeholder="Jump to customer, deal, invoice, quote, task, or route..."
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                className="crm-input w-full"
              />
              <button type="button" onClick={() => setCommandOpen(false)} className="crm-btn-ghost">
                Esc
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto p-3 flex flex-col gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--crm-muted)] mb-1.5">
                  Navigation
                </div>
                <div className="flex flex-col gap-1">
                  {commandRoutes
                    .filter((r) => !commandNeedle || r.label.toLowerCase().includes(commandNeedle))
                    .map((r) => (
                      <button
                        key={r.route}
                        type="button"
                        onClick={() => {
                          navigate(r.route);
                          setCommandOpen(false);
                          setCommandQuery("");
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-[13px] hover:bg-[var(--crm-elevated)] transition-colors flex justify-between items-center cursor-pointer border-0 bg-transparent text-[var(--crm-text)]"
                      >
                        <span>{r.label}</span>
                        <span className="text-[11px] font-mono text-[var(--crm-muted)]">{r.route}</span>
                      </button>
                    ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--crm-muted)] mb-1.5">
                  Customers (Open 360° Brief)
                </div>
                <div className="flex flex-col gap-1">
                  {customers
                    .filter(
                      (c) =>
                        !commandNeedle ||
                        c.name.toLowerCase().includes(commandNeedle) ||
                        c.billingCity.toLowerCase().includes(commandNeedle) ||
                        c.id.toLowerCase().includes(commandNeedle),
                    )
                    .slice(0, 5)
                    .map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          openCustomerBrief(c.id);
                          setCommandOpen(false);
                          setCommandQuery("");
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-[13px] hover:bg-[var(--crm-elevated)] transition-colors flex justify-between items-center cursor-pointer border-0 bg-transparent text-[var(--crm-text)]"
                      >
                        <span>{c.name}</span>
                        <span className="text-[11px] text-[var(--crm-muted)]">{c.tier} · {c.billingCity}</span>
                      </button>
                    ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--crm-muted)] mb-1.5">
                  Quick AI Actions
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {[
                    "Show CRM revenue forecast",
                    "Show CRM executive summary",
                    "Show open follow-up tasks",
                    "Show accepted quotes",
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="crm-btn-ghost"
                      onClick={() => {
                        setCommandOpen(false);
                        setCommandQuery("");
                        zentraRef.current?.openWithPrompt(prompt, true);
                      }}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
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
