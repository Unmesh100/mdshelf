import { clothOf } from "./cloth";

/** "1 chapter", "12 chapters". */
export const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** Whole hours of reading, never less than one. */
export const hours = (minutes: number) => Math.max(1, Math.round(minutes / 60));

/** Reading time in words: 45 -> "45 minutes", 300 -> "5 hours". */
export const duration = (minutes: number) => (minutes < 60 ? count(minutes, "minute") : count(hours(minutes), "hour"));

export type BookStyle = React.CSSProperties & Record<`--${string}`, string | number>;

/** Dresses everything inside an element in one book's cloth. */
export const bookStyle = (accent: string): BookStyle => {
  const c = clothOf(accent);
  return {
    "--book": accent,
    "--on-book": c.on,
    "--book-deep": c.deep,
    "--book-mid": c.mid,
    "--book-light": c.light,
    "--book-ink": c.ink,
    "--book-ink-dark": c.inkDark,
  };
};

/** Window event that opens the menu of books from anywhere. */
export const OPEN_MENU_EVENT = "mdshelf:open-menu";
