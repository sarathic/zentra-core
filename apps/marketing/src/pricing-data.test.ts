import { describe, expect, it } from "vitest";
import { calculateEstimate, PRICING_TIERS } from "./pricing-data.js";

describe("marketing pricing tiers & usage estimator", () => {
  it("exposes Developer, Team, and Enterprise tiers", () => {
    expect(PRICING_TIERS.map((t) => t.id)).toEqual(["developer", "team", "enterprise"]);
    const team = PRICING_TIERS.find((t) => t.id === "team");
    expect(team?.monthlyPricePerApp).toBe(99);
    expect(team?.annualPricePerApp).toBe(79);
  });

  it("recommends Developer when 1 app and <= 2,500 actions", () => {
    const res = calculateEstimate({
      apps: 1,
      monthlyActions: 2_000,
      requireVpc: false,
      billingCycle: "monthly",
    });
    expect(res.recommendedTier).toBe("developer");
    expect(res.monthlyEquivalent).toBe(0);
  });

  it("applies 20% annual discount and predictable overage packs on Team", () => {
    const annual = calculateEstimate({
      apps: 2,
      monthlyActions: 65_000,
      requireVpc: false,
      billingCycle: "annual",
    });
    expect(annual.recommendedTier).toBe("team");
    expect(annual.includedActions).toBe(50_000);
    expect(annual.overageActions).toBe(15_000);
    expect(annual.overageCost).toBe(30); // 2 x 10k packs * $15
    expect(annual.monthlyEquivalent).toBe(2 * 79 + 30);
    expect(annual.annualSavings).toBe(2 * (99 - 79) * 12);
  });

  it("recommends Enterprise custom quote when VPC is required or volume exceeds limits", () => {
    const vpcRes = calculateEstimate({
      apps: 1,
      monthlyActions: 1_000,
      requireVpc: true,
      billingCycle: "annual",
    });
    expect(vpcRes.recommendedTier).toBe("enterprise");
    expect(vpcRes.monthlyEquivalent).toBeNull();
  });
});
