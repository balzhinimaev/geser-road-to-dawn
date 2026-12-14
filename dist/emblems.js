// Linework for the campaign. No shared SVG IDs, so several emblems can coexist.
const gold = '#f7d99a', bronze = '#c68e4d', light = '#ffe9ba', mist = '#87bdb2';
const ink = '#13232f', teal = '#21424a', umber = '#68472e';
const line = (d, stroke = gold, width = 1.65, fill = 'none') =>
  `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="${fill}"/>`;
const shape = (d, fill) => line(d, 'none', 0, fill);
const reflect = drawing => drawing + `<g transform="translate(116 0) scale(-1 1)">${drawing}</g>`;
const at = (x, y, s, drawing) => `<g transform="translate(${x} ${y}) scale(${s})">${drawing}</g>`;
const spark = (x,y,s=1) => at(x,y,s,shape('M0 -6Q.6 -.8 4 0Q.6 .8 0 6Q-.6 .8 -4 0Q-.6 -.8 0 -6Z', light));
const pine = (x,y,s=1) => at(x,y,s,
  line('M0 0V-10', bronze, 2) +
  line('M0 -38L-6 -23L-3 -24L-9 -13L-5 -14L-11 -5L0 -8L11 -5L5 -14L9 -13L3 -24L6 -23Z', mist, 1.4, teal) +
  shape('M0 -35L-5 -24L0 -27L-7 -15L0 -19L-9 -7L0 -9Z', mist));
const flame = (x,y,s=1) => at(x,y,s,
  line('M0 0Q-13 -2 -8 -15L-5 -10Q-6 -17 1 -26Q0 -18 6 -13L8 -17Q14 -4 0 0Z',gold,1.3,bronze)+
  shape('M0 0Q-7 -3 -1 -12L2 -7L4 -9Q6 -4 0 0Z',light));

function camp() {
  return spark(32,14) + spark(72,21,.7) + spark(86,10,.5) +
    pine(97,57,.76) + pine(85,57,1.15) + pine(14,59,.86) +
    line('M49 24C43 17 58 16 51 9M54 23C54 18 64 16 58 5',mist,1.6) +
    line('M43 32V24H56V32',gold,1.7,umber)+
    line('M20 43V58Q49 65 78 58V43Z',gold,1.7,ink)+
    shape('M21 45L33 48V59L21 57Z M77 45L66 48V59L77 57Z',umber)+
    line('M18 42Q28 33 44 29H55Q72 34 80 42Q47 51 18 42Z',light,1.8,bronze)+
    shape('M21 42Q32 33 44 30H52Q40 35 35 44Z',gold)+
    line('M46 30L33 44M54 30L65 44M21 49Q48 56 77 49M25 46V58M70 46V59',gold,1.2)+
    line('M42 61V48H56V61',gold,1.8,umber)+
    line('M49 50V60M30 33L31 28',light,1.5)+
    line('M6 60L23 58M12 64H26M32 68H59M45 73H63M87 64H108M89 60H101',bronze,1.55)+
    line('M64 65L84 71M64 71L84 65',gold,2.4) + flame(74,66,.81) +
    spark(96,22,.55) + spark(77,42,.4);
}

function seal() {
  const pillar = (x,y,s,mark) => at(x,y,s,
    line('M-12 0L-10 -40L-5 -49L3 -53L10 -46L12 -32L13 0Z',gold,1.8,ink)+
    shape('M-11 -1L-9 -40L-5 -48L-1 -50L-5 -39L-6 -8Z',umber)+
    line('M-9 -39L-5 -42L4 -43L9 -39M-10 -9L-4 -14M7 -6L11 -10M-4 -5L4 -10',bronze,1.2)+
    line(mark,light,2.25));
  return pine(13,62,.8) + pine(93,56,1.02) + spark(36,16,.9) + spark(82,14,.62) +
    pillar(32,64,.77,'M-6 -22L0 -32L6 -22M-6 -28L0 -38L6 -28M0 -35V-16') +
    pillar(86,66,.72,'M0 -36L-6 -26L0 -17L6 -26Z') +
    pillar(58,65,1.13,'M0 -38L6 -29L0 -20L-6 -29ZM0 -20V-15M-8 -35L0 -29L8 -35') +
    line('M9 65H41L49 61L54 65M65 64L72 61L77 66H107M21 70H63M58 74H83M89 71H99',gold,1.7) +
    spark(17,21,.54)+spark(102,36,.65);
}

