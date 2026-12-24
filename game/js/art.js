// Mistbound Isles 《雾海群岛》 — all artwork, drawn in code on canvas.
// No image assets, no libraries: water, islands, bridges, villages,
// characters, HUD, minimap and overlays are painted from logic.js data.

import {
  WORLD, ISLANDS, LINKS, CRYSTALS, NPCS, BRAZIERS, HOUSES, WINDMILL,
  LIGHTHOUSE, CRYSTAL_TOTAL, questsDone, computeScore, npcMarker, dist,
} from './logic.js';

export const HEAD_FONT = "Georgia, 'Noto Serif CJK SC', serif";
export const BODY_FONT = "'Segoe UI', system-ui, 'Noto Sans CJK SC', sans-serif";
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
// Deterministic pseudo-random from a seed, for stable sparkles and stars.
const prand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

/** 0 at noon, 1 in deep night — drives tints, stars and lamp glow. */
export function darknessAt(clockMinutes) {
  const h = clockMinutes / 60;
  const stops = [[0, 1], [5, 1], [6.5, 0.45], [8, 0], [16.5, 0], [18, 0.3], [19.5, 0.75], [20.5, 1], [24, 1]];
  for (let i = 1; i < stops.length; i++) {
    if (h <= stops[i][0]) {
      const [h0, d0] = stops[i - 1], [h1, d1] = stops[i];
      return lerp(d0, d1, (h - h0) / (h1 - h0));
    }
  }
  return 1;
}

export function phaseLabel(clockMinutes) {
  const h = clockMinutes / 60;
  if (h < 5.5) return 'Night';
  if (h < 8) return 'Dawn';
  if (h < 16.5) return 'Daytime';
  if (h < 18.6) return 'Golden hour';
  if (h < 20) return 'Dusk';
  return 'Night';
}

export const formatClock = (mins) =>
  `${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(Math.floor(mins % 60)).padStart(2, '0')}`;
export const formatTime = (secs) =>
  `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;

// ------------------------------------------------------------------ water
function drawWater(ctx, cam, view, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, view.h);
  grad.addColorStop(0, '#1b7f9e');
  grad.addColorStop(0.55, '#146b8c');
  grad.addColorStop(1, '#0d5273');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.w, view.h);

  // Drifting wave sparkles on a jittered world grid, culled to the view.
  ctx.save();
  applyCamera(ctx, cam, view);
  const x0 = cam.x - view.w / cam.zoom / 2 - 60, x1 = cam.x + view.w / cam.zoom / 2 + 60;
  const y0 = cam.y - view.h / cam.zoom / 2 - 60, y1 = cam.y + view.h / cam.zoom / 2 + 60;
  ctx.lineCap = 'round';
  for (let gx = Math.floor(x0 / 90); gx * 90 < x1; gx++) {
    for (let gy = Math.floor(y0 / 90); gy * 90 < y1; gy++) {
      const seed = gx * 73 + gy * 149;
      const x = gx * 90 + prand(seed) * 60 + Math.sin(time * 0.7 + seed) * 7;
      const y = gy * 90 + prand(seed + 9) * 60;
      const a = 0.1 + 0.16 * (0.5 + 0.5 * Math.sin(time * 1.6 + seed * 1.7));
      ctx.strokeStyle = `rgba(190,235,250,${a.toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 13, y);
      ctx.quadraticCurveTo(x, y - 6, x + 13, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function applyCamera(ctx, cam, view) {
  ctx.setTransform(cam.zoom, 0, 0, cam.zoom, view.w / 2 - cam.x * cam.zoom, view.h / 2 - cam.y * cam.zoom);
}
export const toScreen = (cam, view, x, y) => ({
  x: view.w / 2 + (x - cam.x) * cam.zoom,
  y: view.h / 2 + (y - cam.y) * cam.zoom,
});

// ------------------------------------------------------------------ links
function drawLink(ctx, link, time) {
  const { x1, y1, x2, y2, w } = link;
  ctx.lineCap = 'round';
  if (link.kind === 'shallows') {
    ctx.strokeStyle = 'rgba(247,227,174,0.85)';
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,214,0.9)';
    ctx.lineWidth = w * 0.62;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    // Foam lapping the sandbar edges.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    const n = 26;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = lerp(x1, x2, t), y = lerp(y1, y2, t);
      const side = i % 2 ? 1 : -1;
      const ang = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2;
      const off = w * (0.42 + 0.1 * Math.sin(time * 2 + i * 1.3));
      ellipse(ctx, x + Math.cos(ang) * off * side, y + Math.sin(ang) * off * side, 13, 5);
      ctx.fill();
    }
    return;
  }
  if (link.kind === 'causeway') {
    ctx.strokeStyle = '#a89a7d';
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = '#c9bb9c';
    ctx.lineWidth = w * 0.78;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.fillStyle = 'rgba(120,105,80,0.55)';
    const len = dist(x1, y1, x2, y2), n = Math.floor(len / 44);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      ellipse(ctx, lerp(x1, x2, t) + (prand(i * 3 + x1) - 0.5) * w * 0.5,
        lerp(y1, y2, t) + (prand(i * 7 + y1) - 0.5) * w * 0.5, 9, 6);
      ctx.fill();
    }
    return;
  }
  // Wooden bridge: shadow, deck, planks, rails, posts.
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const px = Math.cos(ang + Math.PI / 2), py = Math.sin(ang + Math.PI / 2);
  ctx.strokeStyle = 'rgba(6,40,60,0.35)';
  ctx.lineWidth = w * 0.9;
  ctx.beginPath(); ctx.moveTo(x1, y1 + 16); ctx.lineTo(x2, y2 + 16); ctx.stroke();
  ctx.strokeStyle = '#9c6b3d';
  ctx.lineWidth = w * 0.82;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = 'rgba(70,44,20,0.65)';
  ctx.lineWidth = 3;
  const len = dist(x1, y1, x2, y2), n = Math.floor(len / 30);
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = lerp(x1, x2, t), y = lerp(y1, y2, t);
    ctx.beginPath();
    ctx.moveTo(x - px * w * 0.4, y - py * w * 0.4);
    ctx.lineTo(x + px * w * 0.4, y + py * w * 0.4);
    ctx.stroke();
  }
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#6e4a26';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x1 + px * w * 0.42 * side, y1 + py * w * 0.42 * side - 8);
    ctx.lineTo(x2 + px * w * 0.42 * side, y2 + py * w * 0.42 * side - 8);
    ctx.stroke();
    ctx.fillStyle = '#7d552c';
    for (let i = 0; i <= n; i += 2) {
      const t = i / n;
      ctx.fillRect(lerp(x1, x2, t) + px * w * 0.42 * side - 4, lerp(y1, y2, t) + py * w * 0.42 * side - 16, 8, 18);
    }
  }
}

