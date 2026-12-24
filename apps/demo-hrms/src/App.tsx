import { useCallback, useEffect, useRef, useState } from "react";
import { Zentra, type ZentraClient } from "@zentra/sdk";
import { HRMS_MODULES } from "./hrms-manifest.js";
import { SettingsMenu } from "./SettingsMenu.js";
import "./styles.css";

type HrmsRoute = "/" | "/attendance" | "/leave" | "/directory" | "/expenses";
type ThemeMode = "light" | "dark" | "system";

interface AttendanceRow {
  employeeId: string;
  employeeName: string;
  month: string;
  daysPresent: number;
  daysAbsent: number;
}

interface LeaveRow {
  id: string;
  employeeId: string;
  employeeName: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  approvedBy?: string;
  reviewNote?: string;
}

interface DirectoryRow {
  id: string;
  name: string;
  title: string;
  department: string;
  location: string;
  ptoRemainingDays: number;
}

interface ExpenseRow {
  id: string;
  employeeId: string;
  employeeName: string;
  category: "Travel" | "Software" | "Meals" | "Equipment";
  amountUsd: number;
  description: string;
  status: "pending" | "approved" | "rejected";
  approvedBy?: string;
}

const PERSONA_PERMS: Record<"employee" | "manager", string[]> = {
  employee: ["attendance.read", "leave.submit", "expense.submit"],
  manager: ["attendance.read", "leave.submit", "leave.approve", "expense.submit", "expense.approve"],
};

