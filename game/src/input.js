// Keyboard and mouse steering, plus one-shot actions (gear, flaps, camera, pause).
export function makeInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { down: false, x: 0, y: 0 };
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'KeyG') onAction('gear');
      if (e.code === 'KeyF') onAction('flaps');
      if (e.code === 'KeyC') onAction('camera');
      if (e.code === 'KeyP') onAction('pause');
      if (e.code === 'KeyR') onAction('restart');
      if (e.code === 'KeyM') onAction('mute');
      if (e.code === 'Enter') onAction('confirm');
    }
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointerdown', (e) => { mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY; onAction('pointer'); });
  addEventListener('pointerup', () => { mouse.down = false; });
  addEventListener('pointermove', (e) => { if (mouse.down) { mouse.x = e.clientX; mouse.y = e.clientY; } });

  return {
    read(w, h) {
      let throttle = 0, roll = 0, pitch = 0;
      if (keys.has('KeyW') || keys.has('ShiftLeft')) throttle += 1;
      if (keys.has('KeyS') || keys.has('ControlLeft')) throttle -= 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) roll -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) roll += 1;
      if (keys.has('ArrowDown')) pitch += 1; // stick back: nose up
      if (keys.has('ArrowUp')) pitch -= 1;
      if (mouse.down) {
        roll += Math.max(-1, Math.min(1, (mouse.x - w / 2) / (w * 0.28)));
        pitch += Math.max(-1, Math.min(1, (mouse.y - h / 2) / (h * 0.30)));
      }
      return { throttle, roll: Math.max(-1.2, Math.min(1.2, roll)), pitch: Math.max(-1.2, Math.min(1.2, pitch)), brake: keys.has('Space') };
    },
  };
}
