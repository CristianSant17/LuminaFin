import { describe, expect, it } from 'vitest';
import {
  applyAppearance,
  getDefaultAppearanceColors,
  normalizeAppearanceSettings
} from '../src/core/appearance.js';
import { createEmptyState, migrateState } from '../src/storage/schema.js';

function createStyledElement() {
  const properties = new Map();
  return {
    properties,
    style: {
      fontSize: '',
      setProperty: (name, value) => properties.set(name, value)
    }
  };
}

describe('Personalização de aparência', () => {
  it('inicia com os campos de tema sincronizados', () => {
    const { settings } = createEmptyState();

    expect(settings.theme).toBe(settings.themeMode);
  });

  it('aplica as cores e preferências ajustadas nos tokens CSS em tempo real', () => {
    const root = createStyledElement();
    const body = createStyledElement();
    const settings = normalizeAppearanceSettings({
      themeMode: 'light',
      colors: {
        background: '#123456',
        header: '#234567',
        card: '#345678',
        accent: '#456789',
        text: '#56789a',
        border: '#6789ab'
      },
      appearance: { density: 'compact', radiusScale: 1.2, fontScale: 1.05 }
    });

    applyAppearance(settings, root, body);

    expect(root.properties.get('--ds-page')).toBe('#123456');
    expect(root.properties.get('--ds-surface')).toBe('#234567');
    expect(root.properties.get('--ds-surface-raised')).toBe('#345678');
    expect(root.properties.get('--ds-accent')).toBe('#456789');
    expect(root.properties.get('--ds-ink')).toBe('#56789a');
    expect(root.properties.get('--appearance-density')).toBe('0.86');
    expect(root.properties.get('--ds-radius')).toBe('calc(14px * 1.2)');
    expect(root.properties.get('--ds-card-gap')).toContain('0.86');
    expect(root.style.fontSize).toBe('105%');
    expect(body.properties.get('--ds-page')).toBe('#123456');
  });

  it('limita escalas seguras e restaura cores próprias do tema escolhido', () => {
    const normalized = normalizeAppearanceSettings({
      themeMode: 'light',
      colors: { accent: 'invalid' },
      appearance: { density: 'invalid', radiusScale: 8, fontScale: 0.1 }
    });

    expect(normalized.colors).toEqual(getDefaultAppearanceColors('light'));
    expect(normalized.appearance).toEqual({
      density: 'comfortable',
      radiusScale: 1.3,
      fontScale: 0.9
    });
  });

  it('preserva e sincroniza o tema claro ao migrar dados salvos', () => {
    const migrated = migrateState({
      settings: { theme: 'dark', themeMode: 'light' }
    });

    expect(migrated.settings.themeMode).toBe('light');
    expect(migrated.settings.theme).toBe('light');
  });

  it('migra as cores padrão antigas para a paleta do tema salvo', () => {
    const migrated = migrateState({
      settings: {
        themeMode: 'light',
        colors: {
          background: '#0b1120',
          header: '#111827',
          card: '#111827',
          accent: '#38bdf8',
          text: '#edf3fa',
          border: '#9db1c8'
        }
      }
    });

    expect(migrated.settings.colors).toEqual(getDefaultAppearanceColors('light'));
  });
});
