function isAvailableFocusTarget(target) {
  if (!target || target.isConnected === false || target.disabled || target.hidden) return false;
  return !target.closest?.('[hidden], [inert]');
}

export function showAccessibleContainer(container) {
  if (!container) return;
  container.inert = false;
  container.setAttribute('aria-hidden', 'false');
}

export function hideAccessibleContainer(container, {
  trigger = null,
  fallback = null,
  documentRef = globalThis.document
} = {}) {
  if (!container) return;
  const activeElement = documentRef?.activeElement;
  if (activeElement && container.contains(activeElement)) {
    const targets = [...new Set([trigger, fallback])];
    for (const target of targets) {
      if (!target || container.contains(target) || !isAvailableFocusTarget(target)) continue;
      target.focus?.();
      const currentFocus = documentRef?.activeElement;
      if (!currentFocus || !container.contains(currentFocus)) break;
    }
    const remainingFocus = documentRef?.activeElement;
    if (remainingFocus && container.contains(remainingFocus)) remainingFocus.blur?.();
  }
  container.inert = true;
  container.setAttribute('aria-hidden', 'true');
}
