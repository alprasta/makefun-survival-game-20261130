// Drawing only: the world's state and the current screen in, pixels out. The
// canvas is a fixed 1280x720 logical area; the camera follows the player across
// the 2400x1600 world. All HUD, panels and screens are drawn by the same path the
// staged screenshots use, so a screenshot frame is a real game frame.
import { VIEW, WORLD, PALETTE, FONT, RECIPES, FOOD, WIN_DAY } from './config.js';
import { daylight, isNight, clockText, lightRadius, SLOTS, SLOT_LABELS } from './world.js';

export const CRAFT_PANEL = { x: 880, y: 96, w: 360, h: 356, rowH: 72 };

/** Hit regions for the crafting panel rows, in logical screen coordinates. */
export function recipeHitRegions() {
  return RECIPES.map((r, i) => ({
    id: r.id, x: CRAFT_PANEL.x + 12, y: CRAFT_PANEL.y + 52 + i * CRAFT_PANEL.rowH,
    w: CRAFT_PANEL.w - 24, h: CRAFT_PANEL.rowH - 8,
  }));
}

export function hotbarHitRegions() {
  const size = 58;
  const gap = 8;
  const total = SLOTS.length * size + (SLOTS.length - 1) * gap;
  const x0 = (VIEW.width - total) / 2;
  return SLOTS.map((key, i) => ({ key, index: i, x: x0 + i * (size + gap), y: VIEW.height - 72, w: size, h: size }));
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW.width;
  lightCanvas.height = VIEW.height;
  const lctx = lightCanvas.getContext('2d');
  const fonts = new Map();

  function font(size, bold) {
    const key = `${bold ? '700 ' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align = 'left', bold = false) {
    ctx.font = font(size, bold);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function bar(x, y, w, h, frac, fill, label, valueText) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#2a2f26';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    text(label, x + 6, y + h - 5, 13, '#ffffff', 'left', true);
    text(valueText, x + w - 6, y + h - 5, 13, '#ffffff', 'right', true);
  }

  function drawGrass(state) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    // Muted checker patches for texture variation.
    const patch = 120;
    for (let x = 0; x < WORLD.width; x += patch) {
      for (let y = 0; y < WORLD.height; y += patch) {
        if (((x / patch + y / patch) % 2 + 2) % 2 === 0) {
          ctx.fillStyle = 'rgba(0,0,0,0.05)';
          ctx.fillRect(x, y, patch, patch);
        }
      }
    }
    // World border: a dark treeline edge.
    ctx.strokeStyle = '#2f4a20';
    ctx.lineWidth = 26;
    ctx.strokeRect(13, 13, WORLD.width - 26, WORLD.height - 26);
    // Pond.
    const p = state.pond;
    ctx.fillStyle = PALETTE.pondDeep;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.pond;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx - 14, p.ry - 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p.x - 20, p.y - 14, p.rx * 0.45, p.ry * 0.3, -0.3, 0, Math.PI * 2);
    ctx.stroke();
    // Grass tufts.
    for (const t of state.tufts) {
      ctx.strokeStyle = `rgba(30,60,20,0.5)`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(t.x + t.lean * 8, t.y - 9);
      ctx.moveTo(t.x + 4, t.y);
      ctx.lineTo(t.x + 4 + t.lean * 8, t.y - 7);
      ctx.stroke();
    }
    // Flowers.
    for (const f of state.flowers) {
      const bob = Math.sin(state.elapsed * 1.5 + f.phase) * 1.5;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.y + bob, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2d54c';
      ctx.beginPath();
      ctx.arc(f.x, f.y + bob, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTree(n, t) {
    const sway = Math.sin(t * 1.2 + n.sway) * 2 * n.shake + Math.sin(t + n.sway) * 1.2;
    const s = n.size;
    const x = n.x + sway;
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(x - 5 * s, n.y - 16 * s, 10 * s, 20 * s);
    ctx.fillStyle = n.flash > 0 ? '#c8e6a0' : PALETTE.treeLeaf;
    ctx.beginPath();
    ctx.arc(x, n.y - 34 * s, 24 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = n.flash > 0 ? '#d8f0b0' : PALETTE.treeLeafLight;
    ctx.beginPath();
    ctx.arc(x - 12 * s, n.y - 22 * s, 15 * s, 0, Math.PI * 2);
    ctx.arc(x + 12 * s, n.y - 22 * s, 15 * s, 0, Math.PI * 2);
    ctx.fill();
    drawNodeHp(n);
  }

  function drawRock(n) {
    const x = n.x + (n.shake > 0 ? Math.sin(n.shake * 40) * 2.5 : 0);
    ctx.fillStyle = n.flash > 0 ? '#c8c8cf' : PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(x - 20, n.y + 8);
    ctx.lineTo(x - 14, n.y - 14);
    ctx.lineTo(x + 4, n.y - 20);
    ctx.lineTo(x + 20, n.y - 6);
    ctx.lineTo(x + 16, n.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(x - 4, n.y - 16);
    ctx.lineTo(x + 4, n.y - 20);
    ctx.lineTo(x + 20, n.y - 6);
    ctx.lineTo(x + 8, n.y - 4);
    ctx.closePath();
    ctx.fill();
    drawNodeHp(n);
  }

  function drawBerry(n) {
    const x = n.x + (n.shake > 0 ? Math.sin(n.shake * 40) * 2 : 0);
    ctx.fillStyle = n.flash > 0 ? '#7ab54a' : '#3d7a2e';
    ctx.beginPath();
    ctx.arc(x - 10, n.y - 4, 13, 0, Math.PI * 2);
    ctx.arc(x + 10, n.y - 6, 14, 0, Math.PI * 2);
    ctx.arc(x, n.y - 14, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.berry;
    for (const [bx, by] of [[-12, -8], [2, -18], [12, -6], [-2, -2], [8, -14]]) {
      ctx.beginPath();
      ctx.arc(x + bx, n.y + by, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    drawNodeHp(n);
  }

  function drawMushroom(n) {
    const x = n.x + (n.shake > 0 ? Math.sin(n.shake * 40) * 2 : 0);
    ctx.fillStyle = PALETTE.mushroomStem;
    ctx.fillRect(x - 4, n.y - 12, 8, 14);
    ctx.fillStyle = n.flash > 0 ? '#f08070' : PALETTE.mushroomCap;
    ctx.beginPath();
    ctx.arc(x, n.y - 12, 13, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x - 5, n.y - 17, 2, 0, Math.PI * 2);
    ctx.arc(x + 5, n.y - 15, 2, 0, Math.PI * 2);
    ctx.fill();
    drawNodeHp(n);
  }

  function drawNodeHp(n) {
    if (n.hp >= n.maxHp || n.maxHp <= 1) return;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(n.x - 16, n.y - 52, 32, 5);
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(n.x - 16, n.y - 52, 32 * (n.hp / n.maxHp), 5);
  }

  function drawCampfire(b, t) {
    // Stone ring.
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 20, b.y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(b.x - 12, b.y + 4);
    ctx.lineTo(b.x + 12, b.y - 4);
    ctx.moveTo(b.x - 12, b.y - 4);
    ctx.lineTo(b.x + 12, b.y + 4);
    ctx.stroke();
    // Flame, flickering.
    const flick = 1 + Math.sin(t * 9 + b.x) * 0.15 + Math.sin(t * 17) * 0.08;
    ctx.fillStyle = PALETTE.fire;
    ctx.beginPath();
    ctx.moveTo(b.x - 10, b.y);
    ctx.quadraticCurveTo(b.x - 8, b.y - 26 * flick, b.x, b.y - 30 * flick);
    ctx.quadraticCurveTo(b.x + 8, b.y - 26 * flick, b.x + 10, b.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.moveTo(b.x - 5, b.y);
    ctx.quadraticCurveTo(b.x - 4, b.y - 14 * flick, b.x, b.y - 17 * flick);
    ctx.quadraticCurveTo(b.x + 4, b.y - 14 * flick, b.x + 5, b.y);
    ctx.closePath();
    ctx.fill();
  }

  function drawShelter(b) {
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath();
    ctx.moveTo(b.x - 46, b.y + 18);
    ctx.lineTo(b.x - 46, b.y - 18);
    ctx.lineTo(b.x + 46, b.y - 18);
    ctx.lineTo(b.x + 46, b.y + 18);
    ctx.closePath();
    ctx.fill();
    // Thatch roof.
    ctx.fillStyle = '#c8a85a';
    ctx.beginPath();
    ctx.moveTo(b.x - 54, b.y - 16);
    ctx.lineTo(b.x, b.y - 52);
    ctx.lineTo(b.x + 54, b.y - 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a6f3a';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(b.x + i * 18, b.y - 46 + Math.abs(i) * 9);
      ctx.lineTo(b.x + i * 18, b.y - 18);
      ctx.stroke();
    }
    // Door.
    ctx.fillStyle = '#3a2a18';
    ctx.fillRect(b.x - 10, b.y - 6, 20, 24);
  }

  function drawFence(b) {
    ctx.strokeStyle = '#8a6b3a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(b.x - 20, b.y + 10);
    ctx.lineTo(b.x + 20, b.y + 10);
    ctx.stroke();
    ctx.fillStyle = '#a8824a';
    for (const sx of [-18, -6, 6, 18]) {
      ctx.beginPath();
      ctx.moveTo(b.x + sx - 4, b.y + 12);
      ctx.lineTo(b.x + sx, b.y - 18);
      ctx.lineTo(b.x + sx + 4, b.y + 12);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawWolf(w, t) {
    const bob = Math.sin(t * 8 + w.phase) * 2;
    const x = w.x;
    const y = w.y + bob;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, w.y + 12, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = w.flash > 0 ? '#8a8f9c' : PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(x, y, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head toward the player.
    const p = stateRef.player;
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    const hx = x + (dx / d) * 20;
    const hy = y + (dy / d) * 8;
    ctx.beginPath();
    ctx.arc(hx, hy - 4, 11, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.moveTo(hx - 8, hy - 10);
    ctx.lineTo(hx - 5, hy - 20);
    ctx.lineTo(hx - 1, hy - 11);
    ctx.moveTo(hx + 8, hy - 10);
    ctx.lineTo(hx + 5, hy - 20);
    ctx.lineTo(hx + 1, hy - 11);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = PALETTE.wolfDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - (dx / d) * 20, y);
    ctx.lineTo(x - (dx / d) * 32, y - 8 + Math.sin(t * 6 + w.phase) * 3);
    ctx.stroke();
    // Glowing eyes.
    ctx.fillStyle = PALETTE.wolfEye;
    const ex = (dx / d) * 5;
    const ey = (dy / d) * 3;
    ctx.beginPath();
    ctx.arc(hx + ex - 4, hy - 6 + ey, 2.2, 0, Math.PI * 2);
    ctx.arc(hx + ex + 4, hy - 6 + ey, 2.2, 0, Math.PI * 2);
    ctx.fill();
    if (w.hp < WOLF_HP) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 18, y - 30, 36, 5);
      ctx.fillStyle = '#e5534b';
      ctx.fillRect(x - 18, y - 30, 36 * (w.hp / WOLF_HP), 5);
    }
  }

  function drawPlayer(p, t) {
    const x = p.x;
    const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(t * 2) * 1;
    const y = p.y - bob;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, p.y + 14, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    const step = p.moving ? Math.sin(p.walkPhase) * 5 : 0;
    ctx.fillStyle = PALETTE.playerPants;
    ctx.fillRect(x - 9, y + 6 + step * 0.4, 7, 10);
    ctx.fillRect(x + 2, y + 6 - step * 0.4, 7, 10);
    // Tunic.
    ctx.fillStyle = p.hurtFlash > 0 && Math.floor(t * 20) % 2 === 0 ? '#e5534b' : PALETTE.playerTunic;
    ctx.beginPath();
    ctx.arc(x, y - 2, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - 14, y + 6, 28, 4);
    // Head + straw hat.
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(x, y - 20, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerHair;
    ctx.beginPath();
    ctx.arc(x, y - 23, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#d9b45a';
    ctx.beginPath();
    ctx.ellipse(x, y - 26, 15, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - 28, 8, Math.PI, 0);
    ctx.fill();
    // Hatchet arm: swings when gathering or attacking.
    const swing = p.swing > 0 ? Math.sin((1 - p.swing / 0.28) * Math.PI) : 0;
    const armAngle = -0.6 - swing * 1.8;
    const hx = x + (p.fx >= 0 ? 1 : -1) * 12;
    ctx.save();
    ctx.translate(hx, y - 6);
    ctx.rotate(armAngle * (p.fx >= 0 ? 1 : -1) * (p.fy > 0.3 ? 1 : 1));
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -16 - swing * 6);
    ctx.stroke();
    ctx.fillStyle = '#b8c4d6';
    ctx.beginPath();
    ctx.moveTo(-2, -16 - swing * 6);
    ctx.lineTo(8, -20 - swing * 6);
    ctx.lineTo(8, -12 - swing * 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  let stateRef = null;
  const WOLF_HP = 60;

  function drawWorld(state, t) {
    const cam = state.cam;
    const shx = state.shake > 0 ? (state.rng.next() - 0.5) * state.shake : 0;
    const shy = state.shake > 0 ? (state.rng.next() - 0.5) * state.shake : 0;
    ctx.save();
    ctx.translate(-cam.x + shx, -cam.y + shy);
    drawGrass(state);
    // Draw everything in y-order so nearer things overlap farther ones.
    const drawables = [];
    for (const n of state.nodes) if (n.alive) drawables.push({ y: n.y, fn: () => {
      if (n.kind === 'tree') drawTree(n, t);
      else if (n.kind === 'rock') drawRock(n);
      else if (n.kind === 'berry') drawBerry(n);
      else drawMushroom(n);
    } });
    for (const b of state.buildings) drawables.push({ y: b.y, fn: () => {
      if (b.kind === 'campfire') drawCampfire(b, t);
      else if (b.kind === 'shelter') drawShelter(b);
      else drawFence(b);
    } });
    for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(w, t) });
    drawables.push({ y: state.player.y, fn: () => drawPlayer(state.player, t) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    // Particles and floating numbers.
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      text(f.text, f.x, f.y, 15, f.color, 'center', true);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Day/night: darkness with light cut out around the player and campfires.
    const dl = daylight(state.timeOfDay);
    if (dl < 0.97) {
      const dark = 1 - dl;
      lctx.setTransform(1, 0, 0, 1, 0, 0);
      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, VIEW.width, VIEW.height);
      lctx.fillStyle = `rgba(8, 12, 34, ${0.82 * dark})`;
      lctx.fillRect(0, 0, VIEW.width, VIEW.height);
      lctx.globalCompositeOperation = 'destination-out';
      const px = state.player.x - cam.x + shx;
      const py = state.player.y - cam.y + shy;
      const pr = lightRadius(state);
      let g = lctx.createRadialGradient(px, py, 10, px, py, pr);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(px, py, pr, 0, Math.PI * 2);
      lctx.fill();
      for (const b of state.buildings) {
        if (b.kind !== 'campfire') continue;
        const bx = b.x - cam.x;
        const by = b.y - cam.y;
        const br = 210;
        g = lctx.createRadialGradient(bx, by, 10, bx, by, br);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(0.6, 'rgba(0,0,0,0.8)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = g;
        lctx.beginPath();
        lctx.arc(bx, by, br, 0, Math.PI * 2);
        lctx.fill();
      }
      ctx.drawImage(lightCanvas, 0, 0);
      // Warm dusk tint.
      if (state.timeOfDay >= 0.55 && state.timeOfDay < 0.66) {
        ctx.fillStyle = 'rgba(255, 120, 40, 0.08)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      }
    }
    // Red warning vignette when wolves are close at night, or health is low.
    const danger = (isNight(state.timeOfDay) && state.wolvesNear) || state.player.hp < 30;
    if (danger && state.phase === 'play') {
      const pulse = 0.10 + Math.sin(t * 4) * 0.05;
      const g = ctx.createRadialGradient(640, 360, 240, 640, 360, 720);
      g.addColorStop(0, 'rgba(200,30,20,0)');
      g.addColorStop(1, `rgba(200,30,20,${pulse + 0.08})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    // Hurt flash.
    if (state.player.hurtFlash > 0) {
      ctx.fillStyle = `rgba(200,30,20,${state.player.hurtFlash * 0.35})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function drawSlotIcon(key, x, y, size) {
    const cx = x + size / 2;
    const cy = y + size / 2;
    if (key === 'wood') {
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(cx - 9, cy - 4, 18, 8);
      ctx.fillStyle = '#a8824a';
      ctx.fillRect(cx - 9, cy - 4, 18, 3);
    } else if (key === 'stone') {
      ctx.fillStyle = '#8d8d94';
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (key === 'berry') {
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.arc(cx - 4, cy + 2, 5, 0, Math.PI * 2);
      ctx.arc(cx + 4, cy - 2, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (key === 'mushroom') {
      ctx.fillStyle = '#efe3c8';
      ctx.fillRect(cx - 2, cy, 4, 7);
      ctx.fillStyle = '#d94f3d';
      ctx.beginPath();
      ctx.arc(cx, cy, 8, Math.PI, 0);
      ctx.fill();
    } else if (key === 'meal') {
      ctx.fillStyle = '#8a5f36';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 11, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9a2e';
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHud(state) {
    const p = state.player;
    // Top-left vitals.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(12, 10, 300, 62);
    bar(20, 18, 220, 20, p.hp / 100, PALETTE.barHealth, 'HP', `${Math.ceil(p.hp)}`);
    bar(20, 44, 220, 20, p.hunger / 100, PALETTE.barHunger, 'Food', `${Math.ceil(p.hunger)}`);
    if (state.inv.torch > 0) text(`Torch x${state.inv.torch}`, 252, 36, 14, '#ffd94d', 'left', true);
    // Top-center day + clock + celestial body.
    const night = isNight(state.timeOfDay);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(500, 10, 280, 40);
    const cx = 522;
    const cy = 30;
    if (night) {
      ctx.fillStyle = '#e8e8f0';
      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.arc(cx + 4, cy - 3, 8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 13, cy + Math.sin(a) * 13);
        ctx.lineTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17);
        ctx.stroke();
      }
    }
    text(`Day ${state.day} of ${WIN_DAY}`, 640, 30, 20, PALETTE.text, 'center', true);
    text(clockText(state), 640, 46, 14, PALETTE.muted, 'center');
    // Objective, top-right.
    const objective = state.day >= WIN_DAY
      ? 'Survive this last night!'
      : state.inv.wood < 5 ? 'Gather wood — chop trees (click)'
        : state.inv.stone < 3 ? 'Gather stone — mine rocks (click)'
          : !state.buildings.some((b) => b.kind === 'campfire') ? 'Build a campfire — press C'
            : night ? 'Night: stay near firelight!'
              : 'Gather, build, and be ready for night';
    text('Objective', 1268, 26, 13, PALETTE.muted, 'right', true);
    text(objective, 1268, 46, 15, '#ffd94d', 'right');
    // Hotbar.
    const regions = hotbarHitRegions();
    for (const r of regions) {
      const selected = state.selectedSlot === r.index;
      ctx.fillStyle = selected ? 'rgba(255,217,77,0.35)' : 'rgba(0,0,0,0.55)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = selected ? '#ffd94d' : '#5a6b4a';
      ctx.lineWidth = selected ? 3 : 2;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      drawSlotIcon(r.key, r.x, r.y + 2, r.w);
      text(String(state.inv[r.key]), r.x + r.w - 6, r.y + r.h - 6, 15, '#ffffff', 'right', true);
      text(String(r.index + 1), r.x + 6, r.y + 16, 12, PALETTE.muted, 'left', true);
    }
    text('Click a tree, rock or bush to gather · E to interact · C to craft · 1-5 eat/use', 640, 712, 13, 'rgba(242,240,228,0.75)', 'center');
    // Toast message.
    if (state.message) {
      text(state.message, 640, 96, 16, '#ffffff', 'center', true);
    }
    // Banner.
    if (state.banner) {
      const a = Math.min(1, state.banner.timer);
      ctx.globalAlpha = a;
      text(state.banner.text, 640, 150, 34, '#ffd94d', 'center', true);
      if (state.banner.sub) text(state.banner.sub, 640, 178, 17, '#ffffff', 'center');
      ctx.globalAlpha = 1;
    }
    drawMinimap(state);
    if (state.craftOpen) drawCraftPanel(state);
  }

  function drawMinimap(state) {
    const mw = 168;
    const mh = 112;
    const mx = VIEW.width - mw - 14;
    const my = VIEW.height - mh - 86;
    const sx = mw / WORLD.width;
    const sy = mh / WORLD.height;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
    ctx.fillStyle = '#4c7430';
    ctx.fillRect(mx, my, mw, mh);
    ctx.fillStyle = '#3f7fa8';
    ctx.beginPath();
    ctx.ellipse(mx + state.pond.x * sx, my + state.pond.y * sy, state.pond.rx * sx, state.pond.ry * sy, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const b of state.buildings) {
      ctx.fillStyle = b.kind === 'campfire' ? '#ff9a2e' : b.kind === 'shelter' ? '#d9b45a' : '#a8824a';
      ctx.fillRect(mx + b.x * sx - 2, my + b.y * sy - 2, 4, 4);
    }
    for (const w of state.wolves) {
      ctx.fillStyle = '#ff5a3c';
      ctx.beginPath();
      ctx.arc(mx + w.x * sx, my + w.y * sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(mx + state.cam.x * sx, my + state.cam.y * sy, 1280 * sx, 720 * sy);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx + state.player.x * sx, my + state.player.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCraftPanel(state) {
    const P = CRAFT_PANEL;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(P.x, P.y, P.w, P.h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(P.x, P.y, P.w, P.h);
    text('Crafting — C to close', P.x + 16, P.y + 30, 18, PALETTE.text, 'left', true);
    const regions = recipeHitRegions();
    RECIPES.forEach((r, i) => {
      const rg = regions[i];
      const afford = Object.entries(r.cost).every(([item, n]) => state.inv[item] >= n);
      ctx.fillStyle = afford ? 'rgba(126,217,87,0.12)' : 'rgba(0,0,0,0.3)';
      ctx.fillRect(rg.x, rg.y, rg.w, rg.h);
      ctx.strokeStyle = afford ? '#7ed957' : '#3a4a33';
      ctx.lineWidth = 1;
      ctx.strokeRect(rg.x, rg.y, rg.w, rg.h);
      text(`${r.key}. ${r.name}`, rg.x + 10, rg.y + 24, 16, afford ? '#ffffff' : PALETTE.muted, 'left', true);
      const cost = Object.entries(r.cost).map(([item, n]) => `${n} ${SLOT_LABELS[item]}`).join(' + ');
      const have = Object.entries(r.cost).map(([item, n]) => `${state.inv[item]}/${n}`).join('  ');
      text(cost, rg.x + 10, rg.y + 44, 13, afford ? '#ffd94d' : '#b8c4a8', 'left');
      text(have, rg.x + rg.w - 10, rg.y + 44, 13, afford ? '#7ed957' : '#e5534b', 'right');
      text(r.desc, rg.x + 10, rg.y + 62, 12, PALETTE.muted, 'left');
    });
    text('Click a recipe to build it in front of you.', P.x + 16, P.y + P.h - 10, 12, PALETTE.muted, 'left');
  }

  function drawPanelScreen(title, lines, prompt, accent) {
    ctx.fillStyle = 'rgba(8, 12, 8, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const w = 640;
    const h = 120 + lines.length * 32 + 70;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    text(title, 640, y + 64, 46, accent || PALETTE.text, 'center', true);
    lines.forEach((line, i) => {
      text(line, 640, y + 116 + i * 32, 19, line.startsWith('—') ? PALETTE.muted : PALETTE.text, 'center');
    });
    text(prompt, 640, y + h - 28, 19, '#ffd94d', 'center', true);
  }

  function draw(state, t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#10160e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
    stateRef = state;
    drawWorld(state, t);
    if (state.phase === 'title') {
      drawPanelScreen('THORNVALE', [
        'A forager\'s survival game. Gather by day,',
        'build by dusk, and outlast the gloomwolves.',
        '',
        'WASD / arrows — move    Click — gather, chop, attack',
        'E — pick up / cook at a campfire    C — crafting',
        '1-5 — eat food from your pack    Esc — pause    M — mute',
        '',
        'Survive 5 days to win. Hunger falls; eat berries,',
        'or cook them into roasted meals at a campfire.',
      ], 'Click or press Enter to begin');
      return;
    }
    if (state.phase === 'help') {
      drawPanelScreen('How to survive', [
        '1. Click trees, rocks and bushes to gather wood,',
        '   stone, berries and mushrooms.',
        '2. Press C and build a campfire before nightfall.',
        '3. Eat with keys 3, 4 or 5. Cook berries at the fire (E).',
        '4. At night, gloomwolves hunt you. Stay near firelight,',
        '   hide behind spike fences, or swing your hatchet.',
        '5. A shelter heals you at night. Survive 5 days to win.',
      ], 'Click or press Enter to play');
      return;
    }
    drawHud(state);
    if (state.phase === 'paused') {
      drawPanelScreen('Paused', ['The wolves wait. So does the hunger.'], 'Press Esc or click to resume');
    } else if (state.phase === 'over') {
      const s = state.stats;
      drawPanelScreen('You did not survive', [
        `Days survived: ${state.day} of ${WIN_DAY}`,
        `Gathered: ${s.wood} wood, ${s.stone} stone, ${s.berry} berries, ${s.mushroom} mushrooms`,
        `Meals cooked: ${s.mealsCooked}   Wolves driven off: ${s.wolvesSlain}   Built: ${s.crafted}`,
        '— The thorns keep the valley. Try again. —',
      ], 'Press R or click to try again', '#e5534b');
    } else if (state.phase === 'won') {
      const s = state.stats;
      drawPanelScreen('You survived Thornvale!', [
        `Five days and five nights — the valley is yours.`,
        `Gathered: ${s.wood} wood, ${s.stone} stone, ${s.berry} berries, ${s.mushroom} mushrooms`,
        `Meals cooked: ${s.mealsCooked}   Wolves driven off: ${s.wolvesSlain}   Built: ${s.crafted}`,
        '— Dawn breaks on a forager who endured. —',
      ], 'Press R or click to play again', '#ffd94d');
    }
  }

  return { draw };
}
