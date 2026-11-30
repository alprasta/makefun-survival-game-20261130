// Keyboard + mouse input. Held keys give a movement vector; one-shot presses
// (craft, interact, hotbar, pause, mute, restart) are queued and taken once by
// the loop, so a press between two frames is never lost or counted twice.
export const ACTION_CONFIRM = 1 << 0;
export const ACTION_PAUSE = 1 << 1;
export const ACTION_CRAFT = 1 << 2;
export const ACTION_INTERACT = 1 << 3;
export const ACTION_MUTE = 1 << 4;
export const ACTION_RESTART = 1 << 5;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  const clicks = [];
  const mouse = { x: 640, y: 360, inside: false };
  const hotbarKeys = [];

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
    held.add(event.code);
    if (event.repeat) return;
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    else if (event.code === 'Escape' || event.code === 'KeyP') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyC' || event.code === 'Tab') { actions |= ACTION_CRAFT; event.preventDefault(); }
    else if (event.code === 'KeyE') actions |= ACTION_INTERACT;
    else if (event.code === 'KeyM') actions |= ACTION_MUTE;
    else if (event.code === 'KeyR') actions |= ACTION_RESTART;
    else if (/^Digit[1-5]$/.test(event.code)) hotbarKeys.push(Number(event.code.slice(5)));
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => { held.delete(event.code); });
  window.addEventListener('blur', () => { held.clear(); });

  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
    clicks.push(p);
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => { mouse.inside = false; });

  return {
    mouse,
    /** Normalised WASD / arrow movement vector. */
    moveVector() {
      let x = 0;
      let y = 0;
      for (const c of held) {
        if (LEFT.has(c)) x -= 1;
        if (RIGHT.has(c)) x += 1;
        if (UP.has(c)) y -= 1;
        if (DOWN.has(c)) y += 1;
      }
      if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    takeHotbarKeys() {
      return hotbarKeys.splice(0, hotbarKeys.length);
    },
  };
}
