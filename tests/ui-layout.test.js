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
    expect(css).toMatch(/#transactions\s*>\s*\.panel-header\s*\{[^}]*grid-template-columns\s*:\s*minmax\(0,\s*1fr\)/);
    expect(css).toMatch(/#transactions\s*>\s*\.panel-header \.filter-row\s*\{[^}]*minmax\(min\(100%,\s*170px\),\s*1fr\)/);
    expect(css).toMatch(/#transactions\s*>\s*\.panel-header \.filter-row\s*>\s*label:first-child,[\s\S]*?label:nth-child\(3\)\s*\{[^}]*grid-column\s*:\s*span 2/);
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

  it('keeps sidebar actions uniform and hides installation until the browser offers it', () => {
    const sidebarButtonRules = rulesFor('.sidebar .sidebar-footer > .secondary-button');

    expect(sidebarButtonRules.some(([, , declarations]) => /width\s*:\s*100%/.test(declarations)
      && /height\s*:\s*44px/.test(declarations)
      && /flex-wrap\s*:\s*nowrap/.test(declarations))).toBe(true);
    expect(html).toMatch(/class="secondary-button hidden" id="installAppButton"/);
    expect(html).toContain('no Chrome ou Edge abra o menu');
    expect(html).toContain('No iPhone, abra esta página no Safari');
  });

  it('lets transaction modal sections span the form and keeps nested selects within the modal', () => {
    expect(css).toMatch(/#transactionModal #transactionForm > \.form-grid > \.full-width\s*\{[^}]*grid-column\s*:\s*1\s*\/\s*-1/);
    expect(css).toMatch(/#transactionModal #transactionForm > \.form-grid > fieldset\.full-width \.form-grid\s*\{[^}]*grid-template-columns\s*:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
    expect(css).toMatch(/@media \(max-width:\s*640px\)[\s\S]*?#transactionModal #transactionForm > \.form-grid[\s\S]*?grid-template-columns\s*:\s*minmax\(0,\s*1fr\)/);
  });
});
