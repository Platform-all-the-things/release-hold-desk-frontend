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

  it("supports query overrides for mock mode, stage, and theme", () => {
    const cfg = normalizeConfig(
      { stage: "credit", availableStages: ["credit"], theme: "themeA", mockMode: false },
      { search: "?mock=1&stage=compliance&theme=themeB" },
    );
    expect(cfg.mockMode).toBe(true);
    expect(cfg.stage).toBe("compliance");
    expect(cfg.theme).toBe("themeB");
    expect(cfg.availableStages).toContain("compliance");
    expect(cfg.availableStages).toContain("credit");
  });
});
