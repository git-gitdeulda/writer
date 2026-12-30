import { toBlob } from 'html-to-image';

interface CaptureOptions {
  title: string;
  content: string;
  isDark: boolean;
  fontSize: number;
  centerAlign: boolean;
}

export async function captureDocumentAsPng({
  title,
  isDark,
}: CaptureOptions): Promise<void> {
  const mainEl = document.querySelector('main') as HTMLElement | null;
  if (!mainEl) return;

  const scrollEl = mainEl.querySelector('.overflow-y-auto') as HTMLElement | null;
  const statusEl = mainEl.querySelector('[data-capture-status]') as HTMLElement | null;
  const bgColor = isDark ? '#131311' : '#fdfcf8';
  const pixelRatio = Math.min(window.devicePixelRatio || 2, 2);

  const now = new Date();
  const dateStamp = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}.`;

  // Save original inline styles and status content
  const prevMainHeight = mainEl.style.height;
  const prevMainOverflow = mainEl.style.overflow;
  const prevScrollHeight = scrollEl?.style.height ?? '';
  const prevScrollOverflow = scrollEl?.style.overflow ?? '';
  const prevStatusHtml = statusEl?.innerHTML ?? '';

  try {
    // Expand scrollable area so rolling capture includes the entire document
    if (scrollEl) {
      scrollEl.style.overflow = 'visible';
      scrollEl.style.height = 'auto';
    }
    if (statusEl) {
      statusEl.textContent = dateStamp;
    }
    mainEl.style.overflow = 'visible';
    mainEl.style.height = 'auto';

    const blob = await toBlob(mainEl, {
      pixelRatio,
      backgroundColor: bgColor,
      width: mainEl.clientWidth,
      height: mainEl.scrollHeight,
    });

    if (!blob) return;

    const safeName = (title || 'document').replace(/[/\\?%*:|"<>]/g, '-');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } finally {
    if (statusEl) {
      statusEl.innerHTML = prevStatusHtml;
    }
    mainEl.style.height = prevMainHeight;
    mainEl.style.overflow = prevMainOverflow;
    if (scrollEl) {
      scrollEl.style.height = prevScrollHeight;
      scrollEl.style.overflow = prevScrollOverflow;
    }
  }
}