// ----------------------------------------------------------------- island
function drawIsland(ctx, isle, time) {
  // Animated foam ring.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 7;
  ctx.setLineDash([46, 30]);
  ctx.lineDashOffset = -time * 26;
  ellipse(ctx, isle.x, isle.y + 8, isle.rx * 1.045, isle.ry * 1.06);
  ctx.stroke();
  ctx.restore();
  // Sand rim, then grass with a soft cliff shadow on the south shore.
  ctx.fillStyle = isle.sand;
  ellipse(ctx, isle.x, isle.y, isle.rx, isle.ry); ctx.fill();
  ctx.fillStyle = 'rgba(120,90,40,0.25)';
  ellipse(ctx, isle.x, isle.y + 14, isle.rx * 0.95, isle.ry * 0.93); ctx.fill();
  const grad = ctx.createRadialGradient(isle.x - isle.rx * 0.3, isle.y - isle.ry * 0.4, 60, isle.x, isle.y, isle.rx);
  grad.addColorStop(0, isle.grass);
  grad.addColorStop(1, isle.grassDark);
  ctx.fillStyle = grad;
  ellipse(ctx, isle.x, isle.y - 6, isle.rx * 0.94, isle.ry * 0.91); ctx.fill();
  // Meadow patches.
  for (let i = 0; i < 7; i++) {
    const a = prand(isle.x + i * 13) * Math.PI * 2;
    const r = 0.25 + prand(isle.y + i * 29) * 0.55;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,220,0.10)' : 'rgba(20,80,30,0.12)';
    ellipse(ctx, isle.x + Math.cos(a) * isle.rx * r, isle.y + Math.sin(a) * isle.ry * r,
      60 + prand(i + isle.x) * 90, 34 + prand(i + isle.y) * 46);
    ctx.fill();
  }
}

// Sandy footpaths from each island heart to its bridges and doorsteps.
function drawPaths(ctx) {
  ctx.strokeStyle = 'rgba(240,214,150,0.65)';
  ctx.lineCap = 'round';
  const path = (x1, y1, x2, y2, w = 30) => {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2 + (prand(x1 + y2) - 0.5) * 70, (y1 + y2) / 2 + (prand(y1 + x2) - 0.5) * 70, x2, y2);
    ctx.stroke();
  };
  for (const isle of ISLANDS) {
    for (const link of LINKS) {
      for (const [lx, ly] of [[link.x1, link.y1], [link.x2, link.y2]]) {
        if (dist(lx, ly, isle.x, isle.y) < isle.rx) path(isle.x, isle.y, lx, ly);
      }
    }
  }
  path(620, 1200, 560, 1150); path(620, 1200, 430, 1335); path(620, 1200, 730, 1115);
  path(620, 1200, 620, 1405); path(1850, 1420, 1815, 1345); path(1850, 1420, 1905, 1290);
  path(2790, 1020, 2790, 965, 34);
}

// ------------------------------------------------------------------ decor
function drawDecor(ctx, d, time) {
  const { x, y, s } = d;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (d.kind === 'pine') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ellipse(ctx, 4, 4, 20, 7); ctx.fill();
    ctx.fillStyle = '#6e4a26'; ctx.fillRect(-4, -14, 8, 16);
    const greens = ['#1d5c38', '#25734a', '#2f8a57'];
    greens.forEach((g, i) => {
      ctx.fillStyle = g;
      const w = 46 - i * 11, top = -78 + i * 24;
      ctx.beginPath();
      ctx.moveTo(0, top); ctx.lineTo(-w / 2, top + 40); ctx.lineTo(w / 2, top + 40);
      ctx.closePath(); ctx.fill();
    });
  } else if (d.kind === 'tree') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ellipse(ctx, 5, 4, 22, 8); ctx.fill();
    ctx.fillStyle = '#7d552c'; ctx.fillRect(-4, -20, 8, 22);
    ctx.fillStyle = '#3e8e4f';
    ellipse(ctx, 0, -44, 30, 27); ctx.fill();
    ctx.fillStyle = '#4fae62';
    ellipse(ctx, -13, -56, 20, 17); ctx.fill();
    ellipse(ctx, 14, -58, 18, 15); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,180,0.5)';
    ellipse(ctx, -9, -62, 9, 6); ctx.fill();
    if (d.seed > 0.55) { // fruit dots
      ctx.fillStyle = '#e4572e';
      for (let i = 0; i < 5; i++) { ellipse(ctx, (prand(d.seed * 99 + i) - 0.5) * 44, -58 + prand(i + d.seed) * 30, 3.4, 3.4); ctx.fill(); }
    }
  } else if (d.kind === 'rock') {
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ellipse(ctx, 3, 4, 18, 6); ctx.fill();
    ctx.fillStyle = '#8d99a6';
    ctx.beginPath();
    ctx.moveTo(-17, 2); ctx.lineTo(-10, -14); ctx.lineTo(4, -19); ctx.lineTo(17, -6); ctx.lineTo(15, 3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#aeb9c4';
    ctx.beginPath();
    ctx.moveTo(-10, -14); ctx.lineTo(4, -19); ctx.lineTo(8, -8); ctx.lineTo(-4, -6);
    ctx.closePath(); ctx.fill();
  } else if (d.kind === 'flower') {
    const cols = ['#ff8fab', '#ffd166', '#ffffff', '#c77dff'];
    for (let i = 0; i < 7; i++) {
      const fx = (prand(d.seed * 57 + i) - 0.5) * 44, fy = (prand(i * 3 + d.seed) - 0.5) * 22;
      ctx.strokeStyle = '#357a41'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fx, fy + 6); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.fillStyle = cols[i % cols.length];
      ellipse(ctx, fx, fy - 2, 4, 4); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ellipse(ctx, fx, fy - 2, 1.7, 1.7); ctx.fill();
    }
  } else if (d.kind === 'wheat') {
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (let i = -3; i <= 3; i++) {
      const sway = Math.sin(time * 1.8 + d.seed * 9 + i) * 3;
      ctx.beginPath();
      ctx.moveTo(i * 6, 4);
      ctx.quadraticCurveTo(i * 6 + sway, -16, i * 7 + sway * 1.6, -30);
      ctx.stroke();
      ctx.fillStyle = '#f2c14e';
      ellipse(ctx, i * 7 + sway * 1.6, -33, 3.6, 7); ctx.fill();
    }
  } else if (d.kind === 'shard') {
    ctx.fillStyle = 'rgba(0,0,0,0.15)'; ellipse(ctx, 3, 4, 18, 6); ctx.fill();
    const cols = ['#9b7ede', '#6fd3e7', '#c77dff'];
    [[-9, 26, -0.3], [2, 40, 0.08], [12, 22, 0.35]].forEach(([ox, h, tilt], i) => {
      ctx.save(); ctx.translate(ox, 2); ctx.rotate(tilt);
      ctx.fillStyle = cols[i % 3];
      ctx.beginPath();
      ctx.moveTo(0, -h); ctx.lineTo(7, -h * 0.35); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.lineTo(-7, -h * 0.35);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(3, -h * 0.4); ctx.lineTo(0, 0); ctx.lineTo(-3, -h * 0.4);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    });
  } else if (d.kind === 'mushroom') {
    ctx.fillStyle = '#f4ead5'; ctx.fillRect(-3, -8, 6, 9);
    ctx.fillStyle = '#c73e3a';
    ctx.beginPath(); ctx.arc(0, -8, 11, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ellipse(ctx, -4, -13, 2.2, 2.2); ctx.fill();
    ellipse(ctx, 4, -11, 1.8, 1.8); ctx.fill();
  } else if (d.kind === 'barrel') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ellipse(ctx, 3, 3, 14, 5); ctx.fill();
    ctx.fillStyle = '#9c6b3d'; roundRect(ctx, -11, -24, 22, 26, 6); ctx.fill();
    ctx.fillStyle = '#6e4a26';
    ctx.fillRect(-11, -19, 22, 4); ctx.fillRect(-11, -7, 22, 4);
    ctx.fillStyle = '#b98a52'; ellipse(ctx, 0, -24, 11, 4); ctx.fill();
  }
  ctx.restore();
}