function gorge() {
  return spark(53,12) + spark(66,19,.6) + pine(28,36,.8) + pine(94,35,.54) +
    line('M8 41L20 32L29 37L43 25L47 28L42 49L34 58L35 64H17M108 38L93 32L80 20L70 24L75 42L71 53L85 65H101',gold,1.8,ink) +
    shape('M12 40L30 37L23 43L20 55L16 57L17 43ZM36 35L44 27L39 49L32 57ZM75 25L81 22L89 33L81 31L83 43Z',umber) +
    line('M8 52L22 44L28 46L34 40M21 61L25 52L30 50M105 44L88 38L91 48L85 44M98 57L83 49L86 55M94 61L85 58L79 48',bronze,1.4) +
    line('M43 31Q56 28 72 31Q65 45 76 60L67 65L43 62Q52 49 43 31Z',mist,1.8,teal) +
    shape('M44 31H65Q53 32 57 57L51 62Q51 38 44 31ZM63 35L67 32Q63 43 69 57L64 54Z',mist) +
    line('M48 33Q52 39 51 53M59 39L60 57M69 36L70 47',light,1.25) +
    line('M26 65Q30 59 38 62Q42 55 48 59Q53 53 60 60Q67 54 74 61Q81 58 87 65',light,1.5,teal) +
    line('M9 65H50M64 65H105M31 70H68M55 75H79M78 70H92M18 71H23',mist,1.9);
}

function bell() {
  const bridge = reflect(
    line('M6 31Q15 46 39 40M6 44Q14 61 39 55M13 30V56L10 60H17L14 56M20 41V54M26 42V56M32 42V56',mist,1.55)+
    line('M6 49Q16 62 35 59M10 26L13 22L16 26L13 30Z',bronze,1.55));
  return bridge + spark(25,20) + spark(87,24,.75) +
    line('M53 19C45 3 71 3 63 19M37 9H79',gold,2.1)+
    line('M32 59Q39 53 40 33Q40 16 58 16Q76 16 76 33Q77 53 84 59Z',light,2,umber)+
    shape('M36 58Q42 48 42 32Q43 18 58 18Q49 22 49 33Q48 48 45 58Z',bronze)+
    line('M42 29Q58 25 74 29M42 32Q58 28 74 32M37 52Q58 49 79 52',gold,1.5)+
    line('M58 33L65 41L58 49L51 41Z',gold,1.75,ink)+spark(58,41,.8)+
    line('M31 59Q58 53 85 59L88 64Q58 69 28 64ZM54 67Q58 78 62 67',gold,1.9,ink)+
    line('M43 42L42 48M17 66L30 62M24 72L35 68M99 66L86 62M92 72L81 68',light,1.7) +
    spark(97,12,.46) + spark(39,20,.46);
}

function vents() {
  return spark(17,30,.65) + spark(92,14,.82) + spark(34,8,.52) +
    line('M8 58L14 44L25 31L31 19L46 14L52 7L69 10L78 21L85 19L100 40L108 57',mist,1.65,teal) +
    line('M25 42L37 35L41 23L52 20L58 13M65 16L74 28L81 27L90 41M22 37L31 31L38 19M83 23L97 41',bronze,1.4) +
    line('M31 63V46A27 27 0 0 1 85 46V63Z',bronze,2.4,ink)+
    line('M38 61V46A20 20 0 0 1 78 46V61M37 47H79M37 55H79M45 32V62M53 28V62M63 28V62M71 32V62',gold,1.75) +
    line('M32 44H38M35 32L40 36M44 23L47 29M72 23L69 29M81 32L76 36M78 44H84M53 17H63L61 27H55Z',bronze,2,umber) +
    reflect(flame(25,63,.95)+flame(12,65,.48)+line('M20 33L16 39M9 45L11 48M30 44L32 40',light,1.6)) +
    line('M8 65H41L45 62H67L74 65H108M27 70H51L61 67H76M62 74H83M94 69H99',gold,1.75) +
    line('M34 73L45 73M55 71H65',bronze,1.4);
}

