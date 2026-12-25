import express from 'express';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import { seedDatabase } from './seed.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');

// Load .env cleanly without external dependencies
const envPath = join(rootDir, '.env');
if (existsSync(envPath)) {
  const lines = readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    if (!(key in process.env)) process.env[key] = val;
  }
}

seedDatabase();

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(express.json());

function getActiveUser(req) {
  const emailHeader = req.headers['x-user-email'];
  if (typeof emailHeader === 'string' && emailHeader.trim()) {
    const found = db.prepare('SELECT * FROM users WHERE email = ?').get(emailHeader.trim());
    if (found) return found;
  }
  return (
    db.prepare('SELECT * FROM users WHERE email = ?').get('galgundesanika@gmail.com') ||
    db.prepare('SELECT * FROM users ORDER BY id ASC LIMIT 1').get()
  );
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
  res.json({ ok: true, service: 'locallink-ai-api' });
});

app.get('/api/profile', (req, res) => {
  const user = getActiveUser(req);
  if (!user) return res.status(404).json({ error: 'User not found' });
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

app.post('/api/auth/login', (req, res) => {
  const { name, email } = req.body || {};
  const cleanEmail =
    typeof email === 'string' && email.trim()
      ? email.trim().toLowerCase()
      : 'galgundesanika@gmail.com';
  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!user) {
    const cleanName = typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : 'Guest User';
    const result = db
      .prepare('INSERT INTO users (name, email, role, language) VALUES (?, ?, ?, ?)')
      .run(cleanName, cleanEmail, 'customer', 'mr');
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  }
  res.json({ user: serializeUser(user) });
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
       WHERE conversation_id = ?
       ORDER BY id ASC`
    )
    .all(conversationId);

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
      'INSERT INTO chat_messages (conversation_id, sender_type, text) VALUES (?, ?, ?)'
    )
    .run(conversationId, sender, text);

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

app.post('/api/assistant', async (req, res) => {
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

// Serve built frontend in production
const distDir = join(rootDir, 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`LocalLink AI API running on http://localhost:${PORT}`);
});