// -------------------------------------------------------------- buildings
function drawHouse(ctx, h, time, darkness) {
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ellipse(ctx, 6, 30, 46, 13); ctx.fill();
  ctx.fillStyle = '#fdf3dd'; roundRect(ctx, -34, -16, 68, 46, 5); ctx.fill();
  ctx.fillStyle = 'rgba(160,120,70,0.35)'; ctx.fillRect(-34, 18, 68, 12);
  // Roof with ridge shading.
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(-44, -14); ctx.lineTo(0, -52); ctx.lineTo(44, -14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.moveTo(0, -52); ctx.lineTo(44, -14); ctx.lineTo(0, -14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8d99a6'; ctx.fillRect(18, -52, 10, 20); // chimney
  for (let i = 0; i < 3; i++) { // smoke puffs
    const ph = (time * 0.35 + i / 3 + h.x * 0.001) % 1;
    ctx.fillStyle = `rgba(255,255,255,${(0.5 * (1 - ph)).toFixed(3)})`;
    ellipse(ctx, 23 + ph * 16, -58 - ph * 34, 5 + ph * 8, 4 + ph * 6); ctx.fill();
  }
  ctx.fillStyle = '#6e4a26'; roundRect(ctx, -8, 2, 16, 28, 7); ctx.fill(); // door
  ctx.fillStyle = '#ffd166'; ellipse(ctx, 4, 16, 2.2, 2.2); ctx.fill();
  for (const wx of [-24, 16]) { // windows, glowing as dusk falls
    if (darkness > 0.15) {
      const g = ctx.createRadialGradient(wx + 6, 4, 2, wx + 6, 4, 30);
      g.addColorStop(0, `rgba(255,205,100,${0.5 * darkness})`);
      g.addColorStop(1, 'rgba(255,205,100,0)');
      ctx.fillStyle = g; ellipse(ctx, wx + 6, 4, 30, 30); ctx.fill();
    }
    ctx.fillStyle = darkness > 0.15 ? '#ffd97a' : '#bfe6f2';
    roundRect(ctx, wx, -4, 13, 15, 3); ctx.fill();
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 2;
    ctx.strokeRect(wx, -4, 13, 15);
    ctx.beginPath(); ctx.moveTo(wx + 6.5, -4); ctx.lineTo(wx + 6.5, 11); ctx.stroke();
  }
  ctx.restore();
}

function drawWindmill(ctx, time) {
  const { x, y } = WINDMILL;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ellipse(ctx, 8, 66, 52, 14); ctx.fill();
  const grad = ctx.createLinearGradient(-34, 0, 34, 0);
  grad.addColorStop(0, '#e8dcc0'); grad.addColorStop(1, '#c9b992');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-36, 64); ctx.lineTo(-22, -58); ctx.lineTo(22, -58); ctx.lineTo(36, 64);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(140,115,75,0.5)';
  for (let i = 0; i < 4; i++) ctx.fillRect(-32 + i * 2, 34 - i * 26, 64 - i * 4, 4);
  ctx.fillStyle = '#c73e3a'; // cap
  ctx.beginPath();
  ctx.moveTo(-30, -56); ctx.lineTo(0, -96); ctx.lineTo(30, -56); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6e4a26'; roundRect(ctx, -9, 30, 18, 34, 8); ctx.fill();
  ctx.fillStyle = '#ffd97a'; roundRect(ctx, -7, -34, 14, 16, 3); ctx.fill();
  ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 2; ctx.strokeRect(-7, -34, 14, 16);
  // Four lattice sails, turning in the sea breeze.
  ctx.save();
  ctx.translate(0, -62);
  ctx.rotate(time * 0.55);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = '#7d552c'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -96); ctx.stroke();
    ctx.fillStyle = 'rgba(253,243,221,0.92)';
    ctx.beginPath();
    ctx.moveTo(3, -92); ctx.lineTo(30, -84); ctx.lineTo(30, -38); ctx.lineTo(3, -30);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(125,85,44,0.7)'; ctx.lineWidth = 2.4; ctx.stroke();
  }
  ctx.fillStyle = '#6e4a26'; ellipse(ctx, 0, 0, 10, 10); ctx.fill();
  ctx.fillStyle = '#ffd166'; ellipse(ctx, 0, 0, 4.5, 4.5); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawLighthouse(ctx, s, time, darkness) {
  const { x, y } = LIGHTHOUSE;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ellipse(ctx, 10, 118, 62, 16); ctx.fill();
  // Tapered striped tower.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-40, 116); ctx.lineTo(-24, -88); ctx.lineTo(24, -88); ctx.lineTo(40, 116);
  ctx.closePath(); ctx.clip();
  ctx.fillStyle = '#fdf6e9'; ctx.fillRect(-44, -92, 88, 212);
  ctx.fillStyle = '#c73e3a';
  for (const [yy, hh] of [[-88, 42], [-4, 46], [80, 40]]) ctx.fillRect(-44, yy, 88, hh);
  const shade = ctx.createLinearGradient(-40, 0, 40, 0);
  shade.addColorStop(0, 'rgba(255,255,255,0.20)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = shade; ctx.fillRect(-44, -92, 88, 212);
  ctx.restore();
  ctx.strokeStyle = 'rgba(90,40,35,0.5)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-40, 116); ctx.lineTo(-24, -88); ctx.lineTo(24, -88); ctx.lineTo(40, 116);
  ctx.stroke();
  // Windows up the tower + door.
  ctx.fillStyle = darkness > 0.15 || s.lighthouseLit ? '#ffd97a' : '#33475b';
  roundRect(ctx, -6, -58, 12, 16, 5); ctx.fill();
  roundRect(ctx, -6, 22, 12, 16, 5); ctx.fill();
  ctx.fillStyle = '#5b3413'; roundRect(ctx, -11, 76, 22, 40, 9); ctx.fill();
  ctx.fillStyle = '#ffd166'; ellipse(ctx, 6, 97, 2.6, 2.6); ctx.fill();
  // Gallery and lamp room.
  ctx.fillStyle = '#33475b'; roundRect(ctx, -34, -100, 68, 13, 4); ctx.fill();
  ctx.strokeStyle = '#33475b'; ctx.lineWidth = 3;
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 10, -100); ctx.lineTo(i * 10, -116); ctx.stroke(); }
  const lampGlow = s.lighthouseLit ? 1 : 0.25 + darkness * 0.3;
  const g = ctx.createRadialGradient(0, -128, 2, 0, -128, s.lighthouseLit ? 150 : 60);
  g.addColorStop(0, `rgba(255,220,120,${0.75 * lampGlow})`);
  g.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = g; ellipse(ctx, 0, -128, s.lighthouseLit ? 150 : 60, s.lighthouseLit ? 150 : 60); ctx.fill();
  ctx.fillStyle = s.lighthouseLit ? '#ffe9a3' : '#9fb6c4';
  roundRect(ctx, -17, -146, 34, 34, 4); ctx.fill();
  ctx.strokeStyle = '#33475b'; ctx.lineWidth = 3.4; ctx.strokeRect(-17, -146, 34, 34);
  ctx.beginPath(); ctx.moveTo(0, -146); ctx.lineTo(0, -112); ctx.stroke();
  ctx.fillStyle = '#c73e3a';
  ctx.beginPath();
  ctx.moveTo(-26, -146); ctx.lineTo(0, -178); ctx.lineTo(26, -146); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166'; ellipse(ctx, 0, -180, 5, 5); ctx.fill();
  ctx.restore();

  // Sweeping beams once relit (additive, over the dusk).
  if (s.lighthouseLit) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const off of [0, Math.PI]) {
      const a = time * 0.45 + off;
      const bx = x + Math.cos(a) * 780, by = y - 128 + Math.sin(a) * 300;
      const grad = ctx.createLinearGradient(x, y - 128, bx, by);
      grad.addColorStop(0, 'rgba(255,230,150,0.68)');
      grad.addColorStop(1, 'rgba(255,230,150,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, y - 128);
      ctx.lineTo(bx + Math.cos(a + Math.PI / 2) * 90, by + Math.sin(a + Math.PI / 2) * 90);
      ctx.lineTo(bx - Math.cos(a + Math.PI / 2) * 90, by - Math.sin(a + Math.PI / 2) * 90);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawDockAndBoats(ctx, time) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(6,40,60,0.3)'; ctx.lineWidth = 40;
  ctx.beginPath(); ctx.moveTo(408, 1372); ctx.lineTo(292, 1478); ctx.stroke();
  ctx.strokeStyle = '#9c6b3d'; ctx.lineWidth = 36;
  ctx.beginPath(); ctx.moveTo(400, 1360); ctx.lineTo(284, 1466); ctx.stroke();
  ctx.strokeStyle = 'rgba(70,44,20,0.6)'; ctx.lineWidth = 3;
  for (let i = 0; i <= 6; i++) {
    const t = i / 6, x = lerp(400, 284, t), y = lerp(1360, 1466, t);
    ctx.beginPath(); ctx.moveTo(x - 15, y - 13); ctx.lineTo(x + 15, y + 13); ctx.stroke();
    ctx.fillStyle = '#6e4a26';
    ellipse(ctx, x - 17, y + 12, 5, 8); ctx.fill();
    ellipse(ctx, x + 17, y - 12, 5, 8); ctx.fill();
  }
  const boat = (bx, by, hull, sail, ph) => {
    const bob = Math.sin(time * 1.7 + ph) * 4;
    ctx.save(); ctx.translate(bx, by + bob); ctx.rotate(Math.sin(time * 1.3 + ph) * 0.04);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ellipse(ctx, 0, 16, 44, 8); ctx.fill();
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(-42, -4); ctx.lineTo(42, -4); ctx.lineTo(30, 15); ctx.lineTo(-30, 15);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(-42, -9, 84, 6);
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, -66); ctx.stroke();
    ctx.fillStyle = sail;
    ctx.beginPath();
    ctx.moveTo(3, -64); ctx.quadraticCurveTo(34, -38, 3, -10); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-3, -58); ctx.quadraticCurveTo(-26, -36, -3, -12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.moveTo(0, -66); ctx.lineTo(17, -60); ctx.lineTo(0, -54); ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  boat(238, 1428, '#2e86ab', '#fdf6e9', 0);
  boat(330, 1548, '#c73e3a', '#ffe9a3', 2.1);
  ctx.restore();
}

function drawBrazier(ctx, b, lit, time, darkness) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ellipse(ctx, 3, 12, 22, 7); ctx.fill();
  ctx.strokeStyle = '#4a4a52'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const dx of [-13, 0, 13]) { ctx.beginPath(); ctx.moveTo(dx * 0.5, -6); ctx.lineTo(dx, 12); ctx.stroke(); }
  ctx.fillStyle = '#5d5d68';
  ctx.beginPath();
  ctx.moveTo(-22, -16); ctx.quadraticCurveTo(0, 2, 22, -16); ctx.quadraticCurveTo(0, -8, -22, -16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3c3c44'; ellipse(ctx, 0, -16, 22, 6); ctx.fill();
  if (lit) {
    const flick = Math.sin(time * 11 + b.x) * 3 + Math.sin(time * 23 + b.y) * 2;
    const glow = ctx.createRadialGradient(0, -30, 2, 0, -30, 86);
    glow.addColorStop(0, `rgba(255,170,60,${0.5 + darkness * 0.3})`);
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow; ellipse(ctx, 0, -30, 86, 86); ctx.fill();
    const flame = (w, h, col, sway) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(-w, -16);
      ctx.quadraticCurveTo(-w * 0.7, -16 - h * 0.55, sway, -16 - h);
      ctx.quadraticCurveTo(w * 0.7, -16 - h * 0.55, w, -16);
      ctx.quadraticCurveTo(0, -10, -w, -16);
      ctx.fill();
    };
    flame(15, 44 + flick, '#e4572e', flick);
    flame(10, 34 + flick, '#f59e0b', flick * 0.7);
    flame(5.5, 22 + flick * 0.6, '#ffe9a3', flick * 0.4);
    ctx.fillStyle = 'rgba(255,200,90,0.9)';
    for (let i = 0; i < 4; i++) {
      const ph = (time * 0.9 + prand(b.x + i * 7)) % 1;
      ellipse(ctx, Math.sin(ph * 9 + i) * 9, -34 - ph * 42, 2.2, 2.2); ctx.fill();
    }
  } else {
    ctx.fillStyle = '#2c2c32';
    ellipse(ctx, -7, -17, 6, 3.4); ctx.fill();
    ellipse(ctx, 6, -16, 7, 3.6); ctx.fill();
    ellipse(ctx, 0, -19, 5, 3); ctx.fill();
  }
  ctx.restore();
}

