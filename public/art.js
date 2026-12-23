// Original arena illustrations. Geometric, no third-party logos or game maps.
const PALETTES = {
  'Aurora Yard': ['#12324a', '#1f6f8a', '#7ee0d6', '#f4c56d'],
  'Copperline': ['#2a1810', '#8a3e1d', '#e0a15a', '#f3d7b0'],
  'Harbor Nine': ['#0d1c2e', '#1d4e89', '#5fb3d9', '#d7eef8'],
  'Skyvault': ['#14102a', '#3d2a78', '#9b8cff', '#f0d9ff'],
  'Marble Gate': ['#1a1d22', '#4b5568', '#c5cdd8', '#f4efe6'],
  'Neon Docks': ['#07141c', '#0e7490', '#22d3ee', '#f472b6'],
  'Glass Ridge': ['#102018', '#1f6b4a', '#86efac', '#ecfccb'],
  'Iron Hollow': ['#1c1410', '#7c2d12', '#fb923c', '#fed7aa'],
};

function hash(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function arenaArt(name, side) {
  const pal = PALETTES[name] || PALETTES['Aurora Yard'];
  const seed = hash(name + side);
  const [bg, mid, accent, light] = pal;
  const ridges = [];
  for (let i = 0; i < 5; i++) {
    const y = 78 + ((seed >> (i * 3)) % 28);
    const x = 8 + i * 36 + ((seed >> i) % 10);
    ridges.push(`<polygon points="${x},${120} ${x + 28},${y} ${x + 56},${120}" fill="${i % 2 ? mid : accent}" opacity="${0.35 + (i % 3) * 0.12}"/>`);
  }
  const windows = [];
  for (let i = 0; i < 8; i++) {
    const x = 18 + ((seed >> i) % 140);
    const y = 28 + ((seed >> (i + 4)) % 40);
    windows.push(`<rect x="${x}" y="${y}" width="7" height="10" rx="1" fill="${light}" opacity="0.55"/>`);
  }
  const spike = side === 'attack'
    ? `<circle cx="168" cy="92" r="7" fill="${accent}"/><circle cx="168" cy="92" r="12" fill="none" stroke="${light}" stroke-width="1.5" opacity="0.7"/>`
    : `<rect x="158" y="84" width="18" height="18" rx="3" fill="none" stroke="${light}" stroke-width="2"/>`;
  return `<svg class="arena-art" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true">
    <defs>
      <linearGradient id="g-${seed}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${mid}"/>
        <stop offset="1" stop-color="${bg}"/>
      </linearGradient>
    </defs>
    <rect width="200" height="120" fill="url(#g-${seed})"/>
    <circle cx="${40 + (seed % 40)}" cy="22" r="10" fill="${light}" opacity="0.35"/>
    ${ridges.join('')}
    <rect x="0" y="108" width="200" height="12" fill="${bg}"/>
    ${windows.join('')}
    ${spike}
  </svg>`;
}

export function brandMark() {
  return `<svg class="mark" viewBox="0 0 48 48" aria-hidden="true">
    <rect x="2" y="2" width="44" height="44" rx="12" fill="#082033" stroke="#3ec6ff" stroke-width="2"/>
    <circle cx="24" cy="24" r="11" fill="none" stroke="#7ee0d6" stroke-width="2"/>
    <circle cx="24" cy="24" r="3.5" fill="#f4c56d"/>
    <path d="M24 8v6M24 34v6M8 24h6M34 24h6" stroke="#3ec6ff" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}
