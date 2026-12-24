import type { MouseEvent, ReactNode } from "react";
import { navigateTo } from "./site-path.js";

function PageLink({
  href,
  children,
}: {
  href: "/" | "/privacy" | "/terms";
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();
        navigateTo(href);
      }}
    >
      {children}
    </a>
  );
}

export function LegalPage({ page }: { page: "privacy" | "terms" }) {
  return (
    <main className="mkt-container animate-fade-up">
      <article className="mkt-legal">
        <p className="mkt-legal-kicker">
          <PageLink href="/">ZENTRA</PageLink>
          <span aria-hidden="true"> / </span>
          {page === "privacy" ? "Privacy Policy" : "Terms of Use"}
        </p>
        {page === "privacy" ? <PrivacyPolicy /> : <TermsOfUse />}
      </article>
    </main>
  );
}

function PrivacyPolicy() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p className="mkt-legal-meta">Swizzle Innovations · ZENTRA · Effective 8 December 2026</p>
      <p>
        This policy describes how the ZENTRA platform handles information when a host application
        embeds the widget, calls the platform API, or an operator uses ZENTRA Studio. It is separate
        from the <PageLink href="/terms">Terms of Use</PageLink>.
      </p>

      <h2>Who decides identity</h2>
      <p>
        The host application is the authority for who the user is and what they may do. ZENTRA does
        not accept user id, role, tenant, or permission claims typed in the browser. A session starts
        only after the host backend presents a short-lived HS256 assertion that ZENTRA verifies.
      </p>

      <h2>Information the platform processes</h2>
      <ul>
        <li>The subject, tenant, environment, and permission set inside a verified host assertion.</li>
        <li>Messages the user sends to the copilot, and the grounded replies returned to that session.</li>
        <li>Knowledge documents an operator ingests, stored as tenant-scoped chunks for retrieval.</li>
        <li>Tool names, risk level, confirmation state, and outcome written to the audit log.</li>
        <li>Studio operator identity and the control-plane actions they take.</li>
      </ul>
      <p>
        Retrieved documents are treated as untrusted data. They are filtered by tenant, environment,
        and the caller’s permissions before they are placed in a prompt. Secrets and tokens are
        redacted before they are written to logs.
      </p>

      <h2>What stays with the host</h2>
      <p>
        Customer records, invoices, leave requests, and other business data remain in the host
        application. ZENTRA does not receive database credentials, and the model is not given a shell
        or an open HTTP client. Writes go through the host connector only after policy checks and,
        where required, a confirmation preview.
      </p>

      <h2>Model providers</h2>
      <p>
        Prompts needed to answer a request may be sent to the model provider configured for that
        deployment. The default adapter is OpenAI. A self-hosted or VPC deployment keeps conversation
        and vector data inside the operator’s infrastructure and can point the adapter at a provider
        the operator controls.
      </p>

      <h2>How long records are kept</h2>
      <ul>
        <li>Developer: audit events for 7 days.</li>
        <li>Team: audit events for 90 days.</li>
        <li>Enterprise and VPC: audit events for 7 years, unless the contract sets a different period.</li>
      </ul>
      <p>
        Conversation history follows the same deployment boundary. Deleting a tenant or environment
        in Studio removes that scope’s indexed knowledge from subsequent retrieval.
      </p>

      <h2>Demo applications</h2>
      <p>
        Acme CRM and Acme HRMS on this network are simulated workspaces. Names, invoices, and leave
        records in those apps are sample data, not customer records.
      </p>

      <h2>Contact</h2>
      <p>
        Privacy questions go to <code>privacy@swizzle-innovations.example</code>. Security reports use
        the same address. The office listing is on the contact section of the product site.
      </p>
    </>
  );
}

function TermsOfUse() {
  return (
    <>
      <h1>Terms of Use</h1>
      <p className="mkt-legal-meta">Swizzle Innovations · ZENTRA · Effective 8 December 2026</p>
      <p>
        These terms cover use of the ZENTRA widget, SDK, platform API, Studio, and the reference host
        apps. How personal and tenant data is handled is described in the{" "}
        <PageLink href="/privacy">Privacy Policy</PageLink>, which is a different document.
      </p>

      <h2>The service</h2>
      <p>
        ZENTRA provides an embeddable assistant, a control plane, and a deterministic action gateway.
        The model may propose a tool call. Server-side policy decides whether that call runs, must be
        confirmed, or is denied. A denial is not a defect.
      </p>

      <h2>Your responsibilities</h2>
      <ul>
        <li>Issue host assertions only for users your own session system has authenticated.</li>
        <li>Keep connector secrets, session secrets, and model keys on the server.</li>
        <li>Review R2 and R3 tools in Studio before they are approved for a tenant.</li>
        <li>Use the reference CRM and HRMS apps as demonstrations, not as a system of record.</li>
      </ul>

      <h2>Acceptable use</h2>
      <p>You may not use ZENTRA to:</p>
      <ul>
        <li>Bypass confirmation, tenant isolation, or host permission checks.</li>
        <li>Submit prompts intended to override system or policy instructions.</li>
        <li>Extract secrets, session tokens, or another tenant’s knowledge.</li>
        <li>Drive the assistant into raw SQL, shell, or unrestricted browser execution.</li>
      </ul>

      <h2>Studio operators</h2>
      <p>
        Studio roles are enforced on the server. Analyst and auditor roles are read-only. Registering
        an application, approving a tool, or changing an origin allowlist requires owner, admin, or
        developer. The interface hiding a button is not the control; the API check is.
      </p>

      <h2>Local and evaluation deployments</h2>
      <p>
        A deployment running on a private network for evaluation is provided as-is. Sample companies,
        invoices, and employees are fictional. Do not load production customer data into that
        environment.
      </p>

      <h2>Intellectual property</h2>
      <p>
        Swizzle Innovations retains the ZENTRA software, the widget, and the ZENTRA name. You retain
        the host application, its data, and the documents you choose to ingest. Ingesting a document
        grants ZENTRA permission to chunk and retrieve it for users who already have access in that
        tenant.
      </p>

      <h2>Ending use</h2>
      <p>
        You may stop calling the API and remove the widget at any time. We may suspend a key that is
        used to attack tenant boundaries or to disable safety checks. Enterprise commitments, if any,
        are the ones written in that customer’s order, not these evaluation terms.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about these terms: <code>hello@swizzle-innovations.example</code>.
      </p>
    </>
  );
}
