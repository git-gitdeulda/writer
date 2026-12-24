function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
}

/**
 * Converts Markdown into clean semantic XHTML (<h1>, <h2>, <p>, <blockquote> only, zero inline styles)
 * tailored for direct import into Sigil for EPUB production.
 */
export function markdownToSigilBody(markdown: string): string {
  const lines = markdown.split(/\r?\n/);
  const blocks: string[] = [];
  let quoteBuffer: string[] = [];

  const flushQuote = () => {
    if (quoteBuffer.length > 0) {
      const inner = quoteBuffer
        .map((q) => `    <p>${escapeXml(stripInlineMarkdown(q))}</p>`)
        .join('\n');
      blocks.push(`  <blockquote>\n${inner}\n  </blockquote>`);
      quoteBuffer = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushQuote();
      continue;
    }

    if (line.startsWith('>')) {
      quoteBuffer.push(line.replace(/^>\s*/, ''));
      continue;
    }

    flushQuote();

    if (line.startsWith('## ')) {
      blocks.push(`  <h2>${escapeXml(stripInlineMarkdown(line.slice(3)))}</h2>`);
    } else if (line.startsWith('# ')) {
      blocks.push(`  <h1>${escapeXml(stripInlineMarkdown(line.slice(2)))}</h1>`);
    } else if (/^#{3,6}\s+/.test(line)) {
      blocks.push(
        `  <h2>${escapeXml(stripInlineMarkdown(line.replace(/^#{3,6}\s+/, '')))}</h2>`
      );
    } else {
      const cleaned = line.replace(/^([-*+]|\d+\.)\s+/, '');
      blocks.push(`  <p>${escapeXml(stripInlineMarkdown(cleaned))}</p>`);
    }
  }

  flushQuote();
  return blocks.join('\n');
}

export function buildSigilXhtmlDocument(title: string, markdownList: string[]): string {
  const bodyContent = markdownList.map(markdownToSigilBody).join('\n\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="ko" xml:lang="ko">
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(title)}</title>
</head>
<body>
${bodyContent}
</body>
</html>
`;
}

export function downloadXhtmlFile(filename: string, xhtmlContent: string): void {
  const blob = new Blob([xhtmlContent], { type: 'application/xhtml+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xhtml') ? filename : `${filename.replace(/\.md$/i, '')}.xhtml`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
