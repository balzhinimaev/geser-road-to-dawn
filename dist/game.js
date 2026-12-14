import { Atlas } from './atlas.js';
import { readTrail, progress, stages, lettersEnd } from './campaign.js';
import { createWorld } from './world.js';
import { Renderer } from './renderer.js';

const W=960,H=540,STEP=1/120,SAVE_KEY='geser-dawn-save-v1';
const $=id=>typeof document==='undefined'?null:document.getElementById(id);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const show=(id,value=true)=>{if($(id))$(id).hidden=!value;};

class Sound {
  constructor(){this.enabled=false;this.ctx=null;}
  init(){try{if(!this.ctx)this.ctx=new(window.AudioContext||window.webkitAudioContext)();this.ctx.resume();}catch{} }
  toggle(){this.enabled=!this.enabled;if(this.enabled)this.init();this.sync();return this.enabled;}
  sync(){for(const id of ['soundToggle','muteBtn']){const e=$(id);if(e){e.setAttribute('aria-pressed',String(this.enabled));e.setAttribute('aria-label',this.enabled?'Выключить звук':'Включить звук');if(id==='soundToggle')e.textContent=this.enabled?'Звук включён':'Звук выключен';else e.innerHTML=this.enabled?'♪':'♩';}}}
  tone(freq,duration=.12,type='sine',vol=.07,slide=0){if(!this.enabled||!this.ctx)return;try{const c=this.ctx,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(freq,c.currentTime);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(25,freq+slide),c.currentTime+duration);g.gain.setValueAtTime(0,c.currentTime);g.gain.linearRampToValueAtTime(vol,c.currentTime+.012);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+duration);o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+duration+.02);}catch{}}
  play(name){const p={jump:[280,.16,'triangle',.035,160],dash:[160,.13,'sawtooth',.019,370],swing:[300,.09,'triangle',.04,-220],shoot:[650,.11,'triangle',.045,-370],hit:[100,.16,'square',.028,-65],collect:[700,.23,'sine',.065,250],checkpoint:[440,.5,'sine',.06,220],rescue:[520,.6,'sine',.07,260],hook:[530,.16,'triangle',.05,150],roar:[65,.6,'sawtooth',.055,-30],win:[520,1.5,'sine',.07,520],death:[190,.8,'triangle',.05,-140]};if(p[name])this.tone(...p[name]);}
}

class Input {
  constructor(game){this.game=game;this.held=new Set();this.pressed=new Set();this.pointers=new Map();this.keyMap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',Space:'jump',ArrowDown:'down',KeyS:'down',KeyJ:'attack',KeyK:'shoot',ShiftLeft:'dash',ShiftRight:'dash',KeyL:'dash',KeyE:'hook',KeyF:'interact'};
    window.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||$('newJourney')?.open)return;
      if(game.mode==='map'){game.atlas.keys(e);return;}
      if(!$('controlsScreen').hidden){if(e.code==='Escape')game.pause();return;}
      if(e.code==='KeyM'){e.preventDefault();if(!e.repeat)game.atlas.open();return;}
      if(e.code==='KeyH'){e.preventDefault();if(!e.repeat)game.toggleJournal();return;}if(e.code==='KeyR'&&['playing','dead','paused'].includes(game.mode)){e.preventDefault();if(!e.repeat)game.retry();return;}if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(!e.repeat)game.pause();return;}if(e.code==='Enter'){if(game.mode==='title'&&e.target?.tagName==='BUTTON'&&e.target.getClientRects().length)return;if(['title','dialogue','dead'].includes(game.mode)){e.preventDefault();if(e.repeat)return;if(game.mode==='title')game.atlas.open();else if(game.mode==='dialogue')game.nextDialogue();else game.retry();}return;}if((e.code==='Space'||e.code==='KeyF')&&game.mode==='dialogue'){e.preventDefault();if(!e.repeat)game.nextDialogue();return;}const a=this.keyMap[e.code];if(a){e.preventDefault();if(!this.held.has(a))this.pressed.add(a);this.held.add(a);}});
    window.addEventListener('keyup',e=>{const a=this.keyMap[e.code];if(a)this.held.delete(a);});
    for(const b of document.querySelectorAll('[data-action]')){b.addEventListener('pointerdown',e=>{e.preventDefault();const a=b.dataset.action;b.setPointerCapture?.(e.pointerId);this.pointers.set(e.pointerId,a);this.held.add(a);this.pressed.add(a);b.classList.add('is-pressed');if(game.mode==='dialogue'&&a==='interact')game.nextDialogue();});const release=e=>{const a=this.pointers.get(e.pointerId);this.pointers.delete(e.pointerId);if(a&&![...this.pointers.values()].includes(a))this.held.delete(a);b.classList.remove('is-pressed');};b.addEventListener('pointerup',release);b.addEventListener('pointercancel',release);b.addEventListener('lostpointercapture',release);}
    $('gameCanvas').addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button===0&&game.mode==='playing')this.pressed.add('attack');});
    window.addEventListener('blur',()=>{this.clear();if(game.mode==='playing')game.pause();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden){this.clear();if(game.mode==='playing')game.pause();}});
  }
  down(a){return this.held.has(a);}take(a){const yes=this.pressed.has(a);this.pressed.delete(a);return yes;}
  clear(){this.held.clear();this.pressed.clear();this.pointers.clear();for(const b of document.querySelectorAll('.is-pressed'))b.classList.remove('is-pressed');}
}

