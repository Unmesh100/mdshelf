"use client";

import { indentWithTab } from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { sql, SQLite } from "@codemirror/lang-sql";
import { HighlightStyle, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { Annotation, Compartment, EditorState, type Extension, StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, keymap } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { basicSetup } from "codemirror";
import { useEffect, useRef } from "react";
import type { Lang } from "@/lib/workshop/runner";

/** The same colours as the code in the books, so the editor follows the light and dark theme. */
const palette = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.modifier, t.definitionKeyword], color: "var(--tok-keyword)" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "var(--tok-string)" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "var(--tok-constant)" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "var(--tok-comment)" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.function(t.variableName)), t.className, t.typeName, t.definition(t.className)], color: "var(--tok-function)" },
  { tag: [t.operator, t.punctuation, t.bracket], color: "var(--tok-punctuation)" },
  { tag: t.invalid, color: "var(--bad)" },
]);

const tint = (share: number) => `color-mix(in oklab, var(--accent) ${share}%, transparent)`;

const theme = EditorView.theme({
  "&": { backgroundColor: "var(--code-bg)", color: "var(--fg)", fontSize: "0.875rem", height: "100%" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.65" },
  ".cm-content": { caretColor: "var(--fg)", padding: "12px 0" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--fg)", borderLeftWidth: "2px" },
  "&.cm-focused": { outline: "none" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: tint(24) },
  ".cm-gutters": { backgroundColor: "var(--code-bg)", color: "var(--fg-subtle)", border: "none" },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--fg)" },
  ".cm-activeLine": { backgroundColor: tint(6) },
  ".cm-matchingBracket, &.cm-focused .cm-matchingBracket": { backgroundColor: tint(22), outline: "none" },
  ".cm-tooltip": { backgroundColor: "var(--bg)", border: "1px solid var(--line-strong)", color: "var(--fg)", borderRadius: "6px", overflow: "hidden" },
  ".cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "var(--ink)", color: "var(--on-ink)" },
  ".cm-panels": { backgroundColor: "var(--surface)", color: "var(--fg)" },
  ".cm-searchMatch": { backgroundColor: tint(20) },
  ".cm-foldPlaceholder": { backgroundColor: "transparent", border: "none", color: "var(--fg-subtle)" },
  ".cm-line.cm-step-line": { backgroundColor: tint(22), boxShadow: "inset 3px 0 0 var(--accent)" },
  ".cm-line.cm-error-line": { backgroundColor: "color-mix(in oklab, var(--bad) 14%, transparent)", boxShadow: "inset 3px 0 0 var(--bad)" },
});

/** Marks a change that came from outside (a new `value`), so it is not reported as typing. */
const outside = Annotation.define<boolean>();

/**
 * Enter after a line that opens a block (it ends with a colon, `then`, `do` or `{`) indents the next line one
 * step further. Python does this already; pseudocode the Python grammar cannot read
 * (`for each x in prices:`) needs it said.
 */
function enterAfterColon(view: EditorView) {
  const { state } = view;
  const sel = state.selection.main;
  if (!sel.empty) return false;
  const line = state.doc.lineAt(sel.head);
  const before = line.text.slice(0, sel.head - line.from).replace(/#.*$/, "").trimEnd();
  if (!/(?::|\bthen|\bdo|\{)$/.test(before)) return false;
  const indent = /^\s*/.exec(line.text)![0];
  view.dispatch(state.update(state.replaceSelection("\n" + indent + state.facet(indentUnit)), { scrollIntoView: true, userEvent: "input" }));
  return true;
}

/** The line a dry run is on, and a line that failed: drawn as bands across the editor. */
const setMarks = StateEffect.define<{ step: number; error: number }>();
const stepLine = Decoration.line({ class: "cm-step-line" });
const errorLine = Decoration.line({ class: "cm-error-line" });
const marks = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(set, tr) {
    set = set.map(tr.changes);
    for (const e of tr.effects) {
      if (!e.is(setMarks)) continue;
      const doc = tr.state.doc;
      const ranges = [];
      if (e.value.step >= 1 && e.value.step <= doc.lines) ranges.push(stepLine.range(doc.line(e.value.step).from));
      if (e.value.error >= 1 && e.value.error <= doc.lines) ranges.push(errorLine.range(doc.line(e.value.error).from));
      set = Decoration.set(ranges, true);
    }
    return set;
  },
  provide: (f) => EditorView.decorations.from(f),
});

