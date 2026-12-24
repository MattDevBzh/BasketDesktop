// Pure, deterministic simulation. Coordinates and velocities are DIP and DIP/s.
import { StarTrail } from './stars.mjs';
export const BALL_RADIUS = 23 * 1.75;
export const RIM_RADIUS = 78;
// Sprite geometry, in source pixels. The rim centre is the world-space anchor.
export const HOOP_SPRITE = { size: 1254, x: 894, y: 657, scale: 156 / 553 };
const BOARD_POLYGON = [[155,20],[1078,306],[1095,947],[108,716]];
const NET_POLYGON = [[615,657],[700,582],[1000,563],[1170,650],[1055,1198],[750,1198]];
export const FIXED_STEP = 1 / 240;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(Math.max(lo, hi), v));

function subtract(intervals, lo, hi) {
  return intervals.flatMap(([a, b]) => hi <= a || lo >= b ? [[a, b]] :
    [[a, Math.min(b, lo)], [Math.max(a, hi), b]].filter(([x, y]) => y - x > 0.01));
}

// Only exposed edges collide: touching displays have an open passage.
export function boundaryEdges(areas) {
  const edges = [];
  for (const r of areas) {
    for (const side of ['left', 'right', 'top', 'bottom']) {
      const vertical = side === 'left' || side === 'right';
      const c = vertical ? r.x + (side === 'right' ? r.width : 0) : r.y + (side === 'bottom' ? r.height : 0);
      let spans = [[vertical ? r.y : r.x, vertical ? r.y + r.height : r.x + r.width]];
      for (const o of areas) {
        if (o === r) continue;
        const crosses = side === 'left' ? o.x < c && o.x + o.width >= c :
          side === 'right' ? o.x <= c && o.x + o.width > c :
          side === 'top' ? o.y < c && o.y + o.height >= c : o.y <= c && o.y + o.height > c;
        if (crosses) spans = subtract(spans, vertical ? o.y : o.x, vertical ? o.y + o.height : o.x + o.width);
      }
      for (const [a, b] of spans) edges.push({ vertical, c, a, b, nx: side === 'left' ? 1 : side === 'right' ? -1 : 0, ny: side === 'top' ? 1 : side === 'bottom' ? -1 : 0 });
    }
  }
  return edges;
}

export function nearestArea(point, areas) {
  let best = areas[0], distance = Infinity;
  for (const r of areas) {
    const d = Math.hypot(point.x - clamp(point.x, r.x, r.x + r.width), point.y - clamp(point.y, r.y, r.y + r.height));
    if (d < distance) { best = r; distance = d; }
  }
  return best;
}

export function constrain(point, areas, margin = BALL_RADIUS) {
  const r = nearestArea(point, areas);
  const p = { x: clamp(point.x, r.x, r.x + r.width), y: clamp(point.y, r.y, r.y + r.height) };
  for (const e of boundaryEdges(areas)) {
    const along = e.vertical ? p.y : p.x;
    if (along < e.a || along > e.b) continue;
    const signed = (e.vertical ? p.x - e.c : p.y - e.c) * (e.vertical ? e.nx : e.ny);
    if (signed >= 0 && signed < margin) { p.x += e.nx * (margin - signed); p.y += e.ny * (margin - signed); }
  }
  return p;
}

export function constrainHoop(point, areas, mirrored = false) {
  const r = nearestArea(point, areas);
  return { x: clamp(point.x, r.x + (mirrored ? 90 : 230), r.x + r.width - (mirrored ? 230 : 90)), y: clamp(point.y, r.y + 240, r.y + r.height - 210) };
}

// Recent weighted linear regression avoids a huge impulse from a single event.
// A pause before release produces no throw, even after a fast earlier movement.
export function releaseVelocity(samples, now) {
  const recent = samples.filter(s => now - s.t <= 90);
  if (recent.length < 2 || now - recent.at(-1).t > 45) return { vx: 0, vy: 0 };
  let sw = 0, st = 0, sx = 0, sy = 0;
  for (const s of recent) { const w = 1 + (s.t - now + 90) / 90; sw += w; st += w * s.t; sx += w * s.x; sy += w * s.y; }
  const mt = st / sw, mx = sx / sw, my = sy / sw;
  let denom = 0, dx = 0, dy = 0;
  for (const s of recent) { const w = 1 + (s.t - now + 90) / 90; denom += w * (s.t - mt) ** 2; dx += w * (s.t - mt) * (s.x - mx); dy += w * (s.t - mt) * (s.y - my); }
  if (denom < 1) return { vx: 0, vy: 0 };
  let vx = dx / denom * 1000, vy = dy / denom * 1000;
  const factor = Math.min(1, 3600 / Math.max(1, Math.hypot(vx, vy)));
  return { vx: vx * factor, vy: vy * factor };
}

