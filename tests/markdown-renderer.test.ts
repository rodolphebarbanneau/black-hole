import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderInlineMarkdown, renderMarkdownDocument } from '@/ui/markdown-renderer';

const DOC_FILES = [
  'docs/README.md',
  'docs/theory/01-folded-infinity-paper.md',
  'docs/theory/02-mathematical-formulation.md',
  'docs/theory/03-critical-review.md',
  'docs/architecture/simulation-architecture.md',
] as const;

const ALL_MARKDOWN_FILES = ['README.md', ...DOC_FILES] as const;

describe('Docs Markdown + KaTeX + Diagram Renderer', () => {
  it('renders all 5 repository docs cleanly with zero KaTeX errors, raw $$ delimiters, or broken TOC text', () => {
    for (const relPath of DOC_FILES) {
      const md = readFileSync(resolve(process.cwd(), relPath), 'utf8');
      const rendered = renderMarkdownDocument(md);

      expect(rendered.title.length).toBeGreaterThan(5);
      expect(rendered.html).not.toContain('katex-error');
      expect(rendered.html).not.toContain('$$');
      expect(rendered.html).not.toContain('flowchart TB');
      expect(rendered.html).not.toContain('flowchart LR');
      // All internal .md cross-links should become data-doc-jump links
      expect(rendered.html).not.toMatch(/href="[^"]*\.md(?:#[^"]*)?"/);
      expect(rendered.toc.length).toBeGreaterThan(0);
      for (const entry of rendered.toc) {
        expect(entry.text).not.toContain('\\');
        expect(entry.text).not.toContain('^');
      }
    }
  });

  it('has zero parenthesized epistemic badges in raw Markdown or rendered HTML across README.md and all 5 docs', () => {
    for (const relPath of ALL_MARKDOWN_FILES) {
      const md = readFileSync(resolve(process.cwd(), relPath), 'utf8');
      expect(md).not.toMatch(/\(\s*`\[(?:PROVEN|INTERPRETATION|CONJECTURE)/);

      const rendered = renderMarkdownDocument(md);
      expect(rendered.html).not.toMatch(/\(\s*<span class="ep-tag/);
    }
  });

  it('formats superscripts cleanly in TOC entries (including 10⁻⁵ in Doc 02)', () => {
    const mathMd = readFileSync(
      resolve(process.cwd(), 'docs/theory/02-mathematical-formulation.md'),
      'utf8',
    );
    const rendered = renderMarkdownDocument(mathMd);

    const asymEntry = rendered.toc.find((e) => e.text.includes('Numerically Safe Asymptotics'));
    expect(asymEntry).toBeDefined();
    expect(asymEntry?.text).toContain('10⁻⁵');
    expect(asymEntry?.text).not.toContain('^');
  });

  it('wraps heading text in .paper-h-text and trailing badges in .paper-h-badges without flex-gap leaks', () => {
    const paperMd = readFileSync(
      resolve(process.cwd(), 'docs/theory/01-folded-infinity-paper.md'),
      'utf8',
    );
    const paperRendered = renderMarkdownDocument(paperMd);

    expect(paperRendered.html).toMatch(
      /<h3 id="[^"]+" class="paper-h3"><span class="paper-h-text">4\.2 Exact Nariai Convergence \(<span class="katex">[\s\S]+?<\/span>\)<\/span><span class="paper-h-badges"><span class="ep-tag ep-gr">PROVEN GR<\/span><\/span><\/h3>/,
    );

    const mathMd = readFileSync(
      resolve(process.cwd(), 'docs/theory/02-mathematical-formulation.md'),
      'utf8',
    );
    const mathRendered = renderMarkdownDocument(mathMd);
    expect(mathRendered.html).toMatch(
      /<h3 id="[^"]+" class="paper-h3"><span class="paper-h-text">5\.5 Phenomenological 360° Conformal-Potential Funnel \(<code class="paper-code">src\/physics\/conformal-funnel\.ts<\/code>\)<\/span><\/h3>/,
    );
  });

  it('preserves list continuity across display equations in 03-critical-review.md (both indented and column-0)', () => {
    const reviewMd = readFileSync(
      resolve(process.cwd(), 'docs/theory/03-critical-review.md'),
      'utf8',
    );
    const rendered = renderMarkdownDocument(reviewMd);

    // Section 2.3 should contain a single <ul> wrapping all 4 bullets with the Babichev equation inside bullet 2
    const sec23Start = rendered.html.indexOf('2.3 The Phantom Accretion');
    const sec24Start = rendered.html.indexOf('2.4 Time Orientation');
    expect(sec23Start).toBeGreaterThan(-1);
    expect(sec24Start).toBeGreaterThan(sec23Start);

    const sec23Html = rendered.html.slice(sec23Start, sec24Start);
    const ulMatches = sec23Html.match(/<ul class="paper-ul">/g) ?? [];
    expect(ulMatches).toHaveLength(1);
    expect(sec23Html).toContain('paper-eq-block');
    expect(sec23Html).toContain('paper-li-cont');
    expect(sec23Html.indexOf('paper-eq-block')).toBeLessThan(sec23Html.indexOf('driving'));

    // Also verify column-0 $$...$$ followed by an indented continuation stays in the same list
    const synthetic = [
      '- First item',
      '- Second item:',
      '',
      '$$E = mc^2$$',
      '',
      '  continuing second item.',
      '- Third item',
    ].join('\n');
    const synRendered = renderMarkdownDocument(synthetic);
    expect(synRendered.html.match(/<ul class="paper-ul">/g) ?? []).toHaveLength(1);
    expect(synRendered.html.match(/<li>/g) ?? []).toHaveLength(3);
    expect(synRendered.html.indexOf('paper-eq-block')).toBeLessThan(
      synRendered.html.indexOf('continuing second item.'),
    );
  });

  it('preserves nested ordered lists and renders independent architecture subgraphs side-by-side in simulation-architecture.md', () => {
    const archMd = readFileSync(
      resolve(process.cwd(), 'docs/architecture/simulation-architecture.md'),
      'utf8',
    );
    const arch = renderMarkdownDocument(archMd);

    expect(arch.html).toContain('<ol class="paper-sublist-ol">');
    expect(arch.html).toContain('<strong>Funnel (Default — Phenomenological):</strong>');
    expect(arch.html).toContain('<strong>Abramowicz (Exact GR Isometric Embedding):</strong>');
    expect(arch.html).toContain('<strong>Flamm (Exact GR Isometric Embedding):</strong>');

    expect(arch.html).toContain('paper-diagram-arch');
    expect(arch.html).toContain('arch-row-split');
    expect(arch.html).toContain('sds-metric.ts');
    expect(arch.html).toContain('optical-raytracer.glsl.ts');
    expect(arch.html).toContain('markdown-renderer.ts');

    // Physics and Shaders must be inside the same .arch-row-split with NO downward arrow between them
    const splitMatch = arch.html.match(/<div class="arch-row-split">([\s\S]*?)<\/div>\s*<div class="arch-flow-arrow"/);
    expect(splitMatch).not.toBeNull();
    expect(splitMatch![1]).toContain('src/physics/');
    expect(splitMatch![1]).toContain('src/shaders/');
    expect(splitMatch![1]).not.toContain('arch-flow-arrow');

    // No false SDS --> PV edge in Mermaid source
    expect(archMd).not.toContain('SDS --> PV');
  });

  it('never turns astrophysical asterisks (Sgr A* ... M87*) into bogus <em> italics', () => {
    const html = renderInlineMarkdown(
      'Comparing Sgr A* (~4×10⁶ M☉) and M87* (~6.5×10⁹ M☉) with *genuine* emphasis and **bold**.',
    );
    expect(html).not.toContain('<em> (~4');
    expect(html).toContain('Sgr A*');
    expect(html).toContain('M87*');
    expect(html).toContain('<em>genuine</em>');
    expect(html).toContain('<strong>bold</strong>');
  });

  it('renders docs/README.md conceptual map edges with numbered titles instead of cryptic bare IDs', () => {
    const readme = renderMarkdownDocument(
      readFileSync(resolve(process.cwd(), 'docs/README.md'), 'utf8'),
    );

    expect(readme.html).toContain('paper-diagram-concept');
    expect(readme.html).toContain('data-doc-jump="paper"');
    expect(readme.html).toContain('data-doc-jump="math"');
    expect(readme.html).toContain('data-doc-jump="review"');
    expect(readme.html).toContain('data-doc-jump="architecture"');

    const edgesMatch = readme.html.match(/<div class="concept-edges">([\s\S]*?)<\/div>/);
    expect(edgesMatch).not.toBeNull();
    expect(edgesMatch![1]).toContain('01 Light Propagation → 02 Apparent Finite Mouth');
    expect(edgesMatch![1]).toContain('04 Cosmic Convergence → 05 Unified State');
    expect(edgesMatch![1]).not.toMatch(/>L → M</);
    expect(edgesMatch![1]).not.toMatch(/>C → U</);
  });

  it('wires accessible clickable data-chi-row attributes, jump cues, and static rows in 02-mathematical-formulation.md', () => {
    const md = readFileSync(
      resolve(process.cwd(), 'docs/theory/02-mathematical-formulation.md'),
      'utf8',
    );
    const rendered = renderMarkdownDocument(md);

    expect(rendered.equationCount).toBeGreaterThanOrEqual(20);
    expect(rendered.html).toContain('<div class="paper-table-card"><div class="paper-table-hint">');

    for (const chiVal of ['0', '0.3', '0.7', '0.95', '0.999', '0.9999']) {
      expect(rendered.html).toContain(`data-chi-row="${chiVal}" tabindex="0" role="button"`);
    }
    expect(rendered.html).toContain('chi-jump-cue');
    expect(rendered.html).toContain('class="chi-row-static"');
    // Super-critical / exact Nariai rows should NOT be clickable chi jumps
    expect(rendered.html).not.toContain('data-chi-row="1"');
    expect(rendered.html).not.toContain('data-chi-row="1.2"');
  });

  it('preserves #fragment anchors on .md cross-links, same-page #anchor links, and two-space hard line breaks', () => {
    const linkHtml = renderInlineMarkdown(
      'See [Critical Review](./03-critical-review.md#open-problems) and [Section 2](#section-2).',
    );
    expect(linkHtml).toContain('data-doc-jump="review"');
    expect(linkHtml).toContain('data-doc-anchor="open-problems"');
    expect(linkHtml).toContain('data-anchor-jump="section-2"');

    const hardBreakDoc = renderMarkdownDocument('Line one with hard break  \nLine two');
    expect(hardBreakDoc.html).toContain('Line one with hard break<br />Line two');
  });
});
