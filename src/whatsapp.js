const makeWASocket = require('@whiskeysockets/baileys').default;
const { useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode-terminal');
const { handleMessage } = require('./commands');

async function startWhatsApp() {
  const authDir = process.env.AUTH_DIR || './auth';
  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: process.env.LOG_LEVEL || 'info' }),
    printQRInTerminal: false,
    browser: ['KINTU', 'Chrome', '1.0.0'],
    markOnlineOnConnect: false,
    syncFullHistory: false
  });

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      console.log('\n[KINTU] Scanne ce QR avec WhatsApp > Appareils connectés :');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'open') console.log('[KINTU] WhatsApp connecté.');
    if (connection === 'close') {
      const status = lastDisconnect?.error?.output?.statusCode;
      if (status !== DisconnectReason.loggedOut) {
        console.log('[KINTU] Connexion interrompue. Reconnexion…');
        setTimeout(() => startWhatsApp().catch(console.error), 3000);
      } else {
        console.error('[KINTU] Session déconnectée. Supprime le dossier de session uniquement si tu veux relier le compte.');
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const message of messages) await handleMessage(sock, message);
  });

  return sock;
}

module.exports = { startWhatsApp };