function drawCrystal(ctx, c, time, taken) {
  if (taken) return;
  const bob = Math.sin(time * 2.2 + c.x * 0.01) * 6;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ellipse(ctx, 0, 16, 17, 6); ctx.fill();
  const pillar = ctx.createLinearGradient(0, -120, 0, 0);
  pillar.addColorStop(0, 'rgba(120,230,255,0)');
  pillar.addColorStop(1, 'rgba(120,230,255,0.20)');
  ctx.fillStyle = pillar;
  ctx.fillRect(-7, -120 + bob, 14, 120);
  const glow = ctx.createRadialGradient(0, -26 + bob, 2, 0, -26 + bob, 58);
  glow.addColorStop(0, 'rgba(110,225,255,0.65)');
  glow.addColorStop(1, 'rgba(110,225,255,0)');
  ctx.fillStyle = glow; ellipse(ctx, 0, -26 + bob, 58, 58); ctx.fill();
  ctx.translate(0, -26 + bob);
  const squash = 0.82 + 0.18 * Math.cos(time * 2.6 + c.y * 0.01); // slow spin
  ctx.scale(squash, 1);
  const grad = ctx.createLinearGradient(0, -30, 0, 30);
  grad.addColorStop(0, '#c9f6ff'); grad.addColorStop(0.5, '#4fd8f2'); grad.addColorStop(1, '#1b8fc4');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -32); ctx.lineTo(17, -6); ctx.lineTo(9, 30); ctx.lineTo(-9, 30); ctx.lineTo(-17, -6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, -32); ctx.lineTo(8, -6); ctx.lineTo(0, 30); ctx.lineTo(-8, -6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(230,255,255,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -32); ctx.lineTo(17, -6); ctx.lineTo(9, 30); ctx.lineTo(-9, 30); ctx.lineTo(-17, -6);
  ctx.closePath(); ctx.stroke();
  ctx.restore();
  // Sparkle cross.
  const tw = 0.5 + 0.5 * Math.sin(time * 3.4 + c.x);
  ctx.save();
  ctx.translate(c.x + 20, c.y - 52 + bob);
  ctx.strokeStyle = `rgba(255,255,255,${0.35 + tw * 0.6})`;
  ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  const r = 6 + tw * 6;
  ctx.beginPath();
  ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r);
  ctx.stroke();
  ctx.restore();
}

