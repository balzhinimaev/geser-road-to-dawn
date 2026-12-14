/**
 * Chapter one, warm-light and linked-mechanism revision. All positions use the 960 × 540 game space.
 * The route teaches a tool on safe ground, then asks the player to combine it.
 * Every createWorld call returns independent mutable runtime objects.
 */
export function createWorld() {
  const width = 9360, height = 900;
  const platforms = [];
  const ground = (id, x, y, w, extra = {}) => platforms.push({ id, x, y, w, h: height - y + 90, type: 'ground', grabbable: true, ...extra });
  const ledge = (id, x, y, w, extra = {}) => platforms.push({ id, x, y, w, h: 18, type: 'wood', oneWay: true, grabbable: true, ...extra });
  const crumbling = { delay: .65, reset: 3 };

  // 0. A safe place to learn short/held jumps and catch a visibly pale edge.
  ground('ground-camp', 0, 460, 1040);
  ledge('training-edge', 780, 365, 72, { type: 'rock', h: 26 });
  ledge('training-high', 925, 300, 58, { type: 'rock', h: 26 });

  // 1. The fallen cedars. There is no continuous ground beneath this route.
  ledge('cedar-step', 1120, 400, 58, { type: 'rock', h: 30 });
  ledge('cedar-break', 1280, 325, 54, { crumble: { ...crumbling } });
  ledge('cedar-ferry', 1450, 355, 68, { motion: { axis: 'x', range: 40, period: 3.8, phase: 0 } });
  ledge('cedar-secret', 1390, 180, 56, { type: 'rock', h: 24 });
  ground('ground-cedar-rest', 1640, 460, 200);
  ground('ground-seal', 1840, 460, 670);
  ledge('rescue-first-step', 1970, 375, 54, { type: 'rock', h: 24 });
  ledge('rescue-first-ledge', 2100, 285, 170);

  // 2. Narrow ravine: an oscillating ferry, a brittle step, then a high hook.
  ledge('ravine-ferry', 2620, 415, 64, { motion: { axis: 'x', range: 45, period: 4.2, phase: 0 } });
  ledge('ravine-break', 2820, 345, 56, { crumble: { ...crumbling } });
  ledge('ravine-tooth', 2990, 395, 52, { type: 'rock', h: 34 });
  ground('ground-ravine-island', 3110, 490, 190);
  ledge('ravine-second-break', 3380, 220, 56, { crumble: { ...crumbling } });
  ledge('ravine-lift', 3560, 255, 64, { motion: { axis: 'y', range: 45, period: 3.8, phase: 0 } });
  ledge('ravine-last-edge', 3750, 375, 52, { type: 'rock', h: 28 });
  ledge('ravine-secret', 3660, 175, 48, { crumble: { delay: .85, reset: 3 } });
  ground('ground-bridge-approach', 3910, 460, 270);

  // 3. A winch releases a timed counterweight bridge. Its end sections alternate;
  // the bell changes the balance while the middle refuge stays in place.
  ledge('timed-bridge-a', 4300, 420, 72, { enabledBy: 'bridge-lever', phaseSwitch: 'bridge-lever', phase: 0 });
  ledge('timed-bridge-b', 4500, 355, 64, { enabledBy: 'bridge-lever' });
  ledge('timed-bridge-c', 4720, 405, 72, { enabledBy: 'bridge-lever', phaseSwitch: 'bridge-lever', phase: 1 });
  ground('ground-bridge-far', 4940, 460, 300);
  ledge('rescue-second-step', 5080, 365, 58, { type: 'rock', h: 24 });
  ledge('rescue-second-ledge', 5050, 285, 150);

  // 4. A ferry leads to a low-roofed vent corridor. The roof prevents a
  // double-jump from skipping the timing exercise; a weight holds the inner gate.
  ledge('roots-ferry', 5350, 405, 64, { motion: { axis: 'x', range: 38, period: 3.5, phase: 0 } });
  ground('ground-vent-entry', 5540, 490, 640);
  platforms.push({ id: 'vent-ceiling', x: 5700, y: 120, w: 480, h: 180, type: 'rock', grabbable: false });
  ground('ground-roots-rest', 6180, 490, 150);
  ledge('roots-lift', 6400, 395, 56, { motion: { axis: 'y', range: 42, period: 3.6, phase: 0 } });
  ledge('roots-break', 6545, 325, 48, { crumble: { ...crumbling } });
  ledge('roots-secret', 6370, 175, 50, { type: 'rock', h: 22 });
  ground('ground-final-island', 6670, 440, 130);
  ledge('final-break', 6870, 355, 48, { crumble: { ...crumbling } });
  ledge('final-lift', 7020, 340, 60, { motion: { axis: 'y', range: 35, period: 3.2, phase: 0 } });
  ground('ground-boss-approach', 7085, 460, 155);

  // Boss sanctuary. Elevated perches collapse, so standing still is temporary.
  ground('ground-arena', 7240, 460, 1280);
  ledge('arena-perch-left', 7460, 350, 78, { crumble: { delay: .85, reset: 3.5 } });
  ledge('arena-perch-middle', 7840, 310, 64, { crumble: { delay: .85, reset: 3.5 } });
  ledge('arena-perch-right', 8220, 350, 78, { crumble: { delay: .85, reset: 3.5 } });
  ground('ground-pass', 8520, 460, 840);

  // Enemies occupy broad resting ground, not invisible mandatory landing spots.
  const enemies = [
    { id: 'enemy-crawler-01', type: 'crawler', x: 680, y: 434, w: 32, h: 26, hp: 2, patrolL: 660, patrolR: 755 },
    { id: 'enemy-crow-01', type: 'crow', x: 1480, y: 125, w: 34, h: 26, hp: 1, patrolL: 1400, patrolR: 1530 },
    { id: 'enemy-root-01', type: 'root', x: 1775, y: 428, w: 38, h: 32, hp: 3, patrolL: 1775, patrolR: 1775 },
    { id: 'enemy-crow-02', type: 'crow', x: 3690, y: 90, w: 34, h: 26, hp: 1, patrolL: 3620, patrolR: 3780 },
    { id: 'enemy-root-03', type: 'root', x: 5195, y: 428, w: 38, h: 32, hp: 3, patrolL: 5195, patrolR: 5195 },
    { id: 'enemy-crow-05', type: 'crow', x: 6500, y: 110, w: 34, h: 26, hp: 1, patrolL: 6400, patrolR: 6590 },
  ];

  const emberPositions = [
    [815, 328], [952, 263], [1148, 363], [1308, 288], [1482, 318],
    [2000, 338], [2230, 248], [2652, 378], [2848, 308], [3016, 358],
    [3408, 183], [3592, 218], [3776, 338], [4336, 383], [4532, 318],
    [4756, 368], [5110, 328], [5150, 248], [5382, 368], [5617, 407],
    [5860, 453], [6050, 453], [6428, 358], [6569, 288], [6894, 318],
    [7050, 303], [7500, 313], [7872, 273], [8260, 313], [8885, 423],
  ];
  const collectibles = emberPositions.map(([x, y], i) => ({ id: `ember-${String(i + 1).padStart(2, '0')}`, x, y, type: 'ember' }));
  collectibles.push(
    { id: 'heart-01', x: 2170, y: 248, type: 'heart' },
    { id: 'heart-02', x: 3015, y: 356, type: 'heart' },
    { id: 'heart-03', x: 5110, y: 248, type: 'heart' },
    { id: 'heart-04', x: 6045, y: 453, type: 'heart' },
    { id: 'heart-05', x: 6710, y: 403, type: 'heart' },
    { id: 'heart-arena', x: 7872, y: 273, type: 'heart' },
    { id: 'page-01', x: 1418, y: 143, type: 'page', title: 'Первые строки', text: 'Нара: «Утром осёл стоял лицом к горам. Солнца ещё не было, а он уже знал, где оно должно появиться».' },
    { id: 'page-02', x: 3684, y: 138, type: 'page', title: 'Чужой голос', text: 'Нара: «Ворон позвал меня голосом мамы. Но мама никогда не звала меня по имени дважды. Я не пошла за ним».' },
    { id: 'page-03', x: 6395, y: 138, type: 'page', title: 'Тяжёлая ноша', text: 'Нара: «Я видела, как осёл удержал падающее дерево. Потом он долго смотрел на свои копыта. Будто ждал увидеть руки».' },
  );

  const checkpoints = [
    { id: 'camp-start', x: 230, y: 460, name: 'Последний огонь' },
    { id: 'camp-training', x: 950, y: 460, name: 'У первого обрыва' },
    { id: 'camp-cedar', x: 1680, y: 460, name: 'Упавший кедр' },
    { id: 'camp-forest', x: 2220, y: 460, name: 'У корней кедра' },
    { id: 'camp-ravine-entry', x: 2460, y: 460, name: 'За кедровой печатью' },
    { id: 'camp-ravine', x: 3170, y: 490, name: 'Каменный остров' },
    { id: 'camp-bridge', x: 4090, y: 460, name: 'Старый мост' },
    { id: 'camp-bridge-far', x: 4980, y: 460, name: 'На другом берегу' },
    { id: 'camp-vents', x: 5565, y: 490, name: 'Перед дыханием земли' },
    { id: 'camp-roots', x: 6200, y: 490, name: 'Укрытие путников' },
    { id: 'camp-last-climb', x: 6735, y: 440, name: 'Последняя скала' },
    { id: 'camp-orgoli', x: 7135, y: 460, name: 'Перед логовом' },
    { id: 'camp-pass', x: 8580, y: 460, name: 'Перевал рассвета' },
  ];

  const npcs = [
    { id: 'nara', x: 370, y: 460, name: 'Нара', kind: 'nara', lines: [
      'Эрдэм, трое не вернулись к костру. Из тайги я слышала колокольчик Хранительницы очага.',
      'На карте я отметила три камня. Мастер мостов ушёл туда. Дойди до костра у обрыва — оттуда увидишь кедры.'
    ] },
    { id: 'donkey', x: 510, y: 460, name: 'Серый осёл', kind: 'donkey', lines: [
      'Осёл прижимает уши и смотрит в лес. На миг кажется, что он пытается что-то вспомнить.',
      'Он осторожно толкает тебя лбом — туда, где ещё горят огни путников.'
    ] },
    { id: 'wanderer', x: 610, y: 460, name: 'Странник', kind: 'elder', lines: [
      'За тайгой лежит Тихая долина. Там тепло, даже когда солнце прячется.',
      'Когда-то люди проложили здесь дорогу. Теперь лес забирает её обратно.'
    ] },
    { id: 'captive-bridgewright', x: 2170, y: 285, name: 'Мастер мостов', kind: 'captive', rescue: true, lines: [
      'Я думал, никто уже не придёт. Орголи загнал нас наверх и ушёл за остальными.',
      'Зажги маяк на острове. За ущельем будет мой мост. Его края связаны канатом. Слушай колокол.'
    ] },
    { id: 'captive-keeper', x: 5120, y: 285, name: 'Хранительница очага', kind: 'captive', rescue: true, lines: [
      'Я берегла этот огонёк всю дорогу. Пока он горит, есть куда возвращаться.',
      'Орголи всегда бросается туда, куда смотрит. Но раненый зверь умеет притворяться.'
    ] },
    { id: 'captive-boy', x: 8730, y: 460, name: 'Заблудившийся путник', kind: 'captive', rescue: true, lines: [
      'Я видел его глаза между деревьями. Думал, это два далёких костра…',
      'Ты открыл дорогу! Давай вернёмся к остальным. Я больше не хочу идти один.'
    ] },
  ];

  const hooks = [
    { id: 'hook-training', x: 1230, y: 235 },
    { id: 'hook-cedar', x: 2070, y: 205 },
    { id: 'hook-ravine-1', x: 2700, y: 240 },
    { id: 'hook-ravine-3', x: 3540, y: 215 },
    { id: 'hook-bridge', x: 4360, y: 235 },
    { id: 'hook-rescue', x: 5060, y: 205 },
    { id: 'hook-roots-1', x: 5410, y: 300 },
    { id: 'hook-lookout', x: 6470, y: 235 },
    { id: 'hook-final-climb', x: 6940, y: 205 },
    { id: 'hook-arena-1', x: 7560, y: 200 },
    { id: 'hook-arena-2', x: 8000, y: 180 },
    { id: 'hook-arena-3', x: 8340, y: 210 },
  ];

  // These linked mechanisms are original game fiction. The three-dial system
  // has 27 reachable states and a five-press shortest solution from this start.
  const puzzles = [
    {
      id: 'sun-seal', kind: 'coupled', name: 'Кедровая печать',
      symbols: ['sun', 'tree', 'flame'], initial: [0, 0, 2], target: [0, 1, 2],
      affects: [[0, 1], [1, 2], [2, 0]], sequence: ['sun', 'tree', 'flame'],
    },
  ];
  const switches = [
    { id: 'beacon-island', kind: 'beacon', flag: 'island', x: 3225, y: 490, name: 'Зажечь огонь на острове' },
    { id: 'beacon-cliff', kind: 'beacon', flag: 'cliff', x: 6755, y: 440, name: 'Подать сигнал каравану' },
    { id: 'rune-tree', kind: 'rune', puzzle: 'sun-seal', index: 0, symbol: 'sun', x: 1910, y: 460, name: 'Левый камень' },
    { id: 'rune-flame', kind: 'rune', puzzle: 'sun-seal', index: 1, symbol: 'sun', x: 2075, y: 460, name: 'Средний камень' },
    { id: 'rune-sun', kind: 'rune', puzzle: 'sun-seal', index: 2, symbol: 'flame', x: 2290, y: 460, name: 'Правый камень' },
    { id: 'bridge-lever', kind: 'lever', x: 4130, y: 460, name: 'Лебёдка моста', duration: 9, mode: 0 },
    // Bell coordinates are bottom-center, matching other mechanisms; the shot
    // rectangle is x-w/2, y-h. Its clapper lies on a standing archer's line.
    { id: 'bridge-bell', kind: 'bell', x: 4660, y: 338, w: 28, h: 34, target: 'bridge-lever', name: 'Колокол переправы' },
    { id: 'bridge-lock', kind: 'latch', x: 5020, y: 460, name: 'Стопор моста', target: 'bridge-lever' },
    { id: 'ash-latch', kind: 'latch', x: 6100, y: 490, name: 'Стопор решётки', target: 'ash-plate' },
  ];
  const crates = [
    { id: 'ash-weight', x: 5595, y: 446, w: 44, h: 44 },
  ];
  const plates = [
    { id: 'ash-plate', x: 5680, y: 480, w: 68, h: 10, pressed: false },
  ];
  const gates = [
    { id: 'trail-island', story: true, x: 3280, y: 0, w: 18, h: 1000, floor: 490, requires: 'island' },
    { id: 'trail-cliff', story: true, x: 6782, y: 0, w: 18, h: 1000, floor: 440, requires: 'cliff' },
    { id: 'trail-camp', story: true, x: 1013, y: 0, w: 18, h: 1000, floor: 460, requires: 'nara' },
    { id: 'trail-bridge', story: true, x: 5236, y: 0, w: 18, h: 1000, floor: 460, requires: 'crossing' },
    { id: 'trail-grate', story: true, x: 6168, y: 0, w: 18, h: 1000, floor: 490, requires: 'grate-latched' },
    { id: 'gate-seal', x: 2360, y: 0, w: 34, h: 1000, requires: 'sun-seal' },
    { id: 'gate-ash', x: 5885, y: 0, w: 30, h: 1000, requires: 'ash-plate' },
  ];
  const puzzleNotes = [
    {
      id: 'note-seal', title: 'Связанные камни', fromX: 1800, toX: 2510,
      text: 'Три знака над преградой задают рисунок. Камни связаны по кругу: поворот одного меняет и его соседа справа; правый камень связан с левым.',
      hint: 'Каждое нажатие F сдвигает два знака на один шаг: солнце, кедр, огонь. Совпавший знак иногда приходится временно изменить. Три одинаковых поворота возвращают всё назад.',
    },
    {
      id: 'note-bridge', title: 'Переправа на противовесах', fromX: 3910, toX: 5240,
      text: 'Два края моста уравновешивают друг друга. Средняя площадка держится отдельно. Бронзовый колокол связан с тем же канатом, что и настил.',
      hint: 'Лебёдка даёт девять секунд. Стрела в колокол меняет поднятый край моста. Со средней площадки можно прицелиться и перестроить дорогу впереди. Стопор на берегу закрепляет оба края.',
    },
    {
      id: 'note-ash', title: 'Тяжесть у порога', fromX: 5540, toX: 6330,
      text: 'Плита возле тяжёлого ящика натягивает канат решётки. Стоит снять тяжесть — проход снова закрывается. За решёткой виден стопор.',
      hint: 'Поставь ящик на плиту со знаком гири перед первой огненной решёткой. Когда груз держит плиту, знак на ящике и края плиты светятся золотом. Если проход закрывается после прыжка, потяни ящик немного назад: на плите стоял сам герой. F — взять или отпустить груз. За вторым огнём закрепи проход стопором.',
    },
    {
      id: 'note-orgoli', title: 'Следы хозяина тайги', fromX: 7085, toX: 8520,
      text: 'Следы тигра сходятся у двух старых смоляных ловушек. Сломанные ветки на верхних полках не выдержат долгого ожидания.',
      hint: 'F взводит ближайшую ловушку. Подведи к ней бросок тигра, затем уходи вверх. После попадания используй противоположную ловушку. Следи за направлением взгляда перед самим броском.',
    },
  ];
  const hazards = [
    // These are visible teeth beneath the route, not a cheap unseen floor.
    { id: 'spikes-cedar', type: 'spikes', x: 1080, y: 680, w: 520, h: 30 },
    { id: 'spikes-ravine-a', type: 'spikes', x: 2550, y: 700, w: 510, h: 32 },
    { id: 'spikes-ravine-b', type: 'spikes', x: 3340, y: 690, w: 520, h: 32 },
    { id: 'spikes-bridge', type: 'spikes', x: 4210, y: 710, w: 680, h: 32 },
    { id: 'spikes-roots', type: 'spikes', x: 6380, y: 680, w: 250, h: 30 },
    { id: 'vent-a', type: 'vent', x: 5780, y: 330, w: 60, h: 160, period: 3.6, on: 1.35, phase: 0, warn: .55 },
    { id: 'vent-b', type: 'vent', x: 5960, y: 330, w: 64, h: 160, period: 3.6, on: 1.35, phase: 1.8, warn: .55 },
  ];
  const bossPosts = [
    { id: 'post-left', x: 7350, y: 460, side: -1 },
    { id: 'post-right', x: 8410, y: 460, side: 1 },
  ];

  const signs = [
    { x: 760, y: 460, text: 'Короткое нажатие — низкий прыжок. Удерживай Пробел для высоты. В воздухе есть ещё один прыжок.' },
    { x: 940, y: 460, text: 'Светлый край можно поймать руками при падении. Пробел — подняться; S или ↓ — отпустить.' },
    { x: 1010, y: 460, text: 'Треснувшая доска падает через мгновение. Посмотри, куда прыгать дальше. E — крюк; Shift — один рывок в воздухе.' },
    { x: 1720, y: 460, text: 'J — клинок. K — лук. Прежде чем прыгать, расчисти место для посадки.' },
    { x: 2010, y: 460, title: 'Связанные камни', note: 'note-seal', text: 'Один камень поворачивается вместе с соседом справа. Последний связан с первым. Повтори рисунок над преградой.' },
    { x: 2245, y: 460, text: 'Над печатью остался мастер мостов. До ухода из леса найди путь к нему.' },
    { x: 2460, y: 460, text: 'Следи за ходом подвесной платформы. На край можно зацепиться даже после неточного прыжка.' },
    { x: 3125, y: 490, text: 'Сначала набери высоту, потом ищи кольцо. После крюка остаётся один прыжок.' },
    { x: 4030, y: 460, title: 'Противовесы', note: 'note-bridge', text: 'Один край идёт вверх — другой уходит вниз. В середине путник может перевести дух. Канат слушается бронзового колокола.' },
    { x: 5180, y: 460, text: 'Хранительница очага наверху. За этим обрывом земля дышит огнём.' },
    { x: 5640, y: 490, title: 'Тяжесть у порога', note: 'note-ash', text: 'Что тяжелее путника, останется ждать у входа. Пока плита прижата, решётка открыта.' },
    { x: 6235, y: 490, text: 'Лифт, ломкая ступень, край скалы. Не трать второй прыжок раньше времени.' },
    { x: 6684, y: 440, text: 'Два огня укажут каравану дорогу. Зажги второй у голубой ленты.' },
    { x: 7185, y: 460, title: 'Следы хозяина тайги', note: 'note-orgoli', text: 'На смоляных столбах остались следы когтей. Одному охотнику не справиться — два столба работают по очереди.' },
    { x: 9000, y: 460, text: 'За этим перевалом ждёт караван. Убедись, что все трое спасены.' },
  ];
  const zones = [
    { x: 0, title: 'Последний огонь', subtitle: 'Тепло человеческих голосов.' },
    { x: 900, title: 'Края упавших кедров', subtitle: 'Кедры ещё помнят ветер.' },
    { x: 1840, title: 'Кедровая печать', subtitle: 'Три камня, одна связь.' },
    { x: 2395, title: 'Холодное ущелье', subtitle: 'Высоко над сонной рекой.' },
    { x: 3910, title: 'Бронзовый колокол', subtitle: 'Эхо над пустотой.' },
    { x: 5540, title: 'Дыхание земли', subtitle: 'Под землёй ещё живёт огонь.' },
    { x: 6330, title: 'Последняя скала', subtitle: 'Последний тёплый огонёк.' },
    { x: 7085, title: 'Владения Орголи', subtitle: 'Ветви молчат.' },
    { x: 8560, title: 'Дорога открыта', subtitle: 'Утро стало немного ближе.' },
  ];

  const decor = [
    { x: 55, y: 460, type: 'tree', scale: 1.25 }, { x: 125, y: 460, type: 'tent', scale: 1.1 },
    { x: 335, y: 460, type: 'cart', scale: 1 }, { x: 605, y: 460, type: 'banner', scale: 1 },
    { x: 795, y: 460, type: 'birch', scale: 1.05 }, { x: 1030, y: 460, type: 'bridgePost', scale: 1 },
    { x: 1655, y: 460, type: 'bridgePost', scale: 1 }, { x: 1810, y: 460, type: 'stump', scale: 1.1 },
    { x: 2170, y: 285, type: 'cage', scale: 1 }, { x: 2325, y: 460, type: 'ruin', scale: .8 },
    { x: 2485, y: 460, type: 'birch', scale: 1.1 }, { x: 3130, y: 490, type: 'rock', scale: 1 },
    { x: 3270, y: 490, type: 'lantern', scale: 1 }, { x: 3950, y: 460, type: 'tree', scale: 1.2 },
    { x: 4165, y: 460, type: 'bridgePost', scale: 1.3 }, { x: 4950, y: 460, type: 'bridgePost', scale: 1.3 },
    { x: 5120, y: 285, type: 'cage', scale: 1 }, { x: 5230, y: 460, type: 'bones', scale: 1 },
    { x: 5550, y: 490, type: 'mushrooms', scale: .8 }, { x: 5770, y: 490, type: 'bones', scale: .7 },
    { x: 6170, y: 490, type: 'tent', scale: .8 }, { x: 6280, y: 490, type: 'lantern', scale: 1 },
    { x: 6700, y: 440, type: 'rock', scale: 1 }, { x: 7190, y: 460, type: 'banner', scale: 1.15 },
    { x: 7730, y: 460, type: 'bones', scale: 1.3 }, { x: 8725, y: 460, type: 'cage', scale: 1 },
    { x: 8890, y: 460, type: 'lantern', scale: 1.1 }, { x: 9165, y: 460, type: 'banner', scale: 1.2 },
    { x: 9310, y: 460, type: 'tree', scale: 1.25 },
  ];
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.type !== 'ground') continue;
    for (let x = p.x + 36, j = 0; x < p.x + p.w - 20; x += 91, j++) {
      decor.push({ x, y: p.y, type: j % 4 === 0 ? 'bush' : 'grass', scale: .7 + ((i * 3 + j) % 5) * .11 });
    }
  }
  const storyPages = Object.fromEntries(collectibles.filter(c => c.type === 'page').map(c => [c.id, { title: c.title, text: c.text }]));
  return {
    width, height, spawn: { x: 150, y: 417 },
    platforms, decor, enemies, collectibles, checkpoints, npcs, hooks, signs, zones,
    puzzles, switches, gates, hazards, bossPosts, crates, plates, puzzleNotes,
    boss: { x: 8030, y: 350, w: 200, h: 110, hp: 20, arenaL: 7240, arenaR: 8520 },
    exit: { x: 9160, y: 460 }, totalRescues: 3, storyPages,
    chapterMeta: {
      title: 'Лес падающих деревьев', subtitle: 'Глава первая · Испытание проводника',
      totalEmbers: emberPositions.length, totalPages: 3,
      opening: 'Солнце не взошло. Караван ждёт у последнего огня. Найди трёх пропавших путников и открой дорогу через владения Орголи.',
      ending: 'Тайга затихла. У костра снова слышны человеческие голоса. Серый осёл поднимает голову: за перевалом всё ещё горит тонкая полоска рассвета.'
    }
  };
}
