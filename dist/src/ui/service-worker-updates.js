export function watchServiceWorkerUpdates({
  serviceWorker,
  registration,
  onUpdateAvailable,
  onError = () => {},
  reload = () => window.location.reload()
}) {
  let waitingWorker = null;
  let dismissedWorker = null;
  let activationRequested = false;
  let reloadHandled = false;
  const observedWorkers = new WeakSet();
  const activationMessagesSent = new WeakSet();

  const activateWhenReady = (worker) => {
    const candidate = registration.waiting || worker || waitingWorker;
    if (!activationRequested || !candidate || activationMessagesSent.has(candidate)) return;
    if (candidate.state && candidate.state !== 'installed') return;
    activationMessagesSent.add(candidate);
    candidate.postMessage({ type: 'SKIP_WAITING' });
  };

  const notifyIfWaiting = () => {
    const candidate = registration.waiting || waitingWorker;
    if (!serviceWorker.controller || !candidate || candidate === dismissedWorker) return;
    waitingWorker = candidate;
    onUpdateAvailable(candidate);
    activateWhenReady(candidate);
  };

  const observeWorker = (worker) => {
    if (!worker || observedWorkers.has(worker)) return;
    observedWorkers.add(worker);
    worker.addEventListener('statechange', () => {
      if (worker.state !== 'installed') return;
      waitingWorker = registration.waiting || worker;
      notifyIfWaiting();
      activateWhenReady(worker);
    });
  };

  const onUpdateFound = () => {
    dismissedWorker = null;
    observeWorker(registration.installing);
  };

  const onControllerChange = () => {
    if (!activationRequested || reloadHandled) return;
    reloadHandled = true;
    reload();
  };

  const requestUpdate = () => {
    if (typeof registration.update !== 'function') return null;
    try {
      return Promise.resolve(registration.update());
    } catch (error) {
      onError(error);
      return null;
    }
  };

  registration.addEventListener('updatefound', onUpdateFound);
  serviceWorker.addEventListener('controllerchange', onControllerChange);
  observeWorker(registration.installing);
  notifyIfWaiting();

  return {
    checkForUpdate() {
      const updateRequest = requestUpdate();
      if (!updateRequest) return false;
      updateRequest.catch(onError);
      return true;
    },
    activateWaitingWorker() {
      activationRequested = true;
      const worker = registration.waiting || waitingWorker || registration.installing;
      if (worker) {
        observeWorker(worker);
        activateWhenReady(worker);
        return true;
      }
      const updateRequest = requestUpdate();
      if (!updateRequest) return false;
      updateRequest.then(() => {
        const candidate = registration.waiting || waitingWorker || registration.installing;
        if (candidate) {
          observeWorker(candidate);
          activateWhenReady(candidate);
        } else if (!reloadHandled) {
          reloadHandled = true;
          reload();
        }
      }).catch(onError);
      return true;
    },
    dismiss() {
      dismissedWorker = waitingWorker;
    },
    destroy() {
      registration.removeEventListener('updatefound', onUpdateFound);
      serviceWorker.removeEventListener('controllerchange', onControllerChange);
    }
  };
}
