// The map and the live journal read the same facts. Level exits are enforced
// by the world, not by a second set of map-only quest counters.
export const stages = [
  {
    name: 'Последний огонь', camp: 'camp-start', from: 0,
    story: 'Солнце не взошло. Нара услышала в тайге знакомый звон. Пока костёр не погас, Эрдэм должен найти троих пропавших.',
    goals: [['nara','Поговори с Нарой у костра'], ['edge','Дойди до первого обрыва']],
    after: 'Нара узнала колокольчик соседки. Следы у края обрыва ведут к старой кедровой печати.'
  },
  {
    name: 'Кедровая печать', camp: 'camp-training', from: 900,
    story: 'На ветвях над камнями висит клетка. Из неё мастер мостов выкрикивает имена пропавших. Лес отвечает эхом.',
    goals: [['master','Освободи мастера мостов'],['seal','Восстанови кедровую печать']],
    after: 'Мастер свободен. Засветились три знака, и между кедрами открылся спуск к реке.'
  },
  {
    name: 'Холодное ущелье', camp: 'camp-ravine-entry', from: 2395,
    story: 'Ущелье уносит голоса. Огонь на Каменном острове погас. Без него караван собьётся с тропы у самой воды.',
    goals: [['island','Зажги маяк на Каменном острове'],['gorge','Выйди к старому мосту']],
    after: 'Из-за скал донёсся одинокий удар колокола. На другом берегу кто-то ещё ждёт.'
  },
  {
    name: 'Бронзовый колокол', camp: 'camp-bridge', from: 3910,
    story: 'Мастер узнаёт свой мост. На том берегу Хранительница очага всё ещё бережёт уголёк, от которого можно зажечь новый огонь.',
    goals: [['bridge','Закрепи мост на дальнем берегу'],['keeper','Спаси Хранительницу очага']],
    after: 'Хранительница указала на дым у корней скалы. Последний путник ушёл туда вслед за тигром.'
  },
  {
    name: 'Дыхание земли', camp: 'camp-vents', from: 5240,
    story: 'Под землёй гудит огонь. За тяжёлой решёткой виден край синего пояса. Его хозяин прошёл здесь совсем недавно.',
    goals: [['weight','Оставь груз на нажимной плите'],['grate','Закрепи решётку за огнём']],
    after: 'Караван сможет пройти сквозь огонь. Теперь с высоты нужно отыскать логово.'
  },
  {
    name: 'Последняя скала', camp: 'camp-roots', from: 6180,
    story: 'Эрдэм видит внизу огонь на острове. На вершине скалы его ждёт второй маяк. Зажги его, чтобы караван двинулся в путь.',
    goals: [['cliff','Зажги второй маяк на скале'],['summit','Дойди до костра у логова']],
    after: 'В скале открылась каменная пасть. Внутри мерцают два огня, а рядом с ними горят глаза Орголи.'
  },
  {
    name: 'Логово Орголи', camp: 'camp-orgoli', from: 7085,
    story: 'Последний путник зажат между тигром и перевалом. Хранительница помнит, зачем когда-то поставили два смоляных столба.',
    goals: [['snared','Замани Орголи в ловушку'],['tiger','Одолей хозяина тайги']],
    after: 'Тигр отступил в чащу. Из-за скалы впервые за всю ночь донёсся человеческий голос.'
  },
  {
    name: 'Перевал рассвета', camp: 'camp-pass', from: 8520,
    story: 'Свет коснулся заснеженных вершин. Между Эрдэмом и дорогой домой осталась одна запертая клетка.',
    goals: [['last','Освободи последнего путника'],['finished','Выведи караван за перевал']],
    after: 'Трое вернулись к костру. Впервые за долгую ночь серый осёл отвернулся от гор. Впереди лежит Тихая долина.'
  }
];

export function stageAt(x) {
  let i = stages.length - 1;
  while (i > 0 && x < stages[i].from) i--;
  return i;
}

const campIndex = {
  'camp-start':0, 'camp-training':1, 'camp-cedar':1, 'camp-forest':1,
  'camp-ravine-entry':2, 'camp-ravine':2, 'camp-bridge':3,
  'camp-bridge-far':3, 'camp-vents':4, 'camp-roots':5,
  'camp-last-climb':5, 'camp-orgoli':6, 'camp-pass':7
};
export const savedStage = s => campIndex[s?.checkpoint] ?? 0;

// Old runs might have crossed a mechanism without securing its latch.
// Preserve their furthest safe camp without marking missed rescues complete.
export function readTrail(s) {
  const t = s?.trail || {};
  const old = !!s && s.version < 4;
  const i = old ? (s.bossDefeated ? 7 : savedStage(s)) : 0;
  return {
    nara: !!t.nara || i > 0, edge: !!t.edge || i > 0,
    island: !!t.island || i > 2 || (old && s.checkpoint === 'camp-ravine'),
    gorge: !!t.gorge || i > 2, cliff: !!t.cliff || i > 5 || (old && s.checkpoint === 'camp-last-climb'),
    summit: !!t.summit || i > 5, snared: !!t.snared || !!s?.bossDefeated,
    finished: !!t.finished, known: Math.max(i, s?.bossDefeated ? 7 : 0, Math.min(7, Math.max(0, Math.floor(Number(t.known) || 0))))
  };
}

export function progress(s,world) {
  const t = readTrail(s);
  const rescued = s?.rescued || [], found = new Set(s?.collected || []);
  const weight = s?.crates?.find(c=>c.id==='ash-weight');
  const plate = world.plates[0], crate = world.crates[0];
  const grate = !!s?.plateLatches?.includes(plate.id);
  const facts = {
    ...t, master: rescued.includes('captive-bridgewright'),
    seal: !!s?.puzzles?.includes('sun-seal') || (s?.version===1 && t.known>=2),
    bridge: !!s?.latches?.includes('bridge-lever') || (s?.version===1 && t.known>=4),
    keeper: rescued.includes('captive-keeper'),
    weight: grate || !!(weight && Math.abs(weight.y+crate.h-plate.y-plate.h)<9 &&
      Math.min(weight.x+crate.w, plate.x+plate.w)-Math.max(weight.x,plate.x)>=crate.w*.55),
    grate: grate || (s?.version<3 && t.known>=5),
    tiger: !!s?.bossDefeated, last: rescued.includes('captive-boy')
  };
  if(facts.grate) facts.weight=true;
  const levels=stages.map((stage,i)=>{
    const items=world.collectibles.filter(q=>stageAt(q.x)===i && q.type!=='heart');
    const embers=items.filter(q=>q.type==='ember'), page=items.find(q=>q.type==='page');
    const goals=stage.goals.map(([key,text])=>({key,text,done:!!facts[key]}));
    return {...stage,goals,done:goals.every(q=>q.done),page:page?.id,pageFound:found.has(page?.id),
      sparks:embers.filter(e=>found.has(e.id)).length,total:embers.length};
  });
  const first=levels.findIndex(l=>!l.done);
  const frontier=Math.max(t.known,first<0?7:first);
  return {levels,frontier, first, complete:levels.filter(l=>l.done).length,
    pages:levels.filter(l=>l.pageFound).length, rescued:rescued.length,
    sparks:levels.reduce((sum,l)=>sum+l.sparks,0)};
}
export const lettersEnd = 'На обороте последнего листка Нара нарисовала серого осла. Под рисунком приписка: «Сегодня во сне он назвал меня по имени. И голос у него был твой, Эрдэм».';
