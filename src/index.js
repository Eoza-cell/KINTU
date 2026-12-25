require('dotenv').config();
const db = require('./db');
const { startWhatsApp } = require('./whatsapp');

async function main() {
  await db.query('SELECT 1');
  console.log('[KINTU] PostgreSQL connecté.');
  await startWhatsApp();
}

main().catch((error) => {
  console.error('[KINTU] Démarrage impossible :', error);
  process.exit(1);
});

process.on('SIGINT', async () => {
  console.log('\n[KINTU] Arrêt demandé.');
  await db.pool.end();
  process.exit(0);
});