// -------------------------------------------------------------- characters
function drawPerson(ctx, x, y, opts) {
  const { color, hair, dir = 1, walkPhase = 0, moving = false, scale = 1, player = false, parcel = false } = opts;
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 3.4 : Math.sin(walkPhase * 0.4) * 0.8;
  const swing = moving ? Math.sin(walkPhase) * 7 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * dir, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ellipse(ctx, 0, 3, 17, 6); ctx.fill();
  ctx.translate(0, -bob);
  // Legs + boots.
  ctx.fillStyle = '#3c4a5a';
  roundRect(ctx, -9 + swing * 0.7, -16, 7.5, 15, 3); ctx.fill();
  roundRect(ctx, 2 - swing * 0.7, -16, 7.5, 15, 3); ctx.fill();
  ctx.fillStyle = '#5b3413';
  roundRect(ctx, -10 + swing * 0.7, -3.5, 10, 5, 2); ctx.fill();
  roundRect(ctx, 1 - swing * 0.7, -3.5, 10, 5, 2); ctx.fill();
  if (parcel) { // sailcloth parcel strapped on the back
    ctx.fillStyle = '#d9b878'; roundRect(ctx, -17, -44, 13, 20, 3); ctx.fill();
    ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-17, -34); ctx.lineTo(-4, -34); ctx.stroke();
  }
  // Body / cloak.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-13, -14);
  ctx.quadraticCurveTo(-15, -40, -8, -46);
  ctx.lineTo(9, -46);
  ctx.quadraticCurveTo(15, -40, 13, -14);
  ctx.quadraticCurveTo(0, -9, -13, -14);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath();
  ctx.moveTo(-13, -14); ctx.quadraticCurveTo(-15, -40, -8, -46); ctx.lineTo(-2, -46);
  ctx.quadraticCurveTo(-6, -30, -5, -13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5b3413'; ctx.fillRect(-12, -24, 25, 5); // belt
  ctx.fillStyle = '#ffd166'; ctx.fillRect(1, -24, 6, 5);
  // Arms.
  ctx.strokeStyle = color; ctx.lineWidth = 7.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-11, -42); ctx.lineTo(-14 - swing * 0.55, -24); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12, -42); ctx.lineTo(15 + swing * 0.55, -24); ctx.stroke();
  ctx.fillStyle = '#f2c094';
  ellipse(ctx, -14 - swing * 0.55, -22, 4, 4); ctx.fill();
  ellipse(ctx, 15 + swing * 0.55, -22, 4, 4); ctx.fill();
  // Head.
  ctx.fillStyle = '#f2c094'; ellipse(ctx, 1, -57, 12.5, 13); ctx.fill();
  ctx.fillStyle = '#2b2b33';
  ellipse(ctx, 6, -57, 1.9, 2.6); ctx.fill();
  ellipse(ctx, -2, -57, 1.9, 2.6); ctx.fill();
  ctx.strokeStyle = '#b06a3b'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(2, -51, 4, 0.25, Math.PI - 0.7); ctx.stroke();
  ctx.fillStyle = 'rgba(244,130,110,0.55)';
  ellipse(ctx, 10, -52, 3.4, 2.4); ctx.fill();
  if (player) {
    // Teal hood + cream scarf streaming behind.
    ctx.fillStyle = '#146b8c';
    ctx.beginPath();
    ctx.arc(0, -58, 15.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(-16, -44, -11, -42);
    ctx.quadraticCurveTo(-13, -56, -8, -62);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fdf3dd';
    const flutter = Math.sin(walkPhase * 1.4) * (moving ? 4 : 1.5);
    ctx.beginPath();
    ctx.moveTo(-8, -47);
    ctx.quadraticCurveTo(-24, -44 + flutter, -30, -34 + flutter);
    ctx.quadraticCurveTo(-18, -36, -9, -39);
    ctx.closePath(); ctx.fill();
    roundRect(ctx, -9, -49, 21, 7, 3.5); ctx.fill();
  } else {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(0, -60, 13.5, Math.PI * 0.92, Math.PI * 2.08);
    ctx.quadraticCurveTo(13, -52, 10, -50);
    ctx.quadraticCurveTo(0, -58, -11, -50);
    ctx.quadraticCurveTo(-13, -53, -13, -58);
    ctx.closePath(); ctx.fill();
    if (hair === '#e8e8e8') { // Old Fen's beard
      ctx.fillStyle = '#e8e8e8';
      ctx.beginPath();
      ctx.moveTo(-8, -52); ctx.quadraticCurveTo(0, -34, 9, -52);
      ctx.quadraticCurveTo(2, -47, -8, -52);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCat(ctx, s, time, scale) {
  const { x, y } = s.cat;
  const moving = s.cat.following && dist(x, y, s.player.x, s.player.y) > 56;
  const bob = moving ? Math.abs(Math.sin(time * 13)) * 3 : Math.sin(time * 2.4) * 0.7;
  const dir = s.player.x >= x ? 1 : -1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * (s.cat.following ? dir : 1), scale);
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ellipse(ctx, 0, 3, 15, 5); ctx.fill();
  ctx.translate(0, -bob);
  ctx.strokeStyle = '#e8912d'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -12);
  ctx.quadraticCurveTo(-26, -22, -22 + Math.sin(time * 5) * 4, -34);
  ctx.stroke();
  ctx.fillStyle = '#f5a83d'; ellipse(ctx, 0, -13, 17, 11); ctx.fill();
  ctx.strokeStyle = '#d97c1e'; ctx.lineWidth = 3;
  for (const ox of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(ox, -23); ctx.lineTo(ox, -15); ctx.stroke(); }
  ctx.fillStyle = '#f5a83d'; ellipse(ctx, 16, -20, 10, 9); ctx.fill();
  for (const ex of [9, 21]) { // ears
    ctx.beginPath();
    ctx.moveTo(ex - 4, -27); ctx.lineTo(ex, -36); ctx.lineTo(ex + 5, -27);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb3c1';
    ctx.beginPath();
    ctx.moveTo(ex - 1.6, -28.5); ctx.lineTo(ex + 0.4, -33); ctx.lineTo(ex + 2.8, -28.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f5a83d';
  }
  ctx.fillStyle = '#2b2b33';
  ellipse(ctx, 20, -21, 1.7, 2.3); ctx.fill();
  ellipse(ctx, 13, -21, 1.7, 2.3); ctx.fill();
  ctx.fillStyle = '#e56b8c'; ellipse(ctx, 17, -16.5, 2, 1.5); ctx.fill();
  ctx.fillStyle = '#fdf3dd'; ellipse(ctx, 8, -7, 8, 5); ctx.fill(); // chest
  ctx.fillStyle = '#e8912d';
  const step = moving ? Math.sin(time * 13) * 5 : 0;
  roundRect(ctx, -12 + step, -8, 6, 8, 2.5); ctx.fill();
  roundRect(ctx, 6 - step, -8, 6, 8, 2.5); ctx.fill();
  ctx.restore();
}

function drawLabel(ctx, x, y, text, fontPx, marker, time) {
  ctx.save();
  ctx.font = `700 ${fontPx}px ${BODY_FONT}`;
  const w = ctx.measureText(text).width + 18;
  ctx.fillStyle = 'rgba(10,32,44,0.72)';
  roundRect(ctx, x - w / 2, y - fontPx - 7, w, fontPx + 13, (fontPx + 13) / 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - fontPx / 2 + 0.5);
  if (marker) {
    const my = y - fontPx - 26 + Math.sin(time * 3.2) * 3.5;
    ctx.fillStyle = marker === '!' ? '#f5b301' : '#4fd8f2';
    ellipse(ctx, x, my, fontPx * 0.62, fontPx * 0.62); ctx.fill();
    ctx.strokeStyle = 'rgba(90,55,0,0.65)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#3a2a00';
    ctx.font = `900 ${fontPx * 0.95}px ${BODY_FONT}`;
    ctx.fillText(marker, x, my + 1);
  }
  ctx.restore();
}

// ------------------------------------------------------------------- world
export function drawWorld(ctx, s, decor, cam, view, time) {
  const darkness = darknessAt(s.clock);
  drawWater(ctx, cam, view, time);
  ctx.save();
  applyCamera(ctx, cam, view);
  for (const link of LINKS) drawLink(ctx, link, time);
  for (const isle of ISLANDS) drawIsland(ctx, isle, time);
  drawPaths(ctx);
  drawDockAndBoats(ctx, time);

  // Depth-sorted entities: decor, buildings, braziers, crystals, people.
  const charScale = clamp(0.66 / cam.zoom, 1, 1.75);
  const labelPx = clamp(16 / cam.zoom, 16, 34);
  const items = [];
  for (const d of decor) items.push({ y: d.y, draw: () => drawDecor(ctx, d, time) });
  for (const h of HOUSES) items.push({ y: h.y + 30, draw: () => drawHouse(ctx, h, time, darkness) });
  items.push({ y: WINDMILL.y + 64, draw: () => drawWindmill(ctx, time) });
  items.push({ y: LIGHTHOUSE.y + 116, draw: () => drawLighthouse(ctx, s, time, darkness) });
  BRAZIERS.forEach((b, i) => items.push({ y: b.y + 12, draw: () => drawBrazier(ctx, b, s.quests.braziers.lit[i], time, darkness) }));
  CRYSTALS.forEach((c, i) => items.push({ y: c.y + 14, draw: () => drawCrystal(ctx, c, time, s.crystals[i]) }));
  for (const npc of NPCS) {
    items.push({
      y: npc.y,
      draw: () => {
        drawPerson(ctx, npc.x, npc.y, {
          color: npc.color, hair: npc.hair, scale: charScale,
          walkPhase: time * 2 + npc.x, dir: npc.id === 'tomas' ? -1 : 1,
        });
        drawLabel(ctx, npc.x, npc.y - 78 * charScale, `${npc.name} ${npc.zh}`, labelPx, npcMarker(s, npc.id), time);
      },
    });
  }
  items.push({ y: s.cat.y, draw: () => drawCat(ctx, s, time, charScale) });
  items.push({
    y: s.player.y,
    draw: () => drawPerson(ctx, s.player.x, s.player.y, {
      color: '#1b8a7a', dir: s.player.dir, walkPhase: s.player.walkPhase,
      moving: s.player.moving, scale: charScale * 1.06, player: true,
      parcel: s.quests.parcel.stage === 1,
    }),
  });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();
  ctx.restore();

  drawLighting(ctx, s, view, time, darkness);
}

function drawLighting(ctx, s, view, time, darkness) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const h = s.clock / 60;
  // Golden-hour wash, then night blue, interpolated by the clock.
  const golden = clamp(1 - Math.abs(h - 17.6) / 1.7, 0, 1) * (h > 12 ? 1 : 0);
  const dawn = clamp(1 - Math.abs(h - 6.6) / 1.4, 0, 1);
  if (golden > 0.02) {
    const g = ctx.createLinearGradient(0, 0, view.w, view.h);
    g.addColorStop(0, `rgba(255,140,50,${0.20 * golden})`);
    g.addColorStop(0.6, `rgba(255,110,80,${0.10 * golden})`);
    g.addColorStop(1, `rgba(140,60,140,${0.12 * golden})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  if (dawn > 0.02) {
    ctx.fillStyle = `rgba(255,170,120,${0.14 * dawn})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  if (darkness > 0.02) {
    ctx.fillStyle = `rgba(8,16,52,${0.42 * darkness})`;
    ctx.fillRect(0, 0, view.w, view.h);
    // Stars fade in with the dark.
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 130; i++) {
      const x = prand(i * 3.1) * view.w, y = prand(i * 7.7) * view.h * 0.7;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.8 + i));
      ctx.globalAlpha = darkness * tw * 0.85;
      ellipse(ctx, x, y, 1.6, 1.6); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Vignette for depth.
  const v = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.42, view.w / 2, view.h / 2, view.h * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(4,18,30,0.34)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.restore();
}

// --------------------------------------------------------------------- HUD
function panel(ctx, x, y, w, h, r = 14) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,30,44,0.78)';
  roundRect(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(245,197,90,0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, r); ctx.stroke();
  ctx.restore();
}

function gemIcon(ctx, x, y, r) {
  const grad = ctx.createLinearGradient(x, y - r, x, y + r);
  grad.addColorStop(0, '#c9f6ff'); grad.addColorStop(1, '#1b8fc4');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.72, y - r * 0.2); ctx.lineTo(x + r * 0.4, y + r);
  ctx.lineTo(x - r * 0.4, y + r); ctx.lineTo(x - r * 0.72, y - r * 0.2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

const MAP_LABELS = {
  harbor: 'Harbor 渔港', pine: 'Pine 松林', cove: 'Cove 水晶湾',
  windmill: 'Windmill 风车山', lighthouse: 'Lighthouse 灯塔',
};

function drawMinimap(ctx, s, obj, x, y, w, time) {
  const headerH = 24, mapH = 178;
  panel(ctx, x, y, w, headerH + mapH + 8);
  ctx.save();
  ctx.fillStyle = '#f5c55a';
  ctx.font = `800 13px ${BODY_FONT}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('ARCHIPELAGO MAP · 群岛地图', x + 14, y + headerH / 2 + 1);
  const mx = x + 10, my = y + headerH + 2, mw = w - 20, mh = mapH;
  const sx = mw / WORLD.w, sy = mh / WORLD.h;
  const px = (wx) => mx + wx * sx, py = (wy) => my + wy * sy;
  const sea = ctx.createLinearGradient(mx, my, mx, my + mh);
  sea.addColorStop(0, '#1d84a6'); sea.addColorStop(1, '#0e5a7d');
  ctx.fillStyle = sea;
  roundRect(ctx, mx, my, mw, mh, 9); ctx.fill();
  ctx.save();
  roundRect(ctx, mx, my, mw, mh, 9); ctx.clip();
  ctx.strokeStyle = 'rgba(240,214,150,0.9)';
  ctx.lineCap = 'round';
  for (const link of LINKS) {
    ctx.lineWidth = Math.max(3, link.w * sx);
    ctx.beginPath(); ctx.moveTo(px(link.x1), py(link.y1)); ctx.lineTo(px(link.x2), py(link.y2)); ctx.stroke();
  }
  for (const isle of ISLANDS) {
    ctx.fillStyle = isle.sand;
    ellipse(ctx, px(isle.x), py(isle.y), isle.rx * sx, isle.ry * sy); ctx.fill();
    ctx.fillStyle = isle.grass;
    ellipse(ctx, px(isle.x), py(isle.y) - 1, isle.rx * sx * 0.92, isle.ry * sy * 0.9); ctx.fill();
  }
  // Uncollected crystals + villager markers.
  CRYSTALS.forEach((c, i) => { if (!s.crystals[i]) gemIcon(ctx, px(c.x), py(c.y), 5.5); });
  for (const npc of NPCS) {
    const m = npcMarker(s, npc.id);
    if (!m) continue;
    ctx.fillStyle = m === '!' ? '#f5b301' : '#4fd8f2';
    ellipse(ctx, px(npc.x), py(npc.y), 7, 7); ctx.fill();
    ctx.fillStyle = '#3a2a00';
    ctx.font = `900 10px ${BODY_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(m, px(npc.x), py(npc.y) + 0.5);
  }
  // Lighthouse star.
  ctx.fillStyle = s.lighthouseLit ? '#ffe9a3' : '#ffffff';
  ctx.font = `900 15px ${BODY_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('★', px(LIGHTHOUSE.x), py(LIGHTHOUSE.y) + 1);
  // Objective pulse ring.
  const pulse = 9 + Math.sin(time * 4) * 3.5;
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6;
  ellipse(ctx, px(obj.x), py(obj.y), pulse, pulse); ctx.stroke();
  // Player dot.
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, px(s.player.x), py(s.player.y), 6, 6); ctx.fill();
  ctx.strokeStyle = '#0b3548'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = '#e4572e';
  ellipse(ctx, px(s.player.x), py(s.player.y), 2.6, 2.6); ctx.fill();
  // Island names on dark pills.
  ctx.font = `700 11.5px ${BODY_FONT}`;
  for (const isle of ISLANDS) {
    const label = MAP_LABELS[isle.id];
    const tw = ctx.measureText(label).width + 12;
    const lx = clamp(px(isle.x), mx + tw / 2 + 2, mx + mw - tw / 2 - 2);
    const ly = clamp(py(isle.y) + isle.ry * sy * 0.52, my + 11, my + mh - 11);
    ctx.fillStyle = 'rgba(8,30,44,0.66)';
    roundRect(ctx, lx - tw / 2, ly - 9.5, tw, 19, 9.5); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(label, lx, ly + 0.5);
  }
  ctx.restore();
  ctx.restore();
}

export function drawHUD(ctx, s, view, cam, obj, prompt, time, banner) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.textBaseline = 'middle';

  // Top-left status panel: title, crystals, quests, clock, score.
  panel(ctx, 16, 16, 312, 126);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9a3';
  ctx.font = `700 20px ${HEAD_FONT}`;
  ctx.fillText('Mistbound Isles', 32, 38);
  const titleW = ctx.measureText('Mistbound Isles').width;
  ctx.font = `700 15px ${BODY_FONT}`;
  ctx.fillStyle = '#9fd8ea';
  ctx.fillText('雾海群岛', 40 + titleW, 39);
  gemIcon(ctx, 44, 72, 13);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 23px ${BODY_FONT}`;
  ctx.fillText(`${s.crystalCount} / ${CRYSTAL_TOTAL}`, 66, 73);
  ctx.font = `600 13px ${BODY_FONT}`;
  ctx.fillStyle = '#9fd8ea';
  ctx.fillText('tide crystals', 66, 93);
  ctx.fillStyle = '#f5b301';
  ctx.font = `900 20px ${BODY_FONT}`;
  ctx.fillText('!', 196, 72);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 23px ${BODY_FONT}`;
  ctx.fillText(`${questsDone(s)} / 3`, 216, 73);
  ctx.font = `600 13px ${BODY_FONT}`;
  ctx.fillStyle = '#9fd8ea';
  ctx.fillText('villager quests', 216, 93);
  // Clock with sun/moon, score at the right of the same row.
  const darkness = darknessAt(s.clock);
  if (darkness > 0.55) {
    ctx.fillStyle = '#f4ead5';
    ellipse(ctx, 44, 116, 9, 9); ctx.fill();
    ctx.fillStyle = 'rgba(8,30,44,1)';
    ellipse(ctx, 49, 112, 7.5, 7.5); ctx.fill();
  } else {
    ctx.fillStyle = '#ffd166';
    ellipse(ctx, 44, 116, 8, 8); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + time * 0.15;
      ctx.beginPath();
      ctx.moveTo(44 + Math.cos(a) * 11, 116 + Math.sin(a) * 11);
      ctx.lineTo(44 + Math.cos(a) * 15, 116 + Math.sin(a) * 15);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 19px ${BODY_FONT}`;
  ctx.fillText(formatClock(s.clock), 66, 116);
  ctx.font = `600 14px ${BODY_FONT}`;
  ctx.fillStyle = '#9fd8ea';
  ctx.fillText(phaseLabel(s.clock), 130, 116);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd166';
  ctx.font = `800 20px ${BODY_FONT}`;
  ctx.fillText(`★ ${computeScore(s).toLocaleString('en-US')}`, 312, 116);

  // Minimap + quest tracker, top-right.
  const mapW = 324, mapX = view.w - mapW - 16;
  drawMinimap(ctx, s, obj, mapX, 16, mapW, time);
  const trackY = 16 + 24 + 178 + 8 + 10;
  panel(ctx, mapX, trackY, mapW, 96);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5c55a';
  ctx.font = `800 12.5px ${BODY_FONT}`;
  ctx.fillText('CURRENT QUEST · 当前任务', mapX + 16, trackY + 19);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 20px ${BODY_FONT}`;
  const titleLines = wrapText(ctx, obj.text, mapW - 32).slice(0, 2);
  titleLines.forEach((line, i) => ctx.fillText(line, mapX + 16, trackY + 44 + i * 23));
  ctx.font = `600 14px ${BODY_FONT}`;
  ctx.fillStyle = '#bfe3f0';
  const subLines = wrapText(ctx, obj.sub, mapW - 32).slice(0, 2 - titleLines.length + 1);
  subLines.forEach((line, i) => ctx.fillText(line, mapX + 16, trackY + 44 + titleLines.length * 23 + i * 18));

  // Guide arrow floating over the player, aimed at the objective.
  const pp = toScreen(cam, view, s.player.x, s.player.y);
  const ang = Math.atan2(obj.y - s.player.y, obj.x - s.player.x);
  const dObj = dist(s.player.x, s.player.y, obj.x, obj.y);
  if (dObj > 90 && !s.won) {
    ctx.save();
    ctx.translate(pp.x, pp.y - 80 * clamp(0.66 / cam.zoom, 1, 1.75) - Math.sin(time * 3) * 4);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = 'rgba(90,55,0,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-6, -11); ctx.lineTo(-1, 0); ctx.lineTo(-6, 11);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(8,30,44,0.72)';
    ctx.font = `800 14px ${BODY_FONT}`;
    const dtxt = `${Math.round(dObj / 10)}m`;
    const dw = ctx.measureText(dtxt).width + 16;
    roundRect(ctx, pp.x - dw / 2, pp.y - 80 * clamp(0.66 / cam.zoom, 1, 1.75) - 34, dw, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#ffe9a3';
    ctx.textAlign = 'center';
    ctx.fillText(dtxt, pp.x, pp.y - 80 * clamp(0.66 / cam.zoom, 1, 1.75) - 22.5);
  }

  // Stamina bar, bottom-left.
  panel(ctx, 16, view.h - 58, 252, 42, 12);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8ea';
  ctx.font = `700 12.5px ${BODY_FONT}`;
  ctx.fillText('STAMINA · 体力 (Shift sprint)', 30, view.h - 44);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 30, view.h - 32, 224, 11, 5.5); ctx.fill();
  const stamGrad = ctx.createLinearGradient(30, 0, 254, 0);
  stamGrad.addColorStop(0, '#57cc5e'); stamGrad.addColorStop(1, '#b8e356');
  ctx.fillStyle = s.stamina < 0.22 ? '#e4572e' : stamGrad;
  if (s.stamina > 0.01) { roundRect(ctx, 30, view.h - 32, 224 * s.stamina, 11, 5.5); ctx.fill(); }

  // Controls hint, bottom-right.
  ctx.font = `600 14px ${BODY_FONT}`;
  const hint = 'WASD / Arrows move · E interact · Shift sprint · P pause · R restart';
  const hw = ctx.measureText(hint).width + 28;
  ctx.fillStyle = 'rgba(8,30,44,0.66)';
  roundRect(ctx, view.w - hw - 16, view.h - 46, hw, 30, 15); ctx.fill();
  ctx.fillStyle = '#d8f0f8';
  ctx.textAlign = 'center';
  ctx.fillText(hint, view.w - hw / 2 - 16, view.h - 30.5);

  // Island banner (fades in/out as the player crosses shores).
  if (banner && banner.alpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = banner.alpha;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,20,35,0.8)'; ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 46px ${HEAD_FONT}`;
    ctx.fillText(banner.title, view.w / 2, 108);
    ctx.font = `700 21px ${BODY_FONT}`;
    ctx.fillStyle = '#ffe9a3';
    ctx.fillText(banner.sub, view.w / 2, 142);
    ctx.restore();
  }

  // Toast message, top-center.
  if (s.toast && s.t < s.toast.until) {
    const fade = clamp((s.toast.until - s.t) / 0.6, 0, 1);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.font = `700 19px ${BODY_FONT}`;
    const lines = wrapText(ctx, s.toast.text, 700);
    const tw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 44;
    const th = lines.length * 26 + 20;
    ctx.fillStyle = 'rgba(8,30,44,0.85)';
    roundRect(ctx, view.w / 2 - tw / 2, 16, tw, th, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(245,197,90,0.7)'; ctx.lineWidth = 2;
    roundRect(ctx, view.w / 2 - tw / 2, 16, tw, th, 14); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    lines.forEach((line, i) => ctx.fillText(line, view.w / 2, 16 + th / 2 + (i - (lines.length - 1) / 2) * 26));
    ctx.restore();
  }

  // Interact prompt, bottom-center.
  if (prompt) {
    ctx.font = `800 20px ${BODY_FONT}`;
    const text = `[ E ]  ${prompt.label}`;
    const pw = ctx.measureText(text).width + 48;
    ctx.fillStyle = 'rgba(8,30,44,0.88)';
    roundRect(ctx, view.w / 2 - pw / 2, view.h - 92, pw, 44, 22); ctx.fill();
    ctx.strokeStyle = '#f5c55a'; ctx.lineWidth = 2.4;
    roundRect(ctx, view.w / 2 - pw / 2, view.h - 92, pw, 44, 22); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(text, view.w / 2, view.h - 69);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- overlays
export function drawTitle(ctx, view, time) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const scrim = ctx.createLinearGradient(0, 0, 0, view.h);
  scrim.addColorStop(0, 'rgba(6,28,44,0.42)');
  scrim.addColorStop(0.45, 'rgba(6,28,44,0.08)');
  scrim.addColorStop(1, 'rgba(6,28,44,0.62)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,20,35,0.85)'; ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 92px ${HEAD_FONT}`;
  ctx.fillText('Mistbound Isles', view.w / 2, 128);
  ctx.fillStyle = '#ffe9a3';
  ctx.font = `700 46px ${BODY_FONT}`;
  ctx.fillText('雾 海 群 岛', view.w / 2, 196);
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#eaf7fc';
  ctx.font = `600 21px ${BODY_FONT}`;
  ctx.fillText('Sail the five islands · gather 12 tide crystals · help the villagers · relight the lighthouse', view.w / 2, 246);
  ctx.shadowBlur = 0;
  // Controls card.
  const cw = 620, ch = 150, cx = view.w / 2 - cw / 2, cy = view.h - 252;
  panel(ctx, cx, cy, cw, ch, 18);
  ctx.fillStyle = '#f5c55a';
  ctx.font = `800 15px ${BODY_FONT}`;
  ctx.fillText('HOW TO PLAY · 操作', view.w / 2, cy + 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 19px ${BODY_FONT}`;
  ctx.fillText('WASD / Arrow keys — explore        Shift — sprint', view.w / 2, cy + 62);
  ctx.fillText('E — talk, deliver, light, rescue        Click — walk there', view.w / 2, cy + 94);
  ctx.fillText('P — pause        R — restart        Follow the golden arrow', view.w / 2, cy + 126);
  const pulse = 0.65 + 0.35 * Math.sin(time * 3.4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe9a3';
  ctx.font = `800 27px ${BODY_FONT}`;
  ctx.shadowColor = 'rgba(0,20,35,0.9)'; ctx.shadowBlur = 12;
  ctx.fillText('Press Enter or click to set sail', view.w / 2, view.h - 52);
  ctx.restore();
}

export function drawPause(ctx, view) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(6,24,38,0.62)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 64px ${HEAD_FONT}`;
  ctx.fillText('Paused', view.w / 2, view.h / 2 - 70);
  ctx.font = `600 21px ${BODY_FONT}`;
  ctx.fillStyle = '#d8f0f8';
  ctx.fillText('WASD move · E interact · Shift sprint · Click to walk', view.w / 2, view.h / 2 - 8);
  ctx.fillText('Gather 12 tide crystals and finish 3 villager quests,', view.w / 2, view.h / 2 + 34);
  ctx.fillText('then relight the lighthouse at Lighthouse Point.', view.w / 2, view.h / 2 + 66);
  ctx.fillStyle = '#ffe9a3';
  ctx.font = `800 23px ${BODY_FONT}`;
  ctx.fillText('Press P to keep exploring', view.w / 2, view.h / 2 + 124);
  ctx.restore();
}

export function drawWin(ctx, s, view, time) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(6,24,38,0.38)';
  ctx.fillRect(0, 0, view.w, view.h);
  // Falling sparkles.
  for (let i = 0; i < 70; i++) {
    const x = prand(i * 5.3) * view.w;
    const y = ((prand(i * 9.1) + time * 0.05 * (0.6 + prand(i))) % 1) * view.h;
    ctx.fillStyle = ['#ffd166', '#4fd8f2', '#ff8fab', '#b8e356'][i % 4];
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 4 + i * 2);
    ellipse(ctx, x, y, 3.4, 3.4); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const pw = 600, ph = 440, px = view.w / 2 - pw / 2, py = view.h / 2 - ph / 2;
  panel(ctx, px, py, pw, ph, 22);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 34px ${BODY_FONT}`;
  ctx.fillText('★', view.w / 2, py + 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 37px ${HEAD_FONT}`;
  ctx.fillText('The Lighthouse Shines Again!', view.w / 2, py + 104);
  ctx.fillStyle = '#ffe9a3';
  ctx.font = `700 22px ${BODY_FONT}`;
  ctx.fillText('雾海群岛的灯塔重新亮起', view.w / 2, py + 146);
  const rows = [
    ['Tide crystals gathered', `${s.crystalCount} / ${CRYSTAL_TOTAL}`],
    ['Villager quests finished', `${questsDone(s)} / 3`],
    ['Time to relight', formatTime(s.winTime ?? s.t)],
  ];
  rows.forEach(([label, value], i) => {
    const ry = py + 202 + i * 44;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#bfe3f0';
    ctx.font = `600 21px ${BODY_FONT}`;
    ctx.fillText(label, px + 64, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 24px ${BODY_FONT}`;
    ctx.fillText(value, px + pw - 64, ry);
  });
  ctx.strokeStyle = 'rgba(245,197,90,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px + 64, py + 330); ctx.lineTo(px + pw - 64, py + 330); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd8ea';
  ctx.font = `700 15px ${BODY_FONT}`;
  ctx.fillText('FINAL SCORE · 最终得分', view.w / 2, py + 356);
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 52px ${BODY_FONT}`;
  ctx.fillText(computeScore(s).toLocaleString('en-US'), view.w / 2, py + 398);
  ctx.restore();
  // Restart hint under the panel.
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 21px ${BODY_FONT}`;
  ctx.shadowColor = 'rgba(0,20,35,0.9)'; ctx.shadowBlur = 10;
  ctx.fillText('Press R to play again', view.w / 2, py + ph + 36);
  ctx.restore();
}
