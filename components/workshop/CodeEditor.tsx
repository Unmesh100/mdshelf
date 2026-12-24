"use client";

import { indentWithTab } from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { sql, SQLite } from "@codemirror/lang-sql";
import { HighlightStyle, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { basicSetup } from "codemirror";
import { useEffect, useRef } from "react";
import type { Lang } from "@/lib/workshop/runner";

/** Warm colours on the same dark ground as the code blocks in the books. */
const palette = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.modifier, t.definitionKeyword], color: "#ffc799" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "#99ffe4" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "#ffb38a" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#8a857b", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.function(t.variableName))], color: "#ffffff" },
  { tag: [t.className, t.typeName, t.definition(t.className)], color: "#ffd9b8" },
  { tag: [t.propertyName, t.attributeName], color: "#d9d3c7" },
  { tag: [t.operator, t.punctuation, t.bracket], color: "#a8a296" },
  { tag: t.invalid, color: "#ff7a5c" },
]);

const theme = EditorView.theme(
  {
    "&": { backgroundColor: "var(--code-bg)", color: "#e8e3d8", fontSize: "13.5px", height: "100%" },
    ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.65" },
    ".cm-content": { caretColor: "#ffc799", padding: "12px 0" },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: "#ffc799", borderLeftWidth: "2px" },
    "&.cm-focused": { outline: "none" },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: "rgb(255 199 153 / 0.22)" },
    ".cm-gutters": { backgroundColor: "var(--code-bg)", color: "#6c675e", border: "none" },
    ".cm-activeLineGutter": { backgroundColor: "transparent", color: "#cfc9bd" },
    ".cm-activeLine": { backgroundColor: "rgb(255 255 255 / 0.035)" },
    ".cm-matchingBracket": { backgroundColor: "rgb(255 199 153 / 0.18)", outline: "none" },
    ".cm-tooltip": { backgroundColor: "#1d1b18", border: "1px solid rgb(255 255 255 / 0.12)", color: "#e8e3d8" },
    ".cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "rgb(255 199 153 / 0.2)", color: "#fff" },
    ".cm-panels": { backgroundColor: "#1d1b18", color: "#e8e3d8" },
    ".cm-searchMatch": { backgroundColor: "rgb(153 255 228 / 0.18)" },
    ".cm-foldPlaceholder": { backgroundColor: "transparent", border: "none", color: "#8a857b" },
  },
  { dark: true },
);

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
};

/**
 * A CodeMirror 6 editor. The document is owned by the editor while you type;
 * when `value` changes from outside (a reset, a new file), the editor follows.
 */
export function CodeEditor({ value, onChange, lang, readOnly = false, onRun, onSubmit, label, className }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const langSlot = useRef(new Compartment());
  const readSlot = useRef(new Compartment());
  const handlers = useRef({ onChange, onRun, onSubmit });
  handlers.current = { onChange, onRun, onSubmit };

  useEffect(() => {
    const keys = keymap.of([
      { key: "Mod-Enter", run: () => (handlers.current.onRun?.(), true) },
      { key: "Mod-Shift-Enter", run: () => (handlers.current.onSubmit?.(), true) },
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
          syntaxHighlighting(palette),
          langSlot.current.of(language(lang)),
          readSlot.current.of([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]),
          EditorView.contentAttributes.of({ "aria-label": label }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) handlers.current.onChange?.(u.state.doc.toString());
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
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);

  useEffect(() => {
    view.current?.dispatch({ effects: langSlot.current.reconfigure(language(lang)) });
  }, [lang]);

  useEffect(() => {
    view.current?.dispatch({ effects: readSlot.current.reconfigure([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]) });
  }, [readOnly]);

  return <div ref={host} className={className} />;
}
