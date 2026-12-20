import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { App } from "../src/App";
import type { HoldDeskClient } from "../src/api/client";
import { createMockClient } from "../src/api/mockClient";
import type { RuntimeConfig } from "../src/types";

const mockConfig: RuntimeConfig = {
  apiBaseUrl: "",
  stage: "credit",
  availableStages: ["credit"],
  theme: "themeA",
  mockMode: true,
  actor: "kb",
  environment: "local",
};

const fixedNowMs = Date.parse("2026-12-19T12:00:00Z");

describe("Hold Desk UI", () => {
  it("loads credit holds, requests recommendation without releasing, and approves via confirmation modal", async () => {
    const user = userEvent.setup();
    render(
      <App
        initialConfig={mockConfig}
        clientFactory={() =>
          createMockClient({ delayMs: 0, now: () => "2026-12-19T12:00:00Z" })
        }
        nowMs={fixedNowMs}
      />,
    );

    // Queue renders holds with order, customer, amount, age, and acting user.
    expect(await screen.findByRole("button", { name: /SO-5001/i })).toBeInTheDocument();
    expect(screen.getAllByText("Northwind Fabrication").length).toBeGreaterThan(0);
    expect(screen.getAllByText("$30,000").length).toBeGreaterThan(0);
    expect(screen.getByText("kb", { selector: "#actor-name" })).toBeInTheDocument();

    // Approve and Reject must be disabled until a recommendation exists.
    expect(screen.getByRole("button", { name: /Approve & Release Hold/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Reject Recommendation/i })).toBeDisabled();

    // Request agent recommendation.
    await user.click(screen.getByRole("button", { name: /Request Recommendation/i }));

    // Recommendation, rationale, tool evidence, and confidence render; hold stays open.
    expect(
      await screen.findByText("Recommend Release", { selector: "#rec-verdict-badge" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/projected exposure 214000/i)).toBeInTheDocument();
    expect(screen.getByText("get_customer_credit")).toBeInTheDocument();
    expect(screen.getByText("Confidence 92%")).toBeInTheDocument();
    expect(screen.queryByText(/Approved and released in ERP/i)).not.toBeInTheDocument();

    // Explicit human click opens confirmation dialog (no immediate release).
    await user.click(screen.getByRole("button", { name: /Approve & Release Hold/i }));
    const dialog = screen.getByRole("dialog", { name: /Confirm Hold Release Approval/i });
    expect(within(dialog).getByText("H-2001")).toBeInTheDocument();
    expect(within(dialog).getByText("kb")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: /Confirm & Release Hold/i }));

    // Resulting status and audit trail update.
    expect(await screen.findByText(/Approved and released in ERP/i)).toBeInTheDocument();
    expect(screen.getByText("Approved & Released")).toBeInTheDocument();
  });

  it("switches foundation-ui runtime theme between themeA and themeB", async () => {
    const user = userEvent.setup();
    render(
      <App
        initialConfig={mockConfig}
        clientFactory={() => createMockClient({ delayMs: 0 })}
        nowMs={fixedNowMs}
      />,
    );

    expect(await screen.findByRole("button", { name: /SO-5001/i })).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe("themeA");

    await user.selectOptions(screen.getByLabelText(/Select theme/i), "themeB");
    expect(document.documentElement.dataset.theme).toBe("themeB");
  });

  it("requires a reason note on reject and keeps the hold open", async () => {
    const user = userEvent.setup();
    render(
      <App
        initialConfig={mockConfig}
        clientFactory={() =>
          createMockClient({ delayMs: 0, now: () => "2026-12-19T12:00:00Z" })
        }
        nowMs={fixedNowMs}
      />,
    );

    const holdRow = await screen.findByRole("button", { name: /SO-5002/i });
    await user.click(holdRow);

    await user.click(screen.getByRole("button", { name: /Request Recommendation/i }));
    expect(
      await screen.findByText("Recommend Keep Hold", { selector: "#rec-verdict-badge" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Reject Recommendation/i }));
    const dialog = screen.getByRole("dialog", { name: /Confirm Recommendation Rejection/i });
    await user.click(within(dialog).getByRole("button", { name: /Confirm Rejection/i }));

    expect(
      within(dialog).getByText(/A reason note is required when rejecting/i),
    ).toBeInTheDocument();

    await user.type(
      within(dialog).getByLabelText(/Rejection reason/i),
      "Escalating to regional credit officer first",
    );
    await user.click(within(dialog).getByRole("button", { name: /Confirm Rejection/i }));

    expect(
      await screen.findByText(/Recommendation rejected — hold remains open/i),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Escalating to regional credit officer first/i).length,
    ).toBeGreaterThan(0);
  });

  it("requires an override justification when approving against a keep_hold recommendation", async () => {
    const user = userEvent.setup();
    render(
      <App
        initialConfig={mockConfig}
        clientFactory={() =>
          createMockClient({ delayMs: 0, now: () => "2026-12-19T12:00:00Z" })
        }
        nowMs={fixedNowMs}
      />,
    );

    await user.click(await screen.findByRole("button", { name: /SO-5002/i }));
    await user.click(screen.getByRole("button", { name: /Request Recommendation/i }));
    expect(
      await screen.findByText("Recommend Keep Hold", { selector: "#rec-verdict-badge" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Approve & Release Hold/i }));
    const dialog = screen.getByRole("dialog", { name: /Confirm Hold Release Approval/i });
    expect(within(dialog).getByText(/Override notice:/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: /Confirm & Release Hold/i }));
    expect(
      within(dialog).getByText(/justification note is required when approving against/i),
    ).toBeInTheDocument();
  });

  it("blocks decision actions until an acting approver identity is present", async () => {
    const user = userEvent.setup();
    render(
      <App
        initialConfig={{ ...mockConfig, actor: "", mockMode: false }}
        clientFactory={() => createMockClient({ delayMs: 0 })}
        nowMs={fixedNowMs}
      />,
    );

    expect(await screen.findByText("Not identified")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Request Recommendation/i }));
    expect(
      await screen.findByText("Recommend Release", { selector: "#rec-verdict-badge" }),
    ).toBeInTheDocument();

    expect(screen.getByRole("button", { name: /Approve & Release Hold/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Reject Recommendation/i })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /^Identify$/i }));
    await user.type(screen.getByLabelText(/Acting approver username/i), "alice");
    await user.click(screen.getByRole("button", { name: /^Set$/i }));

    expect(screen.getByRole("button", { name: /Approve & Release Hold/i })).toBeEnabled();
  });

  it("uses stage from runtime config and renders clear empty and error states", async () => {
    const emptyClient: HoldDeskClient = {
      listHolds: vi.fn().mockResolvedValue([]),
      requestRecommendation: vi.fn(),
      submitDecision: vi.fn(),
      listAudit: vi.fn().mockResolvedValue([]),
    };

    const { unmount } = render(
      <App
        initialConfig={{
          apiBaseUrl: "",
          stage: "pricing",
          availableStages: ["credit", "pricing"],
          theme: "themeA",
          mockMode: false,
          actor: "kb",
          environment: "staging",
        }}
        clientFactory={() => emptyClient}
      />,
    );

    expect(await screen.findByText(/No open pricing holds/i)).toBeInTheDocument();
    expect(emptyClient.listHolds).toHaveBeenCalledWith("pricing");
    unmount();

    const failingClient: HoldDeskClient = {
      listHolds: vi.fn().mockRejectedValue(new Error("Backend offline (502)")),
      requestRecommendation: vi.fn(),
      submitDecision: vi.fn(),
      listAudit: vi.fn().mockResolvedValue([]),
    };

    render(
      <App
        initialConfig={{ ...mockConfig, mockMode: false }}
        clientFactory={() => failingClient}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Backend offline \(502\)/i);
    });
    expect(screen.getByRole("button", { name: /Retry/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Switch to Mock API/i })).toBeInTheDocument();
  });
});
