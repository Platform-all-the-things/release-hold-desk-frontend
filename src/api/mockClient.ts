import { ApiError, type HoldDeskClient } from "./client";
import type {
  AuditEvent,
  DecisionInput,
  HoldItem,
  RecommendationRecord,
  RecommendationVerdict,
} from "../types";

interface MockCustomer {
  id: string;
  name: string;
  creditLimit: number;
  openExposure: number;
  riskTier: string;
  overdueCount: number;
  overdueAmount: number;
}

interface MockOrder {
  id: string;
  total: number;
  currency: string;
}

interface MockSeedData {
  holds: HoldItem[];
  customers: Record<string, MockCustomer>;
  orders: Record<string, MockOrder>;
}

// Fictional seed data mirrored from release-erp-mock so local UI reviews match the demo.
function createSeedData(): MockSeedData {
  const customers: Record<string, MockCustomer> = {
    "C-1001": {
      id: "C-1001",
      name: "Northwind Fabrication",
      creditLimit: 250000,
      openExposure: 184000,
      riskTier: "B",
      overdueCount: 0,
      overdueAmount: 0,
    },
    "C-1002": {
      id: "C-1002",
      name: "Contoso Marine Supply",
      creditLimit: 120000,
      openExposure: 131500,
      riskTier: "C",
      overdueCount: 2,
      overdueAmount: 87500,
    },
    "C-1003": {
      id: "C-1003",
      name: "Fabrikam Textiles",
      creditLimit: 80000,
      openExposure: 22000,
      riskTier: "A",
      overdueCount: 0,
      overdueAmount: 0,
    },
    "C-1004": {
      id: "C-1004",
      name: "Tailspin Components",
      creditLimit: 60000,
      openExposure: 59500,
      riskTier: "D",
      overdueCount: 1,
      overdueAmount: 59500,
    },
    "C-1005": {
      id: "C-1005",
      name: "Woodgrove Hydraulics",
      creditLimit: 50000,
      openExposure: 48000,
      riskTier: "B",
      overdueCount: 0,
      overdueAmount: 0,
    },
  };

  const orders: Record<string, MockOrder> = {
    "SO-5001": { id: "SO-5001", total: 30000, currency: "USD" },
    "SO-5002": { id: "SO-5002", total: 18000, currency: "USD" },
    "SO-5003": { id: "SO-5003", total: 9000, currency: "USD" },
    "SO-5004": { id: "SO-5004", total: 12000, currency: "USD" },
    "SO-5005": { id: "SO-5005", total: 9000, currency: "USD" },
  };

  const holds: HoldItem[] = [
    {
      id: "H-2001",
      orderId: "SO-5001",
      customerId: "C-1001",
      customerName: "Northwind Fabrication",
      amount: 30000,
      currency: "USD",
      stage: "credit",
      reason: "Order pushes exposure close to limit",
      status: "open",
      createdAt: "2026-12-17T08:10:00Z",
      notes: [],
      recommendation: null,
    },
    {
      id: "H-2002",
      orderId: "SO-5002",
      customerId: "C-1002",
      customerName: "Contoso Marine Supply",
      amount: 18000,
      currency: "USD",
      stage: "credit",
      reason: "Exposure above credit limit; overdue invoices",
      status: "open",
      createdAt: "2026-12-17T09:30:00Z",
      notes: [],
      recommendation: null,
    },
    {
      id: "H-2003",
      orderId: "SO-5003",
      customerId: "C-1003",
      customerName: "Fabrikam Textiles",
      amount: 9000,
      currency: "USD",
      stage: "credit",
      reason: "New order flagged by automatic limit check",
      status: "open",
      createdAt: "2026-12-18T07:45:00Z",
      notes: [],
      recommendation: null,
    },
    {
      id: "H-2004",
      orderId: "SO-5004",
      customerId: "C-1004",
      customerName: "Tailspin Components",
      amount: 12000,
      currency: "USD",
      stage: "credit",
      reason: "Prepay customer with overdue balance",
      status: "open",
      createdAt: "2026-12-18T10:05:00Z",
      notes: [],
      recommendation: null,
    },
    {
      id: "H-2005",
      orderId: "SO-5005",
      customerId: "C-1005",
      customerName: "Woodgrove Hydraulics",
      amount: 9000,
      currency: "USD",
      stage: "credit",
      reason: "Projected exposure exceeds credit limit without overdue invoices",
      status: "open",
      createdAt: "2026-12-19T06:20:00Z",
      notes: [],
      recommendation: null,
    },
  ];

  return { holds, customers, orders };
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function createMockClient(options?: {
  delayMs?: number;
  now?: () => string;
}): HoldDeskClient {
  const delayMs = options?.delayMs ?? 120;
  const now = options?.now ?? (() => new Date().toISOString());
  const { holds, customers, orders } = createSeedData();
  const audit: AuditEvent[] = [];

  const wait = () =>
    delayMs > 0 ? new Promise((resolve) => setTimeout(resolve, delayMs)) : Promise.resolve();

  return {
    async listHolds(stage: string): Promise<HoldItem[]> {
      await wait();
      return clone(
        holds.filter((hold) => hold.stage === stage && hold.status === "open"),
      );
    },

    async requestRecommendation(holdId: string): Promise<RecommendationRecord> {
      await wait();
      const hold = holds.find((item) => item.id === holdId);
      if (!hold) throw new ApiError(404, `Hold ${holdId} not found`);
      if (hold.status !== "open") throw new ApiError(409, "hold is not open");

      const cust = customers[hold.customerId];
      const order = orders[hold.orderId];
      const projected = cust.openExposure + order.total;

      const evidence = [
        {
          tool: "get_customer_credit",
          summary: `limit ${cust.creditLimit}, exposure ${cust.openExposure}, tier ${cust.riskTier}, overdue ${cust.overdueAmount}`,
        },
        {
          tool: "get_order",
          summary: `order total ${order.total} ${order.currency}`,
        },
      ];

      let recommendation: RecommendationVerdict;
      let rationale: string;
      let confidence: number;

      if (cust.overdueCount > 0 || cust.riskTier === "D") {
        recommendation = "keep_hold";
        rationale = `Customer has ${cust.overdueCount} overdue invoice(s) totalling ${cust.overdueAmount} (risk tier ${cust.riskTier}). Keep the hold until payment is received.`;
        confidence = 0.94;
      } else if (projected > cust.creditLimit) {
        recommendation = "escalate";
        rationale = `No overdue balance, but projected exposure ${projected} exceeds the credit limit ${cust.creditLimit}. A credit manager should decide.`;
        confidence = 0.86;
      } else {
        recommendation = "release";
        rationale = `No overdue balance and projected exposure ${projected} is within the credit limit ${cust.creditLimit}.`;
        confidence = 0.92;
      }

      const timestamp = now();
      const record: RecommendationRecord = {
        holdId,
        recommendation,
        rationale,
        evidence,
        confidence,
        at: timestamp,
        decision: null,
      };
      hold.recommendation = record;
      hold.notes = [
        ...(hold.notes || []),
        {
          author: "hold-desk-backend",
          text: `Recommendation: ${recommendation}. ${rationale}`,
          at: timestamp,
        },
      ];
      audit.push({
        at: timestamp,
        event: "recommended",
        holdId,
        recommendation,
      });

      return clone(record);
    },

    async submitDecision(
      holdId: string,
      input: DecisionInput,
    ): Promise<RecommendationRecord> {
      await wait();
      const by = input.actor.trim();
      if (!by) throw new ApiError(401, "approver identity is required");
      if (input.decision !== "approve" && input.decision !== "reject") {
        throw new ApiError(400, "decision must be approve or reject");
      }

      const hold = holds.find((item) => item.id === holdId);
      if (!hold) throw new ApiError(404, `Hold ${holdId} not found`);

      const rec = hold.recommendation;
      if (!rec) {
        throw new ApiError(409, "no recommendation recorded for this hold; request one first");
      }
      if (rec.decision) {
        throw new ApiError(409, "hold already decided");
      }

      const comment = input.comment?.trim() || null;
      if (input.decision === "approve") {
        if (rec.recommendation !== "release" && !comment) {
          throw new ApiError(400, "approving against the recommendation needs a comment");
        }
        hold.status = "released";
        hold.releasedBy = by;
      }

      const timestamp = now();
      rec.decision = {
        decision: input.decision,
        by,
        comment,
        at: timestamp,
      };
      audit.push({
        at: timestamp,
        event: "decided",
        holdId,
        decision: input.decision,
        by,
        agentRecommended: rec.recommendation,
        comment,
      });

      return clone(rec);
    },

    async listAudit(): Promise<AuditEvent[]> {
      await wait();
      return clone(audit);
    },
  };
}
