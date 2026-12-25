import './load-env.js';
import express from 'express';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import {
  createToken,
  hashPassword,
  hashToken,
  MIN_PASSWORD_LENGTH,
  normalizeEmail,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  VERIFICATION_TTL_MS,
  verifyPassword,
} from './auth.js';
import { assertEmailConfigured, sendVerificationEmail, sendWelcomeEmail } from './email.js';
import { seedDatabase } from './seed.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');

seedDatabase();

const app = express();
const PORT = Number(process.env.PORT || 4000);
const isProduction = process.env.NODE_ENV === 'production';

function isEmailVerificationRequired() {
  return process.env.REQUIRE_EMAIL_VERIFICATION === 'true';
}

app.set('trust proxy', isProduction ? 1 : false);
app.use(express.json({ limit: '32kb' }));
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  if (req.path.startsWith('/api/')) res.set('Cache-Control', 'no-store');
  if (isProduction) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

const trustedOrigins = new Set([
  'http://localhost:5173',
  'http://localhost:4000',
  ...(process.env.TRUSTED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
]);

function checkRequestOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (!origin || !trustedOrigins.has(origin)) {
    return res.status(403).json({ error: 'This request origin is not allowed.' });
  }
  next();
}

app.use('/api', checkRequestOrigin);

const rateLimitBuckets = new Map();
function rateLimit({ limit, windowMs, key = (req) => req.ip || 'unknown' }) {
  return (req, res, next) => {
    const now = Date.now();
    const bucketKey = `${req.path}:${key(req)}`;
    let bucket = rateLimitBuckets.get(bucketKey);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      rateLimitBuckets.set(bucketKey, bucket);
    }

    bucket.count += 1;
    if (rateLimitBuckets.size > 5000) {
      for (const [entryKey, entry] of rateLimitBuckets) {
        if (entry.resetAt <= now) rateLimitBuckets.delete(entryKey);
      }
    }

    if (bucket.count > limit) {
      res.set('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      return res.status(429).json({ error: 'Too many requests. Please try again later.' });
    }
    next();
  };
}