export class Game {
  constructor(){
    this.mode='title'; this.time=0; this.playTime=0; this.camera={x:0,y:0};
    this.shake=0; this.flash=0; this.toastTimer=0; this.zoneTimer=0; this.hudTimer=0; this.uiCache='';
    this.sound=new Sound(); this.saved=this.loadSave(); this.resetWorld(); this.player.x=660;
    this.renderer=new Renderer($('gameCanvas'),this.world); this.input=new Input(this);
    this.bindUI(); this.sound.sync(); this.updateContinue(); this.makeExtraUI(); this.updateHUD(); this.setMode('title');
    this.atlas=new Atlas(this);this.atlas.open();
    let prev=performance.now(),acc=0;
    const frame=now=>{
      const rawDt=(now-prev)/1000,dt=Math.min(.25,rawDt); prev=now;
      if(this.mode==='map'){acc=0;requestAnimationFrame(frame);return;}
      this.frameMs=(this.frameMs||16)*.95+rawDt*1000*.05; acc+=dt;
      while(acc>=STEP){this.update(STEP);acc-=STEP;}
      this.renderer.render(this,dt); requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame); window.addEventListener('resize',()=>this.renderer.resize());
    window.geserGame={getState:()=>({mode:this.mode,player:{x:this.player.x,y:this.player.y,hp:this.player.hp,onGround:this.player.onGround,hanging:!!this.player.ledge,dashReady:this.player.dashReady},rescued:this.rescued,checkpoint:this.checkpoint.id,objective:this.objective()})};
  }
  resetWorld(){
    this.world=createWorld(); this.worldClock=0;
    this.trail=readTrail(null);this.mission=progress(null,this.world);
    this.blockedBy=null;
    this.world.platforms.forEach((q,i)=>Object.assign(q,{id:q.id||`platform-${i}`,homeX:q.x,homeY:q.y,dx:0,dy:0,enabled:!q.enabledBy,crumbleTimer:0,brokenTimer:0}));
    this.enemies=this.world.enemies.map(e=>({...e,alive:true,maxHp:e.hp||2,hp:e.hp||2,vx:0,vy:0,facing:-1,timer:0,hitTimer:0,homeY:e.y,homeX:e.x,onGround:false,phase:'idle'}));
    this.collectibles=this.world.collectibles.map(c=>({...c,collected:false}));
    this.checkpoints=this.world.checkpoints.map(c=>({...c,active:false}));
    this.npcs=this.world.npcs.map(n=>({...n,rescued:false}));
    this.puzzles=(this.world.puzzles||[]).map(q=>({...q,states:[...(q.initial||[])],progress:0,solved:false}));
    this.switches=(this.world.switches||[]).map(s=>({...s,timer:0,mode:0,hitCooldown:0,latched:false,activePulse:0,errorPulse:0}));
    this.crates=(this.world.crates||[]).map(q=>({...q,kind:'crate',isCrate:true,homeX:q.x,homeY:q.y,vx:0,vy:0,onGround:false,grabbed:false}));
    this.plates=(this.world.plates||[]).map(q=>({...q,weight:null,pressed:false,latched:false}));
    this.grabbedCrateId=null;
    this.gates=(this.world.gates||[]).map(g=>({...g,open:false}));
    this.gates.push({id:'gate-travelers',x:this.world.boss.arenaL+54,y:0,w:28,h:this.world.height+140,requires:'rescues:2',open:false});
    this.hazards=(this.world.hazards||[]).map(h=>({...h,active:h.type==='spikes',warning:false}));
    this.bossPosts=(this.world.bossPosts||[]).map(s=>({...s,kind:'bossPost',name:'Смоляная ловушка',armedTimer:0,spent:false}));
    this.boss={...this.world.boss,maxHp:this.world.boss.hp||20,hp:this.world.boss.hp||20,active:false,defeated:false,facing:-1,phase:'idle',timer:1.3,hitTimer:0,vx:0,vy:0,onGround:true,stunDamage:0,lastPostId:null,cycle:0};
    this.player={x:this.world.spawn.x,y:this.world.spawn.y,w:24,h:43,vx:0,vy:0,facing:1,onGround:false,hp:5,maxHp:5,invuln:0,attackTimer:0,dashTimer:0,animTime:0,jumps:0,coyote:0,jumpBuffer:0,dashCooldown:0,dashReady:true,attackCooldown:0,shootCooldown:0,hookCooldown:0,ledge:null,ledgeCooldown:0,climbTimer:0,climbDir:0,dropTimer:0,support:null};
    this.checkpoint={id:'start',x:this.world.spawn.x,y:this.world.spawn.y};
    this.arrows=[]; this.particles=[]; this.hookTarget=null; this.hookCandidate=null; this.hookTime=0;
    this.rescued=0; this.embers=0; this.pages=0; this.failures=0; this.killed=new Set(); this.lastZone=-1;
    this.bossMessageShown=false; this.interaction=null; this.restTimer=0; this.exitReminder=false;this.journalNoteId=null;this.journalHintOpen=false;this.zoneName='Последний огонь';this.syncRuneSymbols();
  }
  bindUI(){
    const on=(id,fn)=>$(id)?.addEventListener('click',fn);
    for(const id of ['menuMapBtn','mapBtn','pauseMapBtn','winMapBtn','deadMapBtn'])on(id,()=>this.atlas.open());
    const reset=()=>{const dialog=$('newJourney');dialog.returnValue='';dialog.showModal();};
    $('newJourney').addEventListener('close',()=>{if($('newJourney').returnValue==='reset')this.start(false);});
    on('startBtn',reset);on('continueBtn',()=>this.start(true));on('pauseBtn',()=>this.pause());
    on('resumeBtn',()=>this.pause());on('restartBtn',()=>this.retry());on('menuBtn',()=>this.goMenu());
    on('retryBtn',()=>this.retry());on('replayBtn',reset);on('winMenuBtn',()=>this.goMenu());
    on('dialogueNext',()=>this.nextDialogue());for(const id of ['soundToggle','muteBtn'])on(id,()=>this.sound.toggle());
    on('controlsBtn',()=>show('controlsScreen'));on('pauseControlsBtn',()=>show('controlsScreen'));on('closeControls',()=>show('controlsScreen',false));
    for(const id of ['journalBtn','pauseJournalBtn'])on(id,()=>this.openJournal());
    on('closeJournal',()=>this.closeJournal());
    on('journalHintBtn',()=>{this.journalHintOpen=!this.journalHintOpen;this.renderJournal();});
    on('touchToggle',()=>{document.body.classList.toggle('touch-enabled');$('touchToggle')?.setAttribute('aria-pressed',String(document.body.classList.contains('touch-enabled')));});
  }
  makeExtraUI(){
    if(!$('interactionPrompt')){const e=document.createElement('div');e.id='interactionPrompt';e.hidden=true;e.className='interaction-prompt';e.setAttribute('aria-live','polite');($('gameShell')||document.body).appendChild(e);}
  }
  setMode(mode){
    this.mode=mode;
    show('mapScreen',mode==='map');
    if(mode==='map'||mode==='title')$('mapBtn')?.classList.remove('map-unlocked');
    const shell=$('gameShell');if(shell)shell.inert=mode==='map';
    for(const [id,m]of Object.entries({titleScreen:'title',pauseScreen:'paused',deathScreen:'dead',winScreen:'won',dialogue:'dialogue',journalScreen:'journal'}))show(id,mode===m);
    show('hud',mode==='playing'||mode==='paused');show('bossHud',this.boss.active&&!this.boss.defeated&&mode!=='title');show('touchControls',mode==='playing');
    if(mode!=='playing'){show('interactionPrompt',false);show('toast',false);show('zoneToast',false);}
    if(typeof document!=='undefined')document.body.dataset.gameMode=mode;
    this.input?.clear();this.syncDiagnostics();
  }
  start(continuing,camp=null){
    this.resetWorld();this.renderer.world=this.world;this.playTime=0;this.shake=0;this.flash=0;
    if(continuing&&this.saved){
      const original=this.saved;
      this.applySave(original);
      // Migrate old saves in their original location before moving to a camp.
      if(camp && this.checkpoints.some(q=>q.id===camp)){
        const target=this.snapshot();target.checkpoint=camp;
        this.resetWorld();this.renderer.world=this.world;this.applySave(target);
      }
    }
    else{this.saved=null;try{localStorage.removeItem(SAVE_KEY);}catch{}}
    this.camera.x=clamp(this.player.x-W*.35,0,this.world.width-W);this.camera.y=0;this.lastZone=-1;
    this.setMode('playing');show('controlsScreen',false);this.sound.init();this.updateHUD(true);
    this.player.invuln=1.1;
    this.saveProgress();
    this.toast(this.objective(),2,true);
  }

