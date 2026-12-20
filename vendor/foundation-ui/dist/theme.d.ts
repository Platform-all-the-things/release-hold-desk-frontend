export type ThemeId = "themeA" | "themeB";
export type DensityId = "comfortable" | "compact";
export interface ThemeDefinition {
    id: ThemeId;
    label: string;
    tagline: string;
    description: string;
    swatchPrimary: string;
    swatchAccent: string;
}
export declare const DEFAULT_THEME: ThemeId;
export declare const DEFAULT_DENSITY: DensityId;
export declare const THEMES: readonly ThemeDefinition[];
export declare function isThemeId(value: unknown): value is ThemeId;
export declare function normalizeTheme(value: unknown, fallback?: ThemeId): ThemeId;
/**
 * Applies the selected theme via data-theme on the target root element (default: <html>).
 * Supports runtime /config.json theme selection without rebuilding container images.
 */
export declare function applyTheme(theme: unknown, target?: HTMLElement | null): ThemeId;
export declare function applyDensity(density: DensityId, target?: HTMLElement | null): DensityId;
