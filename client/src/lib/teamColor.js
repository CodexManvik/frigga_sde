// Each owner team gets a line colour from the brief's palette, picked by a
// stable hash of the team name so a team looks the same on every page.
const PALETTE_SIZE = 9;

// FNV-1a, 32-bit.
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function teamColor(team) {
  return `var(--team-${hash(team || '') % PALETTE_SIZE})`;
}
