const EDITABLE_SELECTOR = 'input, textarea, select, [contenteditable="true"], [role="textbox"]';

export function resolveAppShortcut(event, isDesktop = true) {
  if (event?.key === 'Escape') return 'escape';
  if (!isDesktop || event?.ctrlKey || event?.metaKey || event?.altKey || event?.shiftKey) return null;
  if (event?.target?.closest?.(EDITABLE_SELECTOR)) return null;
  const key = String(event?.key || '').toLowerCase();
  if (key === 'n') return 'new-transaction';
  if (key === 'b') return 'pocket-check';
  return null;
}
