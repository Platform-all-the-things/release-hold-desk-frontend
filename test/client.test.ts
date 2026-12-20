import { describe, expect, it, vi } from "vitest";
import { ApiError, createHttpClient } from "../src/api/client";

describe("createHttpClient", () => {
  it("lists holds using runtime apiBaseUrl and configured stage", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ items: [{ id: "H-2001" }] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const client = createHttpClient("https://api.hold-desk.local/", fetchMock);
    const items = await client.listHolds("credit");

    expect(items).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.hold-desk.local/api/holds?stage=credit",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("posts recommendation requests to /api/holds/:id/recommend", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          holdId: "H-2001",
          recommendation: "release",
          rationale: "Within credit limit",
          evidence: [],
          at: "2026-12-19T10:00:00Z",
          decision: null,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const client = createHttpClient("", fetchMock);
    const rec = await client.requestRecommendation("H-2001");

    expect(rec.recommendation).toBe("release");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/holds/H-2001/recommend",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("sends x-forwarded-user header and decision payload on POST /api/holds/:id/decision", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          holdId: "H-2002",
          recommendation: "keep_hold",
          rationale: "Overdue invoices",
          evidence: [],
          at: "2026-12-19T10:00:00Z",
          decision: {
            decision: "reject",
            by: "kb",
            comment: "Awaiting wire",
            at: "2026-12-19T10:02:00Z",
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const client = createHttpClient("", fetchMock);
    await client.submitDecision("H-2002", {
      decision: "reject",
      comment: "Awaiting wire",
      actor: "kb",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/holds/H-2002/decision",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "x-forwarded-user": "kb",
          "content-type": "application/json",
        }),
        body: JSON.stringify({ decision: "reject", comment: "Awaiting wire" }),
      }),
    );
  });

  it("surfaces backend JSON error messages with status codes", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: "approver identity is required" }), {
        status: 401,
        headers: { "content-type": "application/json" },
      }),
    );

    const client = createHttpClient("", fetchMock);
    await expect(
      client.submitDecision("H-2001", { decision: "approve", actor: "" }),
    ).rejects.toMatchObject<Partial<ApiError>>({
      status: 401,
      message: "approver identity is required",
    });
  });
});
