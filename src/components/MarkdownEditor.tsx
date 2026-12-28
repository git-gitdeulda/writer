import { useEffect, useRef } from 'react';
import { EditorState, Compartment, Prec, RangeSetBuilder } from '@codemirror/state';
import {
  EditorView,
  keymap,
  placeholder,
  Decoration,
  type DecorationSet,
  ViewPlugin,
  type ViewUpdate,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';

interface MarkdownEditorProps {
  sheetId: string;
  initialContent: string;
  isDark: boolean;
  focusMode: boolean;
  typewriterMode: boolean;
  fontSize: number;
  onChange: (value: string) => void;
}

const lightHighlightStyle = HighlightStyle.define([
  { tag: tags.heading1, fontSize: '1.45em', fontWeight: '700', color: '#7a6715' },
  { tag: tags.heading2, fontSize: '1.25em', fontWeight: '700', color: '#997f1a' },
  { tag: tags.heading3, fontSize: '1.12em', fontWeight: '600', color: '#b49422' },
  { tag: tags.heading4, fontSize: '1.02em', fontWeight: '600', color: '#d4af37' },
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.quote, fontStyle: 'italic', opacity: '0.8' },
  {
    tag: tags.monospace,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: '0.9em',
  },
  { tag: tags.link, textDecoration: 'underline', color: '#997f1a' },
]);

const darkHighlightStyle = HighlightStyle.define([
  { tag: tags.heading1, fontSize: '1.45em', fontWeight: '700', color: '#dfc369' },
  { tag: tags.heading2, fontSize: '1.25em', fontWeight: '700', color: '#b49422' },
  { tag: tags.heading3, fontSize: '1.12em', fontWeight: '600', color: '#997f1a' },
  { tag: tags.heading4, fontSize: '1.02em', fontWeight: '600', color: '#7a6715' },
  { tag: tags.strong, fontWeight: '700', color: '#f4eed8' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.quote, fontStyle: 'italic', opacity: '0.8' },
  {
    tag: tags.monospace,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: '0.9em',
  },
  { tag: tags.link, textDecoration: 'underline', color: '#dfc369' },
]);

const dimmedLineDeco = Decoration.line({ class: 'cm-dimmed-line' });

function buildFocusDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const { state } = view;
  const activeLine = state.doc.lineAt(state.selection.main.head).number;

  for (const { from, to } of view.visibleRanges) {
    let pos = from;
    while (pos <= to) {
      const line = state.doc.lineAt(pos);
      if (line.number !== activeLine) {
        builder.add(line.from, line.from, dimmedLineDeco);
      }
      pos = line.to + 1;
    }
  }
  return builder.finish();
}

const focusModePlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = buildFocusDecorations(view);
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.selectionSet || update.viewportChanged) {
        this.decorations = buildFocusDecorations(update.view);
      }
    }
  },
  {
    decorations: (v) => v.decorations,
  }
);

const typewriterScrollExtension = EditorView.updateListener.of((update) => {
  if (update.selectionSet || update.docChanged) {
    const head = update.state.selection.main.head;
    const coords = update.view.coordsAtPos(head);
    if (!coords) return;
    const scroller = update.view.scrollDOM;
    const rect = scroller.getBoundingClientRect();
    const targetY = rect.top + rect.height * 0.45;
    const delta = coords.top - targetY;
    if (Math.abs(delta) > 12) {
      scroller.scrollBy({ top: delta, behavior: 'smooth' });
    }
  }
});

const hrLineDeco = Decoration.line({ class: 'cm-hr-line' });

function buildHrDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const { state } = view;
  for (const { from, to } of view.visibleRanges) {
    let pos = from;
    while (pos <= to) {
      const line = state.doc.lineAt(pos);
      if (/^---+$/.test(line.text.trim())) {
        builder.add(line.from, line.from, hrLineDeco);
      }
      pos = line.to + 1;
    }
  }
  return builder.finish();
}

const hrPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = buildHrDecorations(view);
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = buildHrDecorations(update.view);
      }
    }
  },
  {
    decorations: (v) => v.decorations,
  }
);

