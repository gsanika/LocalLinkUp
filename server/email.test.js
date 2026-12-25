import test from 'node:test';
import assert from 'node:assert/strict';
import { sendVerificationEmail } from './email.js';

test('verification email escapes names and uses the configured application URL', async () => {
  const previous = {
    apiKey: process.env.RESEND_API_KEY,
    from: process.env.RESEND_FROM_EMAIL,
    appUrl: process.env.PUBLIC_APP_URL,
  };
  const originalFetch = globalThis.fetch;
  let requestBody;

  process.env.RESEND_API_KEY = 'test-resend-key';
  process.env.RESEND_FROM_EMAIL = 'LocalLink Test <welcome@example.test>';
  process.env.PUBLIC_APP_URL = 'https://locallink.example.test';
  globalThis.fetch = async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return new Response('{}', { status: 200 });
  };

  try {
    await sendVerificationEmail({
      email: 'person@example.test',
      name: '<img src=x onerror=alert(1)>',
      token: 'A'.repeat(43),
    });
    assert.match(requestBody.html, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.doesNotMatch(requestBody.html, /<img src=x/);
    assert.match(requestBody.html, /https:\/\/locallink\.example\.test\/#verify=/);
    assert.equal(requestBody.to[0], 'person@example.test');
  } finally {
    globalThis.fetch = originalFetch;
    if (previous.apiKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previous.apiKey;
    if (previous.from === undefined) delete process.env.RESEND_FROM_EMAIL;
    else process.env.RESEND_FROM_EMAIL = previous.from;
    if (previous.appUrl === undefined) delete process.env.PUBLIC_APP_URL;
    else process.env.PUBLIC_APP_URL = previous.appUrl;
  }
});
