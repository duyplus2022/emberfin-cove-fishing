// Emberfin Cove — a dawn-to-dusk fishing game.
// Plain canvas + WebAudio, no assets, no network. Cast, hook, reel, log, shop.

'use strict';

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const W = cv.width;   // 1280
const H = cv.height;  // 800
const WATER_Y = 330;  // surface line
const PIER_X = 210;   // pier edge x
const ANGLER = { x: 168, y: WATER_Y - 96 };

const SPECIES = [
  { name: 'Minnow',      rarity: 'Common',   color: '#b8c9d1', belly: '#e8f1f4', wMin: 0.1, wMax: 0.4,  coins: 2,  strength: 0.25, depth: [0, 1],   speed: 60 },
  { name: 'Sun Perch',   rarity: 'Common',   color: '#f2b705', belly: '#ffe9a8', wMin: 0.3, wMax: 1.2,  coins: 5,  strength: 0.4,  depth: [0, 1],   speed: 70 },
  { name: 'Reed Carp',   rarity: 'Common',   color: '#7fae5a', belly: '#d7ecc4', wMin: 0.8, wMax: 3.0,  coins: 8,  strength: 0.55, depth: [0, 2],   speed: 55 },
  { name: 'Glass Pike',  rarity: 'Uncommon', color: '#7fd4c1', belly: '#e2fbf4', wMin: 1.5, wMax: 5.0,  coins: 16, strength: 0.75, depth: [1, 2],   speed: 95 },
  { name: 'Copper Trout',rarity: 'Uncommon', color: '#d98a4b', belly: '#f7ddc2', wMin: 1.0, wMax: 4.0,  coins: 18, strength: 0.8,  depth: [1, 2],   speed: 85 },
  { name: 'Lantern Eel', rarity: 'Rare',     color: '#5a6fd6', belly: '#c9d4ff', wMin: 2.0, wMax: 6.5,  coins: 34, strength: 1.0,  depth: [2, 2],   speed: 110 },
  { name: 'Emberfin',    rarity: 'Rare',     color: '#e4572e', belly: '#ffd9c2', wMin: 2.5, wMax: 8.0,  coins: 42, strength: 1.1,  depth: [2, 2],   speed: 105 },
  { name: 'Old Kingfish',rarity: 'Legendary',color: '#9b5de5', belly: '#e8d8ff', wMin: 6.0, wMax: 14.0, coins: 90, strength: 1.35, depth: [2, 2],   speed: 120 },
];

const RODS = [
  { name: 'Bamboo',     price: 0,   band: 0.30, power: 1.0 },
  { name: 'Willow',     price: 60,  band: 0.38, power: 1.1 },
  { name: 'Carbon',     price: 160, band: 0.46, power: 1.22 },
  { name: 'Emberglass', price: 380, band: 0.56, power: 1.35 },
];
const BAITS = [
  { name: 'Worms',     price: 0,   biteRate: 1.0,  luck: 0 },
  { name: 'Shrimp',    price: 50,  biteRate: 1.35, luck: 1 },
  { name: 'Glow Lure', price: 150, biteRate: 1.7,  luck: 2 },
];
const CREELS = [
  { name: 'Wicker Creel', price: 0,   bonus: 0 },
  { name: 'Iced Creel',   price: 80,  bonus: 2 },
  { name: 'Ember Creel',  price: 220, bonus: 5 },
];

const params = new URLSearchParams(location.search);
const DEMO_SCENE = params.get('scene'); // cover | bite | reel | shop (for screenshots)

const S = {
  mode: 'title', // title | aim | flying | waiting | bite | reeling | dayend
  day: 1,
  clockMin: 6 * 60, // 06:00
  coins: 0,
  caughtToday: 0,
  log: [], // {name, rarity, weight, coins, day}
  rod: 0, bait: 0, creel: 0,
  paused: false,
  sound: true,
  charge: 0, charging: false,
  bobber: null, // {x, y, vx, vy, landed}
  biteTimer: 0, biteWindow: 0, nibble: 0,
  fish: null, // hooked fish {sp, weight, dist, tension, surge}
  holding: false,
  toastUntil: 0,
  t: 0,
  ripples: [],
  shadows: [],
  clouds: [],
};

function rand(a, b) { return a + Math.random() * (b - a); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }

