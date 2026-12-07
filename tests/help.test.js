import { describe, expect, it } from 'vitest';
import { filterHelpTopics, getHelpTopicsForMode, HELP_TOPICS } from '../src/core/help.js';

describe('Guia Tenho Dúvida', () => {
  it('covers all main modules and financial status rules', () => {
    const ids = HELP_TOPICS.map((topic) => topic.id);
    expect(ids).toEqual([
      'start', 'overview', 'installation', 'navigation', 'balances', 'modules', 'planning',
      'faq', 'daily', 'data', 'limitations'
    ]);
    const balances = HELP_TOPICS.find((topic) => topic.id === 'balances');
    expect(balances.blocks.some((block) => block.title === 'Paid — pago')).toBe(true);
    expect(balances.blocks.some((block) => block.title === 'Pending — pendente')).toBe(true);
    expect(balances.blocks.some((block) => block.title === 'Scheduled — agendado')).toBe(true);
  });

  it('documents account, card, coffer, backup and PWA limitations', () => {
    const text = JSON.stringify(HELP_TOPICS);
    expect(text).toContain('Cartões');
    expect(text).toContain('Cofrinhos');
    expect(text).toContain('Backup');
    expect(text).toContain('PWA');
  });

  it('shows manual installation steps in the essential help mode', () => {
    const help = JSON.stringify(getHelpTopicsForMode(HELP_TOPICS, 'essential'));
    expect(help).toContain('Instalar o app');
    expect(help).toContain('Adicionar à Tela de Início');
    expect(help).toContain('Adicionar à tela inicial');
  });

  it('includes a three-minute onboarding and practical FAQ with accent-insensitive search', () => {
    expect(HELP_TOPICS.find((topic) => topic.id === 'start').title)
      .toBe('Por onde começar em 3 minutos');
    expect(filterHelpTopics(HELP_TOPICS, 'fatura').some((topic) => topic.id === 'faq')).toBe(true);
    expect(filterHelpTopics(HELP_TOPICS, 'cofrinho').some((topic) => topic.id === 'faq')).toBe(true);
    expect(filterHelpTopics(HELP_TOPICS, 'inexistente')).toEqual([]);
  });

  it('keeps essential answers focused and exposes advanced material in complete mode', () => {
    const essential = JSON.stringify(getHelpTopicsForMode(HELP_TOPICS, 'essential')).toLocaleLowerCase('pt-BR');
    const complete = JSON.stringify(getHelpTopicsForMode(HELP_TOPICS, 'complete')).toLocaleLowerCase('pt-BR');

    ['saldo', 'lançamentos', 'fatura', 'cofrinho', 'backup', 'começar'].forEach((term) => {
      expect(essential).toContain(term);
    });
    ['webrtc', 'ctrl+k', 'dias úteis', 'parceladas'].forEach((term) => {
      expect(essential).not.toContain(term);
      expect(complete).toContain(term);
    });
    expect(filterHelpTopics(HELP_TOPICS, 'p2p', 'essential')).toEqual([]);
    expect(filterHelpTopics(HELP_TOPICS, 'p2p', 'complete').length).toBeGreaterThan(0);
    expect(filterHelpTopics(HELP_TOPICS, 'backup', 'essential').length).toBeGreaterThan(0);
  });
});
