interface CaptureOptions {
  title: string;
  content: string;
  isDark: boolean;
  fontSize: number;
  centerAlign: boolean;
}

function wrapLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (text === '') return [''];
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      // Try breaking at last space for cleaner word-wrap (keep-all feel)
      const lastSpace = current.lastIndexOf(' ');
      if (lastSpace > 0 && ch !== ' ') {
        lines.push(current.slice(0, lastSpace));
        current = current.slice(lastSpace + 1) + ch;
      } else {
        lines.push(current);
        current = ch;
      }
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function captureDocumentAsPng({
  title,
  content,
  isDark,
  fontSize,
  centerAlign,
}: CaptureOptions): void {
  const dpr = Math.min(window.devicePixelRatio || 2, 2);
  const contentMaxWidth = 1024;
  const editorContainer = document.querySelector('.cm-editor');
  const visibleWidth = editorContainer
    ? Math.round(editorContainer.getBoundingClientRect().width)
    : Math.min(contentMaxWidth, window.innerWidth);
  const canvasWidth = Math.min(contentMaxWidth, Math.max(280, visibleWidth));
  const paddingX = 24;
  const headerHeight = 48;
  const paddingTop = 32;
  const paddingBottom = 56;
  const lineHeight = Math.round(fontSize * 1.75);
  const textMaxWidth = canvasWidth - paddingX * 2;

  const bgColor = isDark ? '#131311' : '#fdfcf8';
  const textColor = isDark ? '#cccac2' : '#1b1e23';
  const borderColor = isDark ? '#27272a' : '#eae8e1';
  const mutedColor = isDark ? '#71717a' : '#a1a1aa';

  const editorEl = document.querySelector('.cm-editor .cm-content');
  const computedFont = editorEl
    ? getComputedStyle(editorEl).fontFamily
    : "'Noto Serif KR', 'Pretendard', system-ui, -apple-system, sans-serif";
  const fontSpec = `${fontSize}px ${computedFont}`;

  // Measure pass
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) return;
  mCtx.font = fontSpec;

  const rawLines = content.split('\n');
  const renderItems: Array<{ type: 'text'; text: string } | { type: 'hr' }> = [];

  for (const raw of rawLines) {
    if (/^\s*---+\s*$/.test(raw)) {
      renderItems.push({ type: 'hr' });
    } else {
      const wrapped = wrapLine(mCtx, raw, textMaxWidth);
      for (const w of wrapped) {
        renderItems.push({ type: 'text', text: w });
      }
    }
  }

  const bodyHeight = Math.max(renderItems.length * lineHeight, lineHeight * 4);
  const totalHeight = headerHeight + paddingTop + bodyHeight + paddingBottom;

  // Render pass
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth * dpr;
  canvas.height = totalHeight * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(dpr, dpr);

  // Background
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvasWidth, totalHeight);

  // Header bar (matching EditorTopBar)
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvasWidth, headerHeight);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, headerHeight - 0.5);
  ctx.lineTo(canvasWidth, headerHeight - 0.5);
  ctx.stroke();

  ctx.fillStyle = mutedColor;
  ctx.font = `500 12px system-ui, -apple-system, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(title || 'Untitled', paddingX, headerHeight / 2);

  ctx.textAlign = 'right';
  ctx.fillText('Gitdeulda', canvasWidth - paddingX, headerHeight / 2);

  // Body text
  ctx.fillStyle = textColor;
  ctx.font = fontSpec;
  ctx.textBaseline = 'top';
  ctx.textAlign = centerAlign ? 'center' : 'left';

  const startX = centerAlign ? canvasWidth / 2 : paddingX;
  let y = headerHeight + paddingTop;

  for (const item of renderItems) {
    if (item.type === 'hr') {
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;
      const lineY = y + lineHeight / 2;
      ctx.beginPath();
      ctx.moveTo(paddingX, lineY);
      ctx.lineTo(canvasWidth - paddingX, lineY);
      ctx.stroke();
    } else if (item.text.length > 0) {
      ctx.fillText(item.text, startX, y + (lineHeight - fontSize) / 2);
    }
    y += lineHeight;
  }

  // Trigger download
  const safeName = (title || 'document').replace(/[/\\?%*:|"<>]/g, '-');
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, 'image/png');
}
