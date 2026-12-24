import test from 'node:test';
import assert from 'node:assert/strict';
import {StarGesture,STAR_SEQUENCE,StarTrail} from '../src/stars.mjs';
import {Game} from '../src/physics.mjs';
const vectors={up:[0,-45],down:[0,45],left:[-45,0],right:[45,0]};
function gesture(sequence=STAR_SEQUENCE,{pause=200,jitter=false,diagonal=false}={}) {
  let point={x:500,y:500},t=0;
  const g=new StarGesture(point,t);
  for(const direction of sequence) {
    const [dx,dy]=vectors[direction];
    for(let i=0;i<10;i++) {
      t+=16; point={x:point.x+dx/10+(diagonal&&dy?dy/10:0),y:point.y+dy/10};g.sample(point,t);
    }
    if(pause)for(let i=0;i<Math.ceil(pause/16);i++) {t+=16;g.sample({x:point.x+(jitter?(i%2?1:-1):0),y:point.y},t);}
  }
  return {g,point,t};
}
test('eight paused directions activate only upon release',()=>{
  const {g,point,t}=gesture(); assert.equal(g.progress,8);assert.equal(g.finish(point,t),true);
});
test('hand tremor during pauses is tolerated',()=>{const {g,point,t}=gesture(undefined,{jitter:true});assert.equal(g.finish(point,t),true);});
test('no final pause is required',()=>{
  const {g,point,t}=gesture(STAR_SEQUENCE.slice(0,-1));
  g.sample({x:point.x+45,y:point.y},t+16); assert.equal(g.finish({x:point.x+45,y:point.y},t+17),true);
});
test('one long upward movement cannot count as two directions',()=>{const {g,point,t}=gesture(undefined,{pause:0});assert.equal(g.finish(point,t),false);});
test('short pauses cannot separate repeated directions',()=>{const {g,point,t}=gesture(undefined,{pause:64});assert.equal(g.finish(point,t),false);});
test('wrong order, missing legs and diagonals are rejected',()=>{
  for(const seq of [STAR_SEQUENCE.slice(0,-1),['down',...STAR_SEQUENCE.slice(1)], [...STAR_SEQUENCE,'up']]) {
    const {g,point,t}=gesture(seq);assert.equal(g.finish(point,t),false);
  }
  const {g,point,t}=gesture(undefined,{diagonal:true});assert.equal(g.finish(point,t),false);
});
test('a new drag starts fresh after a cancelled or partial gesture',()=>{
  const first=gesture(STAR_SEQUENCE.slice(0,4));
  const next=new StarGesture(first.point,first.t);assert.equal(next.finish(first.point,first.t+400),false);
});
test('stationary hold does not activate and long pauses are accepted',()=>{
  const g=new StarGesture({x:0,y:0},0);assert.equal(g.finish({x:0,y:0},10000),false);
  const valid=gesture(undefined,{pause:1500});assert.equal(valid.g.finish(valid.point,valid.t),true);
});
test('particles expire at exactly half a second and remain bounded',()=>{
  const trail=new StarTrail();trail.activate({x:0,y:0},0);
  trail.update({x:0,y:0},.499,true);assert.equal(trail.particles.length,16);
  trail.update({x:0,y:0},.5,true);assert.equal(trail.particles.length,0);
  for(let i=0;i<100;i++)trail.update({x:i*300,y:0},.6+i*.001,true);
  assert.ok(trail.particles.length<=160);
});
test('respawn does not draw a trail across the teleport',()=>{
  const trail=new StarTrail();trail.activate({x:0,y:0},0);trail.resetPosition();
  trail.update({x:1500,y:-300},.01,true);assert.equal(trail.particles.length,16);
});
test('mode survives respawn, hoop changes and monitors but resets on app restart',()=>{
  const areas=[{x:0,y:0,width:1920,height:1080}],g=new Game(areas,()=>.5);
  g.activateStars();g.spawn();g.setHoopVisible(false);g.setHoopMirrored(true);g.setAreas(areas);
  assert.equal(g.starMode,true);assert.equal(new Game(areas).starMode,false);
  g.ball.sleep=true;
  for(let i=0;i<40;i++)g.advance(1/60);
  assert.equal(g.snapshot().stars.length,0);assert.equal(g.starMode,true);
});
