// The screenshot scenes behind ?shot=day|build|night|dawn. Each one builds a real
// game state with the same placement / gather / craft calls the player uses, then
// steps the real simulation forward a fixed number of ticks, so the frame is what
// real play looks like — and the same seed always gives the same frame.
import { STEP, WORLD } from './config.js';
import {
  createState, update, hitNode, tryCraft, nearestNode, nearestBuilding,
  showBanner, addParticles,
} from './world.js';

function runSteps(state, seconds, audio) {
  for (let i = 0; i < seconds / STEP; i += 1) update(state, STEP, { x: 0, y: 0 }, audio);
}

/** Put the player beside the nearest tree, facing it. */
function parkPlayer(state, audio) {
  const p = state.player;
  const trees = state.nodes.filter((n) => n.kind === 'tree' && n.alive);
  let tree = null;
  let bestD = 500;
  for (const t of trees) {
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    if (d < bestD) { bestD = d; tree = t; }
  }
  if (!tree) tree = nearestNode(state, p.x, p.y, 400);
  if (tree) {
    p.x = tree.x - 70;
    p.y = tree.y + 40;
    p.fx = 1;
    p.fy = 0;
  }
  void audio;
  return tree;
}

/** Give the player a campfire + shelter, placed in clear directions away from the tree. */
function buildCamp(state, audio) {
  const p = state.player;
  p.fx = 0;
  p.fy = 1;
  state.inv.wood += 30;
  state.inv.stone += 20;
  tryCraft(state, 'campfire', audio);
  p.fx = -1;
  p.fy = 0;
  tryCraft(state, 'shelter', audio);
  p.fx = 1;
  p.fy = 0;
}

function placeFences(state, audio, count) {
  const p = state.player;
  const fire = nearestBuilding(state, 'campfire', p.x, p.y, 900) || { x: p.x, y: p.y };
  const homeX = p.x;
  const homeY = p.y;
  const angles = [0, -Math.PI / 2, Math.PI / 2, Math.PI];
  for (let i = 0; i < count; i += 1) {
    const a = angles[i % angles.length];
    // Step out from the campfire, face away from it, and spike the ground there.
    p.x = fire.x + Math.cos(a) * 170;
    p.y = fire.y + Math.sin(a) * 170;
    p.fx = Math.cos(a);
    p.fy = Math.sin(a);
    state.inv.wood += 4;
    tryCraft(state, 'fence', audio);
  }
  p.x = homeX;
  p.y = homeY;
  p.fx = 1;
  p.fy = 0;
}

/** Bright day: mid-chop at a tree, leaves in the air, camp + shelter built, a wolf at the edge. */
function stageDay(state, audio) {
  state.phase = 'play';
  state.timeOfDay = 0.28;
  state.day = 1;
  const tree = parkPlayer(state, audio);
  buildCamp(state, audio);
  state.inv = { wood: 12, stone: 7, berry: 6, mushroom: 3, meal: 1, torch: 0 };
  // Two real chops: leaves fly and the tree's HP bar shows.
  if (tree) {
    hitNode(state, tree, audio);
    hitNode(state, tree, audio);
    addParticles(state, tree.x, tree.y - 24, 'leaf', 10);
  }
  // A lone wolf prowls at the edge of the screen, as on day one it sometimes does.
  state.wolves.push({
    x: state.player.x + 480, y: state.player.y - 180, hp: 60, flash: 0,
    attackCd: 0, growlCd: 5, speed: 96, phase: 1.2,
  });
  runSteps(state, 0.6, audio);
  showBanner(state, 'Day 1 — gather before nightfall', 'Chop wood, mine stone, build a campfire.', 99);
  return state;
}

/** Golden hour: fresh campfire, shelter and fences, crafting panel open. */
function stageBuild(state, audio) {
  state.phase = 'play';
  state.timeOfDay = 0.56; // golden hour, just before dusk
  state.day = 2;
  parkPlayer(state, audio);
  buildCamp(state, audio);
  placeFences(state, audio, 2);
  state.inv = { wood: 18, stone: 12, berry: 9, mushroom: 4, meal: 2, torch: 0 };
  state.craftOpen = true;
  state.selectedSlot = 0;
  runSteps(state, 0.5, audio);
  showBanner(state, 'Day 2 — camp takes shape', 'Craft a torch before the dark comes.', 99);
  return state;
}

/** Full night: campfire glow + torch, three gloomwolves closing in, red vignette. */
function stageNight(state, audio) {
  state.phase = 'play';
  state.timeOfDay = 0.74;
  state.day = 3;
  state.player.hp = 62;
  state.player.hunger = 48;
  parkPlayer(state, audio);
  buildCamp(state, audio);
  placeFences(state, audio, 1);
  state.inv = { wood: 9, stone: 5, berry: 4, mushroom: 2, meal: 1, torch: 1 };
  // The staged wolves are the night's pack — don't let the night-entry hook spawn a second one.
  state.nightSpawned = true;
  state.wasNight = true;
  // Three wolves closing in from different sides, near enough for the red vignette.
  const p = state.player;
  const spots = [[-260, -140], [300, 120], [240, -200]];
  for (const [dx, dy] of spots) {
    state.wolves.push({
      x: p.x + dx, y: p.y + dy, hp: 60, flash: 0,
      attackCd: 0, growlCd: 8, speed: 102, phase: dx,
    });
  }
  state.wolvesNear = true;
  runSteps(state, 0.9, audio);
  showBanner(state, 'Night falls — wolves stir', 'Stay near firelight. Your hatchet is ready.', 99);
  return state;
}

/** Dawn of day 5: sunrise, embers, a full pack, the final night survived. */
function stageDawn(state, audio) {
  state.phase = 'play';
  state.timeOfDay = 0.02; // first light of the morning of day 5
  state.day = 5;
  state.player.hp = 88;
  state.player.hunger = 74;
  parkPlayer(state, audio);
  buildCamp(state, audio);
  placeFences(state, audio, 3);
  state.inv = { wood: 24, stone: 15, berry: 12, mushroom: 8, meal: 4, torch: 1 };
  runSteps(state, 0.7, audio);
  showBanner(state, 'Day 5 — you survived the night', 'One more day. Hold the valley.', 99);
  return state;
}

/**
 * Build `state` into the named scene (day, build, night, dawn; any other name is day)
 * and return it. The audio object is a silent stand-in during staging.
 */
export function stageShot(name, state, audio) {
  if (name === 'build') return stageBuild(state, audio);
  if (name === 'night') return stageNight(state, audio);
  if (name === 'dawn') return stageDawn(state, audio);
  return stageDay(state, audio);
}

export { createState, WORLD };
