import { describe, expect, it } from 'vitest';
import { hideAccessibleContainer } from '../src/ui/focus-management.js';

function createFocusTarget(documentRef, name, { hidden = false, focusWorks = true } = {}) {
  return {
    name,
    isConnected: true,
    disabled: false,
    hidden,
    closest: () => null,
    focus() {
      if (focusWorks) documentRef.activeElement = this;
    }
  };
}

function createContainer(activeElement, operations) {
  const container = {
    contains: (element) => element === activeElement,
    setAttribute(name, value) {
      operations.push(`${name}:${value}`);
    }
  };
  Object.defineProperty(container, 'inert', {
    set(value) {
      operations.push(`inert:${value}`);
    }
  });
  return container;
}

describe('Gerenciamento de foco em contêineres acessíveis', () => {
  it('devolve o foco ao acionador antes de esconder e inertizar o contêiner', () => {
    const operations = [];
    const documentRef = { activeElement: null };
    const focused = createFocusTarget(documentRef, 'close-button');
    const trigger = createFocusTarget(documentRef, 'missions-trigger');
    const container = createContainer(focused, operations);
    documentRef.activeElement = focused;
    trigger.focus = () => {
      operations.push('focus:trigger');
      documentRef.activeElement = trigger;
    };

    hideAccessibleContainer(container, { trigger, documentRef });

    expect(documentRef.activeElement).toBe(trigger);
    expect(operations).toEqual([
      'focus:trigger',
      'inert:true',
      'aria-hidden:true'
    ]);
  });

  it('usa o destino alternativo se o acionador não puder receber foco', () => {
    const operations = [];
    const documentRef = { activeElement: null };
    const focused = createFocusTarget(documentRef, 'modal-close');
    const trigger = createFocusTarget(documentRef, 'hidden-trigger', { focusWorks: false });
    const fallback = createFocusTarget(documentRef, 'page-title');
    const container = createContainer(focused, operations);
    documentRef.activeElement = focused;

    hideAccessibleContainer(container, { trigger, fallback, documentRef });

    expect(documentRef.activeElement).toBe(fallback);
    expect(operations.slice(-2)).toEqual(['inert:true', 'aria-hidden:true']);
  });
});
