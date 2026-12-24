"use client";

import type {
  AuditOutcomeFilter,
  AuditTimelineBucket,
  RiskBreakdownItem,
  ToolRiskFilter,
  TopActionItem,
} from "../lib/studio-analytics";

interface StudioMetricsPanelProps {
  timeline: AuditTimelineBucket[];
  riskBreakdown: RiskBreakdownItem[];
  topActions: TopActionItem[];
  inputTokens: number;
  outputTokens: number;
  auditOutcomeFilter: AuditOutcomeFilter;
  toolRiskFilter: ToolRiskFilter;
  onSelectOutcomeFilter: (next: AuditOutcomeFilter) => void;
  onSelectRiskFilter: (next: ToolRiskFilter) => void;
  onFilterByAction: (action: string) => void;
  onJumpToTools: () => void;
  onJumpToAudit: () => void;
}

export function StudioMetricsPanel({
  timeline,
  riskBreakdown,
  topActions,
  inputTokens,
  outputTokens,
  auditOutcomeFilter,
  toolRiskFilter,
  onSelectOutcomeFilter,
  onSelectRiskFilter,
  onFilterByAction,
  onJumpToTools,
  onJumpToAudit,
}: StudioMetricsPanelProps) {
  const maxBucketTotal = Math.max(1, ...timeline.map((b) => b.total));
  const totalAuditAllowed = timeline.reduce((sum, b) => sum + b.allowed, 0);
  const totalAuditDenied = timeline.reduce((sum, b) => sum + b.denied + b.error, 0);
  const totalAudit = totalAuditAllowed + totalAuditDenied;
  const allowRate = totalAudit > 0 ? Math.round((totalAuditAllowed / totalAudit) * 100) : 100;

  const maxRiskTotal = Math.max(1, ...riskBreakdown.map((r) => r.total));
  const maxActionTotal = Math.max(1, ...topActions.map((a) => a.total));
  const totalTokens = inputTokens + outputTokens;
  const inputShare = totalTokens > 0 ? Math.round((inputTokens / totalTokens) * 100) : 50;

  const chartWidth = 480;
  const chartHeight = 164;
  const plotHeight = 122;
  const plotTop = 16;

  return (
    <section
      aria-label="Studio telemetry and governance graphs"
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
        gap: "16px",
      }}
    >
      {/* 1. Audit Timeline SVG Bar Chart */}
      <div className="studio-card studio-card-interactive animate-fade-up" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px", flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 600, color: "var(--text-primary)" }}>
              Audit Activity &amp; Policy Graph
            </h2>
            <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
              {totalAudit} event(s) · {allowRate}% allowed · {totalAuditDenied} blocked/error
            </div>
          </div>
          <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
            {(["all", "allowed", "denied"] as const).map((outcome) => (
              <button
                key={outcome}
                type="button"
                onClick={() => onSelectOutcomeFilter(outcome)}
                className={auditOutcomeFilter === outcome ? "studio-btn-primary" : "studio-btn-ghost"}
                style={{ padding: "4px 9px", fontSize: "11px" }}
              >
                {outcome === "all" ? "All" : outcome === "allowed" ? "Allowed" : "Denied"}
              </button>
            ))}
          </div>
        </div>

        {timeline.length === 0 ? (
          <div
            style={{
              height: "156px",
              display: "grid",
              placeItems: "center",
              borderRadius: "10px",
              border: "1px dashed var(--border-strong)",
              color: "var(--text-muted)",
              fontSize: "12.5px",
            }}
          >
            No audit events match the active scope or filter.
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            role="img"
            aria-label="Audit events timeline bar chart"
            style={{ width: "100%", height: "168px", overflow: "visible" }}
          >
            {[0, 0.5, 1].map((ratio) => {
              const y = plotTop + plotHeight - ratio * plotHeight;
              return (
                <line
                  key={ratio}
                  x1={12}
                  x2={chartWidth - 12}
                  y1={y}
                  y2={y}
                  stroke="var(--border-subtle)"
                  strokeDasharray={ratio === 0 ? undefined : "3 3"}
                  strokeWidth={1}
                />
              );
            })}

            {timeline.map((bucket, idx) => {
              const slotWidth = (chartWidth - 24) / timeline.length;
              const barWidth = Math.min(34, Math.max(12, slotWidth * 0.54));
              const x = 12 + idx * slotWidth + (slotWidth - barWidth) / 2;
              const allowedH = (bucket.allowed / maxBucketTotal) * plotHeight;
              const blockedCount = bucket.denied + bucket.error;
              const blockedH = (blockedCount / maxBucketTotal) * plotHeight;
              const baseY = plotTop + plotHeight;
              const allowedY = baseY - allowedH;
              const blockedY = allowedY - blockedH;

              return (
                <g key={bucket.key}>
                  <title>
                    {`${bucket.label}: ${bucket.allowed} allowed, ${blockedCount} denied/error (${bucket.total} total)`}
                  </title>
                  {bucket.allowed > 0 && (
                    <rect
                      x={x}
                      y={allowedY}
                      width={barWidth}
                      height={Math.max(3, allowedH)}
                      rx={blockedCount > 0 ? 0 : 4}
                      fill="var(--ok-text)"
                      fillOpacity={0.85}
                    />
                  )}
                  {blockedCount > 0 && (
                    <rect
                      x={x}
                      y={blockedY}
                      width={barWidth}
                      height={Math.max(3, blockedH)}
                      rx={4}
                      fill="var(--err-text)"
                      fillOpacity={0.9}
                    />
                  )}
                  <text
                    x={x + barWidth / 2}
                    y={Math.min(allowedY, blockedY) - 4}
                    textAnchor="middle"
                    fill="var(--text-secondary)"
                    fontSize={10}
                    fontWeight={600}
                  >
                    {bucket.total}
                  </text>
                  <text
                    x={x + barWidth / 2}
                    y={baseY + 18}
                    textAnchor="middle"
                    fill="var(--text-muted)"
                    fontSize={10}
                  >
                    {bucket.label}
                  </text>
                </g>
              );
            })}
          </svg>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11.5px", color: "var(--text-muted)" }}>
          <div style={{ display: "flex", gap: "12px" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <span style={{ width: "8px", height: "8px", borderRadius: "2px", background: "var(--ok-text)" }} />
              Allowed ({totalAuditAllowed})
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <span style={{ width: "8px", height: "8px", borderRadius: "2px", background: "var(--err-text)" }} />
              Denied / Error ({totalAuditDenied})
            </span>
          </div>
          <button
            type="button"
            onClick={onJumpToAudit}
            style={{ border: "none", background: "transparent", color: "var(--accent-ink)", fontSize: "11.5px", fontWeight: 600, cursor: "pointer", padding: 0 }}
          >
            View Audit Table →
          </button>
        </div>
      </div>

      {/* 2. Tool Risk Distribution & Governance Chart */}
      <div className="studio-card studio-card-interactive animate-fade-up [animation-delay:60ms]" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px", flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 600, color: "var(--text-primary)" }}>
              Tool Risk &amp; Approval Graph (R0–R3)
            </h2>
            <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
              Click any risk tier to filter governance &amp; tool table
            </div>
          </div>
          {toolRiskFilter !== "all" && (
            <button
              type="button"
              onClick={() => onSelectRiskFilter("all")}
              className="studio-btn-ghost"
              style={{ padding: "4px 9px", fontSize: "11px" }}
            >
              Reset Risk ({toolRiskFilter})
            </button>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "2px" }}>
          {riskBreakdown.map((item) => {
            const approvedPct = Math.round((item.approved / maxRiskTotal) * 100);
            const pendingPct = Math.round((item.pending / maxRiskTotal) * 100);
            const isSelected = toolRiskFilter === item.riskLevel;

            return (
              <button
                key={item.riskLevel}
                type="button"
                className="transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--accent-border)]"
                onClick={() => {
                  onSelectRiskFilter(isSelected ? "all" : item.riskLevel);
                  onJumpToTools();
                }}
                style={{
                  textAlign: "left",
                  border: isSelected ? "1px solid var(--accent-border)" : "1px solid var(--border-subtle)",
                  background: isSelected ? "var(--accent-soft)" : "var(--bg-elevated)",
                  borderRadius: "10px",
                  padding: "9px 11px",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: 600, color: "var(--text-primary)" }}>
                  <span>{item.label}</span>
                  <span style={{ color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>
                    {item.approved} approved · {item.pending} pending
                  </span>
                </div>
                <div
                  style={{
                    height: "8px",
                    borderRadius: "9999px",
                    background: "var(--bg-card)",
                    overflow: "hidden",
                    display: "flex",
                  }}
                >
                  {item.approved > 0 && (
                    <div
                      className="animate-bar-grow"
                      style={{
                        width: `${approvedPct}%`,
                        background: "var(--ok-text)",
                        opacity: 0.85,
                      }}
                    />
                  )}
                  {item.pending > 0 && (
                    <div
                      className="animate-bar-grow"
                      style={{
                        width: `${pendingPct}%`,
                        background: "var(--warn-text)",
                        opacity: 0.85,
                      }}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Token Telemetry & Top Actions */}
      <div className="studio-card studio-card-interactive animate-fade-up [animation-delay:120ms]" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 600, color: "var(--text-primary)" }}>
            Token Telemetry &amp; Top Actions
          </h2>
          <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
            {totalTokens.toLocaleString()} total tokens ({inputTokens.toLocaleString()} in / {outputTokens.toLocaleString()} out)
          </div>
        </div>

        <div>
          <div
            style={{
              height: "10px",
              borderRadius: "9999px",
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-subtle)",
              overflow: "hidden",
              display: "flex",
            }}
          >
            <div className="animate-bar-grow" style={{ width: `${inputShare}%`, background: "var(--accent)" }} />
            <div className="animate-bar-grow" style={{ width: `${100 - inputShare}%`, background: "var(--ok-text)" }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--text-muted)", marginTop: "5px" }}>
            <span>Input ({inputShare}%)</span>
            <span>Output ({100 - inputShare}%)</span>
          </div>
        </div>

        <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-secondary)", marginTop: "2px" }}>
          Top Triggered Actions (click to search)
        </div>

        {topActions.length === 0 ? (
          <div style={{ fontSize: "12.5px", color: "var(--text-muted)", padding: "12px 0" }}>
            No action telemetry in current filter.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
            {topActions.map((act) => {
              const barPct = Math.max(8, Math.round((act.total / maxActionTotal) * 100));
              return (
                <button
                  key={act.action}
                  type="button"
                  className="transition-all duration-150 hover:translate-x-0.5 hover:border-[var(--accent-border)]"
                  onClick={() => onFilterByAction(act.action)}
                  style={{
                    border: "1px solid var(--border-subtle)",
                    background: "var(--bg-elevated)",
                    borderRadius: "8px",
                    padding: "7px 10px",
                    cursor: "pointer",
                    textAlign: "left",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-primary)" }}>
                    <code style={{ fontWeight: 600 }}>{act.action}</code>
                    <span style={{ color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>
                      {act.total} ({act.allowed} ok / {act.denied} blocked)
                    </span>
                  </div>
                  <div style={{ height: "5px", borderRadius: "9999px", background: "var(--bg-card)", overflow: "hidden" }}>
                    <div className="animate-bar-grow" style={{ width: `${barPct}%`, height: "100%", background: "var(--accent)" }} />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