function getCookie(req, name) {
  const prefix = `${name}=`;
  const entry = (req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return entry ? entry.slice(prefix.length) : '';
}

function loadSession(req) {
  if (req.user) return req.user;
  const token = getCookie(req, SESSION_COOKIE);
  if (!token || token.length > 128) return null;

  const session = db
    .prepare(
      `SELECT u.*, s.expires_at
       FROM auth_sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(hashToken(token));
  if (!session) return null;
  if (
    Date.parse(session.expires_at) <= Date.now() ||
    (isEmailVerificationRequired() && !session.email_verified_at)
  ) {
    db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(hashToken(token));
    return null;
  }

  delete session.expires_at;
  req.user = session;
  return session;
}

function optionalAuth(req, _res, next) {
  loadSession(req);
  next();
}

function requireAuth(req, res, next) {
  if (!loadSession(req)) {
    res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'lax', secure: isProduction, path: '/' });
    return res.status(401).json({ error: 'Please sign in to continue.' });
  }
  next();
}

function getActiveUser(req) {
  return req.user || null;
}

function createSession(userId, res) {
  const token = createToken();
  db.prepare('INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    hashToken(token),
    userId,
    new Date(Date.now() + SESSION_TTL_MS).toISOString()
  );
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS,
  });
}

function issueVerificationToken(userId) {
  const token = createToken();
  db.prepare('DELETE FROM email_verification_tokens WHERE user_id = ?').run(userId);
  db.prepare(
    'INSERT INTO email_verification_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)'
  ).run(
    hashToken(token),
    userId,
    new Date(Date.now() + VERIFICATION_TTL_MS).toISOString()
  );
  return token;
}

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

let dummyPasswordHash;
async function getDummyPasswordHash() {
  if (!dummyPasswordHash) dummyPasswordHash = await hashPassword('invalid-local-link-password');
  return dummyPasswordHash;
}

function serializeWorker(row, favSet = new Set()) {
  if (!row) return null;
  let skills = [];
  try {
    skills = JSON.parse(row.skills || '[]');
  } catch {
    skills = [];
  }
  return {
    id: row.id,
    name: row.name,
    trade: row.trade,
    hourlyRate: row.hourly_rate,
    rating: row.rating,
    reviewsCount: row.reviews_count,
    etaMinutes: row.eta_minutes,
    verified: Boolean(row.verified),
    availableNow: Boolean(row.available_now),
    imageUrl: row.image_url,
    city: row.city,
    experienceYears: row.experience_years,
    completedJobs: row.completed_jobs,
    about: row.about,
    skills,
    isFavorite: favSet.has(row.id),
  };
}

function serializeUser(row) {
  if (!row) return null;
  const favoritesCount = db
    .prepare('SELECT COUNT(*) as count FROM favorites WHERE user_id = ?')
    .get(row.id).count;
  const unreadNotifications = db
    .prepare('SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND read = 0')
    .get(row.id).count;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    language: row.language,
    phone: row.phone || '',
    city: row.city || 'Pune',
    workerSkill: row.worker_skill || '',
    workerRate: row.worker_rate || 0,
    workerBio: row.worker_bio || '',
    favoritesCount,
    unreadNotifications,
  };
}

app.get('/api/health', (_req, res) => {
  db.prepare('SELECT 1').get();
  res.json({ ok: true, service: 'locallink-ai-api' });
});

app.get('/api/auth/config', (_req, res) => {
  res.json({ emailVerificationRequired: isEmailVerificationRequired() });
});

const registrationLimiter = rateLimit({ limit: 5, windowMs: 15 * 60 * 1000 });
const loginLimiter = rateLimit({ limit: 10, windowMs: 15 * 60 * 1000 });
const resendLimiter = rateLimit({ limit: 3, windowMs: 15 * 60 * 1000 });
const verificationLimiter = rateLimit({ limit: 10, windowMs: 15 * 60 * 1000 });

app.post(
  '/api/auth/register',
  registrationLimiter,
  asyncRoute(async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    if (!name || name.length > 80 || !email) {
      return res.status(400).json({ error: 'Enter a name and a valid email address.' });
    }
    if (
      typeof password !== 'string' ||
      password.length < MIN_PASSWORD_LENGTH ||
      password.length > 128
    ) {
      return res.status(400).json({
        error: `Use a password between ${MIN_PASSWORD_LENGTH} and 128 characters.`,
      });
    }

    const requireEmailVerification = isEmailVerificationRequired();
    if (requireEmailVerification) {
      try {
        assertEmailConfigured();
      } catch (error) {
        return res.status(503).json({
          error: 'Account registration is unavailable until the email provider is configured.',
        });
      }
    }

    const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (existing?.email_verified_at) {
      return res.status(409).json({ error: 'An account already exists. Please sign in instead.' });
    }
    if (!requireEmailVerification && existing?.password_hash) {
      const passwordMatches = await verifyPassword(password, existing.password_hash);
      if (!passwordMatches) {
        return res.status(409).json({ error: 'An account already exists. Please sign in instead.' });
      }
    }

    const passwordHash = existing?.password_hash
      ? existing.password_hash
      : await hashPassword(password);
    let userId = existing?.id;
    if (existing) {
      if (!existing.password_hash) {
        db.prepare('UPDATE users SET name = ?, password_hash = ? WHERE id = ?').run(
          name,
          passwordHash,
          existing.id
        );
      }
    } else {
      const result = db
        .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
        .run(name, email, passwordHash);
      userId = Number(result.lastInsertRowid);
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (requireEmailVerification) {
      const token = issueVerificationToken(userId);
      try {
        await sendVerificationEmail({ email: user.email, name: user.name, token });
      } catch (error) {
        console.error('Could not send account verification email.');
        return res.status(502).json({
          error: 'Your account is pending verification, but the verification email could not be sent. Try again later.',
        });
      }

      return res.status(202).json({
        message: 'Check your email for a verification link.',
        emailVerificationRequired: true,
      });
    }

    createSession(userId, res);
    res.status(existing ? 200 : 201).json({
      user: serializeUser(user),
      emailVerificationRequired: false,
    });
  })
);

app.post(
  '/api/auth/resend-verification',
  resendLimiter,
  asyncRoute(async (req, res) => {
    if (!isEmailVerificationRequired()) {
      return res.status(409).json({ error: 'Email verification is disabled for this service.' });
    }
    const email = normalizeEmail(req.body?.email);
    if (!email) return res.status(400).json({ error: 'Enter a valid email address.' });

    const user = db
      .prepare('SELECT id, name, email, email_verified_at FROM users WHERE email = ?')
      .get(email);
    if (!user || user.email_verified_at) {
      return res.status(202).json({ message: 'If verification is still needed, a new link will be sent.' });
    }

    try {
      assertEmailConfigured();
    } catch (error) {
      return res.status(503).json({
        error: 'Account registration is unavailable until the email provider is configured.',
      });
    }
    try {
      const token = issueVerificationToken(user.id);
      await sendVerificationEmail({ email: user.email, name: user.name, token });
    } catch (error) {
      console.error('Could not resend account verification email.');
      return res.status(502).json({ error: 'The verification email could not be sent. Please try again later.' });
    }

    res.status(202).json({ message: 'If verification is still needed, a new link will be sent.' });
  })
);

app.post(
  '/api/auth/login',
  loginLimiter,
  asyncRoute(async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    if (!email || typeof password !== 'string' || password.length > 128) {
      return res.status(400).json({ error: 'Enter a valid email address and password.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    const passwordHash = user?.password_hash || (await getDummyPasswordHash());
    const passwordMatches = await verifyPassword(password, passwordHash);
    if (!user || !user.password_hash || !passwordMatches) {
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }
    if (isEmailVerificationRequired() && !user.email_verified_at) {
      return res.status(403).json({ error: 'Verify your email before signing in.' });
    }

    createSession(user.id, res);
    res.json({ user: serializeUser(user) });
  })
);

app.post('/api/auth/verify-email', verificationLimiter, asyncRoute(async (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return res.status(400).json({ error: 'This verification link is invalid or expired.' });
  }

  const tokenHash = hashToken(token);
  const pending = db
    .prepare(
      `SELECT t.user_id, t.expires_at, u.email
       FROM email_verification_tokens t
       JOIN users u ON u.id = t.user_id
       WHERE t.token_hash = ?`
    )
    .get(tokenHash);
  if (!pending || Date.parse(pending.expires_at) <= Date.now()) {
    if (pending) db.prepare('DELETE FROM email_verification_tokens WHERE token_hash = ?').run(tokenHash);
    return res.status(410).json({ error: 'This verification link is invalid or expired. Request a new one.' });
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      "UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?"
    ).run(new Date().toISOString(), pending.user_id);
    db.prepare('DELETE FROM email_verification_tokens WHERE token_hash = ?').run(tokenHash);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(pending.user_id);
  createSession(user.id, res);
  let welcomeEmailSent = false;
  try {
    await sendWelcomeEmail({ email: user.email, name: user.name });
    welcomeEmailSent = true;
  } catch (error) {
    console.error('Email verified, but the welcome email could not be sent.');
  }

  res.json({ user: serializeUser(user), welcomeEmailSent });
}));

app.post('/api/auth/logout', (req, res) => {
  const token = getCookie(req, SESSION_COOKIE);
  if (token && token.length <= 128) {
    db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(hashToken(token));
  }
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
  });
  res.json({ ok: true });
});

app.use('/api', (req, res, next) => {
  if (req.method === 'GET' && /^\/workers(?:\/\d+)?$/.test(req.path)) {
    return optionalAuth(req, res, next);
  }
  return requireAuth(req, res, next);
});

app.get('/api/profile', (req, res) => {
  const user = getActiveUser(req);
  res.json({ user: serializeUser(user) });
});

app.patch('/api/profile', (req, res) => {
  const user = getActiveUser(req);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const { name, language, phone, city } = req.body || {};
  const nextName =
    typeof name === 'string' && name.trim().length > 0 ? name.trim().slice(0, 80) : user.name;
  const nextLang =
    language === 'en' || language === 'hi' || language === 'mr' ? language : user.language;
  const nextPhone = typeof phone === 'string' ? phone.trim().slice(0, 30) : user.phone;
  const nextCity = typeof city === 'string' && city.trim() ? city.trim().slice(0, 60) : user.city;

  db.prepare('UPDATE users SET name = ?, language = ?, phone = ?, city = ? WHERE id = ?').run(
    nextName,
    nextLang,
    nextPhone,
    nextCity,
    user.id
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  res.json({ user: serializeUser(updated) });
});

app.post('/api/profile/join-worker', (req, res) => {
  const user = getActiveUser(req);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const { skill, hourlyRate, bio, city } = req.body || {};
  const cleanSkill = typeof skill === 'string' && skill.trim() ? skill.trim().slice(0, 60) : 'Electrician';
  const cleanRate = Math.max(100, Math.min(5000, Number(hourlyRate) || 350));
  const cleanBio = typeof bio === 'string' ? bio.trim().slice(0, 400) : '';
  const cleanCity = typeof city === 'string' && city.trim() ? city.trim().slice(0, 60) : user.city;

  db.prepare(
    `UPDATE users
     SET role = 'worker', worker_skill = ?, worker_rate = ?, worker_bio = ?, city = ?
     WHERE id = ?`
  ).run(cleanSkill, cleanRate, cleanBio, cleanCity, user.id);

  db.prepare(
    'INSERT INTO notifications (user_id, title, body, read) VALUES (?, ?, ?, 0)'
  ).run(
    user.id,
    'Worker profile activated',
    `You are now listed as a ${cleanSkill} at ₹${cleanRate}/hr.`
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  res.json({ user: serializeUser(updated) });
});

app.post('/api/profile/switch-customer', (req, res) => {
  const user = getActiveUser(req);
  if (!user) return res.status(404).json({ error: 'User not found' });

  db.prepare("UPDATE users SET role = 'customer' WHERE id = ?").run(user.id);
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  res.json({ user: serializeUser(updated) });
});

app.get('/api/favorites', (req, res) => {
  const user = getActiveUser(req);
  if (!user) return res.json({ favorites: [] });

  const rows = db
    .prepare(
      `SELECT w.* FROM favorites f
       JOIN workers w ON w.id = f.worker_id
       WHERE f.user_id = ?
       ORDER BY f.id ASC`
    )
    .all(user.id);

  const favSet = new Set(rows.map((r) => r.id));
  res.json({ favorites: rows.map((r) => serializeWorker(r, favSet)) });
});

app.post('/api/favorites/:workerId/toggle', (req, res) => {
  const user = getActiveUser(req);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const workerId = Number(req.params.workerId);
  const worker = db.prepare('SELECT id FROM workers WHERE id = ?').get(workerId);
  if (!worker) return res.status(404).json({ error: 'Worker not found' });

  const existing = db
    .prepare('SELECT id FROM favorites WHERE user_id = ? AND worker_id = ?')
    .get(user.id, workerId);

  let isFavorite;
  if (existing) {
    db.prepare('DELETE FROM favorites WHERE id = ?').run(existing.id);
    isFavorite = false;
  } else {
    db.prepare('INSERT INTO favorites (user_id, worker_id) VALUES (?, ?)').run(user.id, workerId);
    isFavorite = true;
  }

  const rows = db
    .prepare(
      `SELECT w.* FROM favorites f
       JOIN workers w ON w.id = f.worker_id
       WHERE f.user_id = ?
       ORDER BY f.id ASC`
    )
    .all(user.id);

  const favSet = new Set(rows.map((r) => r.id));
  res.json({
    workerId,
    isFavorite,
    favorites: rows.map((r) => serializeWorker(r, favSet)),
  });
});

app.get('/api/workers', (req, res) => {
  const user = getActiveUser(req);
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const trade = typeof req.query.trade === 'string' ? req.query.trade.trim().toLowerCase() : '';

  const favRows = user
    ? db.prepare('SELECT worker_id FROM favorites WHERE user_id = ?').all(user.id)
    : [];
  const favSet = new Set(favRows.map((r) => r.worker_id));

  let rows = db.prepare('SELECT * FROM workers ORDER BY rating DESC, id ASC').all();
  if (q) {
    rows = rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.trade.toLowerCase().includes(q) ||
        r.about.toLowerCase().includes(q)
    );
  }
  if (trade && trade !== 'all') {
    rows = rows.filter((r) => r.trade.toLowerCase() === trade);
  }

  res.json({ workers: rows.map((r) => serializeWorker(r, favSet)) });
});

app.get('/api/workers/:id', (req, res) => {
  const user = getActiveUser(req);
  const workerId = Number(req.params.id);
  const row = db.prepare('SELECT * FROM workers WHERE id = ?').get(workerId);
  if (!row) return res.status(404).json({ error: 'Worker not found' });

  const isFav = user
    ? Boolean(
        db
          .prepare('SELECT id FROM favorites WHERE user_id = ? AND worker_id = ?')
          .get(user.id, workerId)
      )
    : false;
  const favSet = isFav ? new Set([workerId]) : new Set();
  res.json({ worker: serializeWorker(row, favSet) });
});

app.get('/api/bookings', (req, res) => {
  const user = getActiveUser(req);
  if (!user) return res.json({ bookings: [] });

  const rows = db
    .prepare(
      `SELECT b.*, w.name as worker_name, w.trade as worker_trade, w.image_url as worker_image_url, w.hourly_rate as worker_hourly_rate
       FROM bookings b
       JOIN workers w ON w.id = b.worker_id
       WHERE b.user_id = ?
       ORDER BY b.id DESC`
    )
    .all(user.id);

  res.json({
    bookings: rows.map((r) => ({
      id: r.id,
      workerId: r.worker_id,
      workerName: r.worker_name,
      workerTrade: r.worker_trade,
      workerImageUrl: r.worker_image_url,
      workerHourlyRate: r.worker_hourly_rate,
      serviceDate: r.service_date,
      serviceTime: r.service_time,
      address: r.address,
      notes: r.notes,
      estimatedTotal: r.estimated_total,
      status: r.status,
      createdAt: r.created_at,
    })),
  });
});

app.post('/api/bookings', (req, res) => {
  const user = getActiveUser(req);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const { workerId, serviceDate, serviceTime, address, notes } = req.body || {};
  const worker = db.prepare('SELECT * FROM workers WHERE id = ?').get(Number(workerId));
  if (!worker) return res.status(404).json({ error: 'Worker not found' });

  const date = typeof serviceDate === 'string' && serviceDate.trim() ? serviceDate.trim() : '2026-12-26';
  const time = typeof serviceTime === 'string' && serviceTime.trim() ? serviceTime.trim() : '10:00 AM';
  const addr = typeof address === 'string' && address.trim() ? address.trim() : 'Pune';
  const note = typeof notes === 'string' ? notes.trim().slice(0, 400) : '';

  const result = db
    .prepare(
      `INSERT INTO bookings (user_id, worker_id, service_date, service_time, address, notes, estimated_total, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Confirmed')`
    )
    .run(user.id, worker.id, date, time, addr, note, worker.hourly_rate);

  db.prepare(
    'INSERT INTO notifications (user_id, title, body, read) VALUES (?, ?, ?, 0)'
  ).run(
    user.id,
    `Booking confirmed with ${worker.name}`,
    `${worker.trade} scheduled for ${date} at ${time}.`
  );

  res.status(201).json({
    booking: {
      id: result.lastInsertRowid,
      workerId: worker.id,
      workerName: worker.name,
      workerTrade: worker.trade,
      workerImageUrl: worker.image_url,
      workerHourlyRate: worker.hourly_rate,
      serviceDate: date,
      serviceTime: time,
      address: addr,
      notes: note,
      estimatedTotal: worker.hourly_rate,
      status: 'Confirmed',
    },
  });
});

app.get('/api/notifications', (req, res) => {
  const user = getActiveUser(req);
  if (!user) return res.json({ notifications: [] });

  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 20')
    .all(user.id);
  res.json({
    notifications: rows.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      read: Boolean(r.read),
      createdAt: r.created_at,
    })),
  });
});

