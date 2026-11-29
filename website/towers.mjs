// Draws the home page "towers" from src/data/activity.json.
// One tower per project per month; height grows with the square root of
// that month's commit count (so one huge month doesn't flatten the rest).
// A nod to the PS2 boot screen, whose towers grow with your memory card saves.
// Output is a plain inline SVG: no JavaScript, no images.

const A = 22;        // half the width of one floor tile
const B = 11;        // half the height of one floor tile (2:1 isometric)
const INSET = 0.48;  // tower footprint as a share of its tile
const H_MAX = 190;   // height of the tallest tower

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const r1 = (n) => Math.round(n * 10) / 10;
const pts = (list) => list.map(([x, y]) => `${r1(x)},${r1(y)}`).join(" ");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function monthLabel(ym) {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

// Small deterministic random numbers, so every build draws the same dust.
function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function renderTowers(data) {
  const projects = data.projects;
  const months = data.months;
  const cols = months.length;
  const rows = projects.length;
  const max = Math.max(1, ...projects.flatMap((p) => p.counts));

  // tile (i = month, j = project) has its top corner at (x, y)
  const at = (i, j) => [(i - j) * A, (i + j) * B];

  // view box: floor extents plus room above for the tallest tower and the labels
  const minX = -rows * A - 120, maxX = cols * A + A + 10;
  let top = 0; // highest point any tower reaches, found below
  const maxY = (cols + rows) * B + 30;

  const floor = [];
  const towers = [];
  const cells = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) cells.push([i, j]);
  cells.sort((p, q) => (p[0] + p[1]) - (q[0] + q[1]) || p[1] - q[1]);

  for (const [i, j] of cells) {
    const [x, y] = at(i, j);
    const cx = x, cy = y + B; // tile centre
    floor.push(`<polygon class="tw-floor" points="${pts([[x, y], [x + A, y + B], [x, y + 2 * B], [x - A, y + B]])}"/>`);
    const n = projects[j].counts[i];
    if (!n) continue;
    const h = Math.max(6, (Math.sqrt(n) / Math.sqrt(max)) * H_MAX);
    const a = A * INSET, b = B * INSET;
    top = Math.min(top, cy - b - h);
    const T = [cx, cy - b - h], Rt = [cx + a, cy - h], Bt = [cx, cy + b - h], L = [cx - a, cy - h];
    const Rb = [cx + a, cy], Bb = [cx, cy + b], Lb = [cx - a, cy];
    const label = `${projects[j].name}, ${monthLabel(months[i])}: ${n.toLocaleString("en-US")} commit${n === 1 ? "" : "s"}`;
    towers.push(
      `<g class="tw" style="--d:${(i + j) * 45}ms;--g:${((i * 7 + j * 13) % 23) * 0.25}s"><title>${esc(label)}</title>` +
      `<polygon class="tw-l" points="${pts([L, Bt, Bb, Lb])}"/>` +
      `<polygon class="tw-r" points="${pts([Bt, Rt, Rb, Bb])}"/>` +
      `<polygon class="tw-t" points="${pts([T, Rt, Bt, L])}"/></g>`
    );
  }

  // project names along the back-left edge of the floor
  const names = projects.map((p, j) => {
    const [x, y] = at(0, j);
    return `<text class="tw-name" x="${r1(x - A - 8)}" y="${r1(y + B + 4)}" text-anchor="end">${esc(p.name)}</text>`;
  });

  // first and last month along the front edge
  const [fx, fy] = at(0, rows);
  const [lx, ly] = at(cols - 1, rows);
  const ends = [
    `<text class="tw-month" x="${r1(fx - 4)}" y="${r1(fy + B + 14)}" text-anchor="end">${esc(monthLabel(months[0]))}</text>`,
    `<text class="tw-month" x="${r1(lx + 4)}" y="${r1(ly + B + 14)}">${esc(monthLabel(months[cols - 1]))}</text>`,
  ];

  const minY = Math.round(top) - 24;
  const W = maxX - minX, H = maxY - minY;

  // a little floating dust of light
  const rnd = seeded(2);
  const dust = [];
  for (let k = 0; k < 46; k++) {
    const x = minX + 30 + rnd() * (W - 60), y = minY + rnd() * (H * 0.8);
    dust.push(`<circle class="tw-dust" cx="${r1(x)}" cy="${r1(y)}" r="${r1(0.5 + rnd() * 1.1)}" style="--g:${r1(rnd() * 8)}s;opacity:${r1(0.15 + rnd() * 0.45)}"/>`);
  }

  const total = projects.reduce((s, p) => s + p.counts.reduce((a, b) => a + b, 0), 0);
  const summary = `A field of glowing towers, one per project per month from ${monthLabel(months[0])} to ${monthLabel(months[cols - 1])}, ${total.toLocaleString("en-US")} commits in all. ` +
    projects.map((p) => `${p.name}: ${p.counts.reduce((a, b) => a + b, 0).toLocaleString("en-US")}`).join(", ") + ".";

  return `<svg class="towers-svg" viewBox="${r1(minX)} ${r1(minY)} ${r1(W)} ${r1(H)}" role="img" aria-labelledby="towers-title">
<title id="towers-title">${esc(summary)}</title>
<defs>
<linearGradient id="tw-left" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe8ff" stop-opacity="0.78"/><stop offset="0.55" stop-color="#7d9cf0" stop-opacity="0.32"/><stop offset="1" stop-color="#3d5fd6" stop-opacity="0.03"/></linearGradient>
<linearGradient id="tw-right" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9bdf8" stop-opacity="0.66"/><stop offset="0.55" stop-color="#4f6fd8" stop-opacity="0.24"/><stop offset="1" stop-color="#22399a" stop-opacity="0.02"/></linearGradient>
<filter id="tw-bloom" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceGraphic" stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<g class="tw-dusts">${dust.join("")}</g>
<g class="tw-floors">${floor.join("")}</g>
<g class="tw-towers" filter="url(#tw-bloom)">${towers.join("")}</g>
<g class="tw-labels" aria-hidden="true">${names.join("")}${ends.join("")}</g>
</svg>`;
}
