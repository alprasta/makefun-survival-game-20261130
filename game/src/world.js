// Thornvale's simulation: seeded map, gathering, crafting, wolves, day/night,
// hunger and health. Everything here is plain state + functions so the staged
// screenshot scenes can drive the exact same code the player uses.
import { WORLD, PLAYER, VITALS, NODE, FOOD, RECIPES, WOLF, DAY_LENGTH, WIN_DAY } from './config.js';
import { createRandom } from './random.js';

export const SLOTS = ['wood', 'stone', 'berry', 'mushroom', 'meal'];
export const SLOT_LABELS = { wood: 'Wood', stone: 'Stone', berry: 'Berries', mushroom: 'Mushroom', meal: 'Roasted Meal' };

function inPond(state, x, y, margin) {
  const p = state.pond;
  const dx = (x - p.x) / (p.rx + margin);
  const dy = (y - p.y) / (p.ry + margin);
  return dx * dx + dy * dy < 1;
}

function scatterNode(rng, state, kind, count) {
  const made = [];
  let guard = 0;
  while (made.length < count && guard < count * 40) {
    guard += 1;
    const x = rng.range(70, WORLD.width - 70);
    const y = rng.range(70, WORLD.height - 70);
    if (Math.hypot(x - WORLD.width / 2, y - WORLD.height / 2) < 150) continue;
    if (inPond(state, x, y, 46)) continue;
    if (made.some((n) => Math.hypot(n.x - x, n.y - y) < 70)) continue;
    const cfg = NODE[kind];
    made.push({
      kind, x, y, hp: cfg.hp, maxHp: cfg.hp, alive: true, respawn: 0,
      shake: 0, flash: 0, sway: rng.range(0, Math.PI * 2), size: rng.range(0.85, 1.2),
    });
  }
  return made;
}

export function createState(seed) {
  const rng = createRandom(seed);
  const state = {
    seed,
    rng,
    phase: 'title', // title | help | play | paused | over | won
    day: 1,
    timeOfDay: 0.08, // 0 = dawn, 0.55 = dusk, 0.62..0.93 = night
    elapsed: 0,
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2, fx: 0, fy: 1,
      hp: 100, hunger: 100, swing: 0, hurtFlash: 0,
      moving: false, walkPhase: 0,
    },
    inv: { wood: 0, stone: 0, berry: 0, mushroom: 0, meal: 0, torch: 0 },
    nodes: [],
    buildings: [],
    wolves: [],
    particles: [],
    floaters: [],
    cam: { x: 0, y: 0 },
    stats: { wood: 0, stone: 0, berry: 0, mushroom: 0, mealsCooked: 0, wolvesSlain: 0, crafted: 0 },
    banner: null,
    message: '',
    messageTimer: 0,
    craftOpen: false,
    selectedSlot: 2,
    shake: 0,
    nightSpawned: false,
    wasNight: false,
    wolvesNear: false,
    bestDays: 0,
  };
  // The pond sits away from the spawn clearing so the first minutes are on dry land.
  state.pond = {
    x: rng.range(420, 700), y: rng.range(300, 520),
    rx: rng.range(150, 190), ry: rng.range(95, 125),
  };
  state.nodes = [
    ...scatterNode(rng, state, 'tree', 46),
    ...scatterNode(rng, state, 'rock', 26),
    ...scatterNode(rng, state, 'berry', 20),
    ...scatterNode(rng, state, 'mushroom', 16),
  ];
  state.flowers = [];
  for (let i = 0; i < 90; i += 1) {
    const x = rng.range(50, WORLD.width - 50);
    const y = rng.range(50, WORLD.height - 50);
    if (inPond(state, x, y, 10)) continue;
    state.flowers.push({ x, y, color: rng.pick(['#e8a0c8', '#f2d54c', '#ffffff', '#c8a0e8']), phase: rng.range(0, 6.28) });
  }
  state.tufts = [];
  for (let i = 0; i < 260; i += 1) {
    const x = rng.range(40, WORLD.width - 40);
    const y = rng.range(40, WORLD.height - 40);
    if (inPond(state, x, y, 6)) continue;
    state.tufts.push({ x, y, shade: rng.range(-8, 10), lean: rng.range(-0.25, 0.25) });
  }
  updateCamera(state);
  return state;
}

