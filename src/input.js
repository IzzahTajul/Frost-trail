// Manual press-and-hold movement.
//
// Every control (keyboard, on-screen D-pad, thumb-drag on the canvas) pushes a direction onto one
// ordered `held` list while it is held and removes it the moment it is released. The most recently
// pressed direction moves the fox; when the list is empty the fox halts on the spot.
//
// setupInput(onDirection, onActionKey, onDash, onHeldChange)
//   onDirection(dx, dz)   a direction was newly pressed (feeds the game's 2-step pre-turn queue)
//   onActionKey(source)   'enter' | 'space'
//   onDash()              Shift / DASH button
//   onHeldChange(list)    the full ordered held list changed (oldest -> newest)
// Returns { clearHeld, getHeld } so main.js can reset the input on pause / blur / tab switch.

const DIRS = {
  up: { dx: 0, dz: -1 },
  down: { dx: 0, dz: 1 },
  left: { dx: -1, dz: 0 },
  right: { dx: 1, dz: 0 },
};

const KEY_TO_DIR = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  W: 'up',
  s: 'down',
  S: 'down',
  a: 'left',
  A: 'left',
  d: 'right',
  D: 'right',
};

// Touches that start on these must not steer the fox (HUD, pause card, guide, on-screen controls, form inputs).
const NON_STEER_SELECTOR =
  '.dpad-btn, .touch-dpad, .touch-dash-btn, .overlay, .pause-overlay, .hud-icon-btn, #hud, button, input, textarea';

const DRAG_DEADZONE = 14; // px of thumb travel before a drag counts as a direction
const DRAG_TRAIL = 6; // px the drag origin trails behind the thumb, so reversing is quick

export function setupInput(onDirection, onActionKey, onDash, onHeldChange) {
  // Each entry is { name, source } so a key and a touch can hold the same direction at once and
  // only the source that was released is removed. Order = press order (newest last).
  let held = [];
  const activeDpad = new Map(); // pointerId -> direction name
  let dragTouchId = null;
  let dragDir = null;
  let originX = 0;
  let originY = 0;

  const snapshot = () => held.map((h) => ({ ...DIRS[h.name], name: h.name }));
  const notify = () => onHeldChange?.(snapshot());

  function press(name, source) {
    if (!DIRS[name]) return;
    if (held.some((h) => h.name === name && h.source === source)) return;
    held.push({ name, source });
    onDirection?.(DIRS[name].dx, DIRS[name].dz);
    notify();
  }

  function release(name, source) {
    const before = held.length;
    held = held.filter((h) => !(h.name === name && h.source === source));
    if (held.length !== before) notify();
  }

  // Stops everything immediately (pause, blur, tab switch): no direction stays held.
  function clearHeld() {
    const had = held.length > 0;
    held = [];
    activeDpad.clear();
    dragDir = null;
    dragTouchId = null;
    if (had) notify();
  }

  // ---------------------------------------------------------------- keyboard
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.key === 'Shift') {
      if (!e.repeat) onDash?.();
      return;
    }
    const dir = KEY_TO_DIR[e.key];
    if (dir) {
      // Auto-repeat keydowns must not reorder the stack or re-trigger the pre-turn queue.
      if (!e.repeat) press(dir, `key:${dir}`);
      return;
    }
    if (e.key === 'Enter') {
      if (!e.repeat) onActionKey?.('enter');
    } else if (e.key === ' ') {
      if (!e.repeat) onActionKey?.('space');
    }
  });

  window.addEventListener('keyup', (e) => {
    const dir = KEY_TO_DIR[e.key];
    if (dir) release(dir, `key:${dir}`);
  });

  // Focus loss means a keyup may never arrive, so the fox must stop right away.
  window.addEventListener('blur', clearHeld);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearHeld();
  });

  // --------------------------------------------------------- on-screen touch
  const dashBtn = document.getElementById('dash-btn');
  if (dashBtn) {
    dashBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onDash?.();
    });
  }

  // D-pad: the direction is held while the finger is on the button and released the instant the
  // finger lifts, is cancelled, or slides off.
  document.querySelectorAll('.dpad-btn').forEach((btn) => {
    const name = btn.dataset.dir;
    const sourceFor = (id) => `dpad:${id}`;

    btn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      activeDpad.set(e.pointerId, name);
      press(name, sourceFor(e.pointerId));
    });

    const end = (e) => {
      e.stopPropagation();
      if (!activeDpad.has(e.pointerId)) return;
      activeDpad.delete(e.pointerId);
      release(name, sourceFor(e.pointerId));
    };
    ['pointerup', 'pointercancel', 'pointerleave', 'touchend', 'touchcancel'].forEach((type) => {
      btn.addEventListener(type, end);
    });
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  // ------------------------------------------------------- canvas thumb drag
  // While a finger is down on the playfield the fox moves in the direction the thumb is dragged
  // (measured from where it last changed direction). Lifting the finger stops the fox at once.
  const isSteerTarget = (target) => {
    const el = target instanceof Element ? target : null;
    return !(el && el.closest(NON_STEER_SELECTOR));
  };

  const findTouch = (list, id) => {
    for (let i = 0; i < list.length; i++) if (list[i].identifier === id) return list[i];
    return null;
  };

  function stopDrag() {
    if (dragDir) release(dragDir, 'drag');
    dragDir = null;
    dragTouchId = null;
  }

  function updateDrag(touch) {
    const dx = touch.clientX - originX;
    const dy = touch.clientY - originY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_DEADZONE) return;
    const name = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    if (name !== dragDir) {
      if (dragDir) release(dragDir, 'drag');
      dragDir = name;
      press(name, 'drag');
    }
    // Let the origin trail the thumb a little so reversing direction needs only a short move.
    const ox = touch.clientX - originX;
    const oy = touch.clientY - originY;
    originX += Math.sign(ox) * Math.max(0, Math.abs(ox) - DRAG_TRAIL);
    originY += Math.sign(oy) * Math.max(0, Math.abs(oy) - DRAG_TRAIL);
  }

  window.addEventListener(
    'touchstart',
    (e) => {
      if (dragTouchId !== null || e.changedTouches.length === 0) return;
      if (!isSteerTarget(e.target)) return;
      const t = e.changedTouches[0];
      dragTouchId = t.identifier;
      originX = t.clientX;
      originY = t.clientY;
      dragDir = null;
    },
    { passive: true }
  );

  window.addEventListener(
    'touchmove',
    (e) => {
      if (dragTouchId === null) return;
      const t = findTouch(e.touches, dragTouchId);
      if (t) updateDrag(t);
      // Stop the page scrolling / zooming while steering. HUD, pause and guide touches never start
      // a drag, so their own scrolling and buttons are unaffected.
      if (e.cancelable) e.preventDefault();
    },
    { passive: false }
  );

  const endDrag = (e) => {
    if (dragTouchId !== null && findTouch(e.changedTouches, dragTouchId)) stopDrag();
  };
  window.addEventListener('touchend', endDrag, { passive: true });
  window.addEventListener('touchcancel', endDrag, { passive: true });

  return { clearHeld, getHeld: () => snapshot() };
}
