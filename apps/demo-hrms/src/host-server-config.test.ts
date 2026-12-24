import { describe, expect, it } from "vitest";
import { resolveHostServerPort, resolveStaticDir } from "./host-server-config.js";

describe("HRMS host server config", () => {
  it("prefers the platform PORT used by hosted environments", () => {
    expect(
      resolveHostServerPort({ PORT: "10000", HRMS_SERVER_PORT: "5176" }, 5176, "HRMS_SERVER_PORT"),
    ).toBe(10000);
  });

  it("falls back to the local HRMS port when no hosted port is set", () => {
    expect(resolveHostServerPort({}, 5176, "HRMS_SERVER_PORT")).toBe(5176);
  });

  it("serves the built frontend only when a static directory is configured", () => {
    expect(resolveStaticDir({ HRMS_STATIC_DIR: "dist" }, "HRMS_STATIC_DIR")).toBe("dist");
    expect(resolveStaticDir({}, "HRMS_STATIC_DIR")).toBeUndefined();
  });
});
