import { useEffect, useRef } from 'react';
import { EditorState, Compartment, RangeSetBuilder } from '@codemirror/state';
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
  onChange: (value: string) => void;
}

const lightHighlightStyle = HighlightStyle.define([
  { tag: tags.heading1, fontWeight: '700', color: '#7a6715' },
  { tag: tags.heading2, fontWeight: '700', color: '#997f1a' },
  { tag: tags.heading3, fontWeight: '600', color: '#b49422' },
  { tag: tags.heading4, fontWeight: '600', color: '#4d430f' },
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.quote, fontStyle: 'italic', opacity: '0.8' },
  { tag: tags.list, color: '#997f1a', fontWeight: '600' },
  {
    tag: tags.monospace,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: '0.9em',
  },
  { tag: tags.link, textDecoration: 'underline', color: '#997f1a' },
]);

const darkHighlightStyle = HighlightStyle.define([
  { tag: tags.heading1, fontWeight: '700', color: '#dfc369' },
  { tag: tags.heading2, fontWeight: '700', color: '#d4af37' },
  { tag: tags.heading3, fontWeight: '600', color: '#d1b761' },
  { tag: tags.heading4, fontWeight: '600', color: '#d5c590' },
  { tag: tags.strong, fontWeight: '700', color: '#f4eed8' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.quote, fontStyle: 'italic', opacity: '0.8' },
  { tag: tags.list, color: '#dfc369', fontWeight: '600' },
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

export function MarkdownEditor({
  sheetId,
  initialContent,
  isDark,
  focusMode,
  typewriterMode,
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

  const getThemeExtension = (dark: boolean) =>
    EditorView.theme(
      {
        '&': {
          color: dark ? '#cccac2' : '#1b1e23',
          fontSize: '17px',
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
        keymap.of([...defaultKeymap, ...historyKeymap]),
        markdown({ addKeymap: false }),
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
        themeCompartment.current.of(getThemeExtension(isDark)),
        focusCompartment.current.of(focusMode ? focusModePlugin : []),
        typewriterCompartment.current.of(
          typewriterMode ? typewriterScrollExtension : []
        ),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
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
          themeCompartment.current.reconfigure(getThemeExtension(isDark)),
          highlightCompartment.current.reconfigure(
            syntaxHighlighting(isDark ? darkHighlightStyle : lightHighlightStyle)
          ),
        ],
      });
    }
  }, [isDark]);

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
      className="editor-content h-full w-full max-w-2xl mx-auto px-5 sm:px-8"
    />
  );
}
