function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });
}

function getEmailConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey || !from) {
    throw new Error('Set RESEND_API_KEY and RESEND_FROM_EMAIL before enabling account registration.');
  }
  return { apiKey, from };
}

function verificationUrl(token) {
  const configuredUrl = process.env.PUBLIC_APP_URL?.trim();
  const baseUrl = configuredUrl || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173');
  if (!baseUrl) throw new Error('PUBLIC_APP_URL must be configured before sending account emails.');

  const url = new URL('/', baseUrl);
  url.hash = new URLSearchParams({ verify: token }).toString();
  return url.toString();
}

export function assertEmailConfigured() {
  getEmailConfig();
  verificationUrl('configuration-check');
}

async function sendEmail({ to, subject, html, text }) {
  const { apiKey, from } = getEmailConfig();
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    console.error(`Resend email request failed with status ${response.status}.`);
    throw new Error('The email provider could not send the message.');
  }
}

export function sendVerificationEmail({ email, name, token }) {
  const safeName = escapeHtml(name);
  const link = verificationUrl(token);
  return sendEmail({
    to: email,
    subject: 'Verify your LocalLink AI account',
    text: `Hi ${name},\n\nVerify your email address to finish creating your LocalLink AI account:\n${link}\n\nThis link expires in 24 hours. If you did not request an account, you can ignore this email.`,
    html: `<p>Hi ${safeName},</p><p>Verify your email address to finish creating your LocalLink AI account.</p><p><a href="${link}">Verify my email</a></p><p>This link expires in 24 hours. If you did not request an account, you can ignore this email.</p>`,
  });
}

export function sendWelcomeEmail({ email, name }) {
  const safeName = escapeHtml(name);
  return sendEmail({
    to: email,
    subject: 'Welcome to LocalLink AI',
    text: `Hi ${name},\n\nWelcome to LocalLink AI. Your email is verified and your account is ready. Find trusted local services and manage your bookings from your account.\n\nThe LocalLink AI team`,
    html: `<p>Hi ${safeName},</p><p>Welcome to LocalLink AI. Your email is verified and your account is ready.</p><p>Find local services and manage your bookings from your account.</p><p>The LocalLink AI team</p>`,
  });
}