app.patch('/api/notifications/read-all', (req, res) => {
  const user = getActiveUser(req);
  if (!user) return res.status(404).json({ error: 'User not found' });

  db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(user.id);
  res.json({ ok: true });
});

app.get('/api/chat/messages', (req, res) => {
  const conversationId =
    typeof req.query.conversationId === 'string'
      ? req.query.conversationId.trim().slice(0, 80)
      : '';
  if (!conversationId) return res.status(400).json({ error: 'conversationId is required' });

  const rows = db
    .prepare(
      `SELECT id, conversation_id, sender_type, text, created_at
       FROM chat_messages
       WHERE user_id = ? AND conversation_id = ?
       ORDER BY id ASC`
    )
    .all(req.user.id, conversationId);

  res.json({
    messages: rows.map((row) => {
      const date = row.created_at ? new Date(`${row.created_at}Z`) : new Date();
      return {
        id: row.id,
        conversationId: row.conversation_id,
        sender: row.sender_type,
        text: row.text,
        time: Number.isNaN(date.getTime())
          ? ''
          : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
      };
    }),
  });
});

app.post('/api/chat/messages', (req, res) => {
  const conversationId =
    typeof req.body?.conversationId === 'string'
      ? req.body.conversationId.trim().slice(0, 80)
      : '';
  const text =
    typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 2000) : '';
  const sender =
    req.body?.sender === 'them' ? 'them' : 'me';

  if (!conversationId) return res.status(400).json({ error: 'conversationId is required' });
  if (!text) return res.status(400).json({ error: 'text is required' });

  const result = db
    .prepare(
      'INSERT INTO chat_messages (user_id, conversation_id, sender_type, text) VALUES (?, ?, ?, ?)'
    )
    .run(req.user.id, conversationId, sender, text);

  const row = db
    .prepare(
      `SELECT id, conversation_id, sender_type, text, created_at
       FROM chat_messages WHERE id = ?`
    )
    .get(result.lastInsertRowid);
  const date = row.created_at ? new Date(`${row.created_at}Z`) : new Date();

  res.status(201).json({
    message: {
      id: row.id,
      conversationId: row.conversation_id,
      sender: row.sender_type,
      text: row.text,
      time: Number.isNaN(date.getTime())
        ? ''
        : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
    },
  });
});