// ---------- audio ----------
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur, type, gain, slideTo) {
  if (!S.sound) return;
  const ac = audio(); if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'sine'; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain || 0.08, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
}
function splash(big) {
  if (!S.sound) return;
  const ac = audio(); if (!ac) return;
  const len = Math.floor(ac.sampleRate * (big ? 0.35 : 0.18));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = big ? 900 : 1400;
  const g = ac.createGain(); g.gain.value = big ? 0.22 : 0.12;
  src.connect(f).connect(g).connect(ac.destination); src.start();
}
const sfx = {
  cast() { tone(500, 0.25, 'sine', 0.05, 900); },
  plop() { splash(false); tone(300, 0.12, 'sine', 0.06, 140); },
  nibble() { tone(700, 0.06, 'triangle', 0.05); },
  bite() { tone(980, 0.12, 'square', 0.06); setTimeout(() => tone(1240, 0.14, 'square', 0.06), 90); },
  hook() { splash(true); tone(660, 0.15, 'triangle', 0.09, 990); },
  snap() { tone(1400, 0.2, 'sawtooth', 0.08, 200); },
  catchFish() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.09), i * 90)); },
  coin() { tone(1320, 0.08, 'square', 0.05); setTimeout(() => tone(1760, 0.12, 'square', 0.05), 70); },
};

// ---------- world helpers ----------
function depthZone(x) {
  // 0 shallow (near pier), 1 mid, 2 deep (far right)
  const t = clamp((x - PIER_X) / (W - PIER_X), 0, 1);
  return t < 0.34 ? 0 : t < 0.68 ? 1 : 2;
}
function zoneName(z) { return ['Shallows', 'Mid-water', 'Deep cove'][z]; }

function pickSpecies(zone) {
  const luck = BAITS[S.bait].luck + (S.day - 1) * 0.4;
  const pool = [];
  for (const sp of SPECIES) {
    if (zone < sp.depth[0] || zone > sp.depth[1]) continue;
    let w = sp.rarity === 'Common' ? 30 : sp.rarity === 'Uncommon' ? 14 : sp.rarity === 'Rare' ? 5 : 1.2;
    if (sp.rarity !== 'Common') w *= 1 + luck * 0.45;
    pool.push([sp, w]);
  }
  let total = pool.reduce((s, p) => s + p[1], 0);
  let r = Math.random() * total;
  for (const [sp, w] of pool) { r -= w; if (r <= 0) return sp; }
  return pool[0][0];
}

function makeShadows() {
  S.shadows = [];
  for (let i = 0; i < 7; i++) {
    S.shadows.push({
      x: rand(PIER_X + 60, W - 60), y: rand(WATER_Y + 70, H - 90),
      dir: Math.random() < 0.5 ? 1 : -1, sp: SPECIES[Math.floor(rand(0, 4))],
      phase: rand(0, Math.PI * 2), size: rand(0.7, 1.3),
    });
  }
}
function makeClouds() {
  S.clouds = [];
  for (let i = 0; i < 6; i++) S.clouds.push({ x: rand(0, W), y: rand(24, 150), s: rand(0.7, 1.6), v: rand(4, 10) });
}
makeShadows(); makeClouds();

