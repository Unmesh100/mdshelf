/** What came before a piece of text on the same line: its last character, and whether a double quote is still open. */
export type Line = { before: string; open: boolean };

/** Straight quotes, as typed, become the curly ones a printed book would use. */
export function curly(text: string, line: Line = { before: " ", open: false }): string {
  const set = text.replace(/""|''|["']/g, (mark, at: number) => {
    if (mark.length === 2) return mark; // an empty string in a sentence about code
    const prev = at ? text[at - 1] : line.before;
    const next = text[at + 1] ?? " ";
    const mayOpen = /[\s([{–—/“‘"']/.test(prev);
    if (mark === "'") return mayOpen && !/\d/.test(next) ? "‘" : "’";
    // After a space or a slash, a quote closes only if one is open and no word follows: "the bus leaves at ".
    line.open = mayOpen && !(line.open && !/[\p{L}\p{N}]/u.test(next));
    return line.open ? "“" : "”";
  });
  line.before = text.at(-1) ?? line.before;
  return set;
}

/** The same for chosen fields of a piece of content, however deep they sit. Fields that hold whole programs or Markdown are left out by not naming them; `code` inside a sentence is skipped. */
export function typeset<T>(value: T, fields: string[], inside = false): T {
  if (typeof value === "string") {
    if (!inside) return value;
    const line: Line = { before: " ", open: false };
    return value.split(/(`[^`]*`)/).map((part, k) => (k % 2 ? ((line.before = "x"), part) : curly(part, line))).join("") as T;
  }
  if (Array.isArray(value)) return value.map((v) => typeset(v, fields, inside)) as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, typeset(v, fields, fields.includes(k))])) as T;
  }
  return value;
}
