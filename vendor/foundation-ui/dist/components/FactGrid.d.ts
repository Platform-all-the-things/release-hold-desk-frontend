import type { ReactNode } from "react";
import { type BadgeTone } from "./Badge";
export interface FactItem {
    label: string;
    value: ReactNode;
    sublabel?: ReactNode;
    badge?: {
        label: string;
        tone?: BadgeTone;
    };
    mono?: boolean;
    emphasis?: boolean;
}
export interface FactGridProps {
    items: FactItem[];
    className?: string;
}
export declare function FactGrid({ items, className }: FactGridProps): import("react").JSX.Element;
