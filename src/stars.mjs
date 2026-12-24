// Coordinates are desktop DIP; time is milliseconds for gestures, seconds for FX.
export const STAR_SEQUENCE = ['up','up','down','down','left','right','left','right'];
export const STAR_LIFETIME = 0.5;
const PAUSE_MS = 160, MIN_TRAVEL = 28, JITTER = 3;

export class StarGesture {
  constructor(point, now) {
    this.start = {...point}; this.end = {...point}; this.lastMotion = now;
    this.progress = 0; this.moving = false; this.failed = false;
  }
  sample(point, now) {
    if (this.failed) return;
    if (Math.hypot(point.x-this.end.x, point.y-this.end.y) > JITTER) {
      // Account for a pause even when no intermediate timer sample was delivered.
      if (this.moving && now-this.lastMotion >= PAUSE_MS) this.commit();
      this.end = {...point}; this.lastMotion = now; this.moving = true;
    } else if (this.moving && now-this.lastMotion >= PAUSE_MS) this.commit();
  }
  commit() {
    if (!this.moving || this.failed) return;
    const dx=this.end.x-this.start.x, dy=this.end.y-this.start.y;
    this.moving=false;
    if (Math.hypot(dx,dy) < MIN_TRAVEL) return; // Small hand tremors are harmless.
    const direction = Math.abs(dx) >= Math.abs(dy)*1.7 ? (dx<0?'left':'right') :
      Math.abs(dy) >= Math.abs(dx)*1.7 ? (dy<0?'up':'down') : null;
    if (direction !== STAR_SEQUENCE[this.progress]) this.failed=true;
    else this.progress++;
    this.start={...this.end};
  }
  finish(point, now) {
    this.sample(point,now); this.commit();
    return !this.failed && this.progress===STAR_SEQUENCE.length;
  }
}

export class StarTrail {
  constructor() { this.particles=[]; this.previous=null; this.serial=0; }
  resetPosition() { this.previous=null; }
  emit(x,y,time,burst=false) {
    const n=this.serial++, angle=n*2.399963;
    this.particles.push({x,y,time,angle,size:3+(n%5),color:n%4,
      vx:Math.cos(angle)*(burst?100:24),vy:Math.sin(angle)*(burst?100:24),sparkle:n%3===0});
  }
  activate(ball,time) {
    for(let i=0;i<16;i++) this.emit(ball.x,ball.y,time,true);
    this.previous={x:ball.x,y:ball.y};
  }
  update(ball,time,enabled) {
    this.particles=this.particles.filter(p=>time-p.time < STAR_LIFETIME);
    if (!enabled) { this.resetPosition(); return; }
    if (!this.previous) { this.previous={x:ball.x,y:ball.y}; return; }
    const dx=ball.x-this.previous.x,dy=ball.y-this.previous.y,d=Math.hypot(dx,dy);
    if (d<12) return;
    const count=Math.min(24,Math.floor(d/12));
    for(let i=1;i<=count;i++) {
      const t=i/count;
      this.emit(this.previous.x+dx*t,this.previous.y+dy*t,time);
    }
    this.previous={x:ball.x,y:ball.y};
    if(this.particles.length>160)this.particles.splice(0,this.particles.length-160);
  }
}
