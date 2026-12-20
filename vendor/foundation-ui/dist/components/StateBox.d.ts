import type { ReactNode } from "react";
export type StateBoxVariant = "loading" | "empty" | "error";
export interface StateBoxProps {
    variant: StateBoxVariant;
    title: string;
    description?: string;
    actions?: ReactNode;
    className?: string;
}
export declare function StateBox({ variant, title, description, actions, className, }: StateBoxProps): import("react").JSX.Element;
