import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, BALL_RADIUS as R, RIM_RADIUS, boundaryEdges, releaseVelocity, constrain, hitTest } from '../src/physics.mjs';
const screen = { x: 0, y: 0, width: 1920, height: 1040 };
const advance = (g, seconds) => { for(let i=0;i<Math.ceil(seconds*120);i++) g.advance(1/120); };
const game = (areas=[screen]) => new Game(areas,()=>.2);

test('gravity accelerates a released ball and a held ball does not fall',()=>{
  const g=game();g.ball.x=200;g.ball.y=200;g.grab();advance(g,.2);assert.equal(g.ball.y,200);
  g.release(0,0);advance(g,.2);assert.ok(g.ball.y>220);assert.ok(g.ball.vy>300);
});
test('recent movement determines throw velocity; stopping before release drops the ball',()=>{
  const samples=Array.from({length:15},(_,i)=>({t:i*10,x:i*12,y:400-i*8}));
  const v=releaseVelocity(samples,140);assert.ok(Math.abs(v.vx-1200)<1);assert.ok(Math.abs(v.vy+800)<1);
  for(let t=150;t<=280;t+=10)samples.push({t,x:168,y:288});
  assert.deepEqual(releaseVelocity(samples,280),{vx:0,vy:0});
  assert.deepEqual(releaseVelocity(samples,1000),{vx:0,vy:0});
});
test('throw speed is capped',()=>{
  const v=releaseVelocity([{t:0,x:0,y:0},{t:10,x:10000,y:10000}],10);
  assert.ok(Math.hypot(v.vx,v.vy)<=3600.001);
});
test('ball bounces off work-area floor, loses energy, and settles',()=>{
  const g=game();Object.assign(g.ball,{x:200,y:1010,vy:1000});advance(g,.02);
  assert.ok(g.ball.vy<0);assert.ok(g.ball.y<=screen.height-R+.001);
  advance(g,15);assert.ok(g.ball.sleep);assert.equal(g.ball.y,screen.height-R);
});
test('fast ball cannot tunnel through side walls',()=>{
  const g=game();Object.assign(g.ball,{x:1890,y:700,vx:3500,vy:0});advance(g,.03);
  assert.ok(g.ball.x<=1920-R);assert.ok(g.ball.vx<0);
});
test('shared display seam is open for simulation and dragging',()=>{
  const areas=[screen,{x:1920,y:0,width:1280,height:1040}];
  assert.equal(boundaryEdges(areas).filter(e=>e.vertical&&e.c===1920).length,0);
  assert.deepEqual(constrain({x:1920,y:400},areas),{x:1920,y:400});
  const g=game(areas);Object.assign(g.ball,{x:1860,y:700,vx:1500,vy:0});advance(g,.15);
  assert.ok(g.ball.x>1920+R);assert.ok(g.ball.vx>0);
});
test('offset monitors expose only the non-overlapping edge',()=>{
  const areas=[screen,{x:1920,y:300,width:1280,height:740}];
  const seam=boundaryEdges(areas).filter(e=>e.vertical&&e.c===1920);
  assert.equal(seam.length,1);assert.equal(seam[0].a,0);assert.equal(seam[0].b,300);
  const g=game(areas);Object.assign(g.ball,{x:1880,y:150,vx:1200});advance(g,.05);assert.ok(g.ball.vx<0);
});
test('negative monitor coordinates and stacked screens work',()=>{
  const areas=[{x:-1280,y:-800,width:1280,height:800},{x:-1280,y:0,width:1280,height:1040}];
  assert.equal(boundaryEdges(areas).filter(e=>!e.vertical&&e.c===0).length,0);
  const g=game(areas);Object.assign(g.ball,{x:-500,y:-40,vy:400});advance(g,.2);assert.ok(g.ball.y>0);
});
test('an actual gap between screens remains a wall',()=>{
  const g=game([screen,{x:1980,y:0,width:1280,height:1040}]);
  Object.assign(g.ball,{x:1880,y:800,vx:2000});advance(g,.1);assert.ok(g.ball.x<1920-R);assert.ok(g.ball.vx<0);
});
test('downward shot through hoop scores two points exactly once',()=>{
  const g=game();g.hoop={x:1000,y:400};Object.assign(g.ball,{x:1000,y:360});g.release(0,250);
  advance(g,.3);assert.equal(g.total,2);assert.equal(g.made,1);assert.equal(g.effects[0].points,2);
  advance(g,.15);assert.equal(g.total,2);
});
test('long shot scores three using release distance, not rim distance',()=>{
  const g=game();g.hoop={x:1100,y:400};Object.assign(g.ball,{x:1100,y:360});g.release(0,250);g.ball.release={x:200,y:600};
  advance(g,.3);assert.equal(g.total,3);assert.equal(g.effects[0].points,3);
});
test('upward crossings and held balls never score',()=>{
  const g=game();g.hoop={x:1000,y:400};Object.assign(g.ball,{x:1000,y:450});g.release(0,-800);
  advance(g,.12);assert.equal(g.total,0);assert.equal(g.ball.armed,false);
  g.grab();g.ball.y=450;advance(g,1);assert.equal(g.total,0);
});
test('near miss and rim contact do not falsely score',()=>{
  const g=game();g.hoop={x:1000,y:400};const x=1000+RIM_RADIUS+11;
  Object.assign(g.ball,{x,y:400-R-12});g.release(0,400);
  advance(g,.5);assert.equal(g.total,0);assert.ok(g.ball.x>x);
});
test('moving a basket over a ball does not manufacture points',()=>{
  const g=game();Object.assign(g.ball,{x:1000,y:360});g.release(0,250);g.moveHoop({x:1000,y:400});
  advance(g,.3);assert.equal(g.total,0);
});
test('scored ball passes through floor and respawns at top',()=>{
  const g=game();g.hoop={x:1000,y:400};Object.assign(g.ball,{x:1000,y:360});g.release(0,250);
  let below=false,respawn=false;
  for(let i=0;i<300;i++){g.advance(1/120);if(g.ball.scored&&g.ball.y>1040)below=true;if(below&&!g.ball.scored){respawn=true;break;}}
  assert.ok(below);assert.ok(respawn);assert.ok(g.ball.y<80);assert.equal(g.total,2);
});
test('display removal brings objects into allowed work area',()=>{
  const g=game([screen,{x:1920,y:0,width:1280,height:1040}]);g.ball.x=2400;g.hoop.x=2500;
  g.setAreas([screen]);assert.ok(g.ball.x<=1920-R);assert.ok(g.hoop.x+RIM_RADIUS<1920);
});
test('fixed step is independent of frame cadence',()=>{
  const a=game(),b=game();for(let i=0;i<60;i++)a.advance(1/60);for(let i=0;i<120;i++)b.advance(1/120);
  assert.ok(Math.abs(a.ball.x-b.ball.x)<.001);assert.ok(Math.abs(a.ball.y-b.ball.y)<.001);
});
test('hit testing leaves empty desktop transparent to input',()=>{
  const g=game();assert.equal(hitTest({x:10,y:10},g.snapshot()),null);
  assert.equal(hitTest(g.ball,g.snapshot()),'ball');
  assert.equal(hitTest({x:g.hoop.x-30,y:g.hoop.y-90},g.snapshot()),'hoop');
});

