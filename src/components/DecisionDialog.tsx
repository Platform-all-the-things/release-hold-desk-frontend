import { Button, Callout, Dialog, FactGrid } from "@platform-all-the-things/foundation-ui";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatHoldAmount, formatRecommendationLabel } from "../format";
import type { DecisionAction, HoldItem } from "../types";

interface DecisionDialogProps {
  hold: HoldItem;
  action: DecisionAction;
  actor: string;
  submitting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (comment: string) => void;
}

export function DecisionDialog({
  hold,
  action,
  actor,
  submitting,
  error,
  onCancel,
  onConfirm,
}: DecisionDialogProps) {
  const [note, setNote] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const rec = hold.recommendation;
  const isApprove = action === "approve";
  const isOverride = isApprove && rec !== null && rec.recommendation !== "release";
  const noteRequired = !isApprove || isOverride;

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = note.trim();
    if (noteRequired && !trimmed) {
      setValidationError(
        isApprove
          ? "A justification note is required when approving against the agent recommendation."
          : "A reason note is required when rejecting a recommendation.",
      );
      textareaRef.current?.focus();
      return;
    }
    setValidationError(null);
    onConfirm(trimmed);
  }

  return (
    <Dialog
      open
      title={isApprove ? "Confirm Hold Release Approval" : "Confirm Recommendation Rejection"}
      description={
        isApprove
          ? "Confirming sends a release instruction to the ERP under your identity. This action is audited and cannot be undone from Hold Desk."
          : "Confirming records your rejection in the audit trail and keeps the hold open in the ERP."
      }
      onClose={onCancel}
      disableClose={submitting}
      footer={
        <>
          <Button
            id="decision-cancel"
            variant="secondary"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            id="decision-confirm"
            type="submit"
            form="decision-form"
            variant={isApprove ? "approve" : "reject"}
            loading={submitting}
          >
            {submitting
              ? "Recording decision..."
              : isApprove
                ? "Confirm & Release Hold"
                : "Confirm Rejection"}
          </Button>
        </>
      }
    >
      {isOverride && rec && (
        <Callout tone="warning" title="Override notice:">
          The agent recommended <span>{formatRecommendationLabel(rec.recommendation)}</span>.
          Approving will still release the hold in the ERP and requires an explicit justification
          note.
        </Callout>
      )}

      <FactGrid
        items={[
          { label: "Hold", value: hold.id, mono: true },
          { label: "Order", value: hold.orderId, mono: true },
          {
            label: "Customer",
            value: hold.customerName
              ? `${hold.customerName} (${hold.customerId})`
              : hold.customerId,
          },
          { label: "Amount", value: formatHoldAmount(hold), mono: true },
          { label: "Acting Approver", value: actor, mono: true },
          {
            label: "Agent Verdict",
            value: rec ? formatRecommendationLabel(rec.recommendation) : "None",
          },
        ]}
      />

      <form id="decision-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="decision-note" className="field-label">
            {isApprove ? "Approval note" : "Rejection reason"}{" "}
            <span className={noteRequired ? "field-required" : "field-optional"}>
              {noteRequired ? "(required)" : "(optional)"}
            </span>
          </label>
          <textarea
            ref={textareaRef}
            id="decision-note"
            className="textarea"
            rows={3}
            required={noteRequired}
            aria-invalid={Boolean(validationError)}
            aria-describedby={validationError ? "decision-note-error" : "decision-note-help"}
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder={
              isApprove
                ? isOverride
                  ? "Explain why this hold should be released despite the agent recommendation..."
                  : "Optional note to record alongside the agent rationale..."
                : "Explain why you are rejecting the recommendation and keeping this hold open..."
            }
          />
          {validationError ? (
            <p id="decision-note-error" className="field-error" role="alert">
              {validationError}
            </p>
          ) : (
            <p id="decision-note-help" className="field-help">
              Recorded with approver header{" "}
              <code className="fui-mono">x-forwarded-user: {actor}</code>.
            </p>
          )}
        </div>

        {error && <Callout tone="danger">{error}</Callout>}
      </form>
    </Dialog>
  );
}
