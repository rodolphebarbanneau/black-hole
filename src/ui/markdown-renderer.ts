import katex from 'katex';

export interface DocTocEntry {
  level: 2 | 3;
  id: string;
  text: string;
}

export interface RenderedMarkdownDoc {
  title: string;
  html: string;
  toc: DocTocEntry[];
  wordCount: number;
  equationCount: number;
}

const DOC_LINK_MAP: Record<string, string> = {
  'readme.md': 'overview',
  '01-folded-infinity-paper.md': 'paper',
  '02-mathematical-formulation.md': 'math',
  '03-critical-review.md': 'review',
  'simulation-architecture.md': 'architecture',
};

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '-': '⁻',
  '+': '⁺',
  ',': '·',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ',
};

function toUnicodeSuperscript(expr: string): string {
  let out = '';
  for (const ch of expr) {
    out += SUPERSCRIPT_MAP[ch] ?? ch;
  }
  return out;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderTex(latex: string, displayMode: boolean): string {
  return katex.renderToString(latex.trim(), {
    displayMode,
    throwOnError: false,
    strict: 'ignore',
  });
}

function slugify(text: string): string {
  const plain = text
    .replace(/`\[[^\]]+\]`/g, '')
    .replace(/\$[^$]+\$/g, '')
    .replace(/[*_`]/g, '')
    .trim()
    .toLowerCase();
  const slug = plain
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'section';
}

function cleanTexForToc(tex: string): string {
  return tex
    .replace(/\\mathbb\{E\}\^\{2,1\}/g, 'E²·¹')
    .replace(/\\mathbb\{E\}\^\{?3\}?/g, 'E³')
    .replace(/\\mathbb\{H\}\^\{?2\}?/g, 'H²')
    .replace(/\\mathbb\{R\}/g, 'R')
    .replace(/\\mathcal\{([A-Za-z])\}/g, '$1')
    .replace(/\\chi\b/g, 'χ')
    .replace(/\\Lambda\b/g, 'Λ')
    .replace(/\\infty\b/g, '∞')
    .replace(/\\to\b/g, '→')
    .replace(/\\le\b/g, '≤')
    .replace(/\\ge\b/g, '≥')
    .replace(/\\approx\b/g, '≈')
    .replace(/\\pm\b/g, '±')
    .replace(/\\mp\b/g, '∓')
    .replace(/\\cdot\b/g, '·')
    .replace(/\\times\b/g, '×')
    .replace(/\\alpha\b/g, 'α')
    .replace(/\\beta\b/g, 'β')
    .replace(/\\kappa\b/g, 'κ')
    .replace(/\\rho\b/g, 'ρ')
    .replace(/\\phi\b/g, 'φ')
    .replace(/\\Omega\b/g, 'Ω')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\(?:tilde|hat|text|mathrm|operatorname)\{([^}]+)\}/g, '$1')
    .replace(/\^\{([^}]+)\}/g, (_m, inner: string) => toUnicodeSuperscript(inner))
    .replace(/\^([0-9\-+ni])/g, (_m, ch: string) => toUnicodeSuperscript(ch))
    .replace(/\\([a-zA-Z]+)/g, '$1')
    .replace(/[{}^]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function renderEpistemicBadge(code: string): string | null {
  const trimmed = code.trim();
  if (trimmed === '[PROVEN GR]') {
    return '<span class="ep-tag ep-gr">PROVEN GR</span>';
  }
  if (trimmed === '[INTERPRETATION]') {
    return '<span class="ep-tag ep-interp">INTERPRETATION</span>';
  }
  if (trimmed === '[CONJECTURE]') {
    return '<span class="ep-tag ep-conj">CONJECTURE</span>';
  }
  if (trimmed === '[PROVEN GR / INTERPRETATION]') {
    return '<span class="ep-tag ep-gr">PROVEN GR</span> <span class="ep-tag ep-interp">INTERPRETATION</span>';
  }
  if (trimmed === '[PROVEN GR + CONJECTURE]') {
    return '<span class="ep-tag ep-gr">PROVEN GR</span> <span class="ep-tag ep-conj">CONJECTURE</span>';
  }
  return null;
}

function extractTrailingBadges(headingContent: string): { titlePart: string; badgesHtml: string } {
  let titlePart = headingContent.trim();
  const badges: string[] = [];

  while (true) {
    const match = titlePart.match(/\s*`([^`\n]+)`\s*$/);
    if (!match) break;
    const badgeHtml = renderEpistemicBadge(match[1]!);
    if (!badgeHtml) break;
    badges.unshift(badgeHtml);
    titlePart = titlePart.slice(0, match.index).trimEnd();
  }

  return {
    titlePart,
    badgesHtml: badges.join(' '),
  };
}

function resolveDocLink(href: string): { docId: string; anchor: string | null } | null {
  const [pathPart, hashPart] = href.split('#');
  const clean = (pathPart ?? '').trim();
  if (!clean.toLowerCase().endsWith('.md')) return null;
  const base = clean.split('/').pop()?.toLowerCase() ?? '';
  const docId = DOC_LINK_MAP[base];
  if (!docId) return null;
  const anchor = hashPart?.trim() || null;
  return { docId, anchor };
}

/**
 * Render inline Markdown (code spans, epistemic badges, KaTeX $...$, links, bold, italic)
 * while strictly protecting math and code tokens from HTML escaping or emphasis mangling.
 */
export function renderInlineMarkdown(raw: string): string {
  const tokens: string[] = [];
  const stash = (html: string): string => {
    const id = tokens.length;
    tokens.push(html);
    return `\u0000TOK${id}\u0000`;
  };

  // 1. Protect inline code spans (`...`) and epistemic badge tags
  let out = raw.replace(/`([^`\n]+)`/g, (_m, code: string) => {
    const badge = renderEpistemicBadge(code);
    if (badge) return stash(badge);
    return stash(`<code class="paper-code">${escapeHtml(code)}</code>`);
  });

  // 2. Protect inline display-math if present on one line ($$...$$) then inline math ($...$)
  out = out.replace(/\$\$([^$\n]+)\$\$/g, (_m, expr: string) => stash(renderTex(expr, true)));
  out = out.replace(/(?<!\\)\$(?!\$)([^$\n]+?)(?<!\\)\$/g, (_m, expr: string) =>
    stash(renderTex(expr, false)),
  );

  // 3. Escape raw HTML in plain prose
  out = escapeHtml(out);

  // 4. Markdown links [label](href) — intercept internal .md cross-references and same-page #anchors
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, href: string) => {
    const resolved = resolveDocLink(href);
    if (resolved) {
      const anchorAttr = resolved.anchor ? ` data-doc-anchor="${resolved.anchor}"` : '';
      const linkHref = resolved.anchor
        ? `#doc-${resolved.docId}-${encodeURIComponent(resolved.anchor)}`
        : `#doc-${resolved.docId}`;
      return stash(
        `<a href="${linkHref}" class="paper-doc-link" data-doc-jump="${resolved.docId}"${anchorAttr}>${label}</a>`,
      );
    }
    if (href.startsWith('#') && href.length > 1) {
      const anchor = href.slice(1).trim();
      return stash(
        `<a href="#${anchor}" class="paper-anchor-link" data-anchor-jump="${anchor}">${label}</a>`,
      );
    }
    const safeHref = href.startsWith('http://') || href.startsWith('https://') ? href : '#';
    const targetAttr = safeHref.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : '';
    return stash(`<a href="${safeHref}" class="paper-ext-link"${targetAttr}>${label}</a>`);
  });

  // 5. Bold (**...**) and hardened italic (*...* that never fires on Sgr A* / M87*)
  out = out.replace(/\*\*((?:(?!\*\*).)+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(?<![\w*])\*(?!\s)([^*\n]+?)(?<!\s)\*(?![\w*])/g, '<em>$1</em>');

  // 6. Restore stashed HTML tokens (iterate in case a link label contained a token)
  let guard = 0;
  while (out.includes('\u0000TOK') && guard < 4) {
    out = out.replace(/\u0000TOK(\d+)\u0000/g, (_m, idx: string) => tokens[Number(idx)] ?? '');
    guard++;
  }

  return out;
}

