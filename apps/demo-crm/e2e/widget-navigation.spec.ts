import { expect, test } from "@playwright/test";

test.describe("Week 2 Proof Milestone — Widget Q&A and Navigation", () => {
  test("embeds widget in React CRM, answers grounded question, and navigates to /customers", async ({
    page,
  }) => {
    // Intercept bootstrap & chat so E2E verifies full browser SDK + Lit Shadow DOM flow
    await page.route("**/v1/bootstrap", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          sessionToken: "mock_session_token",
          expiresAt: "2026-12-04T00:00:00.000Z",
        }),
      });
    });

    await page.route("**/v1/chat", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          conversationId: "11111111-1111-4111-8111-111111111111",
          reply: "You can manage customers in Customer Directory (/customers).",
          citations: [
            { kind: "manifest_route", key: "customer-list", label: "Customer Directory", path: "/customers" },
          ],
          navigationActions: [
            { routeKey: "customer-list", path: "/customers", label: "Customer Directory" },
          ],
        }),
      });
    });

    await page.goto("/");

    const launcher = page.locator("zentra-widget").getByRole("button", { name: "Open ZENTRA Assistant" });
    await launcher.click();

    await page.locator("zentra-widget").getByLabel("Ask ZENTRA").fill("Where can I manage customers?");
    await page.locator("zentra-widget").getByRole("button", { name: "Send" }).click();

    await expect(
      page.locator("zentra-widget").getByText("Customer Directory (/customers)"),
    ).toBeVisible();

    await page
      .locator("zentra-widget")
      .getByRole("button", { name: "Open Customer Directory" })
      .click();

    await expect(page).toHaveURL(/\/customers$/);
    await expect(page.getByTestId("crm-view")).toContainText("Customer Directory");
  });

  test("embeds widget in plain HTML without React", async ({ page }) => {
    await page.goto("/plain.html");
    const launcher = page.locator("zentra-widget").getByRole("button", { name: "Open ZENTRA Assistant" });
    await expect(launcher).toBeVisible();
  });
});
