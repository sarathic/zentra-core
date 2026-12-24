import { describe, expect, it } from "vitest";
import { resolveHostServerPort, resolveStaticDir } from "./host-server-config.js";

describe("CRM host server config", () => {
  it("prefers the platform PORT used by hosted environments", () => {
    expect(resolveHostServerPort({ PORT: "10000", CRM_SERVER_PORT: "5174" }, 5174, "CRM_SERVER_PORT")).toBe(
      10000,
    );
  });

  it("falls back to the local CRM port when no hosted port is set", () => {
    expect(resolveHostServerPort({}, 5174, "CRM_SERVER_PORT")).toBe(5174);
  });

  it("serves the built frontend only when a static directory is configured", () => {
    expect(resolveStaticDir({ CRM_STATIC_DIR: "dist" }, "CRM_STATIC_DIR")).toBe("dist");
    expect(resolveStaticDir({}, "CRM_STATIC_DIR")).toBeUndefined();
  });
});
