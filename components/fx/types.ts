/**
 * A section effect (docs/CURSOR.md): started by SectionFxHost when its section comes near the viewport, on a fine
 * pointer with motion allowed; returns its own clean-up, called when the section leaves. Every effect is decorative:
 * it draws on a layer the pointer passes through (or changes paint only), and never moves the layout.
 */
export type SectionFx = (root: HTMLElement) => () => void;
