export function watchServiceWorkerUpdates({
  serviceWorker,
  registration,
  onUpdateAvailable,
  reload = () => window.location.reload()
}) {
  let waitingWorker = null;
  let dismissedWorker = null;
  let activationRequested = false;
  let reloadHandled = false;

  const notifyIfWaiting = () => {
    const candidate = registration.waiting || waitingWorker;
    if (!serviceWorker.controller || !candidate || candidate === dismissedWorker) return;
    waitingWorker = candidate;
    onUpdateAvailable(candidate);
  };

  const onStateChange = (worker) => {
    if (worker.state === 'installed' && serviceWorker.controller) {
      waitingWorker = registration.waiting || worker;
      notifyIfWaiting();
    }
  };

  const onUpdateFound = () => {
    dismissedWorker = null;
    const worker = registration.installing;
    worker?.addEventListener('statechange', () => onStateChange(worker));
  };

  const onControllerChange = () => {
    if (!activationRequested || reloadHandled) return;
    reloadHandled = true;
    reload();
  };

  registration.addEventListener('updatefound', onUpdateFound);
  serviceWorker.addEventListener('controllerchange', onControllerChange);
  notifyIfWaiting();

  return {
    activateWaitingWorker() {
      const worker = registration.waiting || waitingWorker;
      if (!worker) return false;
      waitingWorker = worker;
      activationRequested = true;
      worker.postMessage({ type: 'SKIP_WAITING' });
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
