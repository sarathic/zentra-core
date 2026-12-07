import { describe, expect, it } from "vitest";
import { validateAndNormalizeManifest } from "@zentra/manifest";
import { CRM_MODULES } from "./crm-manifest.js";

describe("demo-crm manifest", () => {
  it("validates CRM_MODULES cleanly with zero structural issues", () => {
    const result = validateAndNormalizeManifest({
      appKey: "acme-crm",
      name: "Acme CRM",
      version: "1.0.0",
      modules: CRM_MODULES,
    });

    expect(result.issues).toEqual([]);
    expect(result.manifest.modules).toHaveLength(5);
    expect(result.manifest.modules.map((m) => m.key)).toEqual([
      "customers",
      "invoices",
      "deals",
      "tickets",
      "settings",
    ]);
  });
});
