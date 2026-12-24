const { app, BrowserWindow, screen, ipcMain, Menu, Tray, nativeImage, globalShortcut, powerMonitor, dialog } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { performance } = require('node:perf_hooks');

let game, helpers, StarGesture, tray, windows = new Map(), drag = null, timer, rebuildTimer, saveTimer;
let hidden = false, paused = false, menuOpen = false, hover = null, lastTime = 0, lastMade = 0;
let settings = { monitor: 'all', total: 0, made: 0, gravity: 1650, hoop: null, hoopVisible: true, hoopMirrored: false };
let settingsFile;
const smoke = process.argv.includes('--smoke-test');
const smokeDir = process.env.BASKET_SMOKE_DIR;
app.setName('BasketDesktop');
if (process.platform === 'win32') app.setAppUserModelId('fr.basketdesktop.app');
if (!smoke && !app.requestSingleInstanceLock()) app.quit();
else app.on('second-instance', () => { if (game) { hidden = false; showHide(); game.spawn(); } });

function readSettings() {
  settingsFile = path.join(app.getPath('userData'), 'preferences.json');
  try {
    const v = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
    if (v.monitor === 'all' || typeof v.monitor === 'number') settings.monitor = v.monitor;
    for (const key of ['total','made']) if (Number.isSafeInteger(v[key]) && v[key] >= 0) settings[key] = v[key];
    if ([1000,1650,2300].includes(v.gravity)) settings.gravity = v.gravity;
    if (Number.isFinite(v.hoop?.x) && Number.isFinite(v.hoop?.y)) settings.hoop = v.hoop;
    for (const key of ['hoopVisible','hoopMirrored']) if (typeof v[key] === 'boolean') settings[key] = v[key];
  } catch { /* New install or malformed preferences: retain safe defaults. */ }
}
function saveSettings() {
  if (!game || !settingsFile) return;
  try {
    const data = { ...settings, total: game.total, made: game.made, hoop: game.hoop, gravity: game.gravity, hoopVisible: game.hoopVisible, hoopMirrored: game.hoopMirrored };
    fs.mkdirSync(path.dirname(settingsFile), { recursive: true });
    fs.writeFileSync(settingsFile + '.tmp', JSON.stringify(data, null, 2));
    fs.renameSync(settingsFile + '.tmp', settingsFile);
  } catch (error) { console.error('Enregistrement des préférences impossible:', error.message); }
}
function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(saveSettings, 300); }
function displays() {
  const all = screen.getAllDisplays();
  if (settings.monitor !== 'all') {
    const selected = all.find(d => d.id === settings.monitor);
    if (selected) return [selected];
    settings.monitor = screen.getPrimaryDisplay().id;
    return [screen.getPrimaryDisplay()];
  }
  return all;
}
function activeAreas() { return displays().map(d => ({ ...d.workArea, id: d.id })); }
function trusted(event) { return [...windows.values()].some(w => !w.win.isDestroyed() && w.win.webContents === event.sender); }
function setIgnore(entry, ignore) {
  if (entry.ignore !== ignore && !entry.win.isDestroyed()) {
    entry.win.setIgnoreMouseEvents(ignore, { forward: true }); entry.ignore = ignore;
  }
}
function sendFrame(entry) {
  if (!entry.ready || entry.win.isDestroyed()) return;
  entry.win.webContents.send('basket:frame', { viewport: entry.win.getContentBounds(),
    state: { ...game.snapshot(), areas: game.areas, hover: menuOpen ? null : hover, hint: true } });
}
function renderAll() { for (const entry of windows.values()) sendFrame(entry); }
function makeWindows() {
  cancelDrag();
  for (const entry of windows.values()) entry.win.destroy();
  windows.clear();
  if (game) game.setAreas(activeAreas());
  for (const d of displays()) {
    const win = new BrowserWindow({ ...d.bounds, frame: false, transparent: true, backgroundColor: '#00000000',
      resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
      hasShadow: false, skipTaskbar: true, alwaysOnTop: true, show: false, title: 'BasketDesktop',
      enableLargerThanScreen: true,
      webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true,
        nodeIntegration: false, backgroundThrottling: false, spellcheck: false, devTools: !app.isPackaged } });
    const entry = { win, display: d, ignore: null, ready: false };
    windows.set(d.id, entry);
    win.setAlwaysOnTop(true, 'screen-saver');
    if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    setIgnore(entry, true);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', e => e.preventDefault());
    win.webContents.session.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    win.webContents.on('render-process-gone', () => { cancelDrag(); if (!win.isDestroyed()) win.reload(); });
    win.webContents.on('console-message', (_event, details) => { if (smoke) console.log('RENDERER:', details.message); });
    win.loadFile(path.join(__dirname, 'overlay.html')).catch(error => dialog.showErrorBox('BasketDesktop', error.message));
    win.once('ready-to-show', () => { if (!hidden) win.showInactive(); });
  }
}
function cancelDrag() {
  if (drag?.kind === 'ball') game.release(0,0);
  drag = null;
}
function begin(event) {
  if (hidden || menuOpen || !trusted(event)) return;
  const p = screen.getCursorScreenPoint(), kind = helpers.hitTest(p, game.snapshot());
  if (!kind) return;
  const target = kind === 'ball' ? game.ball : game.hoop;
  drag = { kind, owner: event.sender.id, dx: p.x - target.x, dy: p.y - target.y, samples: [] };
  if (kind === 'ball' && !game.starMode) drag.gesture = new StarGesture(p,performance.now());
  if (kind === 'ball') game.grab();
  sampleDrag(p, performance.now());
}
function sampleDrag(p, now) {
  if (!drag) return;
  const point = { x: p.x - drag.dx, y: p.y - drag.dy };
  if (drag.kind === 'hoop') game.moveHoop(point);
  else {
    drag.gesture?.sample(p,now);
    Object.assign(game.ball, helpers.constrain(point, game.areas));
    drag.samples.push({ x: game.ball.x, y: game.ball.y, t: now });
    drag.samples = drag.samples.filter(s => now - s.t <= 120);
  }
}
function release(event) {
  if (!trusted(event) || !drag || event.sender.id !== drag.owner) return;
  const now = performance.now(); sampleDrag(screen.getCursorScreenPoint(), now);
  if (drag.kind === 'ball') {
    if (drag.gesture?.finish(screen.getCursorScreenPoint(),now)) game.activateStars();
    const v = helpers.releaseVelocity(drag.samples, now); game.release(v.vx, v.vy);
  }
  drag = null; saveSoon();
}
function showHide() {
  cancelDrag();
  for (const entry of windows.values()) hidden ? entry.win.hide() : entry.win.showInactive();
  lastTime = performance.now(); updateTray(); renderAll();
}
function chooseMonitor(id) { settings.monitor = id; makeWindows(); saveSoon(); updateTray(); }
function toggleHoop() {
  cancelDrag();
  game.setHoopVisible(!game.hoopVisible);
  hover = null;
  saveSoon(); updateTray(); renderAll();
}
function orientHoop(mirrored) {
  cancelDrag(); game.setHoopMirrored(mirrored); hover=null;
  saveSoon();updateTray();renderAll();
}
function menuTemplate() {
  const all = screen.getAllDisplays(), primary = screen.getPrimaryDisplay().id;
  return [
    { label: `BasketDesktop v${app.getVersion()}  ·  ${game.total} points / ${game.made} paniers`, enabled: false },
    { type: 'separator' },
    { label: game.hoopVisible ? 'Masquer le panier — ballon seul' : 'Afficher le panier', click: toggleHoop },
    { type: 'separator' },
    { label: 'Orientation du panier', submenu: [
      { label: 'Vers la droite', type: 'radio', checked: !game.hoopMirrored, click: () => orientHoop(false) },
      { label: 'Vers la gauche (miroir)', type: 'radio', checked: game.hoopMirrored, click: () => orientHoop(true) }
    ] },
    { label: 'Écrans de jeu', submenu: [
      { label: 'Tous les écrans — passage libre', type: 'radio', checked: settings.monitor === 'all', click: () => chooseMonitor('all') },
      { type: 'separator' },
      ...all.map((d,i) => ({ label: `${i+1}. ${d.label || 'Écran'}${d.id === primary ? ' (principal)' : ''} — ${d.bounds.width} × ${d.bounds.height}`,
        type: 'radio', checked: settings.monitor === d.id, click: () => chooseMonitor(d.id) }))
    ] },
    { label: 'Gravité', submenu: [ ['Légère',1000],['Normale',1650],['Forte',2300] ].map(([label,g]) => ({label,type:'radio',checked:game.gravity===g,click:()=>{game.gravity=g;game.ball.sleep=false;saveSoon();updateTray();}})) },
    { label: paused ? 'Reprendre' : 'Pause', click: () => { cancelDrag(); paused = !paused; updateTray(); } },
    { label: 'Nouveau ballon', click: () => { cancelDrag(); game.spawn(); renderAll(); } },
    { label: 'Recentrer le panier', enabled: game.hoopVisible, click: () => { const r=game.areas[0];game.moveHoop({x:r.x+r.width*.74,y:r.y+r.height*.38});saveSoon();renderAll(); } },
    { label: 'Remettre le score à zéro', click: () => {game.total=0;game.made=0;lastMade=0;saveSoon();updateTray();} },
    { type: 'separator' },
    { label: hidden ? 'Afficher le jeu' : 'Masquer le jeu', accelerator: 'CommandOrControl+Alt+B', click: () => { hidden=!hidden;showHide(); } },
    { label: 'Quitter BasketDesktop', click: () => app.quit() }
  ];
}
function updateTray() { if (tray) {tray.setContextMenu(Menu.buildFromTemplate(menuTemplate()));tray.setToolTip(`BasketDesktop · ${game.total} points`);} }
function showMenu(event) {
  if (!trusted(event) || menuOpen) return;
  cancelDrag();menuOpen=true;
  renderAll();
  Menu.buildFromTemplate(menuTemplate()).popup({ window:BrowserWindow.fromWebContents(event.sender),callback:()=>{menuOpen=false;lastTime=performance.now();} });
}
function tick() {
  const now=performance.now(),dt=(now-lastTime)/1000;lastTime=now;
  if(hidden)return;
  const p=screen.getCursorScreenPoint(),oldHover=hover;
  sampleDrag(p,now);
  const wasActive=!game.ball.sleep || game.effects.length>0 || game.trail.particles.length>0 || game.time<10 || drag;
  if(!paused && !menuOpen)game.advance(dt);
  hover=drag?.kind || helpers.hitTest(p,game.snapshot());
  for(const entry of windows.values()) {
    const r=entry.display.bounds,inside=p.x>=r.x&&p.x<r.x+r.width&&p.y>=r.y&&p.y<r.y+r.height;
    setIgnore(entry, drag ? entry.win.webContents.id!==drag.owner : !(inside&&hover));
  }
  if(wasActive || hover!==oldHover)renderAll();
  if(game.made!==lastMade){lastMade=game.made;saveSoon();updateTray();}
}

