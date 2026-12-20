import {
  Badge,
  Button,
  Callout,
  FactGrid,
  StateBox,
} from "@platform-all-the-things/foundation-ui";
import {
  formatAge,
  formatConfidence,
  formatHoldAmount,
  formatRecommendationLabel,
  formatStageLabel,
  formatTimestamp,
  getEffectiveHoldStatus,
} from "../format";
import type { AuditEvent, DecisionAction, HoldItem } from "../types";
import { AuditPanel } from "./AuditPanel";
import { recommendationBadgeTone, statusBadgeTone } from "./HoldList";

interface HoldDetailProps {
  hold: HoldItem | null;
  actor: string;
  auditEvents: AuditEvent[];
  auditLoading: boolean;
  auditError: string | null;
  recommending: boolean;
  actionError: string | null;
  onRequestRecommendation: (holdId: string) => void;
  onOpenDecision: (action: DecisionAction) => void;
  onRefreshAudit: () => void;
  nowMs?: number;
}

export function HoldDetail({
  hold,
  actor,
  auditEvents,
  auditLoading,
  auditError,
  recommending,
  actionError,
  onRequestRecommendation,
  onOpenDecision,
  onRefreshAudit,
  nowMs,
}: HoldDetailProps) {
  if (!hold) {
    return (
      <section className="fui-surface detail-panel detail-empty" aria-label="Hold details">
        <StateBox
          variant="empty"
          title="Select a hold to review"
          description="Choose a hold from the queue to inspect ERP facts, request an agent recommendation, and record a named human decision."
        />
      </section>
    );
  }

  const status = getEffectiveHoldStatus(hold);
  const rec = hold.recommendation;
  const decision = rec?.decision ?? null;
  const isDecided = Boolean(decision) || hold.status === "released";
  const confidenceText = formatConfidence(rec?.confidence);
  const canDecide = Boolean(rec) && !isDecided && Boolean(actor.trim());
  const holdAudit = auditEvents.filter((event) => event.holdId === hold.id);

  return (
    <section className="fui-surface detail-panel" aria-labelledby="detail-heading">
      <div className="detail-header">
        <div>
          <div className="detail-eyebrow">
            <span className="fui-mono">{hold.id}</span>
            <span aria-hidden="true">·</span>
            <span>{formatStageLabel(hold.stage)} Stage</span>
          </div>
          <h2 id="detail-heading" className="detail-title">
            Order <span className="fui-mono">{hold.orderId}</span>
          </h2>
        </div>
        <div className="detail-header-badges">
          <Badge tone={statusBadgeTone(status.code)} size="md" dot>
            {status.label}
          </Badge>
        </div>
      </div>

      {actionError && <Callout tone="danger">{actionError}</Callout>}

      {decision && (
        <Callout
          id="decision-outcome"
          tone={decision.decision === "approve" ? "success" : "neutral"}
          title={
            decision.decision === "approve"
              ? "Approved and released in ERP"
              : "Recommendation rejected — hold remains open"
          }
          meta={formatTimestamp(decision.at)}
        >
          Decided by <strong className="fui-mono">{decision.by}</strong>
          {decision.comment ? <> · Note: &ldquo;{decision.comment}&rdquo;</> : null}
        </Callout>
      )}

      <div className="detail-section">
        <h3 className="section-title">Hold Facts</h3>
        <FactGrid
          items={[
            {
              label: "Customer",
              value: hold.customerName || hold.customerId,
              sublabel: hold.customerName ? hold.customerId : undefined,
            },
            {
              label: "Order Amount",
              value: formatHoldAmount(hold),
              mono: true,
              emphasis: true,
            },
            {
              label: "Age",
              value: formatAge(hold.createdAt, nowMs),
              sublabel: hold.createdAt ? formatTimestamp(hold.createdAt) : undefined,
              mono: true,
            },
            {
              label: "Status",
              value: status.label,
              sublabel: hold.releasedBy ? `Released by ${hold.releasedBy}` : undefined,
            },
          ]}
        />

        <div className="reason-box">
          <span className="reason-label">Hold Reason</span>
          <p className="reason-text">{hold.reason || "No reason provided by ERP."}</p>
        </div>

        {hold.notes && hold.notes.length > 0 && (
          <div className="notes-box">
            <span className="reason-label">ERP Notes ({hold.notes.length})</span>
            <ul className="notes-list">
              {hold.notes.map((note, idx) => (
                <li key={`${note.author}-${idx}`} className="note-item">
                  <span className="note-author fui-mono">{note.author}</span>
                  <span className="note-text">{note.text}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="detail-section" aria-live="polite">
        <div className="section-header">
          <div>
            <h3 className="section-title">Agent Recommendation</h3>
            <p className="panel-meta">
              Read-only assessment via <code className="fui-mono">POST /v1/recommend</code> · Never releases alone
            </p>
          </div>
          {!isDecided && (
            <Button
              id="request-recommendation"
              variant="primary"
              onClick={() => onRequestRecommendation(hold.id)}
              loading={recommending}
            >
              {recommending
                ? "Evaluating hold..."
                : rec
                  ? "Re-run Recommendation"
                  : "Request Recommendation"}
            </Button>
          )}
        </div>

        {!rec ? (
          <div className="rec-empty">
            <p className="rec-empty-title">No recommendation recorded yet</p>
            <p className="muted-copy">
              Request an agent recommendation first to gather customer credit and order
              evidence. Human approval controls unlock once a recommendation is recorded.
            </p>
          </div>
        ) : (
          <div className="rec-card">
            <div className="rec-card-top">
              <div className="rec-verdict-group">
                <Badge
                  id="rec-verdict-badge"
                  tone={recommendationBadgeTone(rec.recommendation)}
                  size="md"
                  dot
                >
                  {formatRecommendationLabel(rec.recommendation)}
                </Badge>
                {confidenceText && (
                  <span id="rec-confidence" className="confidence-pill fui-mono">
                    Confidence {confidenceText}
                  </span>
                )}
              </div>
              <time className="fui-mono rec-time" dateTime={rec.at}>
                {formatTimestamp(rec.at)}
              </time>
            </div>

            <div className="rec-block">
              <h4 className="rec-subheading">Justification</h4>
              <p id="rec-rationale" className="rec-rationale">
                {rec.rationale}
              </p>
            </div>

            <div className="rec-block">
              <h4 className="rec-subheading">
                Evidence &amp; Tool Calls ({rec.evidence.length})
              </h4>
              {rec.evidence.length === 0 ? (
                <p className="muted-copy">No tool evidence returned by the agent.</p>
              ) : (
                <ul className="evidence-list">
                  {rec.evidence.map((item, idx) => (
                    <li key={`${item.tool}-${idx}`} className="evidence-item">
                      <code className="evidence-tool fui-mono">{item.tool}</code>
                      <span className="evidence-summary">{item.summary}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="detail-section decision-section">
        <div className="section-header">
          <div>
            <h3 className="section-title">Human Decision</h3>
            <p className="panel-meta">
              {actor ? (
                <>
                  Acting as <strong className="fui-mono">{actor}</strong> (sent via{" "}
                  <code className="fui-mono">x-forwarded-user</code>)
                </>
              ) : (
                "Approver identity is required before recording a decision."
              )}
            </p>
          </div>
        </div>

        {!actor && !isDecided && (
          <Callout tone="warning">
            No approver identity is set. Use <strong>Identify</strong> in the top bar (or
            route through an authenticated gateway) before approving or rejecting.
          </Callout>
        )}

        {!rec && !isDecided && (
          <p className="muted-copy">
            Request an agent recommendation before approving or rejecting this hold.
          </p>
        )}

        <div className="decision-actions">
          <Button
            id="action-approve"
            variant="approve"
            disabled={!canDecide}
            onClick={() => onOpenDecision("approve")}
          >
            Approve &amp; Release Hold
          </Button>
          <Button
            id="action-reject"
            variant="reject"
            disabled={!canDecide}
            onClick={() => onOpenDecision("reject")}
          >
            Reject Recommendation
          </Button>
        </div>
      </div>

      <AuditPanel
        title="Hold Audit Trail"
        events={holdAudit}
        loading={auditLoading}
        error={auditError}
        onRefresh={onRefreshAudit}
        compact
      />
    </section>
  );
}
