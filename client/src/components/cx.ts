/** Joins class names, leaving out the ones that are off: cx(ui.btn, primary && ui.primary). */
export const cx = (...names: (string | false | null | undefined)[]): string => names.filter(Boolean).join(' ');
