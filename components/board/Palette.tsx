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
          className="field h-11 px-3.5"
        />
      </div>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-4 pb-[calc(1rem+var(--badge))]" tabIndex={0} role="group" aria-label="Component list" data-lenis-prevent>
        {groups.map((group) => (
          <section key={group.name} className="mb-6 last:mb-0" aria-label={group.name}>
            <h3 className="head text-base">{group.name}</h3>
            <ul className="mt-1 divide-y divide-line">
              {group.parts.map((part) => {
                const Icon = PART_ICONS[part.id];
                return (
                  <li key={part.id}>
                    <div
                      draggable={!disabled}
                      onDragStart={(e) => {
                        e.dataTransfer.setData(DRAG_TYPE, part.id);
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      className="flex items-center gap-3 py-2.5 aria-disabled:opacity-50 lg:cursor-grab lg:active:cursor-grabbing"
                      aria-disabled={disabled}
                    >
                      <Icon size={17} strokeWidth={1.5} className="shrink-0 text-fg-muted" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium leading-tight">{part.name}</span>
                        <span className="mt-0.5 block text-[0.875rem] leading-snug text-fg-subtle">{part.hint}</span>
                      </span>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onAdd(part.id)}
                        aria-label={`Add ${part.name}`}
                        className="icon-btn disabled:pointer-events-none"
                      >
                        <Plus size={18} strokeWidth={1.75} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {!groups.length && <p className="text-[0.9375rem] text-fg-muted">No component matches “{query}”.</p>}
      </div>
    </div>
  );
}
