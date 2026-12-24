import { GLYPHS } from "@/lib/lab/glyphs";
import type { GlyphName } from "@/lib/lab/types";

export function Glyph({ name, size = 20, className }: { name: GlyphName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={GLYPHS[name]} />
    </svg>
  );
}
