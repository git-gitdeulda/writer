# Sigil EPUB XHTML Export Spec
- **Module**: `src/utils/sigilExport.ts`.
- **Semantic Output**: Clean XHTML 1.1 (`application/xhtml+xml`) with zero inline styles, ready for direct Sigil import.
- **Supported Tags**: `<h1>`, `<h2>` (H2–H6 mapped to `<h2>`), `<blockquote><p>...</p></blockquote>`, `<p>`.
- **Inline Stripping**: Strips `**`, `__`, `*`, `_`, `` ` ``, and `[text](url)` to plain text.
- **Trigger**: Top bar Download button (click = current sheet `.xhtml`; `Shift+Click` = merge all sheets in active folder).
