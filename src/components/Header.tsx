import {
  AppHeader,
  Badge,
  Button,
  Tabs,
  THEMES,
  type ThemeId,
} from "@platform-all-the-things/foundation-ui";
import { useState, type FormEvent } from "react";
import { formatStageLabel } from "../format";

interface HeaderProps {
  stage: string;
  availableStages: string[];
  onStageChange: (stage: string) => void;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  actor: string;
  onActorChange: (actor: string) => void;
  mockMode: boolean;
  onToggleMockMode: () => void;
  environment: string;
  activeView: "queue" | "audit";
  onViewChange: (view: "queue" | "audit") => void;
  auditCount: number;
}

export function Header({
  stage,
  availableStages,
  onStageChange,
  theme,
  onThemeChange,
  actor,
  onActorChange,
  mockMode,
  onToggleMockMode,
  environment,
  activeView,
  onViewChange,
  auditCount,
}: HeaderProps) {
  const [editingActor, setEditingActor] = useState(false);
  const [draftActor, setDraftActor] = useState(actor);

  function handleOpenEdit() {
    setDraftActor(actor);
    setEditingActor(true);
  }

  function handleSaveActor(event: FormEvent) {
    event.preventDefault();
    onActorChange(draftActor.trim());
    setEditingActor(false);
  }

  return (
    <AppHeader
      className="topbar"
      mark="HD"
      title="Hold Desk"
      subtitle="Governed order-to-cash review · Human approval required"
      leftSlot={
        <>
          <div className="stage-control">
            <label htmlFor="stage-select" className="control-label">
              Stage
            </label>
            {availableStages.length > 1 ? (
              <select
                id="stage-select"
                className="stage-select"
                value={stage}
                onChange={(event) => onStageChange(event.target.value)}
              >
                {availableStages.map((option) => (
                  <option key={option} value={option}>
                    {formatStageLabel(option)}
                  </option>
                ))}
              </select>
            ) : (
              <Badge id="stage-badge" tone="brand" dot>
                {formatStageLabel(stage)}
              </Badge>
            )}
          </div>

          <Tabs
            ariaLabel="Primary views"
            activeId={activeView}
            onChange={(next) => onViewChange(next as "queue" | "audit")}
            items={[
              { id: "queue", label: "Holds Queue" },
              { id: "audit", label: "Audit Trail", count: auditCount },
            ]}
          />
        </>
      }
      rightSlot={
        <>
          <div className="theme-control">
            <label htmlFor="theme-select" className="control-label">
              Theme
            </label>
            <select
              id="theme-select"
              className="stage-select"
              value={theme}
              onChange={(event) => onThemeChange(event.target.value as ThemeId)}
              aria-label="Select theme"
            >
              {THEMES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <Badge tone="neutral" title="Runtime environment">
            {environment.toUpperCase()}
          </Badge>

          {mockMode && (
            <Badge tone="warning" dot role="status">
              Mock API
            </Badge>
          )}

          {environment.toLowerCase() !== "production" && (
            <Button
              id="toggle-mock-mode"
              variant="ghost"
              size="sm"
              onClick={onToggleMockMode}
              aria-pressed={mockMode}
              title={
                mockMode
                  ? "Switch from local mock API to configured backend API"
                  : "Switch to built-in mock API for offline review"
              }
            >
              {mockMode ? "Use Live API" : "Use Mock API"}
            </Button>
          )}

          <div className="actor-box" aria-live="polite">
            {editingActor ? (
              <form className="actor-form" onSubmit={handleSaveActor}>
                <label htmlFor="actor-input" className="sr-only">
                  Acting approver username
                </label>
                <input
                  id="actor-input"
                  type="text"
                  className="actor-input"
                  value={draftActor}
                  onChange={(event) => setDraftActor(event.target.value)}
                  placeholder="e.g. kb or alice@corp"
                  autoFocus
                />
                <Button id="actor-save" type="submit" variant="primary" size="sm">
                  Set
                </Button>
                <Button
                  id="actor-cancel"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditingActor(false)}
                >
                  Cancel
                </Button>
              </form>
            ) : (
              <div className="actor-display">
                <span className="actor-label">Acting as</span>
                {actor ? (
                  <span id="actor-name" className="actor-value fui-mono">
                    {actor}
                  </span>
                ) : (
                  <Badge id="actor-missing" tone="warning">
                    Not identified
                  </Badge>
                )}
                <Button
                  id="actor-edit"
                  variant="ghost"
                  size="sm"
                  onClick={handleOpenEdit}
                >
                  {actor ? "Change" : "Identify"}
                </Button>
              </div>
            )}
          </div>
        </>
      }
    />
  );
}
