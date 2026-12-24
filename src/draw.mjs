import { BALL_RADIUS, HOOP_SPRITE } from './physics.mjs';
import { STAR_LIFETIME } from './stars.mjs';

const ink = '#263242';
const sprites = {};
export async function loadSprites() {
  await Promise.all(['ball', 'hoop'].map(async name => {
    const img = new Image();
    img.src = new URL(`../assets/sprites/${name}.png`, import.meta.url).href;
    await img.decode();
    sprites[name] = img;
  }));
}
function rounded(c,x,y,w,h,r,fill) {
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
}
function ellipse(c,x,y,rx,ry,fill) {
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=fill;c.fill();
}
function hoopTransform(c,state) {
  const s=HOOP_SPRITE;
  c.translate(state.hoop.x,state.hoop.y);
  c.scale(state.hoopMirrored?-s.scale:s.scale,s.scale);
  c.translate(-s.x,-s.y);
}
function drawHoopBack(c,state) {
  if(!sprites.hoop)return;
  c.save();hoopTransform(c,state);c.drawImage(sprites.hoop,0,0);c.restore();
}
function drawHoopFront(c,state,hover) {
  if(sprites.hoop) {
    c.save();hoopTransform(c,state);
    // Front half of the orange ring, then the net below the board.
    // The glass board always stays behind the ball.
    c.beginPath();
    c.ellipse(894,657,279,91,0,0,Math.PI);
    c.ellipse(894,650,266,73,0,Math.PI,0,true);
    c.closePath();
    c.moveTo(651,872);c.lineTo(1098,999);c.lineTo(1168,767);
    c.lineTo(1065,1220);c.lineTo(738,1220);c.closePath();
    c.clip();c.drawImage(sprites.hoop,0,0);c.restore();
  }
  if(hover) {
    c.save();c.translate(state.hoop.x,state.hoop.y);
    rounded(c,-106,166,212,26,13,'#182a38ef');
    c.fillStyle='#e2edf0';c.font='11px "Segoe UI", sans-serif';c.textAlign='center';
    c.fillText('Déplacer · Clic droit : options',0,183);c.restore();
  }
}
export function drawBall(c,b) {
  if(!sprites.ball)return;
  const r=BALL_RADIUS;
  c.save();c.translate(b.x,b.y);c.rotate(b.angle);
  // Crop only the transparent source margin; the whole textured sphere rotates.
  c.drawImage(sprites.ball,29,30,1198,1198,-r,-r,2*r,2*r);
  c.restore();
}

function drawEffects(c,s) {
  for(const e of s.effects) {
    const age=s.time-e.time,alpha=Math.max(0,Math.min(1,(1.7-age)*2));
    c.save();c.translate(e.x,e.y);c.globalAlpha=alpha;
    if(e.points===3) {
      const colors=['#ffc35b','#ff8957','#82dacb','#faf6d8'];
      for(let i=0;i<26;i++) {
        const a=i*Math.PI*2/26+e.seed,speed=35+(i%5)*15;
        const x=Math.cos(a)*age*speed,y=Math.sin(a)*age*speed+38*age*age-18;
        c.strokeStyle=colors[i%4];c.lineWidth=i%2?2:3;c.lineCap='round';
        c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*5,y+Math.sin(a)*5);c.stroke();
      }
    }
    c.translate(0,-Math.min(age*27,Math.max(0,e.y-(e.top??0))));
    const scale=Math.min(1,age*9);c.scale(scale,scale);
    c.font='900 42px "Segoe UI", sans-serif';c.textAlign='center';c.lineJoin='round';c.lineWidth=6;c.strokeStyle=ink;
    c.strokeText(`+${e.points}`,0,0);c.fillStyle=e.points===3?'#ffcf70':'#f5ffff';c.fillText(`+${e.points}`,0,0);
    c.font='bold 9px "Segoe UI", sans-serif';c.fillStyle='#dceaf1';c.fillText(e.points===3?'LONGUE DISTANCE':'BIEN JOUÉ',0,18);
    c.restore();
  }
}

function drawStars(c,state) {
  const colors=['#ffe08a','#fff8df','#ffd269','#c9f5ff'];
  for(const p of state.stars || []) {
    const age=state.time-p.time,life=1-age/STAR_LIFETIME;
    if(life<=0)continue;
    c.save();c.translate(p.x+p.vx*age,p.y+p.vy*age+30*age*age);
    c.rotate(p.angle+age*2);c.globalAlpha=Math.pow(life,1.3);
    c.fillStyle=colors[p.color];c.shadowColor='#ffc760';c.shadowBlur=6*life;
    const tips=p.sparkle?4:5,size=p.size*(.45+.55*life);
    c.beginPath();
    for(let i=0;i<tips*2;i++) {
      const a=i*Math.PI/tips-Math.PI/2,r=i%2?size*.36:size;
      if(i===0)c.moveTo(Math.cos(a)*r,Math.sin(a)*r);else c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
    }
    c.closePath();c.fill();c.restore();
  }
}

export function render(c,state,viewport,opts={}) {
  const ratio=opts.ratio||1;
  c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,viewport.width,viewport.height);
  c.translate(-viewport.x,-viewport.y);
  if(opts.background) {c.fillStyle=opts.background;c.fillRect(viewport.x,viewport.y,viewport.width,viewport.height);}
  if(!state.ball.scored && state.areas) {
    const b=state.ball,r=state.areas.find(r=>b.x>=r.x && b.x<=r.x+r.width && b.y<=r.y+r.height && b.y>=r.y);
    if(r) {const d=r.y+r.height-b.y,a=Math.max(0,1-d/450)*.17;
      ellipse(c,b.x,r.y+r.height-3,Math.max(9,BALL_RADIUS*1.08-d*.026),3,`rgba(13,27,43,${a})`);}
  }
  const visible=state.hoopVisible!==false;
  if(visible)drawHoopBack(c,state);
  drawStars(c,state);
  // No hover or context-menu highlight on the ball.
  drawBall(c,state.ball);
  if(visible) {drawHoopFront(c,state,state.hover==='hoop');drawEffects(c,state);}
  if(visible && state.hint && state.time<9) {
    c.save();c.translate(state.hoop.x,state.hoop.y+163);c.globalAlpha=Math.min(1,9-state.time);
    rounded(c,-137,0,274,48,12,'#172b39ed');
    c.textAlign='center';c.fillStyle='#fff3da';c.font='bold 12px "Segoe UI", sans-serif';c.fillText('Attrape le ballon. Tente ta chance.',0,19);
    c.fillStyle='#b4cbd8';c.font='11px "Segoe UI", sans-serif';c.fillText('Clic droit sur le panier ou le ballon',0,36);c.restore();
  }
}
