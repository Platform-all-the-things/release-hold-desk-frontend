import type { HTMLAttributes, ReactNode } from "react";
export type CalloutTone = "neutral" | "info" | "success" | "warning" | "danger";
export interface CalloutProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
    tone?: CalloutTone;
    title?: ReactNode;
    meta?: ReactNode;
    children: ReactNode;
}
export declare function Callout({ tone, title, meta, role, className, children, ...props }: CalloutProps): import("react").JSX.Element;
