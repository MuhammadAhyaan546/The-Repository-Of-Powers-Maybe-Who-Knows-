// Pixel art. Each letter is one pixel: c = chosen colour, d = black, w = white, p = pink.
const ART = {
  cat:   ['.c......c.','.cc....cc.','.cccccccc.','.cccccccc.','.cdccccdc.','.cccppccc.','..cccccc..','.cccccccc.','.ccwwwwcc.','..cc..cc..'],
  bunny: ['..cc..cc..','..cp..pc..','..cp..pc..','.cccccccc.','.cdccccdc.','.cccppccc.','..cccccc..','.ccwwwwcc.','.ccwwwwcc.','..cc..cc..'],
  bear:  ['.cc....cc.','.cccccccc.','..cccccc..','.cdccccdc.','.ccwwwwcc.','.ccwddwcc.','..cccccc..','cccwwwwccc','.ccwwwwcc.','.ccc..ccc.'],
  frog:  ['..........','.cc....cc.','cwdc..cdwc','cccccccccc','cccccccccc','cpddddddpc','.cccccccc.','..cwwwwc..','.ccwwwwcc.','cc.c..c.cc'],
  ghost: ['...cccc...','..cccccc..','.cccccccc.','.cwdccwdc.','.cwdccwdc.','.cccccccc.','.cpccccpc.','.cccccccc.','.cccccccc.','.cc.cc.cc.'],
  robot: ['....ww....','....cc....','.cccccccc.','.cddddddc.','.cdwddwdc.','.cddddddc.','.cccccccc.','...cccc...','.cwwwwwwc.','..cc..cc..'],
  heart: ['.cc..cc.','cccccccc','ccwccccc','cccccccc','.cccccc.','..cccc..','...cc...'],
  star:  ['...cc...','...cc...','cccccccc','.ccwccc.','..cccc..','.cccccc.','cc....cc','c......c'],
  bell:  ['...cc...','..cccc..','..cwcc..','..cccc..','.cccccc.','cccccccc','...dd...'],
  laugh: ['.cccccc.','cccccccc','cdccccdc','cccccccc','cddddddc','ccwwwwcc','.cccccc.'],
  house: ['...cc...','..cccc..','.cccccc.','cccccccc','.cwccwc.','.ccccdc.','.ccccdc.'],
};
export const CHARACTERS = ['cat', 'bunny', 'bear', 'frog', 'ghost', 'robot'];
export const COLORS = {
  gold: '#FAC000', pink: '#FCA0C0', blue: '#6B8CFF', peach: '#F8B878',
  green: '#4CDC48', cyan: '#3CBCFC', red: '#E4503C', white: '#FCFCFC',
};
export const color = key => COLORS[key] || COLORS.gold;

export function sprite(name, key = 'gold', size = 40) {
  const rows = ART[name] || ART.cat, w = rows[0].length;
  const fill = { c: color(key), d: '#000', w: '#FCFCFC', p: '#F87898' };
  let out = '';
  rows.forEach((row, y) => {
    for (const run of row.matchAll(/([cdwp])\1*/g))
      out += `<rect x="${run.index}" y="${y}" width="${run[0].length}" height="1" fill="${fill[run[1]]}"/>`;
  });
  return `<svg class="sprite" viewBox="0 0 ${w} ${rows.length}" width="${size}" height="${Math.round(size * rows.length / w)}" shape-rendering="crispEdges" aria-hidden="true">${out}</svg>`;
}

// The home screen's night scene: a sky that fills the space, and land on a 240 x 60 pixel grid.
export function scene() {
  const r = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
  let sky = '', s = '';
  for (let i = 0; i < 70; i++) sky += r((i * 67) % 240, (i * 29) % 83, 1, 1, ['#FCFCFC', '#6B8CFF', '#FAC000'][i % 3]);
  sky += r(196, 5, 8, 12, '#FCFCFC') + r(194, 7, 12, 8, '#FCFCFC') + r(198, 8, 2, 2, '#BCBCBC') + r(201, 11, 3, 2, '#BCBCBC');
  for (let x = 0; x < 240; x += 4) {
    const far = 14 + Math.round(8 * Math.sin(x / 19) + 4 * Math.sin(x / 8)), near = 7 + Math.round(5 * Math.sin(x / 13 + 2));
    s += r(x, 60 - far, 4, far, '#00006C') + r(x, 60 - near, 4, near, '#003C5C');
  }
  const tree = (x, h) => r(x + 4, 60 - 5, 2, 5, '#7C4800') + r(x, 60 - 9, 10, 4, '#00A800') + r(x + 1, 60 - 13, 8, 4, '#00A800') + r(x + 3, 60 - h, 4, 3, '#00A800') + r(x + 7, 60 - 9, 3, 4, '#006800') + r(x + 7, 60 - 13, 2, 4, '#006800');
  s += tree(44, 16) + tree(58, 16) + tree(176, 16) + tree(190, 16);
  // cosy house with a heart over the door
  for (let i = 0; i < 8; i++) s += r(107 - i * 2 + 4, 24 + i * 2, 18 + i * 4 - 8, 2, i % 2 ? '#B13425' : '#D8503C');
  s += r(123, 20, 4, 10, '#7C7C7C') + r(99, 40, 34, 20, '#F8B878') + r(129, 40, 4, 20, '#C88848');
  s += r(112, 47, 8, 13, '#7C4800') + r(118, 53, 1, 2, '#FAC000');
  for (const x of [102, 122]) s += r(x, 45, 7, 7, '#FAC000') + r(x + 3, 45, 1, 7, '#7C4800') + r(x, 48, 7, 1, '#7C4800');
  s += r(113, 34, 2, 1, '#FCFCFC') + r(117, 34, 2, 1, '#FCFCFC') + r(112, 35, 8, 2, '#FCFCFC') + r(113, 37, 6, 1, '#FCFCFC') + r(115, 38, 2, 1, '#FCFCFC');
  const svg = (cls, h, art) => `<svg class="${cls}" viewBox="0 0 240 ${h}" preserveAspectRatio="xMidYMax slice" shape-rendering="crispEdges" aria-hidden="true">${art}</svg>`;
  return svg('sky', 90, sky) + svg('scene', 60, s);
}
