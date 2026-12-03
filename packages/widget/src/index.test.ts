import { describe, expect, it } from "vitest";
import { ZentraWidgetElement } from "./index.js";

describe("@zentra/widget", () => {
  it("exports ZentraWidgetElement class", () => {
    expect(ZentraWidgetElement).toBeTypeOf("function");
    expect(ZentraWidgetElement.properties).toHaveProperty("open");
    expect(ZentraWidgetElement.properties).toHaveProperty("messages");
  });
});