function language(lang: Lang): Extension {
  if (lang === "python") return [python(), indentUnit.of("    ")];
  if (lang === "sql") return [sql({ dialect: SQLite, upperCaseKeywords: true }), indentUnit.of("  ")];
  return [javascript(), indentUnit.of("  ")];
}

type Props = {
  value: string;
  onChange?: (value: string) => void;
  lang: Lang;
  readOnly?: boolean;
  /** Mod-Enter. */
  onRun?: () => void;
  /** Mod-Shift-Enter. */
  onSubmit?: () => void;
  label: string;
  className?: string;
  /** A 1-based line to show as running (a dry run's step), or 0 for none. */
  activeLine?: number;
  /** A 1-based line to show as failed, or 0 for none. */
  errorLine?: number;
};

/**
 * A CodeMirror 6 editor. The document is owned by the editor while you type;
 * when `value` changes from outside (a reset, a new file), the editor follows.
 */
export function CodeEditor({ value, onChange, lang, readOnly = false, onRun, onSubmit, label, className, activeLine = 0, errorLine: failed = 0 }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const langSlot = useRef(new Compartment());
  const readSlot = useRef(new Compartment());
  const handlers = useRef({ onChange, onRun, onSubmit, lang });
  handlers.current = { onChange, onRun, onSubmit, lang };

  useEffect(() => {
    const keys = keymap.of([
      { key: "Mod-Enter", run: () => (handlers.current.onRun?.(), true) },
      { key: "Mod-Shift-Enter", run: () => (handlers.current.onSubmit?.(), true) },
      { key: "Enter", run: (v) => handlers.current.lang === "python" && enterAfterColon(v) },
      indentWithTab,
    ]);
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          keys,
          basicSetup,
          theme,
          marks,
          syntaxHighlighting(palette),
          langSlot.current.of(language(lang)),
          readSlot.current.of([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]),
          EditorView.contentAttributes.of({ "aria-label": label, tabindex: "0" }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged && !u.transactions.some((tr) => tr.annotation(outside))) handlers.current.onChange?.(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = v;
    return () => {
      v.destroy();
      view.current = null;
    };
    // The editor is built once; later prop changes go through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value }, annotations: outside.of(true) });
  }, [value]);

  useEffect(() => {
    view.current?.dispatch({ effects: langSlot.current.reconfigure(language(lang)) });
  }, [lang]);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    v.dispatch({ effects: setMarks.of({ step: activeLine, error: failed }) });
    // Bring the line into view inside the editor only; the page itself stays where it is.
    const at = activeLine || failed;
    if (at < 1 || at > v.state.doc.lines) return;
    const block = v.lineBlockAt(v.state.doc.line(at).from);
    const box = v.scrollDOM;
    const pad = v.documentTop - box.getBoundingClientRect().top + box.scrollTop;
    const top = block.top + pad;
    const bottom = block.bottom + pad;
    if (top < box.scrollTop + 24) box.scrollTo({ top: top - 24 });
    else if (bottom > box.scrollTop + box.clientHeight - 24) box.scrollTo({ top: bottom - box.clientHeight + 24 });
  }, [activeLine, failed]);

  useEffect(() => {
    view.current?.dispatch({ effects: readSlot.current.reconfigure([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]) });
  }, [readOnly]);

  return <div ref={host} className={className} />;
}