const smartQuotesHandler = EditorView.inputHandler.of((view, from, to, text) => {
  if (text !== '"' && text !== "'") return false;
  const prevChar = from > 0 ? view.state.sliceDoc(from - 1, from) : '';
  const isOpening = !prevChar || /[\s(\[{「『]/.test(prevChar);
  const replacement =
    text === '"' ? (isOpening ? '“' : '”') : isOpening ? '‘' : '’';
  view.dispatch({
    changes: { from, to, insert: replacement },
    selection: { anchor: from + 1 },
  });
  return true;
});

function handleSmartEnter(view: EditorView): boolean {
  const { state } = view;
  const { head } = state.selection.main;
  const line = state.doc.lineAt(head);
  const emptyMarkupMatch = line.text.match(/^(\s*(?:>|[-*+]|\d+\.)\s*)$/);
  if (emptyMarkupMatch && head === line.to) {
    // Exit quote/list cleanly and insert a blank line so next line is plain text
    view.dispatch({
      changes: { from: line.from, to: line.to, insert: '\n' },
      selection: { anchor: line.from + 1 },
    });
    return true;
  }
  return false;
}

export function MarkdownEditor({
  sheetId,
  initialContent,
  isDark,
  focusMode,
  typewriterMode,
  fontSize,
  onChange,
}: MarkdownEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const themeCompartment = useRef(new Compartment());
  const highlightCompartment = useRef(new Compartment());
  const focusCompartment = useRef(new Compartment());
  const typewriterCompartment = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const getThemeExtension = (dark: boolean, size: number) =>
    EditorView.theme(
      {
        '&': {
          color: dark ? '#cccac2' : '#1b1e23',
          fontSize: `${size}px`,
        },
        '.cm-cursor, .cm-dropCursor': {
          borderLeftColor: dark ? '#dfc369' : '#d4af37',
          borderLeftWidth: '2px',
        },
        '.cm-selectionBackground, ::selection': {
          backgroundColor: dark ? 'rgba(223, 195, 105, 0.22)' : 'rgba(212, 175, 55, 0.28)',
        },
        '.cm-activeLine': {
          backgroundColor: 'transparent',
        },
        '.cm-dimmed-line': {
          opacity: '0.28',
          transition: 'opacity 150ms ease',
        },
      },
      { dark }
    );

  // Recreate editor when switching sheets so history & cursor reset cleanly
  useEffect(() => {
    if (!containerRef.current) return;

    const state = EditorState.create({
      doc: initialContent,
      extensions: [
        history(),
        Prec.highest(
          keymap.of([
            {
              key: 'Shift-Enter',
              run: (view) => {
                const { from, to } = view.state.selection.main;
                view.dispatch({
                  changes: { from, to, insert: '\n' },
                  selection: { anchor: from + 1 },
                });
                return true;
              },
            },
            { key: 'Enter', run: handleSmartEnter },
          ])
        ),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        markdown(),
        hrPlugin,
        smartQuotesHandler,
        highlightCompartment.current.of(
          syntaxHighlighting(isDark ? darkHighlightStyle : lightHighlightStyle)
        ),
        EditorView.lineWrapping,
        placeholder('여기에 바로 글을 쓰기 시작하세요...'),
        EditorView.contentAttributes.of({
          autocorrect: 'off',
          autocapitalize: 'off',
          spellcheck: 'false',
        }),
        themeCompartment.current.of(getThemeExtension(isDark, fontSize)),
        focusCompartment.current.of(focusMode ? focusModePlugin : []),
        typewriterCompartment.current.of(
          typewriterMode ? typewriterScrollExtension : []
        ),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());

            // Auto-advance to next line after typing `---` (runs after IME/input finishes)
            const head = update.state.selection.main.head;
            const line = update.state.doc.lineAt(head);
            if (line.text === '---' && head === line.to) {
              const prevNonEmpty =
                line.number > 1 &&
                update.state.doc.line(line.number - 1).text.trim().length > 0;
              const prefix = prevNonEmpty ? '\n' : '';
              const nextLineExists = line.number < update.state.doc.lines;
              const suffix = nextLineExists ? '' : '\n';
              if (prefix || suffix) {
                queueMicrotask(() => {
                  const changes = [];
                  if (prefix) changes.push({ from: line.from, to: line.from, insert: prefix });
                  if (suffix) changes.push({ from: line.to, to: line.to, insert: suffix });
                  const newAnchor = line.to + prefix.length + 1;
                  update.view.dispatch({
                    changes,
                    selection: { anchor: Math.min(newAnchor, update.view.state.doc.length + prefix.length + suffix.length) },
                  });
                });
              }
            }
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });

    viewRef.current = view;
    view.focus();

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetId]);

  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: [
          themeCompartment.current.reconfigure(getThemeExtension(isDark, fontSize)),
          highlightCompartment.current.reconfigure(
            syntaxHighlighting(isDark ? darkHighlightStyle : lightHighlightStyle)
          ),
        ],
      });
    }
  }, [isDark, fontSize]);

  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: focusCompartment.current.reconfigure(
          focusMode ? focusModePlugin : []
        ),
      });
    }
  }, [focusMode]);

  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: typewriterCompartment.current.reconfigure(
          typewriterMode ? typewriterScrollExtension : []
        ),
      });
    }
  }, [typewriterMode]);

  return (
    <div
      ref={containerRef}
      className="editor-content h-full w-full"
    />
  );
}
