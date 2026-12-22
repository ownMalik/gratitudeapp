'use strict';
const express = require('express');
const {
  signToken,
  hashPassword,
  verifyPassword,
  attachIdentity,
  requireAuth,
  requireIdentity,
  rateLimit,
} = require('./auth');
const { computeStreak, dayKey, lastNDays } = require('./store');

const AURAS = ['joy', 'love', 'peace', 'wonder'];

const PROMPTS = [
  'A small moment that made me smile today...',
  'Someone who made my life a little easier recently...',
  'Something in nature or my surroundings I appreciate...',
  'A challenge that helped me grow stronger...',
  "A simple comfort I'm enjoying right now...",
  'A kind word someone said that I still carry with me...',
  'Something about my body or health I am thankful for...',
  'A place that always makes me feel at peace...',
  'A skill I have that I once had to work hard for...',
  'A piece of music, film or art that moved me today...',
  'Something that went wrong that turned out okay...',
  'A memory from this week worth keeping...',
  'Something my past self would be proud of...',
  'An ordinary thing that would be a luxury without it...',
  "A person I haven't thanked yet but should...",
];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Strip private fields and enrich with per-viewer flags. */
function viewMessage(m, identity) {
  const { likedBy, ownerKey, ...rest } = m;
  return {
    ...rest,
    likedByMe: Array.isArray(likedBy) ? likedBy.includes(identity) : false,
    isOwner: !!identity && ownerKey === identity,
  };
}

function viewComment(c, identity) {
  const { ownerKey, ...rest } = c;
  return { ...rest, isOwner: !!identity && ownerKey === identity };
}

