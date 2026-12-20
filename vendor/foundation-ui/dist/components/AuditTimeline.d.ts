import type { ReactNode } from "react";
import { type BadgeTone } from "./Badge";
export interface AuditTimelineItem {
    id: string;
    badgeLabel: string;
    badgeTone: BadgeTone;
    subject: string;
    timestamp: string;
    timestampIso?: string;
    detail: ReactNode;
}
export interface AuditTimelineProps {
    items: AuditTimelineItem[];
    onSelectSubject?: (subject: string) => void;
    emptyMessage?: string;
    className?: string;
}
export declare function AuditTimeline({ items, onSelectSubject, emptyMessage, className, }: AuditTimelineProps): import("react").JSX.Element;
