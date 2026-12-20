import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function assertNoWcagViolations(page: Page, contextLabel: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    results.violations,
    `Accessibility violations in ${contextLabel}: ${JSON.stringify(results.violations, null, 2)}`,
  ).toEqual([]);
}

test.describe("Hold Desk Approval UI E2E and Accessibility", () => {
  test("L5 happy path: review hold -> request recommendation (no auto-release) -> human confirm -> released + audit trail", async ({
    page,
  }) => {
    await page.goto("/?mock=1");

    await expect(page.getByRole("heading", { name: /Hold Desk/i })).toBeVisible();
    await expect(page.locator("#actor-name")).toHaveText("kb");
    await expect(page.getByText("H-2001").first()).toBeVisible();
    await expect(page.getByText("Northwind Fabrication").first()).toBeVisible();

    // Before a recommendation exists, human approval controls must stay disabled.
    await expect(page.locator("#action-approve")).toBeDisabled();
    await expect(page.locator("#action-reject")).toBeDisabled();

    // Request read-only agent recommendation.
    await page.locator("#request-recommendation").click();
    await expect(page.locator("#rec-verdict-badge")).toContainText(/Release/i);
    await expect(page.locator("#rec-confidence")).toContainText("92%");
    await expect(page.locator("#rec-rationale")).toContainText("within the credit limit");
    await expect(page.getByText("get_customer_credit")).toBeVisible();
    await expect(page.getByText("get_order")).toBeVisible();

    // Agent must never release a hold alone.
    await expect(page.locator("#decision-outcome")).toHaveCount(0);
    await expect(page.locator("#action-approve")).toBeEnabled();
    await expect(page.locator("#action-reject")).toBeEnabled();

    // Explicit human click + confirmation modal.
    await page.locator("#action-approve").click();
    await expect(
      page.getByRole("heading", { name: /Confirm Hold Release Approval/i }),
    ).toBeVisible();
    await page.locator("#decision-note").fill("Confirmed credit exposure and terms.");
    await page.locator("#decision-confirm").click();

    await expect(page.locator("#decision-outcome")).toContainText(
      "Approved and released in ERP",
    );
    await expect(page.locator("#decision-outcome")).toContainText("kb");
    await expect(page.locator("#decision-outcome")).toContainText(
      "Confirmed credit exposure and terms.",
    );

    // Audit trail records both recommendation and human decision.
    await page.getByRole("tab", { name: /Audit Trail/i }).click();
    await expect(page.getByRole("heading", { name: "Desk Audit Trail" })).toBeVisible();
    await expect(page.getByText("H-2001").first()).toBeVisible();
    await expect(page.getByText(/Confirmed credit exposure and terms/i)).toBeVisible();
  });

  test("negative: rejecting a recommendation requires a note and keeps hold open", async ({
    page,
  }) => {
    await page.goto("/?mock=1");

    await page.getByText("H-2002").click();
    await expect(page.getByRole("heading", { name: /Order SO-5002/i })).toBeVisible();

    await page.locator("#request-recommendation").click();
    await expect(page.locator("#rec-verdict-badge")).toContainText(/Keep Hold/i);

    await page.locator("#action-reject").click();
    await expect(
      page.getByRole("heading", { name: /Confirm Recommendation Rejection/i }),
    ).toBeVisible();

    // Attempt submit with blank note -> must be refused.
    await page.locator("#decision-confirm").click();
    await expect(page.locator("#decision-note-error")).toContainText(
      "A reason note is required when rejecting a recommendation.",
    );
    await expect(page.locator("#decision-note")).toHaveAttribute("aria-invalid", "true");

    // Provide required note and confirm -> hold stays open (not released).
    await page.locator("#decision-note").fill("Hold remains until overdue invoices clear.");
    await page.locator("#decision-confirm").click();

    await expect(page.locator("#decision-outcome")).toContainText(
      "Recommendation rejected — hold remains open",
    );
    await expect(page.locator("#decision-outcome")).toContainText(
      "Hold remains until overdue invoices clear.",
    );
  });

  test("negative: approving against a keep_hold recommendation requires an override note", async ({
    page,
  }) => {
    await page.goto("/?mock=1");

    await page.getByText("H-2004").click();
    await page.locator("#request-recommendation").click();
    await expect(page.locator("#rec-verdict-badge")).toContainText(/Keep Hold/i);

    await page.locator("#action-approve").click();
    await expect(page.getByText(/Override notice:/i)).toBeVisible();

    // Blank note must be refused on override.
    await page.locator("#decision-confirm").click();
    await expect(page.locator("#decision-note-error")).toContainText(
      "A justification note is required when approving against the agent recommendation.",
    );
    await expect(page.locator("#decision-outcome")).toHaveCount(0);
  });

  test("negative: missing approver identity blocks release controls", async ({ page }) => {
    await page.route("**/config.json", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          apiBaseUrl: "",
          stage: "credit",
          availableStages: ["credit"],
          theme: "themeA",
          mockMode: false,
          actor: "",
          environment: "staging",
        }),
      });
    });
    await page.route("**/api/holds*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            {
              id: "H-2001",
              orderId: "SO-5001",
              customerId: "C-1001",
              customerName: "Northwind Fabrication",
              amount: 30000,
              currency: "USD",
              stage: "credit",
              reason: "Order pushes exposure close to limit",
              status: "open",
              createdAt: "2026-12-17T08:10:00Z",
              notes: [],
              recommendation: {
                holdId: "H-2001",
                recommendation: "release",
                rationale: "Projected exposure is within limit.",
                evidence: [{ tool: "get_customer_credit", summary: "within limit" }],
                confidence: 0.92,
                at: "2026-12-18T10:00:00Z",
                decision: null,
              },
            },
          ],
        }),
      });
    });
    await page.route("**/api/audit*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [] }),
      });
    });

    await page.goto("/");

    await expect(page.locator("#actor-missing")).toContainText("Not identified");
    await expect(page.getByText(/No approver identity is set/i)).toBeVisible();
    await expect(page.locator("#action-approve")).toBeDisabled();
    await expect(page.locator("#action-reject")).toBeDisabled();
  });

  test("negative: backend failure renders accessible error state without crashing", async ({
    page,
  }) => {
    await page.route("**/config.json", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          apiBaseUrl: "",
          stage: "credit",
          availableStages: ["credit"],
          theme: "themeA",
          mockMode: false,
          actor: "kb",
          environment: "staging",
        }),
      });
    });
    await page.route("**/api/holds*", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "upstream ERP unavailable" }),
      });
    });
    await page.route("**/api/audit*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [] }),
      });
    });

    await page.goto("/");
    await expect(page.getByText(/upstream ERP unavailable/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Retry/i })).toBeVisible();
  });

  test("runtime /config.json loads themeB and switches CSS tokens cleanly to themeA", async ({
    page,
  }) => {
    await page.route("**/config.json", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          apiBaseUrl: "",
          stage: "credit",
          availableStages: ["credit", "pricing"],
          theme: "themeB",
          mockMode: true,
          actor: "kb",
          environment: "staging",
        }),
      });
    });

    await page.goto("/");

    await expect(page.locator("html")).toHaveAttribute("data-theme", "themeB");
    await expect(page.locator("#stage-select")).toBeVisible();

    const themeBBrand = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--fui-brand-primary").trim(),
    );

    await page.locator("#theme-select").selectOption("themeA");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "themeA");

    const themeABrand = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--fui-brand-primary").trim(),
    );
    expect(themeBBrand).not.toEqual("");
    expect(themeABrand).not.toEqual("");
    expect(themeBBrand).not.toEqual(themeABrand);
  });

  test("accessibility (axe-core WCAG 2.1 AA): zero violations across themeA, themeB, and decision dialogs", async ({
    page,
  }) => {
    await page.goto("/?mock=1");
    await expect(page.getByText("H-2001").first()).toBeVisible();
    await assertNoWcagViolations(page, "queue and detail view (themeA)");

    // Request recommendation and check themeB.
    await page.locator("#request-recommendation").click();
    await expect(page.locator("#rec-verdict-badge")).toBeVisible();
    await page.locator("#theme-select").selectOption("themeB");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "themeB");
    await assertNoWcagViolations(page, "recommendation loaded (themeB)");

    // Approve confirmation dialog.
    await page.locator("#action-approve").click();
    await expect(
      page.getByRole("heading", { name: /Confirm Hold Release Approval/i }),
    ).toBeVisible();
    await assertNoWcagViolations(page, "approve confirmation dialog (themeB)");
    await page.locator("#decision-cancel").click();

    // Reject confirmation dialog with validation alert visible.
    await page.locator("#action-reject").click();
    await page.locator("#decision-confirm").click();
    await expect(page.locator("#decision-note-error")).toBeVisible();
    await assertNoWcagViolations(page, "reject dialog with validation alert (themeB)");
  });
});
