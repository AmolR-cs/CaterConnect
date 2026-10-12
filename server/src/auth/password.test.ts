import { describe, expect, it } from 'vitest';

import { hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  it('hashes a password and verifies the correct one', async () => {
    const hash = await hashPassword('Passw0rd!');
    expect(hash).not.toBe('Passw0rd!');
    expect(hash.startsWith('$2')).toBe(true);
    await expect(verifyPassword('Passw0rd!', hash)).resolves.toBe(true);
  });

  it('rejects a wrong password', async () => {
    const hash = await hashPassword('Passw0rd!');
    await expect(verifyPassword('WrongPass1', hash)).resolves.toBe(false);
  });

  it('produces a unique salt per hash', async () => {
    const [a, b] = await Promise.all([hashPassword('SamePassword1'), hashPassword('SamePassword1')]);
    expect(a).not.toBe(b);
  });
});
