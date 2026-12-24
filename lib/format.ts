/** Zero-pad chapter and volume numbers: 4 -> "04". */
export const pad = (n: number) => String(n).padStart(2, "0");

/** "1 chapter", "12 chapters". */
export const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** Compact reading time: 45 -> "45m", 300 -> "≈5h". */
export const duration = (minutes: number) => (minutes < 60 ? `${minutes}m` : `≈${Math.round(minutes / 60)}h`);

export type BookStyle = React.CSSProperties & { "--book"?: string };

export const bookStyle = (accent: string): BookStyle => ({ "--book": accent });

/** Window event that opens the full-screen volume menu from anywhere. */
export const OPEN_MENU_EVENT = "mdshelf:open-menu";
