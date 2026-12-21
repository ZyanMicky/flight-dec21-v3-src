// Keyboard + mouse: 1/2/3 refold is the headline control, W/S throttle,
// A/D or arrows bank, arrows pitch, SPACE works the winch/cargo/camera,
// G autopilot, C chase/cockpit, P pause, R restart, ENTER launch.
export function makeInput(onEvent) {
  const held = new Set();
  const input = { turn: 0, pitch: 0, throttleUp: false, throttleDown: false, action: false };
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    held.add(k);
    if (k === '1') onEvent('form', 0);
    else if (k === '2') onEvent('form', 1);
    else if (k === '3') onEvent('form', 2);
    else if (k === 'g') onEvent('autopilot');
    else if (k === 'c') onEvent('camera');
    else if (k === 'p' || k === 'escape') onEvent('pause');
    else if (k === 'r') onEvent('restart');
    else if (k === 'enter') onEvent('launch');
    else if (k === ' ') { input.action = true; onEvent('action'); }
    else if (k === 'arrowup' || k === 'arrowdown') onEvent('menu', k === 'arrowup' ? -1 : 1);
    else if (/^[0-9]$/.test(k)) onEvent('digit', Number(k));
  };
  const up = (e) => held.delete(e.key.toLowerCase());
  addEventListener('keydown', down);
  addEventListener('keyup', up);
  addEventListener('pointerdown', () => onEvent('pointer'));
  return {
    poll() {
      input.turn = (held.has('a') || held.has('arrowleft') ? -1 : 0) + (held.has('d') || held.has('arrowright') ? 1 : 0);
      input.pitch = (held.has('arrowup') ? 1 : 0) + (held.has('arrowdown') ? -1 : 0);
      input.throttleUp = held.has('w') || held.has('shift');
      input.throttleDown = held.has('s') || held.has('control');
      const was = input.action; input.action = false;
      return { ...input, action: was };
    },
  };
}
