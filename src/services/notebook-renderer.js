const sharp = require('sharp');

function escapeXml(value) {
  return String(value).replace(/[<>&"']/g, (char) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;'
  })[char]);
}

function wrapText(text, maxChars = 43) {
  const lines = [];
  for (const paragraph of String(text).split(/\r?\n/)) {
    if (!paragraph) { lines.push(''); continue; }
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      const chunks = word.match(new RegExp(`.{1,${maxChars}}`, 'g')) || [''];
      for (const chunk of chunks) {
        if (!line) line = chunk;
        else if ((line + ' ' + chunk).length <= maxChars) line += ' ' + chunk;
        else { lines.push(line); line = chunk; }
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

async function renderNotebookPage(text, pageNumber = 1) {
  const width = 1000;
  const height = 1414;
  const lines = wrapText(text);
  if (lines.length > 31) {
    throw new Error('Cette page est trop longue pour être illustrée sans couper le texte. Fais plusieurs pages avec /ecrire.');
  }
  const textSvg = lines.map((line, index) =>
    `<text x="150" y="${235 + index * 34}" class="hand">${escapeXml(line)}</text>`
  ).join('');

  const rules = Array.from({ length: 34 }, (_, i) =>
    `<line x1="105" y1="${220 + i * 34}" x2="900" y2="${220 + i * 34}" stroke="#b8cde0" stroke-width="1.4"/>`
  ).join('');

  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="12" stdDeviation="18" flood-color="#000" flood-opacity=".18"/>
      </filter>
      <pattern id="paper" width="24" height="24" patternUnits="userSpaceOnUse">
        <rect width="24" height="24" fill="#fffdf5"/>
        <circle cx="3" cy="4" r=".6" fill="#e9e2d2" opacity=".45"/>
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="#e7e1d7"/>
    <g filter="url(#shadow)">
      <rect x="45" y="35" width="910" height="1344" rx="20" fill="url(#paper)" stroke="#d8d0c2" stroke-width="3"/>
      <path d="M115 70 V1340" stroke="#d78e8e" stroke-width="2.5" opacity=".85"/>
      ${rules}
      <text x="150" y="145" font-family="Arial,sans-serif" font-size="25" fill="#68717c">KINTU • CAHIER PERSONNEL</text>
      <text x="880" y="145" text-anchor="end" font-family="Arial,sans-serif" font-size="22" fill="#68717c">Page ${pageNumber}</text>
      <text x="150" y="190" font-family="Arial,sans-serif" font-size="18" fill="#87909a">${new Date().toLocaleDateString('fr-FR')}</text>
      <g fill="#243f68" font-family="'Comic Sans MS','Segoe Print',cursive" font-size="27" font-style="italic">
        ${textSvg}
      </g>
    </g>
  </svg>`;

  return sharp(Buffer.from(svg)).png().toBuffer();
}

module.exports = { renderNotebookPage };
