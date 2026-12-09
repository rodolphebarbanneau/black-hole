import overviewMd from '../../docs/README.md?raw';
import paperMd from '../../docs/theory/01-folded-infinity-paper.md?raw';
import mathMd from '../../docs/theory/02-mathematical-formulation.md?raw';
import reviewMd from '../../docs/theory/03-critical-review.md?raw';
import archMd from '../../docs/architecture/simulation-architecture.md?raw';
import { renderMarkdownDocument, type DocTocEntry, type RenderedMarkdownDoc } from './markdown-renderer';

export type DocId = 'overview' | 'paper' | 'math' | 'review' | 'architecture';

export interface DocEntry {
  id: DocId;
  index: string;
  shortTitle: string;
  category: string;
  repoPath: string;
  markdown: string;
}

export const REPO_DOCS: readonly DocEntry[] = [
  {
    id: 'overview',
    index: '00',
    shortTitle: 'Documentation Index',
    category: 'INDEX',
    repoPath: 'docs/README.md',
    markdown: overviewMd,
  },
  {
    id: 'paper',
    index: '01',
    shortTitle: 'Folded Infinity Paper',
    category: 'THEORY',
    repoPath: 'docs/theory/01-folded-infinity-paper.md',
    markdown: paperMd,
  },
  {
    id: 'math',
    index: '02',
    shortTitle: 'Mathematical Formulation',
    category: 'PROOFS',
    repoPath: 'docs/theory/02-mathematical-formulation.md',
    markdown: mathMd,
  },
  {
    id: 'review',
    index: '03',
    shortTitle: 'Critical Review & Open Problems',
    category: 'REVIEW',
    repoPath: 'docs/theory/03-critical-review.md',
    markdown: reviewMd,
  },
  {
    id: 'architecture',
    index: '04',
    shortTitle: 'Simulation Architecture',
    category: 'ARCH',
    repoPath: 'docs/architecture/simulation-architecture.md',
    markdown: archMd,
  },
] as const;

/**
 * Tab 03: Unified Vercel-Style Research & Documentation Reader.
 * Renders all 5 canonical `docs/**\/*.md` files directly via Vite `?raw` imports (single source of truth),
 * with full KaTeX math, structured diagrams, sticky transparent right-rail scroll-spy outline, cross-doc links,
 * and clickable chi table rows.
 */
export class PaperView {
  private readonly host: HTMLElement | null;
  private readonly onJumpChi: (chi: number) => void;
  private readonly cache = new Map<DocId, RenderedMarkdownDoc>();
  private activeDocId: DocId = 'paper';

  private navBtns = new Map<DocId, HTMLButtonElement>();
  private tocListEl: HTMLElement | null = null;
  private mobileTocDetailsEl: HTMLDetailsElement | null = null;
  private mobileTocListEl: HTMLElement | null = null;
  private mainScrollEl: HTMLElement | null = null;
  private articleEl: HTMLElement | null = null;

  private tocButtonsById = new Map<string, HTMLButtonElement[]>();
  private trackedHeadings: HTMLElement[] = [];
  private activeTocId: string | null = null;
  private scrollRafId: number | null = null;

  constructor(onJumpChi: (chi: number) => void) {
    this.host = document.getElementById('docs-shell') ?? document.getElementById('paper-doc');
    this.onJumpChi = onJumpChi;
    if (!this.host) return;

    this.buildShell();
    this.selectDoc('paper', false);
  }