/** 1.0 in full daylight, ~0.22 in the deep night, with dawn/dusk ramps. */
export function daylight(t) {
  if (t < 0.05) return 0.45 + (t / 0.05) * 0.55; // dawn
  if (t < 0.55) return 1;
  if (t < 0.62) return 1 - ((t - 0.55) / 0.07) * 0.78; // dusk
  if (t < 0.93) return 0.22; // night
  return 0.22 + ((t - 0.93) / 0.07) * 0.23; // pre-dawn lift
}

export function isNight(t) {
  return t >= 0.62 && t < 0.93;
}

export function clockText(state) {
  // Day starts at 06:00; the fraction maps onto a 24h clock.
  const mins = Math.floor(((state.timeOfDay * 24 + 6) % 24) * 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function lightRadius(state) {
  return 150 + state.inv.torch * 110;
}

export function updateCamera(state) {
  const p = state.player;
  state.cam.x = Math.max(0, Math.min(WORLD.width - 1280, p.x - 640));
  state.cam.y = Math.max(0, Math.min(WORLD.height - 720, p.y - 360));
}

export function showBanner(state, text, sub, seconds = 3.2) {
  state.banner = { text, sub: sub || '', timer: seconds };
}

export function showMessage(state, text, seconds = 2.6) {
  state.message = text;
  state.messageTimer = seconds;
}

export function addParticles(state, x, y, kind, count) {
  for (let i = 0; i < count; i += 1) {
    const a = state.rng.range(0, Math.PI * 2);
    const sp = state.rng.range(30, 130);
    const colors = {
      leaf: ['#4a8a35', '#2f6b2a', '#7ab54a'],
      stone: ['#8d8d94', '#6e6e75', '#b8b8bf'],
      spark: ['#ff9a2e', '#ffd94d', '#ff5a2e'],
      berry: ['#c0392b', '#e05a4a'],
      blood: ['#a02020', '#c03030'],
      heal: ['#7ed957', '#a8e88a'],
    }[kind] || ['#ffffff'];
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'leaf' ? 40 : 0),
      life: state.rng.range(0.4, 0.9), max: 0.9,
      color: state.rng.pick(colors), size: state.rng.range(2.5, 5.5),
      grav: kind === 'leaf' ? 60 : 260,
    });
  }
  if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320);
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color || '#ffffff', life: 1.1, max: 1.1 });
  if (state.floaters.length > 24) state.floaters.shift();
}

export function nearestNode(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const n of state.nodes) {
    if (!n.alive) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

export function nearestWolf(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - x, w.y - y);
    if (d < bestD) { bestD = d; best = w; }
  }
  return best;
}

