import type { HoldItem, RecommendationVerdict } from "./types";

export function formatStageLabel(stage: string): string {
  if (!stage) return "Unknown";
  return stage
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatCurrency(amount: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString("en-US")} ${currency}`;
  }
}

/**
 * Extracts a displayable monetary amount either directly from the hold record
 * or, when the live ERP hold omits it, from the agent's get_order evidence line.
 */
export function extractHoldAmount(hold: HoldItem): { amount: number; currency: string } | null {
  if (typeof hold.amount === "number" && Number.isFinite(hold.amount)) {
    return { amount: hold.amount, currency: hold.currency || "USD" };
  }
  const orderEvidence = hold.recommendation?.evidence?.find((item) => item.tool === "get_order");
  if (orderEvidence) {
    const match = orderEvidence.summary.match(/order total\s+([0-9]+(?:\.[0-9]+)?)\s*([A-Z]{3})?/i);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed)) {
        return { amount: parsed, currency: (match[2] || "USD").toUpperCase() };
      }
    }
  }
  return null;
}

export function formatHoldAmount(hold: HoldItem): string {
  const extracted = extractHoldAmount(hold);
  if (!extracted) return "—";
  return formatCurrency(extracted.amount, extracted.currency);
}

export function formatAge(createdAt: string | undefined, nowMs: number = Date.now()): string {
  if (!createdAt) return "—";
  const createdMs = Date.parse(createdAt);
  if (Number.isNaN(createdMs)) return "—";
  const diffMs = Math.max(0, nowMs - createdMs);
  const totalMinutes = Math.floor(diffMs / 60_000);
  if (totalMinutes < 1) return "< 1m";
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  return `${minutes}m`;
}

export function formatTimestamp(iso: string | undefined): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(new Date(ms));
}

export function formatRecommendationLabel(verdict: RecommendationVerdict): string {
  switch (verdict) {
    case "release":
      return "Recommend Release";
    case "keep_hold":
      return "Recommend Keep Hold";
    case "escalate":
      return "Recommend Escalate";
  }
}

export function formatConfidence(confidence: number | undefined): string | null {
  if (typeof confidence !== "number" || !Number.isFinite(confidence)) return null;
  const pct = confidence <= 1 ? Math.round(confidence * 100) : Math.round(confidence);
  return `${Math.max(0, Math.min(100, pct))}%`;
}

export function getEffectiveHoldStatus(hold: HoldItem): {
  code: "released" | "rejected" | "awaiting_decision" | "open";
  label: string;
} {
  if (hold.status === "released" || hold.recommendation?.decision?.decision === "approve") {
    return { code: "released", label: "Released" };
  }
  if (hold.recommendation?.decision?.decision === "reject") {
    return { code: "rejected", label: "Rejected (Open)" };
  }
  if (hold.recommendation) {
    return { code: "awaiting_decision", label: "Awaiting Decision" };
  }
  return { code: "open", label: "Open" };
}
