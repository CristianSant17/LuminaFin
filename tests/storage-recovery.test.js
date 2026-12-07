import { describe, expect, it } from 'vitest';
import { preserveCorruptState } from '../src/storage/recovery.js';
import { STORAGE_KEY } from '../src/storage/schema.js';

function createStorage(values = new Map()) {
  return {
    values,
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    }
  };
}

describe('Recuperação de estado local inválido', () => {
  it('guarda o texto original em outra chave sem sobrescrever o dado primário', () => {
    const rawState = '{"transactions": [';
    const storage = createStorage(new Map([[STORAGE_KEY, rawState]]));

    const recoveryKey = preserveCorruptState(storage, rawState, 123);

    expect(recoveryKey).toBe(`${STORAGE_KEY}-recovery-123`);
    expect(storage.getItem(STORAGE_KEY)).toBe(rawState);
    expect(storage.getItem(recoveryKey)).toBe(rawState);
  });

  it('evita substituir um backup de recuperação anterior', () => {
    const storage = createStorage(new Map([
      [`${STORAGE_KEY}-recovery-123`, 'backup anterior']
    ]));

    const recoveryKey = preserveCorruptState(storage, 'backup atual', 123);

    expect(recoveryKey).toBe(`${STORAGE_KEY}-recovery-123-1`);
    expect(storage.getItem(`${STORAGE_KEY}-recovery-123`)).toBe('backup anterior');
    expect(storage.getItem(recoveryKey)).toBe('backup atual');
  });
});
