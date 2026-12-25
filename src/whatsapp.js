const pino = require('pino');
const { handleMessage } = require('./commands');

async function startWhatsApp() {
  // Baileys 7.x is ESM-only: load it dynamically while KINTU remains CommonJS.
  const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason
  } = await import('@whiskeysockets/baileys');

  const authDir = process.env.AUTH_DIR || './auth';
  const phoneNumber = (process.env.WHATSAPP_PHONE_NUMBER || '').replace(/\\D/g, '');

  if (!phoneNumber) {
    throw new Error('[KINTU] WHATSAPP_PHONE_NUMBER manquant. Ajoute le numéro WhatsApp au format international, chiffres uniquement.');
  }
  if (phoneNumber.length < 8 || phoneNumber.length > 15) {
    throw new Error('[KINTU] WHATSAPP_PHONE_NUMBER invalide. Utilise le format international sans + ni espaces.');
  }

  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: process.env.LOG_LEVEL || 'info' }),
    browser: ['KINTU', 'Chrome', '1.0.0'],
    markOnlineOnConnect: false,
    syncFullHistory: false
  });

  let pairingCodeRequested = false;
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update;

    if (!state.creds.registered && !pairingCodeRequested && connection !== 'close') {
      pairingCodeRequested = true;
      setTimeout(async () => {
        try {
          // In Baileys 7.2+, this waits for WhatsApp's response and rejects refused requests.
          const code = await sock.requestPairingCode(phoneNumber);
          console.log('\\n[KINTU] CODE DE LIAISON WHATSAPP : ' + code);
          console.log('[KINTU] WhatsApp > Appareils connectés > Connecter un appareil > Connecter avec un numéro de téléphone.');
          console.log('[KINTU] Saisis ce code dans WhatsApp. Ne le partage avec personne.\\n');
        } catch (error) {
          pairingCodeRequested = false;
          console.error('[KINTU] Impossible de générer le code de liaison :', error?.message || error);
        }
      }, 1500);
    }

    if (connection === 'open') console.log('[KINTU] WhatsApp connecté.');
    if (connection === 'close') {
      const status = lastDisconnect?.error?.output?.statusCode;
      if (status !== DisconnectReason.loggedOut) {
        console.log('[KINTU] Connexion interrompue. Reconnexion…');
        setTimeout(() => startWhatsApp().catch((error) => {
          console.error('[KINTU] Reconnexion impossible :', error.message);
        }), 5000);
      } else {
        console.error('[KINTU] Session déconnectée. Vérifie le compte et le dossier de session avant de relancer la liaison.');
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const message of messages) {
      try {
        await handleMessage(sock, message);
      } catch (error) {
        console.error('[KINTU] Erreur de traitement du message :', error);
      }
    }
  });

  return sock;
}

module.exports = { startWhatsApp };