function createApp(store) {
  const app = express();
  app.use(express.json({ limit: '64kb' }));
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Guest-Id');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  app.use(attachIdentity(store));

  /* ---------------- health ---------------- */
  app.get('/health', (req, res) => {
    const mongoState = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    let db = store.kind === 'file' ? 'file' : 'unknown';
    try {
      const mongoose = require('mongoose');
      db = store.kind === 'file' ? 'file' : mongoState[mongoose.connection.readyState] || 'unknown';
    } catch {
      /* ignore */
    }
    const ok = store.kind === 'file' || db === 'connected';
    res.status(ok ? 200 : 503).json({ server: 'ok', database: db, backend: store.kind });
  });

  /* ---------------- stats & prompts ---------------- */
  app.get('/api/stats', async (req, res) => {
    try {
      res.json(await store.getGlobalStats());
    } catch (err) {
      console.error('❌ GET /api/stats:', err);
      res.status(500).json({ error: 'Failed to load stats' });
    }
  });

  app.get('/api/prompts/daily', (req, res) => {
    const start = new Date(new Date().getFullYear(), 0, 0);
    const day = Math.floor((Date.now() - start) / 86400000);
    const index = day % PROMPTS.length;
    res.json({ prompt: PROMPTS[index], index });
  });

  /* ---------------- auth ---------------- */
  app.post('/api/auth/register', rateLimit({ max: 10 }), async (req, res) => {
    try {
      const { username, email, password } = req.body || {};
      const u = String(username || '').trim().toLowerCase();
      const e = String(email || '').trim().toLowerCase();
      const p = String(password || '');

      if (!/^[a-z0-9_]{3,24}$/.test(u)) {
        return res.status(400).json({ error: 'Username must be 3–24 chars: letters, numbers, underscores' });
      }
      if (!EMAIL_RE.test(e)) return res.status(400).json({ error: 'Please enter a valid email' });
      if (p.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

      if (await store.findUserByUsername(u)) return res.status(409).json({ error: 'That username is already taken' });
      if (await store.findUserByEmail(e)) return res.status(409).json({ error: 'That email is already registered' });

      const passwordHash = await hashPassword(p);
      const avatars = ['✨', '🌟', '🌸', '🌿', '💫', '🕊️', '🌙', '☀️'];
      const user = await store.createUser({
        username: u,
        email: e,
        passwordHash,
        avatar: avatars[Math.floor(Math.random() * avatars.length)],
      });
      res.status(201).json({ token: signToken(user), user });
    } catch (err) {
      if (err && err.code === 11000) return res.status(409).json({ error: 'Username or email already taken' });
      console.error('❌ POST /api/auth/register:', err);
      res.status(500).json({ error: 'Registration failed' });
    }
  });

  app.post('/api/auth/login', rateLimit({ max: 20 }), async (req, res) => {
    try {
      const { identifier, password } = req.body || {};
      const id = String(identifier || '').trim().toLowerCase();
      const p = String(password || '');
      if (!id || !p) return res.status(400).json({ error: 'Email/username and password are required' });

      const user = id.includes('@') ? await store.findUserByEmail(id) : await store.findUserByUsername(id);
      if (!user || !(await verifyPassword(p, user.passwordHash))) {
        return res.status(401).json({ error: 'Incorrect credentials — try again' });
      }
      res.json({ token: signToken(user), user: pubUser(user) });
    } catch (err) {
      console.error('❌ POST /api/auth/login:', err);
      res.status(500).json({ error: 'Login failed' });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req, res) => {
    try {
      const stats = await store.getUserStats(String(req.user._id));
      res.json({ user: pubUser(req.user), stats });
    } catch (err) {
      console.error('❌ GET /api/auth/me:', err);
      res.status(500).json({ error: 'Failed to load profile' });
    }
  });

  app.put('/api/auth/me', requireAuth, async (req, res) => {
    try {
      const { bio, avatar } = req.body || {};
      const patch = {};
      if (typeof bio === 'string') patch.bio = bio.slice(0, 160);
      if (typeof avatar === 'string' && avatar.trim()) patch.avatar = avatar.trim().slice(0, 8);
      const user = await store.updateUser(String(req.user._id), patch);
      if (!user) return res.status(404).json({ error: 'User not found' });
      res.json({ user });
    } catch (err) {
      console.error('❌ PUT /api/auth/me:', err);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  });

  /* ---------------- messages ---------------- */
  app.get('/api/messages', async (req, res) => {
    try {
      const { search = '', aura = '', sort = 'latest', page = 1, limit = 12, author } = req.query;
      const userId = author ? String(author) : null;
      const result = await store.listMessages({
        search: String(search),
        aura: String(aura),
        sort: String(sort),
        page: Number(page) || 1,
        limit: Math.min(Number(limit) || 12, 50),
        userId,
      });
      res.json({
        ...result,
        items: result.items.map((m) => viewMessage(m, req.identity)),
      });
    } catch (err) {
      console.error('❌ GET /api/messages:', err);
      res.status(500).json({ error: 'Failed to fetch messages' });
    }
  });

  app.post('/api/messages', requireIdentity, rateLimit({ max: 20 }), async (req, res) => {
    try {
      const { name, text, aura } = req.body || {};
      const t = String(text || '').trim();
      if (!t) return res.status(400).json({ error: 'Message text is required' });
      if (t.length > 280) return res.status(400).json({ error: 'Keep it under 280 characters' });

      const safeAura = AURAS.includes(aura) ? aura : 'wonder';
      const displayName = req.user
        ? req.user.username
        : String(name || '').trim().slice(0, 40) || 'Anonymous Soul';

      const msg = await store.createMessage({
        name: displayName,
        text: t,
        aura: safeAura,
        userId: req.user ? String(req.user._id) : null,
        ownerKey: req.identity,
      });
      res.status(201).json(viewMessage(msg, req.identity));
    } catch (err) {
      console.error('❌ POST /api/messages:', err);
      res.status(500).json({ error: 'Failed to post message' });
    }
  });

  app.put('/api/messages/:id', requireIdentity, async (req, res) => {
    try {
      const msg = await store.getMessage(req.params.id);
      if (!msg) return res.status(404).json({ error: 'Message not found' });
      if (msg.ownerKey !== req.identity) return res.status(403).json({ error: 'You can only edit your own message' });

      const patch = {};
      if (typeof req.body?.text === 'string') {
        const t = req.body.text.trim();
        if (!t) return res.status(400).json({ error: 'Message text cannot be empty' });
        if (t.length > 280) return res.status(400).json({ error: 'Keep it under 280 characters' });
        patch.text = t;
      }
      if (AURAS.includes(req.body?.aura)) patch.aura = req.body.aura;
      if (!Object.keys(patch).length) return res.status(400).json({ error: 'Nothing to update' });

      const updated = await store.updateMessage(msg._id, patch);
      res.json(viewMessage(updated, req.identity));
    } catch (err) {
      console.error('❌ PUT /api/messages/:id:', err);
      res.status(500).json({ error: 'Failed to update message' });
    }
  });

  app.delete('/api/messages/:id', requireIdentity, async (req, res) => {
    try {
      const msg = await store.getMessage(req.params.id);
      if (!msg) return res.status(404).json({ error: 'Message not found' });
      if (msg.ownerKey !== req.identity) return res.status(403).json({ error: 'You can only delete your own message' });
      await store.deleteMessage(msg._id);
      res.json({ ok: true });
    } catch (err) {
      console.error('❌ DELETE /api/messages/:id:', err);
      res.status(500).json({ error: 'Failed to delete message' });
    }
  });

  app.post('/api/messages/:id/like', requireIdentity, async (req, res) => {
    try {
      const result = await store.toggleLike(req.params.id, req.identity);
      if (!result) return res.status(404).json({ error: 'Message not found' });
      res.json(result);
    } catch (err) {
      console.error('❌ POST /api/messages/:id/like:', err);
      res.status(500).json({ error: 'Failed to update reaction' });
    }
  });

  /* ---------------- comments ---------------- */
  app.get('/api/messages/:id/comments', async (req, res) => {
    try {
      const items = await store.listComments(req.params.id);
      res.json({ items: items.map((c) => viewComment(c, req.identity)) });
    } catch (err) {
      console.error('❌ GET comments:', err);
      res.status(500).json({ error: 'Failed to fetch comments' });
    }
  });

  app.post('/api/messages/:id/comments', requireIdentity, rateLimit({ max: 30 }), async (req, res) => {
    try {
      const msg = await store.getMessage(req.params.id);
      if (!msg) return res.status(404).json({ error: 'Message not found' });
      const t = String(req.body?.text || '').trim();
      if (!t) return res.status(400).json({ error: 'Comment text is required' });
      if (t.length > 400) return res.status(400).json({ error: 'Keep comments under 400 characters' });

      const c = await store.createComment({
        messageId: msg._id,
        ownerKey: req.identity,
        userId: req.user ? String(req.user._id) : null,
        name: req.user ? req.user.username : 'A Grateful Soul',
        text: t,
      });
      res.status(201).json(viewComment(c, req.identity));
    } catch (err) {
      console.error('❌ POST comment:', err);
      res.status(500).json({ error: 'Failed to post comment' });
    }
  });

  app.delete('/api/comments/:id', requireIdentity, async (req, res) => {
    try {
      const comment = await store.getComment(req.params.id);
      if (!comment) return res.status(404).json({ error: 'Comment not found' });
      if (comment.ownerKey !== req.identity) return res.status(403).json({ error: 'You can only delete your own comment' });
      await store.deleteComment(comment._id);
      res.json({ ok: true });
    } catch (err) {
      console.error('❌ DELETE comment:', err);
      res.status(500).json({ error: 'Failed to delete comment' });
    }
  });

  /* ---------------- journal (private) ---------------- */
  app.get('/api/journal', requireAuth, async (req, res) => {
    try {
      const month = typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month) ? req.query.month : null;
      res.json({ items: await store.listJournal(String(req.user._id), month) });
    } catch (err) {
      console.error('❌ GET /api/journal:', err);
      res.status(500).json({ error: 'Failed to load journal' });
    }
  });

  app.post('/api/journal', requireAuth, rateLimit({ max: 60 }), async (req, res) => {
    try {
      const { date, text, mood } = req.body || {};
      const d = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : dayKey(new Date());
      const t = String(text || '').trim();
      if (!t) return res.status(400).json({ error: 'Write something first ✍️' });
      if (t.length > 2000) return res.status(400).json({ error: 'Keep entries under 2000 characters' });
      const m = Math.min(5, Math.max(1, Number(mood) || 4));
      const entry = await store.upsertJournal({ userId: String(req.user._id), date: d, text: t, mood: m });
      res.status(201).json(entry);
    } catch (err) {
      console.error('❌ POST /api/journal:', err);
      res.status(500).json({ error: 'Failed to save entry' });
    }
  });

  app.put('/api/journal/:id', requireAuth, async (req, res) => {
    try {
      const entry = await store.getJournal(req.params.id);
      if (!entry) return res.status(404).json({ error: 'Entry not found' });
      if (entry.userId !== String(req.user._id)) return res.status(403).json({ error: 'Not your entry' });
      const patch = {};
      if (typeof req.body?.text === 'string') {
        const t = req.body.text.trim();
        if (!t) return res.status(400).json({ error: 'Entry cannot be empty' });
        if (t.length > 2000) return res.status(400).json({ error: 'Keep entries under 2000 characters' });
        patch.text = t;
      }
      if (req.body?.mood !== undefined) patch.mood = Math.min(5, Math.max(1, Number(req.body.mood) || 4));
      const updated = await store.updateJournal(entry._id, patch);
      res.json(updated);
    } catch (err) {
      console.error('❌ PUT /api/journal:', err);
      res.status(500).json({ error: 'Failed to update entry' });
    }
  });

  app.delete('/api/journal/:id', requireAuth, async (req, res) => {
    try {
      const entry = await store.getJournal(req.params.id);
      if (!entry) return res.status(404).json({ error: 'Entry not found' });
      if (entry.userId !== String(req.user._id)) return res.status(403).json({ error: 'Not your entry' });
      await store.deleteJournal(entry._id);
      res.json({ ok: true });
    } catch (err) {
      console.error('❌ DELETE /api/journal:', err);
      res.status(500).json({ error: 'Failed to delete entry' });
    }
  });

  app.get('/api/journal/stats', requireAuth, async (req, res) => {
    try {
      const entries = await store.allJournal(String(req.user._id));
      const dates = entries.map((e) => e.date);
      const set = new Set(dates);
      const days = lastNDays(84);
      const byDate = Object.fromEntries(entries.map((e) => [e.date, e]));
      const calendar = days.map((d) => ({
        date: d,
        hasEntry: set.has(d),
        mood: byDate[d]?.mood ?? null,
      }));
      const thisMonth = dayKey(new Date()).slice(0, 7);
      const last30 = entries.slice(0, 30);
      res.json({
        streak: computeStreak(dates),
        total: entries.length,
        thisMonth: entries.filter((e) => e.date.startsWith(thisMonth)).length,
        avgMood: last30.length ? last30.reduce((s, e) => s + (e.mood || 4), 0) / last30.length : null,
        longestStreak: longestStreak(dates),
        calendar,
      });
    } catch (err) {
      console.error('❌ GET /api/journal/stats:', err);
      res.status(500).json({ error: 'Failed to load journal stats' });
    }
  });

  app.get('/api/journal/export', requireAuth, async (req, res) => {
    try {
      const entries = await store.allJournal(String(req.user._id));
      const format = String(req.query.format || 'md');
      if (format === 'json') {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', 'attachment; filename="gratitude-journal.json"');
        return res.send(JSON.stringify(entries, null, 2));
      }
      const lines = [
        '# My Gratitude Journal',
        '',
        `_Exported ${new Date().toISOString().slice(0, 10)} · ${entries.length} entries_`,
        '',
      ];
      for (const e of entries) {
        lines.push(`## ${e.date} ${moodEmoji(e.mood)}`, '', e.text, '');
      }
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="gratitude-journal.md"');
      res.send(lines.join('\n'));
    } catch (err) {
      console.error('❌ GET /api/journal/export:', err);
      res.status(500).json({ error: 'Failed to export journal' });
    }
  });

  /* ---------------- public profile ---------------- */
  app.get('/api/users/:username', async (req, res) => {
    try {
      const user = await store.findUserByUsername(req.params.username);
      if (!user) return res.status(404).json({ error: 'No stargazer with that name' });
      const [messages, stats] = await Promise.all([
        store.getMessagesByUser(String(user._id), 50),
        store.getUserStats(String(user._id)),
      ]);
      res.json({
        user: pubUser(user),
        stats,
        messages: messages.map((m) => viewMessage(m, req.identity)),
      });
    } catch (err) {
      console.error('❌ GET /api/users/:username:', err);
      res.status(500).json({ error: 'Failed to load profile' });
    }
  });

  /* ---------------- errors ---------------- */
  app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found' }));
  app.use((err, req, res, next) => {
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
    console.error('❌ Unhandled error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  });

  return app;
}

function pubUser(u) {
  if (!u) return null;
  const o = u.toObject ? u.toObject() : { ...u };
  delete o.passwordHash;
  o._id = String(o._id);
  return o;
}

function moodEmoji(mood) {
  return ['😞', '😟', '😐', '🙂', '😄'][Math.min(4, Math.max(0, (Number(mood) || 4) - 1))];
}

function longestStreak(dates) {
  if (!dates.length) return 0;
  const sorted = [...new Set(dates)].sort();
  let best = 1;
  let cur = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(`${sorted[i - 1]}T12:00:00`);
    const diff = Math.round((new Date(`${sorted[i]}T12:00:00`) - prev) / 86400000);
    if (diff === 1) cur += 1;
    else cur = 1;
    best = Math.max(best, cur);
  }
  return best;
}

module.exports = { createApp, PROMPTS };
