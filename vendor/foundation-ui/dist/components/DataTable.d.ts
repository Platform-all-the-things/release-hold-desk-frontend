import type { ReactNode } from "react";
export interface DataTableColumn<T> {
    key: string;
    header: string;
    align?: "left" | "right";
    mono?: boolean;
    render: (row: T) => ReactNode;
}
export interface DataTableProps<T> {
    caption: string;
    columns: DataTableColumn<T>[];
    rows: T[];
    rowKey: (row: T) => string;
    selectedKey?: string | null;
    onSelectRow?: (row: T) => void;
    className?: string;
}
export declare function DataTable<T>({ caption, columns, rows, rowKey, selectedKey, onSelectRow, className, }: DataTableProps<T>): import("react").JSX.Element;
