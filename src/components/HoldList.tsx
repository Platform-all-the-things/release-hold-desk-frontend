import { Badge, Button, StateBox, type BadgeTone } from "@platform-all-the-things/foundation-ui";
import type { KeyboardEvent } from "react";
import {
  formatAge,
  formatHoldAmount,
  formatRecommendationLabel,
  formatStageLabel,
  getEffectiveHoldStatus,
} from "../format";
import type { HoldItem, RecommendationVerdict } from "../types";

export type QueueFilter = "all" | "needs_recommendation" | "awaiting_decision" | "decided";

interface HoldListProps {
  holds: HoldItem[];
  stage: string;
  selectedHoldId: string | null;
  onSelectHold: (holdId: string) => void;
  filter: QueueFilter;
  onFilterChange: (filter: QueueFilter) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  mockMode: boolean;
  onEnableMockMode?: () => void;
  nowMs?: number;
}

const FILTER_OPTIONS: { id: QueueFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "needs_recommendation", label: "Needs Rec" },
  { id: "awaiting_decision", label: "Awaiting Decision" },
  { id: "decided", label: "Decided" },
];

export function statusBadgeTone(
  code: ReturnType<typeof getEffectiveHoldStatus>["code"],
): BadgeTone {
  switch (code) {
    case "released":
      return "success";
    case "rejected":
      return "danger";
    case "awaiting_decision":
      return "info";
    case "open":
      return "neutral";
  }
}

export function recommendationBadgeTone(verdict: RecommendationVerdict): BadgeTone {
  switch (verdict) {
    case "release":
      return "success";
    case "keep_hold":
      return "danger";
    case "escalate":
      return "warning";
  }
}

