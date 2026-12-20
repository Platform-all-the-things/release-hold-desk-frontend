import {
  AuditTimeline,
  Button,
  Callout,
  type AuditTimelineItem,
} from "@platform-all-the-things/foundation-ui";
import { formatRecommendationLabel, formatTimestamp } from "../format";
import type { AuditEvent } from "../types";

interface AuditPanelProps {
  events: AuditEvent[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onSelectHold?: (holdId: string) => void;
  title?: string;
  compact?: boolean;
}

export function AuditPanel({
  events,
  loading,
  error,
  onRefresh,
  onSelectHold,
  title = "Audit Trail",
  compact = false,
}: AuditPanelProps) {
  const ordered = [...events].reverse();

  const timelineItems: AuditTimelineItem[] = ordered.map((item, idx) => ({
    id: `${item.at}-${item.holdId}-${item.event}-${idx}`,
    badgeLabel:
      item.event === "decided"
        ? item.decision === "approve"
          ? "Approved & Released"
          : "Rejected"
        : "Recommended",
    badgeTone:
      item.event === "decided"
        ? item.decision === "approve"
          ? "success"
          : "danger"
        : "info",
    subject: item.holdId,
    timestamp: formatTimestamp(item.at),
    timestampIso: item.at,
    detail:
      item.event === "recommended" && item.recommendation ? (
        <>
          Agent verdict: <strong>{formatRecommendationLabel(item.recommendation)}</strong>
        </>
      ) : item.event === "decided" ? (
        <>
          Decision by <strong className="fui-mono">{item.by || "unknown"}</strong>
          {item.agentRecommended && (
            <>
              {" "}
              (agent suggested <span>{formatRecommendationLabel(item.agentRecommended)}</span>)
            </>
          )}
          {item.comment && <> — &ldquo;{item.comment}&rdquo;</>}
        </>
      ) : (
        item.event
      ),
  }));

  return (
    <section
      className={compact ? "detail-section" : "fui-surface audit-full-panel"}
      aria-labelledby={compact ? "hold-audit-heading" : "audit-heading"}
    >
      <div className="section-header">
        <div>
          {compact ? (
            <h3 id="hold-audit-heading" className="section-title">
              {title}
            </h3>
          ) : (
            <h2 id="audit-heading" className="panel-title">
              {title}
            </h2>
          )}
          <p className="panel-meta">
            {ordered.length} {ordered.length === 1 ? "event" : "events"} recorded
          </p>
        </div>
        {!compact && (
          <Button
            id="refresh-audit"
            variant="secondary"
            size="sm"
            onClick={onRefresh}
            loading={loading}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </Button>
        )}
      </div>

      {error && (
        <Callout tone="danger" title="Unable to load audit trail">
          {error}
        </Callout>
      )}

      {!error && loading && ordered.length === 0 && (
        <p className="muted-copy" role="status">
          Loading audit events...
        </p>
      )}

      {!error && !loading && (
        <AuditTimeline
          items={timelineItems}
          onSelectSubject={onSelectHold}
          emptyMessage="No audit events recorded yet. Requesting a recommendation or submitting a human decision will appear here."
        />
      )}
    </section>
  );
}