app.post('/api/chat', (req, res) => {
  const { message } = req.body || {};
  const text = typeof message === 'string' ? message.trim().toLowerCase() : '';
  const allWorkers = db.prepare('SELECT * FROM workers ORDER BY rating DESC').all();

  let matched = allWorkers;
  if (text.includes('electr') || text.includes('wire') || text.includes('fan') || text.includes('light') || text.includes('वीज')) {
    matched = allWorkers.filter((w) => w.trade.toLowerCase().includes('electric'));
  } else if (text.includes('plumb') || text.includes('pipe') || text.includes('leak') || text.includes('water') || text.includes('नळ')) {
    matched = allWorkers.filter((w) => w.trade.toLowerCase().includes('plumb'));
  } else if (text.includes('ac') || text.includes('cool') || text.includes('gas')) {
    matched = allWorkers.filter((w) => w.trade.toLowerCase().includes('ac'));
  } else if (text.includes('clean') || text.includes('sofa') || text.includes('स्वच्छ')) {
    matched = allWorkers.filter((w) => w.trade.toLowerCase().includes('clean'));
  } else if (text.includes('carpent') || text.includes('door') || text.includes('wood') || text.includes('lock')) {
    matched = allWorkers.filter((w) => w.trade.toLowerCase().includes('carpent'));
  } else if (text.includes('wash') || text.includes('fridge') || text.includes('microwave') || text.includes('appliance')) {
    matched = allWorkers.filter((w) => w.trade.toLowerCase().includes('appliance'));
  }

  const top = matched.slice(0, 2);
  res.json({
    reply:
      top.length > 0
        ? `Based on your request, I recommend ${top.map((w) => `${w.name} (${w.trade}, ₹${w.hourly_rate}/hr)`).join(' and ')}.`
        : 'Tell me what service you need (electrician, plumber, AC repair, cleaning, carpenter, or appliance repair).',
    workers: top.map((w) => serializeWorker(w)),
  });
});

