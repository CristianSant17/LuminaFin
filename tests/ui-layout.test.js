import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function rulesFor(selector) {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors]) => selectors.trim().split(',').some((item) => item.trim() === selector));
}

describe('Responsive UI layer contracts', () => {
  it('keeps toasts in the upper viewport instead of covering the missions control', () => {
    const toastRules = rulesFor('.toast-container').map(([, , declarations]) => declarations);
    const missionRules = rulesFor('.missions-float-button').map(([, , declarations]) => declarations);

    expect(toastRules.some((rule) => /top\s*:/.test(rule) && /z-index\s*:\s*930/.test(rule))).toBe(true);
    expect(missionRules.some((rule) => /bottom\s*:\s*calc\(94px \+ env\(safe-area-inset-bottom\)\)/.test(rule)
      && /z-index\s*:\s*890/.test(rule))).toBe(true);
  });

  it('gives welcome content a single readable column and caps the desktop content width', () => {
    expect(rulesFor('.tutorial-modal-content').some(([, , declarations]) => /width\s*:\s*min\(560px/.test(declarations))).toBe(true);
    expect(css).toMatch(/\.tutorial-modal-content\s*>\s*\.form-grid[\s\S]*?grid-template-columns\s*:\s*minmax\(0,\s*1fr\)/);
    expect(rulesFor('.content').some(([, , declarations]) => /width\s*:\s*min\(100%,\s*1680px\)/.test(declarations))).toBe(true);
    expect(css).toMatch(/#transactions\s*>\s*\.panel-header\s*\{[^}]*grid-template-columns\s*:\s*minmax\(0,\s*0\.7fr\)\s+minmax\(0,\s*1\.3fr\)/);
  });

  it('keeps category budgets in Categories and offers an explicit appearance reset', () => {
    const categoriesStart = html.indexOf('id="categories"');
    const budget = html.indexOf('id="categoryBudgetTitle"');
    const fixedExpensesStart = html.indexOf('id="fixed"');
    const settingsStart = html.indexOf('id="admin"');

    expect(categoriesStart).toBeGreaterThanOrEqual(0);
    expect(budget).toBeGreaterThan(categoriesStart);
    expect(budget).toBeLessThan(fixedExpensesStart);
    expect(budget).toBeLessThan(settingsStart);
    expect(html.match(/id="categoryBudgetTitle"/g)).toHaveLength(1);
    expect(html).toContain('data-appearance-preset="default">Restaurar padrão do tema');
  });
});
