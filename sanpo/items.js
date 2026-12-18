// さんぽクエスト 装備アイテム(着せかえ専用)
// name / desc の「漢字{よみ}」はふりがなになる。
// rarity: 1 ふつう / 2 レア / 3 すごくレア。minLv 以上のレベルでないと たからばこから出ない。
// shape と色(m: メイン、d: かげ、g: かざり、p: もよう)で hero.js が絵を描く。
(function () {
  'use strict';
  const ITEMS = [
    // ---- 武器 ----
    { id: 'w1', slot: 'weapon', name: '木{き}のぼう', rarity: 1, minLv: 1, shape: 'stick', m: '#b48552', d: '#7a5432',
      desc: '森{もり}でひろった、じょうぶな木{き}のぼう。冒険{ぼうけん}のはじまりに。' },
    { id: 'w2', slot: 'weapon', name: 'てつの剣{けん}', rarity: 1, minLv: 1, shape: 'sword', m: '#e3e8f0', d: '#9aa5b5', g: '#8a6a3a',
      desc: 'かじやさんが作{つく}った、まっすぐな剣{けん}。' },
    { id: 'w3', slot: 'weapon', name: '銅{どう}の剣{けん}', rarity: 1, minLv: 1, shape: 'sword', m: '#eaa864', d: '#b06d2c', g: '#6b4a2b',
      desc: '赤{あか}っぽく光{ひか}る、銅{どう}でできた剣{けん}。' },
    { id: 'w4', slot: 'weapon', name: 'まほうのつえ', rarity: 1, minLv: 1, shape: 'staff', m: '#b07cff', d: '#6c45b8',
      desc: '先{さき}の玉{たま}が、ふしぎな色{いろ}にかがやく。' },
    { id: 'w5', slot: 'weapon', name: '森{もり}のゆみ', rarity: 1, minLv: 1, shape: 'bow', m: '#8bc34a', d: '#4f7d2a',
      desc: 'しなやかな枝{えだ}で作{つく}ったゆみ。' },
    { id: 'w6', slot: 'weapon', name: '力{ちから}のおの', rarity: 2, minLv: 5, shape: 'axe', m: '#d3dae4', d: '#7d8899',
      desc: 'ずっしり重{おも}い。持{も}つと力{ちから}がわいてくる気{き}がする。' },
    { id: 'w7', slot: 'weapon', name: 'ぴこぴこハンマー', rarity: 2, minLv: 1, shape: 'hammer', m: '#ff7eb6', d: '#ffd34d',
      desc: 'たたくと「ぴこっ」と音{おと}がする、ゆかいなハンマー。' },
    { id: 'w8', slot: 'weapon', name: '星{ほし}のステッキ', rarity: 2, minLv: 10, shape: 'wand', m: '#ffffff', d: '#ff9fd0', g: '#ffe14d',
      desc: 'ふると、星{ほし}のかけらがきらきらこぼれる。' },
    { id: 'w9', slot: 'weapon', name: '炎{ほのお}の剣{けん}', rarity: 3, minLv: 20, shape: 'sword', m: '#ffb347', d: '#ff5a36', g: '#ffd34d', glow: '#ff8a3d',
      desc: '刃{は}がほのおのように赤{あか}くもえている。' },
    { id: 'w10', slot: 'weapon', name: '光{ひかり}の剣{けん}', rarity: 3, minLv: 35, shape: 'sword', m: '#ffffff', d: '#ffe58a', g: '#7fd3ff', glow: '#fff3a0',
      desc: '伝説{でんせつ}にうたわれる、光{ひかり}かがやく剣{けん}。' },

    // ---- たて ----
    { id: 's1', slot: 'shield', name: '木{き}のたて', rarity: 1, minLv: 1, shape: 'round', m: '#c08a55', d: '#7a5432', g: '#d9d2c5',
      desc: '木{き}の板{いた}を丸{まる}く組{く}み合{あ}わせたたて。' },
    { id: 's2', slot: 'shield', name: 'なべのふた', rarity: 1, minLv: 1, shape: 'potlid', m: '#d7dde6', d: '#8e98a8', g: '#3b2a2a',
      desc: '台所{だいどころ}からこっそり持{も}ってきた…?' },
    { id: 's3', slot: 'shield', name: 'てつのたて', rarity: 1, minLv: 1, shape: 'kite', m: '#cfd6e0', d: '#6f7a8c', g: '#4f8fd1',
      desc: 'がんじょうな鉄{てつ}のたて。' },
    { id: 's4', slot: 'shield', name: '大{おお}きな葉{は}っぱ', rarity: 1, minLv: 1, shape: 'leaf', m: '#79c35b', d: '#3f7d40',
      desc: 'たてにもなるし、雨{あめ}の日{ひ}のかさにもなる。' },
    { id: 's5', slot: 'shield', name: 'かめのこうら', rarity: 1, minLv: 1, shape: 'shell', m: '#9cc65f', d: '#55803a',
      desc: 'とてもかたい。森{もり}のかめさんにもらった。' },
    { id: 's6', slot: 'shield', name: 'うさぎのたて', rarity: 2, minLv: 1, shape: 'rabbit', m: '#ffc2d6', d: '#e58aa8',
      desc: 'かわいいけれど、ちゃんとまもってくれる。' },
    { id: 's7', slot: 'shield', name: '鏡{かがみ}のたて', rarity: 2, minLv: 5, shape: 'mirror', m: '#bfe7ff', d: '#6aa9d6',
      desc: 'ぴかぴかで、自分{じぶん}の顔{かお}がうつる。' },
    { id: 's8', slot: 'shield', name: 'ドラゴンのたて', rarity: 2, minLv: 10, shape: 'kite', m: '#e0483e', d: '#9c2a24', g: '#ffd34d',
      desc: 'ドラゴンのもようがきざまれている。' },
    { id: 's9', slot: 'shield', name: '星{ほし}のたて', rarity: 3, minLv: 15, shape: 'starkite', m: '#3a5fcd', d: '#223b85', g: '#ffe14d', glow: '#9fc2ff',
      desc: '夜空{よぞら}の星{ほし}の力{ちから}がこめられている。' },
    { id: 's10', slot: 'shield', name: '太陽{たいよう}のたて', rarity: 3, minLv: 30, shape: 'sun', m: '#ffd34d', d: '#e89a1c', g: '#ff7a3d', glow: '#ffe58a',
      desc: 'あたたかい光{ひかり}で、まわりを明{あか}るくてらす。' },

    // ---- あたま ----
    { id: 'h1', slot: 'head', name: 'ぬののバンダナ', rarity: 1, minLv: 1, shape: 'bandana', m: '#e8574b', d: '#ffffff',
      desc: 'きゅっとむすぶと、気合{きあい}が入{はい}る。' },
    { id: 'h2', slot: 'head', name: 'とんがりぼうし', rarity: 1, minLv: 1, shape: 'wizard', m: '#5b4bb7', d: '#3b2f85', g: '#ffd34d',
      desc: 'まほうつかいみたいになれる。' },
    { id: 'h3', slot: 'head', name: 'てつのかぶと', rarity: 1, minLv: 1, shape: 'helmet', m: '#cfd6e0', d: '#7d8899',
      desc: '頭{あたま}をしっかりまもってくれる。' },
    { id: 'h4', slot: 'head', name: 'ねこみみ', rarity: 1, minLv: 1, shape: 'catears', m: '#f2a65a', p: '#ffc2c2',
      desc: 'つけると、耳{みみ}がよくなった気{き}がする。にゃん。' },
    { id: 'h5', slot: 'head', name: '花{はな}のかんむり', rarity: 1, minLv: 1, shape: 'flowers', m: '#ff9fd0', d: '#5aa55a',
      desc: '野原{のはら}の花{はな}をあんで作{つく}った。いいにおい。' },
    { id: 'h6', slot: 'head', name: '大{おお}きなリボン', rarity: 2, minLv: 1, shape: 'ribbon', m: '#ff5a7a', d: '#c22e52',
      desc: '遠{とお}くからでもよく目立{めだ}つ。' },
    { id: 'h7', slot: 'head', name: 'つののかぶと', rarity: 2, minLv: 5, shape: 'horned', m: '#b9c2cf', d: '#6f7a8c',
      desc: '強{つよ}そうな2本{ほん}のつのがついている。' },
    { id: 'h8', slot: 'head', name: 'はねぼうし', rarity: 2, minLv: 10, shape: 'beret', m: '#2f7d5b', d: '#1e5a40', p: '#ffffff',
      desc: '旅人{たびびと}に人気{にんき}の、白{しろ}いはねがついたぼうし。' },
    { id: 'h9', slot: 'head', name: '王冠{おうかん}', rarity: 3, minLv: 20, shape: 'crown', m: '#ffd34d', glow: '#ffe58a',
      desc: '王{おう}さまからもらった、ほうせきつきの王冠{おうかん}。' },
    { id: 'h10', slot: 'head', name: '天使{てんし}のわ', rarity: 3, minLv: 35, shape: 'halo', m: '#fff3a0', glow: '#fff6c8',
      desc: '頭{あたま}の上{うえ}にうかぶ、ふしぎな光{ひかり}のわ。' },

    // ---- マント ----
    { id: 'c1', slot: 'cape', name: '赤{あか}いマント', rarity: 1, minLv: 1, shape: 'plain', m: '#d9473b', d: '#9c2a24',
      desc: '勇者{ゆうしゃ}といえば、やっぱり赤{あか}いマント。' },
    { id: 'c2', slot: 'cape', name: '青{あお}いマント', rarity: 1, minLv: 1, shape: 'plain', m: '#3a7bd5', d: '#24539c',
      desc: '空{そら}の色{いろ}をしたマント。' },
    { id: 'c3', slot: 'cape', name: 'みどりのマント', rarity: 1, minLv: 1, shape: 'plain', m: '#4caf50', d: '#2e7d32',
      desc: '森{もり}の中{なか}だと、見{み}つかりにくい。' },
    { id: 'c4', slot: 'cape', name: '水玉{みずたま}マント', rarity: 1, minLv: 1, shape: 'dots', m: '#ff8fb8', d: '#d65a8a', p: '#ffffff',
      desc: 'ころころした水玉{みずたま}もようがかわいい。' },
    { id: 'c5', slot: 'cape', name: 'しましまマント', rarity: 1, minLv: 1, shape: 'stripe', m: '#ffd34d', d: '#c9962a', p: '#ff7a3d',
      desc: '元気{げんき}が出{で}る、しましまもよう。' },
    { id: 'c6', slot: 'cape', name: '星空{ほしぞら}マント', rarity: 2, minLv: 1, shape: 'stars', m: '#24306b', d: '#141c45', p: '#fff59d',
      desc: '夜空{よぞら}を切{き}りとったようなマント。' },
    { id: 'c7', slot: 'cape', name: 'ほのおマント', rarity: 2, minLv: 5, shape: 'flame', m: '#d9473b', d: '#9c2a24', p: '#ff9a3d', g: '#ffe14d',
      desc: 'すそがめらめらもえているように見{み}える。' },
    { id: 'c8', slot: 'cape', name: 'にじいろマント', rarity: 2, minLv: 10, shape: 'rainbow', m: '#ff5a5a', d: '#9b6bff',
      desc: '雨上{あめあ}がりのにじで作{つく}ったマント。' },
    { id: 'c9', slot: 'cape', name: 'つばさマント', rarity: 3, minLv: 20, shape: 'wings', m: '#ffffff', d: '#9ccbf0', glow: '#d6ecff',
      desc: '本当{ほんとう}にとべそうな、白{しろ}いつばさ。' },
    { id: 'c10', slot: 'cape', name: '伝説{でんせつ}のマント', rarity: 3, minLv: 40, shape: 'legend', m: '#f2c94c', d: '#c9962a', p: '#fffbe6', glow: '#ffe58a',
      desc: 'むかしの伝説{でんせつ}の勇者{ゆうしゃ}が身{み}につけていたという。' },
  ];

  const SLOTS = [
    { id: 'weapon', name: '武器{ぶき}', icon: '⚔️' },
    { id: 'shield', name: 'たて', icon: '🛡️' },
    { id: 'head', name: 'あたま', icon: '👑' },
    { id: 'cape', name: 'マント', icon: '🧣' },
  ];
  const RARITY = { 1: 'ふつう', 2: 'レア', 3: 'すごくレア' };

  const BY_ID = {};
  for (const it of ITEMS) BY_ID[it.id] = it;

  window.ITEMS = { list: ITEMS, byId: BY_ID, slots: SLOTS, rarity: RARITY };
})();
