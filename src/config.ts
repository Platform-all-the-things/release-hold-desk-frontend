import { DEFAULT_THEME, normalizeTheme } from "@platform-all-the-things/foundation-ui";
import type { RuntimeConfig } from "./types";

export const DEFAULT_CONFIG: RuntimeConfig = {
  apiBaseUrl: "",
  stage: "credit",
  availableStages: ["credit"],
  theme: DEFAULT_THEME,
  mockMode: false,
  actor: "",
  environment: "local",
};

function normalizeStage(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_CONFIG.stage;
  const trimmed = value.trim().toLowerCase();
  return trimmed || DEFAULT_CONFIG.stage;
}

function normalizeStages(value: unknown, activeStage: string): string[] {
  const list = Array.isArray(value)
    ? value
        .map((item) => (typeof item === "string" ? item.trim().toLowerCase() : ""))
        .filter(Boolean)
    : [];
  if (!list.includes(activeStage)) {
    list.unshift(activeStage);
  }
  return Array.from(new Set(list));
}

function normalizeBaseUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\/+$/, "");
}

function readMockQueryOverride(search: string): boolean | null {
  const params = new URLSearchParams(search);
  const raw = params.get("mock");
  if (raw === "1" || raw === "true") return true;
  if (raw === "0" || raw === "false") return false;
  return null;
}

function readStageQueryOverride(search: string): string | null {
  const params = new URLSearchParams(search);
  const raw = params.get("stage");
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  return trimmed || null;
}

function readThemeQueryOverride(search: string): string | null {
  const params = new URLSearchParams(search);
  const raw = params.get("theme");
  if (!raw) return null;
  const trimmed = raw.trim();
  return trimmed || null;
}

export function normalizeConfig(
  raw: Partial<RuntimeConfig> | null | undefined,
  options?: { search?: string; defaultMock?: boolean },
): RuntimeConfig {
  const search = options?.search ?? "";
  const environment =
    typeof raw?.environment === "string" && raw.environment.trim()
      ? raw.environment.trim()
      : DEFAULT_CONFIG.environment;
  const isProd = environment.toLowerCase() === "production";

  const baseStage = normalizeStage(raw?.stage);
  const rawStages = normalizeStages(raw?.availableStages, baseStage);
  const queryStage = readStageQueryOverride(search);
  const stage = queryStage && rawStages.includes(queryStage) ? queryStage : baseStage;
  const availableStages = rawStages;

  const queryTheme = readThemeQueryOverride(search);
  const theme = normalizeTheme(queryTheme ?? raw?.theme, DEFAULT_THEME);

  const queryMock = isProd ? null : readMockQueryOverride(search);
  const mockMode = isProd
    ? false
    : queryMock !== null
      ? queryMock
      : typeof raw?.mockMode === "boolean"
        ? raw.mockMode
        : Boolean(options?.defaultMock);

  const actor = isProd ? "" : typeof raw?.actor === "string" ? raw.actor.trim() : "";

  return {
    apiBaseUrl: normalizeBaseUrl(raw?.apiBaseUrl),
    stage,
    availableStages,
    theme,
    mockMode,
    actor,
    environment,
  };
}

export async function loadRuntimeConfig(
  fetchImpl: typeof fetch = fetch,
  options?: { search?: string; defaultMock?: boolean; configUrl?: string },
): Promise<RuntimeConfig> {
  const configUrl = options?.configUrl ?? "/config.json";
  try {
    const response = await fetchImpl(configUrl, {
      cache: "no-store",
      headers: { accept: "application/json" },
    });
    if (!response.ok) {
      return normalizeConfig(null, options);
    }
    const parsed = (await response.json()) as Partial<RuntimeConfig>;
    return normalizeConfig(parsed, options);
  } catch {
    return normalizeConfig(null, options);
  }
}