test('ball-only mode removes basket input regions while keeping the ball interactive',()=>{
  const g=game();const h={...g.hoop};g.setHoopVisible(false);
  assert.equal(hitTest({x:h.x-30,y:h.y-90},g.snapshot()),null);
  assert.equal(hitTest({x:h.x,y:h.y+25},g.snapshot()),null);
  assert.equal(hitTest(g.ball,g.snapshot()),'ball');
  g.setHoopVisible(true);assert.deepEqual(g.hoop,h);
  assert.equal(hitTest({x:h.x-30,y:h.y-90},g.snapshot()),'hoop');
});
test('hidden rim cannot cause invisible rebounds or award points',()=>{
  const g=game();g.hoop={x:1000,y:400};g.setHoopVisible(false);
  Object.assign(g.ball,{x:1000+RIM_RADIUS,y:330});g.release(0,400);advance(g,.3);
  assert.equal(g.ball.x,1000+RIM_RADIUS);assert.ok(g.ball.vy>400);
  Object.assign(g.ball,{x:1000,y:330,scored:false});g.release(0,400);advance(g,.3);
  assert.equal(g.total,0);assert.equal(g.ball.scored,false);
});
test('hiding mid-basket cancels pending score and showing does not create one',()=>{
  const g=game();g.hoop={x:1000,y:400};Object.assign(g.ball,{x:1000,y:360});g.release(0,250);
  for(let i=0;i<120&&!g.ball.armed;i++)g.advance(1/240);
  assert.ok(g.ball.armed);
  g.setHoopVisible(false);advance(g,.02);g.setHoopVisible(true);advance(g,.3);
  assert.equal(g.total,0);assert.equal(g.ball.armed,false);
});
test('hiding after scoring preserves respawn and does not strand the ball below the floor',()=>{
  const g=game();g.hoop={x:1000,y:400};Object.assign(g.ball,{x:1000,y:360});g.release(0,250);advance(g,.3);
  assert.ok(g.ball.scored);g.setHoopVisible(false);assert.equal(g.effects.length,0);
  for(let i=0;i<360&&g.ball.scored;i++)g.advance(1/120);
  assert.equal(g.ball.scored,false);assert.ok(g.ball.y<100);assert.equal(g.total,2);
});
test('basket becomes playable again after ball-only mode',()=>{
  const g=game();g.hoop={x:1000,y:400};g.setHoopVisible(false);g.setHoopVisible(true);
  Object.assign(g.ball,{x:1000,y:360});g.release(0,250);advance(g,.3);assert.equal(g.total,2);
});


