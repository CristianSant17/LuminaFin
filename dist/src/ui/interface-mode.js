export function syncInterfaceMode(settings, root) {
  const mode = settings.interfaceMode === 'complete' ? 'complete' : 'essential';
  settings.interfaceMode = mode;
  root.dataset.interfaceModeState = mode;
  root.classList.toggle('interface-essential', mode === 'essential');
  root.querySelectorAll('[data-interface-mode]').forEach((button) => {
    const active = button.dataset.interfaceMode === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  return mode;
}

export function setInterfaceMode(settings, mode, root, persist) {
  settings.interfaceMode = mode === 'complete' ? 'complete' : 'essential';
  syncInterfaceMode(settings, root);
  persist();
  return settings.interfaceMode;
}