app.post('/api/assistant', rateLimit({
  limit: 10,
  windowMs: 60 * 60 * 1000,
  key: (req) => String(req.user.id),
}), async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'The AI assistant is not configured yet. Add GEMINI_API_KEY in the deployment environment.',
    });
  }

  const incoming = req.body?.messages;
  if (!Array.isArray(incoming) || incoming.length === 0 || incoming.length > 12) {
    return res.status(400).json({ error: 'Send between 1 and 12 chat messages.' });
  }

  const messages = [];
  for (const item of incoming) {
    if (
      !item ||
      (item.role !== 'user' && item.role !== 'assistant') ||
      typeof item.content !== 'string' ||
      !item.content.trim() ||
      item.content.length > 2000
    ) {
      return res.status(400).json({ error: 'Each message must contain a valid role and text up to 2,000 characters.' });
    }
    messages.push({ role: item.role, content: item.content.trim() });
  }

  const workers = db
    .prepare(
      `SELECT id, name, trade, hourly_rate, rating, reviews_count, eta_minutes, city, verified, available_now
       FROM workers
       ORDER BY rating DESC, id ASC
       LIMIT 30`
    )
    .all();
  const catalog = workers.map((worker) => ({
    id: worker.id,
    name: worker.name,
    service: worker.trade,
    hourlyRateINR: worker.hourly_rate,
    rating: worker.rating,
    reviews: worker.reviews_count,
    etaMinutes: worker.eta_minutes,
    city: worker.city,
    verified: Boolean(worker.verified),
    availableNow: Boolean(worker.available_now),
  }));

  let response;
  try {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
      method: 'POST',
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: `You are LocalLink AI, a friendly assistant for an Indian local-services marketplace. Help users find services, understand how to search/book, and answer general questions briefly. Do not claim a booking was made, contact a worker, or verify anything not in the catalog. Recommend only workers in the provided catalog; never invent worker names, rates, availability, ratings, or locations. If no suitable catalog worker exists, say so and suggest searching for the service. Be concise, ask one clarifying question if needed, and use Indian rupees for prices. Return a JSON object with exactly these fields: {"reply":"plain text response","workerIds":[numeric ids]}. workerIds must contain only catalog IDs relevant to the latest user request and should be empty if no recommendations are appropriate. Catalog: ${JSON.stringify(catalog)}`,
          }],
        },
        contents: messages.map((message) => ({
          role: message.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: message.content }],
        })),
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 600,
          responseMimeType: 'application/json',
          responseJsonSchema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              workerIds: { type: 'array', items: { type: 'integer' } },
            },
            required: ['reply', 'workerIds'],
          },
        },
      }),
      signal: AbortSignal.timeout(20000),
      }
    );
  } catch (error) {
    console.error('Gemini assistant request failed:', error);
    return res.status(502).json({ error: 'The AI assistant could not be reached. Please try again.' });
  }

  if (!response.ok) {
    const details = await response.text();
    console.error(`Gemini assistant returned ${response.status}: ${details.slice(0, 500)}`);
    return res.status(502).json({ error: 'The AI assistant could not complete your request. Please try again.' });
  }

  const completion = await response.json();
  const content = completion.candidates?.[0]?.content?.parts
    ?.map((part) => part.text)
    .filter((part) => typeof part === 'string')
    .join('');
  if (typeof content !== 'string') {
    console.error('Gemini assistant response did not include message content.');
    return res.status(502).json({ error: 'The AI assistant returned an invalid response. Please try again.' });
  }

  let result;
  try {
    result = JSON.parse(content);
  } catch (error) {
    console.error('Failed to parse Gemini assistant response:', error);
    return res.status(502).json({ error: 'The AI assistant returned an invalid response. Please try again.' });
  }

  const reply = typeof result.reply === 'string' ? result.reply.trim().slice(0, 4000) : '';
  if (!reply) {
    console.error('Gemini assistant response did not include a reply.');
    return res.status(502).json({ error: 'The AI assistant returned an invalid response. Please try again.' });
  }
  const requestedIds = Array.isArray(result.workerIds)
    ? new Set(result.workerIds.filter((id) => Number.isSafeInteger(id)))
    : new Set();
  const recommendations = workers.filter((worker) => requestedIds.has(worker.id));

  res.json({
    reply,
    workers: recommendations.map((worker) => serializeWorker(worker)),
  });
});

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' });
  }
  if (error instanceof SyntaxError && Object.prototype.hasOwnProperty.call(error, 'body')) {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }
  console.error('Unhandled API error:', error);
  res.status(500).json({ error: 'An unexpected server error occurred.' });
});

const now = new Date().toISOString();
db.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').run(now);
db.prepare('DELETE FROM email_verification_tokens WHERE expires_at <= ?').run(now);

// Serve built frontend in production
const distDir = join(rootDir, 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(join(distDir, 'index.html'));
  });
}

export { app };

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  app.listen(PORT, () => {
    console.log(`LocalLink AI API running on http://localhost:${PORT}`);
  });
}