app.whenReady().then(async()=>{
  Menu.setApplicationMenu(null);
  helpers=await import('./physics.mjs'); readSettings();
  ({StarGesture}=await import('./stars.mjs'));
  game=new helpers.Game(activeAreas());game.total=settings.total;game.made=settings.made;lastMade=game.made;game.gravity=settings.gravity;
  game.setHoopVisible(settings.hoopVisible);
  game.setHoopMirrored(settings.hoopMirrored);
  if(settings.hoop)game.hoop=helpers.constrainHoop(settings.hoop,game.areas,game.hoopMirrored);
  makeWindows();
  const icon=nativeImage.createFromPath(path.join(__dirname,'../assets/tray.png'));
  tray=new Tray(icon.resize({width:process.platform==='darwin'?18:24,height:process.platform==='darwin'?18:24}));
  tray.on('double-click',()=>{hidden=!hidden;showHide();});updateTray();
  if(process.platform==='darwin')app.dock?.hide();
  ipcMain.on('basket:ready',event=>{if(!trusted(event))return;const e=[...windows.values()].find(e=>e.win.webContents===event.sender);e.ready=true;sendFrame(e);});
  ipcMain.on('basket:begin',begin);ipcMain.on('basket:release',release);
  ipcMain.on('basket:cancel',event=>{if(trusted(event)&&drag?.owner===event.sender.id)cancelDrag();});
  ipcMain.on('basket:menu',showMenu);
  ipcMain.on('basket:boost',event=>{
    if(!trusted(event)||hidden||menuOpen||helpers.hitTest(screen.getCursorScreenPoint(),game.snapshot())!=='ball')return;
    cancelDrag();game.boostBall();renderAll();
  });
  ipcMain.on('basket:asset-error',event=>{if(trusted(event)){dialog.showErrorBox('BasketDesktop','Les visuels ne peuvent pas être chargés. Réextrayez le ZIP complet.');app.quit();}});
  globalShortcut.register('CommandOrControl+Alt+B',()=>{hidden=!hidden;showHide();});
  globalShortcut.register('CommandOrControl+Alt+R',()=>{cancelDrag();game.spawn();renderAll();});
  for(const event of ['display-added','display-removed','display-metrics-changed'])screen.on(event,()=>{
    clearTimeout(rebuildTimer);rebuildTimer=setTimeout(()=>{makeWindows();updateTray();saveSoon();},200);
  });
  powerMonitor.on('suspend',()=>{cancelDrag();saveSettings();});
  powerMonitor.on('resume',()=>{lastTime=performance.now();});
  lastTime=performance.now();timer=setInterval(tick,1000/60);
  if(smoke)setTimeout(async()=>{
    try{
      const entry=[...windows.values()][0];
      if(!entry?.ready)throw new Error('Renderer did not become ready');
      const image=await entry.win.webContents.capturePage();
      if(smokeDir){fs.mkdirSync(smokeDir,{recursive:true});fs.writeFileSync(path.join(smokeDir,'electron-smoke.png'),image.toPNG());}
      console.log('SMOKE_OK',JSON.stringify({windows:windows.size,rendererReady:entry.ready,ball:game.ball,viewport:entry.display.bounds}));app.exit(0);
    }catch(error){console.error(error);app.exit(1);}
  },1800);
}).catch(error=>{console.error(error);dialog.showErrorBox('BasketDesktop',error.message);app.exit(1);});
app.on('window-all-closed',()=>{});
app.on('before-quit',()=>{clearInterval(timer);clearTimeout(saveTimer);clearTimeout(rebuildTimer);saveSettings();globalShortcut.unregisterAll();});
