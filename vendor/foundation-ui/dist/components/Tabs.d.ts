export interface TabItem {
    id: string;
    label: string;
    count?: number;
    disabled?: boolean;
}
export interface TabsProps {
    items: TabItem[];
    activeId: string;
    onChange: (id: string) => void;
    ariaLabel: string;
    variant?: "segmented" | "underline";
    className?: string;
}
export declare function Tabs({ items, activeId, onChange, ariaLabel, variant, className, }: TabsProps): import("react").JSX.Element;
