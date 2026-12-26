"use client";

import { type CSSProperties, useEffect, useRef } from "react";

type Props = {
  /**
   * "x" sits between two columns and moves left and right; it is placed absolutely in a
   * grid, at the boundary. "y" sits between two stacked panels and moves up and down; it
   * takes no room in the flow.
   */
  axis: "x" | "y";
  /** The panel being sized: the one just before the handle, or just after it. */
  resizes: "prev" | "next";
  /** The CSS variable, set on the handle's parent, that the panel's size is read from. */
  name: string;
  /** "%" of the parent's width or height, or "px". */
  unit: "%" | "px";
  /** The size it starts at, and comes back to on a double click or Enter. */
  initial: number;
  min: number;
  /** The largest size, or a function of the parent's size in px. */
  max: number | ((total: number) => number);
  /** Remembered between visits under this name. */
  id: string;
  label: string;
  className?: string;
};

const STEP = { "%": 2, px: 24 };

/** A handle to drag (or move with the arrow keys) that resizes the panel beside it. */
export function Gutter({ axis, resizes, name, unit, initial, min, max, id, label, className = "" }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const size = useRef(initial);

  useEffect(() => {
    const saved = Number(localStorage.getItem(`split:${id}`));
    if (saved) set(saved, false);
    // set only touches the DOM; it is safe to call once at mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const parts = () => {
    const el = ref.current!;
    const container = el.parentElement!;
    const target = (resizes === "prev" ? el.previousElementSibling : el.nextElementSibling) as HTMLElement | null;
    return { el, container, target };
  };

  const limits = () => {
    const { container } = parts();
    const total = axis === "x" ? container.clientWidth : container.clientHeight;
    const top = typeof max === "function" ? max(total) : max;
    return { total, lo: min, hi: Math.max(min, top) };
  };

  function set(value: number, keep = true) {
    const { lo, hi } = limits();
    const v = Math.round(Math.min(hi, Math.max(lo, value)) * 100) / 100;
    size.current = v;
    const { el, container } = parts();
    container.style.setProperty(name, `${v}${unit}`);
    el.setAttribute("aria-valuenow", String(Math.round(v)));
    if (keep) localStorage.setItem(`split:${id}`, String(v));
  }

  function reset() {
    const { el, container } = parts();
    size.current = initial;
    container.style.removeProperty(name);
    el.setAttribute("aria-valuenow", String(Math.round(initial)));
    localStorage.removeItem(`split:${id}`);
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const { el, target } = parts();
    if (!target) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.dataset.dragging = "";
    document.documentElement.dataset.resizing = axis;
    const { total } = limits();
    const move = (ev: PointerEvent) => {
      const r = target.getBoundingClientRect();
      const px =
        axis === "x"
          ? resizes === "prev" ? ev.clientX - r.left : r.right - ev.clientX
          : resizes === "prev" ? ev.clientY - r.top : r.bottom - ev.clientY;
      set(unit === "%" ? (px / total) * 100 : px);
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      delete el.dataset.dragging;
      delete document.documentElement.dataset.resizing;
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const grow = resizes === "prev" ? 1 : -1;
    const keys: Record<string, number> = axis === "x" ? { ArrowRight: grow, ArrowLeft: -grow } : { ArrowDown: grow, ArrowUp: -grow };
    if (e.key in keys) set(size.current + keys[e.key] * STEP[unit] * (e.shiftKey ? 4 : 1));
    else if (e.key === "Home") set(limits().lo);
    else if (e.key === "End") set(limits().hi);
    else if (e.key === "Enter") reset();
    else return;
    e.preventDefault();
  }

  const place: CSSProperties =
    axis === "x" ? (resizes === "prev" ? { left: `var(${name}, ${initial}${unit})` } : { right: `var(${name}, ${initial}${unit})` }) : {};

  return (
    <div
      ref={ref}
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={axis === "x" ? "vertical" : "horizontal"}
      aria-valuenow={Math.round(initial)}
      aria-valuemin={min}
      aria-valuemax={typeof max === "number" ? max : undefined}
      title={`${label}. Drag, or use the arrow keys; double-click to reset.`}
      data-axis={axis}
      data-resizes={resizes}
      className={`gutter ${className}`}
      style={place}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={reset}
    >
      <span className="gutter-grip" aria-hidden />
    </div>
  );
}
