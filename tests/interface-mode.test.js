import { describe, expect, it, vi } from 'vitest';
import { setInterfaceMode, syncInterfaceMode } from '../src/ui/interface-mode.js';

function createClassList() {
  const classes = new Set();
  return {
    toggle(name, force) {
      if (force) classes.add(name);
      else classes.delete(name);
      return force;
    },
    contains(name) {
      return classes.has(name);
    }
  };
}

function createModeButton(mode) {
  const attributes = new Map();
  const classes = createClassList();
  return {
    dataset: { interfaceMode: mode },
    classList: classes,
    setAttribute: (name, value) => attributes.set(name, value),
    getAttribute: (name) => attributes.get(name)
  };
}

function createRoot() {
  const buttons = [createModeButton('essential'), createModeButton('complete')];
  const root = {
    dataset: {},
    classList: createClassList(),
    querySelectorAll: () => buttons
  };
  return { root, buttons };
}

describe('Interface display mode', () => {
  it('updates, persists and immediately reflects the selected mode', () => {
    const settings = { interfaceMode: 'essential' };
    const { root, buttons } = createRoot();
    const persist = vi.fn();

    expect(setInterfaceMode(settings, 'complete', root, persist)).toBe('complete');
    expect(settings.interfaceMode).toBe('complete');
    expect(root.dataset.interfaceModeState).toBe('complete');
    expect(root.classList.contains('interface-essential')).toBe(false);
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    expect(buttons.map((button) => button.classList.contains('active'))).toEqual([false, true]);
    expect(persist).toHaveBeenCalledOnce();
  });

  it('restores the essential mode and hides advanced controls after state hydration', () => {
    const settings = { interfaceMode: 'essential' };
    const { root, buttons } = createRoot();

    expect(syncInterfaceMode(settings, root)).toBe('essential');
    expect(root.classList.contains('interface-essential')).toBe(true);
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
  });
});
