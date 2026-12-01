// Keyboard and mouse for Embervale in the browser.
// The game reads one plain input object per frame; this file is the only one
// that knows about the DOM, so the simulation itself never touches it.
export function createInput(canvas, toWorld) {
  const keys = new Set();
  let mouseX = 0;
  let mouseY = 0;
  let mouseDown = false;
  let attackQueued = false;
  let eatQueued = null;
  let buildQueued = null;
  let confirmQueued = false;
  let pauseQueued = false;
  let picked = null;

  const moves = {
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
    const move = moves[event.code];
    if (move) {
      keys.add(move);
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      attackQueued = true;
      event.preventDefault();
    } else if (event.code === 'KeyQ') {
      eatQueued = 'berry';
    } else if (event.code === 'KeyE') {
      eatQueued = 'meat';
    } else if (event.code === 'Digit1') {
      picked = picked === 'campfire' ? null : 'campfire';
    } else if (event.code === 'Digit2') {
      picked = picked === 'barricade' ? null : 'barricade';
    } else if (event.code === 'Enter') {
      confirmQueued = true;
    } else if (event.code === 'Escape' || event.code === 'KeyP') {
      pauseQueued = true;
    }
  }

  function onKeyUp(event) {
    const move = moves[event.code];
    if (move) keys.delete(move);
  }

  function trackMouse(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  }

  function onMouseDown(event) {
    trackMouse(event);
    mouseDown = true;
    if (picked) {
      const world = toWorld(mouseX, mouseY);
      buildQueued = { kind: picked, x: world.x, y: world.y };
      picked = null;
    } else {
      attackQueued = true;
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', trackMouse);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', () => {
    mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    // The movement and aim for this frame, from the player's position.
    frameInput(from) {
      let mx = 0;
      let my = 0;
      if (keys.has('left')) mx -= 1;
      if (keys.has('right')) mx += 1;
      if (keys.has('up')) my -= 1;
      if (keys.has('down')) my += 1;
      const world = toWorld(mouseX, mouseY);
      const out = {
        mx,
        my,
        ax: world.x - from.x,
        ay: world.y - from.y,
        attack: attackQueued || mouseDown,
        eat: eatQueued,
        build: buildQueued ? buildQueued.kind : null,
        placeX: buildQueued ? buildQueued.x : undefined,
        placeY: buildQueued ? buildQueued.y : undefined,
      };
      attackQueued = false;
      eatQueued = null;
      buildQueued = null;
      return out;
    },
    // One-shot keys, taken and cleared when read.
    takeConfirm() {
      const had = confirmQueued;
      confirmQueued = false;
      return had;
    },
    takePause() {
      const had = pauseQueued;
      pauseQueued = false;
      return had;
    },
    pickedBuild() {
      return picked;
    },
    mouse() {
      return { x: mouseX, y: mouseY };
    },
  };
}