  private buildShell(): void {
    if (!this.host) return;

    const navHtml = REPO_DOCS.map(
      (doc) => `
        <button type="button" class="docs-nav-btn" data-doc-btn="${doc.id}">
          <span class="docs-nav-idx">${doc.index}</span>
          <span class="docs-nav-title">${doc.shortTitle}</span>
          <span class="docs-nav-cat">${doc.category}</span>
        </button>
      `,
    ).join('');

    this.host.innerHTML = `
      <aside class="docs-sidebar" aria-label="Documentation Navigation">
        <div class="docs-side-group">
          <div class="docs-side-kicker">DOCUMENTS (${REPO_DOCS.length})</div>
          <nav class="docs-nav-list">${navHtml}</nav>
        </div>
      </aside>
      <div class="docs-main" id="docs-main-scroll">
        <div class="docs-stage">
          <div class="docs-article-col">
            <details class="docs-mobile-toc" id="docs-mobile-toc">
              <summary class="docs-mobile-toc-summary">On this page</summary>
              <nav class="docs-toc-list" id="docs-mobile-toc-list" aria-label="Document Outline"></nav>
            </details>
            <article class="paper-doc" id="docs-article-body"></article>
          </div>
          <aside class="docs-outline" aria-label="On This Page">
            <div class="docs-side-kicker">ON THIS PAGE</div>
            <nav class="docs-toc-list" id="docs-toc-list" aria-label="Document Outline"></nav>
          </aside>
        </div>
      </div>
    `;

    this.tocListEl = this.host.querySelector('#docs-toc-list');
    this.mobileTocDetailsEl = this.host.querySelector('#docs-mobile-toc');
    this.mobileTocListEl = this.host.querySelector('#docs-mobile-toc-list');
    this.mainScrollEl = this.host.querySelector('#docs-main-scroll');
    this.articleEl = this.host.querySelector('#docs-article-body');

    this.host.querySelectorAll<HTMLButtonElement>('[data-doc-btn]').forEach((btn) => {
      const id = btn.dataset.docBtn as DocId;
      this.navBtns.set(id, btn);
      btn.addEventListener('click', () => this.selectDoc(id, true));
    });

    if (this.mainScrollEl) {
      this.mainScrollEl.addEventListener(
        'scroll',
        () => {
          if (this.scrollRafId !== null) return;
          this.scrollRafId = window.requestAnimationFrame(() => {
            this.scrollRafId = null;
            this.updateScrollSpy();
          });
        },
        { passive: true },
      );
    }
  }

  private getRendered(doc: DocEntry): RenderedMarkdownDoc {
    const existing = this.cache.get(doc.id);
    if (existing) return existing;
    const rendered = renderMarkdownDocument(doc.markdown);
    this.cache.set(doc.id, rendered);
    return rendered;
  }

