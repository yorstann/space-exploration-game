// Keyboard and mouse: WASD/arrows thrust and steer, E scans, SPACE holds the
// nav assist, P pauses, ENTER confirms. Clicks set a nav beacon, or scan a
// site the ship is already close to. Edge-triggered presses are queued and
// consumed once per frame, so a tap is never lost between frames.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_SCAN = 'scan';

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowDown: 'down', KeyS: 'down',
  KeyE: 'scan',
  Space: 'nav',
  KeyP: 'pause', Escape: 'pause',
  Enter: 'confirm',
};

export function createInput(canvas) {
  const held = { up: false, left: false, right: false, down: false, nav: false };
  const pressed = [];
  let click = null;

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (action === undefined) return;
    if (['up', 'down', 'left', 'right', 'nav'].includes(action)) held[action] = true;
    if (['scan', 'pause', 'confirm'].includes(action) && !event.repeat) pressed.push(action);
    if (['up', 'down', 'left', 'right', 'nav'].includes(action)) event.preventDefault();
  }
  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action !== undefined && action in held) held[action] = false;
  }
  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  // Read this frame's control: held keys plus any presses queued since last read.
  function read() {
    const actions = pressed.splice(0, pressed.length);
    const takenClick = click;
    click = null;
    return {
      thrust: held.up || held.down ? 1 : 0,
      turn: (held.left ? -1 : 0) + (held.right ? 1 : 0),
      nav: held.nav,
      scan: actions.includes('scan'),
      pause: actions.includes('pause'),
      confirm: actions.includes('confirm'),
      click: takenClick,
    };
  }

  // Scripted input for the screenshot autopilot: drive the world without keys.
  function inject(control) {
    return {
      thrust: control.thrust ?? 0,
      turn: control.turn ?? 0,
      nav: control.nav ?? false,
      scan: control.scan ?? false,
      pause: false,
      confirm: false,
      click: null,
    };
  }

  return { read, inject };
}
