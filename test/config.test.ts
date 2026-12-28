import { describe, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG, loadRuntimeConfig, normalizeConfig } from "../src/config";

describe("runtime config", () => {
  it("loads /config.json at runtime with no-store caching including theme", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          apiBaseUrl: "https://backend.example.internal/",
          stage: "pricing",
          availableStages: ["credit", "pricing"],
          theme: "themeB",
          mockMode: false,
          actor: "kb",
          environment: "staging",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const cfg = await loadRuntimeConfig(fetchMock);
    expect(fetchMock).toHaveBeenCalledWith(
      "/config.json",
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(cfg).toEqual({
      apiBaseUrl: "https://backend.example.internal",
      stage: "pricing",
      availableStages: ["credit", "pricing"],
      theme: "themeB",
      mockMode: false,
      actor: "kb",
      environment: "staging",
    });
  });

  it("falls back to safe defaults when /config.json is unavailable", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("network down"));
    const cfg = await loadRuntimeConfig(fetchMock);
    expect(cfg).toEqual(DEFAULT_CONFIG);
  });

  it("supports query overrides for mock mode, allowlisted stage, and theme outside production", () => {
    const cfg = normalizeConfig(
      { stage: "credit", availableStages: ["credit", "pricing"], theme: "themeA", mockMode: false },
      { search: "?mock=1&stage=pricing&theme=themeB" },
    );
    expect(cfg.mockMode).toBe(true);
    expect(cfg.stage).toBe("pricing");
    expect(cfg.theme).toBe("themeB");

    const blockedStage = normalizeConfig(
      { stage: "credit", availableStages: ["credit"], theme: "themeA", mockMode: false },
      { search: "?stage=compliance" },
    );
    expect(blockedStage.stage).toBe("credit");
    expect(blockedStage.availableStages).not.toContain("compliance");
  });

  it("disables mock mode and actor overrides in production", () => {
    const cfg = normalizeConfig(
      {
        stage: "credit",
        availableStages: ["credit"],
        theme: "themeA",
        mockMode: true,
        actor: "kb",
        environment: "production",
      },
      { search: "?mock=1&stage=compliance" },
    );
    expect(cfg.mockMode).toBe(false);
    expect(cfg.actor).toBe("");
    expect(cfg.stage).toBe("credit");
  });
});