function tower() {
  return spark(36,15) + spark(91,26,.76) + spark(16,35,.49) +
    pine(95,67,.85)+pine(21,68,.63)+
    line('M23 67L36 58L39 49L52 43L68 44L76 51L78 58L90 67Z',gold,1.7,ink)+
    shape('M41 51L54 44L49 50L46 63L41 60L36 64ZM65 45L72 56L69 52L68 61L63 57Z',umber)+
    line('M33 63L41 56L43 50M45 65L52 59L56 48M55 66L61 52M65 67L68 61L75 66',bronze,1.5)+
    line('M47 45V33H70V45M47 44L68 33M49 33L70 45M41 33H76M41 36H76M46 33V24H71V33',gold,1.8) +
    shape('M53 26H63V32H53Z',light)+
    line('M58 14V3M59 4Q68 0 83 7Q76 5 71 11Q64 8 59 10Z',gold,1.4,bronze)+
    line('M37 20Q46 23 58 13Q70 23 79 20L73 24H43Z',light,1.8,umber)+
    line('M7 68H43M59 68H108M33 73H65M81 73H88',mist,1.8) +
    line('M7 32H27L35 29M80 34H106M81 39H90',mist,1.3);
}

function tiger() {
  return spark(12,24,.75) + spark(103,46,.7) + spark(81,6,.45) +
    reflect(line('M32 31Q16 10 31 8Q39 7 44 17L36 30Z',gold,2.1,umber) +
      shape('M33 25Q23 10 36 15L40 21Z',ink)) +
    line('M58 10L43 14L32 22L26 35L22 49L29 46L32 57L37 54L41 64L48 66L58 73L68 66L75 64L79 54L84 57L87 46L94 49L90 35L84 22L73 14Z',gold,2.1,umber) +
    reflect(
      shape('M57 12L43 16L34 23L29 35L27 43L32 41L36 50L41 48L45 57L55 52L51 38L42 34L56 30Z',bronze) +
      shape('M56 16L42 17L55 21ZM55 25L37 21L49 30ZM32 28L50 35L35 34ZM28 41L41 45L33 48ZM35 51L46 49L41 55Z',ink) +
      line('M34 35L46 37L52 43L42 42Z',ink,2.2,light)+
      line('M46 37L47 40M52 43L54 50',ink,1.6) +
      line('M55 50Q47 46 43 55L40 62Q49 68 58 60V52Z',light,1.2,gold) +
      line('M45 55L26 57M44 58L29 64M51 53L51 54',ink,1.55) +
      line('M35 56L17 54M34 62L20 67',gold,1.4)) +
    line('M51 50L58 49L65 50L58 57Z',ink,1.7,ink)+
    line('M58 56V60L52 63M58 60L64 63',ink,2.1) +
    shape('M58 13L62 22L58 34L54 22Z',gold)+
    line('M52 67L58 70L64 67',light,1.5);
}

function pass() {
  const mountain = reflect(
    line('M4 57L23 34L32 47L42 40L45 59',mist,1.5,teal) +
    shape('M12 49L23 35L29 46L24 42L21 48L20 44Z',mist) +
    line('M6 62L18 55L25 56L32 53M14 68H34M25 71H42',mist,1.3));
  return spark(13,20,.62)+spark(97,16,.91) +
    reflect(line('M58 4V9M49 6L51 11M39 10L45 16M34 17L39 20M26 23L39 25',gold,1.6)) +
    shape('M42 29A16 16 0 1 1 74 29Z',gold) +
    mountain +
    reflect(line('M42 38V61H36V38M35 64H44V60H35Z',gold,1.7,umber)+
      line('M36 40Q22 52 7 36M28 45L25 51M20 45L16 49M10 40L7 43',mist,1.5)) +
    line('M28 39H88M30 35H86M22 23Q35 30 58 22Q81 30 94 23L84 31H32Z',light,1.8,umber)+
    line('M53 33V44H63V33Z',gold,1.5,ink)+spark(58,38,.68) +
    line('M6 65H44L49 59H67L72 65H110M47 64H69M40 69H76M34 74H82',gold,1.8);
}

const drawings = [camp, seal, gorge, bell, vents, tower, tiger, pass];
export function emblem(index) {
  const draw = drawings[index] ?? camp;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="mission-emblem" aria-hidden="true" focusable="false" viewBox="0 0 116 80"><g stroke-linecap="round" stroke-linejoin="round">${draw()}</g></svg>`;
}
