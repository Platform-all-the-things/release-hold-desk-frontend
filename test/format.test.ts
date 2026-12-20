import { describe, expect, it } from "vitest";
import {
  extractHoldAmount,
  formatAge,
  formatConfidence,
  formatHoldAmount,
  formatStageLabel,
  getEffectiveHoldStatus,
} from "../src/format";
import type { HoldItem } from "../src/types";

const baseHold: HoldItem = {
  id: "H-2001",
  orderId: "SO-5001",
  customerId: "C-1001",
  stage: "credit",
  status: "open",
  recommendation: null,
};

describe("format helpers", () => {
  it("formats stage labels from arbitrary config values", () => {
    expect(formatStageLabel("credit")).toBe("Credit");
    expect(formatStageLabel("trade_compliance")).toBe("Trade Compliance");
  });

  it("formats hold age relative to a reference timestamp", () => {
    const now = Date.parse("2026-12-19T12:00:00Z");
    expect(formatAge("2026-12-19T11:59:40Z", now)).toBe("< 1m");
    expect(formatAge("2026-12-19T11:25:00Z", now)).toBe("35m");
    expect(formatAge("2026-12-19T08:15:00Z", now)).toBe("3h 45m");
    expect(formatAge("2026-12-17T08:00:00Z", now)).toBe("2d 4h");
    expect(formatAge(undefined, now)).toBe("—");
  });

  it("extracts amount directly or falls back to get_order evidence", () => {
    expect(formatHoldAmount({ ...baseHold, amount: 30000, currency: "USD" })).toBe("$30,000");

    const fromEvidence: HoldItem = {
      ...baseHold,
      recommendation: {
        holdId: "H-2001",
        recommendation: "release",
        rationale: "Within limit",
        evidence: [{ tool: "get_order", summary: "order total 18000 USD" }],
        at: "2026-12-19T10:00:00Z",
        decision: null,
      },
    };
    expect(extractHoldAmount(fromEvidence)).toEqual({ amount: 18000, currency: "USD" });
    expect(formatHoldAmount(fromEvidence)).toBe("$18,000");
    expect(formatHoldAmount(baseHold)).toBe("—");
  });

  it("formats optional confidence values", () => {
    expect(formatConfidence(0.92)).toBe("92%");
    expect(formatConfidence(85)).toBe("85%");
    expect(formatConfidence(undefined)).toBeNull();
  });

  it("computes effective hold status across workflow states", () => {
    expect(getEffectiveHoldStatus(baseHold).code).toBe("open");
    expect(
      getEffectiveHoldStatus({
        ...baseHold,
        recommendation: {
          holdId: "H-2001",
          recommendation: "release",
          rationale: "ok",
          evidence: [],
          at: "2026-12-19T10:00:00Z",
          decision: null,
        },
      }).code,
    ).toBe("awaiting_decision");
    expect(
      getEffectiveHoldStatus({
        ...baseHold,
        recommendation: {
          holdId: "H-2001",
          recommendation: "keep_hold",
          rationale: "overdue",
          evidence: [],
          at: "2026-12-19T10:00:00Z",
          decision: {
            decision: "reject",
            by: "kb",
            comment: "Wait for payment",
            at: "2026-12-19T10:05:00Z",
          },
        },
      }).code,
    ).toBe("rejected");
    expect(getEffectiveHoldStatus({ ...baseHold, status: "released" }).code).toBe("released");
  });
});
