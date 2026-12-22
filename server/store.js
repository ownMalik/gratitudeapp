'use strict';
/**
 * Data layer for Gratitude Universe.
 * Two interchangeable backends with the same interface:
 *   - MongoStore  → used when MONGO_URI is set and reachable
 *   - FileStore   → zero-config JSON file fallback (always works, used for local/demo)
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const uid = () => crypto.randomUUID();
const nowISO = () => new Date().toISOString();

/** Local calendar day key (YYYY-MM-DD) — used for trends & streaks. */
function dayKey(dateLike) {
  const d = new Date(dateLike);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function lastNDays(n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push(dayKey(d));
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* File-backed store (JSON on disk)                                    */
/* ------------------------------------------------------------------ */
class FileStore {
  constructor(file) {
    this.kind = 'file';
    this.file = file;
    this.db = { users: [], messages: [], comments: [], journal: [] };
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.file)) {
        const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));
        this.db = { users: [], messages: [], comments: [], journal: [], ...parsed };
      }
    } catch (err) {
      console.error('⚠️  Could not read data file, starting fresh:', err.message);
    }
  }

  _save() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2));
      fs.renameSync(tmp, this.file);
    } catch (err) {
      console.error('⚠️  Failed to persist data:', err.message);
    }
  }

  /* ---- users ---- */
  _pubUser(u) {
    if (!u) return null;
    const { passwordHash, ...rest } = u;
    return { ...rest };
  }

  async createUser({ username, email, passwordHash, bio = '', avatar = '✨' }) {
    const user = { _id: uid(), username, email, passwordHash, bio, avatar, createdAt: nowISO() };
    this.db.users.push(user);
    this._save();
    return this._pubUser(user);
  }

  async findUserByEmail(email) {
    return this.db.users.find((u) => u.email === email) || null;
  }

  async findUserById(id) {
    return this.db.users.find((u) => u._id === id) || null;
  }

  async findUserByUsername(username) {
    const lc = String(username || '').toLowerCase();
    return this.db.users.find((u) => u.username.toLowerCase() === lc) || null;
  }

  async updateUser(id, patch) {
    const u = await this.findUserById(id);
    if (!u) return null;
    Object.assign(u, patch);
    this._save();
    return this._pubUser(u);
  }

  async countUsers() {
    return this.db.users.length;
  }

  /* ---- messages ---- */
  async listMessages({ search, aura, sort = 'latest', page = 1, limit = 12, userId = null } = {}) {
    let items = this.db.messages.slice();
    if (userId) items = items.filter((m) => m.userId === userId);
    if (aura && aura !== 'all') items = items.filter((m) => m.aura === aura);
    if (search) {
      const q = String(search).toLowerCase();
      items = items.filter(
        (m) => m.text.toLowerCase().includes(q) || (m.name || '').toLowerCase().includes(q)
      );
    }
    const sorters = {
      latest: (a, b) => b.createdAt.localeCompare(a.createdAt),
      oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
      top: (a, b) => (b.likeCount || 0) - (a.likeCount || 0) || b.createdAt.localeCompare(a.createdAt),
    };
    items.sort(sorters[sort] || sorters.latest);
    const total = items.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const p = Math.min(Math.max(1, Number(page) || 1), pages);
    const start = (p - 1) * limit;
    return { items: items.slice(start, start + limit).map((m) => ({ ...m })), total, page: p, pages };
  }

  async getMessage(id) {
    const m = this.db.messages.find((x) => x._id === id);
    return m ? { ...m } : null;
  }

  async createMessage(fields) {
    const m = {
      _id: uid(),
      name: fields.name || 'A Grateful Soul',
      text: fields.text,
      aura: fields.aura || 'wonder',
      userId: fields.userId || null,
      ownerKey: fields.ownerKey,
      likeCount: 0,
      likedBy: [],
      commentCount: 0,
      createdAt: nowISO(),
      updatedAt: nowISO(),
    };
    this.db.messages.unshift(m);
    this._save();
    return { ...m };
  }

  async updateMessage(id, patch) {
    const m = this.db.messages.find((x) => x._id === id);
    if (!m) return null;
    Object.assign(m, patch, { updatedAt: nowISO() });
    this._save();
    return { ...m };
  }

  async deleteMessage(id) {
    const idx = this.db.messages.findIndex((x) => x._id === id);
    if (idx === -1) return false;
    this.db.messages.splice(idx, 1);
    this.db.comments = this.db.comments.filter((c) => c.messageId !== id);
    this._save();
    return true;
  }

  async toggleLike(id, identity) {
    const m = this.db.messages.find((x) => x._id === id);
    if (!m) return null;
    const i = m.likedBy.indexOf(identity);
    if (i >= 0) m.likedBy.splice(i, 1);
    else m.likedBy.push(identity);
    m.likeCount = m.likedBy.length;
    this._save();
    return { likeCount: m.likeCount, liked: i < 0 };
  }

  async getMessagesByUser(userId, limit = 50) {
    return this.db.messages
      .filter((m) => m.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map((m) => ({ ...m }));
  }

  /* ---- comments ---- */
  async listComments(messageId) {
    return this.db.comments
      .filter((c) => c.messageId === messageId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((c) => ({ ...c }));
  }

  async createComment({ messageId, ownerKey, userId, name, text }) {
    const c = { _id: uid(), messageId, ownerKey, userId: userId || null, name, text, createdAt: nowISO() };
    this.db.comments.push(c);
    const m = this.db.messages.find((x) => x._id === messageId);
    if (m) m.commentCount = (m.commentCount || 0) + 1;
    this._save();
    return { ...c };
  }

  async getComment(id) {
    const c = this.db.comments.find((x) => x._id === id);
    return c ? { ...c } : null;
  }

  async deleteComment(id) {
    const idx = this.db.comments.findIndex((c) => c._id === id);
    if (idx === -1) return false;
    const [c] = this.db.comments.splice(idx, 1);
    const m = this.db.messages.find((x) => x._id === c.messageId);
    if (m) m.commentCount = Math.max(0, (m.commentCount || 0) - 1);
    this._save();
    return true;
  }

  /* ---- journal (private, per user) ---- */
  async listJournal(userId, month) {
    let items = this.db.journal.filter((j) => j.userId === userId);
    if (month) items = items.filter((j) => j.date.startsWith(month));
    items.sort((a, b) => b.date.localeCompare(a.date));
    return items.map((j) => ({ ...j }));
  }

  async getJournal(id) {
    const j = this.db.journal.find((x) => x._id === id);
    return j ? { ...j } : null;
  }

  async upsertJournal({ userId, date, text, mood }) {
    let j = this.db.journal.find((x) => x.userId === userId && x.date === date);
    if (j) {
      j.text = text;
      j.mood = mood;
      j.updatedAt = nowISO();
    } else {
      j = { _id: uid(), userId, date, text, mood, createdAt: nowISO(), updatedAt: nowISO() };
      this.db.journal.push(j);
    }
    this._save();
    return { ...j };
  }

  async updateJournal(id, patch) {
    const j = this.db.journal.find((x) => x._id === id);
    if (!j) return null;
    Object.assign(j, patch, { updatedAt: nowISO() });
    this._save();
    return { ...j };
  }

  async deleteJournal(id) {
    const idx = this.db.journal.findIndex((x) => x._id === id);
    if (idx === -1) return false;
    this.db.journal.splice(idx, 1);
    this._save();
    return true;
  }

  async allJournal(userId) {
    return this.db.journal
      .filter((j) => j.userId === userId)
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((j) => ({ ...j }));
  }

  /* ---- stats ---- */
  async getGlobalStats() {
    const messages = this.db.messages;
    const byAura = { joy: 0, love: 0, peace: 0, wonder: 0 };
    for (const m of messages) byAura[m.aura] = (byAura[m.aura] || 0) + 1;

    const days = lastNDays(7);
    const counts = Object.fromEntries(days.map((d) => [d, 0]));
    for (const m of messages) {
      const k = dayKey(m.createdAt);
      if (k in counts) counts[k] += 1;
    }
    const trend = days.map((d) => ({ date: d, count: counts[d] }));

    const top = messages
      .slice()
      .sort((a, b) => (b.likeCount || 0) - (a.likeCount || 0) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5)
      .map((m) => ({ ...m }));

    return {
      totalMessages: messages.length,
      totalLikes: messages.reduce((s, m) => s + (m.likeCount || 0), 0),
      totalComments: this.db.comments.length,
      totalUsers: this.db.users.length,
      byAura,
      trend,
      top,
    };
  }

  async getUserStats(userId) {
    const mine = this.db.messages.filter((m) => m.userId === userId);
    const ids = new Set(mine.map((m) => m._id));
    return {
      posts: mine.length,
      likesReceived: mine.reduce((s, m) => s + (m.likeCount || 0), 0),
      commentsReceived: this.db.comments.filter((c) => ids.has(c.messageId)).length,
    };
  }
}

/* ------------------------------------------------------------------ */
/* MongoDB-backed store                                                */
/* ------------------------------------------------------------------ */
function createMongoStore(mongoose) {
  const { Schema } = mongoose;

  const userSchema = new Schema(
    {
      username: { type: String, required: true, unique: true, trim: true, lowercase: true, minlength: 3, maxlength: 24 },
      email: { type: String, required: true, unique: true, trim: true, lowercase: true },
      passwordHash: { type: String, required: true },
      bio: { type: String, default: '', maxlength: 160 },
      avatar: { type: String, default: '✨', maxlength: 8 },
      createdAt: { type: Date, default: Date.now },
    },
    { versionKey: false }
  );

  const messageSchema = new Schema(
    {
      name: { type: String, default: 'A Grateful Soul', trim: true, maxlength: 40 },
      text: { type: String, required: true, trim: true, maxlength: 280 },
      aura: { type: String, enum: ['joy', 'love', 'peace', 'wonder'], default: 'wonder' },
      userId: { type: String, default: null, index: true },
      ownerKey: { type: String, required: true, index: true },
      likeCount: { type: Number, default: 0 },
      likedBy: { type: [String], default: [] },
      commentCount: { type: Number, default: 0 },
      createdAt: { type: Date, default: Date.now },
      updatedAt: { type: Date, default: Date.now },
    },
    { versionKey: false }
  );

  const commentSchema = new Schema(
    {
      messageId: { type: String, required: true, index: true },
      ownerKey: { type: String, required: true },
      userId: { type: String, default: null },
      name: { type: String, default: 'A Grateful Soul', trim: true, maxlength: 40 },
      text: { type: String, required: true, trim: true, maxlength: 400 },
      createdAt: { type: Date, default: Date.now },
    },
    { versionKey: false }
  );

  const journalSchema = new Schema(
    {
      userId: { type: String, required: true, index: true },
      date: { type: String, required: true },
      text: { type: String, required: true, trim: true, maxlength: 2000 },
      mood: { type: Number, min: 1, max: 5, default: 4 },
      createdAt: { type: Date, default: Date.now },
      updatedAt: { type: Date, default: Date.now },
    },
    { versionKey: false }
  );
  journalSchema.index({ userId: 1, date: 1 }, { unique: true });

  const User = mongoose.model('User', userSchema);
  const Message = mongoose.model('Message', messageSchema);
  const Comment = mongoose.model('Comment', commentSchema);
  const Journal = mongoose.model('Journal', journalSchema);

  const ser = (d) => (d ? { ...d.toObject(), _id: String(d._id) } : null);

  class MongoStore {
    constructor() {
      this.kind = 'mongo';
    }

    async createUser({ username, email, passwordHash, bio = '', avatar = '✨' }) {
      const u = await User.create({ username, email, passwordHash, bio, avatar });
      return this._pub(u);
    }

    _pub(u) {
      if (!u) return null;
      const o = u.toObject ? u.toObject() : { ...u };
      delete o.passwordHash;
      o._id = String(o._id);
      return o;
    }

    async findUserByEmail(email) {
      return User.findOne({ email: String(email).toLowerCase().trim() });
    }

    async findUserById(id) {
      try {
        return await User.findById(id);
      } catch {
        return null;
      }
    }

    async findUserByUsername(username) {
      return User.findOne({ username: String(username).toLowerCase().trim() });
    }

    async updateUser(id, patch) {
      try {
        const u = await User.findByIdAndUpdate(id, patch, { new: true });
        return this._pub(u);
      } catch {
        return null;
      }
    }

    async countUsers() {
      return User.countDocuments();
    }

    async listMessages({ search, aura, sort = 'latest', page = 1, limit = 12, userId = null } = {}) {
      const filter = {};
      if (userId) filter.userId = userId;
      if (aura && aura !== 'all') filter.aura = aura;
      if (search) {
        const rx = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = [{ text: rx }, { name: rx }];
      }
      const sortSpec =
        sort === 'oldest'
          ? { createdAt: 1 }
          : sort === 'top'
            ? { likeCount: -1, createdAt: -1 }
            : { createdAt: -1 };
      const total = await Message.countDocuments(filter);
      const pages = Math.max(1, Math.ceil(total / limit));
      const p = Math.min(Math.max(1, Number(page) || 1), pages);
      const docs = await Message.find(filter)
        .sort(sortSpec)
        .skip((p - 1) * limit)
        .limit(limit)
        .lean();
      return { items: docs.map((d) => ({ ...d, _id: String(d._id) })), total, page: p, pages };
    }

    async getMessage(id) {
      try {
        const d = await Message.findById(id).lean();
        return d ? { ...d, _id: String(d._id) } : null;
      } catch {
        return null;
      }
    }

    async createMessage(fields) {
      const doc = await Message.create(fields);
      return ser(doc);
    }

    async updateMessage(id, patch) {
      try {
        const d = await Message.findByIdAndUpdate(id, { ...patch, updatedAt: new Date() }, { new: true }).lean();
        return d ? { ...d, _id: String(d._id) } : null;
      } catch {
        return null;
      }
    }

    async deleteMessage(id) {
      try {
        const res = await Message.findByIdAndDelete(id);
        if (!res) return false;
        await Comment.deleteMany({ messageId: String(id) });
        return true;
      } catch {
        return false;
      }
    }

    async toggleLike(id, identity) {
      try {
        const m = await Message.findById(id);
        if (!m) return null;
        const i = m.likedBy.indexOf(identity);
        if (i >= 0) m.likedBy.splice(i, 1);
        else m.likedBy.push(identity);
        m.likeCount = m.likedBy.length;
        await m.save();
        return { likeCount: m.likeCount, liked: i < 0 };
      } catch {
        return null;
      }
    }

    async getMessagesByUser(userId, limit = 50) {
      const docs = await Message.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean();
      return docs.map((d) => ({ ...d, _id: String(d._id) }));
    }

    async listComments(messageId) {
      const docs = await Comment.find({ messageId: String(messageId) }).sort({ createdAt: 1 }).lean();
      return docs.map((d) => ({ ...d, _id: String(d._id) }));
    }

    async createComment({ messageId, ownerKey, userId, name, text }) {
      const c = await Comment.create({ messageId: String(messageId), ownerKey, userId, name, text });
      await Message.updateOne({ _id: messageId }, { $inc: { commentCount: 1 } });
      return ser(c);
    }

    async getComment(id) {
      try {
        const c = await Comment.findById(id).lean();
        return c ? { ...c, _id: String(c._id) } : null;
      } catch {
        return null;
      }
    }

    async deleteComment(id) {
      try {
        const c = await Comment.findByIdAndDelete(id);
        if (!c) return false;
        await Message.updateOne({ _id: c.messageId }, { $inc: { commentCount: -1 } });
        return true;
      } catch {
        return false;
      }
    }

    async listJournal(userId, month) {
      const filter = { userId };
      if (month) filter.date = { $regex: `^${month}` };
      const docs = await Journal.find(filter).sort({ date: -1 }).lean();
      return docs.map((d) => ({ ...d, _id: String(d._id) }));
    }

    async getJournal(id) {
      try {
        const d = await Journal.findById(id).lean();
        return d ? { ...d, _id: String(d._id) } : null;
      } catch {
        return null;
      }
    }

    async upsertJournal({ userId, date, text, mood }) {
      const doc = await Journal.findOneAndUpdate(
        { userId, date },
        { text, mood, updatedAt: new Date() },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
      return ser(doc);
    }

    async updateJournal(id, patch) {
      try {
        const d = await Journal.findByIdAndUpdate(id, { ...patch, updatedAt: new Date() }, { new: true }).lean();
        return d ? { ...d, _id: String(d._id) } : null;
      } catch {
        return null;
      }
    }

    async deleteJournal(id) {
      try {
        const res = await Journal.findByIdAndDelete(id);
        return !!res;
      } catch {
        return false;
      }
    }

    async allJournal(userId) {
      const docs = await Journal.find({ userId }).sort({ date: -1 }).lean();
      return docs.map((d) => ({ ...d, _id: String(d._id) }));
    }

    async getGlobalStats() {
      const [totalMessages, totalComments, totalUsers, auraRows, recent, topDocs] = await Promise.all([
        Message.countDocuments(),
        Comment.countDocuments(),
        User.countDocuments(),
        Message.aggregate([{ $group: { _id: '$aura', count: { $sum: 1 } } }]),
        Message.find({ createdAt: { $gte: new Date(Date.now() - 7 * 86400000) } })
          .select('createdAt')
          .lean(),
        Message.find().sort({ likeCount: -1, createdAt: -1 }).limit(5).lean(),
      ]);

      const byAura = { joy: 0, love: 0, peace: 0, wonder: 0 };
      for (const r of auraRows) byAura[r._id] = r.count;

      const days = lastNDays(7);
      const counts = Object.fromEntries(days.map((d) => [d, 0]));
      for (const m of recent) {
        const k = dayKey(m.createdAt);
        if (k in counts) counts[k] += 1;
      }
      const trend = days.map((d) => ({ date: d, count: counts[d] }));

      const likeAgg = await Message.aggregate([{ $group: { _id: null, s: { $sum: '$likeCount' } } }]);

      return {
        totalMessages,
        totalLikes: likeAgg[0]?.s || 0,
        totalComments,
        totalUsers,
        byAura,
        trend,
        top: topDocs.map((d) => ({ ...d, _id: String(d._id) })),
      };
    }

    async getUserStats(userId) {
      const [posts, likesAgg, ids] = await Promise.all([
        Message.countDocuments({ userId }),
        Message.aggregate([{ $match: { userId } }, { $group: { _id: null, s: { $sum: '$likeCount' } } }]),
        Message.find({ userId }).select('_id').lean(),
      ]);
      const idStrs = ids.map((d) => String(d._id));
      const commentsReceived = idStrs.length ? await Comment.countDocuments({ messageId: { $in: idStrs } }) : 0;
      return { posts, likesReceived: likesAgg[0]?.s || 0, commentsReceived };
    }
  }

  return new MongoStore();
}

/* ------------------------------------------------------------------ */
/* Streak helper (shared)                                              */
/* ------------------------------------------------------------------ */
function computeStreak(dates) {
  const set = new Set(dates);
  if (!set.size) return 0;
  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 86400000));
  let cursor = set.has(today) ? today : set.has(yesterday) ? yesterday : null;
  if (!cursor) return 0;
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    const d = new Date(`${cursor}T12:00:00`);
    d.setDate(d.getDate() - 1);
    cursor = dayKey(d);
  }
  return streak;
}

module.exports = { FileStore, createMongoStore, computeStreak, dayKey, lastNDays };
