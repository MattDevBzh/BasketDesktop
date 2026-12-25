import { Game, BALL_RADIUS, constrain, releaseVelocity } from './src/physics.mjs';
import { loadSprites, render } from './src/draw.mjs';

const select = selector => document.querySelector(selector);
const replay = select('#replay');
const preview = select('#preview');
replay.hidden = false;
replay.addEventListener('click', () => {
  const playing = preview.getAttribute('src') === 'tir.webp';
  preview.src = playing ? 'tir-fixe.webp' : 'tir.webp';
  replay.querySelector('span').textContent = playing ? 'Voir le tir' : 'Arrêter l’animation';
  replay.querySelector('path').setAttribute('d', playing ? 'M5 2v16l12-8z' : 'M4 4h12v12H4z');
});

// Reuse the desktop renderer and fixed-step simulation. In the demo the hoop
// stays put. A tap or a keyboard click plays a calibrated three-point shot.
const area = { x: 0, y: 0, width: 580, height: 480 };
const game = new Game([area]);
game.hoopMirrored = true;
game.hoop = { x: 349, y: 232 };
const start = { x: 100, y: 260, angle: .39, spin: 0, sleep: false };
const canvas = select('canvas');
const context = canvas.getContext('2d');
const shoot = select('#shoot');
const scoreline = select('.scoreline');
const score = select('output');
const hint = select('#hint');
const note = select('.note');
const arc = select('.arc');
let drag, flight, frame, lastTime;

function draw() {
  render(context, game.snapshot(), area, { ratio: 2 });
  shoot.style.left = (100 * game.ball.x / area.width) + '%';
  shoot.style.top = (100 * game.ball.y / area.height) + '%';
}

function prepare() {
  cancelAnimationFrame(frame);
  flight = drag = null;
  game.grab();
  Object.assign(game.ball, start);
  game.effects = [];
  game.trail.particles = [];
  game.trail.resetPosition();
  shoot.removeAttribute('aria-disabled');
  shoot.style.pointerEvents = '';
  arc.removeAttribute('hidden');
  note.hidden = hint.hidden = game.total !== 0;
  draw();
}

function tick(timestamp) {
  game.advance((timestamp - lastTime) / 1000);
  lastTime = timestamp;
  if (game.total !== flight.score) {
    score.textContent = game.total + ' points';
    flight.score = game.total;
  }
  // Suppress the random desktop respawn and return to the same starting spot.
  if (game.ball !== flight.ball || game.ball.sleep || game.time - flight.start > 3.2) {
    prepare();
    return;
  }
  draw();
  frame = requestAnimationFrame(tick);
}

function launch(vx, vy) {
  drag = null;
  arc.setAttribute('hidden', '');
  note.hidden = true;
  scoreline.hidden = false;
  hint.hidden = true;
  shoot.setAttribute('aria-disabled', 'true');
  shoot.style.pointerEvents = 'none';
  game.release(vx, vy);
  flight = { ball: game.ball, score: game.total, start: game.time };
  lastTime = performance.now();
  frame = requestAnimationFrame(tick);
}

function position(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * area.width / rect.width,
    y: (event.clientY - rect.top) * area.height / rect.height,
  };
}

shoot.addEventListener('pointerdown', event => {
  if (flight || drag || event.button !== 0 || !event.isPrimary) return;
  shoot.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, origin: position(event), samples: [{ ...start, t: event.timeStamp }] };
});

shoot.addEventListener('pointermove', event => {
  if (event.pointerId !== drag?.id) return;
  const point = position(event);
  const x = point.x - drag.origin.x;
  const y = point.y - drag.origin.y;
  if (drag.samples.length === 1 && Math.hypot(x, y) < 5) return;
  arc.setAttribute('hidden', '');
  note.hidden = true;
  const next = constrain({ x: start.x + x, y: start.y + y }, game.areas, BALL_RADIUS);
  drag.samples.push({ ...next, t: event.timeStamp });
  if (drag.samples.length > 32) drag.samples.shift();
  Object.assign(game.ball, next);
  draw();
});

shoot.addEventListener('pointerup', event => {
  if (event.pointerId !== drag?.id) return;
  if (drag.samples.length === 1) return launch(299, -735);
  const { vx, vy } = releaseVelocity(drag.samples, event.timeStamp);
  launch(vx, vy);
});

shoot.addEventListener('lostpointercapture', event => {
  if (event.pointerId === drag?.id) prepare();
});
shoot.addEventListener('click', event => {
  if (!event.detail && !flight && !drag) launch(299, -735);
});
select('#reset').addEventListener('click', () => {
  game.total = game.made = 0;
  score.textContent = '0 point';
  prepare();
  shoot.focus({ preventScroll: true });
});

try {
  await loadSprites();
  prepare();
  document.querySelectorAll('.standin').forEach(image => image.hidden = true);
  shoot.hidden = false;
  select('.minor').hidden = false;
} catch {
  // The static artwork, guide and download links remain available.
  select('.minor').hidden = true;
}
