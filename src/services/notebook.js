const db = require('../db');
const { renderNotebookPage } = require('./notebook-renderer');

async function writePage(jid, exactText) {
  const text = String(exactText || '').trim();
  if (!text) throw new Error('Écris d’abord le texte à inscrire.');
  if (text.length > 1200) throw new Error('Limite : 1 200 caractères par page pour garder une écriture lisible.');

  const notebook = await db.query(
    `SELECT n.id, n.page_limit, COALESCE(MAX(p.page_number), 0) AS last_page
     FROM notebooks n JOIN players pl ON pl.id = n.player_id
     LEFT JOIN notebook_pages p ON p.notebook_id = n.id
     WHERE pl.whatsapp_jid = $1
     GROUP BY n.id`,
    [jid]
  );
  if (!notebook.rowCount) throw new Error('Tu n’as pas encore de cahier. Envoie /start.');

  const current = notebook.rows[0];
  const pageNumber = Number(current.last_page) + 1;
  if (pageNumber > current.page_limit) throw new Error('Ton cahier est plein. Il faudra en obtenir un nouveau.');

  const image = await renderNotebookPage(text, pageNumber);
  const saved = await db.query(
    `INSERT INTO notebook_pages (notebook_id, page_number, exact_text)
     VALUES ($1, $2, $3) RETURNING id, page_number, created_at`,
    [current.id, pageNumber, text]
  );

  return { page: saved.rows[0], image, exactText: text };
}

async function listPages(jid) {
  const result = await db.query(
    `SELECT p.page_number, p.exact_text, p.created_at
     FROM notebook_pages p
     JOIN notebooks n ON n.id = p.notebook_id
     JOIN players pl ON pl.id = n.player_id
     WHERE pl.whatsapp_jid = $1
     ORDER BY p.page_number DESC LIMIT 10`,
    [jid]
  );
  return result.rows;
}

module.exports = { writePage, listPages };