// ---------- HUD / DOM ----------
const el = (id) => document.getElementById(id);
function clockText() {
  const h = Math.floor(S.clockMin / 60), m = Math.floor(S.clockMin % 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}
function syncHud() {
  el('h-day').textContent = S.day;
  el('h-clock').textContent = clockText();
  el('h-caught').textContent = S.caughtToday;
  el('h-coins').textContent = S.coins;
  el('h-rod').textContent = RODS[S.rod].name;
  el('h-bait').textContent = BAITS[S.bait].name;
  el('btn-sound').textContent = 'Sound: ' + (S.sound ? 'on' : 'off');
}
function setHint(t) { el('hint').textContent = t; }
function toast(text, ms) {
  const t = el('toast');
  t.textContent = text;
  t.classList.remove('hidden');
  S.toastUntil = performance.now() + (ms || 2600);
}

// ---------- game flow ----------
function startDay() {
  S.clockMin = 6 * 60;
  S.caughtToday = 0;
  S.mode = 'aim';
  S.bobber = null; S.fish = null; S.charge = 0;
  el('overlay-title').classList.add('hidden');
  el('overlay-shop').classList.add('hidden');
  el('overlay-log').classList.add('hidden');
  setHint('Hold to charge the cast — release to throw. Farther = deeper water.');
  syncHud();
}

function castBobber() {
  const power = clamp(S.charge, 0.08, 1) * RODS[S.rod].power;
  const targetX = PIER_X + 90 + power * (W - PIER_X - 170);
  const x0 = ANGLER.x + 70, y0 = ANGLER.y - 30;
  const vy0 = -(260 + power * 120);
  // Solve the real flight time so the bobber lands on the predicted marker:
  // y(t) = y0 + vy0*t + 310*t^2 reaches the water (WATER_Y + 2) at tFlight.
  const drop = (WATER_Y + 2) - y0;
  const tFlight = (-vy0 + Math.sqrt(vy0 * vy0 + 4 * 310 * drop)) / (2 * 310);
  S.bobber = {
    x: x0, y: y0,
    vx: (targetX - x0) / tFlight,
    vy: vy0,
    landed: false, t: 0,
  };
  S.mode = 'flying';
  sfx.cast();
  setHint('Away it goes…');
}

function landBobber() {
  const b = S.bobber;
  b.landed = true; b.y = WATER_Y + 4;
  S.ripples.push({ x: b.x, y: WATER_Y + 6, r: 4, a: 0.8 });
  sfx.plop();
  const zone = depthZone(b.x);
  el('depth-read').textContent = 'Bobber in: ' + zoneName(zone);
  S.mode = 'waiting';
  S.biteTimer = rand(2.2, 5.5) / BAITS[S.bait].biteRate;
  S.nibble = 0;
  setHint('Wait for the bobber to plunge…');
}

function startBite() {
  S.mode = 'bite';
  S.biteWindow = 0.85;
  sfx.bite();
  setHint('NOW! Click or press Space to hook it!');
}

function hookFish() {
  const zone = depthZone(S.bobber.x);
  const sp = pickSpecies(zone);
  const weight = Math.round(rand(sp.wMin, sp.wMax) * 10) / 10;
  S.fish = {
    sp, weight,
    dist: 1.0,           // 1 = far, 0 = landed
    tension: 0.35,
    surge: 0, surgeT: rand(1.2, 2.4),
    x: S.bobber.x, y: WATER_Y + rand(60, 130),
    wiggle: rand(0, 9),
  };
  S.mode = 'reeling';
  sfx.hook();
  S.ripples.push({ x: S.bobber.x, y: WATER_Y + 6, r: 8, a: 0.9 });
  setHint('Hold to pull, release to ease. Keep the needle in the green!');
}

function landFish() {
  const f = S.fish;
  const coins = Math.round(f.sp.coins * (0.7 + f.weight / f.sp.wMax) ) + CREELS[S.creel].bonus;
  S.coins += coins;
  S.caughtToday += 1;
  S.log.push({ name: f.sp.name, rarity: f.sp.rarity, weight: f.weight, coins, day: S.day });
  sfx.catchFish(); setTimeout(() => sfx.coin(), 380);
  toast('Caught a ' + f.sp.name + '!  ' + f.weight.toFixed(1) + ' kg  ·  +' + coins + ' coins', 3000);
  S.fish = null; S.bobber = null;
  S.mode = 'aim'; S.charge = 0;
  el('depth-read').textContent = '';
  setHint('Nice one. Hold to cast again.');
  syncHud();
}

function loseFish(reason) {
  sfx.snap();
  toast(reason, 2400);
  S.fish = null; S.bobber = null;
  S.mode = 'aim'; S.charge = 0;
  el('depth-read').textContent = '';
  setHint('Hold to cast again.');
}

function endDay() {
  S.mode = 'dayend';
  const today = S.log.filter((r) => r.day === S.day);
  const earned = today.reduce((s, r) => s + r.coins, 0);
  const best = today.slice().sort((a, b) => b.weight - a.weight)[0];
  el('shop-title').textContent = 'Dusk shop — end of Day ' + S.day;
  el('shop-summary').innerHTML =
    'Today you caught <b>' + today.length + '</b> fish worth <b>' + earned + ' coins</b>.' +
    (best ? ' Best catch: <b>' + best.name + '</b>, ' + best.weight.toFixed(1) + ' kg.' : ' A quiet day on the pier.') +
    '<br>You hold <b>' + S.coins + ' coins</b>. Tomorrow the fish run bolder — spend wisely.';
  renderShop();
  el('overlay-shop').classList.remove('hidden');
  setHint('The shop is open.');
}

function renderShop() {
  const box = el('shop-items');
  box.innerHTML = '';
  const rows = [
    { kind: 'rod', idx: S.rod + 1, list: RODS, label: 'Rod', desc: (it) => 'Wider safe tension band (' + Math.round(it.band * 100) + '%) and stronger casts.' },
    { kind: 'bait', idx: S.bait + 1, list: BAITS, label: 'Bait', desc: (it) => 'Bites come ' + Math.round((it.biteRate - 1) * 100) + '% faster' + (it.luck ? ', rarer fish notice you.' : '.') },
    { kind: 'creel', idx: S.creel + 1, list: CREELS, label: 'Creel', desc: (it) => 'Every catch pays +' + it.bonus + ' freshness coins.' },
  ];
  for (const r of rows) {
    const div = document.createElement('div');
    div.className = 'shop-item';
    if (r.idx >= r.list.length) {
      div.innerHTML = '<div><span class="name">' + r.label + ': ' + r.list[r.list.length - 1].name + '</span><div class="desc">Top of the line — nothing finer on this pier.</div></div><span></span><button disabled>Owned</button>';
    } else {
      const it = r.list[r.idx];
      const afford = S.coins >= it.price;
      div.innerHTML = '<div><span class="name">' + r.label + ': ' + it.name + '</span><div class="desc">' + r.desc(it) + '</div></div>' +
        '<span><b>' + it.price + '</b> coins</span>' +
        '<button data-kind="' + r.kind + '"' + (afford ? '' : ' disabled') + '>Buy</button>';
    }
    box.appendChild(div);
  }
  box.querySelectorAll('button[data-kind]').forEach((btn) => {
    btn.addEventListener('click', () => buy(btn.getAttribute('data-kind')));
  });
  el('shop-summary').querySelector('b:last-of-type');
}

function buy(kind) {
  const map = { rod: RODS, bait: BAITS, creel: CREELS };
  const cur = { rod: S.rod, bait: S.bait, creel: S.creel }[kind];
  const next = map[kind][cur + 1];
  if (!next || S.coins < next.price) return;
  S.coins -= next.price;
  if (kind === 'rod') S.rod += 1; else if (kind === 'bait') S.bait += 1; else S.creel += 1;
  sfx.coin();
  toast('Bought the ' + next.name + '!', 1800);
  endDayRefresh();
  syncHud();
}
function endDayRefresh() {
  const today = S.log.filter((r) => r.day === S.day);
  const earned = today.reduce((s, r) => s + r.coins, 0);
  const best = today.slice().sort((a, b) => b.weight - a.weight)[0];
  el('shop-summary').innerHTML =
    'Today you caught <b>' + today.length + '</b> fish worth <b>' + earned + ' coins</b>.' +
    (best ? ' Best catch: <b>' + best.name + '</b>, ' + best.weight.toFixed(1) + ' kg.' : '') +
    '<br>You hold <b>' + S.coins + ' coins</b>. Tomorrow the fish run bolder — spend wisely.';
  renderShop();
}

function renderLog() {
  const box = el('log-rows');
  if (!S.log.length) {
    box.innerHTML = '<p class="log-empty">Nothing in the creel yet — the first cast is waiting.</p>';
  } else {
    box.innerHTML = S.log.map((r) =>
      '<div class="log-row"><span>Day ' + r.day + ' · ' + r.name + '</span>' +
      '<span class="rarity">' + r.rarity + '</span><span>' + r.weight.toFixed(1) + ' kg</span>' +
      '<span>+' + r.coins + ' coins</span></div>').join('');
  }
  const totalCoins = S.log.reduce((s, r) => s + r.coins, 0);
  const totalKg = S.log.reduce((s, r) => s + r.weight, 0);
  el('log-total').textContent = 'Lifetime: ' + S.log.length + ' fish · ' + totalKg.toFixed(1) + ' kg · ' + totalCoins + ' coins earned';
}

// ---------- update ----------
function update(dt) {
  S.t += dt;
  for (const c of S.clouds) { c.x += c.v * dt; if (c.x > W + 160) { c.x = -160; c.y = rand(24, 150); } }
  for (const s of S.shadows) {
    s.x += s.dir * s.sp.speed * 0.35 * dt;
    s.phase += dt * 3;
    if (s.x > W - 40) s.dir = -1;
    if (s.x < PIER_X + 40) s.dir = 1;
  }
  S.ripples = S.ripples.filter((r) => { r.r += 46 * dt; r.a -= dt * 0.9; return r.a > 0; });

  if (S.mode === 'title' || S.mode === 'dayend') return;

  // day clock: 06:00 -> 19:00 in 150 seconds
  S.clockMin += dt * (13 * 60 / 150);
  if (S.clockMin >= 19 * 60) { S.clockMin = 19 * 60; endDay(); syncHud(); return; }
  syncHud();

  if (S.mode === 'aim') {
    if (S.charging) S.charge = clamp(S.charge + dt * 0.85, 0, 1);
  } else if (S.mode === 'flying') {
    const b = S.bobber;
    b.t += dt;
    b.x += b.vx * dt;
    b.vy += 620 * dt;
    b.y += b.vy * dt;
    if (b.y >= WATER_Y + 2 && b.vy > 0) landBobber();
  } else if (S.mode === 'waiting') {
    S.biteTimer -= dt;
    if (S.biteTimer < 0.9 && S.nibble === 0) { S.nibble = 1; sfx.nibble(); }
    if (S.biteTimer <= 0) startBite();
  } else if (S.mode === 'bite') {
    S.biteWindow -= dt;
    if (S.biteWindow <= 0) {
      S.bobber = null;
      S.mode = 'aim'; S.charge = 0;
      toast('It slipped the hook…', 1800);
      setHint('Too slow. Hold to cast again.');
    }
  } else if (S.mode === 'reeling') {
    const f = S.fish;
    const rod = RODS[S.rod];
    f.wiggle += dt * 6;
    f.surgeT -= dt;
    if (f.surgeT <= 0) { f.surge = rand(0.5, 1.0) * f.sp.strength; f.surgeT = rand(1.4, 2.8); }
    f.surge = Math.max(0, f.surge - dt * 0.55);
    if (S.holding) f.tension += dt * (0.55 + f.sp.strength * 0.35) + f.surge * dt * 0.8;
    else f.tension -= dt * 0.6;
    f.tension = clamp(f.tension, 0, 1.15);
    const lo = 0.5 - rod.band / 2, hi = 0.5 + rod.band / 2;
    if (f.tension >= lo && f.tension <= hi) f.dist -= dt * (0.16 / f.sp.strength);
    else if (f.tension < lo) f.dist += dt * 0.05; // slack: fish drifts off
    f.x = lerp(ANGLER.x + 90, S.bobber.x, clamp(f.dist, 0, 1));
    f.y = WATER_Y + 40 + Math.sin(f.wiggle) * 14 + f.dist * 50;
    if (f.tension >= 1.12) loseFish('The line snapped! Ease off when it surges.');
    else if (f.dist <= 0) landFish();
  }
}

// ---------- drawing ----------
function skyColors() {
  const t = clamp((S.clockMin - 6 * 60) / (13 * 60), 0, 1); // 0 dawn, 1 dusk
  const dawn = ['#ffd9a0', '#ffb27d', '#7ec8e3'];
  const noon = ['#bfe9ff', '#8fd3f4', '#5fb6dd'];
  const dusk = ['#ffb27d', '#ff8c69', '#4a6fa5'];
  const mix = (a, b) => {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = Math.round(lerp(pa >> 16 & 255, pb >> 16 & 255, t < 0.5 ? t * 2 : (t - 0.5) * 2));
    const g = Math.round(lerp(pa >> 8 & 255, pb >> 8 & 255, t < 0.5 ? t * 2 : (t - 0.5) * 2));
    const bl = Math.round(lerp(pa & 255, pb & 255, t < 0.5 ? t * 2 : (t - 0.5) * 2));
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  };
  const from = t < 0.5 ? dawn : noon, to = t < 0.5 ? noon : dusk;
  return [mix(from[0], to[0]), mix(from[1], to[1]), mix(from[2], to[2])];
}

function drawFishShape(x, y, sp, scale, dir, wiggle, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);
  ctx.globalAlpha = alpha;
  const tail = Math.sin(wiggle) * 6;
  // tail
  ctx.fillStyle = sp.color;
  ctx.beginPath();
  ctx.moveTo(-16, 0); ctx.lineTo(-30, -10 + tail); ctx.lineTo(-30, 10 + tail); ctx.closePath(); ctx.fill();
  // body
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 10, 0, 0, Math.PI * 2); ctx.fill();
  // belly
  ctx.fillStyle = sp.belly;
  ctx.beginPath();
  ctx.ellipse(2, 4, 16, 5.5, 0, 0, Math.PI); ctx.fill();
  // fin
  ctx.fillStyle = sp.color;
  ctx.beginPath();
  ctx.moveTo(-2, -8); ctx.lineTo(4, -16); ctx.lineTo(9, -7); ctx.closePath(); ctx.fill();
  // eye
  ctx.fillStyle = '#16323f';
  ctx.beginPath(); ctx.arc(13, -2, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function draw() {
  const [c0, c1, c2] = skyColors();
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, c0); sky.addColorStop(0.55, c1); sky.addColorStop(1, c2);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, WATER_Y);

  // sun travels the sky
  const dayT = clamp((S.clockMin - 360) / 780, 0, 1);
  const sunX = lerp(140, W - 140, dayT);
  const sunY = 190 - Math.sin(dayT * Math.PI) * 130;
  ctx.fillStyle = 'rgba(255, 214, 90, 0.35)';
  ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd65a';
  ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();

  // clouds
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const c of S.clouds) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 46 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + 30 * c.s, c.y + 4, 34 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x - 32 * c.s, c.y + 5, 30 * c.s, 11 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // distant headland
  ctx.fillStyle = 'rgba(70, 120, 110, 0.55)';
  ctx.beginPath();
  ctx.moveTo(W - 420, WATER_Y);
  ctx.quadraticCurveTo(W - 260, WATER_Y - 90, W - 120, WATER_Y - 40);
  ctx.quadraticCurveTo(W - 40, WATER_Y - 16, W, WATER_Y - 10);
  ctx.lineTo(W, WATER_Y); ctx.closePath(); ctx.fill();

  // water
  const water = ctx.createLinearGradient(0, WATER_Y, 0, H);
  water.addColorStop(0, '#3d9db8');
  water.addColorStop(0.35, '#2b7f9e');
  water.addColorStop(1, '#14455f');
  ctx.fillStyle = water;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // depth zone hints
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(PIER_X + (W - PIER_X) * 0.34, WATER_Y, 2, H - WATER_Y);
  ctx.fillRect(PIER_X + (W - PIER_X) * 0.68, WATER_Y, 2, H - WATER_Y);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '12px Trebuchet MS';
  ctx.fillText('SHALLOWS', PIER_X + 24, WATER_Y + 22);
  ctx.fillText('MID-WATER', PIER_X + (W - PIER_X) * 0.42, WATER_Y + 22);
  ctx.fillText('DEEP COVE', PIER_X + (W - PIER_X) * 0.78, WATER_Y + 22);

  // sun glitter + waves
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const y = WATER_Y + 18 + i * 46;
    ctx.beginPath();
    for (let x = PIER_X; x <= W; x += 24) {
      const yy = y + Math.sin(x * 0.02 + S.t * 1.6 + i) * 3;
      if (x === PIER_X) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // fish shadows
  for (const s of S.shadows) drawFishShape(s.x, s.y, s.sp, s.size, s.dir, s.phase, 0.28);

  // ripples
  for (const r of S.ripples) {
    ctx.strokeStyle = 'rgba(255,255,255,' + Math.max(0, r.a) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // pier
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(0, WATER_Y - 14, PIER_X + 26, 14);
  ctx.fillStyle = '#6f4525';
  for (let x = 6; x < PIER_X + 20; x += 26) ctx.fillRect(x, WATER_Y - 14, 3, 14);
  ctx.fillRect(24, WATER_Y, 12, 130);
  ctx.fillRect(PIER_X - 6, WATER_Y, 12, 150);
  // lantern post
  ctx.fillStyle = '#5d3c1f';
  ctx.fillRect(28, WATER_Y - 92, 6, 78);
  ctx.fillStyle = '#ffd65a';
  ctx.fillRect(20, WATER_Y - 108, 22, 18);
  ctx.strokeStyle = '#5d3c1f'; ctx.strokeRect(20, WATER_Y - 108, 22, 18);

  // angler
  drawAngler();

  // bobber + line + fish (while reeling, the line runs straight to the fish)
  if (S.bobber && S.mode !== 'reeling') {
    const b = S.bobber;
    const tipX = ANGLER.x + 74, tipY = ANGLER.y - 34;
    ctx.strokeStyle = 'rgba(253,246,227,0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    const sag = b.landed ? 26 : 8;
    ctx.quadraticCurveTo((tipX + b.x) / 2, Math.min(tipY, b.y) + sag, b.x, b.y);
    ctx.stroke();
    // bobber
    const dip = S.mode === 'bite' ? 7 : S.mode === 'waiting' && S.nibble ? Math.sin(S.t * 14) * 2.2 : Math.sin(S.t * 2.4) * 1.6;
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.arc(b.x, b.y + dip, 7, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fdf6e3';
    ctx.beginPath(); ctx.arc(b.x, b.y + dip, 7, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#16323f';
    ctx.fillRect(b.x - 1.5, b.y + dip - 13, 3, 7);
    if (S.mode === 'bite') {
      ctx.fillStyle = '#e4572e';
      ctx.font = 'bold 44px Trebuchet MS';
      ctx.fillText('!', b.x - 6, b.y - 34 + Math.sin(S.t * 16) * 3);
    }
  }

  if (S.mode === 'reeling' && S.fish) {
    const f = S.fish;
    drawFishShape(f.x, f.y, f.sp, 1.5, -1, f.wiggle, 0.95);
    // line to fish
    ctx.strokeStyle = 'rgba(253,246,227,0.9)';
    ctx.beginPath();
    ctx.moveTo(ANGLER.x + 74, ANGLER.y - 34);
    ctx.lineTo(f.x + 24, f.y - 4);
    ctx.stroke();
    drawTensionMeter(f);
    // fish label
    ctx.fillStyle = 'rgba(22,50,63,0.85)';
    const label = f.sp.name + ' · ' + f.weight.toFixed(1) + ' kg';
    ctx.font = 'bold 17px Trebuchet MS';
    const tw = ctx.measureText(label).width + 22;
    ctx.beginPath();
    ctx.roundRect(f.x - tw / 2, f.y - 58, tw, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#fdf6e3';
    ctx.fillText(label, f.x - tw / 2 + 11, f.y - 38);
  }

  // charge meter
  if (S.mode === 'aim' && (S.charging || S.charge > 0)) {
    const bx = ANGLER.x + 96, by = ANGLER.y - 120, bw = 190;
    ctx.fillStyle = 'rgba(22,50,63,0.8)';
    ctx.beginPath(); ctx.roundRect(bx - 8, by - 26, bw + 16, 52, 10); ctx.fill();
    ctx.fillStyle = '#fdf6e3';
    ctx.font = 'bold 13px Trebuchet MS';
    ctx.fillText('CAST POWER', bx, by - 10);
    ctx.fillStyle = '#33566b';
    ctx.fillRect(bx, by, bw, 14);
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#7fd4c1'); g.addColorStop(0.6, '#f2b705'); g.addColorStop(1, '#e4572e');
    ctx.fillStyle = g;
    ctx.fillRect(bx, by, bw * S.charge, 14);
    // predicted landing marker
    const power = clamp(S.charge, 0.08, 1) * RODS[S.rod].power;
    const lx = PIER_X + 90 + power * (W - PIER_X - 170);
    ctx.strokeStyle = 'rgba(253,246,227,0.9)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(lx, WATER_Y - 26); ctx.lineTo(lx, WATER_Y + 16); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fdf6e3';
    ctx.font = 'bold 13px Trebuchet MS';
    ctx.fillText(zoneName(depthZone(lx)), lx - 24, WATER_Y - 34);
  }

  if (S.paused) {
    ctx.fillStyle = 'rgba(10,34,48,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fdf6e3';
    ctx.font = 'bold 44px Trebuchet MS';
    ctx.fillText('Paused — press P to resume', W / 2 - 300, H / 2);
  }
}

function drawAngler() {
  const x = ANGLER.x, y = ANGLER.y;
  // legs + boots
  ctx.fillStyle = '#33566b';
  ctx.fillRect(x - 10, y + 58, 9, 34);
  ctx.fillRect(x + 3, y + 58, 9, 34);
  ctx.fillStyle = '#5d3c1f';
  ctx.fillRect(x - 13, y + 90, 14, 6);
  ctx.fillRect(x + 2, y + 90, 14, 6);
  // coat
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.roundRect(x - 15, y + 8, 32, 54, 8); ctx.fill();
  // head + hat
  ctx.fillStyle = '#f2c094';
  ctx.beginPath(); ctx.arc(x + 2, y - 4, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2b705';
  ctx.beginPath(); ctx.ellipse(x + 2, y - 12, 19, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(x - 8, y - 24, 20, 12);
  // arm + rod (rod bends with charge / tension)
  let bend = 0;
  if (S.mode === 'aim') bend = S.charge * 14;
  if (S.mode === 'reeling' && S.fish) bend = 8 + S.fish.tension * 22;
  ctx.strokeStyle = '#f2c094';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(x + 12, y + 22); ctx.lineTo(x + 34, y + 12); ctx.stroke();
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 26, y + 16);
  ctx.quadraticCurveTo(x + 58, y - 22 + bend * 0.4, x + 74, y - 34 + bend);
  ctx.stroke();
}

function drawTensionMeter(f) {
  const rod = RODS[S.rod];
  const bx = W / 2 - 260, by = 26, bw = 520, bh = 26;
  ctx.fillStyle = 'rgba(22,50,63,0.85)';
  ctx.beginPath(); ctx.roundRect(bx - 14, by - 30, bw + 28, 86, 12); ctx.fill();
  ctx.fillStyle = '#fdf6e3';
  ctx.font = 'bold 15px Trebuchet MS';
  ctx.fillText('LINE TENSION — keep the needle in the green', bx, by - 10);
  // track
  ctx.fillStyle = '#33566b';
  ctx.fillRect(bx, by, bw, bh);
  const lo = 0.5 - rod.band / 2, hi = 0.5 + rod.band / 2;
  ctx.fillStyle = '#57cc99';
  ctx.fillRect(bx + bw * lo, by, bw * (hi - lo), bh);
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(bx + bw * 0.92, by, bw * 0.08, bh);
  // needle
  const nx = bx + bw * clamp(f.tension, 0, 1);
  ctx.fillStyle = '#fdf6e3';
  ctx.beginPath();
  ctx.moveTo(nx - 7, by - 4); ctx.lineTo(nx + 7, by - 4); ctx.lineTo(nx, by + 8); ctx.closePath(); ctx.fill();
  ctx.fillRect(nx - 2, by, 4, bh);
  // progress to shore
  ctx.fillStyle = '#9fd3dd';
  ctx.font = '13px Trebuchet MS';
  ctx.fillText('Distance to pier', bx, by + bh + 20);
  ctx.fillStyle = '#33566b';
  ctx.fillRect(bx + 130, by + bh + 8, bw - 130, 10);
  ctx.fillStyle = '#f2b705';
  ctx.fillRect(bx + 130, by + bh + 8, (bw - 130) * (1 - clamp(f.dist, 0, 1)), 10);
}

// ---------- input ----------
function pressDown() {
  if (S.mode === 'aim') { S.charging = true; }
  else if (S.mode === 'bite') { hookFish(); }
  else if (S.mode === 'reeling') { S.holding = true; }
}
function pressUp() {
  if (S.mode === 'aim' && S.charging) { S.charging = false; castBobber(); }
  S.holding = false;
}
cv.addEventListener('mousedown', (e) => { e.preventDefault(); pressDown(); });
window.addEventListener('mouseup', pressUp);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) pressDown(); }
  if (e.code === 'KeyP' && S.mode !== 'title') S.paused = !S.paused;
  if (e.code === 'KeyL') {
    const ov = el('overlay-log');
    if (ov.classList.contains('hidden')) { renderLog(); ov.classList.remove('hidden'); }
    else ov.classList.add('hidden');
  }
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space') pressUp(); });

el('btn-start').addEventListener('click', () => { audio(); startDay(); });
el('btn-log-close').addEventListener('click', () => el('overlay-log').classList.add('hidden'));
el('btn-shop-done').addEventListener('click', () => { S.day += 1; startDay(); });
el('btn-sound').addEventListener('click', () => { S.sound = !S.sound; syncHud(); });

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!S.paused && !S.frozen) update(dt);
  draw();
  if (performance.now() > S.toastUntil) el('toast').classList.add('hidden');
  requestAnimationFrame(frame);
}

// ---------- demo scenes for screenshots ----------
function setupDemo() {
  if (!DEMO_SCENE) return;
  document.body.classList.add('shot');
  S.sound = false;
  el('overlay-title').classList.add('hidden');
  S.day = 2; S.coins = 137; S.caughtToday = 4; S.rod = 1; S.bait = 1;
  S.log = [
    { name: 'Sun Perch', rarity: 'Common', weight: 0.9, coins: 7, day: 1 },
    { name: 'Reed Carp', rarity: 'Common', weight: 2.4, coins: 10, day: 1 },
    { name: 'Glass Pike', rarity: 'Uncommon', weight: 3.8, coins: 21, day: 2 },
    { name: 'Emberfin', rarity: 'Rare', weight: 5.6, coins: 48, day: 2 },
  ];
  if (DEMO_SCENE === 'cover') {
    S.mode = 'reeling'; S.clockMin = 10 * 60 + 20;
    S.bobber = { x: 880, y: WATER_Y + 4, landed: true };
    S.fish = { sp: SPECIES[6], weight: 5.6, dist: 0.45, tension: 0.52, surge: 0, surgeT: 9, x: 640, y: WATER_Y + 90, wiggle: 2.2 };
    setHint('Hold to pull, release to ease. Keep the needle in the green!');
  } else if (DEMO_SCENE === 'bite') {
    S.mode = 'bite'; S.clockMin = 7 * 60 + 40; S.biteWindow = 99;
    S.bobber = { x: 760, y: WATER_Y + 4, landed: true };
    S.ripples.push({ x: 760, y: WATER_Y + 6, r: 26, a: 0.7 });
    setHint('NOW! Click or press Space to hook it!');
  } else if (DEMO_SCENE === 'reel') {
    S.mode = 'reeling'; S.clockMin = 16 * 60 + 10;
    S.bobber = { x: 1010, y: WATER_Y + 4, landed: true };
    S.fish = { sp: SPECIES[7], weight: 9.4, dist: 0.7, tension: 0.78, surge: 0.4, surgeT: 9, x: 880, y: WATER_Y + 120, wiggle: 4.1 };
    setHint('Hold to pull, release to ease. Keep the needle in the green!');
  } else if (DEMO_SCENE === 'shop') {
    S.mode = 'dayend'; S.clockMin = 19 * 60;
    S.caughtToday = 4;
    endDay();
  }
  syncHud();
  // freeze gameplay in demo scenes so screenshots are stable
  S.frozen = true;
  draw();
}
setupDemo();
syncHud();
requestAnimationFrame(frame);

// exposed for automated screenshot capture
window.__game = S;
