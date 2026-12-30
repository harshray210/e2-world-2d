/* E2 World 2D: the game. A top-down walk, drive and boat ride across the E2 island. */
(() => {
  'use strict';
  const A = E2Art, C = E2Chars, W = E2World, T = 16, K = A.classes;
  const $ = s => document.querySelector(s);
  const cv = $('#game'), sg = cv.getContext('2d');
  let g = sg;
  /* The world renders into an offscreen canvas at game resolution and is
     blitted to the screen once per frame (review item 12); name tags are
     drawn afterwards, straight onto the screen canvas. */
  const wcv = document.createElement('canvas'), wg = wcv.getContext('2d');
  const MAIN = ['dave', 'harsh', 'sam', 'raj', 'erm', 'dinesh', 'chadwick', 'jishal'], FACES = ['dave', 'harsh', 'sam', 'sally', 'dinesh', 'chadwick', 'marty', 'jen', 'jah']; const TITLE = ['dave', 'harsh', 'sam', 'raj', 'erm', 'ralph'];
  let Z = 3, VW = 400, VH = 230, M = null, WW = 0, WH = 0;
  let zoomF = parseFloat(localStorage.getItem('e2w2d-zoom')) || 1; // Cmd +/-/0 view zoom
  // Paint campus labels at game resolution so the source art's lettering cannot blur when scaled down.
  const campusSigns = {
    hall: [51, 61, 42, 9, 'STARVARD', '#54232a', '#f0bf61'],
    sv1: [28, 22, 24, 8, 'LABS', '#54232a', '#f0bf61'],
    sv2: [25, 22, 30, 8, 'VR LAB', '#263f59', '#84cfee'],
    sv3: [16, 22, 44, 9, 'HUMANITIES', '#54232a', '#f0bf61'],
    sv4: [21, 22, 34, 9, 'SCIENCE', '#54232a', '#f0bf61']
  };
  const signGlyphs = { A:'010101111101101', B:'110101110101110', C:'011100100100011', D:'110101101101110', E:'111100110100111', H:'101101111101101', I:'111010010010111', L:'100100100100111', M:'101111111101101', N:'110101101101101', R:'110101110101101', S:'011100010001110', T:'111010010010010', U:'101101101101111', V:'101101101101010', ' ':'000000000000000' };
  function drawCampusSign(b) {
    const sign = campusSigns[b.id]; if (!sign) return;
    const [sx, sy, sw, sh, label, bg, ink] = sign, x = Math.round(b.x + sx - cam.x), y = Math.round(b.y + sy - cam.y);
    g.fillStyle = ink; g.fillRect(x, y, sw, sh);
    g.fillStyle = bg; g.fillRect(x + 1, y + 1, sw - 2, sh - 2);
    g.fillStyle = ink;
    let tx = x + Math.floor((sw - (label.length * 4 - 1)) / 2), ty = y + Math.floor((sh - 5) / 2);
    for (const ch of label) { const glyph = signGlyphs[ch] || signGlyphs[' ']; for (let i = 0; i < 15; i++) if (glyph[i] === '1') g.fillRect(tx + i % 3, ty + Math.floor(i / 3), 1, 1); tx += 4; }
  }

  /* ---------- save ---------- */
  const S = { id: null, x: W.START[0], y: W.START[1], found: [], met: [], sound: true, done: false };
  try { Object.assign(S, JSON.parse(localStorage.getItem('e2world2d') || '{}')); } catch (e) {}
  /* the Nov 23 2026 west ocean extension moved every world x by +576: shift a saved position once (Dave's call: grow the ocean 15% west) */
  try { const wv = localStorage.getItem('e2w2d-wv'); if (wv !== '2') { if (S.id) S.x += wv === '1' ? 576 : 1152; localStorage.setItem('e2w2d-wv', '2'); } } catch (e) {}
  /* ---------- who are you, really: Discord login (e2-auth) ----------
     Character selection is OPEN: anyone can play as anyone, no locks, no
     grayed-out cards. (Dave's call, Nov 21 2026, reversing the Nov 20
     lockdown.) The Discord login still verifies identity against
     openarcade-api /api/session, and the things tied to the ACCOUNT stay
     tied to it, not to the picked character: the Tippy wallet and the
     Welcome Coin pay the logged-in account, inventory syncs only when you
     play as your own character, and the Builder Hammer is granted only to
     Dave's and Harsh's verified accounts. */
  const REAL_IDS = { dave: '1559894536560316533', harsh: '868036806585761823', sam: '1561759370096803942' };
  const AUTH_API = 'https://openarcade-api.dlaneycreative.workers.dev';
  const AUTH_BASE = 'https://e2-auth.dlaneycreative.workers.dev';
  let auth = null, authPending = true, wantStart = null, defPending = false;
  window.E2Verified = () => auth;
  window.E2Login = () => authLogin();
  function charLocked(id) { return false; } // selection is open for everyone (Dave, Nov 21 2026); identity checks live at the wallet, sync and hammer, not at the pick screen
  function ssoBridge(type, replyType, budgetMs) {
    return new Promise(resolve => {
      let done = false; const iframe = document.createElement('iframe');
      iframe.style.display = 'none'; iframe.setAttribute('aria-hidden', 'true');
      const finish = v => { if (done) return; done = true; removeEventListener('message', onMsg); if (iframe.parentNode) iframe.parentNode.removeChild(iframe); resolve(v); };
      const onMsg = ev => { if (ev.origin !== AUTH_BASE) return; const d = ev.data || {}; if (d.type === replyType) finish(d); };
      addEventListener('message', onMsg);
      iframe.addEventListener('load', () => { try { iframe.contentWindow.postMessage({ type }, AUTH_BASE); } catch (e) {} });
      iframe.src = AUTH_BASE + '/auth/bridge';
      (document.body || document.documentElement).appendChild(iframe);
      setTimeout(() => finish(null), budgetMs);
    });
  }
  const ssoFetchToken = () => ssoBridge('e2-sso:get', 'e2-sso:token', 3500).then(d => (d && typeof d.token === 'string') ? d.token : '');
  function discName() { if (!auth || !auth.name) return ''; const w = String(auth.name).split(/\s+/).find(t => /[A-Za-z0-9]/.test(t)) || ''; const n = w.slice(0, 16); return n ? n.charAt(0).toUpperCase() + n.slice(1) : ''; }
  function updateAuthUI() {
    const line = $('#authLine'), btn = $('#authBtn');
    if (line) line.textContent = auth ? ('Logged in as ' + auth.name + '.') : 'Pick anyone you like. Log in with Discord for your Tippy wallet.';
    if (btn) btn.textContent = auth ? 'Log out' : 'Log in with Discord';
  }
  async function authVerify(tok) {
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch(AUTH_API + '/api/session', { headers: { Authorization: 'Bearer ' + tok }, signal: ctl.signal });
      clearTimeout(to);
      if (!r.ok) throw new Error('bad session');
      const data = await r.json(), uid = String((data.profile || {}).uid || '');
      const charId = Object.keys(REAL_IDS).find(k => REAL_IDS[k] === uid) || null;
      auth = { uid, charId, name: (data.profile || {}).global_name || (data.profile || {}).username || 'player', tok };
      pullInv(); // a login that lands after start still merges the profile inventory before anything pushes
    } catch (e) { auth = null; try { localStorage.removeItem('oa_token'); } catch (err) {} return false; }
    authPending = false; updateAuthUI();
    if (window.E2PaintTippy) window.E2PaintTippy();
    if (!$('#title').hidden) title();
    if (wantStart && !charLocked(wantStart)) { const w = wantStart; wantStart = null; start(w); }
    if (defPending && auth.charId && C.CAST[auth.charId] && S.id !== auth.charId) { defPending = false; defStartAs(auth.charId); }
    return true;
  }
  async function authBoot() {
    let tok = '';
    const m = /#t=([^&]+)/.exec(location.hash || '');
    if (m) { tok = decodeURIComponent(m[1]); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
    if (!tok) { try { tok = localStorage.getItem('oa_token') || ''; } catch (e) {} }
    if (tok) { try { localStorage.setItem('oa_token', tok); } catch (e) {} if (await authVerify(tok)) return; }
    const hub = await ssoFetchToken();
    if (hub) { try { localStorage.setItem('oa_token', hub); } catch (e) {} if (await authVerify(hub)) return; }
    authPending = false; updateAuthUI();
  }
  function authLogin() {
    const pop = window.open(AUTH_BASE + '/auth/login?to=openarcade', 'e2login', 'width=520,height=660');
    let tries = 0;
    const iv = setInterval(async () => {
      tries++;
      if (tries > 48 || (pop && pop.closed && tries > 20)) { clearInterval(iv); return; }
      const tok = await ssoFetchToken();
      if (tok) { clearInterval(iv); try { localStorage.setItem('oa_token', tok); } catch (e) {} if (pop && !pop.closed) { try { pop.close(); } catch (err) {} } if (await authVerify(tok)) banner('Logged in as ' + auth.name, 'Welcome back', 2400); }
    }, 2500);
  }
  function authLogout() {
    auth = null; wantStart = null;
    try { localStorage.removeItem('oa_token'); } catch (e) {}
    ssoBridge('e2-sso:clear', 'e2-sso:cleared', 1200);
    updateAuthUI();
    if (window.E2PaintTippy) window.E2PaintTippy();
  }
  function pickChar(id) { start(id); }
  /* /1 fast door fix (Dave, Dec 5 2026): the link default (?play=dave&def=1) must never override a verified Discord login. A signed-in player spawns as their OWN character, and their chat name follows their Discord name. */
  function defStartAs(id) { start(id); const dn = discName(); if (dn) { try { window.dispatchEvent(new CustomEvent('e2nick', { detail: dn })); } catch (e) {} } } // everyone is selectable, always (Dave, Nov 21 2026)

  const save = () => { try { localStorage.setItem('e2world2d', JSON.stringify(S)); } catch (e) {} };

  /* ---------- sound ---------- */
  let AC = null; const music = $('#music');
  function tone(f, d, type = 'square', v = .05, slide = 0) {
    if (!S.sound) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), a = AC.createGain(), t = AC.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a); a.connect(AC.destination); o.start(t); o.stop(t + d); } catch (e) {}
  }
  const sfx = { talk: () => tone(520 + Math.random() * 120, .05, 'square', .025), door: () => { tone(220, .12, 'triangle', .08); setTimeout(() => tone(330, .14, 'triangle', .08), 90); }, car: () => tone(110, .3, 'sawtooth', .05, 120), out: () => tone(240, .15, 'sawtooth', .04, -120), found: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, .18, 'square', .05), i * 90)), meet: () => [659, 880].forEach((f, i) => setTimeout(() => tone(f, .14, 'triangle', .08), i * 100)), win: () => [523, 659, 784, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(f, .22, 'square', .05), i * 130)) };
  function setSound(on) { S.sound = on; $('#bSound').classList.toggle('off', !on); try { if (on && playing) { music.volume = .32; music.play().catch(() => {}); } else music.pause(); } catch (e) {} save(); }
  /* One shared audio context for every file (review item F): shop and
     castle sounds used to spin up their own contexts and ignore the mute.
     E2Audio.ctx() returns the shared context, or null when sound is off. */
  window.E2Audio = { ctx() { if (!S.sound) return null; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; } catch (e) { return null; } } };
  /* Monster truck engine (Dave, Nov 30 2026): a low rumble while you drive
     a monster truck, pitch and volume following speed, on the shared
     context so the sound toggle mutes it like everything else. */
  let eng = null;
  function engineTick() {
    const c = P.car, on = !!(c && c.kind === 'monster' && S.sound);
    if (!on) {
      if (eng) { const e = eng; eng = null; try { const t = AC.currentTime; e.g.gain.cancelScheduledValues(t); e.g.gain.setTargetAtTime(0, t, .06); setTimeout(() => { try { e.o1.stop(); e.o2.stop(); } catch (err) {} }, 400); } catch (err) {} }
      return;
    }
    const ctx = window.E2Audio && E2Audio.ctx(); if (!ctx) return;
    if (!eng) {
      try {
        const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 300; f.Q.value = 2; g.gain.value = 0;
        o1.connect(f); o2.connect(f); f.connect(g); g.connect(ctx.destination); o1.start(); o2.start();
        eng = { o1, o2, f, g };
      } catch (e) { return; }
    }
    const sp = Math.min(1, Math.abs(c.v) / 215), t = ctx.currentTime;
    const fr = 42 + sp * 88 + (Math.abs(c.v) > 4 ? Math.sin(performance.now() / 90) * 2.5 : 0);
    eng.o1.frequency.setTargetAtTime(fr, t, .05);
    eng.o2.frequency.setTargetAtTime(fr * .5 + 1, t, .05);
    eng.f.frequency.setTargetAtTime(280 + sp * 520, t, .08);
    eng.g.gain.setTargetAtTime(.015 + sp * .075, t, .09);
  }

  /* ---------- world set-up ---------- */
  let rects = [], rectGrid = new Map(), treeGrid = new Map(), statics = [], cars = [], npcs = [], doors = [], grounds = [], spots = [];
  /* extra art: painted scenes and rooms, and extras.webp (56 x 53 cells: row 0 the dirt bike in 8 directions, rows 1 and 2 Rex the dino) */
  const imgCache = {};
  function imgSrc(n) { return (window.E2ART && window.E2ART[n]) || n; }
  const img = n => { const key = String(n); if (imgCache[key]) return imgCache[key]; const i = new Image(); i.src = imgSrc(n); imgCache[key] = i; return i; };
  function ensureRoomBg(rm) {
    if (!rm || !rm.bg) return;
    if (rm.im && ok(rm.im)) return;
    const now = performance.now();
    if (rm._bgNext && now < rm._bgNext) return;
    rm._bgNext = now + 700;
    rm._bgTries = (rm._bgTries || 0) + 1;
    const src = imgSrc(rm.bg) + (rm._bgTries > 1 ? ((String(rm.bg).includes('?') ? '&' : '?') + 'r=' + rm._bgTries) : '');
    const im = new Image();
    im.onload = () => { rm.im = im; };
    im.src = src;
    rm.im = im;
  }
  const ok = i => i && i.complete && i.naturalWidth > 0, EW = 56, EH = 53, extras = img('extras.webp'), animals = img('animals.webp');
  const mkSpot = (q, ox, oy, k, src, rm) => ({ x: ox + q[0] * k, y: oy + q[1] * k, r: q[2], label: q[3], what: q[4], name: q[5], lines: q[6], li: 0, fs: q[7], meet: q[8], snd: q[9], k, src, room: rm });
  function spotFace(sp) { if (sp.name === 'me') return face(S.id); if (typeof sp.fs === 'string') return face(sp.fs); if (sp.fc || !sp.fs || !ok(sp.src.im)) return sp.fc || ''; const [c, cg] = A.mk(108, 108), [x, y, w, h] = sp.fs, kk = sp.src.im.naturalWidth / sp.src.ref[0], s = Math.min(108 / w, 108 / h); cg.fillStyle = '#2a2440'; cg.fillRect(0, 0, 108, 108); cg.drawImage(sp.src.im, x * kk, y * kk, w * kk, h * kk, (108 - w * s) / 2, (108 - h * s) / 2, w * s, h * s); return sp.fc = c.toDataURL(); }
  const FARMROW = { chicken: 0, cow: 1, pig: 2, sheep: 3, llama: 4 };   // llama row 4 does not exist in animals.webp: drawCritter draws it from the llama prop instead
  const CRITIMG = {}; function critImg(kind, pose) { const kk = kind + ':' + pose; if (!CRITIMG[kk]) CRITIMG[kk] = img('up/' + (kind === 'dino' ? 'rex' : kind) + '-' + pose + '.webp'); return CRITIMG[kk]; }   // the Dec 2026 critter masters, sliced by lane-c/slice-critters.py: front/right/back poses per kind (left flips the right pose)
  const critterFaceCache = {}; function critterFace(kind) { kind = kind || 'dino'; if (critterFaceCache[kind] !== undefined) return critterFaceCache[kind]; let url = ''; if (kind === 'dino') { if (ok(extras)) { const [c, cg] = A.mk(108, 108); cg.fillStyle = '#8fd0f6'; cg.fillRect(0, 0, 108, 108); cg.fillStyle = '#6fc24e'; cg.fillRect(0, 78, 108, 30); cg.drawImage(extras, 6, EH + 8, 44, 44, 0, 0, 108, 108); url = c.toDataURL(); } } else if (FARMROW[kind] !== undefined && (ok(critImg(kind, 'front')) || ok(animals))) { const [c, cg] = A.mk(108, 108); cg.fillStyle = '#8fd0f6'; cg.fillRect(0, 0, 108, 108); cg.fillStyle = '#6fc24e'; cg.fillRect(0, 78, 108, 30); const fim = critImg(kind, 'front'); if (ok(fim)) { const fs = Math.min(88 / fim.naturalWidth, 96 / fim.naturalHeight), fw = Math.round(fim.naturalWidth * fs), fh = Math.round(fim.naturalHeight * fs); cg.drawImage(fim, Math.round((108 - fw) / 2), 104 - fh, fw, fh); } else cg.drawImage(animals, 0, FARMROW[kind] * 32, 32, 32, 11, 8, 86, 86); url = c.toDataURL(); } critterFaceCache[kind] = url; return url; }
  const cellKey = (cx, cy) => cx * 4096 + cy;
  function addRect(x, y, w, h, o) { const r = Object.assign({ x, y, w, h }, o); rects.push(r); for (let cx = (x >> 6); cx <= ((x + w) >> 6); cx++) for (let cy = (y >> 6); cy <= ((y + h) >> 6); cy++) { const k = cellKey(cx, cy); let a = rectGrid.get(k); if (!a) rectGrid.set(k, a = []); a.push(r); } return r; }
  const tileAt = (x, y) => { const tx = x >> 4, ty = y >> 4; return tx < 0 || ty < 0 || tx >= M.w || ty >= M.h ? 0 : M.tiles[ty * M.w + tx]; };
  const inWalk = (x, y) => { const ws = W.WALKABLE; for (let i = 0; i < ws.length; i++) { const r = ws[i]; if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return true; } return false; };
  function rectHit(x, y) { const a = rectGrid.get(cellKey(x >> 6, y >> 6)); if (a) for (const r of a) if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return r; return null; }
  function treeHit(x, y, rad) { const cx = x >> 5, cy = y >> 5; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = treeGrid.get(cellKey(cx + i, cy + j)); if (a) for (const t of a) if (!treeIsDown(t) && (t[0] - x) ** 2 + (t[1] - y) ** 2 < rad * rad) return true; } return false; }
  /* Run-over trees (Dave, Nov 22 2026): the monster truck and Rex flatten trees flat; a flattened tree stops blocking and regrows after 30 seconds. */
  /* the flatten time rides on the tree itself (t[3]): no Map, no string keys (review item 9) */
  function treeIsDown(t) { const u = t[3]; if (!u) return false; if (Date.now() - u > 30000) { t[3] = 0; return false; } return true; }
  function flattenTrees(x, y, R) { const cx = x >> 5, cy = y >> 5, now = Date.now(); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const a = treeGrid.get(cellKey(cx + i, cy + j)); if (a) for (const t of a) { if (Math.abs(t[0] - x) < R && Math.abs(t[1] - y) < R * .8 && !treeIsDown(t)) { t[3] = now; if (Math.hypot(t[0] - P.x, t[1] - P.y) < 230) tone(120, .1, 'triangle', .12, -60); } } } }

  let room = null; // null = the island, else a room from W.ROOMS
  let swimOK = false; // true only while the player's own on-foot move is tested: the player can swim, NPCs and critters cannot
  let carOK = false; // true only while a mover's own move is tested and that mover is already inside a vehicle's box: it can always walk out (the ferry dock trap, Dave, Nov 22 2026)
  function inWater(x, y) { if (!room || !room.waterW) return false; for (const r of room.waterW) if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return true; return false; }
  function solid(x, y, mode) { // mode: 0 walking, 1 driving, 2 boat
    x = Math.floor(x); y = Math.floor(y);
    if (room && room.walk) { const tx = x >> 4, ty = y >> 4; if (tx < 0 || ty < 0 || tx >= room.w || ty >= room.h || !room.walk[ty * room.w + tx] || room.walk[ty * room.w + tx] === 4) return true; for (const r of room.solids) if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return true; return false; }
    if (room) { const I = room.in || [16, 40, 16]; if (x < I[0] || y < I[1] || x >= room.w * T - I[2] || y >= room.h * T - 4) return !(y >= room.h * T - 4 && y < room.h * T + 6 && Math.abs(x - (room.dx || room.w * 8)) < (room.exitW || 30)); if (room.waterW) for (const r of room.waterW) if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return !(mode === 0 && swimOK); for (const r of room.solids) if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return true; if (room.walls) for (const [wx, wy, ww, wh] of room.walls) if (x >= wx && x < wx + ww && y >= wy && y < wy + wh + 4) return true; return false; }
    const c = tileAt(x, y), walk = inWalk(x, y);
    if (mode === 3) return x < 8 || y < 8 || x > WW - 8 || y > WH - 8;
    if (mode === 2) return !(c <= K.LAKE) || walk || !!rectHit(x, y) || x < 8 || y < 8 || x > WW - 8 || y > WH - 8;
    if (mode === 0 && swimOK && (x < 8 || y < 8 || x > WW - 8 || y > WH - 8)) return true;
    if (!walk && ((c >= K.ROCK && mode !== 0) || (c <= K.LAKE && !(mode === 0 && swimOK)))) /* Dave, Nov 30 2026: on foot you can climb the mountain, rock and snow are walkable when walking (mode 0); cars still cannot */ { if (!((window.E2Euro && E2Euro.ferryNoSwim && E2Euro.ferryNoSwim(x, y, mode)) || (window.E2Frost && E2Frost.ferryNoSwim && E2Frost.ferryNoSwim(x, y)))) return true; } // Frosthaven: ferry terminal no-swim zones, same as Euroville
    if (rectHit(x, y)) return true;
    return mode ? false : treeHit(x, y, 4); // cars slip between the trees, so the whole island is drivable
  }
  const DIRNAMES = ['down', 'left', 'right', 'up'];
  const CORN8 = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]];
  function carAt(x, y, except) { for (const c of cars) { if (c === except || c.room !== room) continue; const spr = c.spr[DIRNAMES[c.dir]] || c.spr.down, gs = (room && room.carScale && c.spr.right && c.spr.right.width <= 44) ? room.carScale : 1, hw = Math.max(9, Math.round(spr.width * gs / 2) - 3), hh = Math.max(7, Math.round(spr.height * gs / 2) - 5); if (Math.abs(x - c.x) < hw && Math.abs(y - (c.y - 5)) < hh) return c; } return null; }
  function carBoxHit(x, y, hw, hh, self) { for (const c of cars) { if (c === self || c.room !== room) continue; if (self && (self.kind === 'monster' || self.kind === 'dino') && !c.remote && !c.boat && !c.balloon && !c.fly && c.kind !== 'ferry' && c.kind !== 'monster' && c.kind !== 'foodtruck') continue; // monster trucks and Rex the T-Rex roll OVER smaller vehicles instead of stopping on them (Dave, Nov 23 2026): flattenCarsAt does the squashing; only monsters, the food truck, the plane, boats and the ferry stay solid
  const spr = c.spr[DIRNAMES[c.dir]] || c.spr.down, hw2 = Math.max(9, (spr.width >> 1) - 3), hh2 = Math.max(7, (spr.height >> 1) - 5); if (Math.abs(x - c.x) < hw + hw2 && Math.abs(y - (c.y - 5)) < hh + hh2) return true; } return false; }
  function blocked(x, y, hw, hh, mode, self) { for (let i = 0; i < 8; i++) { const px = x + CORN8[i][0] * hw, py = y + CORN8[i][1] * hh; if (solid(px, py, mode)) return true; } if (mode !== 3 && !room && !carOK && carBoxHit(x, y, hw, hh, self)) return true; return false; }
  function freeSpot(x, y, hw, hh, mode, self, max = 160) { if (!blocked(x, y, hw, hh, mode, self)) return [x, y]; for (let r = 8; r <= max; r += 8) for (let a = 0; a < 16; a++) { const px = x + Math.cos(a * Math.PI / 8) * r, py = y + Math.sin(a * Math.PI / 8) * r; if (!blocked(px, py, hw, hh, mode, self)) return [Math.round(px), Math.round(py)]; } return null; }

  function setup(map) {
    const dec = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
    M = { w: map.w, h: map.h, tiles: dec(map.tiles), band: dec(map.band), rail: map.rail, tun: [302, 384], decals: W.DECALS.concat(W.WALLS.map(([x, y, w, h]) => ({ t: 'wall', x, y, w, h }))) };
    { /* keep the island drivable: a gravel cutting follows the railway through the mountains, and stray boulders become grass */
      const tl = M.tiles, w = M.w, h = M.h;
      for (const [x, y] of M.rail) { const tx = x >> 4, ty = y >> 4; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = tx + dx, Y = ty + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && tl[Y * w + X] >= K.ROCK) tl[Y * w + X] = K.PATH; } }
      const seen = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) if (tl[i] >= K.ROCK && !seen[i]) { const q = [i]; seen[i] = 1; for (let n = 0; n < q.length; n++) { const c = q[n], cx = c % w; for (const d of [-1, 1, -w, w]) { const o = c + d; if (o < 0 || o >= w * h || (d === -1 && cx === 0) || (d === 1 && cx === w - 1)) continue; if (tl[o] >= K.ROCK && !seen[o]) { seen[o] = 1; q.push(o); } } } if (q.length < 260 && !q.some(c => (c % w) >= 312 || ((c / w) | 0) >= 160)) for (const c of q) tl[c] = K.GRASS; }
    }
    for (const s of W.SCENES) {
      if (s.id === 'euromaster') continue; // The illustrated atlas belongs only on the map.
      // painted scenes: the ground under them is made walkable, and their trees are cleared like any decal
      const k = s.w / s.ref[0]; if (!s.nodecal) M.decals.push({ t: 'scene', x: s.x, y: s.y, w: s.w, h: s.h });
      for (let ty = s.y >> 4; ty <= (s.y + s.h) >> 4; ty++) for (let tx = s.x >> 4; tx <= (s.x + s.w) >> 4; tx++) { const i = ty * M.w + tx; if (M.tiles[i] <= K.LAKE || M.tiles[i] >= K.ROCK) M.tiles[i] = K.GRASS; }
      for (const [x, y, w, h] of s.solids) addRect(Math.round(s.x + x * k), Math.round(s.y + y * k), Math.round(w * k), Math.round(h * k));
      if (s.door) doors.push({ x: Math.round(s.x + s.door[0] * k), y: Math.round(s.y + s.door[1] * k), b: { enter: s.door[2], label: s.door[3] } });
      for (const d of s.doors || []) doors.push({ x: Math.round(s.x + d[0] * k), y: Math.round(s.y + d[1] * k), b: { enter: d[2], label: d[3] } }); // scenes with several painted buildings (Resort Island, Nov 30 2026)
      s.im = img(s.img); grounds.push(s); for (const q of s.spots || []) spots.push(mkSpot(q, s.x, s.y, k, s, null));
    }
    { /* Resort Island (Dave, Nov 23 2026): the SCENES pass made the whole painting rect walkable; shape it back to the
         painting's own alpha (the scene mask, one bit per tile, row-major from the rect's first tile): open water where
         the painting is transparent, the villa pool stays swimmable. The island sits in the open ocean added by the Nov 23 west
         extensions (grown twice), so boats reach it by open water, no channel. */
      const RS = W.SCENES.find(s => s.id === 'resort');
      if (RS && RS.mask) {
        const mb = dec(RS.mask), tx0 = RS.x >> 4, ty0 = RS.y >> 4, tw = ((RS.x + RS.w - 1) >> 4) - tx0 + 1, th = ((RS.y + RS.h - 1) >> 4) - ty0 + 1;
        for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
          const n = ty * tw + tx, bit = (mb[n >> 3] >> (7 - (n & 7))) & 1, i = (ty0 + ty) * M.w + tx0 + tx, px = (tx0 + tx) * 16 + 8, py = (ty0 + ty) * 16 + 8;
          const inPool = px >= RS.x + 298 && px < RS.x + 559 && py >= RS.y + 202 && py < RS.y + 266;
          if (inPool) M.tiles[i] = K.LAKE;
          else if (!bit && M.tiles[i] === K.GRASS) M.tiles[i] = K.OCEAN;
        }
        const ex = tx0 + tw; // the SCENES pass paints one column past the mask grid on the east side; clear it back to open water (Dave, Nov 23 2026: the dumb green strip east of Resort Island)
        for (let ty = ty0; ty <= ((RS.y + RS.h) >> 4); ty++) { const i = ty * M.w + ex; if (M.tiles[i] === K.GRASS) M.tiles[i] = K.OCEAN; }
      }
    }
    { /* a sandy shore path west of the Arcade, so you can walk all the way around it (Dave, Nov 18; tiles moved +72 by the two Nov 23 2026 west ocean extensions) */
      for (let ty = 62; ty <= 80; ty++) for (let tx = 88; tx <= 91; tx++) { const i = ty * M.w + tx; if (M.tiles[i] <= K.LAKE) M.tiles[i] = K.SAND; } }
    { /* Monster Truck track lot south of the Studio (Dave, Nov 30 2026): grass under the painted oval so its fringe blends into the field */
      for (let ty = (1980 / 16) | 0; ty <= (2490 / 16) | 0; ty++) for (let tx = (2215 / 16) | 0; tx <= (3245 / 16) | 0; tx++) { const i = ty * M.w + tx; if (M.tiles[i] === K.SAND || M.tiles[i] === K.SHALLOW) M.tiles[i] = K.GRASS; } }
    const worldTrees = window.E2Euro ? E2Euro.terrain(M, map.trees, K) : map.trees;
    if (window.E2Frost) E2Frost.applyTiles(M, K); // Frosthaven tile truth: runtime tiles in the empty southern ocean only, after every other tile pass
    WW = M.w * T; WH = M.h * T; A.setMap(M);
    for (const b of W.BUILDINGS) {
      if (b.solids) for (const [sx, sy, sw, sh] of b.solids) addRect(b.x + sx, b.y + sy, sw, sh); else addRect(b.x, b.y + 6, b.w, b.h - 6); // a building can carry its own solids so transparent parts of its art stay walkable (E2 Radio's antenna, Dave, Nov 20 2026)
      const spr = b.stage ? A.stage(b.w, b.h) : A.building(b);
      const bImg = b.img ? img(b.img) : null;
      statics.push({
        y: b.y + b.h,
        draw: () => {
          if (bImg && ok(bImg)) {
            g.imageSmoothingEnabled = !b.id.startsWith('euro-');
            g.drawImage(bImg, b.x - cam.x, b.y - cam.y, b.w, b.h);
            g.imageSmoothingEnabled = false;
            drawCampusSign(b);
            if (b.enter && b.id.startsWith('euro-')) {
              const x = Math.round(b.x + b.door - cam.x), y = Math.round(b.y + b.h - cam.y);
              const label = b.label.replace(/^the /i, '');
              g.save();
              g.font = 'bold 9px sans-serif';
              g.textAlign = 'center';
              const w = Math.ceil(g.measureText(label).width / 2) + 5;
              g.fillStyle = '#492e20';
              g.fillRect(x - w, y - 47, w * 2, 15);
              g.fillStyle = '#ffe2a1';
              g.fillText(label, x, y - 36);
              for (let j = 0; j < 4; j++) g.fillRect(x - 4 + j, y - 31 + j, 9 - 2*j, 1);
              g.restore();
            }
          } else {
            g.drawImage(spr.c, b.x + spr.ox - cam.x, b.y + spr.oy - cam.y);
          }
        },
        x0: b.x,
        x1: b.x + b.w,
        y0: b.y - 40
      });
      if (b.enter) doors.push({ x: b.x + (b.door === undefined ? b.w >> 1 : b.door), y: b.y + b.h, b }); else if (b.house || b.door !== null && !b.stage) doors.push({ x: b.x + (b.door === undefined ? b.w >> 1 : b.door), y: b.y + b.h, b, closed: true });
    }
    for (const box of W.euroFootprints) addRect(...box);
    for (const [x, y, w, h] of W.WALLS) addRect(x, y, w, h);
    for (const [name, x, y, sw, sh, fr] of W.PROPS) {
      const spr = A.prop(name, fr || 0), flat = !sw && name !== 'gazebo', anim = name === 'fountain' ? [A.prop(name, 0), A.prop(name, 1)] : (name === 'dutchWindmill' || name === 'windmill') ? [A.prop(name, 0), A.prop(name, 1), A.prop(name, 2), A.prop(name, 3)] : null;
      if (sw) addRect(x + ((spr.width - sw) >> 1), y + spr.height - sh - 2, sw, sh);
      if (name === 'gazebo') { addRect(x + 4, y + 40, 4, 6); addRect(x + 42, y + 40, 4, 6); }
      statics.push({ y: flat ? y : y + spr.height - 2, y1: y + spr.height, draw: () => { const s2 = anim ? anim[wf] : spr; if (s2) g.drawImage(s2, x - 1 - cam.x, y - 1 - cam.y); }, x0: x, x1: x + spr.width, y0: y }); // y1 = true bottom edge for the view cull: a tall flat prop (the dirt track painting) sorts by its top but must stay visible while any part of it is on screen (Dave, Nov 30 2026)
    }
    for (const t of worldTrees) { const tx = t[0], ty = Math.min(M.h * T - 1, t[1]); if (rectHit(tx, ty) || rectHit(tx, ty - 10) || M.decals.some(d => tx > d.x - 10 && tx < d.x + d.w + 10 && ty > d.y - 6 && ty < d.y + d.h + 12) || railNear(tx, ty, 16) || (tx >= 272 && tx <= 424 && ty >= 988 && ty <= 1078) || (tx >= 272 && tx <= 330 && ty > 1078 && ty <= 1284)) continue; const e = [tx, ty, t[2] * 2 + ((tx * 7 + ty) & 1)], k = cellKey(tx >> 5, ty >> 5); let a = treeGrid.get(k); if (!a) treeGrid.set(k, a = []); a.push(e); }
    for (const [name, kind, body, accent, x, y, home] of W.VEHICLES) { let bCol = body, aCol = accent; if (kind === 'monster' && name === "Sam's Monster Truck") { try { const sc = JSON.parse(localStorage.getItem('e2w2d-monster-customs')); if (sc && sc.body) { bCol = sc.body; if (sc.accent) aCol = sc.accent; } } catch (e) {} } const boat = kind === 'boat' || kind === 'ferry' || kind === 'cigarette' || kind === 'sailboat' || kind === 'pirate' || kind === 'jetski', c = { id: cars.length, name, kind, boat, balloon: kind === 'balloon', fly: kind === 'plane', x, y, dir: 2, v: 0, body: bCol, accent: aCol, spr: kind === 'sailboat' ? A.sailboat() : kind === 'pirate' ? A.pirateShip() : kind === 'ferry' ? A.ferry(body) : kind === 'cigarette' ? A.cigarette(bCol, aCol) : kind === 'jetski' ? A.jetski(bCol, aCol) : kind === 'plane' ? A.plane(bCol, aCol) : kind === 'tractor' ? A.tractor(bCol, aCol) : boat ? A.boat(bCol) : kind === 'balloon' ? A.balloon() : A.car(kind, bCol, aCol), room: home ? W.ROOMS[home] : null }; if (!home) { const p = freeSpot(x, y - 5, 9, 7, boat ? 2 : 1, c); if (p) { c.x = p[0]; c.y = p[1] + 5; } } c.homeX = x; c.homeY = y; cars.push(c); }
    /* NPC drivers (V0.72): townsfolk with a drive route take their car out
       onto its street at load. The VEHICLES list itself is untouched: same
       cars, same order, same indices, just two of them already out driving. */
    for (const t of W.TOWNSFOLK || []) { if (!t.drive) continue; const c = cars.find(k => k.name === t.drive.car && !k.room); if (!c) continue; c.drive = { name: t.name, look: t.look, y: t.drive.y, x0: t.drive.x0, x1: t.drive.x1, speed: t.drive.speed, s: t.drive.s || 0, dir: 1 }; c.x = t.drive.x0 + (t.drive.s || 0); c.y = t.drive.y; c.dir = 2; }
    const ft0 = cars.find(c => c.kind === 'foodtruck'); if (ft0) ft0.dir = 1;   // Raj's truck parks facing left, the way its painting faces (its sign reads correctly that way)
    const fy0 = cars.find(c => c.kind === 'ferry'); if (fy0) fy0.dir = 1;   // the ferry moors bow west at the end of the West Dock
    const fyE = cars.find(c => c.name === 'Euroville Ferry'); if (fyE && window.E2Euro) { fyE.scripted = true; fyE.dir = 2; fyE.x = 5060; fyE.y = 1705; E2Euro.bindFerry(fyE); }
    const et0 = cars.find(c => c.name === 'Euro Express'); if (et0 && window.E2Euro) { et0.scripted = true; E2Euro.bindTrain(et0); }
    const fyF = cars.find(c => c.name === 'Frosthaven Ferry'); if (fyF && window.E2Frost) { fyF.scripted = true; fyF.dir = 1; fyF.x = 3000; fyF.y = 2440; E2Frost.bindFerry(fyF); } // Frosthaven ferry moors east of E2 Marina dock
    if (window.E2Frost && E2Frost.bindSleds) E2Frost.bindSleds(cars.filter(c => c.kind === 'frostsled' || c.kind === 'frostmobile')); // Frosthaven lake sleds: real 2-seat vehicles, lake-only driving in frosthaven.js
    for (const id in W.ROOMS) { const r = W.ROOMS[id]; r.id = id; r.solids = []; if (r.bg) { const k = r.pw / r.ref[0]; r.w = r.pw / T; r.h = r.ph / T; r.im = null; r.in = r.inset.map(v => v * k); for (const [x, y, w, h] of r.rects) r.solids.push({ x: x * k, y: y * k, w: w * k, h: h * k }); if (r.water) r.waterW = r.water.map(([x, y, w, h]) => ({ x: x * k, y: y * k, w: w * k, h: h * k })); for (const q of r.spots || []) spots.push(mkSpot(q, 0, 0, k, r, r)); } if (!r.bg) for (const q of r.spots || []) spots.push(mkSpot(q, 0, 0, 1, r, r)); r.items = r.props.map(([name, x, y, sol, fr]) => { const spr = A.prop(name, fr || 0); if (name === 'picnicTree' || name === 'pineTree') r.solids.push({ x: x + (spr.width >> 1) - 5, y: y + spr.height - 12, w: 10, h: 10 }); else if (name === 'skyPond') r.solids.push({ x: x + 4, y: y + 8, w: spr.width - 8, h: spr.height - 12 }); else if (name === 'skyCastle') { r.solids.push({ x: x + 5, y: y + 30, w: 70, h: 110 }); r.solids.push({ x: x + spr.width - 75, y: y + 30, w: 70, h: 110 }); r.solids.push({ x: x + 60, y: y + 20, w: spr.width - 120, h: 50 }); } else if (sol) r.solids.push({ x: x + 1, y: y + Math.max(4, spr.height - 14), w: spr.width - 4, h: Math.min(spr.height - 4, 12) }); return { name, x, y, spr, flat: name === 'rug' || name === 'stageIn' || name === 'picnicBlanket' || name === 'picnicFood', top: name === 'chand' || name === 'lanterns', anim: name === 'turntables' || name === 'onair' || name === 'tv' || name === 'windmill' || name === 'fountain' || name === 'portal' || name === 'lanterns' || name === 'skyWell' || name === 'chime' || name === 'zeldaTorch' ? [A.prop(name, 0), A.prop(name, name === 'portal' ? 2 : 1)] : null }; }); }
    if (W.ROOMS.skycastle) {
      if (!W.ROOMS.skycastle.im) W.ROOMS.skycastle.im = img('room-skycastle.jpg?v=3');
      let pIdx = 1, cIdx = 0;
      const cNames = ['zelda_chest_sword', 'zelda_chest_heart', 'zelda_chest_triforce'];
      for (const it of (W.ROOMS.skycastle.items || [])) {
        if (it.name === 'zeldaPot') it._potId = 'zelda_pot_' + (pIdx++);
        if (it.name === 'zeldaChest') it._chestId = cNames[cIdx++];
      }
    }
    if (W.ROOMS.orangestore && !W.ROOMS.orangestore.im) {
      W.ROOMS.orangestore.im = img('room-orange.jpg');
    }
    if (W.ROOMS.sky) { const s = W.ROOMS.sky; s.solids.push({ x: s.px - 10, y: s.py - 4, w: 20, h: 8 }); if (s.bx != null) s.solids.push({ x: s.bx - 10, y: s.by - 4, w: 20, h: 8 }); }
    { const [px, py] = W.PORTAL; addRect(px - 10, py - 4, 20, 8);
      statics.push({ y: py + 8, x0: px - 22, x1: px + 22, y0: py - 36, draw: () => { const spr = A.prop('portal', (S.skyOpen || skyCount() >= 4) ? 1 + wf : 0); g.drawImage(spr, px - (spr.width >> 1) - cam.x, py - spr.height + 10 - cam.y); } }); }
    setTimeout(() => { for (const id in W.ROOMS) { const r = W.ROOMS[id]; if (r.bg && !r.im) r.im = img(r.bg); } }, 20000); // interiors warm up late: exteriors first, fast boot (Dave)
    if (W.SPOTS) for (const s of W.SPOTS) spots.push(s);


    railSetup();
  }
  function railNear(x, y, d) { for (const p of M.rail) if (Math.abs(p[0] - x) < d && Math.abs(p[1] - y) < d) return true; return false; }

  /* ---------- the E2 Express: runs the loop, waits at each stop. E to board, E to hop off. ---------- */
  const TR = { s: 0, v: 0, len: 0, cum: [], stops: [], next: 0, wait: 6, cars: [], at: null };
  /* The west tunnel (Dave, Nov 25 2026, extended the same morning at his order): the E2 Express runs
     UNDER the whole west side, from below the farm (rail point 302) up past the Garage and the
     Welcoming Center to Studio Halt (rail point 384), so no tracks show on the left side of the
     island at all. Cars inside the stretch are underground: not drawn, not boardable. At a stop the
     train surfaces (Studio Halt is the north portal, and its cars trail back into the stretch
     while it dwells). Portal mouth decals live in world.js. */
  const TUN_A = 302, TUN_B = 384;
  let TUNSEGS = null;
  function inTunnel(x, y) {
    if (!TUNSEGS) { const r = M.rail; TUNSEGS = []; for (let i = TUN_A; i < TUN_B; i++) TUNSEGS.push([r[i], r[(i + 1) % r.length]]); }
    for (const [a, b] of TUNSEGS) { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1; let t = ((x - a[0]) * dx + (y - a[1]) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; const px = a[0] + dx * t - x, py = a[1] + dy * t - y; if (px * px + py * py < 900) return true; }
    return false;
  }
  function railSetup() {
    const r = M.rail, n = r.length; TR.cum = [0]; for (let i = 0; i < n; i++) { const b = r[(i + 1) % n]; TR.cum.push(TR.cum[i] + Math.hypot(b[0] - r[i][0], b[1] - r[i][1])); } TR.len = TR.cum[n];
    for (const [name, x, y] of W.STOPS) { let bi = 0, bd = 1e9; for (let i = 0; i < n; i++) { const d = Math.hypot(r[i][0] - x, r[i][1] - y); if (d < bd) { bd = d; bi = i; } } TR.stops.push({ name, s: TR.cum[bi], x: r[bi][0], y: r[bi][1] }); }
    TR.stops.sort((a, b) => a.s - b.s); const st = TR.stops.findIndex(q => q.name === W.STOPS[0][0]); TR.s = TR.stops[st].s; TR.at = TR.stops[st]; TR.next = (st + 1) % TR.stops.length;
    const cols = [['#c8384a', 1], ['#c8384a', 0], ['#2f6fe0', 0], ['#2f9a7a', 0]]; TR.cars = cols.map(([c, e]) => ({ spr: A.trainCar(c, e), x: 0, y: 0, o: 'r' })); trainPlace();
  }
  function railAt(d) { const r = M.rail, n = r.length; d = ((d % TR.len) + TR.len) % TR.len; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TR.cum[m] <= d) lo = m; else hi = m; } const a = r[lo], b = r[(lo + 1) % n], L = TR.cum[lo + 1] - TR.cum[lo] || 1, t = (d - TR.cum[lo]) / L; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / L, (b[1] - a[1]) / L]; }
  function trainPlace() { TR.cars.forEach((c, i) => { const [x, y] = railAt(TR.s - i * 51), [ax, ay] = railAt(TR.s - i * 51 + 22), [bx, by] = railAt(TR.s - i * 51 - 22), dx = ax - bx, dy = ay - by; c.x = x; c.y = y; const o = Math.abs(dx) >= Math.abs(dy) * (c.o === 'r' || c.o === 'l' ? .8 : 1.25) ? (dx > 0 ? 'r' : 'l') : (dy < 0 ? 'u' : 'd'); c.o = o; }); }
  function trainUpdate(dt) {
    const nx = TR.stops[TR.next], dist = ((nx.s - TR.s) % TR.len + TR.len) % TR.len;
    if (TR.at) { TR.wait -= dt; if (TR.wait <= 0) { TR.at = null; if (P.train || Math.hypot(P.x - TR.cars[0].x, P.y - TR.cars[0].y) < 260) { tone(784, .22, 'triangle', .06); setTimeout(() => tone(988, .3, 'triangle', .06), 200); } if (P.train) banner(nx.name, 'Next stop', 2200); } return; }
    const want = Math.min(165, Math.sqrt(2 * 70 * Math.max(0, dist - 1)) + 10); TR.v += Math.max(-140 * dt, Math.min(60 * dt, want - TR.v)); TR.s = (TR.s + TR.v * dt) % TR.len;
    if (dist < 2.5 || dist > TR.len - 4) { TR.s = nx.s; TR.v = 0; TR.at = nx; TR.wait = 7; TR.next = (TR.next + 1) % TR.stops.length; if (P.train) { banner(nx.name, 'Now arriving', 2400); sfx.door(); } }
    trainPlace();
  }
  let settleAt = [];
  function teleportFolks() { const folks = []; for (const n of npcs) if (!n.room) folks.push([n.x, n.y]); if (window.E2NetDbg && E2NetDbg.peers) for (const q of E2NetDbg.peers.values()) if ((q.w || '') === E2NetDbg.myW()) folks.push([q.x, q.y]); return folks; }
  // A peer's position can reach this client a beat after a teleport lands,
  // so recheck once shortly after arriving: if someone is standing in the
  // same spot after all, step aside to the nearest clear ground.
  function teleportSettle() {
    if (room || P.car || P.ride || P.mount || P.train) return;
    const folks = teleportFolks();
    if (folks.every(([fx, fy]) => Math.hypot(fx - P.x, fy - P.y) >= 16)) return;
    const clearOf = (px, py) => folks.every(([fx, fy]) => Math.hypot(fx - px, fy - py) >= 24);
    for (const r of [24, 36, 50, 68, 88]) for (let a = 0; a < 16; a++) { const cand = freeSpot(Math.round(P.x + Math.cos(a * Math.PI / 8) * r), Math.round(P.y + Math.sin(a * Math.PI / 8) * r), 5, 3, 0, null, 60); if (cand && clearOf(cand[0], cand[1])) { P.x = cand[0]; P.y = cand[1]; return; } }
  }
  function teleport(x, y) {
    let best = null, bd = 170; for (const q of W.PLACES) { const d = Math.hypot(q[2] - x, q[3] - y); if (d < bd && q[4]) { bd = d; best = q; } } if (best) { x = best[2]; y = best[3] + (best[0].startsWith('euro') ? 24 : 0); }
    // Teleporting leaves the vehicle behind, exactly where it was: only
    // the player moves (Harsh, Dec 2 2026). The one exception is the RC
    // plane: flown by remote control, it comes with its pilot, and the
    // state stream keeps cv set so every other player sees it arrive too.
    const flyWith = P.car && P.car.kind === 'plane' ? P.car : null;
    P.train = false; if (P.car && !flyWith) { P.car.v = 0; P.car = null; } P.ride = null; P.mount = null; closePiano(); room = null;
    let p = freeSpot(Math.round(x), Math.round(y), 5, 3, 0, null, 900); if (!p) return;
    const folks = teleportFolks();
    const clearOf = (px, py) => folks.every(([fx, fy]) => Math.hypot(fx - px, fy - py) >= 24);
    if (!clearOf(p[0], p[1])) { outer: for (const r of [24, 36, 50, 68, 88]) for (let a = 0; a < 16; a++) { const cand = freeSpot(Math.round(x + Math.cos(a * Math.PI / 8) * r), Math.round(y + Math.sin(a * Math.PI / 8) * r), 5, 3, 0, null, 60); if (cand && clearOf(cand[0], cand[1])) { p = cand; break outer; } } }
    P.x = p[0]; P.y = p[1]; P.dir = 0; $('#map').hidden = true; sfx.door(); fade(); lastPlace = '';
    if (flyWith) { flyWith.x = P.x; flyWith.y = P.y; flyWith.v = 0; }
    settleAt = [clock + 0.3, clock + 1.5];   // recheck twice only, not every frame for 2.5s (review item 13)
  }

  /* ---------- the piano: sit down and play. Keys A S D F G H J K L ---------- */
  const NOTES = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25, 587.33], PKEYS = 'asdfghjkl'; let piano = null;
  function note(i) {
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); const t = AC.currentTime, a = AC.createGain(); a.gain.setValueAtTime(.0001, t); a.gain.exponentialRampToValueAtTime(.24, t + .01); a.gain.exponentialRampToValueAtTime(.0001, t + 1.3); a.connect(AC.destination); for (const [mul, type, v] of [[1, 'triangle', 1], [2, 'sine', .35], [3, 'sine', .12]]) { const o = AC.createOscillator(), q = AC.createGain(); o.type = type; o.frequency.value = NOTES[i] * mul; q.gain.value = v; o.connect(q); q.connect(a); o.start(t); o.stop(t + 1.35); } } catch (e) {}
    const k = $('#keys').children[i]; if (k) { k.classList.add('on'); setTimeout(() => k.classList.remove('on'), 160); }
  }
  function openPiano(it) { piano = it; P.x = it.x + (it.spr.width >> 1); P.y = it.y + it.spr.height + 5; P.dir = 3; P.mv = false; $('#pianoUI').hidden = false; try { music.volume = .06; } catch (e) {} }
  function closePiano() { if (!piano) return; piano = null; $('#pianoUI').hidden = true; try { music.volume = .32; } catch (e) {} }
  [...$('#keys').children].forEach((k, i) => k.addEventListener('pointerdown', e => { note(i); e.preventDefault(); }));
  $('#pianoUp').addEventListener('pointerdown', e => { closePiano(); e.preventDefault(); });

  /* ---------- the big TV in La Oficina: the E2 Hub, where everyone sees their tasks ---------- */
  const HUB = 'https://e2.life/hub/';
  function openHub() { const h = $('#hub'); h.hidden = false; P.dir = 3; keys.clear(); const f = $('#hubFrame'); let tok = ''; try { tok = localStorage.getItem('oa_token') || ''; } catch (e) {} const want = HUB + (tok ? '#t=' + encodeURIComponent(tok) : ''); if (f.dataset.u !== want) { f.dataset.u = want; f.src = want; } f.hidden = false; sfx.door(); }
  function closeHub() { $('#hub').hidden = true; }
  $('#hubX').onclick = closeHub; $('#hub').addEventListener('pointerdown', e => { if (e.target.id === 'hub') closeHub(); });

  /* ---------- Henri's design board: the E2 design language, the look of every E2 page ---------- */
  const DESIGN = 'https://e2.life/designlanguage/';
  function openDesign() { const h = $('#design'); h.hidden = false; P.dir = 3; keys.clear(); const f = $('#designFrame'); if (!f.src) f.src = DESIGN; f.hidden = false; sfx.door(); }
  function closeDesign() { $('#design').hidden = true; }
  $('#designX').onclick = closeDesign; $('#design').addEventListener('pointerdown', e => { if (e.target.id === 'design') closeDesign(); });
  const PONG = 'https://openarcade.lol/pong/';
  function openPong() { const h = $('#pong'); h.hidden = false; P.dir = 3; keys.clear(); const f = $('#pongFrame'); const url = window.E2PongUrl ? E2PongUrl() : PONG; if (f.src !== url) f.src = url; f.hidden = false; sfx.door(); setTimeout(() => { try { f.focus(); } catch (e) {} }, 350); }
  function closePong() { $('#pong').hidden = true; }
  $('#pongX').onclick = closePong; $('#pong').addEventListener('pointerdown', e => { if (e.target.id === 'pong') closePong(); });
  const TIPPY = 'https://tippy.lol/';
  function openTippy() { const h = $('#tippy'); h.hidden = false; P.dir = 3; keys.clear(); const f = $('#tippyFrame'); if (!f.src) f.src = TIPPY; f.hidden = false; sfx.door(); }
  function closeTippy() { $('#tippy').hidden = true; }
  $('#tippyX').onclick = closeTippy; $('#tippy').addEventListener('pointerdown', e => { if (e.target.id === 'tippy') closeTippy(); });
  function openAtm() { const h = $('#atmOv'); $('#atmSub').textContent = 'Game wallet ₱' + (window.E2Wallet ? window.E2Wallet() : 0).toLocaleString('en-US') + ' · tips people send you in the game land here.'; if (window.E2PaintTippy) window.E2PaintTippy(); $('#atmName').textContent = localStorage.getItem('e2w2d-nick') || discName() || (C.CAST[S.id] || {}).name || 'Guest'; h.hidden = false; P.dir = 3; keys.clear(); sfx.door(); }
  function closeAtm() { $('#atmOv').hidden = true; }
  $('#atmX').onclick = closeAtm; $('#atmDone').onclick = closeAtm;
  $('#atmOv').addEventListener('pointerdown', e => { if (e.target.id === 'atmOv') closeAtm(); });
  /* ---------- Haddie's desk: Hiring HQ, where the hiring work lives ---------- */
  const HIRING = 'https://e2.life/hiringhq/';
  function openHiring() { const h = $('#hiring'); h.hidden = false; P.dir = 3; keys.clear(); const f = $('#hiringFrame'); if (!f.src) f.src = HIRING; f.hidden = false; sfx.door(); }
  function closeHiring() { $('#hiring').hidden = true; }
  $('#hiringX').onclick = closeHiring; $('#hiring').addEventListener('pointerdown', e => { if (e.target.id === 'hiring') closeHiring(); });
  /* ---------- Hank's desk: the partnership work ---------- */
  const PARTNER = 'https://openarcade.lol/partnerships/';
  function openPartner() { const h = $('#partner'); h.hidden = false; P.dir = 3; keys.clear(); const f = $('#partnerFrame'); if (!f.src) f.src = PARTNER; f.hidden = false; sfx.door(); }
  function closePartner() { $('#partner').hidden = true; }
  $('#partnerX').onclick = closePartner; $('#partner').addEventListener('pointerdown', e => { if (e.target.id === 'partner') closePartner(); });
  /* ---------- The desk browser: one big window the desks share ---------- */
  function drawRalphDesk() {
    if (!ok(room.im)) return;
    // Match the lower teal laptop and its painted shadow, clear of the meeting aisle.
    g.save();
    g.translate(-cam.x, -cam.y);
    g.scale(room.pw / room.ref[0], room.ph / room.ref[1]);
    g.imageSmoothingEnabled = true;
    g.drawImage(room.im, 1054, 587, 138, 103, 866, 700, 138, 103);
    g.fillStyle = '#062840';
    g.fillRect(909, 756, 50, 15);
    g.fillStyle = '#ffdf85';
    g.font = 'bold 13px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('RALPH', 934, 764);
    g.restore();
  }
  let ralphDim = false, bloomUntil = 0;
  function useRalphRoom(id) {
    if (id === 'lamp') {
      ralphDim = !ralphDim;
      sfx.door();
      banner(ralphDim ? 'Night lighting' : 'Lights on', "Ralph's room", 1300);
    } else if (id === 'plant') {
      bloomUntil = clock + 12;
      sfx.found();
      banner('Fresh blooms', 'The plants perk up', 1400);
    } else if (id === 'notes' || id === 'music') {
      openDesk(id === 'music' ? 'Record collection' : 'Project notebook', 'ralph-desktop.html?v=3&app=' + id);
    } else {
      const titles = { rain:'City rain', bed:'Bedtime', chair:'Reading nook', arcade:'Star Catcher', chest:'Keepsake chest' };
      if (titles[id]) openDesk(titles[id], 'ralph-room.html?view=' + id);
    }
  }
  function paintRalphRoom() {
    g.save();
    g.translate(-cam.x,-cam.y);
    g.scale(room.pw/1024,room.ph/683);
    if (ralphDim) {
      const light=g.createRadialGradient(518,130,88,518,130,510);
      light.addColorStop(0,'#10184425'); light.addColorStop(1,'#070e3bbd');
      g.fillStyle=light; g.fillRect(0,0,1024,683);
    }
    g.fillStyle='#b9edff94';
    for(let i=0;i<58;i++){
      const x=405+(i*71)%215, y=(i*37+clock*(85+i%5*25))%185;
      if(y>12+Math.abs(x-512)*.63)g.fillRect(x,y,1.5,8);
    }
    if(clock<bloomUntil) for(const [x,y] of [[390,205],[619,230],[732,450],[292,434]]) {
      for(let i=0;i<5;i++){
        const a=x+Math.cos(i*4)*24,b=y+Math.sin(i*4)*17;
        g.fillStyle=i%2?'#ff86b6':'#ffda62';g.fillRect(a-6,b-3,12,6);g.fillRect(a-3,b-6,6,12);
        g.fillStyle='#fff5bf';g.fillRect(a-2,b-2,4,4);
      }
    }
    g.restore();
  }
  function openDesk(title, url) {
    const h = $('#deskOv'); h.hidden = false; P.dir = 3; keys.clear(); $('#deskTitle').textContent = title; const lk = $('#deskLink'); lk.href = url; const nk = $('#deskNoteLink'); nk.href = url; nk.textContent = url.replace('https://', ''); const f = $('#deskFrame'); let src = url, tok = ''; try { tok = localStorage.getItem('oa_token') || ''; } catch (e) {} if (tok && (url.indexOf('llamachat.lol') >= 0 || url.indexOf('e2.life') >= 0)) src = url + '#t=' + encodeURIComponent(tok); /* first-party pages take the game's login in the fragment, so the desk opens already signed in (Dave, Nov 22 2026) */ if (f.dataset.u !== src) { f.dataset.u = src; f.src = src; } f.hidden = false; sfx.door(); }
  function closeDesk() {
    const frame = $('#deskFrame');
    if (frame.dataset.u?.startsWith('ralph-desktop.html')) frame.contentWindow?.postMessage('desk-closed', location.origin);
    if (frame.dataset.u?.startsWith('ralph-room.html')) {
      frame.src = 'about:blank';
      delete frame.dataset.u;
    }
    $('#deskOv').hidden = true;
  }
  $('#deskX').onclick = closeDesk; $('#deskOv').addEventListener('pointerdown', e => { if (e.target.id === 'deskOv') closeDesk(); });
  /* The Orange Store script is heavy (it carries the product photos), so
     it loads on first use instead of at boot (review item E). */
  const orangeWaiters = [];
  let orangeLoading = false;
  function loadOrange(cb) {
    if (window.OrangeStore) { if (cb) cb(); return; }
    if (cb) orangeWaiters.push(cb);
    if (orangeLoading) return;
    orangeLoading = true;
    const sc = document.createElement('script'); sc.src = 'orangestore.js?v=2';
    sc.onload = () => { orangeLoading = false; const ws = orangeWaiters.splice(0); for (const f of ws) f(); };
    sc.onerror = () => { orangeLoading = false; orangeWaiters.length = 0; };
    document.head.append(sc);
  }
  /* ---------- E2 Customs: the Customize Truck button (Harsh, Nov 22 2026) ---------- */
  const customsBtn = $('#bCustoms');
  if (customsBtn) {
    customsBtn.onclick = () => {
      if (window.E2Customs) {
        const ov = $('#e2-customs-overlay');
        const bov = $('#e2-customs-bill-overlay');
        if (bov && !bov.hidden) { E2Customs.closeInvoice(); return; }
        if (ov && !ov.hidden) { E2Customs.close(); return; }
        E2Customs.open();
      }
    };
  }

  /* ---------- E2 World clothes picker button wiring ---------- */
  const clothesBtn = document.getElementById('bClothes');
  if (clothesBtn) clothesBtn.addEventListener('click', () => { if (window.E2Clothes) window.E2Clothes.open('clothes_all'); });

  /* ---------- team meetings in La Oficina: call one and the office crew gather round the rug ---------- */
  const MEET_SPOTS = { mike: [66, 198], dinesh: [121, 198], sam: [176, 198], erm: [231, 294], chadwick: [121, 294], henri: [176, 294], ray: [48, 246], haddie: [66, 294] };   // even 55px spacing on both rows (Dave, Dec 5 2026: line up better; erm was crowding henri at 194)   // round the conference table: the whole Oficina crew plus Steve (id ray) at the east end (Dave, Nov 30 2026: a lot more characters at the meeting)
  const MEET_PATHS = { mike: [[578, 240], [340, 240], [340, 460], [200, 460], [200, 198]], sam: [[450, 240], [340, 240], [340, 460], [200, 460], [200, 198]], erm: [[340, 314], [340, 460], [200, 460], [200, 294]], chadwick: [[340, 314], [340, 460], [200, 460], [200, 294]], henri: [[760, 180], [760, 460], [200, 460], [200, 294]], dinesh: [[760, 397], [760, 460], [200, 460], [200, 198]], ray: [[340, 311], [340, 460], [200, 460], [200, 198], [48, 198], [48, 246]], haddie: [[340, 385], [340, 460], [200, 460], [200, 294], [66, 294]] };   // rect-free: desks row gap, west down x 340, south corridor y 460, up the x 200 column, then west into the table rows (old diagonal paths crossed the desk rects and NPCs stalled, Dave, Nov 30 2026)
  let meeting = false;
  const meetBtn = document.createElement('button');
  meetBtn.type = 'button'; meetBtn.id = 'bMeet'; meetBtn.className = 'pill'; meetBtn.textContent = 'Call team meeting'; meetBtn.hidden = true;
  meetBtn.style.pointerEvents = 'auto'; meetBtn.style.cursor = 'pointer'; meetBtn.style.fontFamily = 'var(--ui)'; meetBtn.style.fontWeight = '800'; meetBtn.style.fontSize = '12px'; meetBtn.style.color = '#fff'; meetBtn.style.padding = '5px 11px';
  $('#hudL').append(meetBtn);
  function syncMeetBtn() { meetBtn.textContent = meeting ? 'Return to desks' : 'Call team meeting'; }
  meetBtn.onclick = () => { if (meeting) returnToDesks(); else startMeeting(); if (window.E2NetMeetingPing) E2NetMeetingPing(meeting); };   // the call goes out to every client, not just this screen (Harsh, Dec 2 2026)
  function meetFace(n) { const s = MEET_SPOTS[n.id]; if (s) { if (s[0] < 60) return 2; return s[1] < 246 ? 0 : 3; } const dx = 121 - n.x, dy = 246 - n.y; return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0); }   // face the table straight on: north row looks down, south row looks up, Steve at the head looks right (Dave, Dec 5 2026: the row ends used to face sideways toward the middle and the line looked ragged)
  function startMeeting() {
    if (!room || room.id !== 'oficina') return;
    meeting = true; syncMeetBtn(); sfx.meet(); banner('Team meeting', 'La Oficina', 2000);
    for (const n of npcs) {
      const spot = MEET_SPOTS[n.id]; if (!spot || n.room !== W.ROOMS.oficina) continue;
      if (blocked(n.x, n.y - 2, 5, 3, 0)) { const p = freeSpot(n.x, n.y, 5, 3, 0, null, 60); if (p) { n.x = p[0]; n.y = p[1]; } }
      n.hold = false; n.working = false; n.mpose = null; n.after = 'meet'; n.pl = undefined; n.stuck = 0; n.path = (MEET_PATHS[n.id] || []).concat([spot]).map(p => [p[0], p[1]]);
    }
  }
  function endMeeting(snap) {
    meeting = false; syncMeetBtn();
    for (const n of npcs) {
      if (!MEET_SPOTS[n.id]) continue;
      n.hold = false;
      if (snap) { n.path = null; n.x = n.hx; n.y = n.hy; n.mv = 0; }
      else if (n.room === W.ROOMS.oficina) { n.after = 'home'; n.pl = undefined; n.stuck = 0; n.path = (MEET_PATHS[n.id] || []).slice().reverse().concat([[n.hx, n.hy]]).map(p => [p[0], p[1]]); }
    }
    if (!snap) banner('Back to work', 'Meeting over', 1600);
    applyMission();
  }
  function meetArrive(n) {
    n.path = null; n.mv = 0;
    if (n.after === 'home') { n.x = n.hx; n.y = n.hy; }
    else if (n.after === 'work' || n.after === 'ready' || n.after === 'review') { n.hold = true; n.working = n.after === 'work'; n.dir = n.face !== undefined ? n.face : n.dir; }
    else { n.hold = true; n.face = meetFace(n); n.dir = n.face; }
    n.after = null;
  }

  /* ---------- real missions: Dave hands Mike a job in La Oficina, the agentcraft-room pipe runs it
     for real (same pipe and watcher as the 3D office), and this room mirrors the work live ---------- */
  const PIPE = 'https://agentcraft-room.dlaneycreative.workers.dev';
  /* owner id -> [stand x, stand y, waypoints]: standing at their laptop, facing up at it. Steve is not a mission owner: steve.js places him at the middle laptop desk (room 559,311); the middle office (room 888,282) is Dave's desk now (Dave, Nov 30 2026). */
  const DESKS = { mike: [579, 257, []], dinesh: [888, 399, []], chadwick: [677, 316, []], sam: [450, 257, []], erm: [432, 316, []], henri: [888, 145, [[880, 180]]], haddie: [432, 385, []] };   // the new Oficina desks (Nov 30 2026): Sam + Mike at their nameplate desks, Henri + Dinesh in the right-side offices
  const OWNERS = { mike: 'Mike', sally: 'Sally', erm: 'Erm', dinesh: 'Dinesh', sam: 'Sam', chadwick: 'Chadwick', harsh: 'Harsh', henri: 'Henri', haddie: 'Haddie', hank: 'Hank', ermalieh: 'Ermalieh' };
  const STWORD = { todo: ['waiting', 'rgba(255,255,255,.55)'], doing: ['working', '#ffd23f'], review: ['in review', '#ffb35c'], done: ['done', '#7ce0a0'] };
  let mission = null, missionPollT = 0, missionDoneKey = '', assignOpen = false;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Dave, Nov 30 2026: the Assign Mike a task button is removed from the HUD. The assign box stays, opened from Mike's in-game talk. */

  /* Return to desks: the one meeting pill flips to this (Dave, Nov 30 2026: one pill, simple) */
  const DESK_FACE = { mike: 3, sam: 3, dinesh: 3, henri: 3, chadwick: 3, erm: 3, haddie: 3 };   // everyone faces up at their screen in the new Oficina
  function returnToDesks() {
    if (!room || room.id !== 'oficina') return;
    if (meeting) { meeting = false; syncMeetBtn(); }
    for (const n of npcs) {
      if (n.room !== W.ROOMS.oficina || !DESKS[n.id]) continue;
      const d = DESKS[n.id]; n.mpose = 'work';
      const back = (MEET_PATHS[n.id] || []).slice().reverse().map(p => [p[0], p[1]]);
      if (n.id === 'sam') back.push([450, 300]);
      sendNpc(n, [d[0], d[1]], DESK_FACE[n.id] === undefined ? 3 : DESK_FACE[n.id], 'work', back);
    }
    banner('Back to desks', 'La Oficina', 1600);
  }

  /* ---------- Have Mike run meeting: Mike's 45-day update VIDEO player (Dave, Dec 3 2026).
     The pill pops up in the top-left HUD while a meeting is called. The video cuts between Mike
     presenting and the board: Discord growth, visitors, BookTube, the world, what is next, and the
     team's own 45-day updates. Speed buttons (1x / 1.5x / 2x) sit in the stage's top-right corner. ---------- */
  const runMeetBtn = document.createElement('button');
  runMeetBtn.type = 'button'; runMeetBtn.id = 'bRunMeet'; runMeetBtn.className = 'pill'; runMeetBtn.textContent = 'Have Mike run meeting'; runMeetBtn.hidden = true;
  runMeetBtn.style.pointerEvents = 'auto'; runMeetBtn.style.cursor = 'pointer'; runMeetBtn.style.fontFamily = 'var(--ui)'; runMeetBtn.style.fontWeight = '800'; runMeetBtn.style.fontSize = '12px'; runMeetBtn.style.color = '#fff'; runMeetBtn.style.padding = '5px 11px'; runMeetBtn.style.background = 'linear-gradient(180deg,#d9a441,#b57f1f)'; runMeetBtn.style.border = '1px solid rgba(255,255,255,.35)';
  $('#hudL').append(runMeetBtn);

  const meetCast = document.createElement('div');
  meetCast.id = 'meetCast'; meetCast.hidden = true;
  meetCast.style.cssText = 'position:absolute;inset:0;background:rgba(8,18,40,.78);display:grid;place-items:center;z-index:7';
  meetCast.innerHTML = `
  <div style="width:min(94vw,680px);box-sizing:border-box;background:rgba(13,28,60,.97);border:1px solid rgba(255,255,255,.16);border-radius:20px;padding:16px 18px 14px;box-shadow:0 20px 60px rgba(0,0,0,.55);font-family:var(--ui);color:#fff">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px">
      <div style="font-weight:800;font-size:15px">🎙️ Mike's Team Update · 45 Days</div>
      <button type="button" id="mcX" style="pointer-events:auto;cursor:pointer;background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:999px;width:28px;height:28px;font-size:13px;line-height:1">✕</button>
    </div>
    <div style="position:relative;width:100%;aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:#0a1430">
      <video id="mcVideo" src="meeting-update.mp4" poster="meeting-mike.webp" playsinline preload="auto" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block"></video>
      <div style="position:absolute;top:10px;right:10px;display:flex;gap:6px;z-index:2">
        <button type="button" class="mcRate" data-r="1" style="pointer-events:auto;cursor:pointer;background:rgba(10,20,48,.72);color:#fff;border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:4px 10px;font-size:12px;font-weight:800">1x</button>
        <button type="button" class="mcRate" data-r="1.5" style="pointer-events:auto;cursor:pointer;background:rgba(10,20,48,.72);color:#fff;border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:4px 10px;font-size:12px;font-weight:800">1.5x</button>
        <button type="button" class="mcRate" data-r="2" style="pointer-events:auto;cursor:pointer;background:rgba(10,20,48,.72);color:#fff;border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:4px 10px;font-size:12px;font-weight:800">2x</button>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:12px;margin-top:12px">
      <button type="button" id="mcPlay" style="pointer-events:auto;cursor:pointer;background:#ffd23f;color:#221a04;border:0;border-radius:999px;width:42px;height:42px;font-size:16px;font-weight:900;flex:none">▶</button>
      <input type="range" id="mcSeek" min="0" max="61" step="0.1" value="0" style="flex:1;accent-color:#ffd23f;pointer-events:auto;cursor:pointer">
      <span id="mcTime" style="font-size:12px;color:rgba(255,255,255,.75);font-variant-numeric:tabular-nums;flex:none">0:00 / 1:01</span>
    </div>
  </div>`;
  document.body.append(meetCast);
  const mcVideo = meetCast.querySelector('#mcVideo'),
    mcPlay = meetCast.querySelector('#mcPlay'), mcSeek = meetCast.querySelector('#mcSeek'), mcTime = meetCast.querySelector('#mcTime');
  function mcTick() {
    const t = mcVideo.currentTime || 0, d = mcVideo.duration || 61;
    if (document.activeElement !== mcSeek) mcSeek.value = t;
    mcSeek.max = d;
    const f = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    mcTime.textContent = f(t) + ' / ' + f(d);
    mcPlay.textContent = mcVideo.paused ? '▶' : '⏸';
  }
  mcVideo.addEventListener('timeupdate', mcTick);
  mcVideo.addEventListener('loadedmetadata', mcTick);
  mcVideo.addEventListener('ended', () => { mcPlay.textContent = '↺'; });
  mcPlay.onclick = () => { if (mcVideo.ended || (mcVideo.duration && mcVideo.currentTime >= mcVideo.duration - 0.05)) mcVideo.currentTime = 0; if (mcVideo.paused) mcVideo.play(); else mcVideo.pause(); mcTick(); };
  mcSeek.addEventListener('input', () => { mcVideo.currentTime = parseFloat(mcSeek.value); mcTick(); });
  meetCast.querySelectorAll('.mcRate').forEach(b => {
    if (parseFloat(b.dataset.r) === 1) { b.style.background = '#ffd23f'; b.style.color = '#221a04'; }
    b.onclick = () => { mcVideo.playbackRate = parseFloat(b.dataset.r); meetCast.querySelectorAll('.mcRate').forEach(x => { x.style.background = 'rgba(10,20,48,.72)'; x.style.color = '#fff'; }); b.style.background = '#ffd23f'; b.style.color = '#221a04'; };
  });
  function openMeetCast() { meetCast.hidden = false; mcTick(); mcVideo.play().catch(() => {}); }
  function closeMeetCast() { meetCast.hidden = true; mcVideo.pause(); }
  runMeetBtn.onclick = () => openMeetCast();
  meetCast.querySelector('#mcX').onclick = () => closeMeetCast();

  /* the assignment box: Dave types the job, Mike answers, the pipe gets it */
  const assignBox = document.createElement('div');
  assignBox.id = 'assignBox';
  assignBox.hidden = true;
  assignBox.style.cssText = 'position:absolute;inset:0;background:rgba(8,18,40,.72);display:grid;place-items:center;z-index:6';
  assignBox.innerHTML = `<div style="width:min(94vw,520px);box-sizing:border-box;background:rgba(16,34,70,.95);border:1px solid rgba(255,255,255,.16);border-radius:20px;padding:18px 20px;box-shadow:0 20px 60px rgba(0,0,0,.5);font-family:var(--ui);color:#fff">
    <div style="font-weight:900;font-size:25px">Give <span style="color:#ffd23f">Mike</span> a job</div>
    <p style="margin:8px 0 12px;font-size:15px;line-height:1.45;opacity:.85">Tell Mike what the team should work on. It really runs.</p>
    <textarea id="aText" rows="3" placeholder="What should the team work on?" style="width:100%;box-sizing:border-box;background:rgba(255,255,255,.1);border:2px solid #3a7bd5;border-radius:14px;color:#fff;padding:10px 12px;font:inherit;font-size:15px;resize:vertical"></textarea>
    <div id="aMsg" style="min-height:1.5em;font-size:13.5px;line-height:1.45;margin:8px 0 4px;color:#cfe3ff"></div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px">
      <button id="aCancel" type="button" style="background:transparent;border:1px solid rgba(255,255,255,.35);color:#fff;border-radius:999px;padding:12px 22px;font:inherit;font-weight:700;cursor:pointer">Cancel</button>
      <button id="aGo" type="button" style="background:#ffd23f;border:0;color:#0f1e3c;border-radius:999px;padding:12px 22px;font:inherit;font-weight:800;cursor:pointer">Hand it to Mike</button>
    </div></div>`;
  $('#wrap').append(assignBox);
  const aText = assignBox.querySelector('#aText'), aMsg = assignBox.querySelector('#aMsg'), aGo = assignBox.querySelector('#aGo');
  function openAssign() { assignOpen = true; assignBox.hidden = false; aGo.disabled = false; aGo.style.opacity = ''; aMsg.textContent = ''; aMsg.style.color = '#cfe3ff'; setTimeout(() => { try { aText.focus(); } catch (e) {} }, 30); }
  function closeAssign() { assignOpen = false; assignBox.hidden = true; }
  assignBox.querySelector('#aCancel').onclick = closeAssign;
  assignBox.addEventListener('pointerdown', e => { if (e.target === assignBox) closeAssign(); });
  assignBox.addEventListener('keydown', e => { if (e.key === 'Escape') closeAssign(); });
  aGo.onclick = () => {
    const text = aText.value.trim();
    if (!text) { aMsg.style.color = '#ffb35c'; aMsg.textContent = 'Write the job first, then hand it over.'; return; }
    aGo.disabled = true; aGo.style.opacity = '.55'; aMsg.style.color = '#cfe3ff';
    aMsg.textContent = 'Mike: On it. I will break that into tasks and share it out with the team.';
    fetch(PIPE + '/assign', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, tasks: [], ts: Date.now() }) })
      .then(r => r.json()).then(j => {
        if (!j || !j.ok) throw new Error('pipe');
        aMsg.style.color = '#7ce0a0'; aMsg.textContent = 'Sent. Mike has it for real. Once he picks it up, the mission appears right here in the office.';
        aText.value = '';
        setTimeout(() => { closeAssign(); pollMissions(); }, 2600);
      })
      .catch(() => { aGo.disabled = false; aGo.style.opacity = ''; aMsg.style.color = '#ffb35c'; aMsg.textContent = 'That did not send. The pipe did not answer, so nothing was assigned. Your words are still here, try again.'; });
  };

  /* who should be where: an owner's strongest live task decides their pose */
  function ownerPose(m, id) {
    if (!m || !m.active || !m.tasks) return null;
    let pose = null;
    for (const t of m.tasks) { if (t.owner !== id) continue; if (t.status === 'doing') return 'work'; if (t.status === 'review') pose = 'review'; else if (t.status === 'todo' && !pose) pose = 'ready'; }
    return pose;
  }
  function sendNpc(n, spot, faceDir, after, path) {
    n.working = false; n.hold = false; n.after = after; n.face = faceDir; n.pl = undefined; n.stuck = 0;
    n.path = (path || []).concat([spot]).map(p => [p[0], p[1]]);
  }
  function applyMission() {
    if (!room || room.id !== 'oficina' || meeting) return; // a meeting wins while it runs; poses resume when it ends
    for (const n of npcs) {
      if (n.room !== W.ROOMS.oficina || !DESKS[n.id]) continue;
      const want = ownerPose(mission, n.id);
      if (want === (n.mpose || null)) continue;
      n.mpose = want;
      const d = DESKS[n.id];
      if (want === 'work') sendNpc(n, [d[0], d[1]], 3, 'work', d[2]);
      else if (want === 'review') sendNpc(n, [d[0], d[1]], 0, 'review', d[2]);
      else if (want === 'ready') sendNpc(n, [d[0], d[1] + 16], 0, 'ready', d[2]);
      else { n.path = null; n.hold = false; n.working = false; n.after = null; n.t = 0; }
    }
  }
  function checkComplete(m) {
    if (!m || !m.active || !m.tasks || !m.tasks.length) return;
    const allDone = m.tasks.every(t => t.status === 'done'), ev = (m.event || '').indexOf('Goal complete') === 0;
    if (!allDone && !ev) return;
    const key = (m.goal || '') + '|' + m.tasks.map(t => t.id + ':' + t.status).join(',');
    if (key === missionDoneKey) return;
    missionDoneKey = key;
    if (!room || room.id !== 'oficina') return;
    sfx.win(); banner('Goal complete', m.goal || 'Mission done', 4200);
    const mk = npcs.find(n => n.id === 'mike' && n.room === room);
    if (mk && !dlg) say(mk, 'Goal complete: ' + (m.goal || 'the mission') + '. Nice work, team.');
  }
  function pollMissions() {
    fetch(PIPE + '/missions').then(r => r.json()).then(j => { mission = j && typeof j === 'object' ? j : null; checkComplete(mission); applyMission(); }).catch(() => {});
  }
  /* talk.js reads this same cached mission state for state-aware NPC chat:
     one poller only, this is just a shared window onto its cache */
  window.E2Room = { pipe: PIPE, mission: () => mission };

  /* greeting bubbles (V0.72, Dave's order, Nov 24 2026): when you walk past
     a person on the island, they say hello in a little bubble over their
     head. Spanish leaning sets for the Spanish speaking folks (Te veo means
     I see you), English for the rest, and a personal set for the named cast.
     Cooldowns keep it friendly, not spammy: a bubble only on walking INTO
     range (never twice for one pass), at most one bubble island wide every
     1.4 seconds, and each person waits 24 to 48 seconds between hellos. */
  const GREET_ES = ['Te veo!', '¡Hola!', 'Buenas!', '¿Qué tal?', '¡Buen día!', '¡Ey, hola!'];
  const GREET_EN = ['Hello!', "How's it going?", 'Hey there!', 'Nice day!', 'Morning!', 'Hi!', 'Good to see you!'];
  const GREET_ES_IDS = { marco: 1, tomas: 1, ana: 1, rosa: 1, leo: 1, sofia: 1, lucia: 1, hugo: 1, carlos: 1, maria: 1 };
  const GREET_SPECIAL = {
    sam: ['Hi! Welcome to E2!', 'Hello! Ask me anything.', 'Te veo!'],
    dave: ['Hey! Welcome to E2.', 'Hello! Grab a car, the island is yours.', 'Morning!'],
    ray: ['Morning.', 'Hello there.', 'Nice day for the lookout.'],
    dinesh: ['Hey!', 'Hello! Mind the dock cables.', 'Te veo!'],
    jishal: ['Hi! Great to see you.', 'Hello! Nice suit day, right?']
  };
  let greetGap = 0;
  function greetFor(n) { const sp = GREET_SPECIAL[n.id]; if (sp) return sp; return GREET_ES_IDS[n.id] ? GREET_ES : GREET_EN; }

  function spawnCast() {
    npcs = [];
    for (const id in W.CREW) { if (id === S.id) continue; const c = W.CREW[id], p = freeSpot(c.home[0], c.home[1], 5, 3, 0) || c.home; npcs.push({ id, name: C.CAST[id].name, x: p[0], y: p[1], hx: p[0], hy: p[1], dir: 0, t: Math.random() * 3, mv: 0, tx: p[0], ty: p[1], lines: c.lines, li: 0, room: null, range: c.wander || 44, crew: MAIN.includes(id) }); }
    // room critters keep their authored home: the outdoor freeSpot rescue would drag them out of their room
    for (const c of W.CRITTERS) { const p = c.room ? c.home : (freeSpot(c.home[0], c.home[1], 8, 4, 0) || c.home); npcs.push({ id: c.id, kind: c.kind, name: c.name, x: p[0], y: p[1], hx: p[0], hy: p[1], dir: 0, t: Math.random() * 3, mv: 0, tx: p[0], ty: p[1], lines: c.lines, li: 0, room: c.room ? W.ROOMS[c.room] : null, range: c.range, slow: !!c.slow }); }
    for (const t of W.TOWNSFOLK || []) { if (t.id === S.id || t.drive) continue; const rm = t.room ? W.ROOMS[t.room] : null; const p = rm ? t.home : (freeSpot(t.home[0], t.home[1], 5, 3, 0) || t.home); npcs.push({ id: t.id, name: t.name, x: p[0], y: p[1], hx: p[0], hy: p[1], dir: 0, t: Math.random() * 3, mv: 0, tx: p[0], ty: p[1], lines: t.lines, li: 0, room: rm, range: rm ? 24 : 30, blocky: true, look: t.look, street: t.street, job: t.job, fact: t.fact, sub: t.sub }); } // Frosthaven: roomed townsfolk (hotel staff) spawn in their room; outdoor folk unchanged
    for (const rid in W.ROOMS) for (const [id, x, y, lines, still] of (W.ROOMS[rid].npcs || [])) if (id !== S.id) npcs.push({ id, name: C.CAST[id].name, x, y, hx: x, hy: y, dir: 0, t: 1, mv: 0, tx: x, ty: y, lines, li: 0, room: W.ROOMS[rid], range: still ? 0 : 24 });
  }

  /* ---------- input ---------- */
  const keys = new Set(); let stick = { x: 0, y: 0 }, actQ = false;
  addEventListener('keydown', e => { if (e.repeat) return; if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT')) return; const k = e.key.toLowerCase(); if ((e.metaKey || e.ctrlKey) && (e.key === '=' || e.key === '+' || e.key === '-' || e.key === '0')) { e.preventDefault(); zoomF = e.key === '0' ? 1 : Math.min(2, Math.max(.5, Math.round((zoomF + (e.key === '-' ? -.25 : .25)) * 4) / 4)); try { localStorage.setItem('e2w2d-zoom', zoomF); } catch (_) {} resize(); banner('Zoom ' + Math.round(zoomF * 100) + '%', '', 1200); return; } if (playing && window.E2Ski && E2Ski.active()) { if (k === 'escape') { E2Ski.close(); e.preventDefault(); return; } if (k === 'e' || k === 'arrowleft' || k === 'arrowright' || k === 'a' || k === 'd' || k === ' ' || k === 'enter') { e.preventDefault(); return; } } if (playing && window.E2Hoops && E2Hoops.active()) { if (k === 'escape' || k === 'e') { E2Hoops.close(); e.preventDefault(); return; } if (k === 'arrowleft' || k === 'arrowright' || k === 'a' || k === 'd' || k === ' ') { e.preventDefault(); return; } } if (playing && (($('#clothes-modal') && $('#clothes-modal').classList.contains('active')) || ($('#wardrobe-modal') && $('#wardrobe-modal').classList.contains('open')))) { if (k === 'escape' || k === 'e') { if (window.E2Clothes) window.E2Clothes.close(); return; } } if (playing && $('#orange-store-overlay') && $('#orange-store-overlay').classList.contains('active')) { if (k === 'escape') { if (window.OrangeStore) window.OrangeStore.close(); return; } } if (playing && $('#lookout') && !$('#lookout').hidden) { if (k === 'escape' || k === 'e') closeLookout(); return; } if (playing && !$('#hub').hidden) { if (k === 'escape' || k === 'e') closeHub(); return; } if (playing && !$('#missions').hidden) { if (k === 'escape' || k === 'e') closeBoard(); return; } if (playing && !$('#pong').hidden) { if (k === 'escape' || k === 'e') closePong(); e.preventDefault(); return; } if (playing && !$('#tippy').hidden) { if (k === 'escape' || k === 'e') closeTippy(); return; } if (playing && !$('#atmOv').hidden) { if (k === 'escape' || k === 'e') closeAtm(); return; } if (playing && !$('#hiring').hidden) { if (k === 'escape' || k === 'e') closeHiring(); return; } if (playing && !$('#partner').hidden) { if (k === 'escape' || k === 'e') closePartner(); return; } if (playing && !$('#deskOv').hidden) { if (k === 'escape' || k === 'e') closeDesk(); return; } if (playing && !$('#design').hidden) { if (k === 'escape' || k === 'e') closeDesign(); return; } if (playing && !$('#pmenu').hidden) { if (k === 'escape' || k === 'e') { $('#pmenu').hidden = true; $('#bFace').setAttribute('aria-expanded', 'false'); return; } } if (playing && !$('#profilePop').hidden) { if (k === 'escape' || k === 'e') { $('#profilePop').hidden = true; return; } } if (playing && piano) { const i = PKEYS.indexOf(k); if (i >= 0) note(i); else if (k === 'e' || k === 'escape' || k === ' ' || k === 'enter') closePiano(); e.preventDefault(); return; } if (k === 'c' || k === 't') {
      const wardrobeRooms = { clothes: 1, dave: 1, harsh: 1, asif: 1, raj: 1, tony: 1, ermalieh: 1, subhadeep: 1 };
      const inWardrobe = room && wardrobeRooms[room.id];
      if (inWardrobe && k === 'c') {
        if (window.E2Clothes) {
          const ov = $('#wardrobe-modal') || $('#clothes-modal');
          if (ov && (ov.classList.contains('open') || ov.classList.contains('active'))) { window.E2Clothes.close(); return; }
          window.E2Clothes.open(room.id === 'clothes' ? 'clothes_all' : 'clothes_closet');
          e.preventDefault();
          return;
        }
      }
      const inCustoms = room && room.id === 'customs';
      if (inCustoms) {
        if (window.E2Customs) {
          const ov = $('#e2-customs-overlay');
          const bov = $('#e2-customs-bill-overlay');
          if (bov && !bov.hidden) { E2Customs.closeInvoice(); return; }
          if (ov && !ov.hidden) { E2Customs.close(); return; }
          E2Customs.open();
          e.preventDefault();
          return;
        }
      }
    }
    keys.add(k); if (!playing) return; if (k === 'q' && !(e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) { enterQuarters(); e.preventDefault(); } if (k === 'e' || k === ' ' || k === 'enter') { actQ = true; e.preventDefault(); } if (k === 'm') toggleMap(); if (k === 'escape') { $('#map').hidden = true; } if (k.startsWith('arrow')) e.preventDefault(); });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()), true); /* capture: chat/talk guards stopPropagation keyup — a swallowed 's' release made the player auto-walk down forever */
  document.addEventListener('focusin', e => { if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) { keys.clear(); stick = { x: 0, y: 0 }; } });
  addEventListener('blur', () => { keys.clear(); stick = { x: 0, y: 0 }; }); /* stuck-input guard: never auto-walk after focus loss */
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); stick = { x: 0, y: 0 }; } });
  const js = $('#stick'), knob = $('#knob'); let jsId = null;
  const jsMove = e => { const r = js.getBoundingClientRect(), R = r.width / 2, dx = e.clientX - r.left - R, dy = e.clientY - r.top - R, l = Math.hypot(dx, dy) || 1, m = Math.min(l, R - 8); knob.style.transform = `translate(${dx / l * m}px,${dy / l * m}px)`; const v = Math.min(1, l / Math.max(R - 8, 46)); stick = v < .18 ? { x: 0, y: 0 } : { x: dx / l * v, y: dy / l * v }; };
  js.addEventListener('pointerdown', e => { jsId = e.pointerId; js.setPointerCapture(jsId); jsMove(e); e.preventDefault(); });
  js.addEventListener('pointermove', e => { if (e.pointerId === jsId) jsMove(e); });
  const jsEnd = e => { if (e.pointerId === jsId) { jsId = null; stick = { x: 0, y: 0 }; knob.style.transform = ''; } };
  /* Pinch to zoom on touch screens (Dave, Nov 19 2026): two fingers on the game zoom the view,
     same percentages as Cmd +/- on desktop (50% to 200%), snapping to the nearest quarter. */
  let pinch = null;
  const tDist = ts => Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY);
  cv.addEventListener('touchstart', e => { if (e.touches.length === 2) { pinch = { d: Math.max(40, tDist(e.touches)), z: zoomF }; e.preventDefault(); } }, { passive: false });
  cv.addEventListener('touchmove', e => { if (pinch && e.touches.length === 2) { zoomF = Math.min(2, Math.max(.5, pinch.z * tDist(e.touches) / pinch.d)); queuePinchResize(); e.preventDefault(); } }, { passive: false });
  const pinchEnd = e => { if (pinch && e.touches.length < 2) { pinch = null; zoomF = Math.min(2, Math.max(.5, Math.round(zoomF * 4) / 4)); try { localStorage.setItem('e2w2d-zoom', zoomF); } catch (_) {} resize(); banner('Zoom ' + Math.round(zoomF * 100) + '%', '', 1200); } };
  cv.addEventListener('touchend', pinchEnd); cv.addEventListener('touchcancel', pinchEnd);
  js.addEventListener('pointerup', jsEnd); js.addEventListener('pointercancel', jsEnd);
  let actHeld = false;
  $('#bAct').addEventListener('pointerdown', e => { actQ = true; actHeld = true; e.preventDefault(); });
  addEventListener('pointerup', () => { actHeld = false; }); addEventListener('pointercancel', () => { actHeld = false; });
  $('#dialog').addEventListener('pointerdown', e => { actQ = true; e.preventDefault(); });
  $('#prompt').addEventListener('pointerdown', e => { actQ = true; e.preventDefault(); });
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');

  /* ---------- state ---------- */
  const P = { x: 0, y: 0, dir: 0, t: 0, mv: false, car: null, train: false, mount: null };
  /* Ermalieh's empanada cart lives in the Garage now (Dave, Nov 30 2026):
     parked in the bay where the White Tractor was, still handing out free
     empanadas through the garage room spot (snd 'empcart'). */
  /* Squish (Dave, Nov 22 2026): run somebody over with the monster truck or
     on Rex (Deeno) and they pancake flat for five seconds, then pop back up
     with a spring. Cartoon physics: nobody is hurt, they just need a second. */
  function squishCheck() {
    if (room) return;
    let R = 0;
    if (P.car && P.car.kind === 'monster' && Math.abs(P.car.v) > 20) R = 34;
    else if (P.mount && P.mv) R = 30;
    if (!R) return;
    squishAt(P.x, P.y, R);
    flattenTrees(P.x, P.y, R + 4);
    flattenCarsAt(P.x, P.y, R);
  }
  /* squishAt is shared: net.js calls it when a PEER's monster truck rolls over an NPC, so the flattening shows on every screen, not just the driver's (Dave, Nov 22 2026) */
  function squishAt(x, y, R) {
    if (room) return;
    for (const n of npcs) {
      if (n.room || n.kind || n.sqT !== undefined || n.sqCd) continue;
      if (Math.abs(n.x - x) < R && Math.abs(n.y - y) < R * .8) {
        n.sqT = 0; n.sqPop = 0; n.mv = 0; n.path = null;
        if (Math.hypot(n.x - P.x, n.y - P.y) < 230) { tone(150, .14, 'sine', .2, -70); setTimeout(() => tone(90, .16, 'sine', .13), 45); }
      }
    }
  }
  /* Run-over cars (Dave, Nov 22 2026): the monster truck and Rex flatten
     other cars flat too; a flattened car pops back up after 10 seconds.
     Only parked cars flatten: never the one you are driving or riding,
     never one a peer is driving, and never boats, the ferry or the
     balloon. Shared like squishAt: net.js calls carAt for peer trucks. */
  const carDown = new Map(); // cars index -> Date.now() when flattened
  function carIsDown(c) { const t = carDown.get(cars.indexOf(c)); return t !== undefined && Date.now() - t < 10000; }
  function flattenCarsAt(x, y, R) {
    if (room) return;
    const now = Date.now();
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (c === P.car || c === P.ride || c.remote || c.boat || c.balloon || c.kind === 'ferry' || c.room) continue;
      if (Math.hypot(c.x - x, c.y - y) < 10) continue; // the flattener itself
      if (Math.abs(c.x - x) < R + 14 && Math.abs(c.y - y) < (R + 14) * .8 && !carIsDown(c)) {
        carDown.set(i, now);
        if (Math.hypot(c.x - P.x, c.y - P.y) < 230) { tone(90, .16, 'triangle', .16, -40); setTimeout(() => tone(65, .14, 'sine', .12), 50); }
      }
    }
  }
  function charScaleNow() { return (room && room.charScale) || 0; }   // per-room character draw scale (Dave's house rooms: people bigger vs the painted furniture)
  function sqScaleOf(n) {
    if (n.sqT === undefined) return null;
    const t = n.sqT;
    if (t < 0.12) { const u = t / 0.12; return [1 + 0.3 * u, 1 - 0.78 * u]; }
    if (t < 5) return [1.3, 0.22];
    if (t < 5.5) { const u = (t - 5) / 0.5, w = Math.sin(u * Math.PI); return [1.3 - 0.3 * u - 0.1 * w * (1 - u), 0.22 + 0.78 * u + 0.17 * w]; }
    return null;
  }
  const cam = { x: 0, y: 0 }; let playing = false, wf = 0, clock = 0, dlg = null, back = null, banT = 0, lastPlace = ''; let frameDt = 1 / 60;
  const elMap = $('#map'), elHub = $('#hub'), elPrompt = $('#prompt'), elPlace = $('#place'), elLookout = $('#lookout'), elDText = $('#dText'), elMis = $('#missions');   // cached once: update() used to query these every frame (review item 16)
  const others = () => MAIN.filter(id => id !== S.id);
  const roomSize = () => room ? [room.w * T, room.h * T] : [WW, WH];
  const viewDims = () => { if (!room) return [VW, VH, Z]; const [rw, rh] = roomSize(); if (room.fit === 'contain') { const ze2 = Math.min(cv.width / Math.max(1, rw), cv.height / Math.max(1, rh)); return [Math.ceil(cv.width / ze2), Math.ceil(cv.height / ze2), ze2]; } if (room.side) { const ze2 = Math.max(Z, Math.min(cv.width / Math.max(1, rw), cv.height / Math.max(1, rh))); return [Math.ceil(cv.width / ze2), Math.ceil(cv.height / ze2), ze2]; } const ze = Math.max(Z, cv.width / Math.max(1, rw), cv.height / Math.max(1, rh)); return [Math.ceil(cv.width / ze), Math.ceil(cv.height / ze), ze]; };
  /* Room camera (Dave, Nov 23 2026): side rooms used to fit the whole painting on screen, which
     made the player tiny. Now they frame a window of the room at world zoom (or the tightest fit
     that still shows the floor and the platform, on short screens) and the camera follows the
     player, clamped to the room, so walking left or right pans the room with you. */

  function hud() {
    const f = $('#bFace'); const u = face(S.id); if (u) f.style.backgroundImage = `url(${u})`;
  }
  const faceCache = {};
  function face(id) { if (!atlas) return ''; if (!faceCache[id]) { const hat = id === 'harsh' || id === 'ray' || id === 'erm', n = hat ? 136 : 108, [c, cg] = A.mk(n, n); cg.fillStyle = '#8fd0f6'; cg.fillRect(0, 0, n, n); cg.fillStyle = '#6fc24e'; cg.fillRect(0, n * .72, n, n); if (CAST_ROW[id] !== undefined) cg.drawImage(atlas, 72 - n / 2, CAST_ROW[id] * 196 + (hat ? 0 : 4), n, n, 0, 0, n, n); else { const sh = C.sheet(id); if (sh) cg.drawImage(sh, 3, 1, 18, 14, n * .2, n * .06, n * .6, n * .47); } faceCache[id] = c.toDataURL(); } return faceCache[id]; }
  const HEAD_CROP = { harsh: [12, 8, 120], dave: [19, 9, 110], erm: [7, 4, 130] }; // dave: his head runs 103px tall in the atlas, the generic 86px crop cut his face off at the eyes in boats (Dave, Nov 29 2026)
  function drawHead(id, dir, X, Y, s) { if (!atlas || CAST_ROW[id] === undefined) return; const col = dir === 0 ? 0 : dir === 3 ? 2 : 1; const hc = HEAD_CROP[id]; let sx, ss; if (hc) { sx = col * 144 + hc[0]; ss = hc[2]; } else if (col === 1) { sx = col * 144 + 19; ss = 104; s = Math.round(s * 1.18); } else { sx = col * 144 + 29; ss = 86; } const sy = CAST_ROW[id] * 196 + (hc ? hc[1] : 2); if (dir === 2) { g.save(); g.translate(X, Y); g.scale(-1, 1); g.drawImage(atlas, sx, sy, ss, ss, -s / 2, -s / 2, s, s); g.restore(); } else g.drawImage(atlas, sx, sy, ss, ss, X - s / 2, Y - s / 2, s, s); }
  const mowed = new Set(); let mowDoneAt = 0; window.E2MowDbg = () => mowed.size;
  /* Shared mowing (Dave, Nov 22 2026: "I can't see when Harsh is mowing the
     field. Let me see his work as well!"): each player broadcasts their own
     mowed cells as a 104-bit mask in their presence (net.js), and everyone
     renders the union. The hay bale and the clear timer stay personal. */
  let mowRound = 1; const mowShared = new Set(); let mowSharedRound = 1;
  const mowMaskOf = set => { const b = new Uint8Array(13); for (const k of set) { const q = k.split(','); const i = (+q[1]) * 13 + (+q[0]); if (i >= 0 && i < 104) b[i >> 3] |= 1 << (i & 7); } let out = ''; for (const v of b) out += String.fromCharCode(v); return btoa(out); };
  window.E2MowGet = () => ({ m: mowMaskOf(mowed), e: mowRound });
  window.E2MowSync = (m, e) => { if (typeof m !== 'string' || !(e >= 1)) return; if (e < mowSharedRound) return; if (e > mowSharedRound) { mowShared.clear(); mowSharedRound = e; } let bin = ''; try { bin = atob(m); } catch (err) { return; } for (let i = 0; i < 104; i++) if ((bin.charCodeAt(i >> 3) >> (i & 7)) & 1) mowShared.add((i % 13) + ',' + ((i / 13) | 0)); };
  function banner(big, small, ms = 2600) { const b = $('#banner'); b.innerHTML = `<small>${small}</small><b>${big}</b>`; b.classList.toggle('frostTop', !!(window.E2Frost && P && E2Frost.inFrost(P.x, P.y))); b.classList.add('on'); clearTimeout(banT); banT = setTimeout(() => b.classList.remove('on'), ms); } // Frosthaven: ALL event banners top-centre while on the island; other islands unchanged
  function skyCount() { return (S.skyTalk && S.skyTalk.length) || 0; }
  function skyOpen() { return true; }
  function noteSkyTalk(n) {
    if (!n || n.kind || !n.id || n.id === S.id) return;
    S.skyTalk = S.skyTalk || [];
    if (S.skyTalk.includes(n.id)) return;
    S.skyTalk.push(n.id);
    const c = S.skyTalk.length;
    if (c < 4) banner('Sky Hello ' + c + '/4', 'Achievement: talk to 4 people', 2200);
    else if (!S.skyOpen) { S.skyOpen = true; sfx.found(); banner('Achievement: Sky Hello!', 'You talked to 4 people', 3600); }
    save(); achCheck();
  }
  function enterSky() { back = { x: W.PORTAL[0], y: W.PORTAL[1] + 16 }; room = W.ROOMS.sky; P.x = room.dx; P.y = room.dy; P.dir = 0; sfx.door(); banner(room.name, 'Now entering', 1800); fade(); }
  /* Fly the balloon off the top-left corner of the island and you drift up
     into Sky World (Dave, Nov 22 2026). Your balloon stays parked at the
     corner, and the sky balloon brings you back to it. */
  function enterSkyBalloon() { const c = P.car; back = { x: Math.round(c.x), y: Math.round(c.y) + 24 }; c.v = 0; P.car = null; room = W.ROOMS.sky; P.x = room.dx; P.y = room.dy; P.dir = 0; sfx.door(); banner(room.name, 'Now entering', 1800); fade(); }
  function enterSkyRide(x, y) { P.ride = null; back = { x: Math.round(x), y: Math.round(y) + 24 }; room = W.ROOMS.sky; P.x = room.dx; P.y = room.dy; P.dir = 0; sfx.door(); banner(room.name, 'Now entering', 1800); fade(); }
  /* The Captain's Quarters (Dave, Nov 30 2026): press Q while sailing or riding
     the Pirate Ship to go below deck. The ship waits where she is; walking out
     of the cabin puts you back aboard her, at the helm if she is still yours. */
  let quartersShip = null;
  function enterQuarters() { const c = (P.car && P.car.kind === 'pirate') ? P.car : (P.ride && P.ride.kind === 'pirate') ? P.ride : null; if (!c || room) return; quartersShip = c; back = { x: Math.round(c.x), y: Math.round(c.y) + 24 }; c.v = 0; P.car = null; P.ride = null; room = W.ROOMS.quarters; room._bgTries = 0; room._bgNext = 0; ensureRoomBg(room); P.x = room.dx || room.w * 8; P.y = room.h * T - 14; P.dir = 3; sfx.door(); banner(room.name, 'Now entering', 1800); fade(); }
  let skyNightOn = false; const skyNight = () => !!skyNightOn;
  function say(n, text) { dlg = { n, text, i: 0, t: 0 }; const d = $('#dialog'); d.hidden = false; $('#dName').textContent = n.name; $('#dText').textContent = ''; const im = $('#dFace'); im.src = n.face || (n.kind ? critterFace(n.kind) : face(n.id)); }
  function checkWin() { if (!S.done && S.found.length >= W.PLACES.length && others().every(id => S.met.includes(id))) { S.done = true; save(); setTimeout(() => { sfx.win(); banner('You found the whole island!', 'Every place, every friend', 6000); }, 900); } }

  const RESTAURANTS = ['kaintayo', 'dhaba', 'coffee'];
  let gateAt = 0;
  function foodGate(d) {
    if (!d || !d.b || !RESTAURANTS.includes(d.b.enter) || S.foodie || myInv().includes('empanada')) return false;
    const now = performance.now();
    if (now - gateAt > 3600) { gateAt = now; banner('Restaurants are for cart customers', "Grab a free empanada from Ermalieh's cart in the Garage first!", 3200); tone(180, .08, 'square', .05); }
    return true;
  }
  function enterRoom(d) { back = { x: d.x, y: d.y + 10 }; room = W.ROOMS[d.b.enter]; room._bgTries = 0; room._bgNext = 0; ensureRoomBg(room); P.x = room.dx || room.w * 8; P.y = room.h * T - 14; P.dir = 3; sfx.door(); banner(room.name, 'Now entering', 1800); fade(); if (room.id === 'oficina') { pollMissions(); boardDone('oficina'); } if (['eiffel','bigben','colosseum','sagradain','pantheon','pisain','euroobs','eurocastle'].includes(room.id)) boardDone('euro_interior'); if (room.id === 'orangestore') loadOrange(); }

  function leaveRoom() { const wasQ = room && room.id === 'quarters'; const b = back; if (b.room) { room = b.room; back = b.prev; } else room = null; P.x = b.x; P.y = b.y; P.dir = 0; sfx.door(); fade(); if (wasQ && quartersShip) { const c = quartersShip; quartersShip = null; if (c.remote) P.ride = c; else { P.car = c; c.v = 0; } P.x = c.x; P.y = c.y; P.dir = c.dir; } }
  function enterDoor(x, id) { const retY = (room && room.id === 'sky') ? 180 : (room && room.doorY ? room.doorY + 8 : (P ? P.y + 6 : 50)); back = { x, y: retY, room, prev: back }; room = W.ROOMS[id]; room._bgTries = 0; room._bgNext = 0; ensureRoomBg(room); P.x = room.dx || room.w * 8; P.y = room.h * T - 14; P.dir = 3; sfx.door(); banner(room.name, 'Now entering', 1800); fade(); if (id === 'skycastle' && window.E2ZeldaCastle) window.E2ZeldaCastle.syncVisuals(); }
  function fade() { if (fadeMuted) { fadeMuted = false; return; } const f = $('#fade'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  /* Smooth door transitions (Dave, Nov 19 2026): walking through a door fades the screen to
     black, swaps the room under the black, then fades back in, so you never see yourself
     standing on top of the door art. */
  let doorFade = 0, doorDir = 0, doorSwap = null, fadeMuted = false;
  function goThrough(fn) { if (doorSwap || doorDir) return; doorSwap = fn; doorDir = 1; }
  function doorTick(dt) { if (!doorDir) return; doorFade += doorDir * dt / (doorDir > 0 ? .12 : .22); if (doorDir > 0 && doorFade >= 1) { doorFade = 1; const f = doorSwap; doorSwap = null; fadeMuted = true; if (f) f(); doorDir = -1; } else if (doorDir < 0 && doorFade <= 0) { doorFade = 0; doorDir = 0; } }

  /* ---------- update ---------- */
  function jeepHead(c) { const diag = c.ix !== undefined && c.v > 2 && Math.abs(c.ix) > .25 && Math.abs(c.iy) > .25, k = diag ? (c.iy > 0 ? 'd' : 'u') + (c.ix > 0 ? 'r' : 'l') : DIRNAMES[c.dir]; return { left: [-5, 25], right: [5, 25], up: [0, 38], down: [0, 33], ul: [-12, 34], ur: [12, 34], dl: [-12, 34], dr: [12, 34] }[k] || [5, 25]; }
  function ftHead(c) { const diag = c.ix !== undefined && c.v > 2 && Math.abs(c.ix) > .25 && Math.abs(c.iy) > .25, k = diag ? (c.iy > 0 ? 'd' : 'u') + (c.ix > 0 ? 'r' : 'l') : DIRNAMES[c.dir]; return { left: [-48, 50], right: [48, 50], up: [-14, 113], down: [14, 11], ul: [-46, 100], ur: [46, 100], dl: [-27, 28], dr: [27, 28] }[k] || [-48, 50]; }
  // Seat positions in (forward, starboard) vehicle-local coords, rotated by
  // the vehicle's current heading (same sprite key logic as drawCar) and
  // centred on the drawn sprite, whose bottom edge sits at c.y + 8 (c.y + 5
  // for the side sprites). The Cigarette Boat's seats come from Dave's art:
  // driver front starboard, three passenger seats behind and beside.
  const CIG_DRIVER = [3, 3.5], CIG_SEATS = [[3, -3.5], [-7, 3.5], [-7, -3.5]]; // the side art draws the cockpit seats a touch behind centre, and sideTop lifts side-view heads up into the seat (Dave, Nov 22 2026: his face sat too far forward and too low heading left)
  const CIG_DRIVER_V = [-10, 3.5], CIG_SEATS_V = [[-10, -3.5], [-17, 3.5], [-17, -3.5]]; // up/down/diagonal headings: the cockpit in Dave's art sits at the stern, so vertical seats use back-set forward offsets; the side values above put heads out on the foredeck (Dave, Nov 23 2026: "face is messed up on the cigarette boat")
  function cigSeat(c, pair, pairV) { const diag = c.ix !== undefined && c.v > 2 && Math.abs(c.ix) > .25 && Math.abs(c.iy) > .25, p = (diag || (c.dir !== 1 && c.dir !== 2)) ? pairV : pair; return seatOff(c, p[0], p[1], true); }
  function cigSeatAt(c) { const o = cigSeat(c, CIG_DRIVER, CIG_DRIVER_V); return [c.x + o[0], c.y + o[1]]; } // absolute driver seat for net.js remote rendering
  // The ferry's bridge in Dave's side art sits toward the bow and the deck faces one side;
  // rotated up/down the old centred offsets threw the driver's head off the hull into the
  // water (Dave, Nov 23 2026). Measured on the rotated art: up o [13,-95], down o [-8,-21].
  const ferryDiag = c => c.ix !== undefined && c.v > 2 && Math.abs(c.ix) > .25 && Math.abs(c.iy) > .25;
  const ferryVert = c => ferryDiag(c) ? Math.abs(c.iy) >= Math.abs(c.ix) : (c.dir !== 1 && c.dir !== 2);
  const ferryOff = c => { if (ferryDiag(c) && Math.abs(c.ix) > Math.abs(c.iy)) return c.ix > 0 ? [30, -34] : [-30, -34]; if (ferryDiag(c)) return c.iy < 0 ? [13, -95] : [-8, -21]; return c.dir === 3 ? [13, -95] : [-8, -21]; };
  const FERRY_SEATS_UP = [[13, -78], [13, -52], [13, -26], [13, 0]], FERRY_SEATS_DOWN = [[-8, -104], [-8, -78], [-8, -52], [-8, -26]];
  function ferrySeatAt(c) { if (!ferryVert(c)) return [c.x + (c.dir === 2 ? 30 : -30), c.y - 34]; const o = ferryOff(c); return [c.x + o[0], c.y + o[1]]; } // absolute driver seat for net.js remote rendering
  const PLANE_DRIVER = [3, 0]; // the RC plane's cockpit: measured on Dave's sheet, the canopy center sits 3px behind the sprite center; at 12 the pilot's face rode on the nose (Dave, Nov 23 2026)
  const TRACTOR_DRIVER = [-4, 0]; // on the yellow seat of Dave's tractor art, just behind the wheel
  function seatOff(c, f, s, sideTop) { const diag = c.ix !== undefined && c.v > 2 && Math.abs(c.ix) > .25 && Math.abs(c.iy) > .25, k = diag ? (c.iy > 0 ? 'd' : 'u') + (c.ix > 0 ? 'r' : 'l') : DIRNAMES[c.dir], spr = c.spr[k] || c.spr.down, side = k === 'left' || k === 'right'; let hx, hy; if (diag) { const m = Math.hypot(c.ix, c.iy) || 1; hx = c.ix / m; hy = c.iy / m; } else { const dv = [[0, 1], [-1, 0], [1, 0], [0, -1]][c.dir] || [0, 1]; hx = dv[0]; hy = dv[1]; } const cy = (side ? 5 : 8) - (spr ? spr.height : 0) / 2; return [Math.round(f * hx - s * hy), Math.round(sideTop && side ? 5 - (spr ? spr.height : 0) + (sideTop === 'bed' ? 14 : 3) : cy + f * hy + s * hx)]; }
  function seatAt(c, f, s, st) { const o = seatOff(c, f, s, st); return [c.x + o[0], c.y + o[1]]; }
  function rideSeats(c) { if (c.kind === 'cigarette') return CIG_SEATS.map((pr, i) => cigSeat(c, pr, CIG_SEATS_V[i])); if (c.fly) { const st = []; for (let i = 0; i < 12; i++) st.push(seatOff(c, 3 - ((i / 2) | 0) * 5, i % 2 ? 4 : -4)); return st; } if (c.kind === 'foodtruck') return [[20, 2], [-20, 2], [20, 16], [-20, 16], [0, 18]]; if (c.kind === 'ferry') return ferryVert(c) ? ((ferryDiag(c) ? c.iy < 0 : c.dir === 3) ? FERRY_SEATS_UP : FERRY_SEATS_DOWN) : [[36, -4], [12, -4], [-12, -4], [-36, -4]]; if (c.kind === 'monster') return [[-13, -7], [-13, 7], [-21, 0]].map(([f, s2]) => seatOff(c, f, s2, 'bed')); if (c.kind === 'rickshaw') return [[11, 4], [-11, 4]]; if (c.kind === 'tractor') return [seatOff(c, -10, 11)]; if (c.kind === 'frostsled' || c.kind === 'frostmobile') { const dv = [[0, 1], [-1, 0], [1, 0], [0, -1]][c.dir] || [1, 0]; return [[dv[0] * -17, dv[1] * -17 - 2]]; } if (c.boat) return [[13, -3], [-13, -3], [0, -6]]; if (c.balloon) return [[8, -11], [-8, -11]]; return [[12, -2], [-12, -2], [0, 12]]; }
  /* A character played by a real person right now (or by me) is not an NPC:
     no talk panel for them, and their NPC twin stays offstage while they are
     in the world. (Dave, Nov 22 2026, after the Harsh panel popped up at the
     dock while the real Harsh was playing.) */
  function realHere(id) { if (!id) return false; if (id === S.id) return true; try { return !!(window.E2LiveChars && E2LiveChars().has(id)); } catch (e) { return false; } }
  window.E2RealHere = realHere;
  function nearest() { // what would ACTION do right now?
    if (P.train) return { t: 'offtrain', label: 'Hop off the', what: 'E2 Express' };
    if (!room && window.E2Euro && E2Euro.ferryActive && E2Euro.ferryActive()) return { t: 'ferryskip', label: 'Skip the', what: 'ferry ride' };
    if (!room && window.E2Frost && E2Frost.rideActive && E2Frost.rideActive()) return { t: 'frostskip', label: 'Skip the', what: 'ride' }; // Frosthaven scripted rides
    if (!room && window.E2Euro && E2Euro.trainRiding && E2Euro.trainRiding()) return { t: 'trainoff', label: 'Hop off the', what: 'Euro Express' };
    if (P.car) return P.car.fly ? { t: 'exit', label: 'Land', what: 'Plane' } : { t: 'exit', label: (P.car.kind === 'monster' && room && room.id === 'customs') ? 'Hop out &bull; <kbd style="background:rgba(255,255,255,0.25);padding:1px 5px;border-radius:3px;margin:0 4px;">C</kbd>Customize Truck' : 'Hop out', what: '' };
    if (P.ride) return { t: 'exitride', label: 'Hop out', what: '' };
    if (P.mount) return { t: 'dismount', label: 'Hop off', what: P.mount.name };
    let best = null, bd = 1e9;
    // No talking to the farm animals (Dave, Nov 25 2026): chickens, cows, pigs and sheep are scenery, not conversations.
    for (const n of npcs) if (n.room === room && n.sqT === undefined && !realHere(n.id) && n.kind !== 'chicken' && n.kind !== 'cow' && n.kind !== 'pig' && n.kind !== 'sheep') { const d = Math.hypot(n.x - P.x, n.y - P.y); if (d < 50 && d < bd) { bd = d; best = n.kind === 'llama' ? { t: 'llamaopen', n, label: 'Open', what: 'LlamaChat' } : n.kind === 'dino' ? { t: 'mount', n, label: 'Ride', what: n.name } : { t: 'talk', n, label: n.panel ? 'Open' : 'Talk to', what: n.panel ? "Steve's desk" : n.name }; } }
    for (const sp of spots) if (sp.room === room && sp.meet !== S.id && !realHere(sp.meet)) { const d = Math.hypot(sp.x - P.x, sp.y - P.y); if (d < sp.r && d < bd) { bd = d; best = { t: 'spot', sp, label: sp.label, what: sp.what }; } }
    if (room) {
      if (room.id === 'sky') { const pd = Math.hypot(room.px - P.x, room.py - P.y); if (pd < 36 && pd < bd) { bd = pd; best = { t: 'skyleave', label: 'Return to', what: 'the island' }; } if (room.bx != null) { const bd2 = Math.hypot(room.bx - P.x, room.by - P.y); if (bd2 < 44 && bd2 < bd) { bd = bd2; best = { t: 'skyballoon', label: 'Fly back in the', what: 'Hot Air Balloon' }; } } if (room.lx != null) { const ld = Math.hypot(room.lx - P.x, room.ly - P.y); if (ld < 42 && ld < bd) { bd = ld; best = { t: 'lookout', label: 'Look out over', what: 'E2 Island' }; } } for (const it of room.items) if (it.name === 'chime') { const d = Math.hypot(it.x + 9 - P.x, it.y + 32 - P.y); if (d < 32 && d < bd) { bd = d; best = { t: 'chime', label: 'Ring the', what: 'wind chime' }; } } for (const it of room.items) if (it.name === 'picnicBlanket') { const d = Math.hypot(it.x + (it.spr.width >> 1) - P.x, it.y + (it.spr.height >> 1) - P.y); if (d < 30 && d < bd + 4) { bd = d; best = { t: 'picnic', it, label: 'Sit for a', what: 'picnic' }; } } }
      if (room.doors) { for (const [dx_, id] of room.doors) { const d = Math.hypot(dx_ - P.x, (room.doorY || 32) - P.y); if (d < 40 && d < bd) { bd = d; best = { t: 'roomDoor', dx: dx_, id, label: 'Enter', what: (W.ROOMS[id] && W.ROOMS[id].name) || id }; } } }
      for (const it of room.items) if (it.name === 'piano') { const d = Math.hypot(it.x + 16 - P.x, it.y + 24 - P.y); if (d < 34 && d < bd + 6) { bd = d; best = { t: 'piano', it, label: 'Play the', what: 'piano' }; } }
      for (const it of room.items) if (it.name === 'tv') { const d = Math.hypot(it.x + 82 - P.x, it.y + 84 - P.y); if (d < 56 && d < bd + 6) { bd = d; best = { t: 'tv', label: 'Open the', what: 'E2 Hub' }; } }
      for (const it of room.items) if (it.name === 'board') { const d = Math.hypot(it.x + 38 - P.x, it.y + 46 - P.y); if (d < 52 && d < bd + 6) { bd = d; best = { t: 'board', label: 'Open the', what: 'Design Board' }; } }
      for (const it of room.items) if (it.name === 'desk' && room.id === 'oficina' && it.y === 258) { const d = Math.hypot(it.x + 15 - P.x, it.y + 32 - P.y); if (d < 48 && d < bd + 6) { if (it.x === 44) { bd = d; best = { t: 'hiring', label: 'Open', what: "Haddie's Hiring HQ" }; } else if (it.x === 108) { bd = d; best = { t: 'partner', label: 'Open', what: "Hank's Partnerships" }; } else if (it.x === 172) { bd = d; best = { t: 'commerce', label: 'Open', what: "Tippy's Commerce" }; } } }
      for (const it of room.items) if (it.name === 'bigdesk' && room.id === 'oficina') { const d = Math.hypot(it.x + 32 - P.x, it.y + 30 - P.y); if (d < 54 && d < bd + 6) { if (it.x === 32) { bd = d; best = { t: 'davedesk', label: 'Open', what: "Dave's Dashboard" }; } else if (it.x === 112) { bd = d; best = { t: 'harshdesk', label: 'Open', what: "Harsh's Games" }; } } }
      for (const it of room.items) if (it.name === 'atm' && room.id === 'oficina') { const d = Math.hypot(it.x + 8 - P.x, it.y + 28 - P.y); if (d < 44 && d < bd + 6) { bd = d; best = { t: 'ofatm', label: 'Use', what: 'ATM' }; } }
      if (room.id === 'comedy' && !best && P.y < 80 && Math.abs(P.x - 156) < 30) best = { t: 'joke', label: 'Tell a', what: 'joke' };
    }
    if (!room) {
      if (TR.v < 14) for (const c of TR.cars) { const d = Math.hypot(c.x - P.x, c.y - P.y); if (d < 40 && d < bd && (TR.at || !inTunnel(c.x, c.y))) { bd = d; best = { t: 'train', label: 'Board the', what: 'E2 Express' }; } }
      for (const d of doors) { const dd = Math.hypot(d.x - P.x, d.y + 6 - P.y); const dr = (d.b && /^frost-/.test(d.b.enter || '')) ? 48 : 32; /* round 20: Enter prompt shows at the entrance, not only on the exact doorstep (2nd glass igloo seemed to have none) */ if (dd < dr && dd < bd) { bd = dd; best = d.closed ? { t: 'closed', d, label: 'Knock', what: '' } : { t: 'door', d, label: 'Enter', what: d.b.label }; } }
      /* Grape juice at the Corner Grocery (Dave, Nov 22 2026): the spot
         sits just outside the grocery door (door at 1638,1462). The
         prompt already renders <kbd>E</kbd> for every action and E
         queues act(), so E buys when this is the nearest action. */
      const jd = Math.hypot(1638 - P.x, 1482 - P.y); if (jd < 36 && jd < bd) { bd = jd; best = { t: 'juicebuy', label: 'Buy', what: 'a grape juice \u00B7 \u20B10.25' }; }
      { const [px, py] = W.PORTAL; const pd = Math.hypot(px - P.x, py - P.y); if (pd < 36 && pd < bd) { bd = pd; best = { t: 'skyportal', label: skyOpen() ? 'Enter' : 'Inspect', what: skyOpen() ? 'the Sky Islands' : 'the Sky Portal' }; } }
    }
    try { const DBG = window.E2NetDbg; if (DBG && DBG.peers) { const pw = room ? '2d:' + room.id : ''; for (const p of DBG.peers.values()) { if ((p.w || '') !== pw || p.cv >= 0 || p.pr >= 0) continue; const d = Math.hypot(p.x - P.x, p.y - P.y); if (d < 48 && d < bd) { bd = d; best = { t: 'ptalk', p, label: 'Talk to', what: p.nm || (C.CAST[p.c] || {}).name || 'player' }; } } } } catch (e) {}
    if (!room && window.E2Euro && E2Euro.ferryBoardAt) { const fb = E2Euro.ferryBoardAt(P.x, P.y); if (fb && 12 < bd) { bd = 12; best = { t: 'spot', sp: fb, label: fb.label, what: fb.what }; } }
    if (!room && window.E2Euro && E2Euro.trainBoardAt) { const tb = E2Euro.trainBoardAt(P.x, P.y); if (tb && 12 < bd) { bd = 12; best = { t: 'spot', sp: tb, label: tb.label, what: tb.what }; } }
    if (!room && window.E2Frost && E2Frost.boardAt) { const fb = E2Frost.boardAt(P.x, P.y); if (fb && 12 < bd) { bd = 12; best = { t: 'spot', sp: fb, label: fb.label, what: fb.what }; } } // Frosthaven ferry boarding, same priority as Euroville
    for (const c of cars) { if (c.room !== room) continue; if (c.scripted) continue; if (c.remote && c.kind === 'bike') continue; const cspr = c.spr[DIRNAMES[c.dir]] || c.spr.down, crad = c.kind === 'ferry' ? 64 : c.kind === 'pirate' ? 76 : c.kind === 'sailboat' ? 56 : c.boat ? 48 : Math.max(30, Math.max(9, (cspr.width >> 1) - 3) + 12); const d = Math.hypot(c.x - P.x, c.y - 5 - P.y); if (d < crad && d < bd) { bd = d; best = c.remote ? { t: 'ride', c, label: 'Ride in the', what: c.name } : { t: 'car', c, label: (c.kind === 'monster' && room && room.id === 'customs') ? 'Drive &bull; <kbd style="background:rgba(255,255,255,0.25);padding:1px 5px;border-radius:3px;margin:0 4px;">C</kbd>Customize the' : (c.kind === 'jetski' || c.kind === 'frostsled' || c.kind === 'frostmobile') ? 'Ride the' : c.boat ? 'Sail the' : (c.balloon || c.fly) ? 'Fly the' : (c.kind === 'bike' || c.kind === 'scooter') ? 'Ride the' : 'Drive the', what: c.name }; } }
    return best;
  }
  let jokeI = 0;
  function act(a) {
    if (!a) return;
    if (a.t === 'talk' && a.n.panel && window.E2Steve) { noteSkyTalk(a.n); E2Steve.open(a.n); return; }
    if (a.t === 'talk') { const n = a.n; noteSkyTalk(n); n.dir = Math.abs(P.x - n.x) > Math.abs(P.y - n.y) ? (P.x < n.x ? 1 : 2) : (P.y < n.y ? 3 : 0); P.dir = [3, 2, 1, 0][n.dir]; const first = n.crew && !S.met.includes(n.id); if (window.E2Talk) E2Talk.open(n); else say(n, n.lines[n.li++ % n.lines.length]); noteTalked(n.id); if (first) { S.met.push(n.id); sfx.meet(); hud(); save(); checkWin(); } }

    else if (a.t === 'ptalk') { const p = a.p; P.dir = Math.abs(p.x - P.x) > Math.abs(p.y - P.y) ? (p.x < P.x ? 1 : 2) : (p.y < P.y ? 3 : 0); if (window.E2NetDbg && E2NetDbg.openChat) E2NetDbg.openChat(); }
    else if (a.t === 'llamaopen') { openDesk('LlamaChat', 'https://llamachat.lol/'); }
    else if (a.t === 'mount') { const n = a.n; P.mount = n; n.mv = 0; P.x = n.x; P.y = n.y; P.dir = n.dir; banner(n.name, 'Giddyup! You are riding Rex', 1800); tone(392, .09, 'square', .05, 60); setTimeout(() => tone(523, .12, 'square', .05, 80), 110); }
    else if (a.t === 'dismount') { const n = P.mount; P.mount = null; const p = freeSpot(Math.round(n.x), Math.round(n.y + 22), 5, 3, 0, null, 120); if (p) { P.x = p[0]; P.y = p[1]; } P.dir = 0; n.tx = n.x; n.ty = n.y; n.t = 2.5; sfx.out(); }
    else if (a.t === 'car') { carDown.delete(cars.indexOf(a.c)); if (a.c.remote) { P.ride = a.c; sfx.car(); banner(a.c.name, 'Riding along', 1400); } else { P.car = a.c; a.c.v = 0; sfx.car(); banner(a.c.name, a.c.kind === 'pirate' ? 'All aboard · Q for the Captain\'s Quarters' : a.c.boat ? 'All aboard' : 'Buckle up', 1600); if (a.c.kind === 'monster') boardDone('monster'); if (a.c.kind === 'plane') boardDone('plane'); } }
    else if (a.t === 'ride') { carDown.delete(cars.indexOf(a.c)); P.ride = a.c; sfx.car(); banner(a.c.name, 'Riding along', 1400); }
    else if (a.t === 'ferryskip') { if (window.E2Euro && E2Euro.ferrySkip) E2Euro.ferrySkip(); }
    else if (a.t === 'frostskip') { if (window.E2Frost && E2Frost.ferrySkip) E2Frost.ferrySkip(); }
    else if (a.t === 'trainoff') { if (window.E2Euro && E2Euro.alightTrain) E2Euro.alightTrain(); }
    else if (a.t === 'exitride') { const c = P.ride; P.ride = null; swimOK = true; const p = freeSpot(Math.round(c.x), Math.round(c.y + 22), 5, 3, 0, null, 150); swimOK = false; if (p) { P.x = p[0]; P.y = p[1]; } sfx.out(); }
    else if (a.t === 'exit') { const c = P.car, side = c.dir === 1 || c.dir === 2; const espr = c.spr[DIRNAMES[c.dir]] || c.spr.down, ehw = Math.max(9, (espr.width >> 1) - 3), ehh = Math.max(7, (espr.height >> 1) - 5); let p = null; swimOK = true; for (const [dx, dy] of side ? [[0, ehh + 16], [0, -ehh - 24], [-(ehw + 18), 0], [ehw + 18, 0]] : [[-(ehw + 14), 0], [ehw + 14, 0], [0, ehh + 18], [0, -ehh - 24]]) if (!blocked(c.x + dx, c.y + dy, 5, 3, 0)) { p = [c.x + dx, c.y + dy]; break; } if (!p) { for (let r = 24; r <= 104 && !p; r += 8) for (let k = 0; k < 16; k++) { const x = c.x + Math.cos(k * Math.PI / 8) * r, y = c.y + Math.sin(k * Math.PI / 8) * r; if (!blocked(x, y, 5, 3, 0)) { p = [x, y]; break; } } } swimOK = false; if (!p) { banner(c.boat ? 'Get closer to the shore' : c.balloon ? 'No clear spot to land below' : 'No room to hop out here', 'Hmm', 1500); return; } P.car = null; c.v = 0; P.x = p[0]; P.y = p[1]; sfx.out(); }
    else if (a.t === 'spot') { const sp = a.sp; if (room === W.ROOMS.ralph && sp.snd?.startsWith('ralph-')) { useRalphRoom(sp.snd.slice(6)); return; } if (sp.snd === 'euro_atlas') { toggleMap(); window.__mapFrame?.('euro'); return; } if (window.E2Euro && E2Euro.inEuro(P.x, P.y) && /Eiffel Tower|Paris/i.test(sp.what || '')) boardDone('euro_paris'); if (sp.what === 'the Euroville welcome board') { openBoard(); return; } if (sp.snd === 'monstertruck') { const _mtn = (new URLSearchParams(location.search).get('name') || localStorage.getItem('e2w2d-nick') || '').trim() || C.CAST[S.id].name; openDesk('Monster Truck Alley', 'https://openarcade.lol/monstertruckalley/?name=' + encodeURIComponent(_mtn) + '&char=' + encodeURIComponent(S.id)); /* Dec 3 2026: pass identity so the Alley multiplayer shows your real name + avatar */ setTimeout(() => { const fr = $('#deskFrame'); if (fr) { try { fr.focus(); } catch (e) {} } }, 400); return; } if (sp.snd === 'dirtbike') { openDesk('E2 Dirtbike Ride', 'https://openarcade-api.dlaneycreative.workers.dev/play/e2-bike-racing/'); /* fixed Nov 30 2026: the old URL 404ed (uploads have no page on openarcade.lol; they play from the API worker) and Dave renamed the game E2 Dirtbike Ride */ setTimeout(() => { const fr = $('#deskFrame'); if (fr) { try { fr.focus(); } catch (e) {} } }, 400); return; } if (sp.snd === 'hoops') { if (window.E2Hoops) E2Hoops.open(); return; } if (sp.snd === 'ski_open') { openDesk('Ski Freeze', 'https://openarcade.lol/play/skifreeze/'); setTimeout(() => { const fr = $('#deskFrame'); if (fr) { try { fr.focus(); } catch (e) {} } }, 400); return; } /* Dave, Nov 30 2026: the Alps ski spot pops up Ski Freeze, the full Open Arcade game, instead of the built-in E2Ski mini run. ski.js is untouched; restore it by putting E2Ski.open() back here. */ if (sp.snd && sp.snd.startsWith('ferry_') && window.E2Euro && E2Euro.startFerry) { E2Euro.startFerry(sp.snd === 'ferry_to_e2' ? 'e2' : 'euro'); return; } if (sp.snd === 'eurotrain' && window.E2Euro && E2Euro.boardTrain) { E2Euro.boardTrain(); return; } if (sp.snd === 'enter_skycastle') { goThrough(() => enterDoor(960, 'skycastle')); return; } if (room && room.id === 'eiffel' && /stairs/.test(sp.what || '')) { const ent = (room.doors || []).find(dd => dd[1] === 'eiffel-top'); goThrough(() => enterDoor((ent && ent[0]) || 384, 'eiffel-top')); return; }
    if (sp.snd && sp.snd.startsWith('frost_') && window.E2Frost && E2Frost.spot(sp.snd, sp)) return; // Frosthaven activities route
    if (sp.snd && sp.snd.startsWith('clothes')) { if (window.E2Clothes) window.E2Clothes.open(sp.snd); return; } if (sp.snd && sp.snd.startsWith('zelda_') && window.E2ZeldaCastle) { E2ZeldaCastle.interact(sp.snd, sp); return; }
    if (sp.snd && sp.snd.startsWith('orange_')) { if (window.OrangeStore) { OrangeStore.interact(sp.snd, sp); return; } loadOrange(() => { if (window.OrangeStore) OrangeStore.interact(sp.snd, sp); }); return; }
    if (sp.snd === 'empcart') { const was = !!S.foodie; if (!was) { S.foodie = true; save(); } grantItem('empanada'); if (window.E2PaintTippy) E2PaintTippy(); sfx.found(); banner(was ? 'Another empanada! Free' : 'Empanada! Restaurants unlocked', "Ermalieh's empanada cart", 2600); return; }
    if (sp.snd && sp.snd.startsWith('customs_') && window.E2Customs) { E2Customs.open(sp.snd); return; } if (sp.snd && sp.snd.startsWith('cab:')) { const cn = { ast: 'Asteroids', brk: 'Breakout', rail: 'Rail Runner', snk: 'Snake', flp: 'Flappy Flight', e2: 'E2 World' }[sp.snd.slice(4)]; if (cn) { openDesk(cn, 'https://openarcade.lol/cabinetgames/?g=' + sp.snd.slice(4) + '&v=2'); setTimeout(() => { const fr = $('#deskFrame'); if (fr) { try { fr.focus(); } catch (e) {} } }, 400); return; } } if (sp.snd === 'beachrun') { openDesk('Beach Run!', 'https://e2.life/BeachRun/'); return; } if (sp.snd === 'ridgerunner') { openDesk('Ridge Runner', 'https://openarcade.lol/play/coastalridgegp2/'); return; } if (sp.snd === 'pong') { openPong(); return; } if (sp.snd === 'missions') { openBoard(); return; } if (sp.snd === 'claw') { playClaw(); return; } if (sp.snd === 'ermstories') { openDesk("Ermalieh's Stories", 'https://booktube.lol/authors/ermalieh/'); return; } if (sp.snd === 'piano') { openPiano({ x: sp.x - 16, y: sp.y - 20, spr: { width: 32, height: 26 } }); return; } if (sp.snd === 'atm') { openAtm(); return; } if (sp.snd === 'hub') { openHub(); return; } if (sp.snd === 'design') { openDesign(); return; } if (sp.snd === 'hiring') { openHiring(); return; } if (sp.snd === 'partner') { openPartner(); return; } if (sp.snd === 'commerce') { openDesk('Commerce', 'https://e2.life/commerce'); return; } if (sp.snd === 'davedesk') { openDesk("Dave's Dashboard", 'https://e2.life/d/'); return; } if (sp.snd === 'harshdesk') { openDesk("Harsh's Games", 'https://openarcade.lol/harshgames/'); return; } if (sp.snd === 'davepage') { openDesk("Dave's Computer", 'https://e2.life/DaveComputer/'); return; } if (sp.snd === 'dhpage') { openDesk("Harsh's Computer", 'https://e2.life/dh/'); return; } if (sp.snd === 'harshvid') { openDesk('Harsh From India', 'https://youboob.lol/watch/daily-life-of-harsh'); return; } if (sp.snd === 'analytics') { openDesk('Analytics', 'https://e2.life/analytics/'); return; } if (sp.snd === 'goals') { openDesk('Goals', 'https://e2.life/goals/'); return; } if (sp.snd === 'llama') { openDesk('LlamaChat', 'https://llamachat.lol/'); return; } if (sp.snd === 'studio') { openDesk('The Studio', 'https://www.thestudio.io/'); return; } if (sp.snd === 'shippy') { openDesk('Shippy: Recent Shipments', 'https://e2.life/shippy/'); return; } if (sp.snd === 'updates') { openDesk('E2 Updates', 'https://e2.life/updates/'); return; }

        if (sp.snd === 'glove') { noteTalked('glove'); if (window.E2Talk) E2Talk.open({ id: 'glove', name: 'G Love', x: sp.x, y: sp.y, lines: ['You are on E2 Radio, baby. I take requests, so ask me for a song and the whole island hears it.', 'Funk, soul, and the classics. That is the format, and the format is forever.', 'See a record you like in the crates? Point me at it and I will spin it.'] }); return; } if (sp.snd === 'scoreboard') { openDesk('E2 Scoreboard', 'https://e2.life/scoreboard/'); return; } if (sp.snd === 'dineshdesk') { openDesk('Servers', 'https://e2.life/servers/'); return; } if (sp.snd === 'mikedesk') { openDesk("Mike's Computer: Tasks", 'https://openarcade.lol/mike/'); return; } if (sp.snd === 'ralphdesk') { openDesk("Ralph’s laptop", 'ralph-desktop.html?v=2'); return; } if (sp.snd === 'samdesk') { openDesk("Sam's Computer: Community Scoreboard", 'https://openarcade.lol/sam/scoreboard/'); return; } if (sp.snd === 'quezzastore') { openDesk("Quezza's Store", 'https://tenerr.net/quezza'); return; } if (sp.snd === 'sallydesk') { openDesk("Sally's Computer: Music", 'https://openarcade.lol/sally/'); return; } if (sp.snd === 'chadwickdesk') { openDesk("Chadwick's Computer: Gym", 'https://openarcade.lol/chadwick/'); return; } if (sp.snd === 'stevedesk') { openDesk("Steve's Computer: Incentives", 'https://e2.life/bounties/'); return; } if (sp.snd === 'chestcoin') { if (chestClaimed()) sp.li = 1; else { chestCollect(); sp.li = 0; } } const me = sp.name === 'me'; say({ id: me ? S.id : null, name: me ? C.CAST[S.id].name : sp.name, face: spotFace(sp) }, sp.lines[sp.li++ % sp.lines.length]); if (sp.snd === 'woof') { tone(300, .09, 'square', .06, -80); setTimeout(() => tone(340, .1, 'square', .06, -90), 170); } if (sp.meet && sp.meet !== S.id && !S.met.includes(sp.meet)) { S.met.push(sp.meet); sfx.meet(); hud(); save(); checkWin(); } }
    else if (a.t === 'roomDoor') goThrough(() => enterDoor(a.dx, a.id));
    else if (a.t === 'door') { if (!foodGate(a.d)) { if (window.E2Euro && E2Euro.inEuro(P.x, P.y) && a.d.b && a.d.b.enter === 'bigben') boardDone('euro_london'); goThrough(() => enterRoom(a.d)); } }
    else if (a.t === 'train') { P.train = true; sfx.door(); banner('E2 Express', TR.at ? 'All aboard' : 'Hold on', 1800); boardDone('train'); }

    else if (a.t === 'offtrain') { const c = TR.cars[1]; if (!TR.at && inTunnel(c.x, c.y)) { banner('In the tunnel', 'Hang on', 1300); return; } const p = freeSpot(Math.round(c.x), Math.round(c.y + 20), 5, 3, 0, null, 120); if (!p) { banner('No room to hop off here', 'Hmm', 1400); return; } P.train = false; P.x = p[0]; P.y = p[1]; P.dir = 0; sfx.out(); }
    else if (a.t === 'piano') openPiano(a.it);
    else if (a.t === 'tv') openHub();
    else if (a.t === 'board') openDesign(); else if (a.t === 'hiring') openHiring(); else if (a.t === 'partner') openPartner(); else if (a.t === 'commerce') openDesk('Commerce', 'https://e2.life/commerce'); else if (a.t === 'davedesk') openDesk("Dave's Dashboard", 'https://e2.life/d/'); else if (a.t === 'harshdesk') openDesk("Harsh's Games", 'https://openarcade.lol/harshgames/'); else if (a.t === 'ofatm') openAtm();
    else if (a.t === 'joke') { P.dir = 0; say({ id: S.id, name: C.CAST[S.id].name }, W.JOKES[(jokeI++) % W.JOKES.length]); setTimeout(() => { for (let i = 0; i < 9; i++) setTimeout(() => tone(500 + Math.random() * 500, .07, 'triangle', .04), i * 70 + Math.random() * 40); }, 1900); }
    else if (a.t === 'cartbuy') {
      const was = !!S.foodie;
      // Empanadas are free now (Dave, Nov 23 2026: "Don't charge 20P"). No wallet touch.
      if (!was) { S.foodie = true; save(); }
      grantItem('empanada');
      if (window.E2PaintTippy) E2PaintTippy();
      sfx.found();
      banner(was ? 'Another empanada! Free' : 'Empanada! Restaurants unlocked', "Ermalieh's empanada cart", 2600);
    }
    else if (a.t === 'juicebuy') {
      let paid = false;
      if (window.E2WalletSpend) paid = E2WalletSpend(0.25);
      else { const v = parseFloat(localStorage.getItem('e2w2d-wallet') || ''); const bal = isNaN(v) ? 0 : v; if (bal >= 0.25) { try { localStorage.setItem('e2w2d-wallet', String(bal - 0.25)); } catch (e) {} paid = true; } }
      if (!paid) { banner('Not enough pesos', 'A grape juice is \u20B10.25. Friends can $tip you in chat!', 2800); tone(180, .08, 'square', .05); return; }
      grantItem('grapejuice');
      if (window.E2PaintTippy) E2PaintTippy();
      sfx.found();
      banner('Grape juice! \uD83C\uDF47 \u20B10.25', 'Corner Grocery', 2600);
    }
    else if (a.t === 'closed') { tone(180, .06, 'square', .05); setTimeout(() => tone(180, .06, 'square', .05), 120); banner(a.d.b.house ? 'Nobody home' : 'Closed today', 'Knock knock', 1300); }
    else if (a.t === 'skyportal') { if (!skyOpen()) { banner('Talk to 4 people on the island to open the Sky Portal (' + skyCount() + '/4)', 'Sky Portal', 2800); tone(180, .08, 'square', .05); } else goThrough(enterSky); }
    else if (a.t === 'skyleave' || a.t === 'skyballoon') goThrough(leaveRoom);
    else if (a.t === 'picnic') { P.x = a.it.x + (a.it.spr.width >> 1); P.y = a.it.y + a.it.spr.height - 8; P.dir = 0; P.mv = false; banner('You sit for a picnic', 'Sky Islands', 2200); }
    else if (a.t === 'lookout') openLookout();
    else if (a.t === 'chime') { tone(784, .12, 'sine', .06); setTimeout(() => tone(988, .16, 'sine', .05), 90); setTimeout(() => tone(1174, .22, 'sine', .04), 200); banner('The chime rings out over the clouds', 'Wind Chime', 1800); }
  }
  /* Side-scroller mode (the Welcome Center, Dave Nov 22 2026): inside, you
     walk left to the coin and Space jumps, with Super E2's own physics
     copied number for number: jump velocity 690 + 30% of your run speed,
     gravity 1650 while rising with jump held and 3400 otherwise, terminal
     fall 860, walk 130 / run 210, plus its coyote time and jump buffer. */
  let sideVy = 0, sideCoyote = 0, sideBuffer = 0, sideJumpWas = false;
  function sideMove(dt) {
    if (dlg || piano || assignOpen || !elMap.hidden || !elHub.hidden || !elMis.hidden) { P.mv = false; return; }
    const k = room.pw / room.ref[0], floorY = room.side.floor * k;
    const plats = (room.side.plats || []).map(([px, tp, pw2]) => [px * k, tp * k, pw2 * k]);
    if (P.dir === 3 || P.dir === 0) P.dir = 1;
    /* ACTION jumps too (Dave, Nov 22 2026, on his phone in the Welcome
       Center: "Make action button jump here!"): the touch ACTION button and
       the E key are jump inputs in side rooms, held for a full jump, tapped
       for a hop. If an interaction is in reach (the island map), ACTION
       still talks instead of jumping. */
    const actKey = actHeld || keys.has('e');
    const jumpKey = keys.has(' ') || keys.has('w') || keys.has('arrowup') || stick.y < -.55 || actKey;
    if (jumpKey && !sideJumpWas) { if (actKey && nearest()) { /* interaction wins this press */ } else { sideBuffer = .12; actQ = false; } }
    sideJumpWas = jumpKey;
    const run = keys.has('shift'), maxV = run ? 210 : 130;
    let dir = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    if (!dir && Math.abs(stick.x) > .2) dir = Math.sign(stick.x);
    const vx = dir * maxV;
    P.mv = !!dir;
    if (dir) { P.dir = dir < 0 ? 1 : 2; P.t += dt * (run ? 12 : 9); }
    /* No side walls on platforms (Dave, Nov 30 2026): the platform is the
       reception counter top, and its end faces used to seal the floor
       walkway shut at the desk and the plant, trapping him in the Welcome
       Center. The counter is backdrop: the floor runs the full width of
       the room in front of it, and the top is for standing on. */
    let nx = P.x + vx * dt;
    P.x = Math.max(16, Math.min(room.pw - 12, nx));
    sideBuffer -= dt;
    if (sideBuffer > 0 && sideCoyote > 0) { sideVy = -(690 + Math.abs(vx) * .3); sideBuffer = 0; sideCoyote = 0; tone(500, .09, 'square', .045, 180); }
    const grav = sideVy < 0 && jumpKey ? 1650 : 3400;
    sideVy = Math.min(sideVy + grav * dt, 860);
    const prevY = P.y;
    P.y += sideVy * dt;
    let g = floorY;
    for (const [px, top, pw2] of plats) if (P.x >= px - 6 && P.x <= px + pw2 + 6 && prevY <= top + 1 && P.y >= top) g = Math.min(g, top);
    let landed = false;
    if (sideVy >= 0 && P.y >= g) { P.y = g; sideVy = 0; landed = true; }
    sideCoyote = landed ? .09 : Math.max(0, sideCoyote - dt);
    if (P.x >= room.pw - 14) { sideVy = 0; goThrough(leaveRoom); return; }
    coinTick(); silverTick();
  }
  /* NPC drivers (V0.72): Nadia loops Main Street in the Tugboat Mini, Yusuf
     loops Second Street in the City Cruiser, both at a modest pace, ping
     ponging end to end. Like the wandering cast this is local flavour: every
     client runs the same loop, no net sync involved, and no car indices or
     vehicle data change. A driver waits if another car is right ahead, and
     if you hop in, they hand you the keys: when you hop out, they drive the
     car back to their street and carry on. */
  function updateDrivers(dt) {
    if (room) return;
    for (const c of cars) {
      const dv = c.drive; if (!dv) continue;
      if (P.car === c || P.ride === c) { dv.held = true; c.v = 0; continue; }
      if (dv.held) { dv.held = false; dv.ret = true; dv.stuck = 0; }
      if (dv.ret) {
        const txp = Math.max(dv.x0, Math.min(dv.x1, c.x)), dx = txp - c.x, dy = dv.y - c.y;
        if (Math.abs(dx) < 4 && Math.abs(dy) < 4) { dv.ret = false; dv.s = c.x - dv.x0; dv.dir = c.dir === 1 ? -1 : 1; }
        else {
          let moved = false;
          const mx = Math.abs(dx) > 3 ? Math.sign(dx) * Math.min(Math.abs(dx), dv.speed * dt) : 0;
          const my = Math.abs(dy) > 3 ? Math.sign(dy) * Math.min(Math.abs(dy), dv.speed * dt) : 0;
          if (mx && !blocked(c.x + mx, c.y - 5, 9, 7, 1, c)) { c.x += mx; moved = true; }
          if (my && !blocked(c.x, c.y - 5 + my, 9, 7, 1, c)) { c.y += my; moved = true; }
          if (moved) { c.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0); c.ix = Math.sign(dx); c.iy = Math.sign(dy); dv.stuck = 0; }
          else if ((dv.stuck = (dv.stuck || 0) + dt) > 2.5) { c.x = txp; c.y = dv.y; dv.ret = false; dv.s = c.x - dv.x0; dv.dir = 1; }
          c.v = moved ? dv.speed : 0;
        }
        continue;
      }
      if (!carAt(c.x + dv.dir * 36, c.y - 5, c)) dv.s += dv.dir * dv.speed * dt;
      const L = dv.x1 - dv.x0;
      if (dv.s >= L) { dv.s = L; dv.dir = -1; } else if (dv.s <= 0) { dv.s = 0; dv.dir = 1; }
      c.x = dv.x0 + dv.s; c.y = dv.y;
      c.dir = dv.dir > 0 ? 2 : 1; c.ix = dv.dir; c.iy = 0; c.v = dv.speed;
    }
  }

  let boatHealI = 0, planeHealI = 0;
  function update(dt) { frameDt = dt;
    if (window.E2Ski && E2Ski.active()) { E2Ski.step(dt); return; }
    if (window.E2Hoops && E2Hoops.active()) { E2Hoops.step(dt); return; }
    if (settleAt.length && clock >= settleAt[0]) { settleAt.shift(); teleportSettle(); }
    doorTick(dt);
    clock += dt; wf = (clock * 2 | 0) % 2;
    if (room && room.id === 'sky') { ensureSkyFauna(); updateSkyFauna(dt); }
    if (dlg) { dlg.t += dt; const n = Math.min(dlg.text.length, dlg.t * 68 | 0); if (n !== dlg.i) { dlg.i = n; elDText.textContent = dlg.text.slice(0, n); if (n % 3 === 0) sfx.talk(); } if (actQ) { actQ = false; if (dlg.i < dlg.text.length) dlg.t = 99; else { dlg = null; $('#dialog').hidden = true; } } }
    let ix = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0) + stick.x, iy = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0) + stick.y;
    const il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; }
    const hubOn = !elHub.hidden || !elMis.hidden; if (hubOn) actQ = false;
    if (dlg || piano || hubOn || assignOpen || !elMap.hidden) ix = iy = 0;
    trainUpdate(dt); if (window.E2Euro && E2Euro.trainTick) E2Euro.trainTick(dt); if (!elMap.hidden) mapLive();
    // Boats belong on water (Dave, Nov 29 2026): a boat that somehow ends up
    // parked on a land tile (bad sync, bad placement) gets nudged back to the
    // nearest open water. One boat per frame, rotating. The tile test plus the
    // home-distance guard keep legal moorings (piers sit on decals) untouched.
    if (!room && cars.length) { boatHealI = (boatHealI + 1) % cars.length; const hc = cars[boatHealI]; if (hc && hc.boat && !hc.scripted && !hc.remote && P.car !== hc && P.ride !== hc && Math.hypot(hc.x - hc.homeX, hc.y - hc.homeY) > 26 && tileAt(hc.x, hc.y) > K.LAKE) { const hp = freeSpot(hc.x, hc.y, 9, 7, 2, hc, 420); if (hp) { hc.x = hp[0]; hc.y = hp[1]; hc.t = Date.now(); } } }
    // Planes belong on land (Dave, Dec 1 2026, with a screenshot of three RC
    // planes parked on the open ocean east of the island): a plane left
    // sitting on a water tile (a player stepped out at sea, a stale share)
    // gets nudged to the nearest open land, same rotating one-per-frame
    // pattern as the boat heal above. The fresh c.t re-shares the land spot.
    if (!room && cars.length) { planeHealI = (planeHealI + 1) % cars.length; const pc = cars[planeHealI]; if (pc && pc.fly && !pc.scripted && !pc.remote && P.car !== pc && P.ride !== pc && tileAt(pc.x, pc.y) <= K.LAKE) { const pp = freeSpot(pc.x, pc.y, 9, 7, 0, pc, 640); if (pp) { pc.x = pp[0]; pc.y = pp[1]; pc.t = Date.now(); } } }
    /* the scripted Euroville ferry belongs at a mooring when it is not crossing (Dave, Nov 30 2026: it was found beached across the E2 dock): if it is sitting anywhere else with no ride running, put it back at the E2 mooring. */
    if (!room && window.E2Euro && E2Euro.ferryActive && !E2Euro.ferryActive()) { const fc = cars.find(c => c.name === 'Euroville Ferry'); if (fc && fc.scripted && P.car !== fc && P.ride !== fc && Math.hypot(fc.x - E2Euro.FERRY_E2.moor[0], fc.y - E2Euro.FERRY_E2.moor[1]) > 40 && Math.hypot(fc.x - E2Euro.FERRY_EURO.moor[0], fc.y - E2Euro.FERRY_EURO.moor[1]) > 40) { fc.x = E2Euro.FERRY_E2.moor[0]; fc.y = E2Euro.FERRY_E2.moor[1]; fc.dir = E2Euro.FERRY_E2.dir; fc.v = 0; fc.t = Date.now(); } }
    const run = keys.has('shift') || Math.hypot(stick.x, stick.y) > .92, moving = Math.hypot(ix, iy) > .1;
    engineTick();
    if (P.train) { const c = TR.cars[1]; P.x = c.x; P.y = c.y; P.mv = false; }
    else if (window.E2Euro && E2Euro.trainRideTick && E2Euro.trainRideTick(dt, ix, iy)) { P.mv = moving; }
    else if (window.E2Euro && E2Euro.ferryTick && E2Euro.ferryTick(dt, ix, iy)) { P.mv = moving; }
    else if (window.E2Frost && E2Frost.tickRide && E2Frost.tickRide(dt, ix, iy)) { P.mv = moving; } // Frosthaven ferry/husky/chairlift/sled own movement (sled driving uses car controls)
    else if (P.car) {
      const c = P.car, mode = c.fly || c.balloon ? 3 : c.boat ? 2 : 1, tc = tileAt(c.x, c.y), road = tc === K.PATH || M.decals.some(d => c.x >= d.x && c.x < d.x + d.w && c.y >= d.y && c.y < d.y + d.h);
      c.t = Date.now();   // newest-moved stamp: parked-car positions ride the heartbeat (review item 4)
      const top = room ? 110 : c.kind === 'cigarette' ? 320 : c.kind === 'plane' ? 300 : c.kind === 'jetski' ? 245 : c.kind === 'ferry' ? 120 : c.boat ? 170 : c.balloon ? 135 : c.kind === 'tractor' ? 95 : c.kind === 'scooter' ? 185 : road ? 215 : tc === K.SAND ? 150 : 135; const topF = c.kind === 'monster' && run ? Math.round(top * 1.6) : top; c.v += ((moving ? topF : 0) - c.v) * Math.min(1, dt * (moving ? 2.2 : 4)); // monster trucks boost on Shift (Dave, Nov 29 2026)
      if (moving) { c.ix = ix; c.iy = iy; c.dir = Math.abs(ix) >= Math.abs(iy) ? (ix < 0 ? 1 : 2) : (iy < 0 ? 3 : 0); }
      if (c.boat && moving && tileAt(c.x, c.y) > K.LAKE) { const hp3 = freeSpot(c.x, c.y, 9, 7, 2, c, 320); if (hp3) { c.x = hp3[0]; c.y = hp3[1]; } } // a beached boat pushes off the moment you steer (Dave, Nov 30 2026: a jet ski stuck on the resort beach would not move)
      if (c.v > 2 && c.ix !== undefined) { const sx = c.ix * c.v * dt, sy = c.iy * c.v * dt; let hw = 9, hh = 7; if (c.boat) { const spr2 = c.spr[DIRNAMES[c.dir]] || c.spr.down; hw = Math.min(110, Math.max(9, (spr2.width >> 1) - 10)); hh = Math.min(110, Math.max(7, (spr2.height >> 1) - 8)); } let hit = 0; if (c.boat) { /* hull-sized probes so big boats keep their whole hull off the land (Dave, Nov 30 2026: the ferry beached across the E2 dock). A move is allowed when its probe corners are all water, or when it touches no more solid corners than the hull already does, so a boat that starts overlapped (moored at a pier) can always slide free. */ const corners = (x, y) => { let n2 = 0; for (let i = 0; i < 8; i++) if (solid(x + CORN8[i][0] * hw, y + CORN8[i][1] * hh, 2)) n2++; return n2; }; const cur = corners(c.x, c.y - 5); const landC = tileAt(c.x, c.y) > K.LAKE; if ((corners(c.x + sx, c.y - 5) <= cur || corners(c.x + sx, c.y - 5) === 0) && (landC || tileAt(c.x + sx, c.y) <= K.LAKE)) c.x += sx; else hit++; if ((corners(c.x, c.y - 5 + sy) <= cur || corners(c.x, c.y - 5 + sy) === 0) && (landC || tileAt(c.x, c.y + sy) <= K.LAKE)) c.y += sy; else hit++; } else { const deckSideV = (x1, y1) => mode === 1 && window.E2Frost && E2Frost.deckBlock && E2Frost.deckBlock(c.x, c.y - 5, x1, y1); if (!deckSideV(c.x + sx, c.y - 5) && !blocked(c.x + sx, c.y - 5, hw, hh, mode, c)) c.x += sx; else hit++; if (!deckSideV(c.x, c.y - 5 + sy) && !blocked(c.x, c.y - 5 + sy, hw, hh, mode, c)) c.y += sy; else hit++; if (hit === 2 && Math.abs(c.ix) > .2 && Math.abs(c.iy) > .2 && !blocked(c.x + sx, c.y - 5 + sy, hw, hh, mode, c)) { c.x += sx; c.y += sy; hit = 0; } } if (hit === 2 || (hit && (Math.abs(c.ix) < .2 || Math.abs(c.iy) < .2))) c.v *= .5; /* diagonal corner slip (Dave, Dec 5 2026: diagonal driving felt dead, the truck snagged on corners and fence ends instead of cutting across) */ }
      P.x = c.x; P.y = c.y; P.dir = c.dir;
      if ((c.balloon || c.fly) && !room) { if (P.x < 1322 && P.y < 170) goThrough(enterSkyBalloon); else if (P.x < 1632 && P.y < 480 && clock - (enterSkyBalloon.hintAt || -99) > 30) { enterSkyBalloon.hintAt = clock; banner('Sky World', 'Fly to the very top-left corner', 2000); } }
      if (c.kind === 'tractor' && !room) { const FX = 1752, FY = 1604; if (P.x > FX - 20 && P.x < FX + 150 && P.y > FY - 16 && P.y < FY + 96) { for (let gx = Math.max(0, ((P.x - 15 - FX) / 10) | 0); gx <= Math.min(12, ((P.x + 15 - FX) / 10) | 0); gx++) for (let gy = Math.max(0, ((P.y - 11 - FY) / 10) | 0); gy <= Math.min(7, ((P.y + 11 - FY) / 10) | 0); gy++) { const k = gx + ',' + gy; if (!mowed.has(k)) { mowed.add(k); if (mowed.size >= 104 && !mowDoneAt) { mowDoneAt = performance.now(); grantItem('haybale'); banner('Field mowed! Golden Hay Bale earned', 'E2 Farm', 3400); sfx.win(); } } } } }
      if (c.kind === 'monster') {
        if (room) {
          if (room.id === 'customs' && !room.noExit && P.y > room.h * T - 6 && (c.dir === 0 || iy > .2)) {
            leaveRoom(); c.x = P.x; c.y = P.y + 14; c.room = null; c.v = 20; c.dir = 0; P.y = c.y;
          }
        } else if (moving && iy < -.3) for (const d of doors) if (!d.closed && d.b && d.b.enter === 'customs' && Math.abs(P.x - d.x) < 65 && P.y - d.y >= 0 && P.y - d.y <= 42) {
          enterRoom(d);
          c.x = room.dx || (room.w * 8);
          c.y = room.h * T - 70;
          P.x = c.x;
          P.y = c.y;
          c.room = room;
          c.v = 30;
          c.dir = 3;
          break;
        }
      }
      if (c.kind === 'bike' || c.kind === 'scooter') { if (room) { if (!room.noExit && P.y > room.h * T - 3) { leaveRoom(); c.x = P.x; c.y = P.y; c.room = room; c.v = 0; } } else if (moving && iy < -.3) for (const d of doors) if (!d.closed && Math.abs(P.x - d.x) < 28 && P.y - d.y >= 4 && P.y - d.y <= 30) { if (foodGate(d)) break; enterRoom(d); c.x = P.x; c.y = P.y; c.room = room; c.v = 0; break; } }
      if (!c.boat && !c.balloon && !c.fly && c.kind !== 'bike' && c.kind !== 'scooter') { // land cars drive out of rooms, and into the Garage / Customs (Dave, Nov 23 2026: drive them all)
        if (room) { if (!room.noExit && P.y > room.h * T - 3 && (c.dir === 0 || iy > .2)) { leaveRoom(); c.x = P.x; c.y = P.y + 14; c.room = null; c.v = 20; c.dir = 0; P.y = c.y; } }
        else if (moving && iy < -.3) for (const d of doors) if (!d.closed && d.b && (d.b.enter === 'garage' || d.b.enter === 'customs') && Math.abs(P.x - d.x) < 40 && P.y - d.y >= 0 && P.y - d.y <= 42) { enterRoom(d); c.x = room.dx || (room.w * 8); c.y = room.h * T - 70; P.x = c.x; P.y = c.y; c.room = room; c.v = 0; c.dir = 3; break; }
      }
    } else if (P.ride) {
      const c = P.ride;
      if (!c.remote) { swimOK = true; const p = freeSpot(Math.round(c.x), Math.round(c.y + 22), 5, 3, 0, null, 150); swimOK = false; if (p) { P.x = p[0]; P.y = p[1]; } P.ride = null; }
      else { const st = rideSeats(c); let si = 0; try { const mine = (window.E2NetDbg && E2NetDbg.myId) || ''; for (const [pid, pp] of E2NetDbg.peers) if (pp.pr === cars.indexOf(c) && pid < mine) si++; } catch (e) {} si = Math.min(si, st.length - 1); P.x = c.x + st[si][0]; P.y = c.y + st[si][1]; P.dir = c.dir; P.mv = false; }
    } else if (P.mount) {
      const n = P.mount, sp = run ? 152 : 98; P.mv = moving; n.mv = 0;
      if (moving) { n.dir = Math.abs(ix) >= Math.abs(iy) ? (ix < 0 ? 1 : 2) : (iy < 0 ? 3 : 0); P.dir = n.dir; n.at = (n.at || 0) + dt * (run ? 11 : 8); const sx = ix * sp * dt, sy = iy * sp * dt; carOK = !!carAt(n.x, n.y - 2, null); if (!blocked(n.x + sx, n.y - 2, 5, 3, 0, n)) n.x += sx; if (!blocked(n.x, n.y - 2 + sy, 5, 3, 0, n)) n.y += sy; carOK = false; }
      P.x = n.x; P.y = n.y;
    } else if (room && room.side) { sideMove(dt);
    } else {
      const swimming = room ? inWater(P.x, P.y) : (tileAt(P.x, P.y) <= K.LAKE && !inWalk(P.x, P.y));
      const sp = (run ? 128 : 76) * (document.body.classList.contains('touch') ? 1.2 : 1) * (swimming ? .42 : 1); P.mv = moving;
      if (moving) { P.dir = Math.abs(ix) >= Math.abs(iy) ? (ix < 0 ? 1 : 2) : (iy < 0 ? 3 : 0); P.t += dt * (run ? 13 : 9); const sx = ix * sp * dt, sy = iy * sp * dt, ox = P.x, oy = P.y; swimOK = true; carOK = !room && !!carAt(P.x, P.y - 2, null); const deckSide = (x1, y1) => !room && window.E2Frost && E2Frost.deckBlock && E2Frost.deckBlock(P.x, P.y - 2, x1, y1); /* Frosthaven round 20: bridge/dock entry only from path ends, no side climb */ if (!deckSide(P.x + sx, P.y - 2) && (!blocked(P.x + sx, P.y - 2, 5, 3, 0) || !blocked(P.x + sx, P.y - 2, 2, 2, 0))) P.x += sx; if (!deckSide(P.x, P.y - 2 + sy) && (!blocked(P.x, P.y - 2 + sy, 5, 3, 0) || !blocked(P.x, P.y - 2 + sy, 2, 2, 0))) P.y += sy; /* round 10: corner-probe overlap must never trap the player against a prop; centre probe still blocks walls */ swimOK = false; carOK = false; if (!room && P.x === ox && P.y === oy) { P.stuckT = (P.stuckT || 0) + dt; if (P.stuckT > 1 && blocked(P.x + 9, P.y - 2, 5, 3, 0) && blocked(P.x - 9, P.y - 2, 5, 3, 0) && blocked(P.x, P.y - 2 + 9, 5, 3, 0) && blocked(P.x, P.y - 2 - 9, 5, 3, 0)) { /* Frosthaven round 25: wiggle-free must actually free the player.
       freeSpot() returned the SAME spot when its corners were clear
       even though every move was blocked (lighthouse terrace trap:
       banner showed, player stayed stuck). Search for a spot that is
       not blocked AND has real exits, preferring dry land. */
      let p = null, bestScore = 1e9;
      for (let r = 12; r <= 420; r += 8) for (let a = 0; a < 24; a++) {
        const px = Math.round(P.x + Math.cos(a * Math.PI / 12) * r), py = Math.round(P.y + Math.sin(a * Math.PI / 12) * r);
        if (blocked(px, py - 2, 5, 3, 0)) continue;
        let exits = 0;
        for (const [ex, ey] of [[14, 0], [-14, 0], [0, 14], [0, -14]])
          if (!blocked(px + ex, py - 2 + ey, 5, 3, 0)) exits++;
        if (exits < 1) continue;
        const water = tileAt(px, py) <= K.LAKE && !inWalk(px, py);
        const score = r + (water ? 600 : 0) - exits * 25;
        if (score < bestScore) { bestScore = score; p = [px, py]; }
      }
      if (!p) p = freeSpot(P.x, P.y, 5, 3, 0, null, 420);
      if (p) { P.x = p[0]; P.y = p[1]; banner('You wiggle free', 'Stuck spot', 1400); } P.stuckT = 0; } } else P.stuckT = 0; } else { P.t = 0; P.stuckT = 0; }
      coinTick(); silverTick();
      if (room && room.id === 'sky' && Math.hypot(P.x - 960, P.y - 165) < 28 && moving && iy < -.3) { goThrough(() => enterDoor(960, 'skycastle')); }
      if (room && room.id === 'skycastle' && window.E2ZeldaCastle) E2ZeldaCastle.checkStepOnSwitch(P.x, P.y);
      if (room) { if (!room.noExit && P.y > room.h * T - 3) goThrough(leaveRoom); else if (moving && iy < -.3 && room.doors) for (const [dx_, id] of room.doors) if (Math.abs(P.x - dx_) < 28 && P.y < (room.doorY || 60)) { goThrough(() => enterDoor(dx_, id)); break; } }
      else if (moving && iy < -.3) for (const d of doors) { const frostDoor = d.b && /^frost-/.test(d.b.enter || ''); /* Frosthaven: enter ONLY at the actual entrance, walking up into it — no random entry from nearby/outside */ const hit = frostDoor ? (iy < -.65 && Math.abs(P.x - d.x) < 11 && P.y - d.y > -8 && P.y - d.y < 7) /* round 10: exact doorstep only, walking past/in front never enters */ : (Math.abs(P.x - d.x) < 30 && P.y - d.y > -4 && P.y - d.y < 16); if (!d.closed && hit) { if (!foodGate(d)) goThrough(() => enterRoom(d)); break; } }
    }
    if (piano && actQ) { actQ = false; closePiano(); }
    const near = dlg || piano || hubOn || assignOpen || !elMap.hidden || !elMis.hidden || (elLookout && !elLookout.hidden) || ($('#orange-store-overlay') && $('#orange-store-overlay').classList.contains('active')) ? null : nearest(), pr = elPrompt;
    if (near) { pr.hidden = false; const h = `<kbd>E</kbd>${near.label} <b>${near.what}</b>`; if (pr.dataset.h !== h) { pr.dataset.h = h; pr.innerHTML = h; } } else pr.hidden = true;
    if (actQ) { actQ = false; act(near); }
    /* team meeting housekeeping: the button only lives in La Oficina, and leaving mid-meeting ends it cleanly */
    const inOfi = room && room.id === 'oficina';
    if (meetBtn.hidden === !!inOfi) meetBtn.hidden = !inOfi;
    const showRun = !!(inOfi && meeting);
    if (runMeetBtn.hidden === showRun) runMeetBtn.hidden = !showRun;
    if (!meeting && !meetCast.hidden) closeMeetCast();
    const inCustoms = room && room.id === 'customs';
    if (customsBtn) {
      if (customsBtn.hidden !== !inCustoms) {
        customsBtn.hidden = !inCustoms;
        customsBtn.style.display = inCustoms ? 'inline-flex' : 'none';
      }
    }
    const inClothesRoom = room && room.id === 'clothes';
    if (clothesBtn) { if (clothesBtn.hidden !== !inClothesRoom) { clothesBtn.hidden = !inClothesRoom; clothesBtn.style.display = inClothesRoom ? 'inline-flex' : 'none'; } }
    if (window.E2Clothes && window.E2Clothes.updateHUD) window.E2Clothes.updateHUD();
    missionPollT -= dt; if (missionPollT <= 0) { missionPollT = 25; if (inOfi) pollMissions(); }
    if (meeting && !inOfi) endMeeting(true);
    squishCheck();
    if (greetGap > 0) greetGap -= dt;
    /* the cast wander near home and turn to face you */
    for (const n of npcs) {
      if (n.room !== room || n === P.mount) continue; const d = Math.hypot(P.x - n.x, P.y - n.y);
      if (n.sqT !== undefined) { n.sqT += dt; n.mv = 0; if (n.sqT >= 5 && !n.sqPop) { n.sqPop = 1; tone(240, .12, 'square', .05, 220); } if (n.sqT >= 5.5) { n.sqT = undefined; n.sqPop = 0; n.sqCd = 1; } continue; }
      if (n.sqCd) { n.sqCd -= dt; if (n.sqCd <= 0) n.sqCd = undefined; }
      /* cow tipping (Dave, Nov 29 2026): walk (or drive) into a cow and it
         goes over, legs up, for a while, then rights itself. */
      if (n.kind === 'cow') {
        if (n.tipT > 0) { n.tipT -= dt; n.mv = 0; n.tipA = Math.min(1, (n.tipA || 0) + dt * 3.5); if (n.tipT <= 0) n.tipT = 0; }
        else {
          if (n.tipA > 0) n.tipA = Math.max(0, n.tipA - dt * 2.5);
          if (d < 21 && (P.mv || (P.car && Math.abs(P.car.v) > 30))) { n.tipT = 16; n.tipDir = P.x < n.x ? 1 : -1; n.mv = 0; tone(160, .22, 'square', .05, 70); banner(n.name, 'Tipped over!', 1300); }
        }
        if (n.tipT > 0) continue;
      }
      /* greeting bubbles (V0.72): people say hello as you walk into range.
         Critters keep their own voices, and nobody greets a passing car. */
      if (n.bubT > 0) n.bubT -= dt;
      if (n.greetCd > 0) n.greetCd -= dt;
      const nearNow = !n.kind && d < 54;
      if (nearNow && !n.wasNear && !n.greetCd && greetGap <= 0 && !dlg && !P.car && !P.ride && !P.train && !n.path && !n.hold && Math.random() < .7) {
        const set = greetFor(n);
        n.bub = set[(Math.random() * set.length) | 0]; n.bubT = 2.8;
        n.greetCd = 24 + Math.random() * 24; greetGap = 1.4;
      }
      n.wasNear = nearNow;
      /* Nobody stands in the ocean (Dave, Nov 30 2026): a walker who ends
         up on open water (a bad meeting spot, a shove, a stale sync) is
         walked home. Crew and townsfolk only; critters belong where they
         are, and anyone on a dock is on a walkable rect, not water. */
      if (!n.room && !n.kind && tileAt(n.x, n.y) <= K.LAKE && !inWalk(n.x, n.y)) { const hp2 = freeSpot(n.hx, n.hy, 5, 3, 0, null, 220) || [n.hx, n.hy]; n.x = hp2[0]; n.y = hp2[1]; n.path = undefined; n.mv = 0; n.t = 2; }
      /* NPC sync (Harsh, Dec 2 2026): net.js stamps _net with the area
         authority's position for this npc. While it is fresh, mirror it:
         walk straight to the shared point (meetings keep their scripted
         paths, which are identical on every client, with the snapshot
         as a backstop), so the whole cast stands in the same place on
         every screen. Stale entries fall back to the local wander. */
      if (n._net && Date.now() - n._net.t < 3500) {
        const ne = n._net, ndx = ne.x - n.x, ndy = ne.y - n.y, nl = Math.hypot(ndx, ndy);
        if (nl > 140) { n.x = ne.x; n.y = ne.y; n.path = null; n.mv = 0; }
        else if (!n.path) {
          if (nl > 4) { const sx = ndx / nl * 100 * dt, sy = ndy / nl * 100 * dt; carOK = !!carAt(n.x, n.y - 2, null); if (!blocked(n.x + sx, n.y - 2 + sy, 5, 3, 0)) { n.x += sx; n.y += sy; } else if (Math.abs(sx) > .01 && !blocked(n.x + sx, n.y - 2, 5, 3, 0)) { n.x += sx; } else if (Math.abs(sy) > .01 && !blocked(n.x, n.y - 2 + sy, 5, 3, 0)) { n.y += sy; } carOK = false; n.mv = 1; n.dir = Math.abs(ndx) > Math.abs(ndy) ? (ndx < 0 ? 1 : 2) : (ndy < 0 ? 3 : 0); n.at = (n.at || 0) + dt * 7; }
          else { n.mv = 0; n.dir = ne.dir; }
          continue;
        }
        else if (nl > 60) { n.x = ne.x; n.y = ne.y; }
      }
      if (n.path) { /* walking to (or from) the meeting: follow the waypoint list, sliding along anything in the way */
        const tgt = n.path[0], dx = tgt[0] - n.x, dy = tgt[1] - n.y, l = Math.hypot(dx, dy), lastLeg = n.path.length === 1;
        if (l < (lastLeg ? 5 : 7)) { n.path.shift(); n.pl = undefined; if (!n.path.length) meetArrive(n); }
        else {
          const sx = dx / l * 100 * dt, sy = dy / l * 100 * dt; let moved = false; // 72: a purposeful walk (meetings and desk returns gather in seconds, not a minute; Dave, Nov 30 2026)
          carOK = !!carAt(n.x, n.y - 2, null);
          if (!blocked(n.x + sx, n.y - 2 + sy, 5, 3, 0)) { n.x += sx; n.y += sy; moved = true; }
          else if (Math.abs(sx) > .01 && !blocked(n.x + sx, n.y - 2, 5, 3, 0)) { n.x += sx; moved = true; }
          else if (Math.abs(sy) > .01 && !blocked(n.x, n.y - 2 + sy, 5, 3, 0)) { n.y += sy; moved = true; }
          carOK = false;
          if (moved) { n.mv = 1; n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0); n.at = (n.at || 0) + dt * 7; } else n.mv = 0;
          if (n.pl === undefined || l < n.pl - 0.25) { n.pl = l; n.stuck = 0; }
          else if ((n.stuck = (n.stuck || 0) + dt) > 1.5) { n.stuck = 0; n.pl = undefined; n.path.shift(); if (!n.path.length) meetArrive(n); }
        }
        continue;
      }
      if (n.hold) { n.mv = 0; if (n.working) { n.dir = n.face !== undefined ? n.face : n.dir; continue; } n.dir = d < 34 && !P.car ? (Math.abs(P.x - n.x) > Math.abs(P.y - n.y) ? (P.x < n.x ? 1 : 2) : (P.y < n.y ? 3 : 0)) : (n.face !== undefined ? n.face : n.dir); continue; }
      if (d < 34 && !P.car) { n.mv = 0; n.dir = Math.abs(P.x - n.x) > Math.abs(P.y - n.y) ? (P.x < n.x ? 1 : 2) : (P.y < n.y ? 3 : 0); continue; }
      n.t -= dt;
      if (n.mv) { const dx = n.tx - n.x, dy = n.ty - n.y, l = Math.hypot(dx, dy); if (l < 2 || n.t < -4) { n.mv = 0; n.t = n.slow ? 2.5 + Math.random() * 4 : 1.5 + Math.random() * 3.5; } else { const wsp = n.slow ? 12 : 30; const sx = dx / l * wsp * dt, sy = dy / l * wsp * dt; carOK = !!carAt(n.x, n.y - 2, null); if (blocked(n.x + sx, n.y - 2 + sy, 5, 3, 0)) { n.mv = 0; n.t = 1 + Math.random() * 2; } else { n.x += sx; n.y += sy; if (n.room) { const rw2 = n.room.w * T, rh2 = n.room.h * T; n.x = Math.max(14, Math.min(rw2 - 14, n.x)); n.y = Math.max(20, Math.min(rh2 - 8, n.y)); } n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0); n.at = (n.at || 0) + dt * (n.slow ? 4 : 7); } carOK = false; } }
      else if (n.t <= 0 && n.range) { if (n.street) { n.tx = n.street[0] + Math.random() * (n.street[1] - n.street[0]); n.ty = n.hy + (Math.random() * 2 - 1) * 12; } else { n.tx = n.hx + (Math.random() * 2 - 1) * n.range; n.ty = n.hy + (Math.random() * 2 - 1) * n.range * .7; } n.mv = 1; n.t = 0; }
    }
    updateDrivers(dt);
    if (window.E2Frost) E2Frost.tick(dt); // Frosthaven ambient: animals, Santa, quest/shards, skating
    /* places */
    if (!room) {
      const inEuroNow = window.E2Euro && E2Euro.inEuro(P.x, P.y);
      const onE2 = P.x < 4992 && P.y < 2560;
      let here = onE2 ? 'E2 Island' : (inEuroNow ? 'Euroville' : (window.E2Frost && E2Frost.inFrost(P.x, P.y) ? 'Frosthaven Isle' : 'Open Sea')), hd = 1e9; // Frosthaven zone label
      for (const [id, name, x, y, r] of W.PLACES) {
        let inside, d = Math.hypot(P.x - x, P.y - y);
        if (id === 'mountains') { inside = onE2 && P.y < 640 && [[0, -24], [-24, 0], [24, 0], [0, -40]].some(([a, b]) => tileAt(P.x + a, P.y + b) >= K.ROCK); d = 0; }
        else if (id === 'beach') { inside = onE2 && tileAt(P.x, P.y) === K.SAND && P.y > 1900; d = 500; }
        else if (id === 'lake') inside = onE2 && ([[0, -30], [-30, 0], [30, 0], [0, 30]].some(([a, b]) => tileAt(P.x + a, P.y + b) === K.LAKE) || (P.car && P.car.boat && tileAt(P.x, P.y) === K.LAKE));
        else inside = d < r;
        if (!inside) continue; if (d < hd) { hd = d; here = name; }
        if (!S.found.includes(id)) { S.found.push(id); sfx.found(); banner(name, 'Discovered', 3000); hud(); save(); checkWin(); }
      }
      if (here !== lastPlace) { lastPlace = here; elPlace.textContent = here; }
    } else { let nm = room.name; if (room.zones) for (const [zx, zy, zw, zh, zn] of room.zones) if (P.x >= zx && P.x < zx + zw && P.y >= zy && P.y < zy + zh) nm = zn; if (lastPlace !== nm) { lastPlace = nm; elPlace.textContent = nm; } }
    const [rw, rh] = roomSize(); const [cvw, cvh] = viewDims(); cam.x = rw <= cvw ? (rw - cvw) / 2 : Math.max(0, Math.min(rw - cvw, P.x - cvw / 2)); cam.y = rh <= cvh ? (rh - cvh) / 2 : Math.max(0, Math.min(rh - cvh, P.y - 8 - cvh / 2)); cam.x = Math.round(cam.x); cam.y = Math.round(cam.y);
  }

  /* ---------- draw ---------- */
  /* the cast: cut from the character sheet (cast.webp), 144x196 cells, feet at the bottom centre. Columns: front, side, back, back three-quarter.
     The sheet has one pose per view, so walking is animated here: legs lift in turn for front and back, and step open and closed for the side. */
  const CAST_ROW = { dave: 0, harsh: 1, sam: 2, sally: 3, dinesh: 4, chadwick: 5, marty: 6, jen: 7, jah: 8, ray: 9, mike: 10, henri: 11, glove: 12, jishal: 13, raj: 14, erm: 15, ralph: 16 }, SC = 34 / 178, CUT = 160;
  let atlas = null;
  /* each walk frame is put together once, at the sheet's own resolution with whole-pixel moves, then drawn as a single image (no seams) */
  const frames = new Map();
  function frameOf(id, col, f, customOutfit) {
    const lookId = (customOutfit !== undefined) ? customOutfit : ((window.E2Clothes && window.E2Clothes.getLookId && (id === S.id || (S && S.id === id))) ? window.E2Clothes.getLookId() : null);
    const key = id + (lookId ? ('_' + lookId) : '') + col + f;
    let cv = frames.get(key); if (cv) return cv;
    const m = A.mk(144, 196), cg = m[1];
    const look = (lookId && window.E2Clothes && window.E2Clothes.parseLook) ? window.E2Clothes.parseLook(lookId, id) : null;
    const outfitId = look && look.outfit ? look.outfit : null;
    const outfitSheet = (outfitId && window.E2Clothes) ? window.E2Clothes.getOutfitSheet(id, outfitId) : null;
    const srcAtlas = outfitSheet || atlas;
    const sx = col * 144;
    const sy = outfitSheet ? 0 : CAST_ROW[id] * 196;
    cv = m[0];
    const D = (x, y, w, h, dx, dy, dw) => cg.drawImage(srcAtlas, sx + x, sy + y, w, h, Math.round(dx), dy, Math.round(dw === undefined ? w : dw), h);
    if (col !== 1) { D(0, CUT, 72, 36, 0, CUT + (f === 1 ? -9 : 0)); D(72, CUT, 72, 36, 72, CUT + (f === 3 ? -9 : 0)); D(0, 0, 144, CUT, 0, 0); }
    else if (f === 1) D(0, 0, 144, 196, 0, 0);
    else { const w = 90; D(0, CUT, 144, 36, 72 - w / 2, CUT, w); D(0, 0, 144, CUT, 0, 0); }
    if (lookId && window.E2Clothes && window.E2Clothes.paintAccessories) window.E2Clothes.paintAccessories(cv, id, col, lookId);
    frames.set(key, cv); return cv;
  }
  function pose(c, id, dir, fr, X, Y, k, moving, customOutfit) { // k = output pixels per source pixel
    const col = dir === 0 ? 0 : dir === 3 ? 2 : 1, f = col !== 1 ? fr % 4 : (moving && fr % 2 === 1 ? 1 : 0), img = frameOf(id, col, f, customOutfit);
    c.save(); c.translate(X, Y - (moving && fr % 2 === 1 ? .6 * k / SC : 0)); if (dir === 2) c.scale(-1, 1);
    c.drawImage(img, 0, 0, 144, 196, -72 * k, -192 * k, 144 * k, 196 * k); c.restore();
  }
  function drawChar(id, x, y, dir, fr, mark, moving, customOutfit) {
    const X = Math.round(x) - cam.x, Y = Math.round(y) - cam.y, csf = room ? (room.charScale || 1) : 1, csc = SC * csf;
    if (room ? inWater(x, y) : (tileAt(x, y) <= K.LAKE && !inWalk(x, y))) { // swimming: head above the water, ripples at the shoulders
      const wob = Math.sin(clock * 3 + x * .1) * 1.2;
      g.strokeStyle = 'rgba(233,247,255,.75)'; g.lineWidth = 1; g.beginPath(); g.ellipse(X, Y - 19, 11 + wob, 3, 0, 0, 7); g.stroke(); g.strokeStyle = 'rgba(43,108,196,.85)'; g.beginPath(); g.ellipse(X, Y - 18, 14 + wob, 4, 0, 0, 7); g.stroke();
      g.save(); g.beginPath(); g.rect(X - 14, Y - 48, 28, 29); g.clip();
      if (atlas && (CAST_ROW[id] !== undefined || customOutfit !== undefined)) { g.imageSmoothingEnabled = csc * Z < 1; pose(g, id, dir, fr, X, Y - 5, csc, moving, customOutfit); g.imageSmoothingEnabled = false; }
      else g.drawImage(C.sheet(id), fr * 24, dir * 32, 24, 32, X - 12, Y - 36, 24, 32);
      g.restore();
      if (mark) { const b = Math.round(Math.sin(clock * 5) * 1.5), t = (id === 'harsh' || id === 'ray' ? 49 : 47) * (room ? (room.charScale || 1) : 1); g.fillStyle = '#231a2e'; g.fillRect(X - 2, Y - t + b, 5, 10); g.fillStyle = '#ffd23f'; g.fillRect(X - 1, Y - t + 1 + b, 3, 5); g.fillRect(X - 1, Y - t + 7 + b, 3, 2); }
      return;
    }
    g.fillStyle = 'rgba(20,30,50,.26)'; g.fillRect(X - 8, Y - 2, 16, 4); g.fillRect(X - 6, Y - 3, 12, 6);
    if (atlas && (CAST_ROW[id] !== undefined || customOutfit !== undefined)) { g.imageSmoothingEnabled = csc * Z < 1; pose(g, id, dir, fr, X, Y + 1, csc, moving, customOutfit); g.imageSmoothingEnabled = false; }
    else g.drawImage(C.sheet(id), fr * 24, dir * 32, 24, 32, X - 12, Y - 30, 24, 32);
    if (mark) { const b = Math.round(Math.sin(clock * 5) * 1.5), t = (id === 'harsh' || id === 'ray' ? 49 : 47) * (room ? (room.charScale || 1) : 1); g.fillStyle = '#231a2e'; g.fillRect(X - 2, Y - t + b, 5, 10); g.fillStyle = '#ffd23f'; g.fillRect(X - 1, Y - t + 1 + b, 3, 5); g.fillRect(X - 1, Y - t + 7 + b, 3, 2); }
  }
  /* you, seen through the coach window (or up through the roof hatch when the train runs north or south) */
  function rider(c, X, Y) {
    const side = c.o === 'r' || c.o === 'l', k = SC * .52, row = CAST_ROW[S.id] * 196, hat = S.id === 'harsh' || S.id === 'ray', col = side ? 1 : c.o === 'd' ? 0 : 2;
    let wx, wy, ww, wh; if (side) { wx = X - 25 + (c.o === 'r' ? 25 : 17); wy = Y - 19 + 10; ww = 8; wh = 10; } else { wx = X - 6; wy = Y - 8; ww = 12; wh = 13; g.fillStyle = '#231a2e'; g.fillRect(wx - 1, wy - 1, ww + 2, wh + 2); g.fillStyle = '#3a4a6a'; g.fillRect(wx, wy, ww, wh); }
    if (side) { g.fillStyle = '#bfe6f4'; g.fillRect(wx, wy, ww, wh); g.fillStyle = '#fff'; g.fillRect(wx, wy, ww, 1); }
    g.save(); g.beginPath(); g.rect(wx, wy, ww, wh); g.clip(); g.translate(wx + ww / 2, wy + wh / 2 + 1); if (c.o === 'r') g.scale(-1, 1);
    g.imageSmoothingEnabled = true; g.drawImage(atlas, col * 144, row, 144, 124, -72 * k, -(hat ? 78 : 70) * k, 144 * k, 124 * k); g.imageSmoothingEnabled = false; g.restore();
  }
  function drawBlockyS(n) { if (room && room.charScale) { const X = n.x - cam.x, Y = n.y - cam.y; g.save(); g.translate(X, Y); g.scale(room.charScale, room.charScale); g.translate(-X, -Y); drawBlocky(n); g.restore(); } else drawBlocky(n); }
  function drawBlocky(n) {
    const X = Math.round(n.x) - cam.x, Y = Math.round(n.y) - cam.y, L = n.look || {};
    const skin = L.skin || '#e8b48c', hair = L.hair || '#2a1c12', shirt = L.shirt || '#2b5ea7', pants = L.pants || '#33526e';
    const ph = n.mv ? ((n.at || 0) | 0) % 2 : 0, bob = n.mv && ph ? -1 : 0;
    const l1 = n.mv ? (ph ? 3 : 0) : 0, l2 = n.mv ? (ph ? 0 : 3) : 0;
    g.fillStyle = 'rgba(20,30,50,.26)'; g.fillRect(X - 8, Y - 2, 16, 4);
    g.fillStyle = pants; g.fillRect(X - 6, Y - 9 + l1, 5, 9 - l1); g.fillRect(X + 1, Y - 9 + l2, 5, 9 - l2);
    g.fillStyle = shirt; g.fillRect(X - 10, Y - 21 + bob + (n.mv ? l2 : 0), 3, 10); g.fillRect(X + 7, Y - 21 + bob + (n.mv ? l1 : 0), 3, 10); g.fillRect(X - 7, Y - 21 + bob, 14, 12);
    g.fillStyle = skin; g.fillRect(X - 6, Y - 34 + bob, 12, 12);
    g.fillStyle = hair;
    if (n.dir === 3) g.fillRect(X - 6, Y - 34 + bob, 12, 12);
    else { g.fillRect(X - 6, Y - 34 + bob, 12, 4); g.fillRect(X - 6, Y - 34 + bob, 2, 7); g.fillRect(X + 4, Y - 34 + bob, 2, 7); }
    if (n.dir === 0) { g.fillStyle = '#221a14'; g.fillRect(X - 4, Y - 27 + bob, 2, 3); g.fillRect(X + 2, Y - 27 + bob, 2, 3); g.fillRect(X - 2, Y - 23 + bob, 4, 1); }
    else if (n.dir === 1) { g.fillStyle = '#221a14'; g.fillRect(X - 4, Y - 27 + bob, 2, 3); }
    else if (n.dir === 2) { g.fillStyle = '#221a14'; g.fillRect(X + 2, Y - 27 + bob, 2, 3); }
  }
  const llamaSpr = [null, null, null, null];   // the Oficina llama's frames, cut from the art.js llama prop (Dave, Nov 23 2026)
  function drawLlamaW(n) { const f = n.mv ? (((n.at || 0) | 0) % 2) + 1 : 0; if (!llamaSpr[f]) llamaSpr[f] = A.prop('llama', f); const spr = llamaSpr[f]; if (!spr || !spr.width) return; const X = Math.round(n.x) - cam.x, Y = Math.round(n.y) - cam.y; g.fillStyle = 'rgba(20,30,50,.26)'; g.fillRect(X - 16, Y - 3, 32, 5); g.save(); g.translate(X, Y); if (n.dir === 1) g.scale(-1, 1); g.imageSmoothingEnabled = false; g.drawImage(spr, -17, -34, 34, 34); g.restore(); }
  function drawCritter(n) { if (n.kind === 'llama') { drawLlamaW(n); return; } if (n.kind !== 'dino' && FARMROW[n.kind] !== undefined) { const pose = n.dir === 3 ? 'back' : n.dir === 0 ? 'front' : 'right', pim = critImg(n.kind, pose); if (ok(pim)) { const X = Math.round(n.x) - cam.x, Y = Math.round(n.y) - cam.y, H = { chicken: 44, pig: 48, sheep: 52, cow: 56 }[n.kind] || 48, Wd = Math.round(H * pim.naturalWidth / pim.naturalHeight), sw = n.kind === 'cow' ? 40 : 28, bob = n.mv ? Math.round(Math.sin((n.at || 0) * 7) * 1.5) : 0; g.fillStyle = 'rgba(20,30,50,.26)'; g.fillRect(X - sw / 2, Y - 3, sw, 5); g.save(); g.translate(X, Y + bob); if (n.dir === 1) g.scale(-1, 1); if (n.kind === 'cow' && n.tipA > 0.01) g.rotate(n.tipA * 1.85 * (n.tipDir || 1)); g.drawImage(pim, -Wd / 2, 4 - H, Wd, H); g.restore(); return; } if (!ok(animals)) return; const X = Math.round(n.x) - cam.x, Y = Math.round(n.y) - cam.y, f = n.mv ? ((n.at || 0) | 0) % 4 : 0, sw = n.kind === 'cow' ? 40 : 28; g.fillStyle = 'rgba(20,30,50,.26)'; g.fillRect(X - sw / 2, Y - 3, sw, 5); g.save(); g.translate(X, Y); if (n.dir === 2) g.scale(-1, 1); if (n.kind === 'cow' && n.tipA > 0.01) g.rotate(n.tipA * 1.85 * (n.tipDir || 1)); g.drawImage(animals, f * 32, FARMROW[n.kind] * 32, 32, 32, -32, -60, 64, 64); g.restore(); return; } if (!ok(extras)) return; /* Rex stays on the original extras.webp art (Dave, Dec 2 2026: the master Dino was reverted along with the cast) */ const X = Math.round(n.x) - cam.x, Y = Math.round(n.y) - cam.y, f = n.mv ? ((n.at || 0) | 0) % 4 : 0, side = n.dir === 1 || n.dir === 2; g.fillStyle = 'rgba(20,30,50,.26)'; g.fillRect(X - (side ? 32 : 20), Y - 3, side ? 64 : 40, 5); g.save(); g.translate(X, Y); if (n.dir === 2) g.scale(-1, 1); const DS = 2.0; g.drawImage(extras, (side ? 4 + f : f) * EW, (n.dir === 3 ? 2 : 1) * EH, EW, EH, -EW * DS / 2, -EH * DS + 4, EW * DS, EH * DS); g.restore(); }
  function drawPile(d) {
    const X = Math.round(d.x) - cam.x, Y = Math.round(d.y) - cam.y, now = Date.now();
    const claimed = !!d.claimedByMe;
    /* Variation 5, Dave's pick (Dec 5 2026): one big coin, a dark pill with
       the amount floating above it, sparkles, and the owner label in green
       underneath. No rings, no timer arc, no peso glyph stamped on the coin
       face: the pill says the amount, the coin just shines. Silver stays
       silver for sub-peso piles, gold for a peso and up. This replaces the
       Nov 22 2026 spread-coins design at Dave's word. */
    const silver = d.pesos < 1;
    const R = 13, cy = Y - 5;
    const coin = (cx, cyy, r, a) => { g.save(); g.globalAlpha = a; g.beginPath(); g.arc(cx, cyy, r, 0, 7); g.fillStyle = silver ? '#dfe5ec' : '#f2c12e'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = silver ? '#8a94a6' : '#a87e14'; g.stroke(); g.beginPath(); g.arc(cx, cyy, r * .7, 0, 7); g.lineWidth = 1; g.strokeStyle = silver ? '#b4bfcc' : '#d9a41f'; g.stroke(); g.beginPath(); g.arc(cx - r * .34, cyy - r * .38, r * .16, 0, 7); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill(); g.restore(); };
    if (claimed) { const t = d.gotAt ? (now - d.gotAt) / 450 : 1; if (t >= 1) return; coin(X, cy - Math.round(t * 18), R, 1 - t); return; }
    g.fillStyle = 'rgba(20,16,8,.28)'; g.beginPath(); g.ellipse(X, Y + 6, R * 1.05, 4.5, 0, 0, 7); g.fill();
    g.textAlign = 'center';
    coin(X, cy, R, 1);
    g.fillStyle = '#fff3b0';
    for (const [sx, sy, ss, ph] of [[-17, -13, 3.4, 0], [16, -19, 2.6, 2.1], [15, 3, 2.2, 4.2]]) { g.save(); g.globalAlpha = .45 + .55 * Math.abs(Math.sin(now / 420 + ph)); g.translate(X + sx, cy + sy); g.beginPath(); g.moveTo(0, -ss); g.quadraticCurveTo(0, 0, ss, 0); g.quadraticCurveTo(0, 0, 0, ss); g.quadraticCurveTo(0, 0, -ss, 0); g.quadraticCurveTo(0, 0, 0, -ss); g.fill(); g.restore(); }
    g.font = 'bold 10px sans-serif'; const lbl = '\u20B1' + d.pesos; const wdt = g.measureText(lbl).width + 10; g.fillStyle = 'rgba(10,14,26,.78)'; g.beginPath(); g.roundRect(X - wdt / 2, Y - 40, wdt, 14, 7); g.fill(); g.fillStyle = silver ? '#e8eef5' : '#ffd23f'; g.fillText(lbl, X, Y - 29.5);
    g.font = 'bold 7px sans-serif'; const own = d.mine ? 'your airdrop' : d.fromName + "'s airdrop"; g.fillStyle = 'rgba(8,24,14,.5)'; g.fillText(own, X, Y + 17.5); g.fillStyle = '#46c47c'; g.fillText(own, X, Y + 16.5);
    if (!d.mine && now < d.endsAt && Math.hypot(P.x - d.x, P.y - d.y) < 110) { g.font = 'bold 8px sans-serif'; g.fillStyle = '#fff'; g.fillText(auth ? 'walk over to claim' : 'log in to claim', X, Y - 47 - Math.sin(now / 300) * 1.5); }
    g.textAlign = 'start';
  }
  function drawCar(c) { if (c.kind === 'bike' && c.room && room === c.room && P.car !== c && c.homeX !== undefined && c.x === c.homeX && c.y === c.homeY) return; /* painted into the room: while it sits at home it IS the painting, no second sprite on top (Dave, Nov 29 2026) */ if (c.kind === 'bike' && c === P.car && S.id === 'dave' && ok(extras)) { const a = c.ix === undefined ? Math.PI / 2 : Math.atan2(c.iy, c.ix), i = ((Math.round((a - Math.PI / 2) / (Math.PI / 4)) % 8) + 8) % 8, X = Math.round(c.x) - cam.x, Y = Math.round(c.y) - cam.y; g.fillStyle = 'rgba(20,30,50,.25)'; g.fillRect(X - 12, Y - 1, 24, 5); g.drawImage(extras, i * EW, 0, EW, EH, X - EW / 2, Y - EH + 8, EW, EH); return; }
    const diag = c.ix !== undefined && c.v > 2 && Math.abs(c.ix) > .25 && Math.abs(c.iy) > .25, k = diag ? (c.iy > 0 ? 'd' : 'u') + (c.ix > 0 ? 'r' : 'l') : DIRNAMES[c.dir], s = c.spr[k] || c.spr[DIRNAMES[c.dir]], gs = (room && c.room === room && room.carScale && c.spr.right && c.spr.right.width <= 44) ? room.carScale : 1, dw0 = s.width * gs, dh0 = s.height * gs, X = Math.round(c.x) - cam.x, Y = Math.round(c.y) - cam.y, side = !diag && (c.dir === 1 || c.dir === 2), bob = (c.boat ? Math.round(Math.sin(clock * 3 + c.x) * 1) : (c.balloon || c.fly) ? (() => { const occ = c === P.car || c.remote || P.ride === c; const tgt = occ ? (c.fly ? 24 : 30) : 0; c.alt = (c.alt || 0) + (tgt - (c.alt || 0)) * (1 - Math.exp(-frameDt * 2.4)); c._lift = c.alt + Math.sin(clock * .8) * 1.6 * (c.alt / 30); return -c._lift; })() : 0); if (c.kind === 'frostsled' || c.kind === 'frostmobile') g.globalAlpha = 1; /* Frosthaven: nothing ever transparent */ if (!c.boat) { g.fillStyle = 'rgba(20,30,50,.25)'; if (c.kind === 'frostsled' || c.kind === 'frostmobile') { g.beginPath(); g.ellipse(X, Y + 4, Math.max(10, (dw0 >> 1) * .8), 3.6, 0, 0, 6.3); g.fill(); } else if (side) g.fillRect(X - (dw0 >> 1) + 2, Y - 1, dw0 - 4, 4); else if (diag || c.kind === 'monster' || c.kind === 'rickshaw' || c.kind === 'foodtruck' || c.kind === 'tractor' || c.kind === 'jeep' || c.balloon || c.fly) { g.beginPath(); g.ellipse(X, Y + 3, Math.max(8, (dw0 >> 1) * .68), 3.2, 0, 0, 6.3); g.fill(); } /* diagonal sprites are square rotated canvases: the old rect shadow drew a weird gray box around them (Dave, Dec 5 2026) */ else g.fillRect(X - (dw0 >> 1) + 3, Y + 10 - dh0, dw0 - 6, dh0 - 8); } /* boats: no white foam line under the hull (Dave, Nov 29 2026) */ const ffT = carIsDown(c) ? 0.3 : 1; c._ff = c._ff === undefined ? ffT : c._ff + (ffT - c._ff) * 0.3; if (Math.abs(c._ff - ffT) < 0.02) c._ff = ffT; if (c._ff < 0.99) { const dw = dw0 * (1 + (1 - c._ff) * 0.35), dh = Math.max(4, dh0 * c._ff), base = side ? Y + 5 + bob : Y + 8 + bob; g.drawImage(s, Math.round(X - dw / 2), Math.round(base - dh), Math.round(dw), Math.round(dh)); } else if (side) g.drawImage(s, X - (dw0 >> 1), Y + 5 - dh0 + bob, dw0, dh0); else g.drawImage(s, X - (dw0 >> 1), Y + 8 - dh0 + bob, dw0, dh0); }
  let lgCache = null, lgKey = ''; const glowCache = {};
  function drawTreeO(o) { const t = o.t, sp = o.sp; if (treeIsDown(t)) { g.save(); g.translate(t[0] - cam.x, t[1] + 4 - cam.y); g.scale(1.35, .2); g.drawImage(sp, -(sp.width >> 1), -sp.height); g.restore(); } else g.drawImage(sp, t[0] - (sp.width >> 1) - cam.x, t[1] - sp.height + 4 - cam.y); }
  /* the greeting bubble (V0.72): a small white speech bubble over the head,
     drawn in the world pass like the coin pile labels */
  function drawBubble(n) {
    const X = Math.round(n.x) - cam.x, Y = Math.round(n.y) - cam.y;
    const by = Y - (n.blocky ? 52 : 55) * (charScaleNow() || 1);
    g.font = 'bold 9px sans-serif';
    const w = Math.ceil(g.measureText(n.bub).width) + 12, h = 15;
    g.save();
    if (n.bubT < .4) g.globalAlpha = Math.max(0, n.bubT / .4);
    g.fillStyle = 'rgba(255,255,255,.96)';
    g.beginPath(); g.roundRect(X - w / 2, by - h, w, h, 6); g.fill();
    g.beginPath(); g.moveTo(X - 4, by - 1); g.lineTo(X + 4, by - 1); g.lineTo(X, by + 5); g.closePath(); g.fill();
    g.fillStyle = '#26324a'; g.textAlign = 'center'; g.fillText(n.bub, X, by - 4);
    g.textAlign = 'start'; g.restore();
  }
  /* the NPC driver in their car (V0.72): a simple blocky head in the driver
     seat, in the driver's own look colours, like the townsfolk themselves */
  function drawDriverHead(c) {
    const X = Math.round(c.x) - cam.x, Y = Math.round(c.y) - cam.y, L = (c.drive && c.drive.look) || {};
    g.fillStyle = L.skin || '#e8b48c'; g.fillRect(X - 5, Y - 20, 10, 9);
    g.fillStyle = L.hair || '#2a1c12'; g.fillRect(X - 5, Y - 20, 10, 3);
    g.fillStyle = L.shirt || '#38618c'; g.fillRect(X - 5, Y - 11, 10, 3);
  }
  function draw() {
    if (window.E2Ski && E2Ski.active()) { E2Ski.draw(); return; }
    if (window.E2Hoops && E2Hoops.active()) { E2Hoops.draw(); return; }
    const list = []; const ZE = viewDims()[2];
    // Supersample the world buffer on big screens (Dave, Nov 23 2026: the room
    // paintings looked low res, crushed to unit size then blown back up). Sprites
    // stay nearest-neighbor crisp; the paintings get real resolution to sample.
    // Match the final viewport for Irish so the painting is sampled only once.
    const nativeRoom = room === W.ROOMS.irish || room === W.ROOMS.ralph;
    const SS = Math.min(3, Math.max(1, Math.round(ZE / 3)));
    const fvx = nativeRoom ? cv.width : Math.ceil(cv.width / ZE) * SS;
    const fvy = nativeRoom ? cv.height : Math.ceil(cv.height / ZE) * SS;
    if (wcv.width !== fvx || wcv.height !== fvy) { wcv.width = fvx; wcv.height = fvy; }
    g = wg;
    const sx = nativeRoom ? fvx / Math.ceil(cv.width / ZE) : SS;
    const sy = nativeRoom ? fvy / Math.ceil(cv.height / ZE) : SS;
    g.setTransform(sx, 0, 0, sy, 0, 0); g.imageSmoothingEnabled = false;
    if (!room) {
      const fr = wf, c0 = Math.floor(cam.x / 256), c1 = Math.floor((cam.x + VW) / 256), r0 = Math.floor(cam.y / 256), r1 = Math.floor((cam.y + VH) / 256);
      for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) { if (cx < 0 || cy < 0 || cx * 16 >= M.w || cy * 16 >= M.h) { g.fillStyle = '#2b6cc4'; g.fillRect(cx * 256 - cam.x, cy * 256 - cam.y, 256, 256); continue; } g.drawImage(A.chunk(cx, cy, fr), cx * 256 - cam.x, cy * 256 - cam.y); }
      for (const s of grounds) if (ok(s.im) && s.x < cam.x + VW && s.x + s.w > cam.x && s.y < cam.y + VH && s.y + s.h > cam.y) {
        g.imageSmoothingEnabled = true;
        g.drawImage(s.im, s.x - cam.x, s.y - cam.y, s.w, s.h);
        g.imageSmoothingEnabled = false;
      }
      if (window.E2Frost && E2Frost.drawSea) E2Frost.drawSea(g, cam, VW, VH, clock); // Frosthaven round 22: cold sea surroundings blending smoothly to normal sea, over tiles/ground edge, under entities
      if (window.E2Euro) { E2Euro.drawRail(g, cam, VW, VH); E2Euro.drawClouds(g, cam, VW, VH, clock); E2Euro.drawJet(g, cam, VW, VH, clock); }
      if (mowDoneAt && performance.now() - mowDoneAt > 180000) { mowed.clear(); mowDoneAt = 0; mowRound++; mowShared.clear(); mowSharedRound = mowRound; } if (mowed.size || mowShared.size) { g.fillStyle = '#c9b96a'; for (const set of [mowed, mowShared]) for (const k of set) { const p = k.split(','); g.fillRect(1752 + p[0] * 10 - cam.x, 1604 + p[1] * 10 - cam.y, 10, 10); } g.fillStyle = 'rgba(90,70,30,.35)'; for (const set of [mowed, mowShared]) for (const k of set) { const p = k.split(','); g.fillRect(1752 + p[0] * 10 - cam.x, 1604 + p[1] * 10 + 7 - cam.y, 10, 1); } }
      for (const s of statics) if (s.x1 > cam.x - 8 && s.x0 < cam.x + VW + 8 && (s.y1 === undefined ? s.y : s.y1) > cam.y - 8 && s.y0 < cam.y + VH + 8) list.push(s);
      const TS = A.trees();
      for (let cy = (cam.y >> 5) - 1; cy <= ((cam.y + VH + 40) >> 5); cy++) for (let cx = (cam.x >> 5) - 1; cx <= ((cam.x + VW) >> 5) + 1; cx++) { const a = treeGrid.get(cellKey(cx, cy)); if (a) for (const t of a) { const sp = EuroLand.tree(t[0],t[1],TS[t[2]]); list.push({ y: t[1], kind: 'tree', t, sp }); } }
      for (const c of TR.cars) if ((TR.at || !inTunnel(c.x, c.y)) && Math.abs(c.x - cam.x - VW / 2) < VW / 2 + 60 && Math.abs(c.y - cam.y - VH / 2) < VH / 2 + 60) list.push({ y: c.y + (c.o === 'r' || c.o === 'l' ? 12 : 22), draw: () => { const sp = c.spr[c.o], X = Math.round(c.x) - cam.x, Y = Math.round(c.y) - cam.y; g.fillStyle = 'rgba(20,30,50,.22)'; if (c.o === 'r' || c.o === 'l') { g.fillRect(X - 24, Y + 9, 48, 4); g.drawImage(sp, X - 25, Y - 19); } else { g.fillRect(X - 12, Y - 22, 26, 48); g.drawImage(sp, X - 13, Y - 26); } if (P.train && c === TR.cars[1] && atlas) rider(c, X, Y); } });
      for (const c of cars) if (!c.room && Math.abs(c.x - cam.x - VW / 2) < VW / 2 + 40 && Math.abs(c.y - cam.y - VH / 2) < VH / 2 + 40) list.push({ y: (c.balloon || c.fly) ? 99999 : c.y + 6, draw: () => { drawCar(c); if (c.drive && P.car !== c && P.ride !== c) drawDriverHead(c); if (c === P.car && !c.boat && c.kind === 'buggy') { } } });
    } else {
      g.fillStyle = '#14101c'; { const [fvx, fvy] = viewDims(); g.fillRect(0, 0, fvx, fvy); }
      if (room.bg) { ensureRoomBg(room); if (ok(room.im)) { g.imageSmoothingEnabled = true; g.drawImage(room.im, -cam.x, -cam.y, room.pw, room.ph); g.imageSmoothingEnabled = false; } } else if (room.style === 'sky') { g.drawImage(A.skyMap(room, skyNight(), wf), -cam.x, -cam.y); A.skyFalls(g, room, skyNight(), clock, cam.x, cam.y); } else {
      if (room.euro) E2EuroRooms.draw(g,room,cam);
      else for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) g.drawImage(A.floorTile(room.style, y < 2, (x * 3 + y * 5) % 4), x * T - cam.x, y * T - cam.y);
      g.fillStyle = '#231a2e'; g.fillRect(-cam.x - 2, -cam.y - 2, room.w * T + 4, 2); g.fillRect(-cam.x - 2, -cam.y, 2, room.h * T); g.fillRect(room.w * T - cam.x, -cam.y, 2, room.h * T); g.fillRect(-cam.x - 2, room.h * T - cam.y, room.w * T + 4, 2);
      if (room.carpet) { const [cx0, cy0, cx1, ch] = room.carpet, rx0 = cx0 - cam.x, rx1 = cx1 - cam.x, ry = cy0 - cam.y, rw = rx1 - rx0; g.fillStyle = 'rgba(20,30,50,.22)'; g.fillRect(rx0, ry + ch, rw, 2); g.fillStyle = '#f2c12e'; g.fillRect(rx0, ry, rw, ch); g.fillStyle = '#6e1422'; g.fillRect(rx0 + 2, ry + 2, rw - 4, ch - 4); g.fillStyle = '#a8243a'; g.fillRect(rx0 + 3, ry + 3, rw - 6, ch - 6); g.fillStyle = '#bc2e44'; g.fillRect(rx0 + 4, ry + 7, rw - 8, ch - 14); g.fillStyle = '#f2c12e'; g.fillRect(rx0 + 4, ry + 4, rw - 8, 1); g.fillRect(rx0 + 4, ry + ch - 5, rw - 8, 1); for (let fy = ry + 4; fy <= ry + ch - 4; fy += 4) { g.fillStyle = '#ffd85c'; g.fillRect(rx0 - 2, fy, 2, 2); g.fillRect(rx1, fy, 2, 2); } }
      g.fillStyle = '#ffd23f'; g.fillRect((room.dx || room.w * 8) - 20 - cam.x, room.h * T - 5 - cam.y, 40, 5); g.fillStyle = '#c8384a'; g.fillRect((room.dx || room.w * 8) - 18 - cam.x, room.h * T - 4 - cam.y, 36, 4);
      for (const dd of (room.hideDoors ? [] : (room.doors || []))) { const X = dd[0] - cam.x, Y = 8 - cam.y; g.fillStyle = '#231a2e'; g.fillRect(X - 12, Y - 2, 24, 28); g.fillStyle = '#8a5a3a'; g.fillRect(X - 10, Y, 20, 26); g.fillStyle = '#74482c'; g.fillRect(X - 8, Y + 2, 7, 22); g.fillRect(X + 1, Y + 2, 7, 22); g.fillStyle = '#ffd23f'; g.fillRect(X - 3, Y - 6, 6, 3); g.fillRect(X + 5, Y + 13, 2, 2); const tr = W.ROOMS[dd[1]]; if (tr && tr.name) { g.font = 'bold ' + Math.round(7 * Math.min(3, Math.max(1, 3 / ZE))) + 'px sans-serif'; g.textAlign = 'center'; const lbl = tr.name.replace(/['’]s Room$/, ''); g.fillStyle = '#231a2e'; g.fillText(lbl, X + 1, Y - 7); g.fillStyle = '#ffd23f'; g.fillText(lbl, X, Y - 8); g.textAlign = 'start'; } }
      }
      if (room === W.ROOMS.ralph) paintRalphRoom();
      if (room === W.ROOMS.oficina) list.push({ y: 445, draw: drawRalphDesk });
      for (const it of room.items) list.push({ y: it.flat ? -1 : it.top ? 9999 : it.y + it.spr.height - 3, draw: () => { const s2 = it.anim ? it.anim[wf] : it.spr; if (s2) g.drawImage(s2, it.x - cam.x, it.y - cam.y); } });
      if (room.id === 'welcome' && !coinClaimed()) { const cp = coinPos(); if (cp) list.push({ y: cp[1] + 8, draw: () => drawCoin(cp[0], cp[1]) }); }
      if (room.id === 'welcome') list.push({ y: 340, draw: () => drawBoard() });
      if (room.id === 'sky') { const spr = A.prop('portal', 1 + wf); list.push({ y: room.py + 8, draw: () => g.drawImage(spr, room.px - (spr.width >> 1) - cam.x, room.py - spr.height + 10 - cam.y) }); if (room.bx != null) list.push({ y: room.by + 8, draw: () => { const spr = A.prop('skyBalloon'), X = room.bx - cam.x, Y = room.by - cam.y, bob = Math.round(Math.sin(clock * 1.6) * 1.5); g.fillStyle = 'rgba(20,30,50,.25)'; g.beginPath(); g.ellipse(X, Y + 3, 16, 3.2, 0, 0, 6.3); g.fill(); g.drawImage(spr, X - (spr.width >> 1), Y - spr.height + 10 + bob); } }); ensureSkyFauna(); drawSkyFauna(list); }
      for (const c of cars) if (c.room === room) list.push({ y: c.y + 6, draw: () => drawCar(c) });
      if (room.walls) for (const [wx, wy, ww, wh] of room.walls) list.push({ y: wy + wh + 3, draw: () => { const X = wx - cam.x, Y = wy - cam.y; g.fillStyle = '#231a2e'; g.fillRect(X - 1, Y - 13, ww + 2, wh + 18); g.fillStyle = '#e6f0f6'; g.fillRect(X, Y - 12, ww, wh); g.fillStyle = '#a9c6d6'; g.fillRect(X, Y - 12 + wh, ww, 16); g.fillStyle = '#7fa4b8'; g.fillRect(X, Y + wh, ww, 4); } });
    }
    for (const n of npcs) if (n.room === room && !realHere(n.id)) list.push({ y: n.y, draw: () => { const sq = sqScaleOf(n); if (!sq) { n.blocky ? drawBlockyS(n) : n.kind ? drawCritter(n) : drawChar(n.id, n.x, n.y, n.dir, n.mv ? ((n.at || 0) | 0) % 4 : 0, false, !!n.mv); return; } const X = Math.round(n.x) - cam.x, Y = Math.round(n.y) - cam.y; g.save(); g.translate(X, Y + 2); g.scale(sq[0], sq[1]); g.translate(-X, -(Y + 2)); n.blocky ? drawBlockyS(n) : n.kind ? drawCritter(n) : drawChar(n.id, n.x, n.y, n.dir, 0, false, false); g.restore(); } });
    for (const n of npcs) if (n.room === room && n.bubT > 0 && n.bub) list.push({ y: n.y + 2, draw: () => drawBubble(n) });
    if (P.train) { }
    else if (P.ride) list.push({ y: (P.ride.balloon || P.ride.fly) ? 99999 : P.ride.y + 7, draw: () => drawHead(S.id, P.dir, Math.round(P.x) - cam.x, Math.round(P.y) - cam.y - (P.ride.kind === 'plane' ? 2 + (P.ride._lift || 0) : (P.ride.balloon || P.ride.fly) ? 18 + (P.ride._lift || 0) : P.ride.kind === 'rickshaw' ? 24 : P.ride.kind === 'cigarette' ? 2 : P.ride.kind === 'tractor' ? 2 : P.ride.kind === 'monster' ? 2 : 13), 19) });
    else if (!P.car && window.E2Frost && E2Frost.chairliftRiding && E2Frost.chairliftRiding()) { /* Frosthaven round 21: seated on chairlift — frosthaven.js draws the seated rider, no standing sprite */ }
    else if (!P.car) list.push({ y: P.y + (P.mount ? 1 : 0), draw: () => P.mount ? drawChar(S.id, P.x, P.y - 46, P.dir, 0, false, false) : drawChar(S.id, P.x, P.y, P.dir, P.mv ? (P.t | 0) % 4 : 0, false, P.mv) });
    else if (P.car.kind === 'bike' && S.id === 'dave') { /* Dave's rendered bike sprite already includes him: no extra head (Dave) */ } else if (P.car.kind === 'buggy' || P.car.kind === 'bike' || P.car.kind === 'scooter') list.push({ y: P.car.y + 7, draw: () => { const c = P.car, col = c.dir === 0 ? 0 : c.dir === 3 ? 2 : 1, X = Math.round(c.x) - cam.x, Y = Math.round(c.y) - cam.y - 8; if (!atlas) return; g.save(); g.translate(X, Y); if (c.dir === 2) g.scale(-1, 1); g.imageSmoothingEnabled = SC * Z < 1; g.drawImage(atlas, col * 144, CAST_ROW[S.id] * 196, 144, 118, -72 * SC, -192 * SC + 14, 144 * SC, 118 * SC); g.imageSmoothingEnabled = false; g.restore(); } });
    else list.push({ y: (P.car.balloon || P.car.fly) ? 99999 : P.car.y + 7, draw: () => { const c = P.car, bal = !!c.balloon || !!c.fly, rk = c.kind === 'rickshaw', ft = c.kind === 'foodtruck', jp = c.kind === 'jeep' ? jeepHead(c) : null, fy = c.kind === 'ferry', fys = c.kind === 'ferry' && ferryVert(c) ? ferryOff(c) : null, mt = c.kind === 'monster', cig = c.kind === 'cigarette' ? cigSeat(c, CIG_DRIVER, CIG_DRIVER_V) : null, pln = c.kind === 'plane' ? seatOff(c, PLANE_DRIVER[0], PLANE_DRIVER[1]) : null, trc = c.kind === 'tractor' ? seatOff(c, TRACTOR_DRIVER[0], TRACTOR_DRIVER[1]) : null, dk = (c.ix !== undefined && Math.abs(c.ix) > .25) ? (c.ix > 0 ? 2 : 1) : c.dir; drawHead(S.id, P.dir, Math.round(c.x) - cam.x + (pln ? pln[0] : trc ? trc[0] : cig ? cig[0] : rk ? (c.dir === 1 ? 10 : c.dir === 2 ? -10 : 0) : ft ? ftHead(c)[0] : jp ? jp[0] : fys ? fys[0] : fy ? (dk === 2 ? 30 : -30) : mt ? (c.dir === 0 ? 5 : 0) : 0), Math.round(c.y) - cam.y - (pln ? -pln[1] + (c._lift || 0) : trc ? -trc[1] + (c.dir === 0 ? 13 : 7) : bal ? 18 + (c._lift || 0) : cig ? -cig[1] : ft ? ftHead(c)[1] : jp ? jp[1] : fys ? -fys[1] : fy ? 34 : mt ? (c.dir === 0 ? 53 : c.dir === 3 ? 47 : 52) : rk ? 26 : (c.kind === 'frostsled' || c.kind === 'frostmobile') ? 22 : 13), bal ? 17 : mt ? 13 : (c.kind === 'frostsled' || c.kind === 'frostmobile') ? 27 : 19); } });

    if (window.E2Drops) for (const d of E2Drops()) { const dw = d.w || ''; if (room ? dw === '2d:' + room.id : dw === '') list.push({ y: d.y + 8, draw: () => drawPile(d) }); }
    if (!room) for (const sp of SILVER_SPOTS) if (!silverClaimed(sp.id)) list.push({ y: sp.y + 8, draw: () => drawSilverCoin(sp) });
    if (window.E2Net) E2Net.collect(list, drawChar, g, cam);
    if (!room) EuroLand.decorate(list,g,cam,VW,VH,clock);
    if (window.E2Frost) E2Frost.drawList(list, g, cam, VW, VH, clock, room); // Frosthaven y-sorted sprites/animals
    list.sort((a, b) => a.y - b.y); for (const o of list) { if (o.kind === 'tree') drawTreeO(o); else o.draw(); }
    if (lightMode !== 'day') {
      const dusk = lightMode === 'dusk';
      g.save();
      g.globalCompositeOperation = 'multiply';
      const lk = lightMode + ':' + VH;
      if (lk !== lgKey) { lgKey = lk; lgCache = g.createLinearGradient(0, 0, 0, VH); if (dusk) { lgCache.addColorStop(0, '#ffe3b3'); lgCache.addColorStop(.55, '#ffc98a'); lgCache.addColorStop(1, '#ffab5e'); } else { lgCache.addColorStop(0, '#42539c'); lgCache.addColorStop(.55, '#5168ad'); lgCache.addColorStop(1, '#6178bd'); } }
      g.fillStyle = lgCache; g.fillRect(0, 0, VW, VH);
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = dusk ? 'rgba(255,110,25,.08)' : 'rgba(2,5,24,.20)';
      g.fillRect(0, 0, VW, VH);
      if (!room) {
        g.globalCompositeOperation = 'lighter';
        const gk = dusk ? 'dusk' : 'night';
        if (!glowCache[gk]) { const gr2 = wg.createRadialGradient(0, 0, 2, 0, 0, 56); gr2.addColorStop(0, dusk ? 'rgba(255,190,90,.30)' : 'rgba(255,196,96,.45)'); gr2.addColorStop(1, 'rgba(255,180,80,0)'); glowCache[gk] = gr2; }
        const glow = glowCache[gk];
        for (const d of doors) {
          const X = d.x - cam.x, Y = d.y - cam.y - 6, R = dusk ? 42 : 56;
          if (X < -70 || Y < -70 || X > VW + 70 || Y > VH + 70) continue;
          g.save(); g.translate(X, Y); g.scale(R / 56, R / 56); g.fillStyle = glow; g.beginPath(); g.arc(0, 0, 56, 0, 7); g.fill(); g.restore();
        }
      }
      g.restore();
    }
    if (!room && window.E2Euro) E2Euro.drawAurora(g, cam, VW, VH, clock, true);
    if (window.E2Frost) E2Frost.drawOverlay(g, cam, VW, VH, clock, room); // Frosthaven aurora/snow/fog/fireworks
    g = sg; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(wcv, 0, 0, cv.width, cv.height);
    if (window.E2Net && E2Net.flushTags) { g.setTransform(cv.width / wcv.width * sx, 0, 0, cv.height / wcv.height * sy, 0, 0); E2Net.flushTags(g); g.setTransform(1, 0, 0, 1, 0, 0); }   // tags are queued in view units: the world buffer is supersampled SSx, so the tag scale is the composite scale times SS or every name plate and chat bubble lands shrunk toward the top-left corner (Dave, Nov 23 2026)
    if (doorFade > 0) { g.fillStyle = 'rgba(4,6,14,' + doorFade.toFixed(3) + ')'; g.fillRect(0, 0, cv.width, cv.height); }
  }

  /* ---------- sky fauna (ambient, not NPCs) and lookout ---------- */
  let skySpirit = null, skyFauna = [];
  function skyWalkAt(x, y) {
    const r = W.ROOMS.sky; if (!r) return false;
    const tx = x >> 4, ty = y >> 4, v = (tx < 0 || ty < 0 || tx >= r.w || ty >= r.h) ? 0 : r.walk[ty * r.w + tx];
    return !!v && v !== 4;
  }
  function ensureSkyFauna() {
    if (skySpirit) return;
    const r = W.ROOMS.sky, hx = r.sx || 248, hy = r.sy || 220;
    skySpirit = { x: hx, y: hy, hx, hy, tx: hx, ty: hy, t: 0, close: false };
    const bunnies = [[1280, 400], [1388, 360], [1240, 420], [816, 360], [240, 230], [350, 800], [1008, 560], [432, 330]];
    const butters = [[1260, 300], [820, 310], [600, 160], [400, 500], [1100, 780], [200, 200], [1040, 520], [1288, 260]];
    for (const [x, y] of bunnies) if (skyWalkAt(x, y)) skyFauna.push({ kind: 'bunny', x, y, hx: x, hy: y, tx: x, ty: y, t: Math.random() * 3, hop: 0 });
    for (const [x, y] of butters) skyFauna.push({ kind: 'butter', x, y, hx: x, hy: y, a: Math.random() * 6, t: Math.random(), tint: (x + y) & 3 });
  }
  function updateSkyFauna(dt) {
    if (!skySpirit) return;
    const near = Math.hypot(skySpirit.x - P.x, skySpirit.y - P.y) < 56;
    skySpirit.close = near;
    skySpirit.t += dt;
    if (skySpirit.t > (near ? 1.2 : 2.4)) {
      skySpirit.t = 0;
      for (let k = 0; k < 8; k++) {
        const a = Math.random() * 6.3, d = 20 + Math.random() * (near ? 30 : 50);
        const x = skySpirit.hx + Math.cos(a) * d, y = skySpirit.hy + Math.sin(a) * d;
        if (skyWalkAt(x, y)) { skySpirit.tx = x; skySpirit.ty = y; break; }
      }
    }
    const spd = (near ? 28 : 16) * dt;
    const dx = skySpirit.tx - skySpirit.x, dy = skySpirit.ty - skySpirit.y, dist = Math.hypot(dx, dy);
    if (dist > 2) { skySpirit.x += dx / dist * Math.min(spd, dist); skySpirit.y += dy / dist * Math.min(spd, dist); }
    for (const f of skyFauna) {
      f.t += dt;
      if (f.kind === 'bunny') {
        if (f.t > 2.8) {
          f.t = 0;
          const a = Math.random() * 6.3, d = 12 + Math.random() * 28;
          const x = f.hx + Math.cos(a) * d, y = f.hy + Math.sin(a) * d;
          if (skyWalkAt(x, y)) { f.tx = x; f.ty = y; f.hop = .25; }
        }
        if (f.hop > 0) f.hop -= dt;
        const bx = f.tx - f.x, by = f.ty - f.y, bd = Math.hypot(bx, by);
        if (bd > 1) { f.x += bx / bd * Math.min(22 * dt, bd); f.y += by / bd * Math.min(22 * dt, bd); }
      } else {
        f.a += dt * 1.4; f.x = f.hx + Math.cos(f.a) * 18; f.y = f.hy + Math.sin(f.a * 1.7) * 10;
      }
    }
  }
  function drawSkyFauna(list) {
    if (!skySpirit) return;
    const bob = Math.round(Math.sin(clock * (skySpirit.close ? 7 : 3)) * (skySpirit.close ? 3 : 1.5));
    list.push({ y: skySpirit.y, draw: () => {
      const spr = A.cloudSpirit(wf, skySpirit.close), X = Math.round(skySpirit.x) - cam.x, Y = Math.round(skySpirit.y) - cam.y + bob;
      g.fillStyle = 'rgba(20,30,50,.18)'; g.beginPath(); g.ellipse(X, Y + 4, 10, 3, 0, 0, 6.3); g.fill();
      g.drawImage(spr, X - (spr.width >> 1), Y - spr.height + 8);
      if (skySpirit.close) { g.fillStyle = '#fff6c8'; for (let i = 0; i < 5; i++) { const a = clock * 4 + i * 1.2; g.fillRect(X + Math.cos(a) * 16 - 1, Y - 18 + Math.sin(a * 1.3) * 8, 2, 2); } }
    } });
    for (const f of skyFauna) list.push({ y: f.y, draw: () => {
      if (f.kind === 'bunny') { const spr = A.skyBunny(f.hop > 0 ? 1 : wf); g.drawImage(spr, f.x - (spr.width >> 1) - cam.x, f.y - spr.height + 4 - cam.y - (f.hop > 0 ? 3 : 0)); }
      else { const spr = A.skyButterfly(wf, f.tint); g.drawImage(spr, f.x - (spr.width >> 1) - cam.x, f.y - spr.height - cam.y); }
    } });
  }
  function openLookout() {
    const ov = $('#lookout'); if (!ov) return; ov.hidden = false; keys.clear(); if ($('#prompt')) $('#prompt').hidden = true;
    const c = $('#lookoutCv'), q = c.getContext('2d'), W = c.width, H = c.height, cx = W / 2, cy = H / 2, R = W / 2 - 6;
    const paint = () => {
      q.clearRect(0, 0, W, H);
      q.fillStyle = '#4ecaf8'; q.beginPath(); q.arc(cx, cy, R, 0, 7); q.fill();
      const img = $('#mapImg');
      q.save(); q.beginPath(); q.arc(cx, cy, R - 16, 0, 7); q.clip();
      if (img && img.naturalWidth) {
        const s = Math.min((R - 22) * 2 / img.naturalWidth, (R - 22) * 2 / img.naturalHeight);
        const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
        q.imageSmoothingEnabled = true; q.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
      }
      q.restore();
      const puff = (px, py, rx, ry) => { q.fillStyle = '#fff'; q.beginPath(); q.ellipse(px, py, rx, ry, 0, 0, 7); q.fill(); };
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + .2; puff(cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8), 16 + (i % 3) * 6, 8 + (i % 2) * 3); }
      q.strokeStyle = '#c9a26a'; q.lineWidth = 14; q.beginPath(); q.arc(cx, cy, R - 4, 0, 7); q.stroke();
      q.strokeStyle = '#8a6238'; q.lineWidth = 4; q.beginPath(); q.arc(cx, cy, R - 12, 0, 7); q.stroke();
      q.font = '800 28px sans-serif'; q.textAlign = 'center'; q.fillStyle = '#0f1e3c'; q.fillText('E2 Island', cx + 1, 48); q.fillStyle = '#fff'; q.fillText('E2 Island', cx, 46);
      q.textAlign = 'start';
    };
    paint();
    if ($('#mapImg') && !$('#mapImg').complete) $('#mapImg').addEventListener('load', paint, { once: true });
    sfx.door();
  }
  function closeLookout() { const ov = $('#lookout'); if (ov) ov.hidden = true; if ($('#prompt')) $('#prompt').hidden = false; }
  if ($('#lookout')) { $('#lookout').addEventListener('click', e => { if (e.target.id === 'lookout' || e.target.id === 'lookoutX') closeLookout(); }); }

  /* ---------- map screen ---------- */
  let railDrawn = false;
  // Map display shift (Dave, Nov 29 2026; values updated Dec 1 2026 for the
  // Euroville move): Euroville is drawn higher on the world map, basically
  // east of E2. Every Euroville map element (pins, player dot, rail loop,
  // framing, click teleport) goes through this shift.
  const EV_X0 = 6624, EV_DY = -176;
  const mapY = (x, y) => x >= EV_X0 ? y - EV_DY : y;
  // Frosthaven minimap: display space DW x DH with a northern band above both
  // islands; existing display shifted down intact (E2Frost.mapXY/mapInv).
  const DW = 14720, DH = 9280;
  const mapXY = (x, y) => window.E2Frost ? E2Frost.mapXY(x, y) : [x, mapY(x, y)];
  const mapInv = (dx, dy) => window.E2Frost ? E2Frost.mapInv(dx, dy) : [dx, dy];
  const MAP_HINT = $('#mapHint').innerHTML;
  function inSkyMap() { return !!(room && room.id === 'sky'); }
  function mapLive() {
    const sky = inSkyMap(), t = $('#mapTrain'), dot = $('#mapDot'), here = $('#mapHere');
    if (sky) { // Dave, Nov 23 2026: no separate sky map; on the normal map the dot sits at the Sky Portal
      t.style.display = '';
      const c = TR.cars[0]; { const [mx, my] = mapXY(c.x, c.y); t.style.left = (mx / DW * 100) + '%'; t.style.top = (my / DH * 100) + '%'; }
      { const [mx, my] = mapXY(W.PORTAL[0], W.PORTAL[1]); dot.style.left = (mx / DW * 100) + '%'; dot.style.top = (my / DH * 100) + '%'; }
    } else {
      t.style.display = '';
      const c = TR.cars[0]; { const [mx, my] = mapXY(c.x, c.y); t.style.left = (mx / DW * 100) + '%'; t.style.top = (my / DH * 100) + '%'; }
      let rb = back; while (rb && rb.prev) rb = rb.prev;
      const x = room ? rb.x : P.x, y = room ? rb.y : P.y;
      // Frosthaven ferry: dot sails the display route marina -> harbour, never the bottom mat.
      const fu = !room && window.E2Frost && E2Frost.ferryProgress ? E2Frost.ferryProgress() : null;
      if (fu !== null && fu !== undefined) {
        const a = mapXY(2892, 2440), b = mapXY(2520, 6180);
        const toFrost = P.y > 3000 || fu > 0.5;
        const u = toFrost ? fu : 1 - fu;
        dot.style.left = ((a[0] + (b[0] - a[0]) * u) / DW * 100) + '%';
        dot.style.top = ((a[1] + (b[1] - a[1]) * u) / DH * 100) + '%';
      } else { const [mx, my] = mapXY(x, y); dot.style.left = (mx / DW * 100) + '%'; dot.style.top = (my / DH * 100) + '%'; }
    }
    if (here) { // near the right edge the label flips to the left of the dot so it is never clipped (Dave, Nov 30 2026)
      here.style.left = dot.style.left; here.style.top = dot.style.top;
      const fx = parseFloat(dot.style.left) / 100;
      if (fx > 0.8) { here.style.left = 'auto'; here.style.right = ((1 - fx) * 100) + '%'; here.style.margin = '14px 15px 0 0'; here.style.transformOrigin = 'right top'; }
      else { here.style.right = 'auto'; here.style.margin = ''; here.style.transformOrigin = ''; }
    }
  }
  function toggleMap() {
    const m = $('#map'); m.hidden = !m.hidden; if (m.hidden) return;
    const sky = false; // Dave, Nov 23 2026: the Sky Islands get the normal map too; a separate sky map may return if Euroville lands
    $('#mapImg').hidden = sky; $('#mapRail').hidden = sky; $('#mapPins').hidden = sky; $('#mapSky').hidden = !sky;
    $('#mapSkyBox').hidden = true;
    $('#mapHomeBox').hidden = !sky;
    if (sky) {
      const c = $('#mapSky'), q = c.getContext('2d');
      q.imageSmoothingEnabled = false;
      q.clearRect(0, 0, c.width, c.height);
      q.drawImage(A.skyMap(room, skyNight(), 0), 0, 0, c.width, c.height);
      q.imageSmoothingEnabled = true; q.font = '800 40px sans-serif'; q.textAlign = 'center';
      q.fillStyle = '#0f1e3c'; q.fillText('Sky Islands', 721, 48); q.fillStyle = '#fff'; q.fillText('Sky Islands', 720, 46);
      q.textAlign = 'start';
      { const hi = $('#mapHomeImg'); if (hi && !hi.getAttribute('src')) hi.src = 'map.webp?v=18'; }
      $('#mapPins').innerHTML = '';
      $('#mapHint').textContent = 'You are in the Sky Islands';
    } else {
    { const mi = $('#mapImg'); if (mi && mi.dataset.src) { mi.src = mi.dataset.src; delete mi.dataset.src; } } // the real island render loads on first open, not on page load
    if (!railDrawn) { railDrawn = true; const c = $('#mapRail'), q = c.getContext('2d'), k = c.width / WW, r = M.rail; const solid = new Path2D(), dash = new Path2D(); for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], p = i >= TUN_A && i < TUN_B ? dash : solid; p.moveTo(a[0] * k, a[1] * k); p.lineTo(b[0] * k, b[1] * k); } q.lineJoin = 'round'; q.strokeStyle = '#2e2620'; q.lineWidth = 2.6; q.stroke(solid); q.strokeStyle = '#e8ddc4'; q.lineWidth = 1.2; q.stroke(solid); q.strokeStyle = '#2e2620'; q.lineWidth = 1.4; q.setLineDash([1.5, 4.5]); q.stroke(dash); q.setLineDash([]); /* Dave, Dec 1 2026: the rail overlay was big and blurry; keep it thin, sharp and minimal */ for (const st of TR.stops) { q.fillStyle = '#fff'; q.strokeStyle = '#7a1c2a'; q.lineWidth = 1.1; q.beginPath(); q.arc(st.x * k, st.y * k, 2.6, 0, 7); /* tiny station dots, not white blobs (Dave, Dec 1 2026) */ q.fill(); q.stroke(); } if (window.E2Euro && E2Euro.LOOP && E2Euro.Z) { const ep = new Path2D(); const pts = E2Euro.LOOP.map(n => E2Euro.Z[n]); if (pts.length > 1) { pts.forEach((p, i) => i ? ep.lineTo(p[0] * k, (p[1] - EV_DY) * k) : ep.moveTo(p[0] * k, (p[1] - EV_DY) * k)); ep.closePath(); q.lineJoin = 'round'; q.strokeStyle = '#2e2620'; q.lineWidth = 2.6; q.stroke(ep); q.strokeStyle = '#e8ddc4'; q.lineWidth = 1.2; q.stroke(ep); } } }
    mapLive(); const MT1 = new Set(['mountains', 'lake', 'starvard', 'studio', 'french', 'tugboat', 'bank', 'welcome', 'farm', 'beach', 'euro-paris', 'euro-london', 'euro-rome', 'euro-venice', 'euro-alps', 'euro-berlin', 'euro-barcelona', 'euro-dutch', 'frosthaven', 'frost-town', 'frost-hotel-place', 'frost-lake', 'frost-peaks']), MT2 = new Set(['tawny', 'rue', 'arcade', 'theater', 'grocery', 'garden', 'radio', 'rail-station', 'marina', 'park', 'town', 'raj', 'comedy', 'customs', 'amph', 'lookout', 'lighthouse', 'westdock', 'forest', 'biggym', 'coffee', 'euro-station', 'euro-harbor', 'euro-provence', 'euro-tuscany', 'euro-observatory', 'euro-geneva', 'euro-beaches', 'euro-greek', 'euro-village', 'euro-blackforest', 'euro-lighthouse']);
    const LBLB = new Set(['welcome', 'arcade', 'tugboat', 'biggym', 'kaintayo', 'tawny', 'garden', 'orange', 'town', 'park', 'customs', 'marina', 'westdock', 'euro-airfield', 'euro-tuscany-town', 'euro-beaches']), LBLL = new Set(['rue', 'photo', 'euro-harbor', 'euro-lighthouse']), LBLR = new Set(['comedy', 'gallery', 'euro-pantheon', 'euro-tunnel']); const lblCls = id => LBLB.has(id) ? ' lblbelow' : LBLL.has(id) ? ' lbll' : LBLR.has(id) ? ' lblr' : '';
    const MAPN = { 'euro-paris': 'Paris', 'euro-london': 'London', 'euro-rome': 'Rome', 'euro-venice': 'Venice', 'euro-alps': 'Swiss Alps', 'euro-berlin': 'Berlin', 'euro-barcelona': 'Barcelona', 'euro-dutch': 'Dutch Coast', 'euro-station': 'Station', 'euro-airfield': 'Airfield', 'euro-harbor': 'Harbour', 'euro-provence': 'Provence', 'euro-tuscany': 'Pisa', 'euro-tuscany-town': 'Tuscany', 'euro-observatory': 'Observatory', 'euro-geneva': 'Geneva', 'euro-beaches': 'Riviera', 'euro-greek': 'Greek Ruins', 'euro-village': 'Alpine Village', 'euro-blackforest': 'Black Forest', 'euro-lighthouse': 'Lighthouse', 'euro-pine': 'Pine Forest', 'euro-tunnel': 'Tunnel', 'euro-castle-w': 'West Castle', 'euro-castle-e': 'East Castle', 'euro-pantheon': 'Pantheon', 'ferry-e2': 'E2 Ferry', 'ferry-euro': 'Euro Ferry', 'euroville': 'Euroville' };
    $('#mapPins').innerHTML = W.PLACES.filter(([id]) => id !== 'euroville').map(([id, name, px, py]) => { const [mx, my] = mapXY(px, py); return `<i data-x="${px}" data-y="${py}" class="${MT1.has(id) ? 't1' : MT2.has(id) ? 't2' : 't3'}${lblCls(id)}" style="left:${mx / DW * 100}%;top:${my / DH * 100}%"><b></b><span>${MAPN[id] || name}</span></i>`; }).join('') + `<i data-frame="e2" class="area" style="left:${mapXY(2496, 1280)[0] / DW * 100}%;top:${mapXY(2496, 1280)[1] / DH * 100}%"><b></b><span>E2 Island</span></i>` + `<i data-frame="euro" class="area" style="left:${mapXY(10208, 2144)[0] / DW * 100}%;top:${mapXY(10208, 2144)[1] / DH * 100}%"><b></b><span>Euroville</span></i>` + `<i data-frame="frost" class="area" style="left:${mapXY(3584, 4700)[0] / DW * 100}%;top:${mapXY(3584, 4700)[1] / DH * 100}%"><b></b><span>Frosthaven Isle</span></i>` + (inSkyMap()
        ? `<i class="on t1 lblbelow homepin" title="Back to E2 Island" style="left:3%;top:29.2%;width:14px;height:14px;margin:-7px;background:#7fd8ff;box-shadow:0 0 10px #bff0ff;pointer-events:auto;cursor:pointer;z-index:5"><span style="opacity:1;color:#bff0ff">☁ Sky Islands (click to go back)</span></i>`
        : `<i class="on t1 lblbelow skypin" title="Go to the Sky Islands" style="left:3%;top:29.2%;width:14px;height:14px;margin:-7px;background:#7fd8ff;box-shadow:0 0 10px #bff0ff;pointer-events:auto;cursor:pointer;z-index:5"><span style="opacity:1;color:#bff0ff">☁ Sky Islands (click)</span></i>`);
      $('#mapHint').innerHTML = MAP_HINT; if (inSkyMap()) $('#mapHint').textContent = 'You are in the Sky Islands';
    }
    mapLive();
    // Round 11 (user): map opens ZOOMED IN centred on the player on any
    // island, not zoomed out. Zoom out / All still available.
    if (window.__mapFocus) { let rb2 = back; while (rb2 && rb2.prev) rb2 = rb2.prev;
      window.__mapFocus(room ? rb2.x : P.x, room ? rb2.y : P.y, 1.7); }
    else if (window.__mapFrame) window.__mapFrame('all');

  }
  $('#mapPins').addEventListener('pointerdown', e => { const pin = e.target.closest && e.target.closest('i'); if (!pin) return; if (pin.dataset.frame) { e.stopPropagation(); if (window.__mapFrame) window.__mapFrame(pin.dataset.frame); return; } if (e.target.tagName === 'SPAN' && pin.dataset.x) { e.stopPropagation(); const tx = +pin.dataset.x, ty = +pin.dataset.y; if (inSkyMap()) { $('#map').hidden = true; goThrough(() => { leaveRoom(); teleport(tx, ty); }); return; } teleport(tx, ty); return; } document.querySelectorAll('#mapPins i.sel').forEach(p => p.classList.remove('sel')); pin.classList.add('sel'); });
  $('#bMap').onclick = toggleMap; $('#map').onclick = e => { if (e.target === $('#map') || e.target.id === 'mapX') $('#map').hidden = true; };
  { let lt = 0, lx = 0, ly = 0; $('#mapBox').addEventListener('pointerup', e => { if (e.target.closest && (e.target.closest('#mapNav') || e.target.closest('.mapzb') || e.target.closest('#mapPins i.area'))) return; if (e.target.closest && e.target.closest('.skypin')) { e.stopPropagation(); P.train = false; if (P.car) { P.car.v = 0; P.car = null; } P.ride = null; P.mount = null; closePiano(); $('#map').hidden = true; goThrough(enterSky); return; } if (e.target.closest && e.target.closest('.homepin')) { e.stopPropagation(); P.train = false; if (P.car) { P.car.v = 0; P.car = null; } P.ride = null; P.mount = null; closePiano(); $('#map').hidden = true; goThrough(leaveRoom); return; } const now = performance.now(), b = $('#mapZoom').getBoundingClientRect(); if (now - lt < 420 && Math.hypot(e.clientX - lx, e.clientY - ly) < 28) { lt = 0; if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) return; const [tx, ty0] = mapInv((e.clientX - b.left) / b.width * DW, (e.clientY - b.top) / b.height * DH); let ty = Math.min(WH - 20, ty0); if (inSkyMap()) { $('#map').hidden = true; goThrough(() => { leaveRoom(); teleport(tx, ty); }); return; } teleport(tx, ty); } else { lt = now; lx = e.clientX; ly = e.clientY; } }); }
  $('#bSound').onclick = () => setSound(!S.sound);
  { let mz = 1, mtx = 0, mty = 0; const zw = $('#mapZoom'), zb = $('#mapBox');
    const E2W = 4992, E2H = 2560, EU = { x: 6624, y: 528 + 2368, w: 7168, h: 3584 }; // Frosthaven: Euro display rect shifted down by DY0
    const mzMin = () => Math.min(E2W / DW, E2H / DH); // Frosthaven display space
    const sizeZoom = () => {
      const w = zb.clientWidth, h = zb.clientHeight;
      if (!w || !h) return;
      zw.style.width = (w * DW / E2W) + 'px';
      zw.style.height = (h * DH / E2H) + 'px';
    };
    const applyZ = () => {
      zw.style.transform = 'translate(' + mtx + 'px,' + mty + 'px) scale(' + mz + ')';
      zw.style.setProperty('--mzi', (1 / mz).toFixed(3));
      const pn = $('#mapPins');
      if (pn) pn.className = mz < 0.55 ? 'zv0' : mz < 1.7 ? 'zv1' : mz < 2.5 ? 'zv2' : 'zv3';
    };
    const clampZ = () => {
      // Breathe margin (Dave, Nov 30 2026): the map may pan 70px past each
      // edge so a coast never jams hard against the frame.
      const M = Math.max(70, zb.clientHeight * .26);
      const w = zb.clientWidth, h = zb.clientHeight, zwW = zw.offsetWidth * mz, zwH = zw.offsetHeight * mz;
      mtx = Math.min(M, Math.max(w - zwW - M, mtx));
      mty = Math.min(M, Math.max(h - zwH - M, mty));
    };
    const setZ = (nz, cx, cy) => {
      nz = Math.min(5, Math.max(mzMin(), nz)); // round 11: up to 5x zoom in
      if (Math.abs(nz - mz) < 0.0001) return;
      const w = zb.clientWidth, h = zb.clientHeight;
      const px = cx === undefined ? w / 2 : cx, py = cy === undefined ? h / 2 : cy;
      mtx = px - (px - mtx) * (nz / mz); mty = py - (py - mty) * (nz / mz);
      mz = nz; clampZ(); applyZ();
    };
    const frame = (which) => {
      sizeZoom();
      const w = zb.clientWidth, h = zb.clientHeight;
      if (!w || !h) return;
      if (which === 'euro') {
        const zoomW = w * DW / E2W, zoomH = h * DH / E2H;
        const ex = EU.x / DW * zoomW, ey = EU.y / DH * zoomH, ew = EU.w / DW * zoomW, eh = EU.h / DH * zoomH;
        mz = Math.min(w / ew, h / eh);
        mtx = -ex * mz - (ew * mz - w) / 2;
        mty = -ey * mz - (eh * mz - h) / 2;
      } else if (which === 'frost') { // Frosthaven northern band framing
        const zoomW = w * DW / E2W, zoomH = h * DH / E2H;
        const ex = 1024 / DW * zoomW, ey = 128 / DH * zoomH, ew = 11264 / DW * zoomW, eh = 2112 / DH * zoomH;
        mz = Math.min(w / ew, h / eh);
        mtx = -ex * mz - (ew * mz - w) / 2;
        mty = -ey * mz - (eh * mz - h) / 2;
      } else if (which === 'e2') {
        mz = 1; mtx = 0; mty = -2368 / E2H * h; // Frosthaven: E2 sits below the northern band
      } else if (which === 'all') {
        mz = mzMin();
        mtx = (w - zw.offsetWidth * mz) / 2;
        mty = (h - zw.offsetHeight * mz * .6) / 2;
      } else {
        mz = 1; mtx = 0; mty = -2368 / E2H * h; // Frosthaven: default frame is E2, below the northern band
      }
      clampZ(); applyZ();
      const ba = $('#mapAll'), be = $('#mapE2'), bu = $('#mapEu'), bf = $('#mapFrost');
      if (ba) ba.classList.toggle('on', which === 'all'); if (be) be.classList.toggle('on', which === 'e2'); if (bu) bu.classList.toggle('on', which === 'euro'); if (bf) bf.classList.toggle('on', which === 'frost');
    };
    zb.addEventListener('wheel', e => { e.preventDefault(); const r = zb.getBoundingClientRect(); const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; const f = Math.min(1.22, Math.max(1 / 1.22, Math.exp(-dy * 0.0011))); setZ(mz * f, e.clientX - r.left, e.clientY - r.top); }, { passive: false }); // gentle zoom: proportional to the scroll, trackpads no longer lurch (Dave, Nov 30 2026)
    $('#mapAll').onclick = e => { e.stopPropagation(); frame('all'); };
    if ($('#mapE2')) $('#mapE2').onclick = e => { e.stopPropagation(); frame('e2'); };
    if ($('#mapEu')) $('#mapEu').onclick = e => { e.stopPropagation(); frame('euro'); };
    if ($('#mapFrost')) $('#mapFrost').onclick = e => { e.stopPropagation(); frame('frost'); };
    let drag = null;
    zb.addEventListener('pointerdown', e => { if (mz > mzMin() + 0.02 && e.target.id !== 'mapX' && e.target.id !== 'mapSkyBtn' && !(e.target.closest && (e.target.closest('#mapNav') || e.target.closest('.mapzb')))) drag = { x: e.clientX - mtx, y: e.clientY - mty }; });
    addEventListener('pointermove', e => { if (drag) { mtx = e.clientX - drag.x; mty = e.clientY - drag.y; clampZ(); applyZ(); } });
    addEventListener('pointerup', () => { drag = null; });
    let pinch = null;
    zb.addEventListener('touchstart', e => {
      if (e.touches.length === 2) {
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        const r = zb.getBoundingClientRect();
        pinch = { d, mz, cx: (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, cy: (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top };
      }
    }, { passive: true });
    zb.addEventListener('touchmove', e => {
      if (pinch && e.touches.length === 2) {
        e.preventDefault();
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        if (pinch.d) setZ(pinch.mz * (d / pinch.d), pinch.cx, pinch.cy);
      }
    }, { passive: false });
    zb.addEventListener('touchend', () => { pinch = null; });
    $('#mapZi').onclick = e => { e.stopPropagation(); setZ(mz * 1.25); };
    $('#mapZo').onclick = e => { e.stopPropagation(); setZ(mz / 1.25); };
    window.__mapZoom = () => mz;
    window.__mapSetZ = setZ;
    window.__mapFrame = frame;
    window.__mapFocus = (wx, wy, nz) => {
      sizeZoom();
      const w = zb.clientWidth, h = zb.clientHeight;
      if (!w || !h) return;
      const zoomW = w * DW / E2W, zoomH = h * DH / E2H;
      const [dmx, dmy] = mapXY(wx, wy);
      const px = dmx / DW * zoomW, py = dmy / DH * zoomH;
      mz = Math.min(5, Math.max(mzMin(), nz == null ? 2 : nz));
      mtx = w / 2 - px * mz;
      mty = h / 2 - py * mz;
      clampZ(); applyZ();
    };
  }
  const pm = $('#pmenu');
  function pmRender() {
    const nm = (new URLSearchParams(location.search).get('name') || localStorage.getItem('e2w2d-nick') || '').trim();
    { const pmn = $('#pmName'); if (pmn && document.activeElement !== pmn) pmn.value = nm || discName() || C.CAST[S.id].name; }
    $('#pmSub').textContent = 'Playing as ' + C.CAST[S.id].name + (auth && auth.charId === S.id ? ' · logged in as ' + auth.name : ' · guest');
    const pl = $('#pmLogin'); if (pl) pl.hidden = !!auth;
    const f = face(S.id); if (f) $('#pmFace').src = f;
    if (window.E2PaintTippy) window.E2PaintTippy();
    lightPaint();
    const mb = $('#pmMuteBtn'); if (mb) { mb.innerHTML = S.sound ? PM_VOL_ON : PM_VOL_OFF; mb.title = S.sound ? 'Mute' : 'Unmute'; mb.setAttribute('aria-label', mb.title); }
    const pfn = $('#pfName'); if (pfn) { pfn.textContent = nm || C.CAST[S.id].name; $('#pfSub').textContent = 'Playing as ' + C.CAST[S.id].name; const f2 = face(S.id); if (f2) $('#pfFace').src = f2; }
  }
  function pmAnchor() { const bf = $('#bFace'); if (!bf || pm.hidden) return; const b = bf.getBoundingClientRect(); const pr = pm.getBoundingClientRect(); const cx = Math.max(20, Math.min(b.left + b.width / 2 - pr.left, pr.width - 20)); pm.style.setProperty('--nubx', cx + 'px'); }
  function pmToggle(open) {
    const show = open !== undefined ? open : pm.hidden;
    pm.hidden = !show;
    $('#bFace').setAttribute('aria-expanded', show ? 'true' : 'false');
    if (show) { pmRender(); pmAnchor(); keys.clear(); }
  }
  addEventListener('resize', () => { if (!pm.hidden) pmAnchor(); });
  $('#bFace').onclick = () => pmToggle();
  /* Edit your in-game name (Dave, Nov 22 2026): the little pencil on the
     pause card. The nick was always supported (localStorage e2w2d-nick,
     ?name=, the e2nick event into net.js) but there was no way to set it
     in the game. Now there is: it shows over your head, in chat, everywhere.
     Dave, Nov 23 2026: keep it simple, the name at the top of the card IS
     the editor (one box, in place, green check beside it), no second row. */
  { const pen = $('#pmEditName'), pni = $('#pmName'), pns = $('#pmNameSave');
    if (pen && pni && pns) {
      pen.onclick = () => { pns.hidden = false; setTimeout(() => { pni.focus(); pni.select(); }, 30); };
      const saveNick = () => { const v = pni.value.trim().slice(0, 16); try { if (v) localStorage.setItem('e2w2d-nick', v); else localStorage.removeItem('e2w2d-nick'); } catch (e) {} window.dispatchEvent(new CustomEvent('e2nick', { detail: v })); pns.hidden = true; pni.blur(); pmRender(); };
      pns.onclick = saveNick;
      pni.addEventListener('focus', () => { pns.hidden = false; });
      pni.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') saveNick(); if (e.key === 'Escape') { pns.hidden = true; pni.blur(); pmRender(); } });
      pni.addEventListener('keyup', e => e.stopPropagation());
    } }
  document.addEventListener('pointerdown', e => { if (!pm.hidden && !pm.contains(e.target) && !$('#bFace').contains(e.target)) pmToggle(false); });
  $('#pmProfile').onclick = () => { openProfile(); };
  $('#pmSwitch').onclick = () => { pmToggle(false); playing = false; save(); music.pause(); if (auth) authLogout(); title(); };
  { const pl2 = $('#pmLogin'); if (pl2) pl2.onclick = () => { pmToggle(false); authLogin(); }; }
  { const pmi = $('#pmMissions'); if (pmi) pmi.onclick = () => { pmToggle(false); openBoard(); }; }
  { const ds = $('#dropSheet'); if (ds) { ds.addEventListener('pointerdown', e => { if (e.target === ds) ds.hidden = true; }); ds.querySelectorAll('[data-amt]').forEach(b => b.onclick = () => { ds.hidden = true; if (window.E2DropStart) E2DropStart(parseInt(b.dataset.amt, 10)); }); const dx = $('#dropX'); if (dx) dx.onclick = () => { ds.hidden = true; }; } }
  { const ab = $('#authBtn'); if (ab) ab.onclick = () => { if (auth) { authLogout(); title(); } else authLogin(); }; }
  { const eb = $('#enterBtn'); if (eb) eb.onclick = () => { if (titleSel) start(titleSel); }; addEventListener('keydown', e => { if (e.key === 'Enter' && !$('#title').hidden && titleSel) start(titleSel); }); }
  { const mb2 = $('#pmMuteBtn'); if (mb2) mb2.onclick = () => { setSound(!S.sound); pmRender(); }; }
  /* Day / dusk / night lighting (Dave, Nov 22 2026): one row in the profile
     menu; every click cycles Day -> Dusk -> Night -> Day. The tint itself is
     painted over the finished frame at the end of draw(): a golden multiply
     for dusk, a deep blue multiply for night, plus warm porch-light glows at
     the building doors after dark. Saved per player in localStorage. */
  const LIGHTS = [['day', 'Day'], ['dusk', 'Afternoon'], ['night', 'Night']];
  const PM_LIGHT_SVG = { day: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>', dusk: '<svg viewBox="0 0 24 24"><path d="M6.5 18a5.5 5.5 0 0 1 11 0"/><path d="M12 9V5"/><path d="M5 12.5 3.6 11"/><path d="M19 12.5l1.4-1.5"/><path d="M2 21h20"/></svg>', night: '<svg viewBox="0 0 24 24"><path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/></svg>' };
  const PM_VOL_ON = '<svg viewBox="0 0 24 24"><path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="M15 9.5a4 4 0 0 1 0 5"/></svg>', PM_VOL_OFF = '<svg viewBox="0 0 24 24"><path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
  let lightMode = 'day';
  try { const lm = localStorage.getItem('e2w2d-light'); if (lm === 'dusk' || lm === 'night') lightMode = lm; } catch (_) {}
  function lightPaint() { const b = $('#pmLightBtn'); if (!b) return; const cur = LIGHTS.find(l => l[0] === lightMode) || LIGHTS[0]; b.innerHTML = PM_LIGHT_SVG[cur[0]]; b.title = 'Lighting: ' + cur[1]; b.setAttribute('aria-label', b.title); }
  { const plb = $('#pmLightBtn'); if (plb) plb.onclick = () => { const ix = LIGHTS.findIndex(l => l[0] === lightMode); lightMode = LIGHTS[(ix + 1) % LIGHTS.length][0]; try { localStorage.setItem('e2w2d-light', lightMode); } catch (_) {} lightPaint(); }; }
  const pmPv = $('#pmPrev'), pmNx = $('#pmNext'); if (pmPv) pmPv.onclick = () => { if (window.E2Skip) E2Skip(-1); }; if (pmNx) pmNx.onclick = () => { if (window.E2Skip) E2Skip(1); };
  const ITEMS = {
    empanada: { icon: '\uD83E\uDD5F', img: 'empanada-item.webp', name: "Erm's Llama Empanada", desc: "From Ermalieh's Llama Empanada stand, the first business in E2. Dave's review: So good. 5 stars." },
    grapejuice: { icon: '\uD83C\uDF47', name: 'Grape Juice', desc: "Ice cold grape juice from the Corner Grocery. Press E at the grocery door and it is yours for \u20B10.25." },
    harsh3d: { icon: '\uD83E\uDDCA', name: "Harsh's 3D Asset", desc: "Harsh's 3D character asset, the model that walks the 3D island." },
    taco: { icon: '\uD83C\uDF2E', img: 'taco-item.webp', name: "Raj's Taco", desc: "Raj's famous taco from his truck by Main Street. Dave bought some and called them muy rico. Buy Raj's Taco in his Discord store and it lands right here in your inventory." },
    dirtbike: { icon: '\uD83C\uDFCD\uFE0F', img: 'dirtbike3d-item.webp', name: "Dave's Dirt Bike", desc: "Dave's orange dirt bike, straight out of the 3D world. Yes, it spins. No, you cannot ride it in 2D. Yet." },
    blockytaco: { icon: '\uD83C\uDF2E', img: 'blockytaco-item.webp', name: 'Crispy & Spicy Taco', desc: "The blocky taco from Raj's Blocky Store, crispy and spicy and built out of tiny cubes. Yes, it spins too." },
    haybale: { icon: '\uD83C\uDF3E', img: 'haybale-item.webp', name: 'Golden Hay Bale', desc: 'You mowed the whole E2 Farm field. Official farmer.' },
    hammer: { icon: '\uD83D\uDD28', img: 'hammer-item.webp', name: 'Builder Hammer', desc: 'The E2 builder hammer, stamped E2 on the handle. Dave and Harsh carry one: if it needs building, they can build it.' },
    sticker: { icon: '\uD83C\uDF1E', img: 'sticker-item.webp', name: 'Work Hard and Be Nice to People Sticker', desc: "Ermalieh's sticker, the E2 motto you can stick on anything. Work hard. Be nice to people. That is the whole strategy." },
    postertogether: { icon: '\uD83D\uDDBC\uFE0F', img: 'postertogether-item.webp', name: 'Together We Build Poster', desc: "Raj's poster: Sam, Mike, Dave and Raj high-fiving in the workshop under the words Together We Build. Dave bought it in Raj's Discord store." },
    posterharsh: { icon: '\uD83D\uDDBC\uFE0F', img: 'posterharsh-item.webp', name: "Harsh's Game Screenshot Poster", desc: "Harsh shot the game like a poster: a polished, poster-style screenshot from Harsh's 3D and games shop. Dave bought it on Tenerr." },
    sword: { icon: '\uD83D\uDDE1\uFE0F', name: 'Master Sword', desc: "The legendary Blade of Evil's Bane discovered in the Sky Castle. Forged with ancient wisdom and sacred power." },
    triforce: { icon: '\uD83D\uDD3A', name: 'Golden Triforce', desc: 'The sacred relic of the Sky Castle, embodying Power, Wisdom, and Courage.' },
    orangebook: { icon: '\u{1F4BB}', name: 'OrangeBook Pro', desc: '16-inch Liquid Citrus display with M4 Ultra chip. Sleek, powerful, and whisper quiet.' },
    orangephone: { icon: '\u{1F4F1}', name: 'OrangePhone 18 Pro', desc: 'Aerospace-grade titanium, Dynamic Slice, and citrus-powered A18 Pro Bionic processor.' },
    orangepad: { icon: '\u{1F4DF}', name: 'OrangePad Pro', desc: 'Ultra-thin Tandem OLED display with Orange Pencil Pro support. The ultimate digital canvas.' },
    orangepods: { icon: '\u{1F3A7}', name: 'OrangePods Max', desc: 'High-fidelity audio, Active Citrus Cancellation, and personalized spatial audio.' },
    orangewatch: { icon: '\u231A', name: 'OrangeWatch Ultra', desc: 'Rugged titanium case, precision dual-frequency GPS, and up to 72 hours of battery life.' }
  };
  /* The Welcome Coin (Dave, Nov 21 2026): a big gold coin on the rug in
     the E2 Welcoming Center. Walk over it and \u20B11 of real Tippy money
     lands in your wallet, once a day, paid by the E2 Treasury through
     the e2-game-pay worker + poller (the same pipe as tips). */
  const GPAY = 'https://e2-game-pay.dlaneycreative.workers.dev';
  let coinBusy = false, coinGuestTold = false;
  const coinDay = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Denver' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const coinClaimed = () => { try { return localStorage.getItem('e2w2d-welcomecoin') === coinDay(); } catch (e) { return false; } };
  function coinPos() { const r = room; if (!r || !r.coin) return null; const k = r.pw / r.ref[0]; return [r.coin[0] * k, r.coin[1] * k]; }
  const coinImg = new Image(); coinImg.src = 'coin.webp';
  const coin2Img = new Image(); coin2Img.src = 'coin2.webp';   // the Dec 2026 Peso master as a 4-frame spin strip (peso face, 3/4, edge, star back), sliced by lane-c/slice-critters.py; drawCoin cycles it ping-pong so the Welcome Coin spins
  function drawCoin(cx, cy) {
    const bob = Math.round(Math.sin(clock * 2.2) * 2), X = Math.round(cx) - cam.x, Y = Math.round(cy) - cam.y + bob;
    g.fillStyle = 'rgba(20,30,50,.25)'; g.beginPath(); g.ellipse(Math.round(cx) - cam.x, Math.round(cy) - cam.y + 10, 17, 4.5, 0, 0, 6.3); g.fill();
    if (coin2Img.complete && coin2Img.naturalWidth) { const seq = [0, 1, 2, 3, 2, 1], fr = seq[Math.floor(clock * 3) % 6]; g.drawImage(coin2Img, fr * 96, 0, 96, 96, X - 20, Y - 20, 40, 40); return; }
    if (coinImg.complete && coinImg.naturalWidth) { g.drawImage(coinImg, X - 20, Y - 20, 40, 40); return; }
    const gr = g.createRadialGradient(X - 5, Y - 6, 3, X, Y, 17); gr.addColorStop(0, '#fff3b0'); gr.addColorStop(.55, '#ffd23f'); gr.addColorStop(1, '#e8a020');
    g.fillStyle = gr; g.beginPath(); g.arc(X, Y, 16, 0, 6.3); g.fill();
    g.strokeStyle = '#a86e00'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, 15, 0, 6.3); g.stroke();
    g.strokeStyle = 'rgba(168,110,0,.65)'; g.lineWidth = 1; g.beginPath(); g.arc(X, Y, 11, 0, 6.3); g.stroke();
    g.fillStyle = '#a86e00'; g.font = 'bold 17px Georgia, serif'; g.textAlign = 'center'; g.fillText('\u20B1', X, Y + 6); g.textAlign = 'start';
    g.fillStyle = 'rgba(255,255,220,' + (0.35 + 0.4 * Math.sin(clock * 3.4)) + ')'; g.fillRect(X - 11, Y - 12, 3, 3);
  }
  function coinSfx() { tone(988, .07, 'square', .06); setTimeout(() => tone(1319, .45, 'square', .06), 70); }
  function coinCollect() {
    if (coinClaimed()) return;
    // Dave, Nov 22 2026: the coin ALWAYS collects, Mario style, with the
    // coin sound, signed in or not. The Tippy peso is wired up in the
    // background for signed-in players and never gates the coin again.
    try { localStorage.setItem('e2w2d-welcomecoin', coinDay()); } catch (e) {}
    boardDone('coin');
    if (window.E2WalletAdd) window.E2WalletAdd(1);   // the coin is 1 real peso: the game wallet (and the ATM) go up by exactly 1 (Dave, Nov 23 2026)
    coinSfx();
    const tok = auth && auth.tok;
    banner('\u{1FA99} Gold Coin collected!', tok ? '+\u20B11 to your Tippy wallet. Your wallet balance is also available in Discord!' : 'Log in with Discord and the coin also pays \u20B11 into your Tippy wallet.', 5200);
    if (!tok || coinBusy) return;
    coinBusy = true;
    fetch(GPAY + '/welcomecoin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: '{}' })
      .then(() => { coinBusy = false; }).catch(() => { coinBusy = false; });
  }
  /* The Secret Room chest (Dave, Dec 3 2026): one silver coin, a tenth
     of a peso, hides in the treasure chest in the secret room behind
     the Clubhouse. Press E at the chest, once a day, paid through the
     same e2-game-pay pipe as the Welcome Coin. */
  let chestBusy = false;
  const chestClaimed = () => { try { return localStorage.getItem('e2w2d-chestcoin') === coinDay(); } catch (e) { return false; } };
  function chestCollect() {
    try { localStorage.setItem('e2w2d-chestcoin', coinDay()); } catch (e) {}
    if (window.E2WalletAdd) window.E2WalletAdd(0.1);   // a silver coin is a tenth of a peso
    coinSfx();
    const tok = auth && auth.tok;
    banner('\u{1FA99} Silver Coin found!', tok ? '+\u20B10.1 to your Tippy wallet. Ten silver coins make a peso.' : 'A silver coin is worth a tenth of a peso. Log in with Discord and it also lands in your Tippy wallet.', 5200);
    if (!tok || chestBusy) return;
    chestBusy = true;
    fetch(GPAY + '/chestcoin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: '{}' })
      .then(() => { chestBusy = false; }).catch(() => { chestBusy = false; });
  }
  /* Silver Coins on Main Street (Dave, Dec 4 2026): six silver coins,
     a tenth of a peso each, lying on the sidewalk outside the Welcome
     Center, the Clubhouse, La Oficina, the Bank, the Arcade and the
     Coffee Shop. Walk over one to pick it up: it ALWAYS collects,
     Mario style, signed in or not, and for signed-in players the real
     tenth of a peso lands in their Tippy wallet through the same
     e2-game-pay pipe as the Welcome Coin and the chest coin. One per
     spot per day (America/Denver), server-guarded per spot. */
  const SILVER_SPOTS = [
    { id: 'welcome', x: 410, y: 1230 },
    { id: 'clubhouse', x: 1229, y: 1230 },
    { id: 'oficina', x: 1558, y: 1230 },
    { id: 'bank', x: 1767, y: 1230 },
    { id: 'arcade', x: 1955, y: 1230 },
    { id: 'coffee', x: 2207, y: 1230 }
  ];
  const silverClaimed = id => { try { return localStorage.getItem('e2w2d-silver-' + id) === coinDay(); } catch (e) { return false; } };
  let silverBusy = false;
  function silverCollect(sp) {
    try { localStorage.setItem('e2w2d-silver-' + sp.id, coinDay()); } catch (e) {}
    if (window.E2WalletAdd) window.E2WalletAdd(0.1);   // a silver coin is a tenth of a peso
    coinSfx();
    const tok = auth && auth.tok;
    banner('\u{1FA99} Silver Coin collected!', tok ? '+\u20B10.1 to your Tippy wallet. Ten silver coins make a peso.' : 'A silver coin is worth a tenth of a peso. Log in with Discord and it also lands in your Tippy wallet.', 5200);
    if (!tok || silverBusy) return;
    silverBusy = true;
    fetch(GPAY + '/silvercoin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ spot: sp.id }) })
      .then(() => { silverBusy = false; }).catch(() => { silverBusy = false; });
  }
  function silverTick() { if (room) return; for (const sp of SILVER_SPOTS) { if (silverClaimed(sp.id)) continue; if (Math.hypot(sp.x - P.x, sp.y - (P.y - 6)) < 34) silverCollect(sp); } }
  function drawSilverCoin(sp) {
    const X = Math.round(sp.x) - cam.x, Y = Math.round(sp.y) - cam.y + Math.round(Math.sin(clock * 2 + sp.x) * 2);
    g.fillStyle = 'rgba(20,30,50,.25)'; g.beginPath(); g.ellipse(X, Math.round(sp.y) - cam.y + 5, 10, 3, 0, 0, 6.3); g.fill();
    g.beginPath(); g.arc(X, Y - 6, 10, 0, 7); g.fillStyle = '#dfe5ec'; g.fill();
    g.strokeStyle = '#8a94a6'; g.lineWidth = 1.5; g.stroke();
    g.beginPath(); g.arc(X, Y - 6, 7, 0, 7); g.strokeStyle = '#b4bfcc'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#5a6a80'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText('\u20B1', X, Y - 2); g.textAlign = 'start';
  }
  function coinTick() { if (!room || room.id !== 'welcome' || coinClaimed()) return; const p = coinPos(); if (!p) return; if (Math.hypot(p[0] - P.x, p[1] - (P.y - 6)) < 34) coinCollect(); }

  /* The Mission Board (Dave, Nov 25 2026): Dave's board stands at the west
     end of the Welcome Center, by the coin. Five starter missions on the
     parchment strips: pick one to start it, finish it out in the world, and
     the board keeps score in localStorage. No pesos, just a first tour. */
  const BOARD_MISSIONS = [
    { id: 'coin', name: 'Grab the Welcome Coin', hint: 'The big gold coin floats right here in the Welcome Center, over on the left. Walk into it to collect it. It pays 1 peso, and a new one comes every day.' },
    { id: 'oficina', name: 'Visit La Oficina', hint: 'Head out of the Welcome Center and east along Main Street, past the Bank, and step into La Oficina. Mike takes real tasks there and Steve runs paid work at his desk. Come see what the team is doing.' },
    { id: 'monster', name: 'Drive a Monster Truck', hint: "Sam's blue monster truck waits at the Garage forecourt, at the west end of Second Street, keys in. Hop in and drive. The Garage hall next door is full of trucks too." },
    { id: 'train', name: 'Ride the E2 Express', hint: 'The island train loops past stations all over E2: E2 Express, Lakeside, Beach and Studio Halt. Stand by a station sign and hop on when the train rolls in.' },
    { id: 'plane', name: 'Fly the Plane', hint: 'The red plane sits on the grass east of town, past the Studio. Hop in, take off, and see the whole island from the sky.' }
  ];
  const EURO_MISSIONS = [
    { id: 'euro_train', name: 'Ride the Euro Express', hint: 'Wait beside a Euroville station sign for the train to stop, then board it.' },
    { id: 'euro_paris', name: 'Visit Paris', hint: 'Take the Euro Express or walk to Paris and stand by the Eiffel Tower.' },
    { id: 'euro_london', name: 'Explore Harbour Town', hint: 'Walk around London Harbour, visit Big Ben, and find the ferry quay.' },
    { id: 'euro_interior', name: 'Step inside a landmark', hint: 'Press E at an enterable landmark such as the Eiffel Tower, Big Ben, the Colosseum, or the Observatory.' },
    { id: 'euro_return', name: 'Sail back to E2', hint: 'Board the free ferry at London Harbour to return to E2 Island.' }
  ];
  const EURO_BOARD_IDS = new Set(EURO_MISSIONS.map(m => m.id));
  let boardState = (() => { try { return JSON.parse(localStorage.getItem('e2w2d-board') || '{}'); } catch (e) { return {}; } })();
  if (!boardState.done || typeof boardState.done !== 'object') boardState.done = {};
  const boardSave = () => { try { localStorage.setItem('e2w2d-board', JSON.stringify(boardState)); } catch (e) {} };
  let clawBusy = false;
  function playClaw() {
    if (clawBusy) return; clawBusy = true;
    const me = { id: S.id, name: C.CAST[S.id].name, face: null };
    say(me, 'The claw drops, wobbling over the teddy bears...');
    tone(520, .08, 'square', .05, -120); setTimeout(() => tone(390, .09, 'square', .05, -100), 170);
    setTimeout(() => {
      clawBusy = false;
      if (Math.random() < 0.34) {
        let n = 1; try { n = (parseInt(localStorage.getItem('e2w2d-plushies') || '0', 10) || 0) + 1; localStorage.setItem('e2w2d-plushies', '' + n); } catch (e) {}
        say(me, 'It caught a teddy bear! The prize chute clunks... the plushie is yours! Plushies won: ' + n);
        tone(660, .1, 'square', .06); setTimeout(() => tone(880, .15, 'square', .06), 115);
      } else {
        say(me, ['So close! The claw grips a bear, wobbles... and drops it.', 'The claw grabs a bear by the ear... it slips out!', 'It lifts a plushie halfway up... then lets go. Classic claw.'][((Math.random() * 3) | 0)]);
        tone(300, .1, 'square', .05, -60);
      }
    }, 950);
  }
  const boardImg = new Image(); boardImg.src = 'mission-board.webp';
  function drawBoard() { if (!room || !boardImg.complete || !boardImg.naturalWidth) return; const k = room.pw / room.ref[0], w = 250 * k, h = w * boardImg.naturalHeight / boardImg.naturalWidth, X = Math.round(124 * k - w / 2) - cam.x, Y = Math.round(774 * k - h) - cam.y; g.fillStyle = 'rgba(20,30,50,.25)'; g.fillRect(X + 8, Math.round(774 * k) - cam.y - 3, w - 16, 5); g.imageSmoothingEnabled = true; g.drawImage(boardImg, X, Y, w, h); g.imageSmoothingEnabled = false; }
  function boardMissions() { return window.E2Euro && E2Euro.inEuro(P.x, P.y) ? EURO_MISSIONS : BOARD_MISSIONS; }
  function boardDone(id) { if (boardState.done[id]) return; boardState.done[id] = 1; if (boardState.active === id) boardState.active = null; boardSave(); const all = BOARD_MISSIONS.concat(EURO_MISSIONS), m = all.find(q => q.id === id), list = EURO_BOARD_IDS.has(id) ? EURO_MISSIONS : BOARD_MISSIONS, left = list.filter(q => !boardState.done[q.id]).length; sfx.found(); banner('Mission complete: ' + (m ? m.name : id), left ? left + (list === EURO_MISSIONS ? ' Euroville tour steps left' : ' E2 missions left') : (list === EURO_MISSIONS ? 'You know the continent now!' : 'You know the island now!'), 3400); if (!elMis.hidden) renderBoard(); }
  function openBoard() { renderBoard(); elMis.hidden = false; keys.clear(); if (elPrompt) elPrompt.hidden = true; }
  function closeBoard() { elMis.hidden = true; if (elPrompt) elPrompt.hidden = false; }
  function renderBoard() {
    const missions = boardMissions();
    elMis.dataset.region = missions === EURO_MISSIONS ? 'euroville' : 'e2';
    let doneN = 0;
    for (const m of BOARD_MISSIONS.concat(EURO_MISSIONS)) {
      const row = elMis.querySelector('[data-m="' + m.id + '"]'); if (!row) continue;
      row.hidden = !missions.includes(m);
      if (!missions.includes(m)) continue;
      const btn = row.querySelector('.misBtn'); row.querySelector('.misName').textContent = m.name;
      if (boardState.done[m.id]) { doneN++; btn.textContent = '✓ Done'; btn.className = 'misBtn done'; row.classList.add('isDone'); }
      else if (boardState.active === m.id) { btn.textContent = 'Active'; btn.className = 'misBtn active'; row.classList.remove('isDone'); }
      else { btn.textContent = 'Start'; btn.className = 'misBtn'; row.classList.remove('isDone'); }
    }
    const act = missions.find(q => q.id === boardState.active && !boardState.done[q.id]);
    $('#misHint').textContent = doneN === missions.length ? (missions === EURO_MISSIONS ? 'Euroville tour complete. You know the continent now!' : 'All five missions done. You know the island now, explorer!') : act ? act.hint : (missions === EURO_MISSIONS ? 'Choose a Euroville tour step. Done so far: ' + doneN + ' of ' + missions.length + '.' : 'Pick a mission to start it. Finish all five and you will know the island. Done so far: ' + doneN + ' of 5.');
  }
  elMis.querySelectorAll('.misRow').forEach(row => row.addEventListener('click', () => { const id = row.getAttribute('data-m'); if (!boardState.done[id]) { boardState.active = id; boardSave(); tone(660, .07, 'square', .04); } renderBoard(); }));
  $('#misX').addEventListener('click', closeBoard);
  elMis.addEventListener('pointerdown', e => { if (e.target === elMis) closeBoard(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !elMis.hidden) closeBoard(); });
  function grantItem(id) {
    if (!ITEMS[id]) return false;
    const inv = myInv();
    if (inv.includes(id)) return false;
    inv.push(id);
    try { localStorage.setItem(invKey(), JSON.stringify(inv)); } catch (e) {}
    syncInv();
    achCheck();
    if (!$('#profilePop').hidden) { renderInv(); renderAch(); }
    return true;
  }
  try { const buy = new URLSearchParams(location.search).get('buy'); if (buy && ITEMS[buy]) grantItem(buy); } catch (e) {}
  // Builder hammer: granted in start(), only to the verified owner (auth lockdown, Nov 20 2026).
  function invKey() { return 'e2w2d-inventory-' + (S.id || 'dave'); }
  /* Inventory lives in memory (review item 14): localStorage is read once
     per character and written only when the contents actually change.
     grantItem and pullInv write through the same cached array. */
  let invCache = null, invCacheId = null;
  function myInv() {
    const id = S.id || 'dave';
    if (invCache && invCacheId === id) return invCache;
    let v = null;
    try { const p = JSON.parse(localStorage.getItem(invKey()) || 'null'); if (Array.isArray(p)) v = p; } catch (e) {}
    if (!v && id === 'dave') { try { const old = JSON.parse(localStorage.getItem('e2w2d-inventory') || 'null'); if (Array.isArray(old)) v = old; } catch (e) {} }
    if (!v) v = [];
    let nick = ''; try { nick = (localStorage.getItem('e2w2d-nick') || '').toLowerCase(); } catch (e) {}
    if ((id === 'harsh' || id === 'dave' || nick.includes('subhadeep')) && !v.includes('haybale')) { v.push('haybale'); try { localStorage.setItem(invKey(), JSON.stringify(v)); } catch (e) {} }
    invCache = v; invCacheId = id;
    return v;
  }
  /* Inventory sync to LlamaChat (Dave, Nov 21 2026): the profile
     Inventory tab reads from the LlamaChat API, so a signed-in
     player playing as THEMSELVES pushes their item ids there on
     start and on every new item. The token is the same e2-auth
     session token this game already holds; the API resolves it to
     the player's own LlamaChat profile. Fire and forget: the game
     never waits on it and localStorage stays the in-game truth. */
  let invMerged = false;
  async function pullInv() {
    if (!auth || !auth.tok || auth.charId !== S.id) return;
    try {
      const r = await fetch('https://llamachat.lol/api/v2/profiles/' + encodeURIComponent(auth.charId) + '/inventory');
      const d = await r.json().catch(() => null);
      if (d && Array.isArray(d.items)) {
        const mine = myInv();
        let grew = false;
        for (const it of d.items) if (ITEMS[it] && !mine.includes(it)) { mine.push(it); grew = true; }
        if (grew) { try { localStorage.setItem(invKey(), JSON.stringify(mine)); } catch (e) {} }
        if (mine.includes('empanada') && !S.foodie) { S.foodie = true; save(); }
      }
    } catch (e) {}
    invMerged = true;
    syncInv();
  }
  function syncInv() {
    if (!auth || !auth.tok || auth.charId !== S.id || !invMerged) return;
    try {
      fetch('https://llamachat.lol/api/v2/game/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + auth.tok },
        body: JSON.stringify({ items: myInv() })
      }).catch(() => {});
    } catch (e) {}
  }
  function talkedList() { try { const v = JSON.parse(localStorage.getItem('e2w2d-talked-' + (S.id || 'dave')) || '[]'); if (Array.isArray(v)) return v; } catch (e) {} return []; }
  function noteTalked(id) { if (!id) return; const v = talkedList(); if (!v.includes(id)) { v.push(id); try { localStorage.setItem('e2w2d-talked-' + (S.id || 'dave'), JSON.stringify(v)); } catch (e) {} achCheck(); } }
  const ACH = [
    { id: 'foodie', icon: '\uD83C\uDF2E', name: 'Foodie', desc: 'Bought from a food truck', got: () => !!S.foodie || myInv().includes('taco') },
    { id: 'farmhelper', icon: '\uD83C\uDF3E', name: 'Farm Helper', desc: 'Mowed the field', got: () => myInv().includes('haybale') },
    { id: 'friendly', icon: '\uD83D\uDC4B', name: 'Friendly to NPCs', desc: 'Talk to 4 different islanders', got: () => talkedList().length >= 4 },
    { id: 'skyhello', icon: '\u2601\uFE0F', name: 'Sky Hello', desc: 'Talked to 4 people on the island', got: () => !!(S.skyOpen || (S.skyTalk && S.skyTalk.length >= 4)) }
  ];
  function achSeen() { try { const v = JSON.parse(localStorage.getItem('e2w2d-ach') || 'null'); if (Array.isArray(v)) return v; } catch (e) {} return null; }
  function achCheck() {
    let seen = achSeen(); if (!seen) seen = [];
    for (const a of ACH) if (a.got() && !seen.includes(a.id)) { seen.push(a.id); setTimeout(() => banner('Achievement unlocked: ' + a.name, a.desc, 3000), 3900); }
    try { localStorage.setItem('e2w2d-ach', JSON.stringify(seen)); } catch (e) {}
  }
  function renderAch() {
    const el = $('#achList'); if (!el) return;
    if (!achSeen()) { try { localStorage.setItem('e2w2d-ach', JSON.stringify(ACH.filter(a => a.got()).map(a => a.id))); } catch (e) {} }
    el.innerHTML = '';
    for (const a of ACH) {
      const d = document.createElement('div'); const has = a.got(); d.className = 'ach' + (has ? ' got' : '');
      const ic = document.createElement('span'); ic.className = 'ach-ic'; ic.textContent = a.icon;
      const tx = document.createElement('div'); tx.className = 'ach-tx';
      const b = document.createElement('b'); b.textContent = a.name;
      const sp = document.createElement('span'); sp.textContent = a.desc;
      tx.appendChild(b); tx.appendChild(sp);
      const st = document.createElement('span'); st.className = 'ach-st'; st.textContent = has ? '\u2605 Unlocked' : 'Locked';
      d.appendChild(ic); d.appendChild(tx); d.appendChild(st);
      el.appendChild(d);
    }
  }
  function renderInv() {
    const inv = myInv(); const grid = $('#invGrid'); grid.innerHTML = '';
    for (let i = 0; i < 6; i++) {
      const d = document.createElement('div'); const id = inv[i];
      if (id && ITEMS[id]) {
        d.className = ITEMS[id].img ? 'inv-it bleed' : 'inv-it';
        let ic;
        if (ITEMS[id].img) { ic = document.createElement('img'); ic.className = 'inv-img'; ic.src = ITEMS[id].img + '?v=3'; ic.alt = ITEMS[id].name; ic.onerror = () => { const sp = document.createElement('span'); sp.className = 'inv-ic'; sp.textContent = ITEMS[id].icon; d.classList.remove('bleed'); ic.replaceWith(sp); }; }
        else { ic = document.createElement('span'); ic.className = 'inv-ic'; ic.textContent = ITEMS[id].icon; }
        const nm2 = document.createElement('span'); nm2.className = 'inv-nm'; nm2.textContent = ITEMS[id].name;
        d.appendChild(ic); d.appendChild(nm2);
        d.onclick = () => { $('#invDesc').textContent = ITEMS[id].desc; };
      } else { d.className = 'inv-it empty'; }
      grid.appendChild(d);
    }
    const pc = $('#pfCount'); if (pc) pc.textContent = inv.filter(x => x && ITEMS[x]).length + (inv.filter(x => x && ITEMS[x]).length === 1 ? ' item' : ' items');
  }
  function openProfile() {
    pmToggle(false); pmRender();
    $('#pfStats').textContent = S.found.length + ' places found \u00B7 ' + S.met.length + ' people met';
    renderInv(); renderAch();
    $('#invDesc').textContent = 'Tap an item to see what it is.';
    $('#profilePop').hidden = false;
    keys.clear();
  }
  function closeProfile() { $('#profilePop').hidden = true; }
  $('#profileX').onclick = closeProfile;
  $('#profilePop').addEventListener('pointerdown', e => { if (e.target.id === 'profilePop') closeProfile(); });

  /* ---------- title and character pick ---------- */
  let titleSel = null; // the card highlighted on the title screen; Enter world (or a second click on the card) starts as them (Dave, Nov 30 2026: his new title painting shows select-then-enter)
  function title() {
    const t = $('#title'), row = $('#pick'); t.hidden = false; row.innerHTML = ''; document.body.classList.add('titleOn');
    titleSel = TITLE.includes(S.id) ? S.id : TITLE[0];
    const more = $('#pickMore'), mb = $('#moreBtn'); if (more) { more.innerHTML = ''; more.hidden = true; } if (mb) { mb.classList.remove('open'); mb.hidden = true; } /* Dave, Nov 30 2026: no More characters dropdown; every main card sits in the one row */
    TITLE.forEach((id, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'who' + (i < 3 ? ' star' : '') + (id === S.id ? ' last' : ''); const c = document.createElement('canvas'), cg = c.getContext('2d'); c.width = 144; c.height = 200; b.append(c); const s = document.createElement('span'); s.textContent = C.CAST[id].name; b.append(s);
      if (auth && auth.charId === id) { const lt = document.createElement('span'); lt.className = 'locktag'; lt.textContent = 'You'; b.append(lt); b.classList.add('mine'); }
      let f = 0; const tick = () => { if (t.hidden) return; cg.clearRect(0, 0, 144, 200); if (atlas) pose(cg, id, 0, (f / 10 | 0) % 4, 72, 196, 1, true); f++; requestAnimationFrame(tick); }; tick();
      b.dataset.cid = id; if (id === titleSel) b.classList.add('sel'); const sm = document.createElement('span'); sm.className = 'selmark'; sm.textContent = '\u2713'; b.append(sm);
      b.onclick = () => { if (id === titleSel) { start(id); return; } titleSel = id; t.querySelectorAll('.who').forEach(el => el.classList.toggle('sel', el.dataset.cid === id)); };
      b.ondblclick = () => start(id);
      row.append(b);
    });
  }
  function start(id) {
    if (charLocked(id)) { pickChar(id); return; }
    if (S.id !== id) { S.id = id; }
    if (window.E2Clothes && E2Clothes.resetLook) E2Clothes.resetLook();   // Dave, Nov 30 2026: starting a character always starts in their default outfit; the wardrobe is for dressing up after
    if ((id === 'dave' || id === 'harsh') && auth && auth.charId === id) grantItem('hammer');
    pullInv();
    t0(); $('#title').hidden = true; document.body.classList.remove('titleOn'); room = null; P.car = null; P.ride = null; P.train = false; closePiano(); closeHub(); closeDesign(); closePong(); closeTippy(); closeAtm(); closeHiring(); closePartner(); closeDesk(); closeProfile(); spawnCast(); meeting = false; syncMeetBtn();
    const p = freeSpot(S.x, S.y, 5, 3, 0) || W.START; P.x = p[0]; P.y = p[1]; P.dir = (S.x === W.START[0] && S.y === W.START[1]) ? 2 : 0; // a fresh spawn at the dock faces east, down Main Street (Dave, Nov 21 2026); returning players resume where they left off, facing as before
    lastPlace = ''; hud(); playing = true; setSound(S.sound); save();
    const at0 = new URLSearchParams(location.search).get('at');
    const EURO_AT = { euroville: 1, paris: 1, rome: 1, london: 1, venice: 1, alps: 1, berlin: 1, barcelona: 1, pisa: 1, dutch: 1, windmills: 1, station: 1, geneva: 1, observatory: 1, greek: 1, eurolight: 1, beaches: 1, castle: 1, sagrada: 1, blackforest: 1, village: 1, tuscany: 1, provence: 1, bridge: 1, 'ferry-e2': 1, 'ferry-euro': 1, harbor: 1, harbour: 1 };
    if (at0 && window.E2Euro && (EURO_AT[at0] || Object.hasOwn(E2Euro.Z, at0))) E2Euro.goto(at0);
    else if (at0 === 'ski' && window.E2Euro) { E2Euro.goto('ski'); setTimeout(() => { if (window.E2Ski) E2Ski.open(); }, 200); }
    if (at0 === 'ralphdesk') {
      const office = doors.find(d => d.b.enter === 'oficina');
      if (office) { enterRoom(office); P.x = 554; P.y = 460; }
    }
    if (at0 === 'irish' || at0 === 'ralph') {
      const hall = doors.find(d => d.b.enter === 'chateau');
      const door = W.ROOMS.chateau.doors.find(([,id]) => id === at0);
      if (hall && door) { enterRoom(hall); enterDoor(door[0], door[1]); }
    }
    const INTERIOR_AT = { 'eiffel-in': 'eiffel', 'eiffel-top': 'eiffel-top', 'colosseum-in': 'colosseum', 'bigben-in': 'bigben', 'sagrada-in': 'sagradain', 'pantheon-in': 'pantheon', 'pisa-in': 'pisain', 'observatory-in': 'euroobs', 'castle-in': 'eurocastle', 'e2-lookout': 'e2lookout', 'e2lookout': 'e2lookout' };
    if (at0 && INTERIOR_AT[at0] && W.ROOMS[INTERIOR_AT[at0]]) { const rid = INTERIOR_AT[at0]; const entry = doors.find(d => d.b.enter === (rid === 'eiffel-top' ? 'eiffel' : rid)); const sp2 = entry ? [entry.x, entry.y + 12] : null; if (sp2) { P.x = sp2[0]; P.y = sp2[1]; } enterDoor(P.x, rid); }
    if (!S.found.length && !S.met.length) setTimeout(() => banner('Explore the whole island', 'Welcome to E2 World 2D', 3600), 500);
  }
  let last = 0; const t0 = () => { last = performance.now(); };

  /* ---------- boot ---------- */
  let lastResizeKey = '';
  function resize() {
    const dpr = Math.min(3, window.devicePixelRatio || 1), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr); Z = Math.min(6, Math.max(1, Math.round(Math.min(w / 400, h / 236) * zoomF))); if (w / Z < 250) Z = Math.max(1, Z - 1);
    const key = w + 'x' + h + 'x' + Z;
    if (key === lastResizeKey) return;   // pinch zoom calls this per touch event: only realloc when the size really changed (review item 15)
    lastResizeKey = key;
    cv.width = w; cv.height = h; VW = Math.ceil(w / Z); VH = Math.ceil(h / Z);
  }
  let pinchResizeQueued = false;
  function queuePinchResize() { if (pinchResizeQueued) return; pinchResizeQueued = true; requestAnimationFrame(() => { pinchResizeQueued = false; resize(); }); }
  addEventListener('resize', resize); resize();
  function frame(now) { requestAnimationFrame(frame); if (!playing || !M) return; if (window.__e2vrSession) { last = now; return; } const dt = Math.min(.05, (now - last) / 1000); last = now; update(dt); draw(); }
  let saveT = setInterval(() => { if (playing && !room && !P.car && !P.train) { S.x = Math.round(P.x); S.y = Math.round(P.y); save(); } }, 4000);
  authBoot();
  /* Canvas layout (Dave, Nov 24 2026): buildings Dave moves or resizes on the E2 canvas and pushes
     go live in the game on the next load, no deploy in between. The canvas worker merges every push
     into a persistent layout (live coords keyed by building id, with the canvas sprite when the
     building has one); apply it to W.BUILDINGS before setup() builds solids, doors and sprites from
     them, and shift the building's PLACES point by the same delta so its map label stays glued.
     A slow or dead endpoint never blocks the game: after 1.5s it just uses the baked world.js values. */
  const layoutWait = Promise.race([fetch('https://e2.life/api/canvas/layout?room=e2', { cache: 'no-store' }).then(r => r.json()).catch(() => null), new Promise(res => setTimeout(() => res(null), 1500))]);
  function applyLayout(l) {
    if (!l) return;
    for (const id in l) {
      const b = W.BUILDINGS.find(q => q.id === id), o = l[id];
      if (!b || !o || typeof o.x !== 'number') continue;
      const dx = o.x - b.x, dy = o.y - b.y;
      b.x = o.x; b.y = o.y; b.w = o.w; b.h = o.h;
      if (o.img) b.img = o.img;
      const pl = W.PLACES.find(q => q[0] === id);
      if (pl) { pl[2] += dx; pl[3] += dy; }
    }
  }
  (window.E2MAP ? Promise.resolve(window.E2MAP) : fetch('map.json').then(r => r.json())).then(map => layoutWait.then(layout => {
    applyLayout(layout); setup(map); const im = new Image(); im.onload = () => {
      const rp = new Image(), finish = loaded => {
        const sheet = document.createElement('canvas'), cg = sheet.getContext('2d'); sheet.width = im.naturalWidth; sheet.height = im.naturalHeight + 196;
        cg.drawImage(im, 0, 0);
        cg.imageSmoothingEnabled = false;
        if (loaded) {
          const centers = [422, 862, 1303, 1750];
          for (let col = 0; col < 4; col++) cg.drawImage(rp, centers[col] - 250, 40, 500, 640, col * 144, im.naturalHeight + 16, 144, 180);
        }
        else { const fallback = C.sheet('ralph'); [0, 1, 3, 2].forEach((dir, col) => cg.drawImage(fallback, 0, dir * 32, 24, 32, col * 144, im.naturalHeight, 144, 196)); }
        atlas = sheet; window.E2Atlas = sheet; frames.clear(); if (S.id) hud();
      };
      rp.onload = () => finish(true); rp.onerror = () => finish(false); rp.src = 'ralph-sprites.png?v=2';
    }; im.src = window.E2CAST || 'cast.webp?v=9'; $('#loading').hidden = true; const playId = (new URLSearchParams(location.search).get('play') || '').toLowerCase(); const goPlay = () => { if (playId && C.CAST[playId]) start(playId); else title(); }; if (playId && C.CAST[playId] && new URLSearchParams(location.search).get('def') === '1') { const w0 = Date.now(); const wIv = setInterval(() => { if (!authPending) { clearInterval(wIv); if (auth && auth.charId && C.CAST[auth.charId] && auth.charId !== playId) defStartAs(auth.charId); else goPlay(); } else if (Date.now() - w0 > 3000) { clearInterval(wIv); defPending = true; goPlay(); } }, 100); } else goPlay(); requestAnimationFrame(frame); /* ?play=<id> links (Dave, Dec 1 2026): a guest taps one link and spawns as that character, no picker */
    window.E2Game = { boardDone, grantItem, P, S, cam, cars, clearFrames: () => frames.clear(), npcs: () => npcs, face: id => face(id), drawHead, critterFace: k => critterFace(k), start, act: () => { actQ = true; }, go: (x, y) => { P.x = x; P.y = y; }, enter: id => enterRoom(doors.find(d => d.b.enter === id)), enterDoor: (x, id) => enterDoor(x, id), enterSky, leaveRoom, solid, room: () => room, rects: () => rects, spots: () => spots, TR, teleport, toggleMap, note, piano: () => piano, step: (dt) => { update(dt); draw(); }, view: () => { const [vvw, vvh, vz] = viewDims(); return { z: vz, vw: vvw, vh: vvh }; }, skyOpen, skyCount, noteSkyTalk, setSkyNight: on => { skyNightOn = !!on; }, banner, openLookout, closeLookout, openDeskPage: (t, u) => openDesk(t, u), openHub, openBoard, callMeeting: () => { if (!meeting) startMeeting(); }, runMeetingCast: () => openMeetCast(), closeMeetingCast: () => closeMeetCast(), endMeetingCall: () => { if (meeting) endMeeting(false); }, boardState: () => boardState, seatAt, cigSeatAt, ferrySeatAt, rideSeats, squishAt, treeAt: (x, y) => flattenTrees(x, y, 38), carAt: (x, y) => flattenCarsAt(x, y, 34), enterSkyRide, enterQuarters, engineOn: () => !!eng, inv: () => myInv(), freeSpot: (x, y) => freeSpot(x, y, 5, 3, 0, null, 120), doorRooms: () => [...new Set(doors.filter(d => d.b && d.b.enter).map(d => d.b.enter))], worldSize: () => [WW, WH] };
  })).catch(e => { $('#loading').textContent = 'The island did not load. Refresh to try again.'; console.error(e); });
})();

