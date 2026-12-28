import { applyTheme, type ThemeId } from "@platform-all-the-things/foundation-ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createHttpClient, type HoldDeskClient } from "./api/client";
import { createMockClient } from "./api/mockClient";
import { AuditPanel } from "./components/AuditPanel";
import { DecisionDialog } from "./components/DecisionDialog";
import { Header } from "./components/Header";
import { HoldDetail } from "./components/HoldDetail";
import { HoldList, type QueueFilter } from "./components/HoldList";
import { DEFAULT_CONFIG } from "./config";
import type { AuditEvent, DecisionAction, HoldItem, RuntimeConfig } from "./types";

interface AppProps {
  initialConfig?: RuntimeConfig;
  clientFactory?: (config: RuntimeConfig) => HoldDeskClient;
  nowMs?: number;
}

function defaultClientFactory(config: RuntimeConfig): HoldDeskClient {
  if (config.mockMode && config.environment.toLowerCase() !== "production") {
    return createMockClient();
  }
  return createHttpClient(config.apiBaseUrl, fetch, {
    sendActorHeader: config.environment.toLowerCase() === "local",
  });
}

export function App({
  initialConfig = DEFAULT_CONFIG,
  clientFactory = defaultClientFactory,
  nowMs,
}: AppProps) {
  const isProduction = initialConfig.environment.toLowerCase() === "production";
  const [stage, setStage] = useState(initialConfig.stage);
  const [theme, setTheme] = useState<ThemeId>(initialConfig.theme);
  const [mockMode, setMockMode] = useState(isProduction ? false : initialConfig.mockMode);
  const [actor, setActor] = useState(
    isProduction ? "" : initialConfig.actor || (initialConfig.mockMode ? "kb" : ""),
  );
  const [activeView, setActiveView] = useState<"queue" | "audit">("queue");

  const [holds, setHolds] = useState<HoldItem[]>([]);
  const [sessionDecided, setSessionDecided] = useState<Record<string, HoldItem>>({});
  const [selectedHoldId, setSelectedHoldId] = useState<string | null>(null);
  const [filter, setFilter] = useState<QueueFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [loadingHolds, setLoadingHolds] = useState(true);
  const [holdsError, setHoldsError] = useState<string | null>(null);

  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [recommending, setRecommending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [pendingDecision, setPendingDecision] = useState<DecisionAction | null>(null);
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const effectiveConfig = useMemo<RuntimeConfig>(
    () => ({
      ...initialConfig,
      stage,
      theme,
      mockMode,
      actor,
    }),
    [initialConfig, stage, theme, mockMode, actor],
  );

  const client = useMemo(
    () => clientFactory(effectiveConfig),
    // Recreate client only when API endpoint or mockMode changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clientFactory, effectiveConfig.apiBaseUrl, effectiveConfig.mockMode],
  );

  const sessionDecidedRef = useRef(sessionDecided);
  sessionDecidedRef.current = sessionDecided;

  const mergeWithSessionDecided = useCallback(
    (fetched: HoldItem[], activeStage: string): HoldItem[] => {
      const byId = new Map<string, HoldItem>();
      for (const item of fetched) {
        byId.set(item.id, item);
      }
      for (const decided of Object.values(sessionDecidedRef.current)) {
        if (decided.stage === activeStage && !byId.has(decided.id)) {
          byId.set(decided.id, decided);
        }
      }
      return Array.from(byId.values());
    },
    [],
  );

  const loadAudit = useCallback(async () => {
    setLoadingAudit(true);
    setAuditError(null);
    try {
      const items = await client.listAudit();
      setAuditEvents(items);
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : "Failed to load audit trail");
    } finally {
      setLoadingAudit(false);
    }
  }, [client]);

  const loadHolds = useCallback(async () => {
    setLoadingHolds(true);
    setHoldsError(null);
    setActionError(null);
    try {
      const fetched = await client.listHolds(stage);
      const merged = mergeWithSessionDecided(fetched, stage);
      setHolds(merged);
      setSelectedHoldId((prev) => {
        if (prev && merged.some((h) => h.id === prev)) return prev;
        return merged[0]?.id ?? null;
      });
    } catch (err) {
      setHolds([]);
      setHoldsError(err instanceof Error ? err.message : "Failed to load holds");
    } finally {
      setLoadingHolds(false);
    }
  }, [client, stage, mergeWithSessionDecided]);

  useEffect(() => {
    void loadHolds();
    void loadAudit();
  }, [loadHolds, loadAudit]);

  const selectedHold = useMemo(
    () => holds.find((item) => item.id === selectedHoldId) ?? null,
    [holds, selectedHoldId],
  );

  function handleSelectHold(holdId: string) {
    setSelectedHoldId(holdId);
    setActionError(null);
    setActiveView("queue");
  }

  function handleToggleMockMode() {
    if (isProduction) return;
    setSessionDecided({});
    setSelectedHoldId(null);
    setActionError(null);
    setMockMode((prev) => {
      const next = !prev;
      if (next && !actor) {
        setActor("kb");
      }
      return next;
    });
  }

  function handleEnableMockMode() {
    if (isProduction || mockMode) return;
    setSessionDecided({});
    setSelectedHoldId(null);
    setActionError(null);
    if (!actor) setActor("kb");
    setMockMode(true);
  }

  async function handleRequestRecommendation(holdId: string) {
    setRecommending(true);
    setActionError(null);
    try {
      const rec = await client.requestRecommendation(holdId);
      setHolds((prev) =>
        prev.map((item) => (item.id === holdId ? { ...item, recommendation: rec } : item)),
      );
      await loadAudit();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to request agent recommendation",
      );
    } finally {
      setRecommending(false);
    }
  }

  function handleOpenDecision(action: DecisionAction) {
    setDecisionError(null);
    setActionError(null);
    setPendingDecision(action);
  }

  async function handleConfirmDecision(comment: string) {
    if (!selectedHold || !pendingDecision) return;
    setSubmittingDecision(true);
    setDecisionError(null);
    try {
      const updatedRec = await client.submitDecision(selectedHold.id, {
        decision: pendingDecision,
        comment: comment || undefined,
        actor,
      });
      const updatedHold: HoldItem = {
        ...selectedHold,
        status: pendingDecision === "approve" ? "released" : selectedHold.status,
        releasedBy:
          pendingDecision === "approve"
            ? updatedRec.decision?.by || actor
            : selectedHold.releasedBy,
        recommendation: updatedRec,
      };
      setHolds((prev) =>
        prev.map((item) => (item.id === updatedHold.id ? updatedHold : item)),
      );
      setSessionDecided((prev) => ({ ...prev, [updatedHold.id]: updatedHold }));
      setPendingDecision(null);
      await loadAudit();
    } catch (err) {
      setDecisionError(
        err instanceof Error ? err.message : "Failed to record decision",
      );
    } finally {
      setSubmittingDecision(false);
    }
  }

  return (
    <div className="app-shell" data-theme={theme}>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <Header
        stage={stage}
        availableStages={initialConfig.availableStages}
        onStageChange={(nextStage) => {
          setStage(nextStage);
          setSelectedHoldId(null);
        }}
        theme={theme}
        onThemeChange={setTheme}
        actor={actor}
        onActorChange={setActor}
        mockMode={mockMode}
        onToggleMockMode={handleToggleMockMode}
        environment={initialConfig.environment}
        activeView={activeView}
        onViewChange={setActiveView}
        auditCount={auditEvents.length}
      />

      <main id="main-content" className="workspace">
        {activeView === "queue" ? (
          <div className="split-layout">
            <HoldList
              holds={holds}
              stage={stage}
              selectedHoldId={selectedHoldId}
              onSelectHold={handleSelectHold}
              filter={filter}
              onFilterChange={setFilter}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              loading={loadingHolds}
              error={holdsError}
              onRefresh={() => {
                void loadHolds();
                void loadAudit();
              }}
              mockMode={mockMode}
              onEnableMockMode={isProduction ? undefined : handleEnableMockMode}
              nowMs={nowMs}
            />

            <HoldDetail
              hold={selectedHold}
              actor={actor}
              auditEvents={auditEvents}
              auditLoading={loadingAudit}
              auditError={auditError}
              recommending={recommending}
              actionError={actionError}
              onRequestRecommendation={handleRequestRecommendation}
              onOpenDecision={handleOpenDecision}
              onRefreshAudit={() => {
                void loadAudit();
              }}
              nowMs={nowMs}
            />
          </div>
        ) : (
          <AuditPanel
            title="Desk Audit Trail"
            events={auditEvents}
            loading={loadingAudit}
            error={auditError}
            onRefresh={() => {
              void loadAudit();
            }}
            onSelectHold={handleSelectHold}
          />
        )}
      </main>

      {selectedHold && pendingDecision && (
        <DecisionDialog
          hold={selectedHold}
          action={pendingDecision}
          actor={actor}
          submitting={submittingDecision}
          error={decisionError}
          onCancel={() => setPendingDecision(null)}
          onConfirm={handleConfirmDecision}
        />
      )}
    </div>
  );
}