export function filterHolds(
  holds: HoldItem[],
  filter: QueueFilter,
  searchQuery: string,
): HoldItem[] {
  const q = searchQuery.trim().toLowerCase();
  return holds.filter((hold) => {
    const status = getEffectiveHoldStatus(hold);
    if (filter === "needs_recommendation" && status.code !== "open") return false;
    if (filter === "awaiting_decision" && status.code !== "awaiting_decision") return false;
    if (filter === "decided" && status.code !== "released" && status.code !== "rejected") {
      return false;
    }
    if (!q) return true;
    const haystack = [
      hold.id,
      hold.orderId,
      hold.customerId,
      hold.customerName || "",
      hold.reason || "",
      hold.recommendation?.recommendation || "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function HoldList({
  holds,
  stage,
  selectedHoldId,
  onSelectHold,
  filter,
  onFilterChange,
  searchQuery,
  onSearchChange,
  loading,
  error,
  onRefresh,
  mockMode,
  onEnableMockMode,
  nowMs,
}: HoldListProps) {
  const visibleHolds = filterHolds(holds, filter, searchQuery);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (visibleHolds.length === 0) return;
    let nextIndex: number | null = null;
    if (event.key === "ArrowDown") {
      nextIndex = (index + 1) % visibleHolds.length;
    } else if (event.key === "ArrowUp") {
      nextIndex = (index - 1 + visibleHolds.length) % visibleHolds.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = visibleHolds.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      const targetHold = visibleHolds[nextIndex];
      onSelectHold(targetHold.id);
      const nextEl = document.getElementById(`hold-row-${targetHold.id}`);
      nextEl?.focus();
    }
  }

  return (
    <section className="fui-surface queue-panel" aria-labelledby="queue-heading">
      <div className="panel-header">
        <div>
          <h2 id="queue-heading" className="panel-title">
            {formatStageLabel(stage)} Holds
          </h2>
          <p className="panel-meta">
            {visibleHolds.length} of {holds.length} shown
          </p>
        </div>
        <Button
          id="refresh-holds"
          variant="secondary"
          size="sm"
          onClick={onRefresh}
          loading={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      <div className="queue-controls">
        <div className="search-wrap">
          <label htmlFor="hold-search" className="sr-only">
            Filter holds by ID, order, customer, or reason
          </label>
          <input
            id="hold-search"
            type="search"
            className="search-input"
            placeholder="Search order, customer, hold ID, or reason..."
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </div>

        <div className="filter-pills" role="group" aria-label="Filter holds by review state">
          {FILTER_OPTIONS.map((option) => (
            <button
              key={option.id}
              id={`filter-${option.id}`}
              type="button"
              className={`filter-pill ${filter === option.id ? "is-active" : ""}`}
              aria-pressed={filter === option.id}
              onClick={() => onFilterChange(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="state-pad">
          <StateBox
            variant="error"
            title="Unable to load holds"
            description={error}
            actions={
              <>
                <Button id="retry-load" variant="primary" size="sm" onClick={onRefresh}>
                  Retry
                </Button>
                {!mockMode && onEnableMockMode && (
                  <Button
                    id="fallback-mock"
                    variant="secondary"
                    size="sm"
                    onClick={onEnableMockMode}
                  >
                    Switch to Mock API
                  </Button>
                )}
              </>
            }
          />
        </div>
      )}

      {!error && loading && holds.length === 0 && (
        <div className="state-pad">
          <StateBox
            variant="loading"
            title={`Loading ${formatStageLabel(stage).toLowerCase()} holds`}
            description="Fetching open holds and recorded agent recommendations."
          />
        </div>
      )}

      {!error && !loading && visibleHolds.length === 0 && (
        <div className="state-pad">
          <StateBox
            variant="empty"
            title={
              holds.length === 0
                ? `No open ${formatStageLabel(stage).toLowerCase()} holds`
                : "No holds match the current filter"
            }
            description={
              holds.length === 0
                ? "All holds for this stage are clear or handled."
                : "Adjust the search query or review filter to see other holds."
            }
            actions={
              holds.length > 0 ? (
                <Button
                  id="clear-filters"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onFilterChange("all");
                    onSearchChange("");
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        </div>
      )}

      {!error && visibleHolds.length > 0 && (
        <ul className="hold-list" aria-label={`${formatStageLabel(stage)} holds list`}>
          {visibleHolds.map((hold, index) => {
            const isSelected = hold.id === selectedHoldId;
            const status = getEffectiveHoldStatus(hold);
            const amount = formatHoldAmount(hold);
            const age = formatAge(hold.createdAt, nowMs);

            return (
              <li key={hold.id} className="hold-list-item">
                <button
                  id={`hold-row-${hold.id}`}
                  type="button"
                  className={`hold-row ${isSelected ? "is-selected" : ""}`}
                  aria-current={isSelected ? "true" : undefined}
                  onClick={() => onSelectHold(hold.id)}
                  onKeyDown={(event) => handleKeyDown(event, index)}
                >
                  <div className="hold-row-top">
                    <div className="hold-row-ids">
                      <span className="hold-order fui-mono">{hold.orderId}</span>
                      <span className="hold-id fui-mono">{hold.id}</span>
                    </div>
                    <span className="hold-amount fui-mono">{amount}</span>
                  </div>

                  <div className="hold-row-customer">
                    <span className="customer-name">
                      {hold.customerName ? hold.customerName : hold.customerId}
                    </span>
                    {hold.customerName && (
                      <span className="customer-id fui-mono">{hold.customerId}</span>
                    )}
                  </div>

                  <p className="hold-row-reason">
                    {hold.reason || "No hold reason recorded"}
                  </p>

                  <div className="hold-row-footer">
                    <div className="hold-row-badges">
                      <Badge tone={statusBadgeTone(status.code)} dot>
                        {status.label}
                      </Badge>
                      {hold.recommendation && (
                        <Badge tone={recommendationBadgeTone(hold.recommendation.recommendation)}>
                          {formatRecommendationLabel(hold.recommendation.recommendation)}
                        </Badge>
                      )}
                    </div>
                    <span
                      className="hold-age fui-mono"
                      title={hold.createdAt || "Created time unavailable"}
                    >
                      Age {age}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
