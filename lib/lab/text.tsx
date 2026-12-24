import type { ReactNode } from "react";

const MARKUP = /(\*\*.+?\*\*|`[^`]+`|\[\[.+?\]\])/g;

/** Renders the Lab's small text markup: **bold**, `code` and [[term]]. Bold may hold the other two. */
export function rich(text: string): ReactNode {
  return text.split(MARKUP).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith("**")) return <strong key={i}>{rich(part.slice(2, -2))}</strong>;
    if (part.startsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
    return (
      <dfn key={i} className="lab-term">
        {part.slice(2, -2)}
      </dfn>
    );
  });
}

export const plain = (text: string): string => text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/`([^`]+)`|\[\[(.+?)\]\]/g, (_, code, term) => code ?? term);

export const termsIn = (text: string): string[] => [...text.matchAll(/\[\[(.+?)\]\]/g)].map((m) => m[1]);
