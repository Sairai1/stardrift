// Input: keyboard thrust and mining, mouse click to set a course, and the confirm / pause
// actions. The thrust vector it returns is the same shape the screenshot autopilot makes,
// so the live game and the staged scenes fly on the same rules.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let waypoint = null;
  let mineHeld = false;

  function toGame(e) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const ox = (rect.width - 1280 * scale) / 2;
    const oy = (rect.height - 720 * scale) / 2;
    return { x: (e.clientX - rect.left - ox) / scale, y: (e.clientY - rect.top - oy) / scale };
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.key.toLowerCase());
    if (e.key === ' ' || e.key === 'Enter') actions |= ACTION_CONFIRM;
    if (e.key.toLowerCase() === 'p' || e.key === 'Escape') actions |= ACTION_PAUSE;
    if (e.key === ' ') mineHeld = true;
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
    if (e.key === ' ') mineHeld = false;
  });
  canvas.addEventListener('pointerdown', (e) => {
    waypoint = toGame(e);
    actions |= ACTION_CONFIRM;
  });

  function direction(ship) {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    if (x === 0 && y === 0 && waypoint && ship) {
      const dx = waypoint.x - ship.x;
      const dy = waypoint.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d > 24) {
        x = dx / d;
        y = dy / d;
      } else {
        waypoint = null;
      }
    }
    return { x, y, mine: mineHeld || keys.has(' ') };
  }

  function takeActions() {
    const out = actions;
    actions = 0;
    return out;
  }

  function clearWaypoint() {
    waypoint = null;
  }

  return { direction, takeActions, clearWaypoint };
}