  private populateTocContainer(container: HTMLElement | null, entries: DocTocEntry[]): void {
    if (!container) return;
    container.textContent = '';

    if (entries.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'docs-toc-empty';
      empty.textContent = 'Top-level overview';
      container.appendChild(empty);
      return;
    }

    for (const entry of entries) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `docs-toc-item docs-toc-l${entry.level}`;
      btn.dataset.tocTarget = entry.id;
      btn.textContent = entry.text;

      btn.addEventListener('click', () => {
        this.scrollToAnchor(entry.id, true);
        if (this.mobileTocDetailsEl?.open) {
          this.mobileTocDetailsEl.open = false;
        }
      });

      const list = this.tocButtonsById.get(entry.id);
      if (list) list.push(btn);
      else this.tocButtonsById.set(entry.id, [btn]);

      container.appendChild(btn);
    }
  }

  private setActiveTocId(id: string | null): void {
    if (this.activeTocId === id) return;
    this.activeTocId = id;

    for (const [entryId, buttons] of this.tocButtonsById) {
      const isAct = entryId === id;
      for (const btn of buttons) {
        btn.classList.toggle('active', isAct);
        if (isAct) btn.setAttribute('aria-current', 'location');
        else btn.removeAttribute('aria-current');
      }
    }
  }

  private scrollToAnchor(targetId: string, smooth = true): boolean {
    if (!this.articleEl || !this.mainScrollEl) return false;
    const selector = `#${CSS.escape(targetId)}`;
    const targetEl = this.articleEl.querySelector<HTMLElement>(selector);
    if (!targetEl) return false;

    const containerRect = this.mainScrollEl.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const offsetTop = Math.max(0, this.mainScrollEl.scrollTop + (targetRect.top - containerRect.top) - 20);
    this.mainScrollEl.scrollTo({ top: offsetTop, behavior: smooth ? 'smooth' : 'auto' });
    this.setActiveTocId(targetId);
    return true;
  }

  private updateScrollSpy(): void {
    if (!this.mainScrollEl || this.trackedHeadings.length === 0) return;

    const container = this.mainScrollEl;
    const maxScroll = container.scrollHeight - container.clientHeight;
    if (maxScroll > 0 && container.scrollTop >= maxScroll - 4) {
      const last = this.trackedHeadings[this.trackedHeadings.length - 1];
      if (last?.id) this.setActiveTocId(last.id);
      return;
    }

    const containerTop = container.getBoundingClientRect().top;
    const threshold = 76;
    let activeId = this.trackedHeadings[0]?.id ?? null;

    for (const heading of this.trackedHeadings) {
      const relTop = heading.getBoundingClientRect().top - containerTop;
      if (relTop <= threshold) {
        activeId = heading.id;
      } else {
        break;
      }
    }

    this.setActiveTocId(activeId);
  }

  public selectDoc(docId: DocId, scrollToTop = true, anchor?: string | null): void {
    const idx = REPO_DOCS.findIndex((d) => d.id === docId);
    const doc = REPO_DOCS[idx >= 0 ? idx : 0]!;
    this.activeDocId = doc.id;

    for (const [k, btn] of this.navBtns) {
      const isAct = k === this.activeDocId;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-current', isAct ? 'page' : 'false');
    }

    const rendered = this.getRendered(doc);
    const readMinutes = Math.max(1, Math.round(rendered.wordCount / 210));
    const eqMeta =
      rendered.equationCount > 0 ? ` · ${rendered.equationCount} equations` : '';

    // Populate desktop right-rail & mobile collapsible outlines using DOM textContent (XSS-safe)
    this.tocButtonsById.clear();
    this.activeTocId = null;
    this.populateTocContainer(this.tocListEl, rendered.toc);
    this.populateTocContainer(this.mobileTocListEl, rendered.toc);
    if (this.mobileTocDetailsEl) {
      this.mobileTocDetailsEl.open = false;
      this.mobileTocDetailsEl.hidden = rendered.toc.length === 0;
    }

    // Previous / Next document navigation footer (omit empty placeholder spans)
    const prevDoc = idx > 0 ? REPO_DOCS[idx - 1] : null;
    const nextDoc = idx >= 0 && idx < REPO_DOCS.length - 1 ? REPO_DOCS[idx + 1] : null;
    const prevBtn = prevDoc
      ? `<button type="button" class="docs-pager docs-pager-prev" data-doc-jump="${prevDoc.id}">
           <span class="docs-pager-dir">← Previous</span>
           <span class="docs-pager-name">${prevDoc.index} · ${prevDoc.shortTitle}</span>
         </button>`
      : '';
    const nextBtn = nextDoc
      ? `<button type="button" class="docs-pager docs-pager-next${!prevDoc ? ' docs-pager-only-next' : ''}" data-doc-jump="${nextDoc.id}">
           <span class="docs-pager-dir">Next →</span>
           <span class="docs-pager-name">${nextDoc.index} · ${nextDoc.shortTitle}</span>
         </button>`
      : '';
    const footerNav =
      prevBtn || nextBtn
        ? `<nav class="docs-footer-nav" aria-label="Adjacent Documents">${prevBtn}${nextBtn}</nav>`
        : '';

    if (this.articleEl) {
      this.articleEl.innerHTML = `
        <div class="paper-doc-topbar">
          <span class="paper-doc-path">${doc.repoPath}</span>
          <span class="paper-doc-stats">~${readMinutes} min read${eqMeta}</span>
        </div>
        <div class="paper-markdown">${rendered.html}</div>
        ${footerNav}
      `;

      // Cache h2/h3 headings matching TOC entries for passive scroll-spy
      const tocIds = new Set(rendered.toc.map((entry) => entry.id));
      this.trackedHeadings = Array.from(
        this.articleEl.querySelectorAll<HTMLElement>('h2[id], h3[id]'),
      ).filter((el) => tocIds.has(el.id));

      // Wire internal .md cross-links (with optional #section anchor) & bottom prev/next pagers
      this.articleEl.querySelectorAll<HTMLElement>('[data-doc-jump]').forEach((el) => {
        el.addEventListener('click', (e) => {
          e.preventDefault();
          const targetDoc = el.dataset.docJump as DocId;
          const targetAnchor = el.dataset.docAnchor ?? null;
          if (targetDoc) {
            this.selectDoc(targetDoc, !targetAnchor, targetAnchor);
          }
        });
      });

      // Wire same-page #anchor links
      this.articleEl.querySelectorAll<HTMLElement>('[data-anchor-jump]').forEach((el) => {
        el.addEventListener('click', (e) => {
          e.preventDefault();
          const targetAnchor = el.dataset.anchorJump;
          if (targetAnchor) this.scrollToAnchor(targetAnchor, true);
        });
      });

      // Wire interactive chi benchmark table rows (pointer + keyboard Enter/Space)
      this.articleEl.querySelectorAll<HTMLTableRowElement>('tr[data-chi-row]').forEach((row) => {
        const triggerJump = (): void => {
          const chi = parseFloat(row.dataset.chiRow ?? '0');
          if (Number.isFinite(chi)) this.onJumpChi(chi);
        };
        row.addEventListener('click', triggerJump);
        row.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerJump();
          }
        });
      });
    }

    if (anchor) {
      const jumped = this.scrollToAnchor(anchor, false);
      if (!jumped && this.mainScrollEl) {
        this.mainScrollEl.scrollTop = 0;
        this.setActiveTocId(rendered.toc[0]?.id ?? null);
      }
    } else {
      if (scrollToTop && this.mainScrollEl) {
        this.mainScrollEl.scrollTop = 0;
      }
      this.setActiveTocId(rendered.toc[0]?.id ?? null);
    }
  }
}
