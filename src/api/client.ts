import type { AuditEvent, DecisionInput, HoldItem, RecommendationRecord } from "../types";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export interface HoldDeskClient {
  listHolds(stage: string): Promise<HoldItem[]>;
  requestRecommendation(holdId: string): Promise<RecommendationRecord>;
  submitDecision(holdId: string, input: DecisionInput): Promise<RecommendationRecord>;
  listAudit(): Promise<AuditEvent[]>;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as { error?: string; message?: string };
    if (payload.error) return payload.error;
    if (payload.message) return payload.message;
  } catch {
    // Fall back to HTTP status text.
  }
  return `Request failed with HTTP ${response.status}`;
}

export function createHttpClient(
  apiBaseUrl: string,
  fetchImpl: typeof fetch = fetch,
  options?: { sendActorHeader?: boolean },
): HoldDeskClient {
  const base = apiBaseUrl.replace(/\/+$/, "");
  const sendActorHeader = options?.sendActorHeader ?? true;

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetchImpl(`${base}${path}`, init);
    if (!response.ok) {
      throw new ApiError(response.status, await parseErrorMessage(response));
    }
    return (await response.json()) as T;
  }

  return {
    async listHolds(stage: string): Promise<HoldItem[]> {
      const query = stage ? `?stage=${encodeURIComponent(stage)}` : "";
      const data = await request<{ items: HoldItem[] }>(`/api/holds${query}`, {
        method: "GET",
        headers: { accept: "application/json" },
      });
      return Array.isArray(data.items) ? data.items : [];
    },

    async requestRecommendation(holdId: string): Promise<RecommendationRecord> {
      return request<RecommendationRecord>(
        `/api/holds/${encodeURIComponent(holdId)}/recommend`,
        {
          method: "POST",
          headers: { accept: "application/json" },
        },
      );
    },

    async submitDecision(
      holdId: string,
      input: DecisionInput,
    ): Promise<RecommendationRecord> {
      const headers: Record<string, string> = {
        "content-type": "application/json",
        accept: "application/json",
      };
      const actor = input.actor.trim();
      if (sendActorHeader && actor) {
        headers["x-forwarded-user"] = actor;
      }
      return request<RecommendationRecord>(
        `/api/holds/${encodeURIComponent(holdId)}/decision`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            decision: input.decision,
            comment: input.comment?.trim() || undefined,
          }),
        },
      );
    },

    async listAudit(): Promise<AuditEvent[]> {
      const data = await request<{ items: AuditEvent[] }>("/api/audit", {
        method: "GET",
        headers: { accept: "application/json" },
      });
      return Array.isArray(data.items) ? data.items : [];
    },
  };
}
