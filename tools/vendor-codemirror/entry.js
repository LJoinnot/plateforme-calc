// entry.js — Ce que le module HTML/CSS utilise de CodeMirror 6 (exposé dans window.CodeMirrorBundle).
export { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, dropCursor, rectangularSelection, crosshairCursor, highlightSpecialChars, placeholder } from "@codemirror/view";
export { EditorState, Compartment, StateEffect, StateField } from "@codemirror/state";
export { defaultKeymap, history, historyKeymap, indentWithTab, undo, redo, selectAll, toggleComment } from "@codemirror/commands";
export { searchKeymap, highlightSelectionMatches, openSearchPanel } from "@codemirror/search";
export { autocompletion, completionKeymap, closeBrackets, closeBracketsKeymap, startCompletion } from "@codemirror/autocomplete";
export { foldGutter, foldKeymap, indentOnInput, bracketMatching, syntaxHighlighting, HighlightStyle, indentUnit } from "@codemirror/language";
export { lintGutter, linter, lintKeymap, setDiagnostics } from "@codemirror/lint";
export { html } from "@codemirror/lang-html";
export { css } from "@codemirror/lang-css";
export { python } from "@codemirror/lang-python";
export { tags } from "@lezer/highlight";