export class Game {
  constructor(areas, random = Math.random) {
    this.random = random;
    this.areas = areas;
    this.edges = boundaryEdges(areas);
    this.gravity = 1650;
    this.time = 0;
    this.accumulator = 0;
    this.total = 0;
    this.made = 0;
    this.effects = [];
    this.starMode = false;
    this.trail = new StarTrail();
    this.hoopVisible = true;
    this.hoopMirrored = false;
    this.hoop = constrainHoop({ x: areas[0].x + areas[0].width * .74, y: areas[0].y + areas[0].height * .38 }, areas);
    this.spawn();
  }
  spawn() {
    this.trail.resetPosition();
    const r = this.areas[Math.floor(this.random() * this.areas.length)];
    this.ball = { x: r.x + 50 + this.random() * Math.max(1, r.width - 100), y: r.y + BALL_RADIUS + 2,
      vx: 0, vy: 0, angle: this.random() * 6.28, spin: 0, scored: false, armed: false, held: false, release: null, sleep: false };
  }
  setAreas(areas) {
    this.trail.resetPosition();
    this.areas = areas; this.edges = boundaryEdges(areas);
    this.hoop = constrainHoop(this.hoop, areas, this.hoopMirrored);
    Object.assign(this.ball, constrain(this.ball, areas), { vx: 0, vy: 0, sleep: false, armed: false, scored: false, release: null });
  }
  grab() { Object.assign(this.ball, { held: true, sleep: false, armed: false, scored: false, release: null, vx: 0, vy: 0 }); }
  activateStars() {
    if (this.starMode) return;
    this.starMode = true;
    this.trail.activate(this.ball,this.time);
  }
  release(vx, vy) {
    const b = this.ball;
    Object.assign(b, { held: false, sleep: false, vx, vy, spin: vx / BALL_RADIUS * .65, release: { x: b.x, y: b.y } });
  }
  moveHoop(point) { this.hoop = constrainHoop(point, this.areas, this.hoopMirrored); this.ball.armed = false; this.ball.release = null; }
  boostBall() {
    if (this.ball.scored) return false;
    const angle = this.random() * Math.PI * 2;
    const speed = 2400 + this.random() * 1000;
    this.ball.armed = false;
    this.release(Math.cos(angle) * speed, Math.sin(angle) * speed);
    this.ball.spin = (this.random() < .5 ? -1 : 1) * (18 + this.random() * 20);
    return true;
  }
  setHoopMirrored(mirrored) {
    this.hoopMirrored = Boolean(mirrored);
    this.moveHoop(this.hoop);
    this.effects = [];
  }
  setHoopVisible(visible) {
    this.hoopVisible = Boolean(visible);
    this.ball.armed = false;
    this.ball.release = null;
    this.effects = [];
    // A scored ball keeps its exit/respawn cycle; hiding the hoop must not strand it.
  }
  advance(dt) {
    this.accumulator += Math.min(.1, Math.max(0, dt));
    while (this.accumulator >= FIXED_STEP) { this.step(FIXED_STEP); this.accumulator -= FIXED_STEP; }
    this.trail.update(this.ball,this.time,this.starMode);
  }
  step(dt) {
    this.time += dt;
    this.effects = this.effects.filter(e => this.time - e.time < 1.7);
    const b = this.ball;
    if (b.held || b.sleep) return;
    const oldY = b.y, oldX = b.x;
    b.vy += this.gravity * dt;
    b.vx *= Math.exp(-.07 * dt);
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.angle += b.spin * dt;
    if (b.scored) {
      // After a basket the floor no longer collides: exit the whole desktop.
      if (b.y > Math.max(...this.areas.map(r => r.y + r.height)) + 90) this.spawn();
      return;
    }
    this.collideBounds();
    if (!this.hoopVisible) return;
    const h = this.hoop;
    for (const x of [h.x - RIM_RADIUS, h.x + RIM_RADIUS]) this.collidePeg(x, h.y, 5);
    const clearance = RIM_RADIUS - BALL_RADIUS - 5;
    if (b.release && oldY < h.y && b.y >= h.y && b.vy > 0) {
      const crossX = oldX + (b.x - oldX) * ((h.y - oldY) / Math.max(.0001, b.y - oldY));
      b.armed = Math.abs(crossX - h.x) < clearance;
    }
    if (b.armed && (Math.abs(b.x - h.x) > RIM_RADIUS - 6 || b.y < h.y - 3)) b.armed = false;
    if (b.armed && b.y > h.y + BALL_RADIUS + 10 && b.vy > 0) {
      const r = nearestArea(b.release, this.areas);
      const points = Math.hypot(b.release.x - h.x, b.release.y - h.y) >= r.width * .4 ? 3 : 2;
      this.total += points; this.made++;
      b.scored = true; b.armed = false; b.vx *= .42; b.spin *= .6;
      const top = nearestArea(h, this.areas).y + 55;
      this.effects.push({ x: h.x, y: Math.max(top, h.y - 213), top, time: this.time, points, seed: this.random() });
    }
  }
  collidePeg(x, y, radius) {
    const b = this.ball, dx = b.x - x, dy = b.y - y;
    const d = Math.hypot(dx, dy), min = BALL_RADIUS + radius;
    if (d >= min) return;
    const nx = d > .001 ? dx / d : 0, ny = d > .001 ? dy / d : -1;
    b.x = x + nx * min; b.y = y + ny * min;
    this.bounce(nx, ny, .72);
  }
  bounce(nx, ny, restitution) {
    const b = this.ball, dot = b.vx * nx + b.vy * ny;
    if (dot < 0) { b.vx -= (1 + restitution) * dot * nx; b.vy -= (1 + restitution) * dot * ny; }
  }
  collideBounds() {
    const b = this.ball;
    for (const e of this.edges) {
      const along = e.vertical ? b.y : b.x;
      if (along < e.a - BALL_RADIUS || along > e.b + BALL_RADIUS) continue;
      const signed = (e.vertical ? b.x - e.c : b.y - e.c) * (e.vertical ? e.nx : e.ny);
      // Ignore the far side of another disconnected monitor.
      if (signed < -BALL_RADIUS || signed >= BALL_RADIUS) continue;
      if (along < e.a || along > e.b) {
        const end = clamp(along, e.a, e.b);
        this.collidePeg(e.vertical ? e.c : end, e.vertical ? end : e.c, 0);
        continue;
      }
      b.x += e.nx * (BALL_RADIUS - signed); b.y += e.ny * (BALL_RADIUS - signed);
      const impact = b.vx * e.nx + b.vy * e.ny;
      this.bounce(e.nx, e.ny, .71);
      if (e.ny === -1 && impact < 0) {
        b.vx *= .88; b.spin = b.vx / BALL_RADIUS;
        if (Math.abs(b.vy) < 35) b.vy = 0;
        if (Math.abs(b.vx) < 8 && b.vy === 0) { b.vx = 0; b.spin = 0; b.sleep = true; }
      }
    }
  }
  snapshot() {
    return { time: this.time, ball: this.ball, hoop: this.hoop, hoopVisible: this.hoopVisible, hoopMirrored: this.hoopMirrored, effects: this.effects, stars: this.trail.particles, starMode: this.starMode, total: this.total, made: this.made };
  }
}

function insidePolygon(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
    if (((yi > y) !== (yj > y)) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export function hitTest(point, state) {
  if (!state.ball.scored && Math.hypot(point.x - state.ball.x, point.y - state.ball.y) <= BALL_RADIUS + 3) return 'ball';
  if (state.hoopVisible === false) return null;
  const sprite = HOOP_SPRITE;
  const x = (point.x - state.hoop.x) * (state.hoopMirrored ? -1 : 1) / sprite.scale + sprite.x;
  const y = (point.y - state.hoop.y) / sprite.scale + sprite.y;
  if (insidePolygon(x, y, BOARD_POLYGON) || insidePolygon(x, y, NET_POLYGON)) return 'hoop';
  return null;
}
