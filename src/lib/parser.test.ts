import { describe, it, expect } from 'vitest';
import { parseHtml, computeScore, ParseError } from '@/lib/parser';

const WELL_FORMED = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sample Landing Page | Great Coffee Roasters</title>
  <meta name="description" content="A concise, compelling summary of the page that is under 160 characters." />
  <link rel="canonical" href="https://example.com/" />
  <link rel="icon" href="/favicon.ico" />
  <meta property="og:title" content="Great Coffee Roasters" />
  <meta property="og:description" content="Freshly roasted beans delivered weekly." />
  <script type="application/ld+json">{ "@type":"Organization","name":"Great Coffee Roasters" }</script>
</head>
<body>
  <h1>Welcome to Great Coffee Roasters</h1>
  <h2>Our Beans</h2>
  <p>We source single-origin beans from small farms across Ethiopia, Colombia, and Guatemala. Every batch is roasted within seven days of shipping, so every cup tastes bright, clean, and alive. Subscribe to get fresh beans delivered weekly. Our roasters cup every lot before it ships, and we publish tasting notes for each origin so you always know what is in your mug. Choose whole bean or ground, adjust your delivery cadence anytime, and pause or skip a week without penalty. Members also get early access to limited micro-lots, free shipping on orders over forty dollars, and a complimentary bag of seasonal decaf each December.</p>
  <img src="/beans.jpg" alt="Roasted coffee beans in a burlap sack" />
  <img src="/cup.jpg" alt="A poured cup of coffee" />
  <a href="/shop">Shop beans</a>
  <a href="https://blog.example.com/guide">Brewing guide</a>
</body>
</html>`;

describe('parseHtml — happy path', () => {
  const { metrics, issues } = parseHtml(WELL_FORMED, 'https://example.com/');

  it('extracts the title and its length', () => {
    expect(metrics.title).toBe('Sample Landing Page | Great Coffee Roasters');
    expect(metrics.titleLength).toBe(metrics.title.length);
  });

  it('extracts the meta description', () => {
    expect(metrics.description).toMatch(/concise, compelling summary/);
    expect(metrics.descriptionLength).toBe(metrics.description.length);
  });

  it('counts headings correctly', () => {
    expect(metrics.h1Count).toBe(1);
    expect(metrics.h2Count).toBe(1);
  });

  it('counts images and flags none missing alt text', () => {
    expect(metrics.imageCount).toBe(2);
    expect(metrics.imagesWithoutAlt).toBe(0);
  });

  it('classifies internal vs external links', () => {
    expect(metrics.linkCount).toBe(2);
    expect(metrics.internalLinks).toBe(1);
    expect(metrics.externalLinks).toBe(1);
  });

  it('detects all present metadata flags', () => {
    expect(metrics.hasViewport).toBe(true);
    expect(metrics.hasCharset).toBe(true);
    expect(metrics.hasLang).toBe(true);
    expect(metrics.lang).toBe('en');
    expect(metrics.hasOpenGraph).toBe(true);
    expect(metrics.hasCanonical).toBe(true);
    expect(metrics.hasFavicon).toBe(true);
    expect(metrics.hasStructuredData).toBe(true);
  });

  it('produces no issues for a well-formed page', () => {
    expect(issues).toHaveLength(0);
  });

  it('scores a clean page at 100', () => {
    expect(computeScore(issues)).toBe(100);
  });
});

describe('parseHtml — missing metadata', () => {
  const MINIMAL = `<!doctype html>
