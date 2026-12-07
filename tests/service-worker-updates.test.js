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
  registration.update = vi.fn(() => Promise.resolve());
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
    const waiting = new EventTargetStub();
    waiting.state = 'installed';
    waiting.postMessage = vi.fn();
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

  it('offers the dismissed worker again when the app opens in a new session', () => {
    const waiting = { postMessage: vi.fn() };
    const firstSession = setup({ waiting });
    firstSession.controller.dismiss();
    const nextSession = setup({ waiting });
    expect(nextSession.onUpdateAvailable).toHaveBeenCalledWith(waiting);
  });

  it('queues activation until an installing worker is ready', () => {
    const { serviceWorker, registration, reload, controller } = setup();
    const worker = new EventTargetStub();
    worker.state = 'installing';
    worker.postMessage = vi.fn();
    registration.installing = worker;

    expect(controller.activateWaitingWorker()).toBe(true);
    expect(registration.update).not.toHaveBeenCalled();
    worker.state = 'installed';
    registration.waiting = worker;
    worker.dispatch('statechange');
    expect(worker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    serviceWorker.dispatch('controllerchange');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('checks for an update when no worker is already installing', () => {
    const { registration, controller } = setup();
    expect(controller.activateWaitingWorker()).toBe(true);
    expect(registration.update).toHaveBeenCalledTimes(1);
  });

  it('reloads once after confirmation if the update check finds no waiting worker', async () => {
    const { reload, controller } = setup();
    controller.activateWaitingWorker();
    await Promise.resolve();
    await Promise.resolve();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