export function App() {
  const [route, setRoute] = useState<HrmsRoute>(() => {
    const path = window.location.pathname;
    if (path === "/attendance" || path === "/leave" || path === "/directory" || path === "/expenses") {
      return path;
    }
    return "/";
  });
  const [persona, setPersona] = useState<"employee" | "manager">("employee");
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRow[]>([]);
  const [directory, setDirectory] = useState<DirectoryRow[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [directorySearch, setDirectorySearch] = useState("");
  const [newLeave, setNewLeave] = useState({ startDate: "2026-12-24", endDate: "2026-12-26", reason: "" });
  const [newExpense, setNewExpense] = useState({ category: "Travel" as ExpenseRow["category"], amountUsd: "180", description: "" });
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);
  const [editingEmpDraft, setEditingEmpDraft] = useState({ department: "", location: "", ptoRemainingDays: "12" });
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const [editingExpAmount, setEditingExpAmount] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>("light");
  const zentraRef = useRef<ZentraClient | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zentra:hrms:theme");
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
      window.localStorage.setItem("zentra:hrms:theme", themeMode);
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
      const [attRes, leaveRes, dirRes, expRes] = await Promise.all([
        fetch("/api/attendance", { headers }),
        fetch("/api/leave", { headers }),
        fetch("/api/directory", { headers }),
        fetch("/api/expenses", { headers }),
      ]);
      if (attRes.ok) {
        const data = (await attRes.json()) as { records: AttendanceRow[] };
        setAttendance(data.records);
      }
      if (leaveRes.ok) {
        const data = (await leaveRes.json()) as { leaveRequests: LeaveRow[] };
        setLeaveRequests(data.leaveRequests);
      }
      if (dirRes.ok) {
        const data = (await dirRes.json()) as { employees: DirectoryRow[] };
        setDirectory(data.employees);
      }
      if (expRes.ok) {
        const data = (await expRes.json()) as { expenses: ExpenseRow[] };
        setExpenses(data.expenses);
      }
    } catch {
      // Ignore startup fetch errors
    }
  }, [persona]);

  const navigate = (nextRoute: HrmsRoute) => {
    window.history.pushState({}, "", nextRoute);
    setRoute(nextRoute);
    zentraRef.current?.setPageContext({ routePath: nextRoute });
  };

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const lanHost = typeof window !== "undefined" ? window.location.hostname : "localhost";
  const marketingUrl = import.meta.env.VITE_ZENTRA_MARKETING_URL ?? `http://${lanHost}:3200`;
  const studioUrl = import.meta.env.VITE_ZENTRA_STUDIO_URL ?? `http://${lanHost}:3100`;

  useEffect(() => {
    const client = Zentra.init({
      appKey: "acme-hrms",
      environment: "development",
      publicKey: import.meta.env.VITE_ZENTRA_PUBLIC_KEY ?? "pk_dev_acme_hrms_demo",
      apiBaseUrl: import.meta.env.VITE_ZENTRA_API_URL ?? `http://${lanHost}:4100`,
      title: "Acme HRMS Assistant",
      welcomeMessage:
        "Ask where HR tools live, view your personal attendance, submit leave, or approve team requests.",
      suggestedPrompts: [
        "Where is attendance?",
        "Show my attendance",
        "Show pending leave requests",
        "Find employees in Engineering",
        "Submit leave for holiday",
        "Submit expense $180 for client travel",
        "Approve leave request lr-1",
        "Approve expense exp-2",
        "Reject leave request lr-2",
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
          throw new Error("Failed to fetch HRMS session assertion");
        }
        const data = (await res.json()) as { hostAssertion: string };
        return data.hostAssertion;
      },
    });

    client.registerApplication({
      name: "Acme HRMS",
      version: "1.0.0",
      description: "Employee attendance and leave management portal",
    });

    for (const mod of HRMS_MODULES) {
      client.registerModule(mod);
    }

    client
      .registerNavigation({ routeKey: "attendance-overview", open: () => navigate("/attendance") })
      .registerNavigation({ routeKey: "leave-requests", open: () => navigate("/leave") })
      .registerNavigation({ routeKey: "directory-list", open: () => navigate("/directory") })
      .registerNavigation({ routeKey: "expense-list", open: () => navigate("/expenses") })
      .setPageContext({ routePath: route });

    client.mountWidget();
    zentraRef.current = client;

    return () => {
      client.unmountWidget();
      zentraRef.current = null;
    };
  }, [persona, loadData]);

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/leave", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify(newLeave),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Failed to submit leave");
      return;
    }
    setNewLeave({ ...newLeave, reason: "" });
    setFeedback("Leave request submitted.");
    await loadData();
  };

  const handleApproveLeave = async (leaveId: string) => {
    setFeedback(null);
    const res = await fetch(`/api/leave/${leaveId}/approve`, {
      method: "POST",
      headers: { "x-demo-persona": persona },
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setFeedback(`Leave request ${leaveId} approved.`);
    await loadData();
  };

  const handleRejectLeave = async (leaveId: string) => {
    setFeedback(null);
    const res = await fetch(`/api/leave/${leaveId}/reject`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify({ note: "Coverage adjustment needed" }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setFeedback(`Leave request ${leaveId} rejected.`);
    await loadData();
  };

  const handleClockIn = async () => {
    setFeedback(null);
    const res = await fetch("/api/attendance/check-in", {
      method: "POST",
      headers: { "x-demo-persona": persona },
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Failed to clock in");
      return;
    }
    setFeedback("Checked in for today! Attendance updated.");
    await loadData();
  };

  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify({
        category: newExpense.category,
        amountUsd: Number(newExpense.amountUsd) || 50,
        description: newExpense.description,
      }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Failed to submit expense");
      return;
    }
    setNewExpense({ ...newExpense, description: "" });
    setFeedback("Expense claim submitted.");
    await loadData();
  };

  const handleApproveExpense = async (expenseId: string) => {
    setFeedback(null);
    const res = await fetch(`/api/expenses/${expenseId}/approve`, {
      method: "POST",
      headers: { "x-demo-persona": persona },
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setFeedback(`Expense ${expenseId} approved.`);
    await loadData();
  };

  const handleSaveEmployeeEdit = async (empId: string) => {
    setFeedback(null);
    const res = await fetch(`/api/directory/${empId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify({
        department: editingEmpDraft.department,
        location: editingEmpDraft.location,
        ptoRemainingDays: Number(editingEmpDraft.ptoRemainingDays) || 10,
      }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Manager role required to update employee records");
      return;
    }
    setEditingEmpId(null);
    setFeedback(`Updated employee ${empId}.`);
    await loadData();
  };

  const handleSaveExpenseEdit = async (expId: string) => {
    setFeedback(null);
    const res = await fetch(`/api/expenses/${expId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify({ amountUsd: Number(editingExpAmount) || 50 }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Failed to update expense");
      return;
    }
    setEditingExpId(null);
    setFeedback(`Updated expense ${expId}.`);
    await loadData();
  };

  const handleRejectExpense = async (expId: string) => {
    setFeedback(null);
    const res = await fetch(`/api/expenses/${expId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-demo-persona": persona },
      body: JSON.stringify({ status: "rejected" }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error ?? "Permission denied");
      return;
    }
    setFeedback(`Expense ${expId} rejected.`);
    await loadData();
  };

  const handleSeedMock = async () => {
    setFeedback(null);
    const res = await fetch("/api/mock/seed", { method: "POST" });
    if (res.ok) {
      setFeedback("Generated fresh mock employee, leave & expense data.");
      await loadData();
    }
  };

  const handleResetMock = async () => {
    setFeedback(null);
    const res = await fetch("/api/mock/reset", { method: "POST" });
    if (res.ok) {
      setFeedback("Reset HRMS dataset to baseline mock records.");
      await loadData();
    }
  };

  const latestAttendance = attendance[0];
  const pendingLeaveCount = leaveRequests.filter((l) => l.status === "pending").length;
  const selfProfile = directory.find((d) => d.id === (persona === "manager" ? "mgr-1" : "emp-101"));
  const visibleDirectory = directory.filter(
    (d) =>
      d.name.toLowerCase().includes(directorySearch.toLowerCase()) ||
      d.department.toLowerCase().includes(directorySearch.toLowerCase()) ||
      d.location.toLowerCase().includes(directorySearch.toLowerCase()),
  );
  const perms = PERSONA_PERMS[persona];

  return (
    <div className="hrms-shell">
      <div className="hrms-mobile-bar">
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <img src="/favicon.svg" alt="" width={26} height={26} style={{ borderRadius: "7px", display: "block" }} />
          <span style={{ fontWeight: 600, fontSize: "14px", color: "var(--hrms-text)" }}>Acme HRMS</span>
        </div>
        <button type="button" className="hrms-btn-ghost" onClick={() => setMobileNavOpen((v) => !v)}>
          {mobileNavOpen ? "Close Menu" : "Menu"}
        </button>
      </div>

      <aside className={`hrms-sidebar ${mobileNavOpen ? "open" : ""}`}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "4px 6px 14px", borderBottom: "1px solid var(--hrms-border)" }}>
          <img src="/favicon.svg" alt="ZENTRA" width={30} height={30} style={{ borderRadius: "8px", display: "block", flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 600, fontSize: "14px", color: "var(--hrms-text)", letterSpacing: "-0.02em" }}>Acme HRMS</div>
            <div style={{ fontSize: "11px", color: "var(--hrms-muted)" }}>Powered by ZENTRA</div>
          </div>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
          {([
            ["/", "Overview"],
            ["/attendance", "My Attendance"],
            ["/leave", "Leave Requests"],
            ["/directory", "Team Directory"],
            ["/expenses", "Expense Claims"],
          ] as Array<[HrmsRoute, string]>).map(([path, label]) => (
            <button
              key={path}
              type="button"
              onClick={() => {
                navigate(path);
                setMobileNavOpen(false);
              }}
              className={`hrms-nav-btn ${route === path ? "active" : ""}`}
            >
              <span style={{ width: "6px", height: "6px", borderRadius: "9999px", background: route === path ? "var(--hrms-accent)" : "var(--hrms-border-strong)" }} />
              {label}
            </button>
          ))}
        </nav>

        <div style={{ marginTop: "auto", padding: "12px", borderRadius: "12px", background: "var(--hrms-elevated)", border: "1px solid var(--hrms-border)", fontSize: "12px" }}>
          <div style={{ color: "var(--hrms-muted)", fontSize: "11px", fontWeight: 600, marginBottom: "6px" }}>Granted Permissions</div>
          <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
            {perms.map((p) => (
              <span key={p} style={{ fontSize: "10.5px", padding: "2px 8px", borderRadius: "9999px", background: "var(--hrms-accent-soft)", color: "var(--hrms-accent-ink)", border: "1px solid var(--hrms-accent-border)", fontFamily: "JetBrains Mono, monospace" }}>
                {p}
              </span>
            ))}
          </div>
        </div>
      </aside>

      <div className="hrms-main-wrap">
        <header className="hrms-topbar">
          <div>
            <div style={{ fontSize: "11px", color: "var(--hrms-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em" }}>Acme Corp / People Workspace</div>
            <div style={{ fontSize: "18px", fontWeight: 600, color: "var(--hrms-text)", letterSpacing: "-0.02em" }}>
              {route === "/"
                ? "People Overview"
                : route === "/attendance"
                  ? "My Attendance"
                  : route === "/leave"
                    ? "Leave Management"
                    : route === "/directory"
                      ? "Team Directory"
                      : "Expense Claims"}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <SettingsMenu
              themeMode={themeMode}
              onThemeMode={setThemeMode}
              privacyHref={`${marketingUrl}/privacy`}
              termsHref={`${marketingUrl}/terms`}
            />

            <label style={{ fontSize: "13px", color: "var(--hrms-secondary)", fontWeight: 500, display: "flex", alignItems: "center", gap: "8px" }}>
              Role:{" "}
              <select
                value={persona}
                onChange={(e) => setPersona(e.target.value as "employee" | "manager")}
                className="hrms-input"
                style={{ padding: "6px 10px" }}
              >
                <option value="employee">Employee (Maya Patel · emp-101)</option>
                <option value="manager">Manager (Elena Vance · mgr-1)</option>
              </select>
            </label>
          </div>
        </header>

        <div className="hrms-content">
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-5">
            <div className="hrms-card hrms-card-interactive animate-fade-up">
              <div style={kpiLabel}>Days Present ({latestAttendance?.month ?? "2026-12"})</div>
              <div style={kpiValue}>{latestAttendance?.daysPresent ?? 0}</div>
            </div>
            <div className="hrms-card hrms-card-interactive animate-fade-up [animation-delay:40ms]">
              <div style={kpiLabel}>Days Absent</div>
              <div style={kpiValue}>{latestAttendance?.daysAbsent ?? 0}</div>
            </div>
            <div className="hrms-card hrms-card-interactive animate-fade-up [animation-delay:80ms]">
              <div style={kpiLabel}>Pending Leave Requests</div>
              <div style={{ ...kpiValue, color: "var(--hrms-warn-text)" }}>{pendingLeaveCount}</div>
            </div>
            <div className="hrms-card hrms-card-interactive animate-fade-up [animation-delay:120ms]">
              <div style={kpiLabel}>PTO Balance</div>
              <div style={{ ...kpiValue, color: "var(--hrms-accent-ink)" }}>{selfProfile?.ptoRemainingDays ?? 12}d</div>
            </div>
            <div className="hrms-card hrms-card-interactive animate-fade-up [animation-delay:160ms]">
              <div style={kpiLabel} className="flex items-center gap-1.5">
                <span className="inline-block size-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                Access Scope
              </div>
              <div style={{ ...kpiValue, fontSize: "17px" }}>{persona === "manager" ? "Team Manager" : "Self-Service"}</div>
            </div>
          </section>

          {feedback && (
            <div className="animate-scale-in mb-4 px-3.5 py-2.5 rounded-[10px] bg-[var(--hrms-accent-soft)] border border-[var(--hrms-accent-border)] text-[var(--hrms-accent-ink)] text-[13px] font-medium flex justify-between items-center">
              <span>{feedback}</span>
              <button type="button" onClick={() => setFeedback(null)} style={{ background: "transparent", border: "none", color: "inherit", cursor: "pointer", fontSize: "15px" }}>×</button>
            </div>
          )}

          <main key={route} data-testid="hrms-view" className="hrms-card animate-fade-up" style={{ padding: "22px" }}>
            {route === "/" && (
              <div>
                <h2 style={{ marginTop: 0, fontSize: "17px", color: "var(--hrms-text)", letterSpacing: "-0.015em" }}>Welcome to Acme HRMS</h2>
                <p style={{ color: "var(--hrms-secondary)", fontSize: "14px", lineHeight: 1.6 }}>
                  Open the <strong style={{ color: "var(--hrms-accent-ink)" }}>ZENTRA</strong> assistant to try personalized lookups and role-based approvals:
                </p>
                <ul style={{ fontSize: "13.5px", lineHeight: 1.85, color: "var(--hrms-secondary)" }}>
                  <li><strong>Navigation:</strong> <code>&quot;Where is attendance?&quot;</code> or <code>&quot;Open team directory&quot;</code></li>
                  <li><strong>Personal Lookup:</strong> <code>&quot;Show my attendance&quot;</code> or <code>&quot;Find employees in Engineering&quot;</code></li>
                  <li><strong>Self-Service Action:</strong> <code>&quot;Submit leave for holiday&quot;</code> or <code>&quot;Submit expense $180 for client travel&quot;</code></li>
                  <li><strong>Manager Approval:</strong> <code>&quot;Approve leave request lr-1&quot;</code> or <code>&quot;Reject leave request lr-2&quot;</code> (requires Manager role &amp; confirmation)</li>
                </ul>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "14px" }}>
                  <button type="button" onClick={() => void handleSeedMock()} className="hrms-btn-primary">
                    + Generate Mock Data Batch
                  </button>
                  <button type="button" onClick={() => void handleResetMock()} className="hrms-btn-ghost">
                    Reset Baseline Dataset
                  </button>
                  <button type="button" onClick={() => zentraRef.current?.openWithPrompt("Show pending leave requests", true)} className="hrms-btn-ghost">
                    Ask ZENTRA: Pending Leave
                  </button>
                </div>

                <h3 style={{ marginTop: "22px", marginBottom: "10px", fontSize: "14px", color: "var(--hrms-text)" }}>Upcoming Company Holidays</h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "10px", fontSize: "13px" }}>
                  <div style={{ padding: "12px 14px", borderRadius: "10px", background: "var(--hrms-elevated)", border: "1px solid var(--hrms-border)" }}>
                    <strong>2026-12-25 · Winter Holiday</strong>
                    <div style={{ color: "var(--hrms-muted)", fontSize: "12px", marginTop: "2px" }}>Global Paid Holiday</div>
                  </div>
                  <div style={{ padding: "12px 14px", borderRadius: "10px", background: "var(--hrms-elevated)", border: "1px solid var(--hrms-border)" }}>
                    <strong>2027-01-01 · New Year&apos;s Day</strong>
                    <div style={{ color: "var(--hrms-muted)", fontSize: "12px", marginTop: "2px" }}>Global Paid Holiday</div>
                  </div>
                </div>
              </div>
            )}

          {route === "/attendance" && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "14px", flexWrap: "wrap" }}>
                <h2 style={{ margin: 0, fontSize: "17px", color: "var(--hrms-text)" }}>My Attendance</h2>
                <button type="button" onClick={() => void handleClockIn()} className="hrms-btn-primary">
                  Clock In Today
                </button>
              </div>
              <div className="hrms-table-wrap">
              <table className="hrms-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Month</th>
                    <th>Days Present</th>
                    <th>Days Absent</th>
                  </tr>
                </thead>
                <tbody>
                  {attendance.map((rec) => (
                    <tr key={`${rec.employeeId}-${rec.month}`}>
                      <td><strong>{rec.employeeName}</strong> <span style={{ color: "var(--hrms-muted)", fontSize: "11px" }}>({rec.employeeId})</span></td>
                      <td>{rec.month}</td>
                      <td style={{ fontVariantNumeric: "tabular-nums" }}>{rec.daysPresent}</td>
                      <td style={{ fontVariantNumeric: "tabular-nums" }}>{rec.daysAbsent}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}

          {route === "/leave" && (
            <div>
              <h2 style={{ marginTop: 0, fontSize: "17px", color: "var(--hrms-text)" }}>Leave Management</h2>

              <form onSubmit={(e) => void handleSubmitLeave(e)} style={formPanelStyle}>
                <input
                  type="date"
                  required
                  value={newLeave.startDate}
                  onChange={(e) => setNewLeave({ ...newLeave, startDate: e.target.value })}
                  style={inputStyle}
                />
                <input
                  type="date"
                  required
                  value={newLeave.endDate}
                  onChange={(e) => setNewLeave({ ...newLeave, endDate: e.target.value })}
                  style={inputStyle}
                />
                <input
                  required
                  placeholder="Reason (e.g. Family trip)"
                  value={newLeave.reason}
                  onChange={(e) => setNewLeave({ ...newLeave, reason: e.target.value })}
                  style={{ ...inputStyle, flex: 1, minWidth: "180px" }}
                />
                <button type="submit" className="hrms-btn-primary">Submit Leave</button>
              </form>

              <div className="hrms-table-wrap">
              <table className="hrms-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Employee</th>
                    <th>Dates</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {leaveRequests.map((lr) => (
                    <tr key={lr.id}>
                      <td><code>{lr.id}</code></td>
                      <td>{lr.employeeName}</td>
                      <td>{lr.startDate} → {lr.endDate}</td>
                      <td>{lr.reason}</td>
                      <td>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              padding: "3px 9px",
                              borderRadius: "9999px",
                              background: lr.status === "approved" ? "var(--hrms-ok-bg)" : lr.status === "rejected" ? "var(--hrms-err-bg)" : "var(--hrms-warn-bg)",
                              color: lr.status === "approved" ? "var(--hrms-ok-text)" : lr.status === "rejected" ? "var(--hrms-err-text)" : "var(--hrms-warn-text)",
                              border: lr.status === "approved" ? "1px solid var(--hrms-ok-border)" : lr.status === "rejected" ? "1px solid var(--hrms-err-border)" : "1px solid var(--hrms-warn-border)",
                            }}
                          >
                            {lr.status.toUpperCase()}
                          </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          {lr.status === "pending" && (
                            <>
                              <button type="button" onClick={() => void handleApproveLeave(lr.id)} className="hrms-btn-ghost">
                                Approve
                              </button>
                              <button type="button" onClick={() => void handleRejectLeave(lr.id)} className="hrms-btn-ghost">
                                Reject
                              </button>
                            </>
                          )}
                          <button type="button" onClick={() => zentraRef.current?.openWithPrompt(`Approve leave request ${lr.id}`)} className="hrms-btn-ghost">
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

          {route === "/directory" && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "16px", flexWrap: "wrap" }}>
                <h2 style={{ margin: 0, fontSize: "17px", color: "var(--hrms-text)" }}>Team Directory</h2>
                <input
                  type="search"
                  placeholder="Search by name, department, location..."
                  value={directorySearch}
                  onChange={(e) => setDirectorySearch(e.target.value)}
                  style={{ ...inputStyle, minWidth: "240px" }}
                />
              </div>
              <div className="hrms-table-wrap">
              <table className="hrms-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Title</th>
                    <th>Department</th>
                    <th>Location</th>
                    <th>PTO Left</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleDirectory.map((emp) => (
                    <tr key={emp.id}>
                      <td><strong>{emp.name}</strong> <span style={{ color: "var(--hrms-muted)", fontSize: "11px" }}>({emp.id})</span></td>
                      <td>{emp.title}</td>
                      <td>
                        {editingEmpId === emp.id ? (
                          <input
                            value={editingEmpDraft.department}
                            onChange={(e) => setEditingEmpDraft({ ...editingEmpDraft, department: e.target.value })}
                            style={{ ...inputStyle, width: "100px" }}
                          />
                        ) : (
                          emp.department
                        )}
                      </td>
                      <td>
                        {editingEmpId === emp.id ? (
                          <input
                            value={editingEmpDraft.location}
                            onChange={(e) => setEditingEmpDraft({ ...editingEmpDraft, location: e.target.value })}
                            style={{ ...inputStyle, width: "105px" }}
                          />
                        ) : (
                          emp.location
                        )}
                      </td>
                      <td style={{ fontVariantNumeric: "tabular-nums" }}>
                        {editingEmpId === emp.id ? (
                          <input
                            type="number"
                            min={0}
                            value={editingEmpDraft.ptoRemainingDays}
                            onChange={(e) => setEditingEmpDraft({ ...editingEmpDraft, ptoRemainingDays: e.target.value })}
                            style={{ ...inputStyle, width: "64px" }}
                          />
                        ) : (
                          `${emp.ptoRemainingDays}d`
                        )}
                      </td>
                      <td>
                        {editingEmpId === emp.id ? (
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button type="button" onClick={() => void handleSaveEmployeeEdit(emp.id)} className="hrms-btn-primary" style={{ padding: "5px 11px", fontSize: "12px" }}>Save</button>
                            <button type="button" onClick={() => setEditingEmpId(null)} className="hrms-btn-ghost">Cancel</button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEmpId(emp.id);
                              setEditingEmpDraft({
                                department: emp.department,
                                location: emp.location,
                                ptoRemainingDays: String(emp.ptoRemainingDays),
                              });
                            }}
                            className="hrms-btn-ghost"
                          >
                            Edit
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

          {route === "/expenses" && (
            <div>
              <h2 style={{ marginTop: 0, fontSize: "17px", color: "var(--hrms-text)" }}>Expense Claims</h2>
              <form onSubmit={(e) => void handleSubmitExpense(e)} style={formPanelStyle}>
                <select
                  value={newExpense.category}
                  onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value as ExpenseRow["category"] })}
                  style={inputStyle}
                >
                  <option value="Travel">Travel</option>
                  <option value="Software">Software</option>
                  <option value="Meals">Meals</option>
                  <option value="Equipment">Equipment</option>
                </select>
                <input
                  type="number"
                  required
                  min={1}
                  value={newExpense.amountUsd}
                  onChange={(e) => setNewExpense({ ...newExpense, amountUsd: e.target.value })}
                  style={{ ...inputStyle, width: "100px" }}
                />
                <input
                  required
                  placeholder="Expense description (e.g. Client flight)"
                  value={newExpense.description}
                  onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })}
                  style={{ ...inputStyle, flex: 1, minWidth: "200px" }}
                />
                <button type="submit" className="hrms-btn-primary">Submit Expense</button>
              </form>

              <div className="hrms-table-wrap">
              <table className="hrms-table">
                <thead>
                  <tr>
                    <th>Claim</th>
                    <th>Employee</th>
                    <th>Category</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((exp) => (
                    <tr key={exp.id}>
                      <td><strong>{exp.description}</strong> <span style={{ color: "var(--hrms-muted)", fontSize: "11px" }}>({exp.id})</span></td>
                      <td>{exp.employeeName}</td>
                      <td>{exp.category}</td>
                      <td style={{ fontVariantNumeric: "tabular-nums" }}>
                        {editingExpId === exp.id ? (
                          <input
                            type="number"
                            min={1}
                            value={editingExpAmount}
                            onChange={(e) => setEditingExpAmount(e.target.value)}
                            style={{ ...inputStyle, width: "80px" }}
                          />
                        ) : (
                          `$${exp.amountUsd.toLocaleString()}`
                        )}
                      </td>
                      <td>
                        <span style={{ fontSize: "11px", fontWeight: 600, padding: "3px 9px", borderRadius: "9999px", background: exp.status === "approved" ? "var(--hrms-ok-bg)" : exp.status === "rejected" ? "var(--hrms-err-bg)" : "var(--hrms-warn-bg)", color: exp.status === "approved" ? "var(--hrms-ok-text)" : exp.status === "rejected" ? "var(--hrms-err-text)" : "var(--hrms-warn-text)", border: exp.status === "approved" ? "1px solid var(--hrms-ok-border)" : exp.status === "rejected" ? "1px solid var(--hrms-err-border)" : "1px solid var(--hrms-warn-border)" }}>
                          {exp.status.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          {exp.status === "pending" && (
                            editingExpId === exp.id ? (
                              <>
                                <button type="button" onClick={() => void handleSaveExpenseEdit(exp.id)} className="hrms-btn-primary" style={{ padding: "5px 11px", fontSize: "12px" }}>Save</button>
                                <button type="button" onClick={() => setEditingExpId(null)} className="hrms-btn-ghost">Cancel</button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingExpId(exp.id);
                                    setEditingExpAmount(String(exp.amountUsd));
                                  }}
                                  className="hrms-btn-ghost"
                                >
                                  Edit
                                </button>
                                <button type="button" onClick={() => void handleApproveExpense(exp.id)} className="hrms-btn-ghost">
                                  Approve
                                </button>
                                <button type="button" onClick={() => void handleRejectExpense(exp.id)} className="hrms-btn-ghost">
                                  Reject
                                </button>
                              </>
                            )
                          )}
                          <button type="button" onClick={() => zentraRef.current?.openWithPrompt(`Approve expense ${exp.id}`)} className="hrms-btn-ghost">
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
          </main>

          <footer
            style={{
              marginTop: "32px",
              paddingTop: "16px",
              borderTop: "1px solid var(--hrms-border)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "10px",
              fontSize: "12px",
              color: "var(--hrms-muted)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <strong style={{ color: "var(--hrms-text)", fontWeight: 600 }}>Acme HRMS</strong>
              <span>·</span>
              <span>Powered by ZENTRA (Swizzle Innovations)</span>
              <span>·</span>
              <span>Active Role: {persona === "manager" ? "Manager (Approver)" : "Employee (Self-Service)"}</span>
            </div>
            <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
              <a href={studioUrl} target="_blank" rel="noreferrer" style={{ color: "var(--hrms-accent-ink)", textDecoration: "none" }}>
                Admin Studio
              </a>
              <a href={`${marketingUrl}/privacy`} target="_blank" rel="noreferrer" style={{ color: "var(--hrms-secondary)", textDecoration: "none" }}>
                Privacy
              </a>
              <a href={`${marketingUrl}/terms`} target="_blank" rel="noreferrer" style={{ color: "var(--hrms-secondary)", textDecoration: "none" }}>
                Terms
              </a>
              <a href={`${marketingUrl}#contact`} target="_blank" rel="noreferrer" style={{ color: "var(--hrms-secondary)", textDecoration: "none" }}>
                Contact
              </a>
            </div>
          </footer>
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
  background: "var(--hrms-elevated)",
  borderRadius: "12px",
  border: "1px solid var(--hrms-border)",
};
const kpiLabel: React.CSSProperties = { fontSize: "11px", color: "var(--hrms-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em" };
const kpiValue: React.CSSProperties = { fontSize: "24px", fontWeight: 600, marginTop: "6px", color: "var(--hrms-text)", fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" };
const inputStyle: React.CSSProperties = {
  padding: "8px 12px",
  borderRadius: "9px",
  border: "1px solid var(--hrms-border-strong)",
  fontSize: "13px",
  background: "var(--hrms-elevated)",
  color: "var(--hrms-text)",
  outline: "none",
};
