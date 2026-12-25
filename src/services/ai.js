const OpenAI = require('openai');
const db = require('../db');

const client = process.env.NVIDIA_API_KEY ? new OpenAI({
  apiKey: process.env.NVIDIA_API_KEY,
  baseURL: process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1',
  timeout: Number(process.env.NVIDIA_TIMEOUT_MS || 105000),
  maxRetries: 1
}) : null;

function systemPrompt(player) {
  return [
    "Tu es le moteur narratif de KINTU — LES CHRONIQUES DE L'OMBRE, un jeu de rôle WhatsApp multijoueur situé dans l'Afrique francophone contemporaine.",
    'Nom : ' + (player.full_name || player.display_name || 'Personnage sans nom'),
    'Âge : ' + (player.age || 'non défini'),
    'Pays : ' + (player.country_name || 'non choisi'),
    'Ville : ' + (player.city || 'non choisie'),
    'Activité : ' + (player.occupation || 'non définie'),
    'RÈGLES : monde contemporain sans magie ; intelligence et conséquences priment ; le joueur reste libre ; ne décide jamais de ses actions ou pensées ; distingue faits, témoignages et hypothèses ; les PNJ ne sont pas omniscients et ont leurs propres ambitions ; représente les peuples sans caricature ; ne généralise pas la corruption ; dialogues naturels en français contextualisé ; pas de violence graphique ni de contenu sexuel explicite ; n’invente pas les procédures administratives comme des faits certains.',
    'Tu es le narrateur, pas un personnage omniscient. Fais avancer la scène avec cohérence et laisse le contrôle au joueur.'
  ].join('\n');
}

async function generatePlayerReply(player, userText) {
  if (!client) throw new Error('NVIDIA_API_KEY manquant : configure la clé NVIDIA NIM.');
  const prior = await db.query("SELECT role, content FROM player_conversation_messages WHERE player_id = $1 ORDER BY created_at DESC LIMIT 12", [player.id]);
  const messages = [{ role: 'system', content: systemPrompt(player) }, ...prior.rows.reverse(), { role: 'user', content: userText }];
  const stream = await client.chat.completions.create({
    model: process.env.NVIDIA_MODEL || 'nvidia/nemotron-3.5-lightning-30b-a3b',
    messages, stream: true, temperature: 1, top_p: 0.95, max_tokens: 16384,
    reasoning_budget: 16384, chat_template_kwargs: { enable_thinking: true }
  });
  let finalText = '';
  for await (const chunk of stream) {
    const delta = chunk.choices && chunk.choices[0] && chunk.choices[0].delta;
    if (delta && delta.content) finalText += delta.content;
  }
  finalText = finalText.trim();
  if (!finalText) throw new Error('NVIDIA Nemotron a renvoyé une réponse vide.');
  await db.query("INSERT INTO player_conversation_messages (player_id, role, content) VALUES ($1, 'user', $2), ($1, 'assistant', $3)", [player.id, userText, finalText]);
  return finalText;
}

module.exports = { generatePlayerReply };