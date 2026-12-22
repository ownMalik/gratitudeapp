'use strict';
require('dotenv').config();
const path = require('path');
const { createApp } = require('./server/app');
const { FileStore, createMongoStore } = require('./server/store');
const { hashPassword } = require('./server/auth');

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI;

async function buildStore() {
  if (MONGO_URI) {
    try {
      const mongoose = require('mongoose');
      await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 6000 });
      console.log('🗄️  Connected to MongoDB Atlas');
      return createMongoStore(mongoose);
    } catch (err) {
      console.error('⚠️  MongoDB unavailable, falling back to local file store:', err.message);
    }
  } else {
    console.log('ℹ️  No MONGO_URI set — using built-in local file store (server/data/db.json)');
  }
  return new FileStore(path.join(__dirname, 'server', 'data', 'db.json'));
}

/** Seed friendly demo content so the wall never looks empty on first run. */
async function seedIfEmpty(store) {
  const existing = await store.listMessages({ limit: 1 });
  if (existing.total > 0) return;

  const demoUser = {
    username: 'stardust',
    email: 'demo@gratitude.app',
    passwordHash: await hashPassword('gratitude123'),
    bio: 'Just a person noticing small good things 🌱',
    avatar: '🌟',
  };
  if (!(await store.findUserByUsername(demoUser.username))) {
    try {
      await store.createUser(demoUser);
      console.log('🌱 Seeded demo account → demo@gratitude.app / gratitude123 (delete server/data/db.json to remove)');
    } catch {
      /* ignore duplicate */
    }
  }

  const seeds = [
    { name: 'Amina', text: 'Grateful for the cool morning breeze before the city woke up 🌬️', aura: 'peace' },
    { name: 'Kabir', text: 'My little sister laughed at my terrible joke today and I am choosing to count that as a win 😄', aura: 'joy' },
    { name: 'Anonymous Soul', text: 'Thankful that the rain stopped right before my interview. The universe has timing.', aura: 'wonder' },
    { name: 'Sara', text: 'A stranger held the door for me while my hands were full. Small kindness, big ripple 💖', aura: 'love' },
    { name: 'Hassan', text: 'Finally finished the project that stressed me for weeks. Proud of past-me for not quitting.', aura: 'joy' },
    { name: 'Zara', text: 'The stars were unusually clear tonight. Reminder that beauty is always somewhere overhead 🔮', aura: 'wonder' },
  ];
  for (const s of seeds) {
    await store.createMessage({
      ...s,
      userId: null,
      ownerKey: `g:seed-${s.name.replace(/\W+/g, '')}`,
    });
  }
  console.log('✨ Seeded demo gratitude wall');
}

async function main() {
  const store = await buildStore();
  await seedIfEmpty(store);
  const app = createApp(store);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Gratitude API running on http://0.0.0.0:${PORT} (store: ${store.kind})`);
  });
}

main().catch((err) => {
  console.error('❌ Failed to start server:', err);
  process.exit(1);
});
