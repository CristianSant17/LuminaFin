export function applyAfterSynchronousBackup(storage, backupKey, backup, apply) {
  if (!storage || typeof storage.setItem !== 'function') {
    throw new TypeError('Armazenamento de backup indisponível.');
  }
  if (typeof apply !== 'function') {
    throw new TypeError('A ação protegida precisa ser uma função.');
  }

  const serializedBackup = JSON.stringify(backup);
  if (typeof serializedBackup !== 'string') {
    throw new TypeError('Não foi possível serializar o backup.');
  }

  storage.setItem(backupKey, serializedBackup);
  return apply();
}
