// さんぽクエスト 勇者のドット絵(SVG)
// 24×32 ドット(y は -6〜25)。からだ → クラスのかざり → 装備 の順に重ねて描く。
(function () {
  'use strict';
  const W = 24, TOP = -6, H = 32;

  // 左半分を書いて、左右反転してつなぐ(正面向きなので左右対称)
  const mirror = half => half.map(r => r + [...r].reverse().join(''));

  const BODY_BOTTOM = [
    '....kccccccc',
    '...kcckccccc',
    '...kcckccccc',
    '...kcckbbbby',
    '...ksskccccc',
  ];
  const BASE = {
    boy: mirror([
      '............',
      '........kkkk',
      '......kkhhhh',
      '.....khhhhhh',
      '....khhhhhhh',
      '....khhhhhhh',
      '....khhhhhhh',
      '....khhshhhs',
      '....khssssss',
      '....kssswess',
      '....kssseess',
      '....ksmsssss',
      '.....ksssssM',
      '......kkkkkk',
      '.....kcccccc',
      ...BODY_BOTTOM,
      '....kkkCCCCC',
      '......kpppk.',
      '......kpppk.',
      '.....kooook.',
      '.....kkkkkk.',
      '............',
    ]),
    girl: mirror([
      '............',
      '........kkkk',
      '......kkhhhh',
      '.....khhhhhh',
      '....khhhhhhh',
      '...khhhhhhhh',
      '...khhhhhhhh',
      '...khhhshhss',
      '...khhssssss',
      '...khssswess',
      '...khssseess',
      '...khsmsssss',
      '...khhsssssM',
      '...khhkkkkkk',
      '...khhkccccc',
      '...kkccccccc',
      ...BODY_BOTTOM.slice(1),
      '...kCCCCCCCC',
      '...kkkkkkkkk',
      '......kssk..',
      '.....koook..',
      '.....kkkkk..',
      '............',
    ]),
  };

  // クラス(レベルで見た目が変わる)
  const CLASSES = [
    { lv: 1, name: '見習{みなら}い勇者{ゆうしゃ}', c: '#d8b98a', C: '#a8875c', p: '#6d5a48' },
    { lv: 5, name: '旅{たび}の勇者{ゆうしゃ}', c: '#4f8fd1', C: '#356aa3', p: '#5b4a3a', scarf: '#e8574b' },
    { lv: 10, name: '森{もり}の勇者{ゆうしゃ}', c: '#5aa55a', C: '#3f7d40', p: '#4c5b3a', armor: '#c7ccd6', emblem: '#ffd34d' },
    { lv: 20, name: '炎{ほのお}の勇者{ゆうしゃ}', c: '#d9473b', C: '#a3302a', p: '#4a3030', armor: '#f2c94c', emblem: '#ffef9e' },
    { lv: 30, name: '星{ほし}の勇者{ゆうしゃ}', c: '#3a5fcd', C: '#28408f', p: '#2e2e4a', armor: '#dfe6f5', emblem: '#ffe14d' },
    { lv: 40, name: '光{ひかり}の勇者{ゆうしゃ}', c: '#eef1f8', C: '#b8c2d8', p: '#8a93a8', armor: '#ffe7a0', emblem: '#7fd3ff', aura: '#fff6c8' },
    { lv: 50, name: '伝説{でんせつ}の勇者{ゆうしゃ}', c: '#f2c94c', C: '#c9962a', p: '#7a5a1a', armor: '#fff3c2', emblem: '#ff5a7a', aura: '#ffe58a', wings: true },
  ];
  const classFor = lv => { let c = CLASSES[0]; for (const k of CLASSES) if (lv >= k.lv) c = k; return c; };
  const classIndex = lv => CLASSES.indexOf(classFor(lv));

  const palette = (gender, cl) => ({
    k: '#3b2a2a', s: '#ffd9b8', h: gender === 'girl' ? '#a8522a' : '#5a3a22', w: '#ffffff', e: '#2b2340',
    m: '#ff9fa8', M: '#c2505e', c: cl.c, C: cl.C, b: '#6b4a2b', y: '#ffd34d', p: cl.p, o: '#6e4426',
  });

  // ---------- 装備の形 ----------
  // put(x, y, 色) で1ドットずつ置く
  const range = (a, b) => { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; };
  const mx = x => 23 - x; // 左右反転

  function wings(put, m, d) {
    const w0 = [5, 3, 1, 0, 0, 0, 1, 2, 3, 4, 5];
    w0.forEach((s, i) => {
      const y = 11 + i;
      for (let x = s; x <= 5; x++) {
        const c = x === s ? d : (y % 2 === 0 && x < 4 ? d : m);
        put(x, y, c); put(mx(x), y, c);
      }
    });
  }

  function capeShape(put, it) {
    const RB = ['#ff5a5a', '#ffa64d', '#ffe14d', '#6ad46a', '#4da6ff', '#9b6bff'];
    for (let y = 14; y <= 24; y++) {
      const t = 1 + Math.floor((y - 14) * 0.45);
      const L = Math.max(0, 6 - t), R = Math.min(23, 17 + t);
      for (let x = L; x <= R; x++) {
        let c = it.m;
        if (it.shape === 'dots' && (x * 7 + y * 3) % 5 === 0) c = it.p;
        if (it.shape === 'stripe' && y % 2 === 0) c = it.p;
        if (it.shape === 'stars' && (x * 13 + y * 7) % 11 === 0) c = it.p;
        if (it.shape === 'flame' && y >= 21) c = (x + y) % 2 ? it.p : it.g;
        if (it.shape === 'rainbow') c = RB[(y - 14) % 6];
        if (it.shape === 'legend' && ((x * 5 + y * 3) % 13 === 0 || y === 23)) c = it.p;
        if (y === 24) c = it.d;
        if (x === L || x === R) c = '#3b2a2a';
        put(x, y, c);
      }
    }
  }

  const SHAPES = {
    // 武器(右手は x=18〜19, y=19)
    stick(put, it) {
      range(7, 22).forEach(y => put(19, y, it.m));
      put(19, 7, it.d); put(19, 12, it.d); put(20, 11, it.d); put(19, 17, it.d);
    },
    sword(put, it) {
      put(19, 5, it.m);
      range(6, 15).forEach(y => { put(19, y, it.m); put(20, y, it.d); });
      range(17, 21).forEach(x => put(x, 16, it.g));
      range(17, 20).forEach(y => put(19, y, '#6b4a2b'));
      put(19, 21, it.g);
    },
    staff(put, it) {
      range(7, 22).forEach(y => put(19, y, '#7a4f2a'));
      range(18, 20).forEach(x => range(4, 6).forEach(y => put(x, y, it.m)));
      put(18, 4, '#ffffff'); put(17, 5, it.d); put(21, 5, it.d); put(17, 6, it.d); put(21, 6, it.d);
    },
    bow(put, it) {
      [[19, 8], [20, 9], [21, 10], [20, 20], [19, 21]].forEach(([x, y]) => put(x, y, it.m));
      range(11, 19).forEach(y => put(21, y, it.m));
      range(12, 18).forEach(y => put(22, y, it.d));
      range(9, 20).forEach(y => put(19, y, '#f5f5f5'));
    },
    axe(put, it) {
      range(7, 22).forEach(y => put(19, y, '#7a4f2a'));
      range(7, 12).forEach(y => range(20, 22).forEach(x => {
        if (x === 22 && (y === 7 || y === 12)) return;
        put(x, y, x === 20 ? it.d : it.m);
      }));
    },
    hammer(put, it) {
      range(10, 22).forEach(y => put(19, y, '#7a4f2a'));
      range(16, 22).forEach(x => range(6, 9).forEach(y => put(x, y, x === 16 || x === 22 ? it.d : it.m)));
    },
    wand(put, it) {
      range(12, 21).forEach(y => put(19, y, it.d));
      [[19, 7], [18, 8], [19, 8], [20, 8], [17, 10], [18, 10], [19, 10], [20, 10], [21, 10], [17, 11], [18, 11], [20, 11], [21, 11]]
        .forEach(([x, y]) => put(x, y, it.g));
      range(16, 22).forEach(x => put(x, 9, it.g));
      put(19, 9, it.m);
    },

    // たて(左手のあたり。中心 3.5, 17.5)
    round(put, it) {
      range(0, 7).forEach(x => range(14, 21).forEach(y => {
        const dd = (x - 3.5) ** 2 + (y - 17.5) ** 2;
        if (dd <= 13) put(x, y, dd > 8 ? it.d : it.m);
      }));
      if (it.g) [[3, 17], [4, 17], [3, 18], [4, 18]].forEach(([x, y]) => put(x, y, it.g));
    },
    potlid(put, it) {
      range(0, 7).forEach(x => range(15, 21).forEach(y => {
        const dd = (x - 3.5) ** 2 / 16 + (y - 18) ** 2 / 10;
        if (dd <= 1.05) put(x, y, dd > 0.6 ? it.d : it.m);
      }));
      [[3, 17], [4, 17], [3, 18], [4, 18]].forEach(([x, y]) => put(x, y, it.g));
      put(2, 16, '#ffffff');
    },
    kite(put, it) {
      range(13, 22).forEach(y => {
        const hw = y <= 17 ? 3.6 : 3.6 - (y - 17) * 0.75;
        range(0, 7).forEach(x => {
          const a = Math.abs(x - 3.5);
          if (a <= hw) put(x, y, a > hw - 1 || y === 13 ? it.d : it.m);
        });
      });
      if (it.g) [[3, 15], [4, 15], [3, 16], [4, 16], [3, 17], [4, 17], [3, 18], [4, 18], [2, 16], [5, 16]].forEach(([x, y]) => put(x, y, it.g));
    },
    starkite(put, it) {
      SHAPES.kite(put, { m: it.m, d: it.d });
      [[3, 15], [4, 15], [2, 16], [3, 16], [4, 16], [5, 16], [3, 17], [4, 17], [2, 18], [5, 18]].forEach(([x, y]) => put(x, y, it.g));
    },
    leaf(put, it) {
      SHAPES.round(put, { m: it.m, d: it.d });
      range(15, 20).forEach(y => put(3, y, it.d));
      put(2, 16, it.d); put(4, 17, it.d); put(2, 18, it.d); put(4, 19, it.d);
      put(3, 22, '#7a5432');
    },
    shell(put, it) {
      SHAPES.round(put, { m: it.m, d: it.d });
      [[2, 16], [5, 16], [3, 18], [4, 18], [1, 18], [6, 18], [2, 20], [5, 20], [3, 15], [4, 15]].forEach(([x, y]) => put(x, y, it.d));
    },
    rabbit(put, it) {
      [[1, 11], [1, 12], [2, 12], [1, 13], [2, 13], [6, 11], [6, 12], [5, 12], [6, 13], [5, 13]].forEach(([x, y]) => put(x, y, it.d));
      SHAPES.round(put, { m: it.m, d: it.d });
      put(2, 17, '#3b2a2a'); put(5, 17, '#3b2a2a'); put(3, 18, it.d); put(4, 18, it.d);
    },
    mirror(put, it) {
      SHAPES.round(put, { m: it.m, d: it.d });
      [[2, 16], [3, 15], [2, 17], [5, 19]].forEach(([x, y]) => put(x, y, '#ffffff'));
    },
    sun(put, it) {
      [[3, 13], [4, 13], [0, 15], [7, 15], [0, 20], [7, 20], [3, 22], [4, 22]].forEach(([x, y]) => put(x, y, it.g));
      SHAPES.round(put, { m: it.m, d: it.d });
      [[2, 17], [5, 17]].forEach(([x, y]) => put(x, y, '#9c5a1a'));
      [[2, 19], [3, 20], [4, 20], [5, 19]].forEach(([x, y]) => put(x, y, '#9c5a1a'));
    },

    // あたま
    bandana(put, it) {
      range(4, 19).forEach(x => { put(x, 5, it.m); put(x, 6, it.m); if (x % 3 === 0) put(x, 5, it.d); });
      [[20, 6], [21, 5], [21, 7], [22, 6], [22, 4], [22, 8]].forEach(([x, y]) => put(x, y, it.m));
    },
    wizard(put, it) {
      const rows = { 4: [6, 17], 3: [7, 16], 2: [8, 15], 1: [9, 14], 0: [10, 13], '-1': [11, 13], '-2': [12, 13], '-3': [13, 14], '-4': [14, 15], '-5': [15, 15] };
      for (const y in rows) range(rows[y][0], rows[y][1]).forEach(x => put(x, +y, +y === 3 ? it.g : it.m));
      range(3, 20).forEach(x => put(x, 5, it.d));
    },
    helmet(put, it) {
      const rows = { 0: [9, 14], 1: [7, 16], 2: [6, 17], 3: [5, 18], 4: [4, 19] };
      for (const y in rows) range(rows[y][0], rows[y][1]).forEach(x => put(x, +y, it.m));
      range(4, 19).forEach(x => put(x, 5, it.d));
      [[4, 6], [4, 7], [19, 6], [19, 7], [11, 6], [12, 6], [11, 7], [12, 7]].forEach(([x, y]) => put(x, y, it.d));
      [[8, 1], [7, 2], [6, 3]].forEach(([x, y]) => put(x, y, '#ffffff'));
    },
    horned(put, it) {
      [[3, 4], [2, 3], [1, 2], [1, 1], [1, 0], [2, -1]].forEach(([x, y]) => { put(x, y, '#f3ead2'); put(mx(x), y, '#f3ead2'); });
      SHAPES.helmet(put, it);
    },
    catears(put, it) {
      const ear = [[5, 2], [6, 2], [7, 2], [8, 2], [5, 1], [6, 1], [7, 1], [5, 0], [6, 0], [5, -1]];
      ear.forEach(([x, y]) => { put(x, y, it.m); put(mx(x), y, it.m); });
      [[6, 2], [7, 2], [6, 1]].forEach(([x, y]) => { put(x, y, it.p); put(mx(x), y, it.p); });
    },
    flowers(put, it) {
      range(4, 19).forEach(x => put(x, 4, it.d));
      const cols = [it.m, '#ffe14d', '#ffffff', it.m];
      [5, 9, 14, 18].forEach((x, i) => {
        [[x, 2], [x - 1, 3], [x + 1, 3], [x, 4]].forEach(([a, b]) => put(a, b, cols[i]));
        put(x, 3, i === 1 ? '#ff9a3d' : '#ffe14d');
      });
    },
    ribbon(put, it) {
      const L = { '-2': [7, 9], '-1': [6, 10], 0: [6, 10], 1: [7, 9] };
      for (const y in L) range(L[y][0], L[y][1]).forEach(x => { put(x, +y, it.m); put(mx(x), +y, it.m); });
      [[11, -1], [12, -1], [11, 0], [12, 0], [11, 1], [12, 1]].forEach(([x, y]) => put(x, y, it.d));
      [[9, 2], [14, 2], [8, 0], [15, 0]].forEach(([x, y]) => put(x, y, it.d));
    },
    beret(put, it) {
      const rows = { 1: [8, 15], 2: [6, 17], 3: [5, 18], 4: [4, 19] };
      for (const y in rows) range(rows[y][0], rows[y][1]).forEach(x => put(x, +y, it.m));
      range(4, 19).forEach(x => put(x, 5, it.d));
      [[17, 2], [18, 1], [18, 0], [19, 0], [19, -1], [20, -1], [20, -2], [21, -2], [21, -3], [22, -4]].forEach(([x, y]) => put(x, y, it.p));
    },
    crown(put, it) {
      range(7, 16).forEach(x => { put(x, 2, it.m); put(x, 1, it.m); });
      [7, 8, 11, 12, 15, 16].forEach(x => put(x, 0, it.m));
      [7, 11, 12, 16].forEach(x => put(x, -1, it.m));
      put(9, 1, '#e8344b'); put(14, 1, '#e8344b'); put(11, 1, '#3a8bff'); put(12, 1, '#3a8bff');
      put(11, -2, '#ffffff');
    },
    halo(put, it) {
      range(8, 15).forEach(x => { put(x, -3, it.m); put(x, -1, it.m); });
      put(7, -2, it.m); put(16, -2, it.m);
    },

    // マント(からだのうしろ)
    plain: capeShape, dots: capeShape, stripe: capeShape, stars: capeShape, flame: capeShape, rainbow: capeShape, legend: capeShape,
    wings(put, it) { wings(put, it.m, it.d); },
  };

  // 装備ごとの「光る場所」
  const ANCHOR = { weapon: [19.5, 9], shield: [3.5, 17.5], head: [11.5, 1], cape: [11.5, 21] };

  let uid = 0;

  function toRects(grid) {
    const rows = new Map();
    for (const [k, c] of grid) {
      const [x, y] = k.split(',').map(Number);
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push([x, c]);
    }
    let out = '';
    for (const [y, list] of rows) {
      list.sort((a, b) => a[0] - b[0]);
      let i = 0;
      while (i < list.length) {
        let j = i;
        while (j + 1 < list.length && list[j + 1][0] === list[j][0] + 1 && list[j + 1][1] === list[i][1]) j++;
        out += `<rect x="${list[i][0]}" y="${y}" width="${j - i + 1}" height="1" fill="${list[i][1]}"/>`;
        i = j + 1;
      }
    }
    return out;
  }

  function glowCircle(id, cx, cy, r, color) {
    return {
      def: `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity=".9"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
      el: `<circle class="glow" cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`,
    };
  }

  function sparkles(cx, cy, n) {
    let s = '';
    const pos = [[-4, -3], [4, 2], [3, -5], [-3, 4]];
    for (let i = 0; i < n; i++) {
      const x = cx + pos[i][0], y = cy + pos[i][1];
      s += `<path class="spk" style="animation-delay:${i * 0.4}s" d="M${x} ${y - 1.4}L${x + 0.4} ${y - 0.4}L${x + 1.4} ${y}L${x + 0.4} ${y + 0.4}L${x} ${y + 1.4}L${x - 0.4} ${y + 0.4}L${x - 1.4} ${y}L${x - 0.4} ${y - 0.4}Z" fill="#fffbe0"/>`;
    }
    return s;
  }

  /**
   * 勇者の SVG
   * o = { gender: 'boy'|'girl', level, equip: {weapon, shield, head, cape}, stars: {id: 1..3} }
   */
  function heroSvg(o) {
    const cl = classFor(o.level || 1);
    const pal = palette(o.gender, cl);
    const grid = new Map();
    const put = (x, y, c) => { if (c && x >= 0 && x < W && y >= TOP && y < TOP + H) grid.set(x + ',' + y, c); };
    const eq = o.equip || {};
    const stars = o.stars || {};
    const get = slot => eq[slot] && window.ITEMS.byId[eq[slot]];
    const id = 'hs' + (++uid);
    let defs = '', back = '', front = '';

    if (cl.aura) {
      const g = glowCircle(id + 'a', 12, 13, 14, cl.aura);
      defs += g.def; back += g.el;
    }
    if (cl.wings) wings(put, '#fff6d6', '#e0b23a');

    const cape = get('cape');
    if (cape) SHAPES[cape.shape](put, cape);

    BASE[o.gender === 'girl' ? 'girl' : 'boy'].forEach((row, i) => {
      const y = i;
      [...row].forEach((ch, x) => { if (ch !== '.') put(x, y, pal[ch]); });
    });

    // クラスのかざり
    const sym = (x, y, c) => { put(x, y, c); put(mx(x), y, c); };
    if (cl.scarf) {
      range(6, 11).forEach(x => sym(x, 14, cl.scarf));
      put(16, 15, cl.scarf); put(16, 16, cl.scarf);
    }
    if (cl.armor) {
      [[3, 14], [4, 14], [5, 14], [3, 15], [4, 15]].forEach(([x, y]) => sym(x, y, cl.armor));
      sym(2, 15, '#3b2a2a'); sym(3, 13, '#3b2a2a'); sym(4, 13, '#3b2a2a');
      sym(11, 16, cl.emblem); sym(11, 17, cl.emblem);
      sym(10, 15, cl.armor); sym(11, 15, cl.armor);
    }

    const head = get('head'), shield = get('shield'), weapon = get('weapon');
    if (head) SHAPES[head.shape](put, head);
    if (shield) SHAPES[shield.shape](put, shield);
    if (weapon) {
      SHAPES[weapon.shape](put, weapon);
      put(18, 19, pal.s); put(19, 19, pal.s); // にぎる手
    }

    for (const slot of ['weapon', 'shield', 'head', 'cape']) {
      const it = get(slot);
      if (!it) continue;
      const [ax, ay] = ANCHOR[slot];
      if (it.glow) {
        const g = glowCircle(id + slot, ax, ay, slot === 'cape' ? 9 : 6, it.glow);
        defs += g.def; back += g.el;
      }
      const st = stars[it.id] || 1;
      if (st >= 2) front += sparkles(ax, ay, st === 2 ? 2 : 4);
    }

    return `<svg viewBox="0 ${TOP} ${W} ${H}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">` +
      `<defs>${defs}</defs><g shape-rendering="auto">${back}</g>${toRects(grid)}<g shape-rendering="auto">${front}</g></svg>`;
  }

  /** アイテム単体の SVG(ずかん・そうび用)。sil=true でシルエット */
  function itemSvg(it, sil) {
    const grid = new Map();
    const put = (x, y, c) => grid.set(x + ',' + y, sil ? '#cfc6b4' : c);
    SHAPES[it.shape](put, it);
    let x0 = 99, y0 = 99, x1 = -99, y1 = -99;
    for (const k of grid.keys()) {
      const [x, y] = k.split(',').map(Number);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    const s = Math.max(x1 - x0 + 1, y1 - y0 + 1) + 2;
    const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2;
    return `<svg viewBox="${cx - s / 2} ${cy - s / 2} ${s} ${s}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">${toRects(grid)}</svg>`;
  }

  /** たからばこの SVG */
  function chestSvg(open) {
    const grid = new Map();
    const put = (x, y, c) => grid.set(x + ',' + y, c);
    const K = '#3b2a2a', B = '#b5722e', D = '#7d4a1c', G = '#ffd34d';
    for (let x = 1; x <= 14; x++) for (let y = 7; y <= 13; y++) put(x, y, x === 1 || x === 14 || y === 13 ? K : (y === 9 ? G : B));
    if (open) {
      for (let x = 1; x <= 14; x++) for (let y = 1; y <= 4; y++) put(x, y, x === 1 || x === 14 || y === 1 ? K : D);
      for (let x = 2; x <= 13; x++) put(x, 6, '#fff3a0');
      for (let x = 2; x <= 13; x++) put(x, 5, '#3b2a2a');
    } else {
      for (let x = 1; x <= 14; x++) for (let y = 3; y <= 7; y++) put(x, y, x === 1 || x === 14 || y === 3 ? K : (y === 7 ? G : B));
      [[7, 7], [8, 7], [7, 8], [8, 8]].forEach(([x, y]) => put(x, y, K));
      [[7, 9], [8, 9]].forEach(([x, y]) => put(x, y, D));
    }
    return `<svg viewBox="0 0 16 15" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">${toRects(grid)}</svg>`;
  }

  window.HERO = { svg: heroSvg, itemSvg, chestSvg, classes: CLASSES, classFor, classIndex, _base: BASE };
})();
