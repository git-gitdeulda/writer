# Editor & Autosave Spec
- **Core**: CodeMirror 6 (`@codemirror/lang-markdown`), `lineWrapping`, `KoPubBatang` serif (`line-height: 1.75`, `word-break: keep-all`).
- **Typography**: H1–H4 size & brand gold color hierarchy (Light: `#7a6715`→`#d4af37`, Dark: `#dfc369`→`#7a6715`); font size offset `-2px..+5px` persisted in `localStorage` (`gitdeulda_font_offset`).
- **Input Convenience**: Smart Quotes (`"`→`“”`, `'`→`‘’`), `---` horizontal rule decoration, `Enter` exits empty `>` / `- ` / `1. ` with a blank line, `Shift-Enter` inserts plain `\n`.
- **Modes**: Focus mode (dims non-active lines), Typewriter mode (keeps cursor centered).
- **Autosave**: 1s debounced write to IndexedDB (`syncStatus: 'local'`), then background push to Drive if signed in & online.
