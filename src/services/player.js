const db = require('../db');

async function getOrCreatePlayer(jid, pushName = null) {
  return db.transaction(async (client) => {
    const playerResult = await client.query(
      `INSERT INTO players (whatsapp_jid, display_name)
       VALUES ($1, $2)
       ON CONFLICT (whatsapp_jid)
       DO UPDATE SET display_name = COALESCE(EXCLUDED.display_name, players.display_name),
                     last_seen_at = NOW()
       RETURNING *`,
      [jid, pushName]
    );
    const player = playerResult.rows[0];

    const characterResult = await client.query(
      'SELECT * FROM characters WHERE player_id = $1',
      [player.id]
    );

    if (characterResult.rowCount === 0) {
      await client.query(
        'INSERT INTO characters (player_id) VALUES ($1) ON CONFLICT (player_id) DO NOTHING',
        [player.id]
      );
      await client.query(
        `INSERT INTO inventory_items (player_id, item_code, label, quantity)
         VALUES ($1, 'notebook_basic', 'Cahier personnel', 1)
         ON CONFLICT (player_id, item_code) DO NOTHING`,
        [player.id]
      );
      await client.query(
        'INSERT INTO notebooks (player_id, title) VALUES ($1, $2)',
        [player.id, 'Mon cahier']
      );
      await client.query(
        `INSERT INTO world_events (event_type, scope, actor_player_id, payload)
         VALUES ('player_registered', 'private', $1, $2)`,
        [player.id, JSON.stringify({ source: 'whatsapp' })]
      );
    }
    return player;
  });
}

async function getPlayerProfile(jid) {
  const result = await db.query(
    `SELECT p.id, p.display_name, p.created_at, c.full_name, c.age, c.country_name,
            c.city, c.occupation, c.biography
     FROM players p LEFT JOIN characters c ON c.player_id = p.id
     WHERE p.whatsapp_jid = $1`,
    [jid]
  );
  return result.rows[0] || null;
}

async function getInventory(jid) {
  const result = await db.query(
    `SELECT i.label, i.quantity
     FROM inventory_items i JOIN players p ON p.id = i.player_id
     WHERE p.whatsapp_jid = $1 AND i.quantity > 0
     ORDER BY i.label`,
    [jid]
  );
  return result.rows;
}


async function updateCharacter(jid, { fullName, age, countryName, city, occupation }) {
  const result = await db.query(
    `UPDATE characters c
     SET full_name = $2, age = $3, country_name = $4, city = $5,
         occupation = $6, updated_at = NOW()
     FROM players p
     WHERE c.player_id = p.id AND p.whatsapp_jid = $1
     RETURNING c.*`,
    [jid, fullName, age, countryName, city, occupation]
  );
  return result.rows[0] || null;
}

module.exports = { getOrCreatePlayer, getPlayerProfile, getInventory, updateCharacter };
