import { beforeAll, afterAll } from 'vitest';
import { JSDOM } from 'jsdom';

let originalDOMParser: typeof DOMParser | undefined;

beforeAll(() => {
  if (typeof DOMParser === 'undefined') {
    const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://example.com/' });
    (globalThis as Record<string, unknown>).DOMParser = dom.window.DOMParser;
    originalDOMParser = undefined;
  }
});

afterAll(() => {
  if (originalDOMParser) {
    (globalThis as Record<string, unknown>).DOMParser = originalDOMParser;
  }
});
