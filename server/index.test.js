import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const testDataDir = mkdtempSync(join(tmpdir(), 'locallink-auth-test-'));
process.env.NODE_ENV = 'test';
process.env.PORT = '0';
process.env.LOCALLINK_DB_PATH = join(testDataDir, 'test.db');
process.env.RESEND_API_KEY = '';
process.env.RESEND_FROM_EMAIL = '';
process.env.PUBLIC_APP_URL = 'http://localhost:5173';
process.env.REQUIRE_EMAIL_VERIFICATION = 'false';

const { app } = await import('./index.js');
const { db } = await import('./db.js');
let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  db.close();
  rmSync(testDataDir, { recursive: true, force: true });
});

test('private APIs reject email-header impersonation without a session', async () => {
  const response = await fetch(`${baseUrl}/api/profile`, {
    headers: { 'x-user-email': 'person@example.test' },
  });
  assert.equal(response.status, 401);
});

test('worker catalog remains public while chat history is protected', async () => {
  const [workers, messages] = await Promise.all([
    fetch(`${baseUrl}/api/workers`),
    fetch(`${baseUrl}/api/chat/messages?conversationId=sanika`),
  ]);
  assert.equal(workers.status, 200);
  assert.equal(messages.status, 401);
});

test('registration works without email delivery when verification is disabled', async () => {
  const config = await fetch(`${baseUrl}/api/auth/config`);
  assert.deepEqual(await config.json(), { emailVerificationRequired: false });

  const registration = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      Origin: 'http://localhost:5173',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: 'Test User',
      email: 'person@example.test',
      password: 'a sufficiently long test password',
    }),
  });

  assert.equal(registration.status, 201);
  const body = await registration.json();
  assert.equal(body.user.email, 'person@example.test');
  assert.equal(body.emailVerificationRequired, false);
  const cookie = registration.headers.get('set-cookie').split(';', 1)[0];
  const profile = await fetch(`${baseUrl}/api/profile`, { headers: { Cookie: cookie } });
  assert.equal(profile.status, 200);
  const duplicateRegistration = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      Origin: 'http://localhost:5173',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: 'Other User',
      email: 'person@example.test',
      password: 'a different sufficiently long password',
    }),
  });
  assert.equal(duplicateRegistration.status, 409);
  assert.equal(
    db.prepare('SELECT email_verified_at FROM users WHERE email = ?').get('person@example.test')
      .email_verified_at,
    null
  );

  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      Origin: 'http://localhost:5173',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: 'person@example.test',
      password: 'a sufficiently long test password',
    }),
  });
  assert.equal(login.status, 200);

  const resend = await fetch(`${baseUrl}/api/auth/resend-verification`, {
    method: 'POST',
    headers: {
      Origin: 'http://localhost:5173',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: 'person@example.test' }),
  });
  assert.equal(resend.status, 409);
});

test('registration still requires configured email when verification is enabled', async () => {
  process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
  try {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:5173',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Test User',
        email: 'pending@example.test',
        password: 'a sufficiently long test password',
      }),
    });

    assert.equal(response.status, 503);
    const body = await response.json();
    assert.match(body.error, /email provider/i);
    assert.equal(
      db.prepare('SELECT COUNT(*) AS count FROM users WHERE email = ?').get('pending@example.test')
        .count,
      0
    );
  } finally {
    process.env.REQUIRE_EMAIL_VERIFICATION = 'false';
  }
});

test('mutating API requests reject untrusted origins', async () => {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      Origin: 'https://attacker.example',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: 'Test User',
      email: 'person@example.test',
      password: 'a sufficiently long test password',
    }),
  });

  assert.equal(response.status, 403);
});

test('verified signup sends welcome email and keeps chat history private', async () => {
  const originalFetch = globalThis.fetch;
  const sentEmails = [];
  process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
  process.env.RESEND_API_KEY = 'test-resend-key';
  process.env.RESEND_FROM_EMAIL = 'LocalLink Test <welcome@example.test>';
  globalThis.fetch = async (input, options) => {
    if (String(input) === 'https://api.resend.com/emails') {
      sentEmails.push(JSON.parse(options.body));
      return new Response('{}', { status: 200 });
    }
    return originalFetch(input, options);
  };

  const request = async (path, { method = 'GET', body, cookie } = {}) => {
    const headers = { Origin: 'http://localhost:5173' };
    if (body) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    return fetch(`${baseUrl}${path}`, {
      method,
      headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  };

  const registerAndVerify = async (email, name, password) => {
    const registration = await request('/api/auth/register', {
      method: 'POST',
      body: { email, name, password },
    });
    assert.equal(registration.status, 202);

    const verificationEmail = sentEmails.at(-1);
    const token = verificationEmail.html.match(/#verify=([A-Za-z0-9_-]{43})/)?.[1];
    assert.ok(token);
    const verification = await request('/api/auth/verify-email', {
      method: 'POST',
      body: { token },
    });
    assert.equal(verification.status, 200);
    const result = await verification.json();
    assert.equal(result.welcomeEmailSent, true);
    return verification.headers.get('set-cookie').split(';', 1)[0];
  };

  try {
    const firstCookie = await registerAndVerify(
      'first@example.test',
      'First User',
      'a first-account password'
    );
    assert.equal(sentEmails.length, 2);
    assert.equal(sentEmails[1].subject, 'Welcome to LocalLink AI');

    const sendMessage = await request('/api/chat/messages', {
      method: 'POST',
      cookie: firstCookie,
      body: { conversationId: 'sanika', text: 'Private message' },
    });
    assert.equal(sendMessage.status, 201);

    const secondCookie = await registerAndVerify(
      'second@example.test',
      'Second User',
      'a second-account password'
    );
    const [firstMessages, secondMessages] = await Promise.all([
      request('/api/chat/messages?conversationId=sanika', { cookie: firstCookie }),
      request('/api/chat/messages?conversationId=sanika', { cookie: secondCookie }),
    ]);
    assert.equal((await firstMessages.json()).messages.length, 1);
    assert.equal((await secondMessages.json()).messages.length, 0);

    const login = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'first@example.test', password: 'a first-account password' },
    });
    assert.equal(login.status, 200);

    const logout = await request('/api/auth/logout', {
      method: 'POST',
      cookie: firstCookie,
      body: {},
    });
    assert.equal(logout.status, 200);
    const signedOutProfile = await request('/api/profile', { cookie: firstCookie });
    assert.equal(signedOutProfile.status, 401);
  } finally {
    globalThis.fetch = originalFetch;
    process.env.RESEND_API_KEY = '';
    process.env.RESEND_FROM_EMAIL = '';
    process.env.REQUIRE_EMAIL_VERIFICATION = 'false';
  }
});
