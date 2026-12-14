import { progress, stages, stageAt, savedStage, lettersEnd } from './campaign.js';
import { emblem } from './emblems.js';

const $ = id => document.getElementById(id);
const svg = shapes => '<svg viewBox="0 0 24 24" aria-hidden="true">'+shapes+'</svg>';
const icons = {
  lock:svg('<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>'),
  done:svg('<path d="m4 12 5 5L20 6" stroke-width="2.7"/>'),
  book:svg('<path d="M12 6C9 4 6 3.5 2 4.5v15q5-1.6 10 1.2 5-2.8 10-1.2v-15C18 3.5 15 4 12 6Zm0 0v14M5 8l4 .5M5 12l4 .5M15 8.5l4-.5M15 12.5l4-.5"/>'),
  flame:svg('<path fill="currentColor" stroke="none" d="M13 1C16 9 5 11 11 16c-1-3 4-4 5-8 9 11-2 17-9 13-6-4-3-10 0-13 0 3 1 3 1 3 0-5 5-6 5-10Z"/>'),
  people:svg('<circle cx="9" cy="7" r="3.3"/><path d="M2 20v-1a7 7 0 0 1 14 0v1M16 4q6 3 0 6M18 13q4 1 4 7"/>'),
  close:svg('<path d="m6 6 12 12M6 18 18 6"/>'),
  play:svg('<path fill="currentColor" stroke="none" d="M6 3.6v16.8L20 12z"/>'),
  pin:svg('<path d="M12 3a7 7 0 0 1 7 7c0 5-7 11-7 11s-7-6-7-11a7 7 0 0 1 7-7z"/><circle cx="12" cy="10" r="2.3"/>'),
  menu:svg('<path d="M3 6h18M3 12h18M3 18h18"/>'),
  back:svg('<path d="M4 12h15m-7-7-7 7 7 7"/>'),
  quest:svg('<path d="M12 1 15 9 23 12 15 15 12 23 9 15 1 12 9 9Z" fill="currentColor" stroke="none"/>')
};
const sun = `<svg class="wind-rose" viewBox="-36 -36 72 72" aria-hidden="true">
  <circle r="24" stroke-width="1"/><circle r="21" stroke-width=".6"/><circle r="14" stroke-dasharray="1 3" stroke-width="2"/>
  ${Array.from({length:8},(_,i)=>`<g transform="rotate(${i*45})"><path d="M-3 -23 0 -${i%2?28:34} 3 -23 0 -19Z" fill="currentColor" stroke="none"/><path d="M-3 -9 0 -${i%2?15:19} 3 -9" stroke-width="1.25"/></g>`).join('')}
  <circle r="8" stroke-width="1.3"/><circle r="5" fill="currentColor" stroke="none"/></svg>`;
const points = [[15,80.5],[49.3,81.5],[82.3,79.7],[84.3,48.2],[54.8,46.6],[18.2,39.7],[39,25.9],[81.3,20.9]];
const paths = [
  'M150 805 C235 760 254 853 339 809 S421 793 493 815',
  'M493 815 C539 819 558 857 635 816 S742 738 823 797',
  'M823 797 C953 740 851 657 873 607 S903 508 843 482',
  'M843 482 C765 551 750 443 687 489 S620 501 548 466',
  'M548 466 C460 562 449 429 369 482 S238 541 182 397',
  'M182 397 C185 308 253 294 293 315 S332 296 390 259',
  'M390 259 C483 206 552 334 638 270 S710 238 813 209'
];
const num=i=>String(i+1).padStart(2,'0');
const goalLine=q=>`<li class="${q.done?'fulfilled':''}"><i>${q.done?icons.done:''}</i><span>${q.text}</span></li>`;
const route=d=>`<path class="shadow-path" d="${d}"/><path class="route-path" d="${d}"/>`;

