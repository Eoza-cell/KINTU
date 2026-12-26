const { getOrCreatePlayer, getPlayerProfile, getInventory, updateCharacter } = require('./services/player');
const { writePage, listPages } = require('./services/notebook');
const { generatePlayerReply } = require('./services/ai');

const HELP = `📓 *KINTU — LES CHRONIQUES DE L’OMBRE*

/start — commencer et créer ton personnage
/personnage Nom | âge | pays | ville | profession — créer ou modifier ton personnage
/profil — consulter ton profil
/inventaire — voir tes objets
/cahier — relire les dernières pages
/ecrire ton texte — écrire dans ton cahier et recevoir la page illustrée
/aide — afficher cette aide

Le monde est partagé. Tes informations privées restent personnelles.`;

async function handleMessage(sock, message) {
  const key = message.key || {};
  if (!key.remoteJid || key.fromMe || key.remoteJid.endsWith('@g.us') || key.remoteJid === 'status@broadcast') return;

  const jid = key.remoteJid;
  const body = message.message?.conversation
    || message.message?.extendedTextMessage?.text
    || message.message?.imageMessage?.caption
    || message.message?.videoMessage?.caption
    || message.message?.documentMessage?.caption
    || '';
  const input = body.trim();
  if (!input) return;

  const isCommand = input.startsWith('/');
  const [command = '', ...parts] = isCommand ? input.split(/\s+/) : [];
  const arg = parts.join(' ');

  try {
    if (command === '/start') {
      await getOrCreatePlayer(jid, message.pushName || null);
      return sock.sendMessage(jid, {
        text: 'Bienvenue dans *KINTU — LES CHRONIQUES DE L’OMBRE*. Ton identité de joueur est créée et un cahier personnel a été ajouté à ton inventaire.\n\nPour continuer, utilise /personnage Nom | âge | pays | ville | profession, puis /aide.'
      });
    }

    const player = await getPlayerProfile(jid);
    if (!player) {
      return sock.sendMessage(jid, { text: 'Tu n’es pas encore inscrit. Envoie /start pour commencer.' });
    }

    if (command === '/aide') return sock.sendMessage(jid, { text: HELP });

    if (command === '/personnage') {
      const fields = arg.split('|').map((value) => value.trim());
      if (fields.length !== 5 || fields.some((value) => !value)) {
        return sock.sendMessage(jid, { text: 'Format : /personnage Nom complet | âge | pays | ville | profession\nExemple : /personnage Awa Traoré | 19 | Burkina Faso | Ouagadougou | Étudiante' });
      }
      const age = Number(fields[1]);
      if (!Number.isInteger(age) || age < 13 || age > 110) {
        return sock.sendMessage(jid, { text: 'L’âge doit être un nombre entier compris entre 13 et 110.' });
      }
      const updated = await updateCharacter(jid, { fullName: fields[0], age, countryName: fields[2], city: fields[3], occupation: fields[4] });
      if (!updated) return sock.sendMessage(jid, { text: 'Profil introuvable. Envoie /start.' });
      return sock.sendMessage(jid, { text: '✅ Personnage enregistré.\nNom : ' + updated.full_name + '\nÂge : ' + updated.age + '\nPays : ' + updated.country_name + '\nVille : ' + updated.city + '\nActivité : ' + updated.occupation });
    }

    if (command === '/profil') {
      const name = player.full_name || player.display_name || 'Personnage à créer';
      return sock.sendMessage(jid, { text: `👤 *TON PROFIL*\nNom : ${name}\nPays : ${player.country_name || 'Non choisi'}\nVille : ${player.city || 'Non choisie'}\nProfession : ${player.occupation || 'Non définie'}` });
    }

    if (command === '/inventaire') {
      const items = await getInventory(jid);
      const lines = items.map((item) => `• ${item.label} × ${item.quantity}`);
      return sock.sendMessage(jid, { text: `🎒 *INVENTAIRE*\n\n${lines.join('\n') || 'Ton inventaire est vide.'}` });
    }

    if (command === '/ecrire') {
      if (!arg) return sock.sendMessage(jid, { text: 'Utilisation : /ecrire Le rendez-vous est vendredi à 15h.' });
      const result = await writePage(jid, arg);
      await sock.sendMessage(jid, {
        image: result.image,
        mimetype: 'image/png',
        caption: `📓 *Ton cahier — page ${result.page.page_number}*\nTexte enregistré fidèlement.`
      });
      return;
    }

    if (command === '/cahier') {
      const pages = await listPages(jid);
      if (!pages.length) return sock.sendMessage(jid, { text: 'Ton cahier est encore vierge. Utilise /ecrire suivi de ton texte.' });
      const pagesText = pages.reverse().map((page) => `*Page ${page.page_number}*\n${page.exact_text}`).join('\n\n');
      return sock.sendMessage(jid, { text: `📓 *DERNIÈRES PAGES*\n\n${pagesText}` });
    }

    if (isCommand) {
      return sock.sendMessage(jid, { text: 'Commande inconnue. Envoie /aide.' });
    }

    // Les messages ordinaires sont des actions RP : ils doivent atteindre le narrateur IA.
    const reply = await generatePlayerReply(player, input);
    return sock.sendMessage(jid, { text: reply });
  } catch (error) {
    console.error('[KINTU] Erreur de traitement du message :', error);
    const detail = process.env.NODE_ENV === 'production'
      ? 'Le moteur narratif rencontre un problème. Réessaie dans un instant.'
      : `Erreur : ${error.message}`;
    return sock.sendMessage(jid, { text: detail });
  }
}

module.exports = { handleMessage };