/** Join consecutive Markdown lines while preserving two-space trailing hard line breaks (`  \n`). */
function renderJoinedMarkdownLines(rawLines: string[]): string {
  const parts: string[] = [];
  for (let idx = 0; idx < rawLines.length; idx++) {
    const raw = rawLines[idx]!;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const hardBreak = idx < rawLines.length - 1 && / {2,}$/.test(raw);
    parts.push(trimmed);
    if (idx < rawLines.length - 1) {
      parts.push(hardBreak ? '\u0001BR\u0001' : ' ');
    }
  }
  return renderInlineMarkdown(parts.join('')).replace(/\u0001BR\u0001/g, '<br />');
}

/** Split a Markdown table row by `|` strictly outside `$...$` math and `` `...` `` code spans. */
function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);

  const cells: string[] = [];
  let cur = '';
  let inCode = false;
  let inMath = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i]!;
    const prev = i > 0 ? trimmed[i - 1] : '';
    if (ch === '`' && prev !== '\\') {
      inCode = !inCode;
      cur += ch;
    } else if (ch === '$' && !inCode && prev !== '\\') {
      inMath = !inMath;
      cur += ch;
    } else if (ch === '|' && !inCode && !inMath) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function isTableSeparator(line: string): boolean {
  const cells = splitTableRow(line);
  return cells.length >= 2 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function parseChiCellValue(cellRaw: string): number | null {
  const cleaned = cellRaw.replace(/[*$`\s]/g, '');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const val = parseFloat(cleaned);
  return Number.isFinite(val) && val >= 0 && val < 1 ? val : null;
}

interface MermaidNode {
  id: string;
  title: string;
  details: string[];
}

interface MermaidSubgraph {
  title: string;
  nodes: MermaidNode[];
}

function shortConceptLabel(title: string): string {
  const stripped = title.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return stripped || title;
}

function renderArchLayer(sg: MermaidSubgraph, idx: number): string {
  return `
    <div class="arch-layer">
      <div class="arch-layer-hdr">
        <span class="arch-layer-idx">0${idx + 1}</span>
        <span class="arch-layer-title">${escapeHtml(sg.title)}</span>
      </div>
      <div class="arch-layer-nodes">
        ${sg.nodes
          .map(
            (n) => `
              <div class="arch-node">
                <div class="arch-node-title">${escapeHtml(n.title)}</div>
                ${
                  n.details.length > 0
                    ? `<div class="arch-node-sub">${n.details.map(escapeHtml).join('<br />')}</div>`
                    : ''
                }
              </div>
            `,
          )
          .join('')}
      </div>
    </div>
  `;
}

/**
 * Render Mermaid flowchart blocks from `docs/` as clean monochrome Vercel-style
 * structured architecture/conceptual diagrams (zero heavy runtime dependency).
 */
function renderMermaidDiagram(source: string): string {
  const lines = source.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const subgraphs: MermaidSubgraph[] = [];
  const rootNodes: MermaidNode[] = [];
  const edges: Array<{ from: string; to: string }> = [];

  let activeSubgraph: MermaidSubgraph | null = null;

  for (const line of lines) {
    if (line.startsWith('flowchart') || line.startsWith('graph')) continue;
    if (line === 'end') {
      activeSubgraph = null;
      continue;
    }

    const sgMatch = line.match(/^subgraph\s+\S+\["([^"]+)"\]/);
    if (sgMatch) {
      activeSubgraph = { title: sgMatch[1]!, nodes: [] };
      subgraphs.push(activeSubgraph);
      continue;
    }

    const edgeMatch = line.match(/^([A-Za-z0-9_]+)\s*-->\s*([A-Za-z0-9_]+)$/);
    if (edgeMatch) {
      edges.push({ from: edgeMatch[1]!, to: edgeMatch[2]! });
      continue;
    }

    const nodeMatch =
      line.match(/^([A-Za-z0-9_]+)\["([^"]+)"\]$/) ??
      line.match(/^([A-Za-z0-9_]+)\[([^\]]+)\]$/);
    if (nodeMatch) {
      const id = nodeMatch[1]!;
      const rawLabel = nodeMatch[2]!.replace(/^"|"$/g, '');
      const parts = rawLabel.split(/<br\s*\/?>/i).map((p) => p.trim()).filter(Boolean);
      const node: MermaidNode = {
        id,
        title: parts[0] ?? id,
        details: parts.slice(1),
      };
      if (activeSubgraph) activeSubgraph.nodes.push(node);
      else rootNodes.push(node);
    }
  }

  if (subgraphs.length > 0) {
    // Map each node ID to its subgraph index so we only draw vertical arrows where actual cross-subgraph edges flow.
    const nodeToSg = new Map<string, number>();
    subgraphs.forEach((sg, sgIdx) => {
      for (const n of sg.nodes) nodeToSg.set(n.id, sgIdx);
    });

    const hasEdgeBetweenSubgraphs = (a: number, b: number): boolean => {
      for (const e of edges) {
        const fromSg = nodeToSg.get(e.from);
        const toSg = nodeToSg.get(e.to);
        if ((fromSg === a && toSg === b) || (fromSg === b && toSg === a)) {
          return true;
        }
      }
      return false;
    };

    // Group adjacent sibling subgraphs that have zero edges between one another into side-by-side rows.
    const rows: number[][] = [];
    for (let sgIdx = 0; sgIdx < subgraphs.length; sgIdx++) {
      const prevRow = rows[rows.length - 1];
      if (
        prevRow &&
        prevRow.every((existingIdx) => !hasEdgeBetweenSubgraphs(existingIdx, sgIdx))
      ) {
        prevRow.push(sgIdx);
      } else {
        rows.push([sgIdx]);
      }
    }

    const layersHtml = rows
      .map((row, rowIdx) => {
        const rowHtml =
          row.length > 1
            ? `<div class="arch-row-split">${row.map((idx) => renderArchLayer(subgraphs[idx]!, idx)).join('')}</div>`
            : renderArchLayer(subgraphs[row[0]!]!, row[0]!);
        const arrow =
          rowIdx < rows.length - 1
            ? '<div class="arch-flow-arrow" aria-hidden="true">↓</div>'
            : '';
        return `${rowHtml}${arrow}`;
      })
      .join('');

    return `<div class="paper-diagram paper-diagram-arch" role="figure" aria-label="Module dependency diagram">${layersHtml}</div>`;
  }

  if (rootNodes.length > 0) {
    const nodeMeta = new Map<string, { idx: string; short: string; full: string }>();
    const chainHtml = rootNodes
      .map((n, idx) => {
        const num = String(idx + 1).padStart(2, '0');
        nodeMeta.set(n.id, {
          idx: num,
          short: shortConceptLabel(n.title),
          full: n.title,
        });
        return `
          <div class="concept-card">
            <div class="concept-idx">${num}</div>
            <div class="concept-title">${escapeHtml(n.title)}</div>
            ${
              n.details.length > 0
                ? `<div class="concept-sub">${n.details.map(escapeHtml).join('<br />')}</div>`
                : ''
            }
          </div>
        `;
      })
      .join('');

    const edgeSummary =
      edges.length > 0
        ? `<div class="concept-edges">${edges
            .map((e) => {
              const from = nodeMeta.get(e.from);
              const to = nodeMeta.get(e.to);
              const label =
                from && to
                  ? `${from.idx} ${from.short} → ${to.idx} ${to.short}`
                  : `${e.from} → ${e.to}`;
              const tooltip =
                from && to ? ` title="${escapeHtml(`${from.idx} ${from.full} → ${to.idx} ${to.full}`)}"` : '';
              return `<span${tooltip}>${escapeHtml(label)}</span>`;
            })
            .join('')}</div>`
        : '';

    return `<div class="paper-diagram paper-diagram-concept" role="figure" aria-label="Conceptual dependency flow"><div class="concept-grid">${chainHtml}</div>${edgeSummary}</div>`;
  }

  return `<pre class="paper-pre"><code>${escapeHtml(source)}</code></pre>`;
}

/**
 * Complete Markdown + KaTeX + GFM Table + Mermaid-Diagram renderer for the `docs/` corpus.
 */
export function renderMarkdownDocument(markdown: string): RenderedMarkdownDoc {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const htmlParts: string[] = [];
  const toc: DocTocEntry[] = [];
  const usedSlugs = new Set<string>();

  let title = '';
  let equationCount = 0;
  let i = 0;

  const uniqueSlug = (text: string): string => {
    const base = slugify(text);
    let candidate = base;
    let n = 2;
    while (usedSlugs.has(candidate)) {
      candidate = `${base}-${n++}`;
    }
    usedSlugs.add(candidate);
    return candidate;
  };

  const renderEqBlock = (latex: string): string => {
    equationCount++;
    return `
      <div class="paper-eq-block">
        <div class="paper-eq-math">${renderTex(latex, true)}</div>
        <span class="paper-eq-num">(${equationCount})</span>
      </div>
    `;
  };

  const consumeDisplayMathAt = (startIdx: number): { latex: string; nextIdx: number } | null => {
    const t = lines[startIdx]?.trim() ?? '';
    if (!t.startsWith('$$')) return null;
    if (t.length > 4 && t.endsWith('$$')) {
      return { latex: t.slice(2, -2), nextIdx: startIdx + 1 };
    }
    const buf: string[] = [];
    const firstRest = t.slice(2).trim();
    if (firstRest) buf.push(firstRest);
    let j = startIdx + 1;
    while (j < lines.length && !lines[j]!.trim().endsWith('$$')) {
      buf.push(lines[j]!);
      j++;
    }
    if (j < lines.length) {
      const lastRest = lines[j]!.trim().slice(0, -2).trim();
      if (lastRest) buf.push(lastRest);
      j++;
    }
    return { latex: buf.join('\n'), nextIdx: j };
  };

  const leadingSpaces = (s: string): number => {
    const m = s.match(/^(\s*)/);
    return m ? m[1]!.length : 0;
  };

  const parseList = (expectedIndent: number, depth: number): string => {
    const firstMatch = lines[i]!.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
    const isOrdered = firstMatch ? /^\d+\.$/.test(firstMatch[2]!) : false;
    const tag = isOrdered ? 'ol' : 'ul';
    const itemsHtml: string[] = [];

    while (i < lines.length) {
      const cur = lines[i]!;
      const m = cur.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
      if (!m || m[1]!.length !== expectedIndent) break;
      const curOrdered = /^\d+\.$/.test(m[2]!);
      if (curOrdered !== isOrdered) break;

      let textBuf: string[] = [m[3]!];
      const segments: string[] = [];
      let hasBlock = false;

      const flushText = (): void => {
        if (textBuf.length === 0) return;
        const rendered = renderJoinedMarkdownLines(textBuf);
        segments.push(hasBlock ? `<div class="paper-li-cont">${rendered}</div>` : rendered);
        textBuf = [];
      };

      i++;

      while (i < lines.length) {
        const next = lines[i]!;
        const nextTrim = next.trim();

        if (!nextTrim) {
          // Look ahead past blank lines for indented continuation / nested list / equation belonging to this item
          let k = i + 1;
          while (k < lines.length && !lines[k]!.trim()) k++;
          if (k >= lines.length) break;

          const peek = lines[k]!;
          const peekTrim = peek.trim();
          const peekIndent = leadingSpaces(peek);

          if (peekIndent >= expectedIndent + 2) {
            i = k;
            continue;
          }

          // Column-0 $$...$$ block followed by an indented continuation line belonging to this list item
          if (peekTrim.startsWith('$$')) {
            const dm = consumeDisplayMathAt(k);
            if (dm) {
              let afterIdx = dm.nextIdx;
              while (afterIdx < lines.length && !lines[afterIdx]!.trim()) afterIdx++;
              if (afterIdx < lines.length) {
                const afterLine = lines[afterIdx]!;
                if (
                  leadingSpaces(afterLine) >= expectedIndent + 2 &&
                  !/^\s*([-*]|\d+\.)\s+/.test(afterLine)
                ) {
                  flushText();
                  segments.push(renderEqBlock(dm.latex));
                  hasBlock = true;
                  i = afterIdx;
                  continue;
                }
              }
            }
          }

          break;
        }

        const nextIndent = leadingSpaces(next);
        if (nextIndent < expectedIndent + 2) break;

        // Nested ordered or unordered list (supports multi-level nesting)
        if (/^\s+([-*]|\d+\.)\s+/.test(next)) {
          flushText();
          segments.push(parseList(nextIndent, depth + 1));
          hasBlock = true;
          continue;
        }

        // Indented display math block $$...$$
        if (nextTrim.startsWith('$$')) {
          const dm = consumeDisplayMathAt(i);
          if (dm) {
            flushText();
            segments.push(renderEqBlock(dm.latex));
            hasBlock = true;
            i = dm.nextIdx;
            continue;
          }
        }

        // Indented prose continuation line (preserve trailing spaces for hard line breaks)
        textBuf.push(next.slice(Math.min(nextIndent, expectedIndent + 2)));
        i++;
      }

      flushText();
      itemsHtml.push(`<li>${segments.join('')}</li>`);
    }

    const listClass =
      depth === 0
        ? isOrdered
          ? 'paper-ol'
          : 'paper-ul'
        : isOrdered
          ? 'paper-sublist-ol'
          : 'paper-sublist';
    return `<${tag} class="${listClass}">${itemsHtml.join('')}</${tag}>`;
  };

  while (i < lines.length) {
    const line = lines[i]!;
    const trimmed = line.trim();

    // Blank line
    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block (```lang ... ```)
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim().toLowerCase();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.trim().startsWith('```')) {
        buf.push(lines[i]!);
        i++;
      }
      if (i < lines.length) i++; // consume closing ```
      const body = buf.join('\n');
      if (lang === 'mermaid') {
        htmlParts.push(renderMermaidDiagram(body));
      } else {
        htmlParts.push(`<pre class="paper-pre"><code class="lang-${escapeHtml(lang)}">${escapeHtml(body)}</code></pre>`);
      }
      continue;
    }

    // Standalone display math block $$ ... $$ (single-line or multi-line)
    if (trimmed.startsWith('$$')) {
      const dm = consumeDisplayMathAt(i);
      if (dm) {
        htmlParts.push(renderEqBlock(dm.latex));
        i = dm.nextIdx;
        continue;
      }
    }

    // Horizontal rule
    if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
      htmlParts.push('<hr class="paper-hr" />');
      i++;
      continue;
    }

    // Headings (# .. ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1]!.length;
      const content = headingMatch[2]!.trim();
      if (level === 1 && !title) {
        title = content;
        htmlParts.push(`<h1 class="paper-title">${renderInlineMarkdown(content)}</h1>`);
      } else {
        const id = uniqueSlug(content);
        const { titlePart, badgesHtml } = extractTrailingBadges(content);
        const plainTitle = titlePart
          .replace(/`\[[^\]]+\]`/g, '')
          .replace(/\$([^$]+)\$/g, (_m, tex: string) => cleanTexForToc(tex))
          .replace(/[*_`]/g, '')
          .trim();
        if (level === 2 || level === 3) {
          toc.push({ level, id, text: plainTitle });
        }
        const badgeWrap = badgesHtml
          ? `<span class="paper-h-badges">${badgesHtml}</span>`
          : '';
        htmlParts.push(
          `<h${level} id="${id}" class="paper-h${level}"><span class="paper-h-text">${renderInlineMarkdown(titlePart)}</span>${badgeWrap}</h${level}>`,
        );
      }
      i++;
      continue;
    }

    // Blockquote (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith('>')) {
        quoteLines.push(lines[i]!.trim().replace(/^>\s?/, ''));
        i++;
      }
      const quoteHtml = quoteLines
        .map((ql) => (ql ? `<p>${renderInlineMarkdown(ql)}</p>` : ''))
        .join('');
      htmlParts.push(`<blockquote class="paper-callout">${quoteHtml}</blockquote>`);
      continue;
    }

    // GFM Table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1]!)
    ) {
      const headers = splitTableRow(trimmed);
      const isChiBenchmarkTable =
        headers[0]?.includes('χ') || headers[0]?.includes('\\chi') || false;
      const isProseTable = headers.length <= 3 && !isChiBenchmarkTable;

      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length) {
        const rLine = lines[i]!.trim();
        if (!rLine || !rLine.includes('|')) break;
        rows.push(splitTableRow(rLine));
        i++;
      }

      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInlineMarkdown(h)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((row) => {
          const jumpChi = isChiBenchmarkTable ? parseChiCellValue(row[0] ?? '') : null;
          const rowAttr =
            jumpChi !== null
              ? ` data-chi-row="${jumpChi}" tabindex="0" role="button" title="Click to jump Observatory to χ = ${jumpChi}"`
              : isChiBenchmarkTable
                ? ' class="chi-row-static"'
                : '';
          const tds = row
            .map((cell, cellIdx) => {
              const cue =
                jumpChi !== null && cellIdx === 0
                  ? '<span class="chi-jump-cue" aria-hidden="true">↗</span>'
                  : '';
              return `<td>${renderInlineMarkdown(cell)}${cue}</td>`;
            })
            .join('');
          return `<tr${rowAttr}>${tds}</tr>`;
        })
        .join('')}</tbody>`;

      const tableClass = isProseTable ? 'paper-table ledger-table' : 'paper-table';
      const hintBar = isChiBenchmarkTable
        ? '<div class="paper-table-hint">Click any sub-critical row (χ &lt; 1) to jump the live Observatory</div>'
        : '';

      htmlParts.push(
        `<div class="paper-table-card">${hintBar}<div class="paper-table-wrap"><table class="${tableClass}">${thead}${tbody}</table></div></div>`,
      );
      continue;
    }

    // Ordered or Unordered Lists (supporting multi-level nesting, display math & hard breaks)
    const listStart = line.match(/^(\s*)([-*]|\d+\.)\s+(.+)$/);
    if (listStart) {
      htmlParts.push(parseList(listStart[1]!.length, 0));
      continue;
    }

    // Standard paragraph (join consecutive prose lines, preserving two-space hard line breaks)
    const paraLines: string[] = [line];
    i++;
    while (i < lines.length) {
      const next = lines[i]!;
      const nextTrim = next.trim();
      if (
        !nextTrim ||
        nextTrim.startsWith('#') ||
        nextTrim.startsWith('>') ||
        nextTrim.startsWith('```') ||
        nextTrim.startsWith('$$') ||
        /^---+$/.test(nextTrim) ||
        /^\*\*\*+$/.test(nextTrim) ||
        /^([-*]|\d+\.)\s+/.test(nextTrim) ||
        (nextTrim.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]!))
      ) {
        break;
      }
      paraLines.push(next);
      i++;
    }
    htmlParts.push(`<p class="paper-p">${renderJoinedMarkdownLines(paraLines)}</p>`);
  }

  const wordCount = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    title: title || 'Folded Infinity Documentation',
    html: htmlParts.join('\n'),
    toc,
    wordCount,
    equationCount,
  };
}
