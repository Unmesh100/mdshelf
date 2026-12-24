"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { PART_GROUPS, type PartId } from "@/lib/board/parts";
import { DRAG_TYPE } from "./Canvas";
import { PART_ICONS } from "./part-icons";

export function Palette({ onAdd, disabled }: { onAdd: (part: PartId) => void; disabled: boolean }) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const groups = PART_GROUPS.map((group) => ({
    name: group.name,
    parts: group.parts.filter((p) => words.every((w) => `${group.name} ${p.name} ${p.hint}`.toLowerCase().includes(w))),
  })).filter((g) => g.parts.length);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-line p-4">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search components"
          aria-label="Search components"
          className="h-10 w-full rounded-full border border-line-strong bg-transparent px-4 text-[0.9rem] placeholder:text-fg-subtle"
        />
      </div>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-4" data-lenis-prevent>
        {groups.map((group) => (
          <section key={group.name} className="mb-6 last:mb-0" aria-label={group.name}>
            <h3 className="label text-fg-subtle">{group.name}</h3>
            <ul className="mt-2 border-t border-line">
              {group.parts.map((part) => {
                const Icon = PART_ICONS[part.id];
                return (
                  <li key={part.id} className="border-b border-line">
                    <div
                      draggable={!disabled}
                      onDragStart={(e) => {
                        e.dataTransfer.setData(DRAG_TYPE, part.id);
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      className="flex items-center gap-3 py-2.5 aria-disabled:opacity-50 lg:cursor-grab lg:active:cursor-grabbing"
                      aria-disabled={disabled}
                    >
                      <Icon size={17} strokeWidth={1.5} className="shrink-0 text-accent" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[0.9rem] leading-tight">{part.name}</span>
                        <span className="mt-0.5 block text-[0.76rem] leading-snug text-fg-subtle">{part.hint}</span>
                      </span>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onAdd(part.id)}
                        aria-label={`Add ${part.name}`}
                        className="grid size-8 shrink-0 place-items-center rounded-full border border-line-strong text-fg-muted transition-colors hover:bg-ink hover:text-on-ink disabled:pointer-events-none"
                      >
                        <Plus size={14} strokeWidth={1.75} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {!groups.length && <p className="text-[0.9rem] text-fg-muted">No component matches “{query}”.</p>}
      </div>
    </div>
  );
}
