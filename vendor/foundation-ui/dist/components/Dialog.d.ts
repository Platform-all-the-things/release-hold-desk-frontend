import { type ReactNode } from "react";
export interface DialogProps {
    open: boolean;
    title: string;
    description?: string;
    onClose: () => void;
    disableClose?: boolean;
    footer?: ReactNode;
    children: ReactNode;
}
export declare function Dialog({ open, title, description, onClose, disableClose, footer, children, }: DialogProps): import("react").JSX.Element | null;