<html>
<head><title>Hi</title></head>
<body><h1>Hi</h1><p>${'word '.repeat(120)}</p>
<img src="/a.png" /><img src="/b.png" />
<a href="/x">x</a>
</body>
</html>`;

  const { metrics, issues } = parseHtml(MINIMAL, 'https://example.com/');

  it('reports missing description, viewport, lang, canonical, og, favicon, structured data', () => {
    const rules = issues.map((i) => i.rule);
    expect(rules).toContain('missing-description');
    expect(rules).toContain('missing-viewport');
    expect(rules).toContain('missing-lang');
    expect(rules).toContain('missing-canonical');
    expect(rules).toContain('missing-opengraph');
    expect(rules).toContain('missing-favicon');
    expect(rules).toContain('missing-structured-data');
  });

  it('flags images without alt text', () => {
    expect(metrics.imagesWithoutAlt).toBe(2);
    expect(issues.map((i) => i.rule)).toContain('missing-alt');
  });

  it('does not flag title or h1 (both present)', () => {
    const rules = issues.map((i) => i.rule);
    expect(rules).not.toContain('missing-title');
    expect(rules).not.toContain('missing-h1');
  });

  it('lowers the score below 100', () => {
    expect(computeScore(issues)).toBeLessThan(100);
  });
});

describe('parseHtml — malformed metadata', () => {
  it('flags an overlong title and description', () => {
    const long = `<html><head><title>${'x'.repeat(80)}</title>
      <meta name="description" content="${'d'.repeat(200)}" /></head>
      <body><h1>y</h1><p>${'word '.repeat(120)}</p></body></html>`;
    const { issues } = parseHtml(long, 'https://example.com/');
    const rules = issues.map((i) => i.rule);
    expect(rules).toContain('long-title');
    expect(rules).toContain('long-description');
  });

  it('flags multiple h1 elements', () => {
    const html = `<html><head><title>ok</title>
      <meta name="description" content="desc" /></head>
      <body><h1>one</h1><h1>two</h1><p>${'word '.repeat(120)}</p></body></html>`;
    const { issues } = parseHtml(html, 'https://example.com/');
    expect(issues.map((i) => i.rule)).toContain('multiple-h1');
  });

  it('flags a short title', () => {
    const html = `<html><head><title>ok</title>
      <meta name="description" content="desc" /></head>
      <body><h1>h</h1><p>${'word '.repeat(120)}</p></body></html>`;
    const { issues } = parseHtml(html, 'https://example.com/');
    expect(issues.map((i) => i.rule)).toContain('short-title');
  });

  it('flags thin content', () => {
    const html = `<html><head><title>ok</title>
      <meta name="description" content="desc" /></head>
      <body><h1>h</h1><p>only a few words here</p></body></html>`;
    const { issues } = parseHtml(html, 'https://example.com/');
    expect(issues.map((i) => i.rule)).toContain('thin-content');
  });

  it('warns on unparseable hrefs', () => {
    const html = `<html><head><title>ok</title>
      <meta name="description" content="desc" /></head>
      <body><h1>h</h1><p>${'word '.repeat(120)}</p>
      <a href="http://[invalid">broken</a></body></html>`;
    const { issues } = parseHtml(html, 'https://example.com/');
    expect(issues.map((i) => i.rule)).toContain('invalid-href');
  });
});

describe('parseHtml — boundary cases', () => {
  it('throws ParseError on an empty document', () => {
    expect(() => parseHtml('', 'https://example.com/')).toThrow(ParseError);
    expect(() => parseHtml('   \n  ', 'https://example.com/')).toThrow(ParseError);
  });

  it('still extracts a title from a fragment without doctype', () => {
    const frag = `<html><head><title>Fragment</title>
      <meta name="description" content="d" /></head>
      <body><h1>h</h1><p>${'word '.repeat(120)}</p></body></html>`;
    const { metrics } = parseHtml(frag, 'https://example.com/');
    expect(metrics.title).toBe('Fragment');
  });
});

describe('computeScore — severity weighting', () => {
  it('deducts 15 per error, 7 per warning, 2 per info, floored at 0', () => {
    expect(computeScore([])).toBe(100);
    expect(computeScore([{ id: 'a', severity: 'error', rule: 'x', message: '' }])).toBe(85);
    expect(computeScore([{ id: 'a', severity: 'warning', rule: 'x', message: '' }])).toBe(93);
    expect(computeScore([{ id: 'a', severity: 'info', rule: 'x', message: '' }])).toBe(98);
    expect(
      computeScore(
        Array.from({ length: 10 }, (_, i) => ({ id: `e${i}`, severity: 'error' as const, rule: 'x', message: '' })),
      ),
    ).toBe(0);
  });
});
