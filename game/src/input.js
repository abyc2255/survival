// Keyboard and mouse: WASD or arrows to walk, Space or click to swing the
// axe, Q to eat a berry, E to eat meat, 1 and 2 to pick what to build, click
// to place it, Enter to confirm, Esc or P to pause. The world reads one plain
// input object a step; this file is the only one that knows about the DOM.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas, toWorld) {
  const keys = new Set();
  let mouseX = 0;
  let mouseY = 0;
  let mouseDown = false;
  let attackQueued = false;
  let eatQueued = null;
  let buildQueued = null;
  let placeQueued = null;
  let confirmQueued = false;
  let pauseQueued = false;
  let buildKind = null;

  const keyMap = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
  };

  function onKeyDown(event) {
    if (event.repeat) return;
    const mapped = keyMap[event.code];
    if (mapped) {
      keys.add(mapped);
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      attackQueued = true;
      event.preventDefault();
    } else if (event.code === 'KeyQ') eatQueued = 'berry';
    else if (event.code === 'KeyE') eatQueued = 'meat';
    else if (event.code === 'Digit1') buildKind = buildKind === 'campfire' ? null : 'campfire';
    else if (event.code === 'Digit2') buildKind = buildKind === 'barricade' ? null : 'barricade';
    else if (event.code === 'Enter') confirmQueued = true;
    else if (event.code === 'Escape' || event.code === 'KeyP') pauseQueued = true;
  }

  function onKeyUp(event) {
    const mapped = keyMap[event.code];
    if (mapped) keys.delete(mapped);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    mouseDown = true;
    if (buildKind) {
      const world = toWorld(mouseX, mouseY);
      placeQueued = { kind: buildKind, x: world.x, y: world.y };
      buildKind = null;
    } else {
      attackQueued = true;
    }
  }

  function onMouseUp() {
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    // The movement direction this frame, and the aim for the axe, from the
    // player's spot. The mouse aims; without a mouse the player faces the walk.
    direction(from) {
      let mx = 0;
      let my = 0;
      if (keys.has('left')) mx -= 1;
      if (keys.has('right')) mx += 1;
      if (keys.has('up')) my -= 1;
      if (keys.has('down')) my += 1;
      const world = toWorld(mouseX, mouseY);
      return {
        mx,
        my,
        ax: world.x - from.x,
        ay: world.y - from.y,
        attack: attackQueued || mouseDown,
        eat: eatQueued,
        build: placeQueued ? placeQueued.kind : null,
        placeX: placeQueued ? placeQueued.x : undefined,
        placeY: placeQueued ? placeQueued.y : undefined,
      };
    },
    // One-shot actions, taken and cleared each frame.
    takeActions() {
      let actions = 0;
      if (confirmQueued) actions |= ACTION_CONFIRM;
      if (pauseQueued) actions |= ACTION_PAUSE;
      confirmQueued = false;
      pauseQueued = false;
      return actions;
    },
    // The build kind the player picked with 1 or 2, for the ghost preview.
    pickedBuild() {
      return buildKind;
    },
    // The mouse position in screen pixels, for the ghost preview.
    mouse() {
      return { x: mouseX, y: mouseY };
    },
    clearQueued() {
      attackQueued = false;
      eatQueued = null;
      placeQueued = null;
    },
  };
}
