import { render, loadSprites } from './draw.mjs';
const canvas=document.querySelector('#court'),c=canvas.getContext('2d',{alpha:true});
let frame=null, pointer=null;
function resize(){ const dpr=window.devicePixelRatio||1;canvas.width=Math.round(innerWidth*dpr);canvas.height=Math.round(innerHeight*dpr);if(frame)paint(); }
function paint(){ render(c,frame.state,frame.viewport,{ratio:devicePixelRatio||1});canvas.style.cursor=pointer!==null?'grabbing':frame.state.hover?'grab':'default'; }
window.basket.onFrame(data=>{frame=data;paint();});
window.addEventListener('resize',resize);
canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();pointer=e.pointerId;canvas.setPointerCapture(pointer);window.basket.begin();});
canvas.addEventListener('pointerup',e=>{if(e.button!==0||pointer===null)return;window.basket.release();const p=pointer;pointer=null;if(canvas.hasPointerCapture(p))canvas.releasePointerCapture(p);});
canvas.addEventListener('lostpointercapture',()=>{if(pointer!==null){pointer=null;window.basket.cancel();}});
canvas.addEventListener('pointercancel',()=>{pointer=null;window.basket.cancel();});
window.addEventListener('blur',()=>{if(pointer!==null){pointer=null;window.basket.cancel();}});
window.addEventListener('keydown',e=>{if(e.key==='Escape')window.basket.cancel();});
canvas.addEventListener('contextmenu',e=>{e.preventDefault();window.basket.menu();});
canvas.addEventListener('dblclick',e=>{if(e.button===0){e.preventDefault();window.basket.boost();}});
resize();
try { await loadSprites(); window.basket.ready(); }
catch (error) { console.error('Chargement des sprites impossible', error); window.basket.assetError(); }
