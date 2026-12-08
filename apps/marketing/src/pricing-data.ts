export type BillingCycle = "monthly" | "annual";
export type TierId = "developer" | "team" | "enterprise";

export interface PricingTier {
  id: TierId;
  name: string;
  badge: string;
  tagline: string;
  monthlyPricePerApp: number | null;
  annualPricePerApp: number | null;
  priceUnit: string;
  featured?: boolean;
  ctaLabel: string;
  ctaMode: "studio" | "onboarding";
  highlights: string[];
}

export interface ComparisonRow {
  feature: string;
  developer: string;
  team: string;
  enterprise: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface EstimateInput {
  apps: number;
  monthlyActions: number;
  requireVpc: boolean;
  billingCycle: BillingCycle;
}

export interface EstimateResult {
  recommendedTier: TierId;
  monthlyEquivalent: number | null;
  annualSavings: number;
  includedActions: number;
  overageActions: number;
  overageCost: number;
  reason: string;
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: "developer",
    name: "Developer",
    badge: "Free / Self-Hosted",
    tagline: "For solo builders, local POCs, and sandbox evaluation in your own stack.",
    monthlyPricePerApp: 0,
    annualPricePerApp: 0,
    priceUnit: "forever free",
    ctaLabel: "Launch Local Studio",
    ctaMode: "studio",
    highlights: [
      "Up to 1 host application & 100 active seats",
      "2,500 guarded AI actions / month",
      "HS256 identity boundary & R0–R3 confirmation UI",
      "Light, Dark & System Shadow DOM widget",
      "Local Postgres + pgvector self-hosted setup",
    ],
  },
  {
    id: "team",
    name: "Team",
    badge: "20% Off Annually",
    tagline: "For product engineering teams embedding policy-guarded copilots in SaaS & internal apps.",
    monthlyPricePerApp: 99,
    annualPricePerApp: 79,
    priceUnit: "per app / month",
    featured: true,
    ctaLabel: "Select Team Plan",
    ctaMode: "onboarding",
    highlights: [
      "Unlimited active end-user seats per app",
      "25,000 guarded AI actions / app / month included",
      "OpenAPI auto-discovery & Studio tool approve/revoke",
      "Permission-filtered pgvector RAG with <untrusted_doc> fencing",
      "90-day immutable action audit trail & Slack/Email SLA",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    badge: "Dedicated VPC & SLA",
    tagline: "For regulated organizations requiring VPC isolation, custom SLAs, and compliance controls.",
    monthlyPricePerApp: null,
    annualPricePerApp: null,
    priceUnit: "custom annual agreement",
    ctaLabel: "Request Enterprise Quote",
    ctaMode: "onboarding",
    highlights: [
      "Private VPC or air-gapped Kubernetes deployment",
      "Custom model routing (BYO OpenAI, Anthropic, Vertex, Bedrock)",
      "SSO/SAML, SCIM provisioning & BYO KMS/HSM keys",
      "7-year immutable audit archive & SOC 2 / HIPAA BAA",
      "Dedicated forward-deployed solutions engineer & 99.99% SLA",
    ],
  },
];

export const COMPARISON_ROWS: ComparisonRow[] = [
  {
    feature: "Protected applications",
    developer: "1 app",
    team: "Up to 10 apps",
    enterprise: "Unlimited apps",
  },
  {
    feature: "Monthly guarded actions",
    developer: "2,500 included",
    team: "25,000 / app (+$15 / 10k)",
    enterprise: "Custom volume commit",
  },
  {
    feature: "HS256 assertion & RBAC re-check",
    developer: "Included",
    team: "Included",
    enterprise: "Included + custom claims",
  },
  {
    feature: "R0–R3 confirmation gates",
    developer: "Included",
    team: "Included + policy templates",
    enterprise: "Custom approval workflows",
  },
  {
    feature: "Prompt injection & XSS guard",
    developer: "Included",
    team: "Included",
    enterprise: "Included + custom WAF rules",
  },
  {
    feature: "Audit log retention",
    developer: "7 days",
    team: "90 days",
    enterprise: "7 years + SIEM export",
  },
  {
    feature: "Deployment topology",
    developer: "Self-hosted local / Docker",
    team: "Managed Control Plane or BYO DB",
    enterprise: "Dedicated VPC / Air-gapped",
  },
  {
    feature: "Support & SLA",
    developer: "Community & docs",
    team: "Business-hours SLA",
    enterprise: "24/7 + 99.99% uptime SLA",
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: "guarded-actions",
    question: "How are guarded AI actions counted?",
    answer:
      "One guarded AI action corresponds to a completed assistant turn or confirmed R2/R3 connector write. Requests blocked early by security.guard (such as prompt injection or script payloads) or denied by RBAC do not consume monthly quota.",
  },
  {
    id: "data-stay-private",
    question: "Do customer database credentials ever leave our network?",
    answer:
      "No. Your database pools and third-party API keys stay inside your host backend. ZENTRA only dispatches HMAC-SHA256 signed requests to your approved connector endpoints after verifying caller permissions.",
  },
  {
    id: "annual-discount",
    question: "How does the 20% annual billing discount work?",
    answer:
      "Selecting Annual billing reduces the Team plan from $99/mo to $79/mo per connected application, billed upfront yearly. You can add additional applications or volume packs prorated at any time.",
  },
  {
    id: "self-host-vpc",
    question: "Can we start on Developer or Team and migrate to Enterprise VPC later?",
    answer:
      "Yes. Your app manifests, OpenAPI connectors, tool approval policies, and Knowledge ingestion pipelines are portable across local Developer, Team, and private Enterprise VPC deployments without rewriting widget integration code.",
  },
];

const TEAM_INCLUDED_ACTIONS_PER_APP = 25_000;
const OVERAGE_BLOCK_SIZE = 10_000;
const OVERAGE_BLOCK_PRICE = 15;

/**
 * Computes transparent monthly/annual estimate and tier recommendation.
 */
export function calculateEstimate(input: EstimateInput): EstimateResult {
  const apps = Math.max(1, Math.min(50, Math.round(input.apps)));
  const monthlyActions = Math.max(500, Math.min(1_000_000, Math.round(input.monthlyActions)));

  if (input.requireVpc || apps > 10 || monthlyActions > 250_000) {
    return {
      recommendedTier: "enterprise",
      monthlyEquivalent: null,
      annualSavings: 0,
      includedActions: monthlyActions,
      overageActions: 0,
      overageCost: 0,
      reason: input.requireVpc
        ? "Dedicated VPC / air-gapped compliance isolation requires Enterprise."
        : "Scale above 10 apps or 250k actions/mo qualifies for volume Enterprise pricing.",
    };
  }

  if (apps === 1 && monthlyActions <= 2_500) {
    return {
      recommendedTier: "developer",
      monthlyEquivalent: 0,
      annualSavings: 0,
      includedActions: 2_500,
      overageActions: 0,
      overageCost: 0,
      reason: "Fits cleanly within the forever-free Developer self-hosted quota.",
    };
  }

  const unitPrice = input.billingCycle === "annual" ? 79 : 99;
  const baseMonthly = apps * unitPrice;
  const includedActions = apps * TEAM_INCLUDED_ACTIONS_PER_APP;
  const overageActions = Math.max(0, monthlyActions - includedActions);
  const overageBlocks = overageActions > 0 ? Math.ceil(overageActions / OVERAGE_BLOCK_SIZE) : 0;
  const overageCost = overageBlocks * OVERAGE_BLOCK_PRICE;
  const monthlyEquivalent = baseMonthly + overageCost;
  const annualSavings = apps * (99 - 79) * 12;

  return {
    recommendedTier: "team",
    monthlyEquivalent,
    annualSavings,
    includedActions,
    overageActions,
    overageCost,
    reason:
      overageCost > 0
        ? `Includes ${includedActions.toLocaleString()} actions across ${apps} app(s) plus ${overageBlocks} overage pack(s).`
        : `All ${monthlyActions.toLocaleString()} actions fit inside ${apps} Team app(s).`,
  };
}
