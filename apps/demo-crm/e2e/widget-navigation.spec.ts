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
      page.locator("zentra-widget").getByText("Customer Directory (/customers)", { exact: true }),
    ).toBeVisible();

    await page
      .locator("zentra-widget")
      .getByRole("button", { name: "Open Customer Directory" })
      .click();

    await expect(page).toHaveURL(/\/customers$/);
    await expect(page.getByTestId("crm-view")).toContainText("Customer Directory");
  });

  test("renders R2 confirmation preview card and confirms execution", async ({ page }) => {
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
          reply: "Please confirm updating Acme Corp's phone number.",
          citations: [],
          navigationActions: [],
          pendingConfirmations: [
            {
              confirmationId: "77777777-7777-4777-8777-777777777777",
              toolName: "customer.update",
              riskLevel: "R2",
              args: { customerId: "cust_acme", phone: "+1-555-9999" },
            },
          ],
        }),
      });
    });

    await page.route("**/v1/actions/confirm", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "executed", data: { updated: true } }),
      });
    });

    await page.goto("/");

    const widget = page.locator("zentra-widget");
    await widget.getByRole("button", { name: "Open ZENTRA Assistant" }).click();
    await widget.getByLabel("Ask ZENTRA").fill("Change Acme phone to +1-555-9999");
    await widget.getByRole("button", { name: "Send" }).click();

    await expect(widget.getByText("Confirm customer.update (R2)")).toBeVisible();
    await widget.getByRole("button", { name: "Confirm" }).click();
    await expect(widget.getByText("Action confirmed and executed successfully.")).toBeVisible();
  });

  test("embeds widget in plain HTML without React", async ({ page }) => {
    await page.goto("/plain.html");
    const launcher = page.locator("zentra-widget").getByRole("button", { name: "Open ZENTRA Assistant" });
    await expect(launcher).toBeVisible();
  });

  test("opens slash command palette, renders structured cards & reasoning trace, and submits feedback", async ({
    page,
  }) => {
    let feedbackSubmitted = false;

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
          reply: "Found 1 deal in negotiation.",
          citations: [],
          navigationActions: [],
          pendingConfirmations: [],
          structuredResults: [
            {
              title: "deal.search · deals",
              rows: [{ id: "DEAL-301", title: "Enterprise Renewal FY27", stage: "negotiation" }],
            },
          ],
          reasoningSteps: [{ label: "deal.search → executed via signed host connector", status: "allowed" }],
        }),
      });
    });

    await page.route("**/v1/conversations/*/feedback", async (route) => {
      feedbackSubmitted = true;
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ recorded: true }),
      });
    });

    await page.goto("/");

    const widget = page.locator("zentra-widget");
    await widget.getByRole("button", { name: "Open ZENTRA Assistant" }).click();

    const input = widget.getByLabel("Ask ZENTRA");
    await input.fill("/");
    await expect(widget.getByRole("listbox", { name: "Quick commands" })).toBeVisible();
    await expect(widget.getByText("/clear")).toBeVisible();

    await input.fill("Show deals in negotiation");
    await widget.getByRole("button", { name: "Send" }).click();

    await expect(widget.getByText("deal.search · deals")).toBeVisible();
    await expect(widget.getByText("DEAL-301")).toBeVisible();
    await expect(widget.getByText("Reasoning & Policy Checks (1)")).toBeVisible();

    await widget.getByRole("button", { name: "Helpful", exact: true }).click();
    await expect.poll(() => feedbackSubmitted).toBe(true);
  });

  test("opens Customer 360 account brief drawer and toggles Pipeline Board/Table views", async ({
    page,
  }) => {
    await page.goto("/customers");
    await expect(page.getByTestId("crm-view")).toContainText("Customer Directory");

    await page.getByRole("button", { name: "Acme Corp" }).click();
    const drawer = page.getByRole("dialog", { name: "Customer 360 Account Brief" });
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText("Overdue: $5,150");
    await expect(drawer).toContainText("Linked Deals");
    await drawer.getByRole("button", { name: "Close" }).click();
    await expect(drawer).toBeHidden();

    await page.getByRole("button", { name: "Sales Pipeline" }).click();
    await expect(page).toHaveURL(/\/deals$/);
    await expect(page.getByText("Enterprise Renewal FY27")).toBeVisible();
    await page.getByRole("button", { name: "Table" }).click();
    await expect(page.getByRole("columnheader", { name: "Stage" })).toBeVisible();
  });

  test("navigates to Follow-Up Tasks, Quotes & Proposals, and opens Command Palette", async ({
    page,
  }) => {
    await page.goto("/");

    await page.getByRole("button", { name: "Open Command Palette" }).click();
    const palette = page.getByRole("dialog", { name: "CRM Command Palette" });
    await expect(palette).toBeVisible();
    await palette.getByRole("button", { name: /Go to Follow-Up Tasks/i }).click();

    await expect(page).toHaveURL(/\/tasks$/);
    await expect(page.getByTestId("crm-view")).toContainText("Follow-Up Tasks");
    await expect(page.getByText("TSK-501")).toBeVisible();

    await page.getByRole("button", { name: "Quotes & Proposals" }).click();
    await expect(page).toHaveURL(/\/quotes$/);
    await expect(page.getByTestId("crm-view")).toContainText("Quotes & Proposals");
    await expect(page.getByText("QUO-401")).toBeVisible();
  });
});
