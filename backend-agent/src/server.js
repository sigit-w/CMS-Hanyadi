import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db.js';
import { releaseDueBilling } from './bimbelRoutes.js';

if (!config.auth.jwtSecret || config.auth.jwtSecret.length < 32) {
  throw new Error('AUTH_JWT_SECRET wajib diset minimal 32 karakter');
}

const app = createApp();

const server = app.listen(config.port, config.host, () => {
  console.log(`Bank Soal API siap di http://${config.host}:${config.port}`);
});

async function runBillingRelease() {
  try { await releaseDueBilling(); }
  catch (error) { console.error('Scheduler H-7 billing gagal:', error.message); }
}
runBillingRelease();
const billingTimer = setInterval(runBillingRelease, 60 * 60 * 1000); billingTimer.unref();

async function shutdown() {
  clearInterval(billingTimer);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
