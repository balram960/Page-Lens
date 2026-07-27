import type { AuditMetrics, SeoIssue, IssueSeverity } from './types';

export class ParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ParseError';
  }
}

export class FetchTimeoutError extends Error {
  constructor(url: string, timeoutMs: number) {
    super(`Request to ${url} timed out after ${timeoutMs}ms`);
    this.name = 'FetchTimeoutError';
  }
}

let issueCounter = 0;
function issue(severity: IssueSeverity, rule: string, message: string): SeoIssue {
  issueCounter += 1;
  return { id: `issue-${issueCounter}`, severity, rule, message };
}

function textContent(el: Element | null): string {
  return el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

function attr(el: Element | null, name: string): string | null {
  const v = el?.getAttribute(name);
  return v && v.trim() !== '' ? v.trim() : null;
}

function meta(doc: Document, name: string): string | null {
  return attr(doc.querySelector(`meta[name="${name}"]`), 'content');
}

function metaProperty(doc: Document, prop: string): string | null {
  return attr(doc.querySelector(`meta[property="${prop}"]`), 'content');
}

function linkRel(doc: Document, rel: string): string | null {
  return attr(doc.querySelector(`link[rel="${rel}"]`), 'href');
}

export interface ParseResult {
  metrics: AuditMetrics;
  issues: SeoIssue[];
}

export function parseHtml(html: string, baseUrl: string): ParseResult {
  if (!html || html.trim() === '') {
    throw new ParseError('Document is empty');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const parserError = doc.querySelector('parsererror');
  if (parserError && textContent(doc.body).length === 0) {
    throw new ParseError(`Malformed HTML: ${textContent(parserError).slice(0, 120)}`);
  }

  const issues: SeoIssue[] = [];
  const title = textContent(doc.querySelector('title'));
  const description = meta(doc, 'description') ?? '';
  const h1s = Array.from(doc.querySelectorAll('h1'));
  const h2s = Array.from(doc.querySelectorAll('h2'));
  const images = Array.from(doc.querySelectorAll('img'));
  const links = Array.from(doc.querySelectorAll('a[href]'));
  const bodyText = textContent(doc.body);
  const words = bodyText ? bodyText.split(/\s+/).filter(Boolean) : [];

  let origin: URL | null = null;
  try {
    origin = new URL(baseUrl);
  } catch {
    origin = null;
  }

  let internalLinks = 0;
  let externalLinks = 0;
  for (const a of links) {
    const href = attr(a, 'href') ?? '';
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) {
      continue;
    }
    try {
      const resolved = new URL(href, baseUrl);
      if (origin && resolved.origin === origin.origin) {
        internalLinks += 1;
      } else {
        externalLinks += 1;
      }
    } catch {
      issues.push(issue('warning', 'invalid-href', `Link has an unparseable href: "${href.slice(0, 60)}"`));
    }
  }

  const imagesWithoutAlt = images.filter((img) => !attr(img, 'alt')).length;
  const hasViewport = !!doc.querySelector('meta[name="viewport"]');
  const hasCharset = !!doc.querySelector('meta[charset]') || !!doc.querySelector('meta[http-equiv="Content-Type"]');
  const htmlEl = doc.documentElement;
  const lang = attr(htmlEl, 'lang') ?? '';
  const hasLang = lang !== '';
  const hasOpenGraph = !!doc.querySelector('meta[property^="og:"]');
  const hasCanonical = !!doc.querySelector('link[rel="canonical"]');
  const hasFavicon = !!doc.querySelector('link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]');
  const hasStructuredData = !!doc.querySelector('script[type="application/ld+json"]');

  const metrics: AuditMetrics = {
    title,
    titleLength: title.length,
    description,
    descriptionLength: description.length,
    h1Count: h1s.length,
    h2Count: h2s.length,
    imageCount: images.length,
    imagesWithoutAlt,
    linkCount: links.length,
    internalLinks,
    externalLinks,
    wordCount: words.length,
    hasViewport,
    hasCharset,
    hasLang,
    lang,
    hasOpenGraph,
    hasCanonical,
    hasFavicon,
    hasStructuredData,
  };

  if (titleLengthIs(metrics.titleLength)) {
    if (metrics.titleLength === 0) issues.push(issue('error', 'missing-title', 'Page has no <title> element.'));
    else if (metrics.titleLength > 60) issues.push(issue('warning', 'long-title', `Title is ${metrics.titleLength} chars; keep under 60 for search results.`));
    else if (metrics.titleLength < 10) issues.push(issue('warning', 'short-title', `Title is only ${metrics.titleLength} chars; descriptive titles rank better.`));
  }

  if (metrics.descriptionLength === 0) {
    issues.push(issue('error', 'missing-description', 'Meta description is missing.'));
  } else if (metrics.descriptionLength > 160) {
    issues.push(issue('warning', 'long-description', `Description is ${metrics.descriptionLength} chars; keep under 160.`));
  }

  if (metrics.h1Count === 0) issues.push(issue('error', 'missing-h1', 'Page has no <h1> heading.'));
  else if (metrics.h1Count > 1) issues.push(issue('warning', 'multiple-h1', `Page has ${metrics.h1Count} <h1> elements; use one per page.`));

  if (metrics.imageCount > 0 && metrics.imagesWithoutAlt > 0) {
    issues.push(issue('warning', 'missing-alt', `${metrics.imagesWithoutAlt} of ${metrics.imageCount} images lack alt text.`));
  }

  if (!metrics.hasViewport) issues.push(issue('error', 'missing-viewport', 'Viewport meta tag is missing; mobile rendering will be poor.'));
  if (!metrics.hasCharset) issues.push(issue('warning', 'missing-charset', 'Character encoding declaration is missing.'));
  if (!metrics.hasLang) issues.push(issue('warning', 'missing-lang', '<html lang> attribute is missing; harms accessibility and search.'));
  if (!metrics.hasCanonical) issues.push(issue('info', 'missing-canonical', 'No canonical link tag found.'));
  if (!metrics.hasOpenGraph) issues.push(issue('info', 'missing-opengraph', 'No Open Graph tags found; social sharing previews will be bare.'));
  if (!metrics.hasFavicon) issues.push(issue('info', 'missing-favicon', 'No favicon link declared.'));
  if (!metrics.hasStructuredData) issues.push(issue('info', 'missing-structured-data', 'No JSON-LD structured data found.'));
  if (metrics.wordCount < 100) issues.push(issue('warning', 'thin-content', `Only ${metrics.wordCount} words of body text; thin content may rank poorly.`));

  return { metrics, issues };
}

function titleLengthIs(_n: number): boolean {
  return true;
}

export function computeScore(issues: SeoIssue[]): number {
  let score = 100;
  for (const i of issues) {
    if (i.severity === 'error') score -= 15;
    else if (i.severity === 'warning') score -= 7;
    else if (i.severity === 'info') score -= 2;
  }
  return Math.max(0, Math.min(100, score));
}

export async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, redirect: 'follow' });
    return res;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new FetchTimeoutError(url, timeoutMs);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
