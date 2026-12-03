import { useEffect, useRef, useState } from "react";
import { Zentra, type ZentraClient } from "@zentra/sdk";
import { CRM_MODULES } from "./crm-manifest.js";

type RoutePath = "/" | "/customers" | "/invoices" | "/settings/billing";

export function App() {
  const [route, setRoute] = useState<RoutePath>(() => {
    const path = window.location.pathname;
    if (path === "/customers" || path === "/invoices" || path === "/settings/billing") {
      return path;
    }
    return "/";
  });
  const [persona, setPersona] = useState<"sales_rep" | "admin">("sales_rep");
  const zentraRef = useRef<ZentraClient | null>(null);

  const navigate = (nextRoute: RoutePath) => {
    window.history.pushState({}, "", nextRoute);
    setRoute(nextRoute);
    zentraRef.current?.setPageContext({ routePath: nextRoute });
  };

  useEffect(() => {
    const client = Zentra.init({
      appKey: "acme-crm",
      environment: "development",
      publicKey: import.meta.env.VITE_ZENTRA_PUBLIC_KEY ?? "pk_dev_acme_crm_demo",
      apiBaseUrl: import.meta.env.VITE_ZENTRA_API_URL ?? "http://localhost:4000",
      title: "Acme CRM Assistant",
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
      .registerNavigation({ routeKey: "admin-billing", open: () => navigate("/settings/billing") })
      .setPageContext({ routePath: route });

    client.mountWidget();
    zentraRef.current = client;

    return () => {
      client.unmountWidget();
      zentraRef.current = null;
    };
  }, [persona]);

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", padding: "24px", maxWidth: "880px" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Acme CRM</h1>
        <label>
          Demo Role:{" "}
          <select
            value={persona}
            onChange={(e) => setPersona(e.target.value as "sales_rep" | "admin")}
          >
            <option value="sales_rep">Sales Rep (no billing.admin)</option>
            <option value="admin">Admin (all permissions)</option>
          </select>
        </label>
      </header>

      <nav style={{ display: "flex", gap: "12px", margin: "16px 0" }}>
        <button type="button" onClick={() => navigate("/")}>
          Home
        </button>
        <button type="button" onClick={() => navigate("/customers")}>
          Customers
        </button>
        <button type="button" onClick={() => navigate("/invoices")}>
          Invoices
        </button>
        <button type="button" onClick={() => navigate("/settings/billing")}>
          Billing Settings
        </button>
      </nav>

      <main data-testid="crm-view" style={{ padding: "16px", border: "1px solid #e2e8f0" }}>
        {route === "/" && <p>Welcome to Acme CRM. Open the ZENTRA assistant to navigate.</p>}
        {route === "/customers" && (
          <div>
            <h2>Customer Directory</h2>
            <p>Showing active CRM accounts (Acme Corp, Globex Ltd).</p>
          </div>
        )}
        {route === "/invoices" && (
          <div>
            <h2>Invoices</h2>
            <p>Showing customer invoices and overdue statuses.</p>
          </div>
        )}
        {route === "/settings/billing" && (
          <div>
            <h2>Billing Settings</h2>
            <p>Restricted administrator billing configuration.</p>
          </div>
        )}
      </main>
    </div>
  );
}
