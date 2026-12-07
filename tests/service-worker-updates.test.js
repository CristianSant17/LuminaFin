import { describe, expect, it, vi } from 'vitest';
import { watchServiceWorkerUpdates } from '../src/ui/service-worker-updates.js';

class EventTargetStub {
  listeners = new Map();

  addEventListener(type, callback) {
    const callbacks = this.listeners.get(type) || new Set();
    callbacks.add(callback);
    this.listeners.set(type, callbacks);
  }

  removeEventListener(type, callback) {
    this.listeners.get(type)?.delete(callback);
  }

  dispatch(type) {
    for (const callback of this.listeners.get(type) || []) callback();
  }
}

function setup({ controlled = true, waiting = null } = {}) {
  const serviceWorker = new EventTargetStub();
  serviceWorker.controller = controlled ? {} : null;
  const registration = new EventTargetStub();
  registration.waiting = waiting;
  registration.installing = null;
  const onUpdateAvailable = vi.fn();
  const reload = vi.fn();
  const controller = watchServiceWorkerUpdates({
    serviceWorker,
    registration,
    onUpdateAvailable,
    reload
  });
  return { serviceWorker, registration, onUpdateAvailable, reload, controller };
}

describe('Service worker update prompt', () => {
  it('offers an already waiting worker only when the app is controlled', () => {
    const waiting = { postMessage: vi.fn() };
    const controlled = setup({ waiting });
    expect(controlled.onUpdateAvailable).toHaveBeenCalledWith(waiting);
    expect(setup({ controlled: false, waiting }).onUpdateAvailable).not.toHaveBeenCalled();
  });

  it('offers an update found after initial registration', () => {
    const worker = new EventTargetStub();
    worker.state = 'installed';
    const { registration, onUpdateAvailable } = setup();
    registration.installing = worker;
    registration.waiting = worker;
    registration.dispatch('updatefound');
    worker.dispatch('statechange');
    expect(onUpdateAvailable).toHaveBeenCalledWith(worker);
  });

  it('activates only on request and reloads once after controller change', () => {
    const waiting = { postMessage: vi.fn() };
    const { serviceWorker, reload, controller } = setup({ waiting });
    expect(reload).not.toHaveBeenCalled();
    expect(controller.activateWaitingWorker()).toBe(true);
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    serviceWorker.dispatch('controllerchange');
    serviceWorker.dispatch('controllerchange');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('allows dismissing the current worker and removing listeners', () => {
    const waiting = { postMessage: vi.fn() };
    const { serviceWorker, onUpdateAvailable, controller } = setup({ waiting });
    controller.dismiss();
    controller.destroy();
    serviceWorker.dispatch('controllerchange');
    expect(onUpdateAvailable).toHaveBeenCalledTimes(1);
  });
});
