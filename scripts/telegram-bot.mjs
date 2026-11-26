/**
 * ScanAble Telegram Bot Polling Gateway
 * 
 * Runs a standalone long-polling loop during development to fetch updates
 * from Telegram and dispatch them to the local Next.js Webhook endpoint.
 * 
 * Usage:
 *   node scripts/telegram-bot.mjs
 */

import dotenv from 'dotenv';
dotenv.config();

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
if (!BOT_TOKEN) {
  console.error('❌ Error: TELEGRAM_BOT_TOKEN environment variable is missing.');
  console.error('Please configure TELEGRAM_BOT_TOKEN in your .env file.');
  process.exit(1);
}
const BASE_URL = `https://api.telegram.org/bot${BOT_TOKEN}`;
const WEBHOOK_FORWARD_URL = process.env.TELEGRAM_WEBHOOK_URL || 'http://localhost:3000/api/telegram/webhook';

console.log('🤖 Initializing ScanAble Telegram Bot Gateway...');
console.log(`📡 Forwarding updates to: ${WEBHOOK_FORWARD_URL}`);

async function deleteWebhook() {
  try {
    const res = await fetch(`${BASE_URL}/deleteWebhook`);
    const data = await res.json();
    if (data.ok) {
      console.log('✅ Webhook cleared for long-polling mode.');
    }
  } catch (err) {
    console.warn('⚠️ Webhook clear warning:', err.message);
  }
}

async function verifyBot() {
  try {
    const res = await fetch(`${BASE_URL}/getMe`);
    const data = await res.json();
    if (data.ok) {
      console.log(`🎉 Connected successfully as @${data.result.username} (${data.result.first_name})`);
      console.log(`🔗 Bot link: https://t.me/${data.result.username}`);
      console.log('⚡ Listening for messages... Send a URL in Telegram to start an audit!\n');
      return true;
    } else {
      console.error('❌ Bot verification failed:', data.description);
      return false;
    }
  } catch (err) {
    console.error('❌ Network error connecting to Telegram:', err.message);
    return false;
  }
}

let offset = 0;
let isRunning = true;

async function pollUpdates() {
  while (isRunning) {
    try {
      const res = await fetch(`${BASE_URL}/getUpdates?offset=${offset}&timeout=25&limit=10`);
      const data = await res.json();

      if (data.ok && Array.isArray(data.result)) {
        for (const update of data.result) {
          offset = update.update_id + 1;

          const sender = update.message?.from?.username || update.message?.from?.first_name || 'User';
          const text = update.message?.text || '[non-text message]';
          console.log(`📩 [Telegram Update] From: ${sender} | Text: "${text}"`);

          // Forward to local Next.js webhook handler
          try {
            const forwardRes = await fetch(WEBHOOK_FORWARD_URL, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(update),
            });

            if (!forwardRes.ok) {
              console.warn(`⚠️ Webhook forward returned status ${forwardRes.status}`);
            }
          } catch (forwardErr) {
            console.error(`❌ Failed to forward to ${WEBHOOK_FORWARD_URL}. Is Next.js running (npm run dev)?`, forwardErr.message);
          }
        }
      } else if (!data.ok) {
        console.warn('⚠️ Telegram getUpdates warning:', data.description);
        await new Promise((r) => setTimeout(r, 3000));
      }
    } catch (err) {
      console.error('⚠️ Polling error (retrying in 5s):', err.message);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
}

async function start() {
  await deleteWebhook();
  let ok = false;
  while (!ok && isRunning) {
    ok = await verifyBot();
    if (!ok) {
      console.log('⏳ Retrying connection to Telegram in 5 seconds...');
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
  if (ok && isRunning) {
    await pollUpdates();
  }
}

process.on('SIGINT', () => {
  console.log('\n🛑 Stopping Telegram bot gateway...');
  isRunning = false;
  process.exit(0);
});

process.on('SIGTERM', () => {
  isRunning = false;
  process.exit(0);
});

start();
