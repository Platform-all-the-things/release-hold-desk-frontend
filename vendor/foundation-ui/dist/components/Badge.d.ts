import type { HTMLAttributes } from "react";
export type BadgeTone = "neutral" | "brand" | "info" | "success" | "warning" | "danger";
export type BadgeSize = "sm" | "md";
export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
    tone?: BadgeTone;
    size?: BadgeSize;
    dot?: boolean;
}
export declare function Badge({ tone, size, dot, className, children, ...props }: BadgeProps): import("react").JSX.Element;
