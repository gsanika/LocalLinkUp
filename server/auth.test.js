import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_PASSWORD_LENGTH,
  createToken,
  hashPassword,
  hashToken,
  normalizeEmail,
  verifyPassword,
} from './auth.js';

test('normalizes valid emails and rejects malformed values', () => {
  assert.equal(normalizeEmail('  USER@Example.com '), 'user@example.com');
  assert.equal(normalizeEmail('not-an-email'), '');
  assert.equal(normalizeEmail('a'.repeat(250) + '@example.com'), '');
});

test('password hashes are salted and verify only the original password', async () => {
  const password = 'a secure local link passphrase';
  const firstHash = await hashPassword(password);
  const secondHash = await hashPassword(password);

  assert.notEqual(firstHash, secondHash);
  assert.equal(await verifyPassword(password, firstHash), true);
  assert.equal(await verifyPassword('a different passphrase', firstHash), false);
  await assert.rejects(hashPassword('short'), new RegExp(`${MIN_PASSWORD_LENGTH}`));
});

test('opaque tokens are random and stored as one-way hashes', () => {
  const first = createToken();
  const second = createToken();

  assert.notEqual(first, second);
  assert.notEqual(hashToken(first), first);
  assert.equal(hashToken(first), hashToken(first));
});