test('mirrored board changes the hit region, preserves rim and clears pending scores',()=>{
  const g=game();g.hoop={x:1000,y:400};
  const left={x:820,y:280},right={x:1180,y:280};
  assert.equal(hitTest(left,g.snapshot()),'hoop');assert.equal(hitTest(right,g.snapshot()),null);
  g.ball.armed=true;g.ball.release={x:50,y:50};g.setHoopMirrored(true);
  assert.equal(hitTest(left,g.snapshot()),null);assert.equal(hitTest(right,g.snapshot()),'hoop');
  assert.equal(g.ball.armed,false);assert.equal(g.ball.release,null);
  Object.assign(g.ball,{x:1000,y:360});g.release(0,250);advance(g,.3);assert.equal(g.total,2);
});
test('both orientations keep the board inside the selected screen at the edges',()=>{
  const g=game();
  for(const mirrored of [false,true]) {
    g.setHoopMirrored(mirrored);
    for(const x of [-1000,3000]) {
      g.moveHoop({x,y:400});
      assert.ok(g.hoop.x-(mirrored?78:222)>=0);
      assert.ok(g.hoop.x+(mirrored?222:78)<=screen.width);
    }
  }
});
test('random kick wakes a resting or held ball and produces a bounded high speed in any direction',()=>{
  const angles=[];
  for(const seed of [.01,.26,.51,.76,.99]) {
    const g=new Game([screen],()=>seed);g.grab();g.ball.sleep=true;g.boostBall();
    const b=g.ball,speed=Math.hypot(b.vx,b.vy);
    assert.ok(speed>=2400&&speed<=3400);assert.equal(b.held,false);assert.equal(b.sleep,false);
    assert.deepEqual(b.release,{x:b.x,y:b.y});assert.ok(Math.abs(b.spin)>=18);
    angles.push([Math.sign(b.vx),Math.sign(b.vy)].join(','));
  }
  assert.equal(new Set(angles).size,4);
});
test('random kick respects collisions and cannot interrupt a scored ball exiting',()=>{
  const g=game();g.ball.x=screen.width-R-1;g.ball.y=500;g.random=()=>0;g.boostBall();
  advance(g,.06);assert.ok(g.ball.x<=screen.width-R);assert.ok(g.ball.vx<0);
  g.ball.scored=true;const vx=g.ball.vx;assert.equal(g.boostBall(),false);assert.equal(g.ball.vx,vx);
});
