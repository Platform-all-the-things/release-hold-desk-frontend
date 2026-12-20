import type { ReactNode } from "react";
export interface AppHeaderProps {
    mark: string;
    title: string;
    subtitle?: string;
    leftSlot?: ReactNode;
    rightSlot?: ReactNode;
    className?: string;
}
export declare function AppHeader({ mark, title, subtitle, leftSlot, rightSlot, className, }: AppHeaderProps): import("react").JSX.Element;