  goMenu(){this.saveProgress();this.setMode('title');this.player.x=660;this.player.y=417;this.camera.x=0;this.camera.y=0;this.updateContinue();}
  pause(){
    if($('controlsScreen')&&!$('controlsScreen').hidden){show('controlsScreen',false);return;}
    if(this.mode==='journal'){this.closeJournal();return;}
    if(this.mode==='playing'){this.setMode('paused');this.saveProgress();}
    else if(this.mode==='paused')this.setMode('playing');
  }
  toggleJournal(){if(this.mode==='journal')this.closeJournal();else if(['playing','paused'].includes(this.mode))this.openJournal();}
  openJournal(noteId=null,excerpt=null){
    if(!['playing','paused','title','journal'].includes(this.mode))return;
    if(this.mode!=='journal')this.journalReturn=this.mode;
    const nearby=(this.world.puzzleNotes||[]).find(q=>this.player.x>=q.fromX&&this.player.x<=q.toX);
    this.journalNoteId=noteId||nearby?.id||null;this.journalExcerpt=excerpt;this.journalHintOpen=false;
    this.setMode('journal');this.renderJournal();
  }
  closeJournal(){if(this.mode==='journal')this.setMode(this.journalReturn||'playing');}
  renderJournal(){
    const note=(this.world.puzzleNotes||[]).find(q=>q.id===this.journalNoteId);
    if($('journalTitle'))$('journalTitle').textContent=this.journalExcerpt?.title||note?.title||'Дневник проводника';
    if($('journalObjective'))$('journalObjective').textContent=this.objective();
    let body='';
    if(this.journalExcerpt)body+=`<article><p>${esc(this.journalExcerpt.text)}</p></article>`;
    else if(note)body+=`<article><p>${esc(note.text)}</p></article>`;
    else body+='<article><p>Найди трёх потерявшихся путников и открой дорогу через владения Орголи. Знаки, отметины и механизмы в лесу помогут понять путь.</p></article>';
    const pages=this.collectibles.filter(q=>q.type==='page'&&q.collected);
    if(pages.length)body+='<h3>Записки Нары</h3>'+pages.map(q=>`<article><h4>${esc(q.title||'Запись')}</h4><p>${esc(q.text||'')}</p></article>`).join('');
    if(pages.length===3)body+='<article><h4>На обороте</h4><p>'+esc(lettersEnd)+'</p></article>';
    if($('journalEntries'))$('journalEntries').innerHTML=body;
    show('journalHintBtn',!!note?.hint);show('journalHint',!!note?.hint&&this.journalHintOpen);
    if($('journalHint'))$('journalHint').textContent=note?.hint||'';
    if($('journalHintBtn')){$('journalHintBtn').textContent=this.journalHintOpen?'Скрыть подсказку':'Показать подсказку';$('journalHintBtn').setAttribute('aria-expanded',String(this.journalHintOpen));}
  }
  loadSave(){try{const s=JSON.parse(localStorage.getItem(SAVE_KEY));return s&&[1,2,3,4].includes(s.version)&&Number.isFinite(s.embers)?s:null;}catch{return null;}}
  updateContinue(){show('continueBtn',!!this.saved);show('startBtn',!!this.saved);}
  snapshot(){
    return {version:4,trail:{...this.trail},checkpoint:this.checkpoint.id,embers:this.embers,rescued:this.npcs.filter(n=>n.rescued).map(n=>n.id),collected:this.collectibles.filter(c=>c.collected).map(c=>c.id),killed:[...this.killed],bossDefeated:this.boss.defeated,playTime:this.playTime,failures:this.failures,puzzles:this.puzzles.filter(q=>q.solved).map(q=>q.id),latches:this.switches.filter(q=>q.latched).map(q=>q.id),puzzleStates:Object.fromEntries(this.puzzles.map(q=>[q.id,q.states])),plateLatches:this.plates.filter(q=>q.latched).map(q=>q.id),crates:this.crates.map(q=>({id:q.id,x:q.x,y:q.y}))};
  }
  saveProgress(){
    if(this.mode==='title'||this.mode==='map'||!this.checkpoint)return;
    const previous=this.mission.frontier;
    const s=this.snapshot();this.mission=progress(s,this.world);
    s.trail.known=this.trail.known=this.mission.frontier;
    this.saved=s;
    try{localStorage.setItem(SAVE_KEY,JSON.stringify(s));}catch{}
    this.updateContinue();
    if(this.mission.frontier>previous){
      if($('mapBtn'))$('mapBtn').classList.add('map-unlocked');
      this.toast('Открыто · '+stages[this.mission.frontier].name,2,true);
      this.burst(this.player.x+12,this.player.y+20,20,'#ffcb71',85);
    }
  }
  applySave(s){
    this.trail=readTrail(s);
    const cp=this.checkpoints.find(c=>c.id===s.checkpoint);if(cp){this.checkpoint={...cp,x:cp.x-12,y:cp.y-43};cp.active=true;}
    this.player.x=this.checkpoint.x;this.player.y=this.checkpoint.y;this.embers=s.embers||0;
    for(const n of this.npcs)n.rescued=(s.rescued||[]).includes(n.id);this.rescued=this.npcs.filter(n=>n.rescued).length;
    for(const c of this.collectibles)c.collected=(s.collected||[]).includes(c.id);this.pages=this.collectibles.filter(c=>c.collected&&c.type==='page').length;
    this.killed=new Set(s.killed||[]);for(const e of this.enemies)if(this.killed.has(e.id)){e.alive=false;e.hp=0;}
    for(const q of this.puzzles){
      q.solved=(s.puzzles||[]).includes(q.id);if(s.version===1&&this.player.x>2400)q.solved=true;
      const states=s.puzzleStates?.[q.id];if(Array.isArray(states)&&states.length===q.initial?.length&&states.every(v=>Number.isInteger(v)&&v>=0&&v<q.symbols.length))q.states=[...states];
      if(q.solved&&q.target)q.states=[...q.target];q.progress=q.solved?(q.target||q.sequence).length:0;
    }this.syncRuneSymbols();
    for(const q of this.switches){q.latched=(s.latches||[]).includes(q.id);if(s.version===1&&this.player.x>4800&&q.kind==='lever')q.latched=true;}
    for(const q of this.plates)q.latched=(s.plateLatches||[]).includes(q.id)||(s.version<3&&this.player.x>5900);
    for(const q of this.crates){const saved=(s.crates||[]).find(c=>c.id===q.id);if(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.y)&&saved.x>=5540&&saved.x<=6180-q.w&&saved.y>=300&&saved.y<=490){q.x=saved.x;q.y=saved.y;}}
    for(const q of this.switches)if(q.kind==='latch'&&this.plates.some(p=>p.id===q.target&&p.latched))q.latched=true;
    if(s.bossDefeated){this.boss.hp=0;this.boss.defeated=true;this.boss.active=false;}
    this.playTime=s.playTime||0;this.failures=s.failures||0;this.updateWorld(0);
    if(this.resolveCrateSpawnOverlap())this.updateWorld(0);
    this.mission=progress(this.snapshot(),this.world);
  }
  resolveCrateSpawnOverlap(){
    const p=this.player,blocking=this.crates.filter(q=>overlap(p,q));if(!blocking.length)return false;
    const surfaces=this.collisionPlatforms().filter(q=>this.platformActive(q)),feet=p.y+p.h;
    const safe=(x,y)=>{
      const box={x,y,w:p.w,h:p.h};if(x<0||x+p.w>this.world.width||surfaces.some(q=>overlap(box,q)))return null;
      if(this.hazards.some(q=>overlap(box,q)))return null;
      return surfaces.find(q=>Math.abs(q.y-y-p.h)<.1&&x>=q.x+.5&&x+p.w<=q.x+q.w-.5)||null;
    };
    const sides=blocking.flatMap(q=>[{x:q.x-p.w-2,y:feet-p.h},{x:q.x+q.w+2,y:feet-p.h}]).sort((a,b)=>Math.abs(a.x-this.checkpoint.x)-Math.abs(b.x-this.checkpoint.x));
    const tops=blocking.map(q=>({x:clamp(this.checkpoint.x,q.x+1,q.x+q.w-p.w-1),y:q.y-p.h}));
    for(const pos of [...sides,...tops]){
      const support=safe(pos.x,pos.y);if(!support)continue;
      Object.assign(p,{...pos,vx:0,vy:0,onGround:true,support,ledge:null});return true;
    }
    return false;
  }
  retry(){
    const s=this.saved,elapsed=this.playTime||0,failures=this.failures||0;this.resetWorld();this.renderer.world=this.world;
    if(s)this.applySave(s);this.playTime=Math.max(this.playTime||0,elapsed);this.failures=Math.max(this.failures,failures)+1;
    this.camera.x=clamp(this.player.x-W*.35,0,this.world.width-W);this.camera.y=0;this.player.invuln=1.5;
    this.setMode('playing');this.updateHUD(true);this.toast('Новая попытка. Посмотри на маршрут перед прыжком.',2.6);
  }
  beginDialogue(npc,callback){this.dialogueNPC=npc;this.dialogueLines=Array.isArray(npc.lines)?npc.lines:[String(npc.lines||'')];this.dialogueIndex=0;this.dialogueCallback=callback;this.setMode('dialogue');if($('speaker'))$('speaker').textContent=npc.name||'Путник';this.renderDialogue();}
  renderDialogue(){if($('dialogueText'))$('dialogueText').textContent=this.dialogueLines[this.dialogueIndex];if($('dialogueNext'))$('dialogueNext').textContent=this.dialogueIndex>=this.dialogueLines.length-1?'В путь':'Дальше';}
  nextDialogue(){if(this.mode!=='dialogue')return;this.dialogueIndex++;if(this.dialogueIndex<this.dialogueLines.length)this.renderDialogue();else{const cb=this.dialogueCallback;this.dialogueCallback=null;this.setMode('playing');if(cb)cb();}}
  toast(text,seconds=1.6,essential=false){
    if(!essential||this.mode!=='playing')return;
    if($('toast')){$('toast').textContent=String(text).slice(0,70);show('toast');this.toastTimer=Math.min(2,seconds);}
  }
  zoneToast(z){this.zoneName=z.title;show('zoneToast',false);}
  objective(){
    if(this.trail.finished)return this.pages===3?'Открой последнюю запись Нары':'Найди все записки Нары · '+this.pages+'/3';
    if(this.boss.defeated)return this.rescued<3?`Спаси оставшихся путников: ${this.rescued}/3`:'Все спасены. Доберись до перевала';
    if(this.boss.active)return this.boss.phase==='stunned'?'Ловушка сработала! Атакуй Орголи':this.bossPosts.some(q=>q.armedTimer>0)?'Заманивай тигра к горящей ловушке':'F у ловушки · взведи и заманивай';
    const stage=this.mission?.levels[this.mission.first];
    if(stage){
      const goal=stage.goals.find(q=>!q.done);
      if(goal?.key==='weight' && this.plates[0].weight==='crate')return stage.goals[1].text;
      return goal?.text||stage.name;
    }
    return `Найди пропавших путников · ${this.rescued}/3`;
  }
  challengeLabel(){
    const lever=this.switches.find(q=>q.kind==='lever'&&q.timer>0&&!q.latched);
    if(lever)return `Мост · ${lever.timer.toFixed(1)} с`;
    const post=this.boss.active&&this.bossPosts.find(q=>q.armedTimer>0);
    return post?`Ловушка · ${post.armedTimer.toFixed(1)} с`:'';
  }
  updateHUD(force=false){
    const p=this.player,label=this.challengeLabel(),code=[p.hp,this.embers,this.rescued,this.boss.hp,this.boss.active,this.objective(),p.dashReady,!!p.ledge,label].join('|');
    if(code===this.uiCache&&!force)return;this.uiCache=code;
    if($('hearts'))$('hearts').innerHTML=Array.from({length:5},(_,i)=>`<span class="heart ${i<p.hp?'filled':'empty'}" aria-hidden="true">♥</span>`).join('');
    $('hearts')?.setAttribute('aria-label',`Здоровье: ${p.hp} из 5`);
    if($('emberCount'))$('emberCount').textContent=String(this.embers).padStart(2,'0');
    if($('rescueCount'))$('rescueCount').textContent=`${this.rescued}/3`;
    if($('objective'))$('objective').textContent=this.objective();
    if($('bossBar'))$('bossBar').style.width=`${Math.max(0,this.boss.hp/this.boss.maxHp*100)}%`;
    if($('traversalStatus')){$('traversalStatus').textContent=p.ledge?'Зацеп за край':p.dashReady?'Рывок готов':'Нужна опора';$('traversalStatus').dataset.ready=String(p.dashReady);}
    if($('challengeStatus')){$('challengeStatus').textContent=label;show('challengeStatus',!!label);}
    show('bossHud',this.boss.active&&!this.boss.defeated&&this.mode!=='title');
  }
  syncDiagnostics(){
    const cv=$('gameCanvas');if(!cv)return;
    Object.assign(cv.dataset,{playerX:String(Math.round(this.player.x)),playerY:String(Math.round(this.player.y)),bossPhase:this.boss.phase,bossHp:String(this.boss.hp),checkpoint:this.checkpoint.id,rescued:String(this.rescued),gameMode:this.mode,frameMs:String(Math.round(this.frameMs||0)),playTime:(this.playTime||0).toFixed(1),hanging:String(!!this.player.ledge),dashReady:String(this.player.dashReady),support:this.player.support?.id||'',puzzleProgress:this.puzzles.map(q=>`${q.id}:${q.states.join('.')}:${q.solved}`).join(','),bridgeTimer:(this.switches.find(q=>q.kind==='lever')?.timer||0).toFixed(1),failures:String(this.failures),bridgeMode:String(this.switches.find(q=>q.kind==='lever')?.mode||0),plates:this.plates.map(q=>`${q.id}:${q.pressed}:${q.latched}`).join(','),gateStates:this.gates.map(q=>`${q.id}:${q.open}`).join(','),plateWeights:this.plates.map(q=>`${q.id}:${q.weight||'none'}`).join(','),holdingCrate:this.grabbedCrateId||'',crateX:String(Math.round(this.crates[0]?.x||0)),journalHint:String(!!this.journalHintOpen)});
  }
  burst(x,y,count=12,color='#e9b96b',speed=110){for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,v=speed*(.3+Math.random()),life=.25+Math.random()*.45;this.particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-35,life,maxLife:life,color,size:2+Math.random()*3});}if(this.particles.length>240)this.particles.splice(0,this.particles.length-240);}
  platformActive(q){return q.enabled!==false&&!(q.brokenTimer>0)&&!q.open;}
  collisionPlatforms(){return this.world.platforms.concat(this.gates.filter(g=>!g.open),this.crates||[]);}
  requirementMet(id){
    if(id==='island'||id==='cliff'||id==='nara')return this.trail[id];
    if(id==='sun-seal' && this.trail.known<2 && !this.npcs.some(n=>n.id==='captive-bridgewright'&&n.rescued))return false;
    if(id==='crossing')return this.trail.known>=4||(this.switches.some(s=>s.id==='bridge-lever'&&s.latched)&&this.npcs.some(n=>n.id==='captive-keeper'&&n.rescued));
    if(id==='grate-latched')return this.trail.known>=5||this.plates.some(p=>p.latched);
    if(id==='rescues:2')return this.rescued>=2||this.boss.defeated;
    return this.puzzles.some(q=>q.id===id&&q.solved)||this.switches.some(q=>q.id===id&&(q.latched||q.timer>0))||this.plates.some(q=>q.id===id&&(q.pressed||q.latched));
  }
  syncRuneSymbols(){
    for(const q of this.puzzles){
      if(q.kind!=='coupled')continue;
      q.progress=q.states.reduce((n,value,i)=>n+(value===q.target[i]?1:0),0);
      for(const lever of this.switches.filter(s=>s.puzzle===q.id))lever.symbol=q.symbols[q.states[lever.index]];
    }
  }
  releaseCrate(){for(const q of this.crates)q.grabbed=false;this.grabbedCrateId=null;this.player.grabbing=false;}
  grabCrate(id){
    const q=this.crates.find(c=>c.id===id),p=this.player;
    if(!q)return;if(this.grabbedCrateId===id){this.releaseCrate();return;}
    if(!p.onGround||Math.abs(p.y+p.h-q.y-q.h)>16)return;
    this.releaseCrate();this.grabbedCrateId=q.id;q.grabbed=true;p.grabbing=true;p.grabSide=p.x+p.w/2<q.x+q.w/2?-1:1;
    p.x=p.grabSide<0?q.x-p.w:q.x+q.w;p.vx=0;this.sound.play('hook');
  }
  moveCrate(q,dx){
    const before=q.x;q.x+=dx;
    for(const wall of this.collisionPlatforms()){
      if(wall===q||!this.platformActive(wall)||wall.oneWay||wall.type==='wood')continue;
      if(overlap(q,wall)){if(dx>0)q.x=wall.x-q.w;else if(dx<0)q.x=wall.x+wall.w;}
    }
    q.x=clamp(q.x,0,this.world.width-q.w);return Math.abs(q.x-before)>.001;
  }
  updateCrates(dt){
    for(const q of this.crates){q.vx=0;q.vy=Math.min(800,q.vy+1450*dt);this.moveBody(q,dt);
      if(q.y>this.world.height){Object.assign(q,{x:q.homeX,y:q.homeY,vx:0,vy:0});if(q.grabbed)this.releaseCrate();}
    }
  }
  updateGrabbedCrate(){
    if(!this.grabbedCrateId)return;
    const q=this.crates.find(c=>c.id===this.grabbedCrateId),p=this.player;
    if(!q||!p.onGround||Math.abs(p.y+p.h-q.y-q.h)>18){this.releaseCrate();return;}
    const desired=p.grabSide<0?p.x+p.w:p.x-q.w;
    this.moveCrate(q,desired-q.x);
    p.x=p.grabSide<0?q.x-p.w:q.x+q.w;
  }
  updatePressurePlates(){
    for(const plate of this.plates){
      const presses=body=>{
        const contact=Math.min(body.x+body.w,plate.x+plate.w)-Math.max(body.x,plate.x);
        return contact>=Math.min(body.w,plate.w)*.55&&Math.abs(body.y+body.h-(plate.y+plate.h))<9;
      };
      plate.weight=this.crates.some(presses)?'crate':presses(this.player)?'player':null;
      plate.pressed=!!plate.weight;
    }
  }
  updateWorld(dt){
    this.worldClock+=dt;this.updateCrates(dt);this.updatePressurePlates();
    for(const s of this.switches){s.timer=Math.max(0,s.timer-dt);s.hitCooldown=Math.max(0,s.hitCooldown-dt);s.activePulse=Math.max(0,s.activePulse-dt);s.errorPulse=Math.max(0,s.errorPulse-dt);}
    for(const s of this.bossPosts)s.armedTimer=Math.max(0,s.armedTimer-dt);
    for(const g of this.gates){const desired=this.requirementMet(g.requires);g.open=desired||(g.open&&overlap(g,this.player));}
    const rider=this.player.onGround?this.player.support:null;
    for(const q of this.world.platforms){
      const ox=q.x,oy=q.y;
      if(q.motion){const m=q.motion,offset=Math.sin(this.worldClock*Math.PI*2/m.period+(m.phase||0))*m.range;q.x=q.homeX+(m.axis==='x'?offset:0);q.y=q.homeY+(m.axis==='y'?offset:0);}
      q.dx=q.x-ox;q.dy=q.y-oy;q.enabled=!q.enabledBy||this.requirementMet(q.enabledBy);
      if(q.phaseSwitch){const lever=this.switches.find(s=>s.id===q.phaseSwitch);q.enabled=q.enabled&&!!lever&&(lever.latched||lever.mode===q.phase);}
      if(q.brokenTimer>0)q.brokenTimer=Math.max(0,q.brokenTimer-dt);
      else if(q.crumbleTimer>0){q.crumbleTimer-=dt;if(q.crumbleTimer<=0){q.crumbleTimer=0;q.brokenTimer=q.crumble?.reset||3;this.burst(q.x+q.w/2,q.y,9,'#b19165',80);}}
      if(rider===q){if(this.platformActive(q)){this.player.x+=q.dx;this.player.y+=q.dy;}else{this.player.onGround=false;this.player.support=null;this.player.coyote=0;}}
    }
    for(const h of this.hazards){if(h.type==='vent'){const phase=((this.worldClock+(h.phase||0))%h.period+h.period)%h.period;h.active=phase<h.on;h.warning=!h.active&&phase>h.period-(h.warn||.55);}else h.active=true;}
  }
  update(dt){
    this.time+=dt;this.shake=Math.max(0,this.shake-dt*22);this.flash=Math.max(0,this.flash-dt*3);
    if(this.toastTimer>0&&(this.toastTimer-=dt)<=0)show('toast',false);if(this.zoneTimer>0&&(this.zoneTimer-=dt)<=0)show('zoneToast',false);
    for(const q of this.particles){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=120*dt;q.life-=dt;}this.particles=this.particles.filter(q=>q.life>0);
    if(this.mode!=='playing'){this.player.animTime+=dt;return;}
    this.playTime+=dt;this.updateWorld(dt);this.updatePlayer(dt);if(this.mode!=='playing')return;
    this.updateHazards();if(this.mode!=='playing')return;
    this.updateEnemies(dt);if(this.mode!=='playing'){this.updateHUD(true);return;}
    this.updateBoss(dt);if(this.mode!=='playing'){this.updateHUD(true);return;}
    this.updateArrows(dt);this.updateTrail();this.updateObjects(dt);this.updateCamera(dt);
    this.hudTimer-=dt;if(this.hudTimer<=0){this.updateHUD();this.syncDiagnostics();this.hudTimer=.1;}
    this.input.pressed.clear();
  }
  getHookCandidate(){
    const p=this.player,center={x:p.x+12,y:p.y+18};
    const hooks=this.world.hooks.filter(h=>dist(h,center)<330&&h.y<center.y+45&&!this.gates.some(g=>!g.open&&Math.min(center.x,h.x)<g.x&&Math.max(center.x,h.x)>g.x));
    hooks.sort((a,b)=>(dist(a,center)+(Math.sign(a.x-center.x)!==p.facing?140:0))-(dist(b,center)+(Math.sign(b.x-center.x)!==p.facing?140:0)));
    return hooks[0]||null;
  }
  updatePlayer(dt){
    const p=this.player,I=this.input;
    for(const key of ['invuln','attackTimer','dashTimer','dashCooldown','attackCooldown','shootCooldown','hookCooldown','ledgeCooldown','climbTimer','dropTimer'])p[key]=Math.max(0,p[key]-dt);
    p.animTime+=dt;
    if(this.grabbedCrateId&&['jump','dash','hook'].some(k=>I.pressed.has(k)))this.releaseCrate();
    if(I.take('jump'))p.jumpBuffer=.12;else p.jumpBuffer=Math.max(0,p.jumpBuffer-dt);
    if(p.onGround){p.coyote=.09;p.jumps=0;p.dashReady=true;}else p.coyote=Math.max(0,p.coyote-dt);
    const move=(I.down('right')?1:0)-(I.down('left')?1:0);if(move&&!p.ledge)p.facing=move;
    const down=I.take('down');
    if(p.ledge){
      const q=p.ledge.platform,side=p.ledge.side;
      if(!this.platformActive(q)){p.ledge=null;p.ledgeCooldown=.3;}
      else{
        p.x=side<0?q.x-p.w:q.x+q.w;p.y=q.y-8;p.vx=0;p.vy=0;p.facing=-side;p.dashReady=true;
        if(p.jumpBuffer>0){p.ledge=null;p.ledgeCooldown=.35;p.climbTimer=.30;p.climbDir=-side;p.jumpBuffer=0;p.vy=-430;p.vx=-side*185;p.jumps=1;p.coyote=0;this.sound.play('jump');}
        else if(down){p.ledge=null;p.ledgeCooldown=.45;p.vy=90;p.x+=side*5;p.jumps=1;}
        else if(I.down('hook'))p.ledge=null;
        else {this.hookCandidate=this.getHookCandidate();return;}
      }
    }else if(down&&p.onGround&&p.support?.oneWay){p.dropTimer=.28;p.y+=5;p.onGround=false;p.coyote=0;p.support=null;p.jumps=1;}
    if(p.jumpBuffer>0&&(p.onGround||p.coyote>0||p.jumps<2)){
      if(p.onGround||p.coyote>0)p.jumps=1;else p.jumps=Math.max(1,p.jumps)+1;
      p.vy=-530;p.onGround=false;p.support=null;p.coyote=0;p.jumpBuffer=0;this.hookTarget=null;this.sound.play('jump');this.burst(p.x+12,p.y+43,5,'#c9ddd3',40);
    }
    if(!I.down('jump')&&p.vy<-220&&!this.hookTarget&&p.climbTimer<=0)p.vy+=1550*dt;
    if(I.take('dash')&&p.dashCooldown<=0&&p.dashReady){p.dashTimer=.17;p.dashCooldown=.45;p.dashReady=false;p.climbTimer=0;p.invuln=Math.max(p.invuln,.18);p.vx=p.facing*620;p.vy=0;p.ledge=null;p.onGround=false;p.support=null;this.hookTarget=null;this.sound.play('dash');this.burst(p.x+12,p.y+23,12,'#80c8bf',75);}
    this.hookCandidate=this.getHookCandidate();
    if(I.take('hook')&&p.hookCooldown<=0){
      if(this.hookTarget){this.hookTarget=null;p.vy=-240;p.jumps=1;p.dashReady=true;}
      else if(this.hookCandidate){this.hookTarget=this.hookCandidate;this.hookTime=.85;p.hookCooldown=.25;p.ledge=null;p.climbTimer=0;this.sound.play('hook');}
      else this.toast('Нужно подсвеченное кольцо в пределах крюка',2.2);
    }
    if(I.take('attack')&&p.attackCooldown<=0){p.attackTimer=.24;p.attackCooldown=.36;this.sound.play('swing');const box={x:p.facing>0?p.x+p.w-4:p.x-45,y:p.y-3,w:49,h:48};for(const e of this.enemies)if(e.alive&&overlap(box,e))this.hitEnemy(e,1);if(this.boss.active&&overlap(box,this.boss))this.hitBoss(2);}
    if((I.take('shoot')||I.down('shoot'))&&p.shootCooldown<=0)this.shoot();
    if(this.hookTarget){
      this.hookTime-=dt;const dx=this.hookTarget.x-(p.x+12),dy=this.hookTarget.y-(p.y+18),d=Math.hypot(dx,dy);
      if(d<27||this.hookTime<=0){this.hookTarget=null;p.vy=-290;p.jumps=1;p.dashReady=true;}
      else{p.vx=dx/d*560;p.vy=dy/d*560;p.onGround=false;p.support=null;}
    }else if(p.dashTimer<=0){const target=(move|| (p.climbTimer>0?p.climbDir*.78:0))*(p.grabbing?135:245),rate=p.onGround?2300:1500;p.vx+=clamp(target-p.vx,-rate*dt,rate*dt);p.vy=Math.min(820,p.vy+1450*dt);}
    this.moveBody(p,dt);this.updateGrabbedCrate();
    if(!p.onGround&&!this.hookTarget&&p.dashTimer<=0&&p.ledgeCooldown<=0&&p.vy>=0&&!I.down('down'))this.tryGrabLedge(move);
    if(this.boss.active&&!this.boss.defeated)p.x=clamp(p.x,this.boss.arenaL+8,this.boss.arenaR-p.w-8);
    p.x=clamp(p.x,0,this.world.width-p.w);
    if(p.y>this.world.height+35)this.failTraversal('Срыв. R — повторить участок с полными силами.');
  }
  shoot(){
    const p=this.player;p.shootCooldown=.42;p.attackTimer=.12;let vy=0;
    const targets=this.enemies.filter(e=>e.alive);if(this.boss.active)targets.push(this.boss);
    for(const bell of this.switches.filter(s=>s.kind==='bell'))targets.push({x:bell.x-bell.w/2,y:bell.y-bell.h,w:bell.w,h:bell.h});
    const tx=p.x+12,ty=p.y+18,target=targets.filter(e=>(e.x+e.w/2-tx)*p.facing>0&&Math.abs(e.x+e.w/2-tx)<470&&Math.abs(e.y+e.h/2-ty)<90).sort((a,b)=>Math.abs(a.x-tx)-Math.abs(b.x-tx))[0];
    if(target)vy=clamp((target.y+target.h*.45-ty)/Math.max(40,Math.abs(target.x+target.w/2-tx))*690,-220,220);
    this.arrows.push({x:tx+p.facing*18,y:ty,vx:p.facing*690,vy,life:1.3,w:17,h:4});this.sound.play('shoot');
  }
  tryGrabLedge(move){
    const p=this.player;
    for(const q of this.world.platforms){
      if(!q.grabbable||!this.platformActive(q)||p.y+8<q.y-14||p.y+8>q.y+17)continue;
      let side=0;
      if(Math.abs(p.x+p.w-q.x)<15&&(move>=0)&&p.x<q.x)side=-1;
      else if(Math.abs(p.x-(q.x+q.w))<15&&move<=0&&p.x+p.w>q.x+q.w)side=1;
      if(!side)continue;
      p.ledge={platform:q,side};p.x=side<0?q.x-p.w:q.x+q.w;p.y=q.y-8;p.vx=0;p.vy=0;p.onGround=false;p.support=null;p.facing=-side;p.jumps=1;p.dashReady=true;
      if(q.crumble&&!q.crumbleTimer)q.crumbleTimer=q.crumble.delay;
      this.sound.play('hook');this.burst(p.x+(side<0?p.w:0),q.y,4,'#ecd18c',35);break;
    }
  }
  moveBody(body,dt){
    const ps=this.collisionPlatforms();body.x+=body.vx*dt;
    for(const q of ps){
      if(q===body||!this.platformActive(q)||q.oneWay||q.type==='wood')continue;
      if(overlap(body,q)){
        if(body===this.player&&q.isCrate&&body.onGround&&body.vx){
          const vx=body.vx,dx=vx>0?body.x+body.w-q.x:body.x-q.x-q.w;
          const moved=this.moveCrate(q,clamp(dx,-130*dt,130*dt));body.x=vx>0?q.x-body.w:q.x+q.w;body.vx=moved?Math.sign(vx)*Math.min(130,Math.abs(vx)):0;
        }else{if(body.vx>0)body.x=q.x-body.w;else if(body.vx<0)body.x=q.x+q.w;body.vx=0;}
      }
    }
    const prevBottom=body.y+body.h;body.y+=body.vy*dt;body.onGround=false;body.support=null;
    for(const q of ps){
      if(q===body||!this.platformActive(q)||!overlap(body,q))continue;const one=q.oneWay||q.type==='wood';
      if(one&&(body.vy<0||prevBottom>q.y+Math.max(5,Math.abs(q.dy||0)+2)||(body.dropTimer||0)>0))continue;
      if(body.vy>=0&&prevBottom<=q.y+Math.max(8,body.vy*dt+1)){body.y=q.y-body.h;body.vy=0;body.onGround=true;body.support=q;
        if(body===this.player){body.dashReady=true;body.jumps=0;if(q.crumble&&!q.crumbleTimer)q.crumbleTimer=q.crumble.delay;}
      }else if(!one&&body.vy<0){body.y=q.y+q.h;body.vy=0;}
    }
  }
  failTraversal(message){
    this.releaseCrate();this.failures++;this.hurt(1,this.player.x,true);if(this.mode!=='playing')return;
    const p=this.player;Object.assign(p,{x:this.checkpoint.x,y:this.checkpoint.y,vx:0,vy:0,ledge:null,support:null,onGround:false,dashReady:true,dashTimer:0,climbTimer:0,jumps:0,invuln:1.3});
    this.hookTarget=null;this.resolveCrateSpawnOverlap();this.camera.x=clamp(p.x-W*.35,0,this.world.width-W);this.camera.y=0;
    for(const q of this.world.platforms){q.crumbleTimer=0;q.brokenTimer=0;}
    for(const s of this.switches)if(!s.latched)s.timer=0;
    if(this.boss.active){Object.assign(this.boss,{active:false,hp:this.boss.maxHp,x:this.world.boss.x,y:this.world.boss.y,phase:'idle',timer:1.5,lastPostId:null});for(const s of this.bossPosts){s.spent=false;s.armedTimer=0;}}
    this.toast(message,2.7);this.updateHUD(true);
  }
  updateHazards(){
    const p=this.player;if(p.invuln>0)return;
    const box={x:p.x+4,y:p.y+4,w:p.w-8,h:p.h-5};
    for(const h of this.hazards)if(h.active&&overlap(box,h)){this.failTraversal(h.type==='vent'?'Огонь предупреждает искрами. Дождись паузы.':'Шипы внизу. Ищи верхние уступы и кольца.');break;}
  }
  hurt(amount,sourceX,force=false){
    const p=this.player;if(p.invuln>0&&!force)return;this.releaseCrate();p.hp=Math.max(0,p.hp-amount);p.invuln=1.2;p.vx=(p.x+12>sourceX?1:-1)*230;p.vy=-240;p.ledge=null;p.climbTimer=0;p.support=null;p.ledgeCooldown=.35;this.hookTarget=null;this.shake=7;this.flash=.15;
    this.sound.play('hit');this.burst(p.x+12,p.y+20,14,'#ee927e',90);
    if(p.hp<=0){this.sound.play('death');this.setMode('dead');this.updateHUD(true);}
  }
  hitEnemy(e,damage){if(!e.alive||e.hitTimer>0)return;e.hp-=damage;e.hitTimer=.2;this.sound.play('hit');this.burst(e.x+e.w/2,e.y+e.h/2,8,'#ccad75',90);if(e.hp<=0){e.alive=false;this.killed.add(e.id);this.embers++;this.burst(e.x+e.w/2,e.y+e.h/2,14,'#c38a55',150);}}
  updateEnemies(dt){
    const p=this.player;for(const e of this.enemies){
      if(!e.alive)continue;e.hitTimer=Math.max(0,e.hitTimer-dt);e.timer+=dt;if(Math.abs(e.x-p.x)>950)continue;
      if(e.type==='crow'){const dx=p.x-e.x,dy=p.y-e.y;if(Math.abs(dx)<260){e.x+=Math.sign(dx)*Math.min(75,Math.abs(dx))*dt;e.y+=clamp(dy-5,-65,65)*dt+Math.sin(e.timer*5)*12*dt;}else{e.x=e.homeX+Math.sin(e.timer*.7)*65;e.y=e.homeY+Math.sin(e.timer*2)*18;}e.facing=dx>0?1:-1;}
      else if(e.type==='root'){e.phase=(e.timer%3)<.8?'windup':(e.timer%3)<1.3?'attack':'idle';e.facing=p.x>e.x?1:-1;}
      else{if(e.x<e.patrolL)e.facing=1;if(e.x+e.w>e.patrolR)e.facing=-1;e.vx=e.facing*67;e.vy=Math.min(800,e.vy+1450*dt);this.moveBody(e,dt);}
      if(overlap(p,e)){if(p.vy>100&&p.y+p.h<e.y+e.h*.55&&e.type!=='root'){this.hitEnemy(e,1);p.vy=-340;p.jumps=1;p.dashReady=true;}else if(p.dashTimer<=0)this.hurt(1,e.x+e.w/2);}
      if(this.mode!=='playing')return;
      if(e.type==='root'&&e.phase==='attack'){const claw={x:e.facing>0?e.x:e.x-35,y:e.y+4,w:e.w+35,h:e.h-4};if(overlap(p,claw)&&p.dashTimer<=0)this.hurt(1,e.x+e.w/2);}
      if(this.mode!=='playing')return;
    }
  }
  hitBoss(damage){
    const b=this.boss;if(!b.active||b.defeated||b.hitTimer>0)return;
    if(b.phase!=='stunned'){this.burst(b.x+b.w/2,b.y+25,4,'#f7d38a',70);if(!this.bossMessageShown){this.toast('Взведи ловушку: F у стойки. Заманивай туда бросок тигра.',4);this.bossMessageShown=true;}return;}
    const hit=Math.min(damage,6-b.stunDamage);if(hit<=0)return;b.hp=Math.max(0,b.hp-hit);b.stunDamage+=hit;b.hitTimer=.22;this.shake=4;
    this.burst(b.x+b.w/2,b.y+50,15,'#f1b873',140);this.sound.play('hit');
    if(b.stunDamage>=6){b.phase='recover';b.timer=.65;this.toast('Тигр вырвался. Готовь ловушку на другой стороне.',2.5);}
    if(b.hp<=0){b.defeated=true;b.active=false;b.phase='defeated';this.shake=13;this.flash=.35;this.embers+=10;this.burst(b.x+b.w/2,b.y+60,65,'#dc9e63',250);this.player.hp=5;this.sound.play('win');this.saveProgress();this.zoneToast({title:'ТАЙГА СНОВА ДЫШИТ',subtitle:'Путь к перевалу открыт'});}
  }
  updateBoss(dt){
    const b=this.boss,p=this.player;if(b.defeated)return;b.hitTimer=Math.max(0,b.hitTimer-dt);
    if(!b.active&&this.rescued>=2&&p.x>b.arenaL+80&&p.x<b.arenaR){b.active=true;b.timer=1.35;b.phase='idle';this.sound.play('roar');this.shake=8;this.toast('Орголи. Взведи ловушку у края и уведи его бросок в неё.',5);this.updateHUD(true);}
    if(!b.active)return;b.timer-=dt;const rage=b.hp<=b.maxHp/2;
    if(b.phase==='idle'){b.facing=p.x+p.w/2>b.x+b.w/2?1:-1;if(b.timer<=0){b.cycle++;b.phase=rage&&b.cycle%2===0?'feint':'windup';b.timer=b.phase==='feint'?.48:rage?.68:.95;this.sound.play('roar');}}
    else if(b.phase==='feint'&&b.timer<=0){b.facing=p.x+p.w/2>b.x+b.w/2?1:-1;b.phase='windup';b.timer=.68;}
    else if(b.phase==='windup'){if(b.timer<=0){b.phase='charge';b.timer=3.3;b.vx=b.facing*(rage?535:440);}}
    else if(b.phase==='charge'){
      const previous=b.x;b.x+=b.vx*dt;
      const post=this.bossPosts.find(s=>!s.spent&&s.armedTimer>0&&s.side===b.facing&&(b.facing<0?previous>=s.x-16&&b.x<=s.x+16:previous+b.w<=s.x+16&&b.x+b.w>=s.x-16));
      if(post){if(!this.trail.snared){this.trail.snared=true;this.saveProgress();}b.vx=0;b.phase='stunned';b.timer=2.8;b.stunDamage=0;b.lastPostId=post.id;for(const s of this.bossPosts){s.spent=s.id===post.id;s.armedTimer=0;}this.shake=10;this.burst(post.x,post.y-30,30,'#f5c46f',180);this.toast('Ловушка удерживает тигра! Атакуй.',2.4);}
      else if(b.x<=b.arenaL+15||b.x+b.w>=b.arenaR-15||b.timer<=0){b.x=clamp(b.x,b.arenaL+15,b.arenaR-b.w-15);b.vx=0;b.phase='recover';b.timer=.55;this.shake=7;this.burst(b.x+(b.facing>0?b.w:0),b.y+b.h,18,'#bfaa7e',170);}
    }
    else if(b.phase==='stunned'){if(b.timer<=0){b.phase='recover';b.timer=.6;}}
    else if(b.phase==='recover'&&b.timer<=0){b.phase='idle';b.timer=rage?.65:.9;}
    const body={x:b.x+18,y:b.y+22,w:b.w-36,h:b.h-22};if(overlap(p,body)&&p.dashTimer<=0&&b.phase!=='stunned')this.hurt(1,b.x+b.w/2);
  }
  hitBell(bell){
    const lever=this.switches.find(s=>s.id===bell.target);
    if(!lever||lever.latched||lever.timer<=0||bell.hitCooldown>0)return;
    bell.hitCooldown=1.35;bell.activePulse=.8;lever.mode=1-lever.mode;
    this.sound.play('checkpoint');this.burst(bell.x,bell.y-18,12,'#edc28c',80);this.updateWorld(0);
  }
  updateArrows(dt){
    for(const a of this.arrows){a.x+=a.vx*dt;a.y+=a.vy*dt;a.life-=dt;const box={x:a.x-8,y:a.y-2,w:17,h:4};
      for(const q of this.collisionPlatforms())if(this.platformActive(q)&&!q.oneWay&&q.type!=='wood'&&overlap(box,q)){a.life=0;this.burst(a.x,a.y,3,'#cbb78b',35);break;}
      if(a.life>0)for(const bell of this.switches.filter(s=>s.kind==='bell'))if(overlap(box,{x:bell.x-bell.w/2,y:bell.y-bell.h,w:bell.w,h:bell.h})){this.hitBell(bell);a.life=0;break;}
      if(a.life>0)for(const e of this.enemies)if(e.alive&&overlap(box,e)){this.hitEnemy(e,1);a.life=0;break;}
      if(a.life>0&&this.boss.active&&overlap(box,this.boss)){this.hitBoss(1);a.life=0;}
    }
    this.arrows=this.arrows.filter(a=>a.life>0);
  }
  activateSwitch(s){
    if(s.kind==='beacon'){
      if(this.trail[s.flag])return;
      this.trail[s.flag]=true;
      this.sound.play('checkpoint');this.burst(s.x,s.y-47,18,'#ffb547',87);
      this.updateWorld(0);this.saveProgress();
      this.toast(s.flag==='island'?'Первый огонь горит. Путь к мосту открыт.':'Караван видит оба огня. След ведёт к логову.',2,true);
      return;
    }
    if(s.kind==='rune'){
      const q=this.puzzles.find(q=>q.id===s.puzzle);if(!q||q.solved)return;
      if(q.kind==='coupled'){
        for(const i of q.affects[s.index]){q.states[i]=(q.states[i]+1)%q.symbols.length;const linked=this.switches.find(sw=>sw.puzzle===q.id&&sw.index===i);if(linked)linked.activePulse=.7;}
        this.syncRuneSymbols();q.solved=q.states.every((value,i)=>value===q.target[i]);
        this.sound.play('hook');this.burst(s.x,s.y-35,7,'#e1ba7d',50);
      }else{
        if(s.symbol===q.sequence[q.progress])q.progress++;else q.progress=0;q.solved=q.progress===q.sequence.length;
      }
      if(q.solved){this.updateWorld(0);this.sound.play('checkpoint');this.toast(this.requirementMet('sun-seal')?'Кедровая печать открыта':'Печать зажглась. Освободи мастера над камнями.',1.8,true);}
      this.saveProgress();
    }else if(s.kind==='lever'){
      if(s.latched)return;s.timer=s.duration||9;s.mode=0;s.activePulse=.6;
      const bell=this.switches.find(q=>q.kind==='bell'&&q.target===s.id);if(bell)bell.hitCooldown=0;
      this.updateWorld(0);this.sound.play('hook');
    }else if(s.kind==='latch'){
      const lever=this.switches.find(q=>q.id===s.target),plate=this.plates.find(q=>q.id===s.target);
      if(lever){lever.latched=true;s.latched=true;lever.timer=0;this.toast('Переправа закреплена',1.5,true);}
      if(plate){plate.latched=true;s.latched=true;this.toast('Решётка закреплена',1.5,true);}
      if(lever||plate){this.updateWorld(0);this.saveProgress();this.sound.play('checkpoint');}
    }else if(s.kind==='bossPost'){
      if(this.boss.defeated||s.spent)return;s.armedTimer=4.8;this.sound.play('hook');this.burst(s.x,s.y-30,14,'#f0bd74',90);
    }
    this.updateHUD(true);
  }
  interactionLabel(n){
    if(n.kind==='crate')return this.grabbedCrateId===n.id?'Отпустить груз':'Взяться за груз';
    if(n.kind==='sign')return 'Прочитать надпись';
    if(n.kind==='rune')return n.name||'Руна';
    if(n.kind==='lever')return n.latched?'Мост закреплён':`Поднять мост на ${n.duration||9} с`;
    if(n.kind==='latch')return n.latched?'Стопор закреплён':n.target==='ash-plate'?'Закрепить решётку':'Закрепить мост';
    if(n.kind==='bossPost')return n.spent?'Нужна противоположная ловушка':'Взвести ловушку';
    return n.rescue&&!n.rescued?'Спасти путника':n.name;
  }
  updateTrail(){
    const x=this.player.x+12,t=this.trail;
    let changed=false;
    const mark=k=>{if(!t[k]){t[k]=true;changed=true;}};
    if(this.player.onGround){
      if(x>=902)mark('edge');
      if(x>=3910 && t.island)mark('gorge');
      if(x>=7085 && t.cliff)mark('summit');
    }
    if(changed)this.saveProgress();
    const barrier=this.gates.find(g=>!g.open && (g.story||g.requires==='sun-seal'||g.requires==='rescues:2') && Math.abs(x-g.x)<54);
    if(barrier && barrier.id!==this.blockedBy){
      this.toast(this.objective(),2,true);
    }
    this.blockedBy=barrier?.id;
  }
  updateObjects(dt){
    const p=this.player,feet={x:p.x+12,y:p.y+43},center={x:p.x+12,y:p.y+23};
    for(const c of this.collectibles){if(c.collected||dist(center,c)>29)continue;c.collected=true;this.sound.play('collect');this.burst(c.x,c.y,10,c.type==='heart'?'#e78b79':'#f4cc80',95);
      if(c.type==='heart')p.hp=Math.min(5,p.hp+1);else if(c.type==='page'){this.pages++;this.toast(this.pages===3?'Записки Нары · открыт эпилог':'Записки Нары · '+this.pages+'/3',1.8,true);this.saveProgress();}else{this.embers++;this.saveProgress();}
    }
    for(const cp of this.checkpoints)if(dist(feet,cp)<43&&p.onGround&&this.checkpoint.id!==cp.id){
      for(const c of this.checkpoints)c.active=false;cp.active=true;this.checkpoint={...cp,x:cp.x-12,y:cp.y-43};p.hp=5;this.saveProgress();this.sound.play('checkpoint');this.toast(`${cp.name} · путь сохранён`,3);this.burst(cp.x,cp.y-15,18,'#eac583',100);
    }
    const resting=this.checkpoints.find(cp=>dist(feet,cp)<43);
    if(resting&&p.hp<p.maxHp&&p.onGround&&Math.abs(p.vx)<20&&!this.boss.active){this.restTimer+=dt;if(this.restTimer>1){p.hp=p.maxHp;this.restTimer=0;this.sound.play('checkpoint');this.toast('Силы восстановлены',2);}}else this.restTimer=0;
    const available=[...this.npcs,...this.switches.filter(s=>s.kind!=='bell'&&!(s.kind==='beacon'&&this.trail[s.flag])),...(!this.boss.defeated?this.bossPosts:[]),...this.world.signs.map(s=>({...s,kind:'sign'})),...this.crates.map(c=>({id:c.id,x:c.x+c.w/2,y:c.y+c.h,kind:'crate'}))];
    const candidates=available.filter(n=>dist(feet,n)<(n.kind==='crate'?49:68)&&Math.abs(feet.y-n.y)<(n.kind==='crate'?16:52)).sort((a,b)=>dist(feet,a)-dist(feet,b));
    const nearest=candidates[0]||null,nearbyCrate=p.onGround?candidates.find(n=>n.kind==='crate'):null;
    const nearbyBeacon=nearest?.kind==='sign'&&candidates.find(n=>n.kind==='beacon');
    this.interaction=(this.grabbedCrateId?available.find(n=>n.kind==='crate'&&n.id===this.grabbedCrateId):null)||nearbyBeacon||(nearest?.kind==='sign'&&nearbyCrate?nearbyCrate:nearest);
    if(this.interaction){
      if($('interactionPrompt')){$('interactionPrompt').textContent='F';$('interactionPrompt').setAttribute('aria-label',this.interactionLabel(this.interaction));show('interactionPrompt',Math.abs(p.vx)<35&&p.onGround);}
      if(this.input.take('interact')){
        const n=this.interaction;
        if(n.kind==='sign')this.openJournal(n.note||null,{title:'Надпись в тайге',text:n.text});
        else if(n.kind==='crate')this.grabCrate(n.id);
        else if(['rune','lever','latch','bossPost','beacon'].includes(n.kind))this.activateSwitch(n);
        else if(n.id==='nara'&&!this.trail.nara)this.beginDialogue(n,()=>{
          this.trail.nara=true;this.updateWorld(0);this.toast(this.trail.edge?'Путь к кедрам открыт':'Дойди до костра у обрыва',2,true);this.saveProgress();
        });
        else if(n.rescued)this.beginDialogue({name:n.name,lines:['Спасибо, Эрдэм. Я дождусь каравана у следующего костра.']});
        else this.beginDialogue(n,()=>{if(n.rescue){n.rescued=true;this.rescued++;this.sound.play('rescue');this.burst(n.x,n.y-24,20,'#9ed4bc',105);this.updateWorld(0);this.toast(`Путник спасён · ${this.rescued}/3`,1.6,true);this.saveProgress();}});
      }
    }else{
      show('interactionPrompt',false);if(this.input.take('interact')){const sign=this.world.signs.find(s=>dist(feet,s)<110);if(sign)this.openJournal(sign.note||null,{title:'Надпись в тайге',text:sign.text});}
    }
    let z=-1;for(let i=0;i<this.world.zones.length;i++)if(p.x>=this.world.zones[i].x)z=i;
    if(z!==this.lastZone&&z>=0){this.lastZone=z;this.zoneToast(this.world.zones[z]);}
    if(typeof document!=='undefined'){document.body.dataset.interaction=String(!!this.interaction);document.body.dataset.hanging=String(!!p.ledge);}
    this.positionInteractionBadge();
    if(p.x>=this.world.exit.x-35&&this.boss.defeated){if(this.rescued>=3)this.win();else if(!this.exitReminder){this.exitReminder=true;this.toast(`Спасено ${this.rescued}/3. Последний путник ждёт неподалёку.`,4);}}else this.exitReminder=false;
  }
  positionInteractionBadge(){
    const badge=$('interactionPrompt'),canvas=$('gameCanvas'),shell=$('gameShell'),n=this.interaction;
    if(!badge||badge.hidden||!canvas||!shell||!n)return;
    const r=canvas.getBoundingClientRect(),sr=shell.getBoundingClientRect(),scale=Math.min(r.width/W,r.height/H);
    const x=r.left-sr.left+(r.width-W*scale)/2+(n.x-this.camera.x)*scale;
    const y=r.top-sr.top+(r.height-H*scale)/2+(n.y-this.camera.y-76)*scale;
    badge.style.left=`${clamp(x,22,sr.width-22)}px`;badge.style.top=`${clamp(y,54,sr.height-45)}px`;
  }
  updateCamera(dt){
    const p=this.player;let tx=clamp(p.x-W*.38+p.facing*38,0,this.world.width-W);
    if(this.boss.active)tx=clamp(tx,this.boss.arenaL-30,this.boss.arenaR-W+30);
    const ty=clamp(p.y+p.h-H*.79,0,Math.max(0,this.world.height-H));
    this.camera.x+=(tx-this.camera.x)*Math.min(1,dt*6.5);this.camera.y+=(ty-this.camera.y)*Math.min(1,dt*5);
  }
  win(){
    this.trail.finished=true;this.setMode('won');this.saveProgress();this.sound.play('win');
    const min=Math.floor(this.playTime/60),sec=Math.floor(this.playTime%60);
    if($('winStats'))$('winStats').innerHTML=`<div><strong>${this.rescued}/3</strong><span>путников спасено</span></div><div><strong>${this.embers}</strong><span>искр собрано</span></div><div><strong>${min}:${String(sec).padStart(2,'0')}</strong><span>время в пути</span></div><div><strong>${this.failures}</strong><span>повторов и срывов</span></div>`;
    this.burst(this.player.x,this.player.y,55,'#f4cc80',180);
  }
}

if(typeof document!=='undefined')new Game();
