// さんぽクエスト 本体
(function () {
  'use strict';

  // ================= 決めごと(仮の数字はここで調整) =================
  const CELL = 25;            // マスの大きさ(m)
  const REVEAL = 30;          // きりが晴れる半径(m)
  const CELL_XP = 10;         // 新しいマス1つの経験値・たからゲージ
  const TREASURE = 800;       // たからゲージがいくつで たからばこ1個
  const MAX_LV = 50;
  const ACC_MAX = 40;         // これより誤差が大きい位置は使わない(m)
  const MIN_MOVE = 5;         // これより小さい動きは「ゆれ」(m)
  const MAX_SPEED = 10 / 3.6; // これより速いと のりもの(m/秒)
  const GAP_SEC = 30;         // これ以上 位置がとだえたら、つながない
  const STOP_MS = 3000;       // 動かずにこの時間たつと「とまってモード」
  const PATH_KEEP = 100;      // 道の線をのこす おさんぽの回数
  const RARITY_RATE = [[3, 0.05], [2, 0.25], [1, 0.70]];

  // ================= 小さな道具 =================
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const R = s => String(s).replace(/([一-鿿々]+)\{([^}]+)\}/g, '<ruby>$1<rt>$2</rt></ruby>');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Math.floor(n).toLocaleString('ja-JP');
  const km = m => (m / 1000).toFixed(2) + 'km';
  const pad2 = n => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const IT = window.ITEMS;
  const HERO = window.HERO;

  // ================= 保存 =================
  const KEY = 'sanpo-v1';
  const fresh = () => ({
    v: 1, hero: null, xp: 0, gauge: 0, pending: [],
    items: {}, equip: { weapon: null, shield: null, head: null, cape: null },
    settings: { height: 135, home: null, homeR: 200, sound: true },
    totals: { steps: 0, dist: 0, walks: 0 }, days: {}, log: [], walk: null, lastPos: null,
  });
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  if (!S || S.v !== 1) S = fresh();
  S = Object.assign(fresh(), S);
  let saveTimer = null;
  function save(now) {
    clearTimeout(saveTimer);
    const run = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('保存{ほぞん}できませんでした'); } };
    if (now) run(); else saveTimer = setTimeout(run, 1500);
  }
  window.addEventListener('pagehide', () => save(true));

  // ---- IndexedDB(晴れたマスと 道の線) ----
  const DB = {
    db: null,
    open() {
      return new Promise(res => {
        if (!window.indexedDB) return res(null);
        const rq = indexedDB.open('sanpo', 1);
        rq.onupgradeneeded = () => { const d = rq.result; d.createObjectStore('cells'); d.createObjectStore('paths'); };
        rq.onsuccess = () => { DB.db = rq.result; res(DB.db); };
        rq.onerror = () => res(null);
      });
    },
    tx(store, mode, fn) {
      return new Promise(res => {
        if (!DB.db) return res(null);
        const t = DB.db.transaction(store, mode);
        const st = t.objectStore(store);
        let out = null;
        const r = fn(st);
        if (r) r.onsuccess = () => { out = r.result; };
        t.oncomplete = () => res(out);
        t.onerror = t.onabort = () => res(null);
      });
    },
    putCells(keys) { return DB.tx('cells', 'readwrite', st => { keys.forEach(k => st.put(1, k)); }); },
    delCells(keys) { return DB.tx('cells', 'readwrite', st => { keys.forEach(k => st.delete(k)); }); },
    allCells() { return DB.tx('cells', 'readonly', st => st.getAllKeys()); },
    putPath(id, segs) { return DB.tx('paths', 'readwrite', st => { st.put(segs, id); }); },
    getPath(id) { return DB.tx('paths', 'readonly', st => st.get(id)); },
    delPath(id) { return DB.tx('paths', 'readwrite', st => { st.delete(id); }); },
    allPaths() {
      return new Promise(res => {
        if (!DB.db) return res({});
        const out = {};
        const t = DB.db.transaction('paths', 'readonly');
        t.objectStore('paths').openCursor().onsuccess = e => {
          const c = e.target.result;
          if (c) { out[c.key] = c.value; c.continue(); }
        };
        t.oncomplete = () => res(out);
        t.onerror = () => res(out);
      });
    },
    clear() { return Promise.all([DB.tx('cells', 'readwrite', st => st.clear()), DB.tx('paths', 'readwrite', st => st.clear())]); },
  };

  // ================= レベル =================
  const xpAt = L => 1000 * (L - 1) + 100 * (L - 1) * (L - 2); // そのレベルになるのに必要な合計
  function levelOf(xp) { let L = 1; while (L < MAX_LV && xp >= xpAt(L + 1)) L++; return L; }
  const level = () => levelOf(S.xp);
  function xpProgress() {
    const L = level();
    if (L >= MAX_LV) return { L, rest: 0, ratio: 1 };
    const a = xpAt(L), b = xpAt(L + 1);
    return { L, rest: b - S.xp, ratio: (S.xp - a) / (b - a) };
  }
  const stars = () => { const s = {}; for (const id in S.items) s[id] = S.items[id]; return s; };
  const heroSvg = (lv = level()) => HERO.svg({ gender: S.hero ? S.hero.gender : 'boy', level: lv, equip: S.equip, stars: stars() });

  // ================= 位置とマス =================
  const RAD = Math.PI / 180;
  function dist(a, b) {
    const dLat = (b.lat - a.lat) * RAD, dLng = (b.lng - a.lng) * RAD;
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
    return 6371000 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  }
  const inHome = p => !!S.settings.home && dist(p, S.settings.home) <= S.settings.homeR;
  const DLAT = CELL / 111320;
  const rowOf = lat => Math.floor(lat / DLAT);
  const dlngOf = r => CELL / (111320 * Math.cos((r + 0.5) * DLAT * RAD));
  const cellCenter = (r, c) => ({ lat: (r + 0.5) * DLAT, lng: (c + 0.5) * dlngOf(r) });

  const cells = new Map(); // r -> Set(c)
  let cellCount = 0;
  const hasCell = (r, c) => cells.has(r) && cells.get(r).has(c);
  function addCell(r, c) {
    if (!cells.has(r)) cells.set(r, new Set());
    cells.get(r).add(c); cellCount++;
  }
  let cellBuf = [];
  let cellFlushT = null;
  function revealAround(p) {
    let n = 0;
    const dr = REVEAL / 111320;
    const rl = REVEAL / (111320 * Math.cos(p.lat * RAD));
    for (let r = rowOf(p.lat - dr); r <= rowOf(p.lat + dr); r++) {
      const dl = dlngOf(r);
      for (let c = Math.floor((p.lng - rl) / dl); c <= Math.floor((p.lng + rl) / dl); c++) {
        if (hasCell(r, c)) continue;
        const cc = cellCenter(r, c);
        if (dist(p, cc) > REVEAL || inHome(cc)) continue;
        addCell(r, c); cellBuf.push(r + '_' + c); n++;
      }
    }
    if (n) {
      clearTimeout(cellFlushT);
      cellFlushT = setTimeout(flushCells, 2000);
    }
    return n;
  }
  function flushCells() { if (!cellBuf.length) return; const b = cellBuf; cellBuf = []; DB.putCells(b); }
  async function loadCells() {
    const keys = await DB.allCells() || [];
    for (const k of keys) { const [r, c] = k.split('_').map(Number); if (!hasCell(r, c)) addCell(r, c); }
  }
  const pitches = () => Math.round(cellCount * CELL * CELL / 7140 * 10) / 10; // サッカーコート(105×68m)何まいぶん

  // ================= 音 =================
  let ac = null;
  function tone(f, t0, dur, type = 'square', vol = 0.08) {
    if (!S.settings.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = f;
      const t = ac.currentTime + t0;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* 音なしで続ける */ }
  }
  const SFX = {
    tap: () => tone(880, 0, 0.06, 'sine', 0.05),
    find: () => { tone(988, 0, 0.1); tone(1319, 0.1, 0.2); },
    open: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.18)),
    rare: () => [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, i * 0.07, 0.25, 'triangle', 0.1)),
    level: () => [[523, 0], [523, 0.12], [523, 0.24], [784, 0.38]].forEach(([f, t]) => tone(f, t, t > 0.3 ? 0.45 : 0.1)),
    cls: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.1, i === 5 ? 0.6 : 0.15, 'triangle', 0.1)),
    equip: () => { tone(660, 0, 0.06); tone(990, 0.06, 0.1); },
    ping: () => tone(1175, 0, 0.12, 'sine', 0.07),
  };

  // ================= 画面のきりかえ =================
  let cur = null;
  const history = [];
  function show(id, opts = {}) {
    if (cur && !opts.noPush && cur !== id) history.push(cur);
    $$('.screen').forEach(s => s.classList.toggle('on', s.id === 's-' + id));
    cur = id;
    const f = RENDER[id];
    if (f) f(opts);
  }
  function back() {
    const prev = history.pop() || 'home';
    show(prev, { noPush: true });
  }
  $$('[data-back]').forEach(b => b.addEventListener('click', () => { SFX.tap(); back(); }));
  $$('[data-r]').forEach(el => { el.innerHTML = R(el.dataset.r); });

  // ---- モーダル・トースト ----
  let modalOpen = false, modalRes = null;
  function modal(html, buttons) {
    if (modalRes) close();
    return new Promise(res => {
      const box = $('#mbox');
      box.innerHTML = html + '<div class="mbtns"></div>';
      const wrap = box.querySelector('.mbtns');
      buttons.forEach(b => {
        const el = document.createElement('button');
        el.className = 'btn ' + (b.cls || '');
        el.innerHTML = R(b.label);
        el.onclick = () => { SFX.tap(); close(b.value); };
        wrap.appendChild(el);
      });
      modalRes = res;
      $('#modal').classList.add('on');
      modalOpen = true;
    });
  }
  function close(value) {
    $('#modal').classList.remove('on'); modalOpen = false;
    const r = modalRes; modalRes = null;
    if (r) r(value);
    setTimeout(pumpEvents, 300);
  }
  let toastT = null;
  function toast(msg) {
    const t = $('#toast');
    t.innerHTML = R(msg); t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
  }

  // ================= 地図 =================
  const mapEl = $('#mapEl');
  let map = null, fog = null, heroMk = null, followOn = true;
  let todayLines = [], chestLayer = null, extraLayer = null, pickMk = null;

  const FogLayer = L.Layer.extend({
    onAdd(m) {
      this._m = m;
      const pane = m.getPane('fog') || m.createPane('fog');
      pane.style.zIndex = 350; pane.style.pointerEvents = 'none';
      this._c = L.DomUtil.create('canvas', '', pane);
      this._c.style.position = 'absolute';
      this._pat = null;
      m.on('moveend zoomend resize viewreset', this.redraw, this);
      this.redraw();
    },
    onRemove(m) { L.DomUtil.remove(this._c); m.off('moveend zoomend resize viewreset', this.redraw, this); },
    pattern(ctx) {
      if (this._pat) return this._pat;
      const t = document.createElement('canvas');
      t.width = t.height = 256;
      const g = t.getContext('2d');
      g.fillStyle = '#e4e9f2'; g.fillRect(0, 0, 256, 256);
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 40; i++) {
        const x = rnd() * 256, y = rnd() * 256, r = 20 + rnd() * 50;
        for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) {
          const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = gr; g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fill();
        }
      }
      this._pat = ctx.createPattern(t, 'repeat');
      return this._pat;
    },
    redraw() {
      const m = this._m; if (!m) return;
      const size = m.getSize(), padF = 0.5;
      const min = size.multiplyBy(-padF).round();
      const tot = size.multiplyBy(1 + padF * 2).round();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const c = this._c;
      c.width = tot.x * dpr; c.height = tot.y * dpr;
      c.style.width = tot.x + 'px'; c.style.height = tot.y + 'px';
      const lp = m.containerPointToLayerPoint(min);
      L.DomUtil.setPosition(c, lp);
      const ctx = c.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // きり(地図といっしょに動くもよう)
      const world = lp.add(m.getPixelOrigin());
      const ox = ((world.x % 256) + 256) % 256, oy = ((world.y % 256) + 256) % 256;
      ctx.save(); ctx.translate(-ox, -oy);
      ctx.globalAlpha = 0.93; ctx.fillStyle = this.pattern(ctx); ctx.fillRect(0, 0, tot.x + 256, tot.y + 256);
      ctx.restore();
      if (!cellCount) return;
      // 晴れたマスをくりぬく
      const b = m.getBounds().pad(padF);
      const rmin = rowOf(b.getSouth()), rmax = rowOf(b.getNorth());
      const center = m.getCenter();
      const p0 = m.latLngToContainerPoint(center), p1 = m.latLngToContainerPoint([center.lat + DLAT, center.lng]);
      const cellPx = Math.abs(p1.y - p0.y);
      if (cellPx < 0.8) return;
      ctx.globalCompositeOperation = 'destination-out';
      const pass = (rad, alpha) => {
        ctx.globalAlpha = alpha; ctx.beginPath();
        for (let r = rmin; r <= rmax; r++) {
          const set = cells.get(r); if (!set) continue;
          const dl = dlngOf(r);
          const cmin = Math.floor(b.getWest() / dl), cmax = Math.floor(b.getEast() / dl);
          for (const cc of set) {
            if (cc < cmin || cc > cmax) continue;
            const ce = cellCenter(r, cc);
            const pt = m.latLngToContainerPoint([ce.lat, ce.lng]);
            const x = pt.x - min.x, y = pt.y - min.y;
            ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, Math.PI * 2);
          }
        }
        ctx.fill();
      };
      pass(cellPx * 1.05, 0.45);
      pass(cellPx * 0.78, 1);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    },
  });

  function ensureMap() {
    if (map) return;
    map = L.map(mapEl, { zoomControl: false, zoomAnimation: false, minZoom: 12, maxZoom: 19, attributionControl: true });
    map.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(map);
    fog = new FogLayer().addTo(map);
    chestLayer = L.layerGroup().addTo(map);
    extraLayer = L.layerGroup().addTo(map);
    map.on('dragstart', () => { followOn = false; });
    map.on('click', e => { if (cur === 'pick') pickAt(e.latlng); });
    const start = S.lastPos || { lat: 35.681, lng: 139.767 };
    map.setView([start.lat, start.lng], 17);
  }
  function mountMap(slotId, opts = {}) {
    ensureMap();
    const slot = $('#' + slotId);
    slot.insertBefore(mapEl, slot.firstChild);
    map.setMinZoom(opts.minZoom || 12);
    if (opts.fog === false) { if (map.hasLayer(fog)) map.removeLayer(fog); } else if (!map.hasLayer(fog)) fog.addTo(map);
    extraLayer.clearLayers();
    todayLines.forEach(l => map.removeLayer(l)); todayLines = [];
    if (heroMk) { map.removeLayer(heroMk); heroMk = null; }
    if (pickMk) { map.removeLayer(pickMk); pickMk = null; }
    drawChests(opts.chests !== false);
    requestAnimationFrame(() => { map.invalidateSize(); fog && fog.redraw(); });
  }
  function drawChests(on) {
    chestLayer.clearLayers();
    if (!on) return;
    for (const t of S.pending) {
      if (t.lat == null) continue;
      L.marker([t.lat, t.lng], { icon: L.divIcon({ className: '', html: `<div class="chest-mk">${HERO.chestSvg(false)}</div>`, iconSize: [30, 28], iconAnchor: [15, 26] }), interactive: false }).addTo(chestLayer);
    }
  }
  function heroIcon(walking) {
    return L.divIcon({ className: '', html: `<div class="hero-mk ${walking ? 'walking' : ''}">${heroSvg()}</div>`, iconSize: [44, 58], iconAnchor: [22, 54] });
  }
  function lineStyle(latlngs) {
    return [
      L.polyline(latlngs, { color: '#ffffff', weight: 9, opacity: 0.9, interactive: false }),
      L.polyline(latlngs, { color: '#f2a516', weight: 5, opacity: 1, interactive: false }),
    ];
  }

  // ================= おさんぽ =================
  const Wk = { watch: null, last: null, lastMoveAt: 0, moving: false, vehicleAt: 0, gps: 'wait', secret: false, wake: null, tick: null, events: [] };
  const stride = () => S.settings.height * 0.45 / 100;

  async function startWalk(resume) {
    if (!navigator.geolocation) { await modal(`<h2>${R('位置情報{いちじょうほう}が使{つか}えません')}</h2>`, [{ label: 'とじる' }]); return; }
    if (!resume) {
      S.walk = { id: Date.now(), start: Date.now(), steps: 0, dist: 0, cells: 0, items: [], treasures: 0, segs: [] };
      save(true);
    }
    Wk.last = null; Wk.gps = 'wait'; Wk.lastMoveAt = 0; Wk.moving = false; Wk.vehicleAt = 0; followOn = true;
    show('walk');
    Wk.watch = navigator.geolocation.watchPosition(onPos, onPosErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    wakeOn();
    clearInterval(Wk.tick);
    Wk.tick = setInterval(walkTick, 500);
    toast('道路{どうろ}をわたるときは スマホを見{み}ないでね');
  }
  function onPos(pos) { feed(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, pos.timestamp || Date.now()); }
  function onPosErr(err) {
    Wk.gps = err.code === 1 ? 'denied' : 'weak';
    renderWalkBanner();
    if (err.code === 1) modal(`<h2>${R('位置情報{いちじょうほう}をオンにしてね')}</h2><p>${R('おうちの人{ひと}へ:設定{せってい}アプリ → プライバシーとセキュリティ → 位置情報{いちじょうほう}サービス → Safari(またはこのアプリ)を「使用中{しようちゅう}のみ許可{きょか}」にしてください。')}</p>`, [{ label: 'わかった' }]);
  }

  function feed(lat, lng, acc, t) {
    if (!S.walk) return;
    if (acc > ACC_MAX) { Wk.gps = 'weak'; renderWalkBanner(); return; }
    Wk.gps = 'ok';
    const p = { lat, lng, t };
    const secret = inHome(p);
    Wk.secret = secret;
    placeHero(p, secret);
    if (!Wk.last) {
      Wk.last = p;
      endSeg();
      if (!secret) { addPathPoint(p); gainCells(revealAround(p)); }
      renderWalk(); save();
      return;
    }
    const prev = Wk.last;
    const d = dist(prev, p), dt = (t - prev.t) / 1000;
    if (d < MIN_MOVE) return;
    if (dt > GAP_SEC && d > 50) { // しばらく とぎれていた
      Wk.last = p; endSeg();
      if (!secret) { addPathPoint(p); gainCells(revealAround(p)); }
      renderWalk(); save();
      return;
    }
    if (dt <= 0 || d / dt > MAX_SPEED) { Wk.vehicleAt = Date.now(); Wk.last = p; endSeg(); renderWalkBanner(); return; }

    Wk.last = p;
    Wk.lastMoveAt = Date.now();
    addDistance(d);
    let n = 0;
    const k = Math.max(1, Math.ceil(d / 10));
    for (let i = 1; i <= k; i++) {
      const q = { lat: prev.lat + (lat - prev.lat) * i / k, lng: prev.lng + (lng - prev.lng) * i / k };
      if (!inHome(q)) n += revealAround(q);
    }
    if (n) { gainCells(n); fog && fog.redraw(); }
    if (secret) endSeg(); else addPathPoint(p);
    renderWalk(); save();
  }

  function endSeg() {
    const segs = S.walk.segs;
    if (!segs.length || segs[segs.length - 1].length) segs.push([]);
  }
  function addPathPoint(p) {
    const segs = S.walk.segs;
    if (!segs.length) segs.push([]);
    const seg = segs[segs.length - 1];
    seg.push([Math.round(p.lat * 1e6) / 1e6, Math.round(p.lng * 1e6) / 1e6]);
    S.lastPos = { lat: p.lat, lng: p.lng };
    if (cur !== 'walk' || !map) return;
    if (todayLines.length < (segs.length) * 2) { const ls = lineStyle([]); ls.forEach(l => l.addTo(map)); todayLines.push(...ls); }
    const n = todayLines.length;
    todayLines[n - 2].addLatLng([p.lat, p.lng]); todayLines[n - 1].addLatLng([p.lat, p.lng]);
  }
  function drawTodayLines() {
    todayLines.forEach(l => map.removeLayer(l)); todayLines = [];
    for (const seg of (S.walk ? S.walk.segs : [])) {
      const ls = lineStyle(seg); ls.forEach(l => l.addTo(map)); todayLines.push(...ls);
    }
  }
  function placeHero(p, secret) {
    if (cur !== 'walk' || !map) return;
    if (secret) { if (heroMk) { map.removeLayer(heroMk); heroMk = null; } return; }
    if (!heroMk) heroMk = L.marker([p.lat, p.lng], { icon: heroIcon(Wk.moving), interactive: false, zIndexOffset: 1000 }).addTo(map);
    else heroMk.setLatLng([p.lat, p.lng]);
    if (followOn) map.setView([p.lat, p.lng], Math.max(map.getZoom(), 16), { animate: false });
  }

  function addDistance(d) {
    const w = S.walk;
    w.dist += d; S.totals.dist += d;
    const n = Math.max(0, Math.floor(w.dist / stride()) - w.steps);
    if (!n) return;
    w.steps += n; S.totals.steps += n;
    const dk = dayKey(); S.days[dk] = (S.days[dk] || 0) + n;
    addXp(n); addGauge(n);
  }
  function gainCells(n) {
    if (!n) return;
    if (S.walk) S.walk.cells += n;
    addXp(n * CELL_XP); addGauge(n * CELL_XP);
  }
  function addXp(n) {
    const before = level();
    S.xp += n;
    const after = level();
    if (after > before) {
      const clsUp = HERO.classIndex(after) > HERO.classIndex(before);
      Wk.events.push({ type: 'level', from: before, to: after, cls: clsUp });
      if (clsUp) SFX.cls(); else SFX.level();
      flash(`⬆ レベル ${after} に上{あ}がった!`);
      if (heroMk) heroMk.setIcon(heroIcon(Wk.moving));
    }
  }
  function addGauge(n) {
    S.gauge += n;
    while (S.gauge >= TREASURE) {
      S.gauge -= TREASURE;
      const t = Wk.last && !Wk.secret ? { lat: Wk.last.lat, lng: Wk.last.lng } : {};
      S.pending.push(t);
      if (S.walk) S.walk.treasures++;
      SFX.find();
      flash('🎁 たからばこを見{み}つけた!<br><small>止{と}まってから あけよう</small>');
      if (map && cur === 'walk') drawChests(true);
    }
  }

  let flashT = null;
  function flash(msg) {
    const f = $('#walkFlash');
    if (cur !== 'walk') return;
    f.innerHTML = R(msg); f.classList.add('on');
    clearTimeout(flashT); flashT = setTimeout(() => f.classList.remove('on'), 2600);
  }

  function walkTick() {
    if (!S.walk) return;
    const moving = Date.now() - Wk.lastMoveAt < STOP_MS;
    if (moving !== Wk.moving) {
      Wk.moving = moving;
      if (heroMk) heroMk.setIcon(heroIcon(moving));
      if (moving && modalOpen && Wk.modalSoft) close();
      renderWalkButtons();
    }
    renderWalkBanner();
    pumpEvents();
  }
  // レベルアップなどの くわしい演出は、止まっているときだけ
  async function pumpEvents() {
    if (modalOpen || !Wk.events.length) return;
    if (S.walk && Wk.moving) return;
    let ev = Wk.events.shift();
    // 何レベルも上がったときは まとめて1回
    while (Wk.events.length && Wk.events[0].type === 'level') {
      const n = Wk.events.shift();
      ev = { type: 'level', from: ev.from, to: n.to, cls: ev.cls || n.cls };
    }
    if (ev.type === 'level') await showLevelUp(ev);
  }
  function showLevelUp(ev) {
    const cl = HERO.classFor(ev.to);
    const html = ev.cls
      ? `<h2>✨ クラスチェンジ! ✨</h2><div class="hero lvup-hero">${heroSvg(ev.to)}</div><p><b>${esc(S.hero.name)}</b> は<br><b style="font-size:22px">${R(cl.name)}</b> になった!</p>`
      : `<h2>レベルアップ!</h2><div class="hero lvup-hero">${heroSvg(ev.to)}</div><div class="lvup-num">Lv.${ev.to}</div><p>${R(`<b>${esc(S.hero.name)}</b> は レベル ${ev.to} に上{あ}がった!`)}</p>`;
    return modal(html, [{ label: 'やったね!', cls: 'go' }]);
  }

  async function finishWalk(force) {
    if (!force) {
      const ok = await modal(`<h2>${R('おさんぽを おわりにする?')}</h2>`, [{ label: 'おわりにする', value: true, cls: 'go' }, { label: 'まだ歩{ある}く', value: false, cls: 'sub' }]);
      if (!ok) return;
    }
    stopWatch();
    flushCells();
    const w = S.walk;
    S.walk = null;
    const segs = w.segs.filter(s => s.length > 1);
    const entry = { id: w.id, start: w.start, end: Date.now(), steps: w.steps, dist: Math.round(w.dist), cells: w.cells, items: w.items, treasures: w.treasures, hasPath: segs.length > 0 };
    if (w.steps > 0 || w.cells > 0) {
      S.log.unshift(entry);
      S.totals.walks++;
      if (segs.length) await DB.putPath(w.id, segs);
      for (let i = PATH_KEEP; i < S.log.length; i++) {
        if (S.log[i].hasPath) { S.log[i].hasPath = false; DB.delPath(S.log[i].id); }
      }
    }
    save(true);
    lastSummary = entry;
    history.length = 0;
    show('summary', { noPush: true });
  }
  function stopWatch() {
    if (Wk.watch != null) navigator.geolocation.clearWatch(Wk.watch);
    Wk.watch = null;
    clearInterval(Wk.tick); Wk.tick = null;
    wakeOff();
  }

  // ---- 画面を消さない ----
  async function wakeOn() {
    try {
      if ('wakeLock' in navigator) { Wk.wake = await navigator.wakeLock.request('screen'); return; }
    } catch (e) { /* 下で案内 */ }
    if (!S.wakeWarned) {
      S.wakeWarned = true; save();
      toast('画面{がめん}が消{き}えると記録{きろく}が止{と}まるよ(おうちの人{ひと}へ:自動{じどう}ロックを「なし」に)');
    }
  }
  function wakeOff() { try { Wk.wake && Wk.wake.release(); } catch (e) { /* なし */ } Wk.wake = null; }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && S.walk && Wk.watch != null) wakeOn();
    if (document.visibilityState === 'hidden') { flushCells(); save(true); }
  });

  // ================= たからばこ =================
  function rollItem() {
    const L = level();
    let x = Math.random(), rar = 1;
    for (const [r, p] of RARITY_RATE) { if (x < p) { rar = r; break; } x -= p; }
    let pool = [];
    for (let r = rar; r >= 1 && !pool.length; r--) pool = IT.list.filter(it => it.rarity === r && it.minLv <= L);
    const unowned = pool.filter(it => !S.items[it.id]);
    const from = unowned.length && Math.random() < 0.6 ? unowned : pool;
    return from[Math.floor(Math.random() * from.length)];
  }
  async function openChest() {
    if (!S.pending.length) return;
    if (S.walk && Wk.moving) { toast('止{と}まってから あけよう'); return; }
    Wk.modalSoft = true;
    const go = await modal(`<h2>${R('たからばこ')}</h2><div class="chest-big shake">${HERO.chestSvg(false)}</div><p>${R('タップして あけよう!')}</p>`,
      [{ label: '🎁 あける', value: true, cls: 'gold' }, { label: 'あとで', value: false, cls: 'sub' }]);
    Wk.modalSoft = false;
    if (!go) return;
    S.pending.shift();
    const it = rollItem();
    const had = S.items[it.id] || 0;
    let note;
    if (!had) { S.items[it.id] = 1; note = '<b style="color:#2fa36b">✨ あたらしいアイテム!</b>'; }
    else if (had < 3) { S.items[it.id] = had + 1; note = `${R('かぶった! きらきら度{ど}が上{あ}がった')}<br><b style="color:#c48a12">${'★'.repeat(had + 1)}${'☆'.repeat(2 - had)}</b>`; }
    else note = R('かぶった! もう きらきら度{ど}は さいこう ★★★');
    if (S.walk) S.walk.items.push(it.id);
    save(true);
    if (map) drawChests(cur === 'walk' || cur === 'map');
    if (it.rarity === 3) SFX.rare(); else SFX.open();
    const slotName = IT.slots.find(s => s.id === it.slot).name;
    const btns = [];
    if (S.equip[it.slot] !== it.id && (!S.walk || !Wk.moving)) btns.push({ label: 'そうびする', value: 'eq', cls: 'go' });
    btns.push({ label: 'とじる', value: 'x', cls: btns.length ? 'sub' : '' });
    const r = await modal(`<h2>${R(it.name)}</h2>
      <div class="shine ${it.rarity === 3 ? 'rainbow' : ''}"><div class="icon item-big">${HERO.itemSvg(it)}</div></div>
      <div><span class="rar r${it.rarity}">${IT.rarity[it.rarity]}</span> <span class="sub-t">${R(slotName)}</span></div>
      <p>${note}</p><p class="sub-t">${R(it.desc)}</p>`, btns);
    if (r === 'eq') { S.equip[it.slot] = it.id; save(true); SFX.equip(); toast(R(it.name) + ' を そうびした!'); }
    if (cur === 'walk') renderWalk();
    if (cur === 'summary') RENDER.summary();
    if (cur === 'home') RENDER.home();
  }

  // ================= 各画面 =================
  let lastSummary = null;
  let equipTab = 'weapon';
  let calMonth = null;
  let pickLatLng = null;

  const RENDER = {
    intro() { $('#introHero').innerHTML = HERO.svg({ gender: 'boy', level: 1, equip: { weapon: 'w1' } }); },

    create() {
      const sel = S._g || 'boy';
      $$('.gender button').forEach(b => {
        const g = b.dataset.g;
        b.innerHTML = `<div class="hero">${HERO.svg({ gender: g, level: 1, equip: { weapon: 'w1' } })}</div>${R(g === 'boy' ? '男{おとこ}の子{こ}' : '女{おんな}の子{こ}')}`;
        b.classList.toggle('on', g === sel);
        b.onclick = () => { SFX.tap(); S._g = g; RENDER.create(); };
      });
    },

    home() {
      const pr = xpProgress();
      $('#homeHero').innerHTML = heroSvg();
      $('#homeLv').textContent = 'Lv.' + pr.L;
      $('#homeName').textContent = S.hero.name;
      $('#homeCls').innerHTML = R(HERO.classFor(pr.L).name);
      $('#homeNext').textContent = pr.L >= MAX_LV ? 'MAX!' : fmt(pr.rest);
      $('#homeBar').style.width = (pr.ratio * 100).toFixed(1) + '%';
      $('#homeToday').textContent = fmt(S.days[dayKey()] || 0);
      let n = '';
      if (S.pending.length) n += `<div class="notice">🎁 ${R(`あけていない たからばこが <b>${S.pending.length}</b>こ あるよ!`)} <button id="homeChest">あける</button></div>`;
      if (!S.settings.home) n += `<div class="notice" style="margin-top:8px">🏠 ${R('家{いえ}のまわりを隠{かく}す設定{せってい}をしよう(おうちの人{ひと}と)')} <button id="homeSet">${R('設定{せってい}する')}</button></div>`;
      $('#homeNotice').innerHTML = n;
      const hc = $('#homeChest'); if (hc) hc.onclick = openChest;
      const hs = $('#homeSet'); if (hs) hs.onclick = () => show('settings');
    },

    walk() {
      mountMap('walkMap', {});
      drawTodayLines();
      if (S.lastPos) map.setView([S.lastPos.lat, S.lastPos.lng], Math.max(map.getZoom(), 17));
      $('#wHero').innerHTML = heroSvg();
      renderWalk();
    },

    map() {
      mountMap('mapMap', {});
      const p = S.lastPos;
      if (p) map.setView([p.lat, p.lng], 16);
      $('#mapInfo').innerHTML = cellCount
        ? R(`たんけんしたマス <b>${fmt(cellCount)}</b><br><small>サッカーコート ${pitches()}まいぶん!</small>`)
        : R('まだ たんけんしていないよ。<br><small>さんぽに出{で}かけると 地図{ちず}が広{ひろ}がるよ</small>');
    },

    equip() {
      $('#equipHero').innerHTML = heroSvg();
      $('#equipTabs').innerHTML = IT.slots.map(s => `<button data-s="${s.id}" class="${s.id === equipTab ? 'on' : ''}">${s.icon}<br>${R(s.name)}</button>`).join('');
      $$('#equipTabs button').forEach(b => b.onclick = () => { SFX.tap(); equipTab = b.dataset.s; RENDER.equip(); });
      const own = IT.list.filter(it => it.slot === equipTab && S.items[it.id]);
      let h = `<button class="cell ${S.equip[equipTab] ? '' : 'on'}" data-id=""><div class="icon" style="display:flex;align-items:center;justify-content:center;font-size:28px">✖</div>はずす</button>`;
      h += own.map(it => `<button class="cell r${it.rarity} ${S.equip[equipTab] === it.id ? 'on' : ''}" data-id="${it.id}"><div class="icon">${HERO.itemSvg(it)}</div><span class="nm">${R(it.name)}</span><span class="st">${'★'.repeat(S.items[it.id])}</span></button>`).join('');
      if (!own.length) h += `<div class="sub-t" style="grid-column:2/5;align-self:center">${R('まだ持{も}っていないよ。たからばこを さがそう!')}</div>`;
      $('#equipGrid').innerHTML = h;
      $$('#equipGrid .cell').forEach(b => b.onclick = () => { SFX.equip(); S.equip[equipTab] = b.dataset.id || null; save(); RENDER.equip(); });
    },

    zukan() {
      const own = IT.list.filter(it => S.items[it.id]).length;
      $('#zukanCount').textContent = `${own} / ${IT.list.length}`;
      $('#zukanBody').innerHTML = IT.slots.map(s => `<div class="sec-h">${s.icon} ${R(s.name)}</div><div class="grid">` +
        IT.list.filter(it => it.slot === s.id).map(it => S.items[it.id]
          ? `<button class="cell r${it.rarity}" data-id="${it.id}"><div class="icon">${HERO.itemSvg(it)}</div><span class="nm">${R(it.name)}</span><span class="st">${'★'.repeat(S.items[it.id])}</span></button>`
          : `<div class="cell none"><div class="icon">${HERO.itemSvg(it, true)}</div>???</div>`).join('') + '</div>').join('');
      $$('#zukanBody button.cell').forEach(b => b.onclick = () => {
        SFX.tap();
        const it = IT.byId[b.dataset.id];
        modal(`<h2>${R(it.name)}</h2><div class="icon item-big">${HERO.itemSvg(it)}</div>
          <div><span class="rar r${it.rarity}">${IT.rarity[it.rarity]}</span> <b style="color:#c48a12">${'★'.repeat(S.items[it.id])}${'☆'.repeat(3 - S.items[it.id])}</b></div>
          <p>${R(it.desc)}</p>`, [{ label: 'とじる' }]);
      });
    },

    diary() {
      const t = S.totals;
      $('#diaryTotals').innerHTML = `<div>${R('ぜんぶの歩数{ほすう}')}<b>${fmt(t.steps)}${R('歩{ほ}')}</b></div><div>${R('ぜんぶの距離{きょり}')}<b>${km(t.dist)}</b></div>
        <div>${R('たんけんしたマス')}<b>${fmt(cellCount)}</b></div><div>${R('おさんぽした回数{かいすう}')}<b>${fmt(t.walks)}${R('回{かい}')}</b></div>`;
      if (!calMonth) { const d = new Date(); calMonth = { y: d.getFullYear(), m: d.getMonth() }; }
      const { y, m } = calMonth;
      $('#calTitle').innerHTML = R(`${y}年{ねん} ${m + 1}月{がつ}`);
      const walked = new Set(S.log.map(e => dayKey(new Date(e.start))));
      const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
      let h = ['日', '月', '火', '水', '木', '金', '土'].map(w => `<div class="wd">${w}</div>`).join('');
      for (let i = 0; i < first; i++) h += '<div></div>';
      const today = dayKey();
      for (let d = 1; d <= days; d++) {
        const k = `${y}-${pad2(m + 1)}-${pad2(d)}`;
        h += `<div class="d ${walked.has(k) ? 'walk' : ''} ${k === today ? 'today' : ''}">${d}</div>`;
      }
      $('#cal').innerHTML = h;
      $('#diaryList').innerHTML = S.log.length ? S.log.map((e, i) => {
        const d = new Date(e.start);
        const min = Math.max(1, Math.round((e.end - e.start) / 60000));
        return `<button class="log-item" data-i="${i}"><div class="grow"><div class="date">${d.getMonth() + 1}/${d.getDate()} <small>${pad2(d.getHours())}:${pad2(d.getMinutes())}</small></div>
          <div class="meta">${R(`${fmt(e.steps)}歩{ほ} ・ ${km(e.dist)} ・ ${min}分{ふん} ・ 新{あたら}しいマス ${e.cells}`)}${e.items.length ? ' ・ 🎁' + e.items.length : ''}</div></div>${e.hasPath ? '🗺️' : ''}</button>`;
      }).join('') : `<p class="sub-t center">${R('まだ記録{きろく}がないよ')}</p>`;
      $$('#diaryList .log-item').forEach(b => b.onclick = () => { SFX.tap(); show('diaryDetail', { entry: S.log[+b.dataset.i] }); });
    },

    async diaryDetail(o) {
      const e = o.entry || lastSummary;
      if (!e) return back();
      mountMap('ddMap', { chests: false });
      const d = new Date(e.start);
      $('#ddInfo').innerHTML = R(`${d.getMonth() + 1}月{がつ}${d.getDate()}日{にち}<br><small>${fmt(e.steps)}歩{ほ} ・ ${km(e.dist)} ・ 新{あたら}しいマス ${e.cells}</small>`);
      const segs = e.hasPath ? await DB.getPath(e.id) : null;
      if (cur !== 'diaryDetail') return;
      if (segs && segs.length) {
        const all = [];
        segs.forEach(s => { lineStyle(s).forEach(l => l.addTo(extraLayer)); all.push(...s); });
        map.fitBounds(L.latLngBounds(all).pad(0.2), { maxZoom: 18 });
      } else {
        toast('この日{ひ}の道{みち}の線{せん}は のこっていないよ');
      }
    },

    summary() {
      const e = lastSummary || { steps: 0, dist: 0, cells: 0, items: [], start: Date.now(), end: Date.now() };
      $('#sumHero').innerHTML = heroSvg();
      const min = Math.max(1, Math.round((e.end - e.start) / 60000));
      $('#sumStats').innerHTML = `<div>${R('歩数{ほすう}')}<b>${fmt(e.steps)}${R('歩{ほ}')}</b></div><div>${R('距離{きょり}')}<b>${km(e.dist)}</b></div>
        <div>${R('時間{じかん}')}<b>${min}${R('分{ふん}')}</b></div><div>${R('晴{は}らしたマス')}<b>${fmt(e.cells)}</b></div>`;
      $('#sumItems').innerHTML = e.items.length ? `<div class="card"><div class="sec-h" style="margin:0 0 8px">${R('見{み}つけたアイテム')}</div><div class="grid">` +
        e.items.map(id => IT.byId[id]).map(it => `<div class="cell r${it.rarity}"><div class="icon">${HERO.itemSvg(it)}</div><span class="nm">${R(it.name)}</span></div>`).join('') + '</div></div>' : '';
      $('#sumChest').innerHTML = S.pending.length ? `<button class="btn gold" id="sumOpen">🎁 ${R(`たからばこを あける(のこり ${S.pending.length}こ)`)}</button>` : '';
      const so = $('#sumOpen'); if (so) so.onclick = openChest;
      if (e.steps === 0 && e.cells === 0) toast('こんかいは 記録{きろく}するほど 歩{ある}かなかったよ');
    },

    settings() {
      const st = S.settings;
      $('#homeStatus').innerHTML = st.home ? '✅ 登録ずみ(半径' + st.homeR + 'm を隠しています)' : '⚠ まだ登録していません';
      $('#homeR').innerHTML = [100, 200, 300].map(r => `<button data-r="${r}" class="${st.homeR === r ? 'on' : ''}">${r}m</button>`).join('');
      $$('#homeR button').forEach(b => b.onclick = async () => { st.homeR = +b.dataset.r; save(true); if (st.home) await purgeHome(); RENDER.settings(); });
      $('#homeClear').disabled = !st.home;
      const hs = $('#heightSel');
      if (!hs.options.length) for (let h = 110; h <= 175; h += 5) hs.add(new Option(h + 'cm', h));
      hs.value = st.height;
      $('#strideTxt').textContent = '歩はば 約' + Math.round(st.height * 0.45) + 'cm';
      $('#soundSeg').innerHTML = `<button data-v="1" class="${st.sound ? 'on' : ''}">ON</button><button data-v="0" class="${st.sound ? '' : 'on'}">OFF</button>`;
      $$('#soundSeg button').forEach(b => b.onclick = () => { st.sound = b.dataset.v === '1'; save(); RENDER.settings(); SFX.tap(); });
      $('#renameIn').value = S.hero ? S.hero.name : '';
    },

    pick() {
      mountMap('pickMap', { fog: false, chests: false, minZoom: 5 });
      pickLatLng = null;
      $('#pickOk').disabled = true;
      const h = S.settings.home || S.lastPos;
      if (h) { map.setView([h.lat, h.lng], 17); if (S.settings.home) pickAt(L.latLng(h.lat, h.lng)); }
    },
  };

  function renderWalk() {
    if (cur !== 'walk' || !S.walk) return;
    const w = S.walk, pr = xpProgress();
    $('#wSteps').textContent = fmt(w.steps);
    $('#wKm').textContent = km(w.dist);
    $('#wLv').textContent = 'Lv.' + pr.L;
    $('#wXp').style.width = (pr.ratio * 100).toFixed(1) + '%';
    $('#wGauge').style.width = (S.gauge / TREASURE * 100).toFixed(1) + '%';
    $('#wHero').innerHTML = heroSvg();
    renderWalkBanner();
    renderWalkButtons();
  }
  let lastBanner = '';
  function renderWalkBanner() {
    if (cur !== 'walk') return;
    let cls, txt;
    if (Wk.gps === 'denied') { cls = 'warn'; txt = '位置情報{いちじょうほう}がオフになっているよ'; }
    else if (Wk.gps === 'wait') { cls = 'info'; txt = '📡 GPSをさがしているよ…'; }
    else if (Wk.gps === 'weak') { cls = 'info'; txt = '📡 GPSが よわいみたい…'; }
    else if (Date.now() - Wk.vehicleAt < 8000) { cls = 'warn'; txt = '🚗 のりものに のっているみたい。歩{ある}いてね'; }
    else if (Wk.moving) { cls = 'walk'; txt = '⚠ まえを見{み}て あるこう!'; }
    else if (Wk.secret) { cls = 'stop'; txt = '🏠 ひみつエリアの中{なか}だよ(歩数{ほすう}は数{かぞ}えるよ)'; }
    else { cls = 'stop'; txt = '🧍 とまっているよ'; }
    const key = cls + txt;
    if (key === lastBanner) return;
    lastBanner = key;
    const b = $('#walkBanner');
    b.className = 'banner ' + cls; b.innerHTML = R(txt);
  }
  let lastBtns = '';
  function renderWalkButtons() {
    if (cur !== 'walk') return;
    const n = S.pending.length;
    const key = (Wk.moving ? 'm' : 's') + n;
    if (key === lastBtns) return;
    lastBtns = key;
    const el = $('#walkBtns');
    if (Wk.moving) el.innerHTML = `<button class="btn sub small" id="wEnd" style="flex:0 0 auto;margin-left:auto">${R('おわる')}</button>`;
    else el.innerHTML = (n ? `<button class="btn gold" id="wOpen">🎁 ${R('あける')}${n > 1 ? ` (${n})` : ''}</button>` : '') + `<button class="btn sub" id="wEnd">${R('おわる')}</button>`;
    $('#wEnd').onclick = () => { SFX.tap(); finishWalk(); };
    const o = $('#wOpen'); if (o) o.onclick = () => { SFX.tap(); openChest(); };
  }

  // ================= 家のまわり =================
  async function setHome(p) {
    S.settings.home = { lat: p.lat, lng: p.lng };
    save(true);
    await purgeHome();
    toast('家{いえ}の場所{ばしょ}を登録{とうろく}しました');
  }
  // 家のまわりの記録を消す
  async function purgeHome() {
    if (!S.settings.home) return;
    const del = [];
    for (const [r, set] of cells) for (const c of [...set]) {
      if (inHome(cellCenter(r, c))) { set.delete(c); cellCount--; del.push(r + '_' + c); }
    }
    cellBuf = cellBuf.filter(k => !del.includes(k));
    if (del.length) await DB.delCells(del);
    const cut = segs => {
      const out = [];
      for (const seg of segs) {
        let c = [];
        for (const pt of seg) {
          if (!inHome({ lat: pt[0], lng: pt[1] })) c.push(pt);
          else { if (c.length) out.push(c); c = []; }
        }
        if (c.length) out.push(c);
      }
      return out;
    };
    const paths = await DB.allPaths();
    for (const id in paths) await DB.putPath(+id, cut(paths[id]));
    if (S.walk) S.walk.segs = cut(S.walk.segs);
    S.pending.forEach(t => { if (t.lat != null && inHome(t)) { delete t.lat; delete t.lng; } });
    if (S.lastPos && inHome(S.lastPos)) S.lastPos = null;
    save(true);
    if (fog) fog.redraw();
  }
  function pickAt(ll) {
    pickLatLng = ll;
    if (pickMk) map.removeLayer(pickMk);
    pickMk = L.layerGroup([
      L.circle(ll, { radius: S.settings.homeR, color: '#3b82c4', weight: 2, fillOpacity: 0.15, interactive: false }),
      L.marker(ll, { icon: L.divIcon({ className: '', html: '<div style="font-size:30px;line-height:1">🏠</div>', iconSize: [32, 32], iconAnchor: [16, 28] }), interactive: false }),
    ]).addTo(map);
    $('#pickOk').disabled = false;
  }

  // ================= ボタン =================
  $('#introGo').onclick = () => { SFX.tap(); show('create'); };
  $('#createGo').onclick = () => {
    SFX.tap();
    const name = $('#nameIn').value.trim().slice(0, 6) || 'ゆうしゃ';
    S.hero = { gender: S._g || 'boy', name };
    delete S._g;
    S.items.w1 = 1; S.equip.weapon = 'w1';
    save(true);
    history.length = 0;
    show('home', { noPush: true });
    SFX.level();
  };
  $('#startWalk').onclick = () => { SFX.tap(); startWalk(false); };
  $('#toMap').onclick = () => { SFX.tap(); show('map'); };
  $('#toEquip').onclick = () => { SFX.tap(); show('equip'); };
  $('#toZukan').onclick = () => { SFX.tap(); show('zukan'); };
  $('#toDiary').onclick = () => { SFX.tap(); show('diary'); };
  $('#toSettings').onclick = () => { SFX.tap(); show('settings'); };
  $('#sumHome').onclick = () => { SFX.tap(); history.length = 0; show('home', { noPush: true }); };
  $('#walkFollow').onclick = () => { SFX.tap(); followOn = true; if (Wk.last && !Wk.secret) map.setView([Wk.last.lat, Wk.last.lng], Math.max(map.getZoom(), 17)); };
  $('#mapHere').onclick = () => { SFX.tap(); if (S.lastPos) map.setView([S.lastPos.lat, S.lastPos.lng], 17); };
  $('#calPrev').onclick = () => { calMonth.m--; if (calMonth.m < 0) { calMonth.m = 11; calMonth.y--; } RENDER.diary(); };
  $('#calNext').onclick = () => { calMonth.m++; if (calMonth.m > 11) { calMonth.m = 0; calMonth.y++; } RENDER.diary(); };

  $('#homeHere').onclick = () => {
    if (!navigator.geolocation) return toast('位置情報{いちじょうほう}が使{つか}えません');
    toast('いまの場所{ばしょ}をしらべています…');
    navigator.geolocation.getCurrentPosition(async pos => {
      if (pos.coords.accuracy > 100) toast('GPSの精度{せいど}がひくいので、地図{ちず}で選{えら}ぶのがおすすめです');
      await setHome({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      RENDER.settings();
    }, () => toast('いまの場所{ばしょ}がわかりませんでした'), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  };
  $('#homePick').onclick = () => { SFX.tap(); show('pick'); };
  $('#pickOk').onclick = async () => { if (!pickLatLng) return; await setHome(pickLatLng); back(); };
  $('#homeClear').onclick = async () => {
    const ok = await modal('<h2>家の登録を消しますか?</h2><p>これから先は家のまわりも記録されます。</p>', [{ label: '消す', value: true, cls: 'ng' }, { label: 'やめる', value: false, cls: 'sub' }]);
    if (!ok) return;
    S.settings.home = null; save(true); RENDER.settings();
  };
  $('#heightSel').onchange = e => { S.settings.height = +e.target.value; save(true); RENDER.settings(); };
  $('#renameGo').onclick = () => {
    const n = $('#renameIn').value.trim().slice(0, 6);
    if (!n || !S.hero) return;
    S.hero.name = n; save(true); toast('名前{なまえ}を変{か}えました');
  };
  $('#exportBtn').onclick = async () => {
    flushCells();
    const keys = await DB.allCells() || [];
    const paths = await DB.allPaths();
    const data = JSON.stringify({ app: 'sanpo', v: 1, state: S, cells: keys, paths });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    a.download = `sanpo-backup-${dayKey()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  $('#importBtn').onclick = () => $('#importFile').click();
  $('#importFile').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    let d;
    try { d = JSON.parse(await f.text()); } catch (err) { d = null; }
    if (!d || d.app !== 'sanpo' || !d.state) return toast('このファイルは読みこめません');
    const ok = await modal('<h2>読みこみますか?</h2><p>いまのデータは上書きされます。</p>', [{ label: '読みこむ', value: true, cls: 'go' }, { label: 'やめる', value: false, cls: 'sub' }]);
    if (!ok) return;
    stopWatch();
    await DB.clear();
    await DB.putCells(d.cells || []);
    for (const id in (d.paths || {})) await DB.putPath(+id, d.paths[id]);
    S = Object.assign(fresh(), d.state); S.walk = null;
    save(true);
    location.reload();
  };
  $('#resetBtn').onclick = async () => {
    const a = await modal('<h2>すべてのデータを消しますか?</h2><p>勇者・地図・日記・アイテムがすべて消えます。</p>', [{ label: '消す', value: true, cls: 'ng' }, { label: 'やめる', value: false, cls: 'sub' }]);
    if (!a) return;
    const b = await modal('<h2>本当に消しますか?</h2><p>元にはもどせません。</p>', [{ label: '本当に消す', value: true, cls: 'ng' }, { label: 'やめる', value: false, cls: 'sub' }]);
    if (!b) return;
    stopWatch();
    await DB.clear();
    localStorage.removeItem(KEY);
    location.reload();
  };

  // ================= テスト用(位置を手で入れる) =================
  window.__sanpo = { feed, state: () => S, cells: () => cellCount, level, finishWalk, openChest };

  // ================= はじまり =================
  (async function boot() {
    await DB.open();
    await loadCells();
    if (!S.hero) { show(S.seen ? 'create' : 'intro', { noPush: true }); S.seen = true; save(); return; }
    show('home', { noPush: true });
    if (S.walk) {
      const go = await modal(`<h2>${R('おさんぽのつづきをする?')}</h2><p>${R(`とちゅうの おさんぽがあるよ(${fmt(S.walk.steps)}歩{ほ})`)}</p>`,
        [{ label: 'つづける', value: true, cls: 'go' }, { label: 'おわりにする', value: false, cls: 'sub' }]);
      if (go) startWalk(true); else finishWalk(true);
    }
  })();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
