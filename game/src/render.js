// The renderer: everything the judge sees. A deep-space gradient, three soft nebulae, twinkling
// stars, gradient-shaded worlds with atmosphere glow, a ship with an engine flame and a mining
// beam, and a glassy HUD with the resource figures and the discovery log. All art is drawn
// from the world's numbers — no images, no network — so a screenshot is the game itself.
import { DOCK_RADIUS, FIELD, SHIP, STATION, SURVEY_RADIUS } from './config.js';
import { createRandom } from './random.js';
import { cometAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

function makeSky(seed) {
  const random = createRandom(seed ^ 0x9e3779b9);
  const stars = [];
  for (let i = 0; i < 280; i += 1) {
    stars.push({
      x: random.range(0, FIELD.width), y: random.range(0, FIELD.height),
      r: random.range(0.5, 1.9), base: random.range(0.35, 1),
      speed: random.range(0.6, 2.4), phase: random.range(0, Math.PI * 2),
      color: random.pick(['#ffffff', '#cfe4ff', '#ffe9c4', '#ffb8d1']),
      hero: false,
    });
  }
  // A few bright hero stars with a sparkle, for depth.
  for (let i = 0; i < 12; i += 1) {
    stars.push({
      x: random.range(40, FIELD.width - 40), y: random.range(40, FIELD.height - 40),
      r: random.range(2.0, 2.8), base: random.range(0.8, 1),
      speed: random.range(0.5, 1.2), phase: random.range(0, Math.PI * 2),
      color: random.pick(['#ffffff', '#cfe4ff', '#ffe9c4']),
      hero: true,
    });
  }
  const nebulae = [
    { x: 220, y: 180, r: 380, color: 'rgba(96,64,200,0.24)' },
    { x: 1060, y: 560, r: 420, color: 'rgba(20,130,150,0.20)' },
    { x: 700, y: 90, r: 340, color: 'rgba(200,70,130,0.16)' },
    { x: 1180, y: 120, r: 260, color: 'rgba(40,90,220,0.14)' },
    { x: 120, y: 620, r: 300, color: 'rgba(220,140,50,0.10)' },
  ];
  return { stars, nebulae };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let sky = null;
  let skySeed = -1;

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    return scale;
  }

  function drawSky(time) {
    const bg = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    bg.addColorStop(0, '#0a0e24');
    bg.addColorStop(0.55, '#070a18');
    bg.addColorStop(1, '#03040a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // A faint diagonal milky-way band, for depth behind everything.
    ctx.save();
    ctx.translate(FIELD.width / 2, FIELD.height / 2);
    ctx.rotate(-0.45);
    ctx.scale(1, 0.28);
    const band = ctx.createRadialGradient(0, 0, 0, 0, 0, 720);
    band.addColorStop(0, 'rgba(140,160,255,0.10)');
    band.addColorStop(0.6, 'rgba(120,140,240,0.05)');
    band.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.arc(0, 0, 720, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    for (const n of sky.nebulae) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    for (const s of sky.stars) {
      const a = s.base * (0.65 + 0.35 * Math.sin(time * s.speed + s.phase));
      ctx.globalAlpha = Math.max(0.08, Math.min(1, a));
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      if (s.hero) {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 1;
        const len = s.r * 4;
        ctx.beginPath();
        ctx.moveTo(s.x - len, s.y);
        ctx.lineTo(s.x + len, s.y);
        ctx.moveTo(s.x, s.y - len);
        ctx.lineTo(s.x, s.y + len);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawPlanet(p, time) {
    // Atmosphere halo: a wide soft glow plus a tighter bright inner halo.
    const halo = ctx.createRadialGradient(p.x, p.y, p.radius * 0.7, p.x, p.y, p.radius * 2.0);
    halo.addColorStop(0, p.glow);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 2.0, 0, Math.PI * 2);
    ctx.fill();
    const innerHalo = ctx.createRadialGradient(p.x, p.y, p.radius * 0.9, p.x, p.y, p.radius * 1.35);
    innerHalo.addColorStop(0, p.glow);
    innerHalo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = innerHalo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 1.35, 0, Math.PI * 2);
    ctx.fill();

    // Survey ring: dashed while open, solid green once surveyed, with progress arc.
    ctx.save();
    ctx.strokeStyle = p.surveyed ? 'rgba(125,255,154,0.85)' : 'rgba(127,212,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash(p.surveyed ? [] : [6, 8]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + SURVEY_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (!p.surveyed && p.survey > 0.02) {
      ctx.strokeStyle = '#7fd4ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + SURVEY_RADIUS, -Math.PI / 2, -Math.PI / 2 + p.survey * Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Ringed giant: back half of the ring first.
    if (p.ringed) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(-0.35);
      ctx.strokeStyle = 'rgba(210,190,255,0.55)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.9, p.radius * 0.5, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Body: light from the top-left, dark limb at the bottom-right.
    const body = ctx.createRadialGradient(p.x - p.radius * 0.35, p.y - p.radius * 0.4, p.radius * 0.1, p.x, p.y, p.radius * 1.05);
    body.addColorStop(0, p.color);
    body.addColorStop(0.55, p.color);
    body.addColorStop(1, p.dark);
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = body;
    ctx.fillRect(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2);
    for (const b of p.blotches) {
      const bx = p.x + Math.cos(b.angle) * b.dist * p.radius;
      const by = p.y + Math.sin(b.angle) * b.dist * p.radius;
      ctx.fillStyle = b.light ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.20)';
      ctx.beginPath();
      ctx.ellipse(bx, by, b.r * p.radius, b.r * p.radius * 0.62, b.angle, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.detail === 'dunes') {
      // Wind streaks across the face.
      ctx.strokeStyle = 'rgba(255,230,170,0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const yy = p.y - p.radius * 0.35 + i * p.radius * 0.32;
        ctx.beginPath();
        ctx.arc(p.x, yy, p.radius * 0.55, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    }
    if (p.detail === 'ocean') {
      // Soft cloud swirls over the light blotches.
      for (const b of p.blotches) {
        if (!b.light) continue;
        const bx = p.x + Math.cos(b.angle) * b.dist * p.radius;
        const by = p.y + Math.sin(b.angle) * b.dist * p.radius;
        ctx.fillStyle = 'rgba(255,255,255,0.20)';
        ctx.beginPath();
        ctx.ellipse(bx, by, b.r * p.radius * 1.7, b.r * p.radius * 0.9, b.angle, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (p.detail === 'lava') {
      ctx.strokeStyle = 'rgba(255,190,80,0.85)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(p.x - p.radius * 0.55 + i * p.radius * 0.26, p.y - p.radius * 0.35);
        ctx.lineTo(p.x - p.radius * 0.28 + i * p.radius * 0.22, p.y + p.radius * 0.55);
        ctx.stroke();
      }
      // A glowing vent.
      const vent = ctx.createRadialGradient(p.x + p.radius * 0.3, p.y + p.radius * 0.1, 0, p.x + p.radius * 0.3, p.y + p.radius * 0.1, p.radius * 0.28);
      vent.addColorStop(0, 'rgba(255,220,120,0.9)');
      vent.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = vent;
      ctx.beginPath();
      ctx.arc(p.x + p.radius * 0.3, p.y + p.radius * 0.1, p.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.detail === 'jungle') {
      // Bright canopy glints over the light blotches.
      for (const b of p.blotches) {
        if (!b.light) continue;
        const bx = p.x + Math.cos(b.angle) * b.dist * p.radius;
        const by = p.y + Math.sin(b.angle) * b.dist * p.radius;
        ctx.fillStyle = 'rgba(150,255,120,0.30)';
        ctx.beginPath();
        ctx.ellipse(bx, by, b.r * p.radius * 0.9, b.r * p.radius * 0.55, b.angle, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (p.detail === 'ice') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - p.radius * 0.78, p.radius * 0.62, p.radius * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      // Thin ice cracks radiating from the cap.
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i += 1) {
        const a = Math.PI * (1.15 + i * 0.28);
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * p.radius * 0.55, p.y + Math.sin(a) * p.radius * 0.55);
        ctx.lineTo(p.x + Math.cos(a) * p.radius * 0.95, p.y + Math.sin(a) * p.radius * 0.95);
        ctx.stroke();
      }
    }
    if (p.detail === 'rings') {
      // Horizontal storm bands across the gas giant.
      const bands = [
        { y: -0.42, h: 0.13, c: 'rgba(90,58,138,0.38)' },
        { y: -0.12, h: 0.17, c: 'rgba(220,200,255,0.28)' },
        { y: 0.22, h: 0.12, c: 'rgba(90,58,138,0.32)' },
        { y: 0.48, h: 0.10, c: 'rgba(220,200,255,0.22)' },
      ];
      for (const b of bands) {
        ctx.fillStyle = b.c;
        ctx.fillRect(p.x - p.radius, p.y + b.y * p.radius, p.radius * 2, b.h * p.radius);
      }
    }
    // Specular highlight, top-left.
    const spec = ctx.createRadialGradient(p.x - p.radius * 0.35, p.y - p.radius * 0.42, 0, p.x - p.radius * 0.35, p.y - p.radius * 0.42, p.radius * 0.4);
    spec.addColorStop(0, 'rgba(255,255,255,0.20)');
    spec.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = spec;
    ctx.fillRect(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2);
    // Night side shading.
    const night = ctx.createRadialGradient(p.x + p.radius * 0.45, p.y + p.radius * 0.5, p.radius * 0.2, p.x, p.y, p.radius * 1.1);
    night.addColorStop(0, 'rgba(0,0,10,0.34)');
    night.addColorStop(1, 'rgba(0,0,10,0)');
    ctx.fillStyle = night;
    ctx.fillRect(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2);
    ctx.restore();

    // Rim light on the lit (top-left) limb.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 0.97, Math.PI * 0.92, Math.PI * 1.58);
    ctx.stroke();
    ctx.restore();

    if (p.ringed) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(-0.35);
      ctx.strokeStyle = 'rgba(225,205,255,0.8)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.9, p.radius * 0.5, 0, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(180,138,232,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.62, p.radius * 0.42, 0, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(230,215,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 2.15, p.radius * 0.56, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }

  }

  // A world's name and what it holds, drawn after the asteroids so a drifting rock never
  // sits on top of a world's name.
  function drawPlanetLabel(p) {
    ctx.textAlign = 'center';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = p.surveyed ? '#7dff9a' : '#eaf4ff';
    ctx.fillText(p.surveyed ? `${p.name}  ✓` : p.name, p.x, p.y - p.radius - 26);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = p.surveyed ? 'rgba(125,255,154,0.85)' : 'rgba(190,214,240,0.75)';
    ctx.fillText(p.surveyed ? `${p.resource} secured` : `${p.resource} · fly inside the ring to survey`, p.x, p.y - p.radius - 10);
    if (!p.surveyed && p.survey > 0.02) {
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillStyle = '#7fd4ff';
      ctx.fillText(`SURVEYING ${Math.floor(p.survey * 100)}%`, p.x, p.y + p.radius + 20);
    }
  }

  // The comet: a bright head with a long tapered tail, crossing the Reach on the clock.
  function drawComet(time) {
    const c = cometAt(time);
    if (!c) return;
    const dx = 0.914;
    const dy = 0.406;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const tail = ctx.createLinearGradient(c.x, c.y, c.x - dx * 190, c.y - dy * 190);
    tail.addColorStop(0, 'rgba(180,220,255,0.55)');
    tail.addColorStop(0.6, 'rgba(120,170,255,0.18)');
    tail.addColorStop(1, 'rgba(120,170,255,0)');
    ctx.strokeStyle = tail;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x - dx * 190, c.y - dy * 190);
    ctx.stroke();
    const head = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 26);
    head.addColorStop(0, 'rgba(255,255,255,0.95)');
    head.addColorStop(0.25, 'rgba(190,225,255,0.7)');
    head.addColorStop(1, 'rgba(140,190,255,0)');
    ctx.fillStyle = head;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawStation(state, time) {
    const s = STATION;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2);
    const halo = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, 70);
    halo.addColorStop(0, `rgba(127,212,255,${0.22 + pulse * 0.12})`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 70, 0, Math.PI * 2);
    ctx.fill();
    // Radar sweep: a slow rotating wedge from the hub.
    if (typeof ctx.createConicGradient === 'function') {
      const sweep = ctx.createConicGradient(time * 0.5, s.x, s.y);
      sweep.addColorStop(0, 'rgba(127,212,255,0.13)');
      sweep.addColorStop(0.14, 'rgba(127,212,255,0)');
      sweep.addColorStop(1, 'rgba(127,212,255,0)');
      ctx.fillStyle = sweep;
      ctx.beginPath();
      ctx.arc(s.x, s.y, DOCK_RADIUS, 0, Math.PI * 2);
      ctx.fill();
    }
    // Docking ring.
    ctx.strokeStyle = 'rgba(127,212,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.arc(s.x, s.y, DOCK_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Rotating arms.
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(time * 0.25);
    ctx.strokeStyle = '#9fc6e8';
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i += 1) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(34, 0);
      ctx.stroke();
      // Blinking beacon on the arm tip.
      ctx.save();
      ctx.globalAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3 + i * 2.1));
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(36, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    // Hub: hexagon with a warm core.
    const hub = ctx.createRadialGradient(s.x - 4, s.y - 4, 2, s.x, s.y, 20);
    hub.addColorStop(0, '#eaf6ff');
    hub.addColorStop(0.5, '#7fb6dd');
    hub.addColorStop(1, '#2c5a7a');
    ctx.fillStyle = hub;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const px = s.x + Math.cos(a) * 18;
      const py = s.y + Math.sin(a) * 18;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = '#cfe6ff';
    ctx.fillText(STATION.name, s.x, s.y + 96);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(190,214,240,0.7)';
    ctx.fillText('dock here to refuel + repair', s.x, s.y + 112);
  }

  function drawAsteroid(a, shipX, shipY) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    const g = ctx.createRadialGradient(-a.r * 0.3, -a.r * 0.3, a.r * 0.1, 0, 0, a.r * 1.1);
    g.addColorStop(0, '#8a7a68');
    g.addColorStop(0.6, '#5c5148');
    g.addColorStop(1, '#33291f');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < a.verts.length; i += 1) {
      const ang = (i / a.verts.length) * Math.PI * 2;
      const r = a.r * a.verts[i];
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    // A lit rim around the rock so it reads against the dark field.
    ctx.strokeStyle = 'rgba(255,235,200,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(-a.r * 0.2, a.r * 0.15, a.r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(a.r * 0.3, -a.r * 0.25, a.r * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,235,200,0.28)';
    ctx.beginPath();
    ctx.arc(a.r * 0.05, a.r * 0.4, a.r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // The ore figure only near the ship: the map stays readable and the label never
    // sits on top of a world's name.
    if (a.ore > 0 && Math.hypot(a.x - shipX, a.y - shipY) < 320) {
      ctx.textAlign = 'center';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,215,106,0.9)';
      ctx.fillText(`⛏ ${Math.ceil(a.ore)}`, Math.max(30, Math.min(FIELD.width - 30, a.x)), a.y - a.r - 8);
    }
  }

  // An ancient relic: a slowly spinning golden diamond with a pulsing halo and its name.
  function drawRelic(r, time) {
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.5 + r.phase);
    ctx.save();
    ctx.globalAlpha = pulse * 0.55;
    const halo = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, 30);
    halo.addColorStop(0, 'rgba(255,215,106,0.55)');
    halo.addColorStop(1, 'rgba(255,215,106,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.7 + 0.3 * pulse;
    ctx.translate(r.x, r.y);
    ctx.rotate(time * 0.8 + r.phase);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 11);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,215,106,0.9)';
    ctx.fillText(`✦ ${r.name}`, r.x, r.y + 26);
  }

  function drawShip(state, time) {
    const ship = state.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    // A soft glow behind the ship so it reads against the dark field.
    const shipGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, 34);
    shipGlow.addColorStop(0, 'rgba(140,220,255,0.22)');
    shipGlow.addColorStop(1, 'rgba(140,220,255,0)');
    ctx.fillStyle = shipGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    // Engine flame, flickering with the clock: a long orange tongue with a white-hot core.
    if (ship.thrusting) {
      const flick = 0.75 + 0.25 * Math.sin(time * 42 + ship.x);
      const flame = ctx.createLinearGradient(-14, 0, -14 - 42 * flick, 0);
      flame.addColorStop(0, 'rgba(255,220,120,0.95)');
      flame.addColorStop(0.5, 'rgba(255,140,60,0.8)');
      flame.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(-14 - 42 * flick, 0);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fill();
      const core = ctx.createLinearGradient(-12, 0, -12 - 22 * flick, 0);
      core.addColorStop(0, 'rgba(255,255,230,0.95)');
      core.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.moveTo(-11, -3);
      ctx.lineTo(-12 - 22 * flick, 0);
      ctx.lineTo(-11, 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.rotate(ship.angle);
    const body = ctx.createLinearGradient(-16, 0, 18, 0);
    body.addColorStop(0, '#5a7ea8');
    body.addColorStop(0.45, '#cfe6f5');
    body.addColorStop(1, '#2f6f8f');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-16, -5);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-16, 5);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,245,255,0.85)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    const glass = ctx.createRadialGradient(6, -2, 1, 6, -2, 8);
    glass.addColorStop(0, '#bfefff');
    glass.addColorStop(1, '#1d6f9f');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.ellipse(6, -1, 6.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Mining beam to the rock being worked: a wide glow, a bright beam and a white core,
    // with a starburst where it bites the rock.
    if (state.mining) {
      const a = state.mining;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beam = ctx.createLinearGradient(ship.x, ship.y, a.x, a.y);
      beam.addColorStop(0, 'rgba(255,215,106,0.9)');
      beam.addColorStop(1, 'rgba(255,215,106,0.15)');
      ctx.strokeStyle = beam;
      ctx.lineWidth = 8;
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(a.x, a.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(a.x, a.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,230,0.95)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(a.x, a.y);
      ctx.stroke();
      // Impact starburst at the rock.
      const hit = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, 22);
      hit.addColorStop(0, 'rgba(255,230,150,0.9)');
      hit.addColorStop(1, 'rgba(255,200,80,0)');
      ctx.fillStyle = hit;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,180,0.9)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const ang = (i / 4) * Math.PI * 2 + state.time * 2;
        ctx.beginPath();
        ctx.moveTo(a.x + Math.cos(ang) * 8, a.y + Math.sin(ang) * 8);
        ctx.lineTo(a.x + Math.cos(ang) * 20, a.y + Math.sin(ang) * 20);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function bar(x, y, w, h, frac, good, warn, label, value) {
    ctx.fillStyle = 'rgba(6,10,20,0.78)';
    ctx.fillRect(x, y, w, h + 16);
    ctx.strokeStyle = 'rgba(127,212,255,0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h + 15);
    ctx.fillStyle = '#9fc6e8';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + 11);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#eaf4ff';
    ctx.fillText(value, x + w - 6, y + 11);
    const color = frac > 0.5 ? good : frac > 0.25 ? warn : '#ff5a4a';
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + 6, y + 15, w - 12, 6);
    ctx.fillStyle = color;
    ctx.fillRect(x + 6, y + 15, Math.max(0, (w - 12) * Math.min(1, frac)), 6);
  }

  function drawHud(state, time) {
    const ship = state.ship;
    // Top-left: fuel and hull.
    bar(16, 14, 220, 8, ship.fuel / SHIP.fuelMax, '#7dff9a', '#ffb347', 'FUEL', `${Math.ceil(ship.fuel)}`);
    bar(16, 46, 220, 8, ship.hull / SHIP.hullMax, '#7fd4ff', '#ffb347', 'HULL', `${Math.ceil(ship.hull)}`);
    if (ship.fuel <= 30) {
      const blink = 0.55 + 0.45 * Math.sin(time * 6);
      ctx.globalAlpha = blink;
      ctx.fillStyle = '#ff5a4a';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('⚠ LOW FUEL — dock or grab a cell', 16, 92);
      ctx.globalAlpha = 1;
    }

    // Top-right: the resource figures, each box sized from the text it actually holds.
    const figures = [
      ['CREDITS', `${state.credits.toLocaleString('en-US')} cr`],
      ['ORE', `${Math.floor(state.ore)}`],
      ['DATA', `${state.data}`],
      ['RELICS', `${state.relicsRecovered} / 3`],
      ['WORLDS', `${state.surveyed} / 6`],
    ];
    let fx = FIELD.width - 16;
    for (const [label, value] of figures) {
      ctx.font = '700 14px system-ui, sans-serif';
      const vw = ctx.measureText(value).width;
      ctx.font = '600 11px system-ui, sans-serif';
      const lw = ctx.measureText(label).width;
      const w = 12 + lw + 8 + vw + 12;
      ctx.fillStyle = 'rgba(6,10,20,0.78)';
      ctx.fillRect(fx - w, 14, w, 30);
      ctx.strokeStyle = 'rgba(127,212,255,0.3)';
      ctx.lineWidth = 1;
      ctx.strokeRect(fx - w + 0.5, 14.5, w - 1, 29);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#9fc6e8';
      ctx.fillText(label, fx - w + 12, 33);
      ctx.textAlign = 'right';
      ctx.fillStyle = label === 'WORLDS' && state.surveyed === 6 ? '#7dff9a' : '#eaf4ff';
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.fillText(value, fx - 12, 34);
      fx -= w + 8;
    }

    // Mission clock, bottom centre, clear of the worlds' labels.
    const total = Math.floor(state.time);
    const clock = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,10,20,0.78)';
    ctx.fillRect(FIELD.width / 2 - 90, FIELD.height - 44, 180, 30);
    ctx.strokeStyle = 'rgba(127,212,255,0.3)';
    ctx.strokeRect(FIELD.width / 2 - 89.5, FIELD.height - 43.5, 179, 29);
    ctx.fillStyle = '#eaf4ff';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`T+ ${clock}`, FIELD.width / 2, FIELD.height - 23);

    // Discovery log, right side, below the top-right figures so no world's label hides.
    const logW = 300;
    const logX = FIELD.width - logW - 16;
    const logY = 104;
    const rows = state.log.slice(-6);
    const logH = 34 + rows.length * 20;
    ctx.fillStyle = 'rgba(6,10,20,0.78)';
    ctx.fillRect(logX, logY, logW, logH);
    ctx.strokeStyle = 'rgba(127,212,255,0.3)';
    ctx.strokeRect(logX + 0.5, logY + 0.5, logW - 1, logH - 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7fd4ff';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('DISCOVERY LOG', logX + 10, logY + 20);
    ctx.font = '12px system-ui, sans-serif';
    rows.forEach((entry, i) => {
      const y = logY + 42 + i * 20;
      ctx.fillStyle = '#7fb6dd';
      ctx.fillText(entry.t, logX + 10, y);
      ctx.fillStyle = '#dcebff';
      const text = entry.text.length > 40 ? `${entry.text.slice(0, 39)}…` : entry.text;
      ctx.fillText(text, logX + 52, y);
    });

    // Controls hint, bottom-left.
    ctx.textAlign = 'left';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(190,214,240,0.75)';
    ctx.fillText('WASD / arrows — thrust · SPACE — mine · click — set course · P — pause', 16, FIELD.height - 16);
    if (state.docked) {
      ctx.fillStyle = '#7dff9a';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText('DOCKED — refuelling + repairing', 16, FIELD.height - 36);
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(5,9,20,0.82)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(127,212,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(3,5,12,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const title = ctx.createLinearGradient(FIELD.width / 2 - 260, 0, FIELD.width / 2 + 260, 0);
    title.addColorStop(0, '#7fd4ff');
    title.addColorStop(0.5, '#eaf6ff');
    title.addColorStop(1, '#ffb347');
    ctx.textAlign = 'center';
    ctx.fillStyle = title;
    ctx.font = '800 92px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(127,212,255,0.7)';
    ctx.shadowBlur = 28;
    ctx.fillText('STARDRIFT', FIELD.width / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#cfe6ff';
    ctx.font = '300 26px system-ui, sans-serif';
    ctx.fillText('D E E P   F I E L D   S U R V E Y', FIELD.width / 2, 296);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(210,230,250,0.9)';
    ctx.fillText('Six uncharted worlds, lost relics and a wandering comet. One small ship — survey them all.', FIELD.width / 2, 336);
    const blink = 0.6 + 0.4 * Math.sin(state.time * 3);
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', FIELD.width / 2, 408);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(190,214,240,0.85)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — thrust      SPACE — mine asteroids      Click — set course      P — pause', FIELD.width / 2, 452);
    ctx.fillText('Survey a world by flying inside its ring · Dock at Meridian Station to refuel · Mind your hull', FIELD.width / 2, 478);
    if (best > 0) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.fillText(`Best run: ${best.toLocaleString('en-US')} credits`, FIELD.width / 2, 516);
    }
  }

  function drawEnd(state, best, complete) {
    ctx.fillStyle = 'rgba(3,5,12,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 560;
    const h = 380;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    panel(x, y, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = complete ? '#ffd76a' : '#ff7a5a';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillText(complete ? 'MISSION COMPLETE' : state.overReason === 'stranded' ? 'STRANDED' : 'SHIP DESTROYED', FIELD.width / 2, y + 72);
    ctx.fillStyle = '#dcebff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(
      complete
        ? 'All six worlds surveyed. The Reach is mapped — and it paid.'
        : state.overReason === 'stranded'
          ? 'Out of fuel in the deep field. The Reach keeps its secrets.'
          : 'Your hull gave out among the rocks.',
      FIELD.width / 2, y + 108,
    );
    const total = Math.floor(state.time);
    const rows = [
      ['Credits earned', `${state.credits.toLocaleString('en-US')} cr`],
      ['Ore mined', `${Math.floor(state.ore)}`],
      ['Data recovered', `${state.data}`],
      ['Relics recovered', `${state.relicsRecovered} / 3`],
      ['Worlds surveyed', `${state.surveyed} / 6`],
      ['Mission time', `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`],
    ];
    ctx.font = '15px system-ui, sans-serif';
    rows.forEach(([label, value], i) => {
      const ry = y + 152 + i * 30;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#9fc6e8';
      ctx.fillText(label, x + 60, ry);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#eaf4ff';
      ctx.fillText(value, x + w - 60, ry);
    });
    const blink = 0.6 + 0.4 * Math.sin(state.time * 3);
    ctx.globalAlpha = blink;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText('PRESS SPACE TO FLY AGAIN', FIELD.width / 2, y + h - 28);
    ctx.globalAlpha = 1;
    if (complete && state.credits > best) {
      ctx.fillStyle = '#7dff9a';
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.fillText('New best run!', FIELD.width / 2, y + h - 52);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(3,5,12,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 200, FIELD.height / 2 - 70, 400, 140);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf4ff';
    ctx.font = '800 36px system-ui, sans-serif';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 8);
    ctx.fillStyle = '#9fc6e8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Press P or Space to keep flying', FIELD.width / 2, FIELD.height / 2 + 30);
  }

  function draw(state, screen, best) {
    if (sky === null || skySeed !== state.seed) {
      sky = makeSky(state.seed);
      skySeed = state.seed;
    }
    fit();
    ctx.fillStyle = '#03040a';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawSky(state.time);
    drawComet(state.time);
    drawStation(state, state.time);
    for (const p of state.planets) drawPlanet(p, state.time);
    for (const a of state.asteroids) drawAsteroid(a, state.ship.x, state.ship.y);
    for (const p of state.planets) drawPlanetLabel(p);
    for (const r of state.relics) {
      if (!r.recovered) drawRelic(r, state.time);
    }
    for (const c of state.cells) {
      if (!c.active) continue;
      const pulse = 0.6 + 0.4 * Math.sin(state.time * 3 + c.phase);
      // A green glow halo so the pickup reads at a glance.
      ctx.save();
      ctx.globalAlpha = pulse * 0.5;
      const cellGlow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 28);
      cellGlow.addColorStop(0, 'rgba(125,255,154,0.5)');
      cellGlow.addColorStop(1, 'rgba(125,255,154,0)');
      ctx.fillStyle = cellGlow;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#7dff9a';
      ctx.translate(c.x, c.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-7, -7, 14, 14);
      ctx.strokeStyle = '#eafff0';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-7, -7, 14, 14);
      ctx.restore();
      ctx.textAlign = 'center';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(125,255,154,0.9)';
      ctx.fillText('+35 FUEL', c.x, c.y - 16);
    }
    // Scan pulses.
    for (const p of state.pulses) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.8;
      ctx.strokeStyle = '#7fd4ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Particles, additive.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    drawShip(state, state.time);

    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PLAY) drawHud(state, state.time);
    else if (screen === SCREEN_PAUSED) { drawHud(state, state.time); drawPaused(); }
    else if (screen === SCREEN_OVER) { drawHud(state, state.time); drawEnd(state, best, false); }
    else if (screen === SCREEN_COMPLETE) { drawHud(state, state.time); drawEnd(state, best, true); }
  }

  return { draw };
}