export function nearestBuilding(state, kind, x, y, range) {
  let best = null;
  let bestD = range;
  for (const b of state.buildings) {
    if (kind && b.kind !== kind) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

/** One hit on a resource node: shake, flash, particles, yield when it breaks. */
export function hitNode(state, node, audio) {
  if (!node || !node.alive) return false;
  node.hp -= 1;
  node.shake = 1;
  node.flash = 0.18;
  const cfg = NODE[node.kind];
  if (node.kind === 'tree') { addParticles(state, node.x, node.y - 20, 'leaf', 7); audio?.chop(); }
  else if (node.kind === 'rock') { addParticles(state, node.x, node.y, 'stone', 6); audio?.mine(); }
  else { addParticles(state, node.x, node.y - 6, 'berry', 5); audio?.pickup(); }
  if (node.hp > 0) {
    addFloater(state, node.x, node.y - 34, `${node.hp}/${node.maxHp}`, '#ffffff');
    return true;
  }
  node.alive = false;
  node.respawn = cfg.respawn;
  const got = cfg.yield;
  state.inv[cfg.item] += got;
  state.stats[cfg.item] += got;
  addFloater(state, node.x, node.y - 40, `+${got} ${SLOT_LABELS[cfg.item]}`, '#ffd94d');
  if (node.kind === 'tree') addParticles(state, node.x, node.y - 24, 'leaf', 14);
  else if (node.kind === 'rock') addParticles(state, node.x, node.y, 'stone', 10);
  audio?.pickup();
  return true;
}

/** Click in the world: attack a wolf, gather a node, or swing at air. */
export function handleClick(state, wx, wy, audio) {
  if (state.phase !== 'play') return;
  const p = state.player;
  p.swing = 0.28;
  const wolf = nearestWolf(state, wx, wy, PLAYER.attackRange + 30);
  const wolfNearPlayer = wolf && Math.hypot(wolf.x - p.x, wolf.y - p.y) <= PLAYER.attackRange + 26;
  if (wolfNearPlayer) {
    const dx = wolf.x - p.x;
    const dy = wolf.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    p.fx = dx / d;
    p.fy = dy / d;
    wolf.hp -= WOLF.hatchetDamage;
    wolf.x += (dx / d) * 26;
    wolf.y += (dy / d) * 26;
    wolf.flash = 0.2;
    addParticles(state, wolf.x, wolf.y, 'blood', 8);
    addFloater(state, wolf.x, wolf.y - 26, `-${WOLF.hatchetDamage}`, '#ff8a7a');
    audio?.swing();
    if (wolf.hp <= 0) {
      state.wolves.splice(state.wolves.indexOf(wolf), 1);
      state.stats.wolvesSlain += 1;
      addParticles(state, wolf.x, wolf.y, 'blood', 18);
      addFloater(state, wolf.x, wolf.y - 30, 'Wolf driven off!', '#7ed957');
      audio?.wolfDie();
    }
    return;
  }
  const node = nearestNode(state, p.x, p.y, PLAYER.gatherRange);
  const clickedNearNode = node && Math.hypot(node.x - wx, node.y - wy) < 60;
  if (node && (clickedNearNode || Math.hypot(node.x - p.x, node.y - p.y) < PLAYER.gatherRange)) {
    const dx = node.x - p.x;
    const dy = node.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    p.fx = dx / d;
    p.fy = dy / d;
    hitNode(state, node, audio);
    return;
  }
  audio?.swing();
}

/** E: gather the nearest node in reach, or cook a meal at a campfire. */
export function interact(state, audio) {
  if (state.phase !== 'play') return;
  const p = state.player;
  const node = nearestNode(state, p.x, p.y, PLAYER.pickupRange);
  if (node) { hitNode(state, node, audio); return; }
  const fire = nearestBuilding(state, 'campfire', p.x, p.y, 110);
  if (fire) {
    if (state.inv.berry > 0) {
      state.inv.berry -= 1;
      state.inv.meal += 1;
      state.stats.mealsCooked += 1;
      addParticles(state, fire.x, fire.y - 8, 'spark', 10);
      addFloater(state, fire.x, fire.y - 40, '+1 Roasted Meal', '#ffd94d');
      showMessage(state, 'Cooked a roasted meal at the campfire.');
      audio?.craft();
    } else {
      showMessage(state, 'You need berries to cook. Pick berry bushes first.');
    }
    return;
  }
  showMessage(state, 'Nothing to gather here. Walk up to a tree, rock or bush.');
}

export function eatSlot(state, slotIndex, audio) {
  if (state.phase !== 'play') return;
  const key = SLOTS[slotIndex];
  const food = FOOD[key];
  if (!food) { state.selectedSlot = slotIndex; return; }
  if (state.inv[key] <= 0) {
    showMessage(state, `No ${food.label} left.`);
    return;
  }
  state.inv[key] -= 1;
  const p = state.player;
  p.hunger = Math.min(100, p.hunger + food.hunger);
  p.hp = Math.min(100, p.hp + food.health);
  addFloater(state, p.x, p.y - 34, `+${food.hunger} hunger`, '#7ed957');
  addParticles(state, p.x, p.y - 10, 'heal', 6);
  audio?.eat();
}

export function canAfford(state, recipe) {
  return Object.entries(recipe.cost).every(([item, n]) => state.inv[item] >= n);
}

export function tryCraft(state, recipeId, audio) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  if (!canAfford(state, recipe)) {
    const missing = Object.entries(recipe.cost)
      .filter(([item, n]) => state.inv[item] < n)
      .map(([item, n]) => `${n - state.inv[item]} more ${SLOT_LABELS[item]}`)
      .join(', ');
    showMessage(state, `Need ${missing} for a ${recipe.name}.`);
    return false;
  }
  for (const [item, n] of Object.entries(recipe.cost)) state.inv[item] -= n;
  const p = state.player;
  if (recipeId === 'torch') {
    state.inv.torch += 1;
    showMessage(state, 'Torch lit. Your light reaches further at night.');
  } else {
    const px = p.x + p.fx * 72;
    const py = p.y + p.fy * 72;
    const radius = recipeId === 'shelter' ? 52 : recipeId === 'campfire' ? 30 : 24;
    const blocked = state.buildings.some((b) => Math.hypot(b.x - px, b.y - py) < radius + 34)
      || state.nodes.some((n) => n.alive && Math.hypot(n.x - px, n.y - py) < radius + 26)
      || px < 50 || py < 50 || px > WORLD.width - 50 || py > WORLD.height - 50
      || inPond(state, px, py, 20);
    if (blocked) {
      for (const [item, n] of Object.entries(recipe.cost)) state.inv[item] += n;
      showMessage(state, 'No room to build here — step somewhere clear.');
      return false;
    }
    state.buildings.push({ kind: recipeId, x: px, y: py, r: radius, born: state.elapsed });
    addParticles(state, px, py, 'spark', 10);
    showMessage(state, `${recipe.name} built.`);
  }
  state.stats.crafted += 1;
  audio?.craft();
  return true;
}

function spawnWolves(state, audio) {
  const count = Math.min(2 + (state.day - 1), 4);
  const p = state.player;
  for (let i = 0; i < count; i += 1) {
    const a = state.rng.range(0, Math.PI * 2);
    const r = state.rng.range(480, 620);
    const x = Math.max(60, Math.min(WORLD.width - 60, p.x + Math.cos(a) * r));
    const y = Math.max(60, Math.min(WORLD.height - 60, p.y + Math.sin(a) * r));
    state.wolves.push({
      x, y, hp: WOLF.hp, flash: 0, attackCd: 0, growlCd: state.rng.range(1, 4),
      speed: WOLF.speed + WOLF.speedPerDay * (state.day - 1),
      phase: state.rng.range(0, 6.28),
    });
  }
  if (count > 0) audio?.growl();
}

function hurtPlayer(state, dmg, audio) {
  const p = state.player;
  p.hp -= dmg;
  p.hurtFlash = 0.45;
  state.shake = 9;
  addFloater(state, p.x, p.y - 34, `-${dmg}`, '#ff6a5a');
  addParticles(state, p.x, p.y, 'blood', 8);
  audio?.hurt();
  if (p.hp <= 0) {
    p.hp = 0;
    state.phase = 'over';
    state.craftOpen = false;
    audio?.lose();
  }
}

function stepWolves(state, dt, audio) {
  const p = state.player;
  const night = isNight(state.timeOfDay);
  state.wolvesNear = false;
  for (const w of state.wolves) {
    w.flash = Math.max(0, w.flash - dt);
    w.attackCd = Math.max(0, w.attackCd - dt);
    w.growlCd -= dt;
    if (w.growlCd <= 0) { w.growlCd = state.rng.range(6, 12); audio?.growl(); }
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 420) state.wolvesNear = true;
    // Campfire light drives wolves back; fences block them outright.
    const fire = nearestBuilding(state, 'campfire', w.x, w.y, WOLF.fireScareRadius);
    let mx;
    let my;
    if (fire) {
      const fx = w.x - fire.x;
      const fy = w.y - fire.y;
      const fd = Math.hypot(fx, fy) || 1;
      mx = (fx / fd) * w.speed * 0.75;
      my = (fy / fd) * w.speed * 0.75;
    } else {
      mx = (dx / d) * w.speed;
      my = (dy / d) * w.speed;
    }
    w.x += mx * dt;
    w.y += my * dt;
    for (const b of state.buildings) {
      if (b.kind !== 'fence') continue;
      const bx = w.x - b.x;
      const by = w.y - b.y;
      const bd = Math.hypot(bx, by);
      if (bd < b.r + 14 && bd > 0.01) {
        w.x = b.x + (bx / bd) * (b.r + 14);
        w.y = b.y + (by / bd) * (b.r + 14);
      }
    }
    w.x = Math.max(30, Math.min(WORLD.width - 30, w.x));
    w.y = Math.max(30, Math.min(WORLD.height - 30, w.y));
    if (d < 38 && w.attackCd <= 0) {
      w.attackCd = WOLF.attackCooldown;
      hurtPlayer(state, WOLF.damage, audio);
    }
  }
  if (!night && state.wolves.length > 0 && state.timeOfDay > 0.93) {
    // Dawn breaks the hunt: surviving wolves melt back into the trees.
    state.wolves.length = 0;
  }
}

function stepParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const pt = state.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { state.particles.splice(i, 1); continue; }
    pt.vy += pt.grav * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
  }
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const f = state.floaters[i];
    f.life -= dt;
    f.y -= 26 * dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }
}

export function update(state, dt, move, audio) {
  if (state.phase !== 'play') return;
  state.elapsed += dt;
  const p = state.player;

  // Movement, clamped to the world; the pond slows wading.
  const inWater = inPond(state, p.x, p.y, 0);
  const speed = PLAYER.speed * (inWater ? 0.55 : 1);
  p.moving = move.x !== 0 || move.y !== 0;
  if (p.moving) {
    p.fx = move.x;
    p.fy = move.y;
    p.x = Math.max(24, Math.min(WORLD.width - 24, p.x + move.x * speed * dt));
    p.y = Math.max(24, Math.min(WORLD.height - 24, p.y + move.y * speed * dt));
    p.walkPhase += dt * 11;
  }
  p.swing = Math.max(0, p.swing - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  state.shake = Math.max(0, state.shake - dt * 26);

  // Day / night.
  state.timeOfDay += dt / DAY_LENGTH;
  if (state.timeOfDay >= 1) {
    state.timeOfDay -= 1;
    state.day += 1;
    state.nightSpawned = false;
    if (state.day > WIN_DAY) {
      state.phase = 'won';
      state.craftOpen = false;
      audio?.win();
      return;
    }
    showBanner(state, `Day ${state.day} — you survived the night`, 'The sun rises over Thornvale. Keep gathering.', 3.6);
    audio?.chime();
  }
  const night = isNight(state.timeOfDay);
  if (night && !state.wasNight) {
    showBanner(state, 'Night falls — wolves stir', 'Stay near firelight. Your hatchet is ready.', 3.6);
    audio?.nightChime();
  }
  if (night && !state.nightSpawned) {
    state.nightSpawned = true;
    spawnWolves(state, audio);
  }
  state.wasNight = night;

  // Hunger, health, shelter.
  p.hunger = Math.max(0, p.hunger - VITALS.hungerDrain * dt);
  if (p.hunger <= 0) p.hp -= VITALS.starveRate * dt;
  else if (p.hunger > 60) p.hp = Math.min(100, p.hp + VITALS.regenRate * dt);
  if (night && nearestBuilding(state, 'shelter', p.x, p.y, 130)) {
    p.hp = Math.min(100, p.hp + VITALS.shelterHeal * dt);
  }
  if (p.hp <= 0) {
    p.hp = 0;
    state.phase = 'over';
    state.craftOpen = false;
    audio?.lose();
    return;
  }

  // Campfire embers drift up while it burns.
  for (const b of state.buildings) {
    if (b.kind === 'campfire' && state.rng.next() < dt * 6) {
      addParticles(state, b.x + state.rng.range(-8, 8), b.y - 6, 'spark', 1);
    }
  }

  // Nodes shake off their hit flash and slowly regrow.
  for (const n of state.nodes) {
    n.shake = Math.max(0, n.shake - dt * 4);
    n.flash = Math.max(0, n.flash - dt);
    if (!n.alive) {
      n.respawn -= dt;
      if (n.respawn <= 0) {
        n.alive = true;
        n.hp = n.maxHp;
        addParticles(state, n.x, n.y - 10, 'leaf', 6);
      }
    }
  }

  stepWolves(state, dt, audio);
  stepParticles(state, dt);
  if (state.banner) {
    state.banner.timer -= dt;
    if (state.banner.timer <= 0) state.banner = null;
  }
  if (state.messageTimer > 0) {
    state.messageTimer -= dt;
    if (state.messageTimer <= 0) state.message = '';
  }
  updateCamera(state);
}
