const PALETTES = {
  default: {
    dark: {
      background: '#0b1220',
      header: '#111b2b',
      card: '#162338',
      accent: '#38bdf8',
      text: '#edf3fa',
      border: '#9db1c8'
    },
    light: {
      background: '#f4f7fb',
      header: '#ffffff',
      card: '#f8fafc',
      accent: '#0876b9',
      text: '#152235',
      border: '#9aabbf'
    }
  },
  ocean: {
    dark: {
      background: '#071a2b',
      header: '#0c2b43',
      card: '#123b57',
      accent: '#38bdf8',
      text: '#e8f7ff',
      border: '#76a8c4'
    },
    light: {
      background: '#edf7fc',
      header: '#ffffff',
      card: '#e4f2f9',
      accent: '#0876b9',
      text: '#153349',
      border: '#8db7ce'
    }
  },
  forest: {
    dark: {
      background: '#102019',
      header: '#172c21',
      card: '#203b2c',
      accent: '#4ade80',
      text: '#effaf1',
      border: '#8caf91'
    },
    light: {
      background: '#f0f8f1',
      header: '#ffffff',
      card: '#e6f2e7',
      accent: '#16834a',
      text: '#1d3524',
      border: '#91b199'
    }
  }
};

const COLOR_KEYS = ['background', 'header', 'card', 'accent', 'text', 'border'];
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export function getDefaultAppearanceColors(themeMode = 'dark') {
  return { ...PALETTES.default[themeMode === 'light' ? 'light' : 'dark'] };
}

export function getAppearancePreset(name, themeMode = 'dark') {
  const palette = PALETTES[name] || PALETTES.default;
  return { ...palette[themeMode === 'light' ? 'light' : 'dark'] };
}

export function normalizeAppearanceSettings(settings = {}) {
  const mode = settings.themeMode === 'light' ? 'light' : 'dark';
  const defaults = getDefaultAppearanceColors(mode);
  const colors = settings.colors && typeof settings.colors === 'object' ? settings.colors : {};
  const appearance = settings.appearance && typeof settings.appearance === 'object'
    ? settings.appearance
    : {};

  return {
    ...settings,
    colors: Object.fromEntries(COLOR_KEYS.map((key) => [
      key,
      HEX_COLOR.test(colors[key] || '') ? colors[key] : defaults[key]
    ])),
    appearance: {
      density: appearance.density === 'compact' ? 'compact' : 'comfortable',
      radiusScale: Number.isFinite(Number(appearance.radiusScale))
        ? Math.min(1.3, Math.max(0.8, Number(appearance.radiusScale)))
        : 1,
      fontScale: Number.isFinite(Number(appearance.fontScale))
        ? Math.min(1.1, Math.max(0.9, Number(appearance.fontScale)))
        : 1
    }
  };
}

function mixColor(foreground, background, foregroundWeight) {
  const weight = foregroundWeight;
  const components = [1, 3, 5].map((index) => {
    const front = Number.parseInt(foreground.slice(index, index + 2), 16);
    const back = Number.parseInt(background.slice(index, index + 2), 16);
    return Math.round(front * weight + back * (1 - weight)).toString(16).padStart(2, '0');
  });
  return `#${components.join('')}`;
}

export function applyAppearance(settings, root, body) {
  const normalized = normalizeAppearanceSettings(settings);
  const { colors, appearance } = normalized;
  const compact = appearance.density === 'compact';
  const variables = {
    '--bg': colors.background,
    '--ds-page': colors.background,
    '--surface': colors.header,
    '--ds-surface': colors.header,
    '--surface-strong': colors.card,
    '--ds-surface-raised': colors.card,
    '--ds-surface-subtle': mixColor(colors.card, colors.background, 0.65),
    '--ds-surface-muted': mixColor(colors.card, colors.background, 0.7),
    '--text': colors.text,
    '--ds-ink': colors.text,
    '--ds-ink-soft': mixColor(colors.text, colors.background, 0.78),
    '--ds-ink-muted': mixColor(colors.text, colors.background, 0.62),
    '--accent': colors.accent,
    '--accent-strong': mixColor(colors.accent, colors.background, 0.78),
    '--ds-accent': colors.accent,
    '--ds-accent-strong': mixColor(colors.accent, colors.background, 0.78),
    '--accent-soft': `color-mix(in srgb, ${colors.accent} 14%, transparent)`,
    '--ds-accent-soft': `color-mix(in srgb, ${colors.accent} 12%, transparent)`,
    '--border-color': `color-mix(in srgb, ${colors.border} 22%, transparent)`,
    '--ds-border': `color-mix(in srgb, ${colors.border} 20%, transparent)`,
    '--ds-border-strong': `color-mix(in srgb, ${colors.border} 38%, transparent)`,
    '--border': `1px solid color-mix(in srgb, ${colors.border} 20%, transparent)`,
    '--appearance-density': compact ? '0.86' : '1',
    '--appearance-radius-scale': String(appearance.radiusScale),
    '--ds-radius-sm': `calc(8px * ${appearance.radiusScale})`,
    '--ds-radius': `calc(14px * ${appearance.radiusScale})`,
    '--ds-radius-lg': `calc(20px * ${appearance.radiusScale})`,
    '--radius-sm': `calc(8px * ${appearance.radiusScale})`,
    '--radius': `calc(16px * ${appearance.radiusScale})`,
    '--radius-lg': `calc(24px * ${appearance.radiusScale})`,
    '--radius-xl': `calc(32px * ${appearance.radiusScale})`,
    '--space-xs': `calc(0.25rem * ${compact ? 0.86 : 1})`,
    '--space-sm': `calc(0.5rem * ${compact ? 0.86 : 1})`,
    '--space': `calc(1rem * ${compact ? 0.86 : 1})`,
    '--space-lg': `calc(1.5rem * ${compact ? 0.86 : 1})`,
    '--space-xl': `calc(2rem * ${compact ? 0.86 : 1})`,
    '--space-2xl': `calc(3rem * ${compact ? 0.86 : 1})`,
    '--ds-card-padding': `calc(clamp(1rem, 1.45vw, 1.4rem) * ${compact ? 0.86 : 1})`,
    '--ds-card-gap': `calc(clamp(0.7rem, 1.25vw, 1rem) * ${compact ? 0.86 : 1})`
  };

  [root, body].forEach((element) => {
    Object.entries(variables).forEach(([name, value]) => element.style.setProperty(name, value));
  });
  root.style.fontSize = `${appearance.fontScale * 100}%`;
  return normalized;
}
