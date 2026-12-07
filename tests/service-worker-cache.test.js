import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const serviceWorker = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

describe('Cache do Service Worker', () => {
  it('tenta rede sem HTTP cache para recursos mutáveis e mantém fallback offline', () => {
    expect(serviceWorker).not.toContain('cache.addAll');
    expect(serviceWorker).toMatch(/new self\.Request\(event\.request,\s*\{\s*cache:\s*'no-store'\s*\}\)/);
    expect(serviceWorker).toContain('if (cached) return cached;');
  });
});