// All coordinates belong to the same painting. Only the overlay is interactive.
export class Atlas {
  constructor(game) {
    this.game=game;
    this.el=$('mapScreen');
    this.el.innerHTML=`
      <div class="atlas-land">
        <div class="painting">
          <img alt="" src="assets/atlas.webp" fetchpriority="high" draggable="false">
          <div class="terrain-shade"></div>
          <svg class="trail" preserveAspectRatio="none" viewBox="0 0 1000 1000" aria-hidden="true">
            ${paths.map((d,i)=>`<g id="link-${i}">${route(d)}</g>`).join('')}
          </svg>
          <div id="mapPins" role="group" aria-label="Локации">
            ${points.map(([x,y],i)=>`<button class="map-pin" style="left:${x}%;top:${y}%" data-place="${i}">
              <span class="pin-inner"><b>${i+1}</b><i>${icons.lock}</i></span>
              <span class="place-label">${stages[i].name}</span></button>`).join('')}
          </div>
          <div class="embers" aria-hidden="true">${Array.from({length:28},(_,i)=>`<i style="left:${(i*41+8)%98}%;top:${(i*23+20)%88+10}%;animation-delay:-${i*1.67}s;animation-duration:${6+i%6}s"></i>`).join('')}</div>
        </div>
        <header class="atlas-banner">${sun}<div><p>Гэсэр <i></i> Глава I</p><h2 id="mapTitle">Лес падающих деревьев</h2></div></header>
        <div class="atlas-footer">
          <button type="button" class="map-plain" id="mapBack"></button>
          <div class="trail-score"><span>Пройдено <b id="completedCount"></b></span><div id="routeMarks" aria-hidden="true"></div></div>
        </div>
      </div>
      <aside class="mission">
        <div class="map-items">
          <span title="Собрано искр">${icons.flame}<strong id="atlasSparks"></strong></span>
          <span title="Спасено путников">${icons.people}<strong id="atlasRescues"></strong></span>
          <button id="openLetters" aria-label="Записки Нары">${icons.book}<span>Записки Нары</span> <strong id="atlasPages"></strong></button>
        </div>
        <section id="missionCopy" aria-live="polite"></section>
        <div class="map-actions">
          <button id="travel" class="gold-action"></button>
          <button id="relocate" class="map-plain"></button>
        </div>
      </aside>
      <dialog id="letters" aria-labelledby="lettersTitle"><button class="icon-button" id="closeLetters" aria-label="Закрыть записки">${icons.close}</button>
        <p class="map-kicker">Побочное задание</p><h2 id="lettersTitle">Записки Нары</h2><div id="letterPages"></div></dialog>`;
    this.pins=[...this.el.querySelectorAll('[data-place]')];
    this.pins.forEach((b,i)=>b.onclick=()=>this.select(i));
    $('travel').onclick=()=>this.enter();
    $('mapBack').onclick=()=>this.close();
    $('relocate').onclick=()=>this.enter(true);
    $('openLetters').onclick=()=>this.letters();
    $('closeLetters').onclick=()=>$('letters').close();
    $('letters').addEventListener('click',e=>{
      if(e.target!==$('letters'))return;
      const r=e.target.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();
    });
  }
  open() {
    const g=this.game;
    if(!['playing','title','paused','won','dead'].includes(g.mode))return;
    this.origin=g.mode;
    this.live=['playing','paused'].includes(g.mode);
    if(this.live)g.saveProgress();
    const s=g.saved;
    this.current=this.live?stageAt(g.player.x+12):savedStage(s);
    this.state=progress(s,g.world);
    const v=this.state;
    const back=this.origin==='title';
    $('mapBack').innerHTML=back?icons.menu+'Меню':icons.back+(this.live?'К игре':'Назад');
    $('completedCount').textContent=v.complete+' / 8';
    $('routeMarks').innerHTML=v.levels.map(l=>`<i class="${l.done?'lit':''}"></i>`).join('');
    $('atlasSparks').textContent=v.sparks+' / '+g.world.chapterMeta.totalEmbers;
    $('atlasRescues').textContent=v.rescued+' / 3';
    $('atlasPages').textContent=v.pages+' / 3';
    this.pins.forEach((pin,i)=>{
      const level=v.levels[i], locked=i>v.frontier;
      pin.className='map-pin '+(locked?'locked':level.done?'done':'available');
      pin.querySelector('i').innerHTML=locked?icons.lock:level.done?icons.done:icons.quest;
      pin.setAttribute('aria-label',`${i+1}. ${level.name}. ${locked?'Закрыто':level.done?'Пройдено':'Открыто'}`);
      if(i) $('link-'+(i-1)).classList.toggle('walked',!locked);
    });
    g.setMode('map');
    const chosen=this.live?Math.min(this.current,v.frontier):this.origin==='won'?7:
      (s && !v.levels[this.current].done && this.current<=v.frontier?this.current:v.frontier);
    this.select(chosen);
    this.el.scrollTop=0;

    $('travel').focus({preventScroll:true});
  }
  select(i) {
    this.index=i;
    const g=this.game,v=this.state,l=v.levels[i],locked=i>v.frontier;
    const here=this.live&&this.current===i;
    const resume=!this.live && g.saved && savedStage(g.saved)===i && !l.done;
    const fighting=this.live && g.boss.active;
    this.pins.forEach((button,j)=>{
      button.setAttribute('aria-pressed',String(j===i));
      button.classList.toggle('here',j===this.current && j<=v.frontier && (this.live||!!g.saved));
    });
    const status=locked?'Закрыто':l.done?'Пройдено':here?'Вы здесь':'Открыто';
    const goalTitle=locked?'Чтобы открыть':'Задания';
    const requirements=locked?
      `<li class="unlock-info">${icons.lock}<span>Заверши локацию «${stages[i-1].name}»</span></li>`:
      l.goals.map(goalLine).join('');
    const optional=l.page?`<span>${icons.book}Записка ${l.pageFound?'1':'0'}/1</span>`:'';
    const body=$('missionCopy');
    if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        body.animate?.([{opacity:0.72,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:170,easing:'ease-out'});
    body.innerHTML=`
      <div class="mission-heading">
        <div class="map-crest">${emblem(i)}</div>
        <div><p class="map-kicker">Локация ${num(i)} <i></i> ${status}</p>
        <h2>${l.name}</h2></div>
      </div>
      <p class="lore">${l.done?l.after:l.story}</p>
      <div class="task-title"><span>${goalTitle}</span><b></b>${icons.quest}</div>
      <ul class="tasks">${requirements}</ul>
      <div class="treasures"><span>${icons.flame}Искры ${l.sparks}/${l.total}</span>${optional}</div>`;
    body.scrollTop=0;
    const action=$('travel');
    action.disabled=locked || (fighting&&!here);
    action.innerHTML=locked?icons.lock+'Путь закрыт':fighting&&!here?icons.lock+'Идёт бой':here?icons.play+'Вернуться к игре':
      resume?icons.play+'Продолжить путь':!g.saved?icons.play+'Начать путь':icons.pin+'Отправиться';
    const relocate=$('relocate');
    relocate.hidden=(!here&&(!resume||g.saved.checkpoint===l.camp||g.saved.checkpoint==='start'))||fighting;
    relocate.textContent='К началу локации';
  }
  enter(restart=false) {
    const g=this.game, i=this.index;
    if(g.mode!=='map' || i>this.state.frontier)return;
    if(this.live && i===this.current && !restart){g.setMode('playing');return;}
    if(this.live && g.boss.active)return;
    const resume=!restart && !this.live && g.saved && savedStage(g.saved)===i && !this.state.levels[i].done;
    g.start(!!g.saved, resume || !g.saved ? null : stages[i].camp);
  }
  close(){
    if($('letters').open){$('letters').close();return;}
    if(this.game.mode!=='map')return;
    this.game.setMode(this.live?'playing':this.origin);
  }
  keys(e) {
    if($('letters').open)return;
    if(e.code==='Escape'||e.code==='KeyM'){e.preventDefault();if(!e.repeat)this.close();return;}
    const direction={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.code];
    const i=direction?(this.index+8+direction)%8:/^Digit[1-8]$/.test(e.code)?Number(e.code.slice(-1))-1:null;
    if(i!==null){e.preventDefault();this.select(i);this.pins[i].focus({preventScroll:true});}
    if(e.code==='Enter'&&(e.target?.matches('.map-pin')||e.target===document.body)){
      e.preventDefault();if(!e.repeat)this.enter();
    }
  }
  letters() {
    const v=this.state, pages=this.game.world.storyPages;
    $('letterPages').innerHTML=`<p>Собери три листка, чтобы прочесть последнюю запись. Найдено ${v.pages} из 3.</p>`+
      v.levels.filter(l=>l.page).map(l=>{
        const entry=pages[l.page];
        return `<article><h3>${l.pageFound?icons.done:icons.lock}${l.pageFound?entry.title:l.name}</h3>
          <p>${l.pageFound?entry.text:'Листок спрятан на верхнем уступе.'}</p></article>`;
      }).join('')+(v.pages===3?`<article><h3>На обороте</h3><p>${lettersEnd}</p></article>`:'');
    $('letters').showModal();
  }
}
