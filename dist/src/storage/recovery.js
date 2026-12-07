import { STORAGE_KEY } from './schema.js';

export function preserveCorruptState(storage, rawState, timestamp = Date.now()) {
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
    throw new TypeError('Armazenamento local indisponível para preservar os dados.');
  }
  if (typeof rawState !== 'string') {
    throw new TypeError('O estado inválido precisa estar disponível como texto.');
  }

  const baseKey = `${STORAGE_KEY}-recovery-${timestamp}`;
  let recoveryKey = baseKey;
  let suffix = 1;
  while (storage.getItem(recoveryKey) !== null) {
    recoveryKey = `${baseKey}-${suffix}`;
    suffix += 1;
  }
  storage.setItem(recoveryKey, rawState);
  return recoveryKey;
}
