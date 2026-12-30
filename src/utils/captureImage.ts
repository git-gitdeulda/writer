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

function loadSvgImage(svg: SVGSVGElement, color: string, width: number, height: number): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));
    clone.style.color = color;
    if (!clone.getAttribute('stroke') || clone.getAttribute('stroke') === 'currentColor') {
      clone.setAttribute('stroke', color);
    }

    const serialized = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

async function drawToolbar(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  paddingX: number,
  headerHeight: number
): Promise<void> {
  const toolbarEl = document.querySelector('[data-capture-toolbar]');
  if (!toolbarEl) return;

  const toolbarRect = toolbarEl.getBoundingClientRect();
  const buttons = Array.from(toolbarEl.querySelectorAll('button'));

  for (const btn of buttons) {
    const btnRect = btn.getBoundingClientRect();
    if (btnRect.width === 0 || btnRect.height === 0) continue;

    const offsetFromRight = toolbarRect.right - btnRect.right;
    const btnX = canvasWidth - paddingX - offsetFromRight - btnRect.width;
    const btnY = (headerHeight - btnRect.height) / 2;
    const style = getComputedStyle(btn);
    const opacity = parseFloat(style.opacity);

    ctx.save();
    if (!Number.isNaN(opacity) && opacity < 1) {
      ctx.globalAlpha = opacity;
    }

    if (style.backgroundColor && style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.backgroundColor !== 'transparent') {
      ctx.fillStyle = style.backgroundColor;
      ctx.beginPath();
      ctx.roundRect(btnX, btnY, btnRect.width, btnRect.height, 6);
      ctx.fill();
    }

    const svg = btn.querySelector('svg');
    if (svg) {
      const svgRect = svg.getBoundingClientRect();
      if (svgRect.width > 0 && svgRect.height > 0) {
        const img = await loadSvgImage(svg, style.color, svgRect.width, svgRect.height);
        if (img) {
          const svgX = btnX + (svgRect.left - btnRect.left);
          const svgY = btnY + (svgRect.top - btnRect.top);
          ctx.drawImage(img, svgX, svgY, svgRect.width, svgRect.height);
        }
      }

      const span = btn.querySelector('span');
      if (span) {
        const spanRect = span.getBoundingClientRect();
        const text = span.textContent?.trim();
        if (spanRect.width > 0 && text) {
          ctx.fillStyle = style.color;
          ctx.font = `500 12px system-ui, -apple-system, sans-serif`;
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';
          ctx.fillText(text, btnX + (spanRect.left - btnRect.left), headerHeight / 2);
        }
      }
    } else {
      const text = btn.textContent?.trim();
      if (text) {
        ctx.fillStyle = style.color;
        ctx.font = `500 12px system-ui, -apple-system, sans-serif`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillText(text, btnX + btnRect.width / 2, headerHeight / 2);
      }
    }

    ctx.restore();
  }
}

export async function captureDocumentAsPng({
  title,
  content,
  isDark,
  fontSize,
  centerAlign,
}: CaptureOptions): Promise<void> {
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

  const now = new Date();
  const dateLabel = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}.`;

  ctx.fillStyle = mutedColor;
  ctx.font = `500 12px system-ui, -apple-system, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(dateLabel, paddingX, headerHeight / 2);

  await drawToolbar(ctx, canvasWidth, paddingX, headerHeight);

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
