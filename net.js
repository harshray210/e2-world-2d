'use strict';
if (!CanvasRenderingContext2D.prototype.roundRect) { CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); return this; }; }
/* E2 World 2D, net layer: multiplayer, island chat and Tippy, added on top of
   Claude's 2D game without changing how the game itself plays.
   It speaks the main (3D) game's exact language: MQTT presence on
   e2world/v1/main/p/<id> over the same three public brokers, same payload
   fields (c, x, y, r, s, nm, say, tp, w), so 2D and 3D players share one
   island and see each other. Coordinates convert between this game's world
   pixels (art px x 2) and the main game's units (art px x 0.875):
   U = worldPx * 0.4375. game.js calls E2Net.collect(list, drawChar, g, cam)
   once per frame so remote players render with the game's own sprites,
   sorted into the world like everyone else. */
(function () {
  const $ = s => document.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const clean = t => String(t || '').replace(/[\u0000-\u001f\u007f-\u009f<>]/g, '').trim().slice(0, 16);
  const cleanMsg = t => String(t || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, 80);
  const NAMES = { dave: 'Dave', harsh: 'Harsh', sam: 'Sam', sally: 'Sally', dinesh: 'Dinesh', chadwick: 'Chadwick', marty: 'Marty', jen: 'Jen', jah: 'Jah', ray: 'Ray', mike: 'Mike', henri: 'Henri', glove: 'Glove', jishal: 'Jishal' };
  // The cast of record is chars.js (E2Chars.CAST). This table drifted once:
  // it was missing raj, erm, haddie and 9 more, so anyone playing one of
  // those characters published and rendered as 'dave' (Ralph picked Raj and
  // showed up as Dave, Dec 3 2026). Always derive from chars.js when it is
  // there; the literal above is only a fallback.
  if (window.E2Chars && E2Chars.CAST) for (const id of Object.keys(E2Chars.CAST)) if (!NAMES[id]) NAMES[id] = (E2Chars.CAST[id] && E2Chars.CAST[id].name) || id;
  const CAST = Object.keys(NAMES);
  const U2PX = 1 / 0.4375, PX2U = 0.4375;
  const DIR_YAW = [Math.PI, -Math.PI / 2, Math.PI / 2, 0];   // dir 0 down, 1 left, 2 right, 3 up -> main-game yaw
  const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const TOPIC = 'e2world/v1/main/p/';
  const Q = new URLSearchParams(location.search);

  /* ---------------- styles + DOM (chat button, panel, toast, touch chat) ---------------- */
  const st = document.createElement('style');
  st.textContent = `
  #bChatNet{position:relative;font-size:19px;line-height:1}
  #bChatNet .bdg{position:absolute;top:-4px;right:-4px;min-width:17px;height:17px;border-radius:999px;background:#e0302f;color:#fff;font:800 10.5px ui-rounded,system-ui,sans-serif;display:none;place-items:center;padding:0 4px}
  #bChatNet .bdg.on{display:grid}
  #netToast{position:fixed;top:60px;left:50%;transform:translateX(-50%) translateY(-8px);z-index:40;background:rgba(248,250,248,.94);border:1px solid rgba(255,255,255,.65);color:#23262b;box-shadow:0 10px 30px rgba(23,43,28,.3);font:600 14.5px ui-rounded,system-ui,sans-serif;padding:9px 16px;border-radius:999px;opacity:0;pointer-events:none;transition:opacity .25s,transform .25s;max-width:min(560px,92vw);text-align:center}
  #netToast.show{opacity:1;transform:translateX(-50%) translateY(0)}
  #chatPanelNet{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(96px + env(safe-area-inset-bottom,0px));width:min(700px,calc(100vw - 16px));max-height:min(640px,80vh);z-index:39;background:rgba(248,250,248,.9);border:1px solid rgba(255,255,255,.65);border-radius:26px;display:none;flex-direction:column;overflow:hidden;backdrop-filter:blur(18px) saturate(1.35);box-shadow:0 18px 50px rgba(23,43,28,.35);font-family:ui-rounded,system-ui,sans-serif;color:#23262b}
  #chatPanelNet.open{display:flex}
  #chatPanelNet header{display:flex;align-items:center;justify-content:space-between;padding:12px 18px 6px}
  #chatPanelNet header b{font-size:20px;color:#20242a}
  
  #chatPanelNet header button{background:rgba(255,255,255,.65);border:1px solid rgba(30,40,30,.06);color:#2b2f36;font-size:15px;cursor:pointer;width:34px;height:34px;border-radius:50%;box-shadow:0 2px 6px rgba(23,43,28,.12);padding:0}
  #chatLogNet{flex:0 1 auto;overflow-y:auto;padding:12px 18px;display:flex;flex-direction:column;gap:12px;min-height:0;max-height:58vh}
  #chatLogNet, #chatLogNet *, #chatInNet{user-select:text;-webkit-user-select:text} /* desktop copy/paste in E2 Chat (Dave, Dec 5 2026) */
  #chatLogNet:empty{display:none}
  #chatLogNet .cm{max-width:94%;display:flex;gap:9px;align-items:flex-start;align-self:flex-start;font-size:17px;line-height:1.45;overflow-wrap:anywhere}
  #chatLogNet .cmAva{width:34px;height:34px;border-radius:50%;flex:none;background:#bfe0f2;object-fit:cover}
  #chatLogNet .cmBody{background:rgba(255,255,255,.94);border:1px solid rgba(30,40,30,.04);border-radius:16px;padding:8px 13px;box-shadow:0 1px 3px rgba(23,43,28,.08);min-width:0}
  #chatLogNet .cm .who{display:block;width:auto;padding:0;border:none;border-radius:0;background:none;box-shadow:none;cursor:default;transform:none;font-size:12.5px;font-weight:800;color:#3c434a;margin-bottom:1px}
  #chatLogNet .cm .who .tm{color:#9aa0a6;font-weight:600}
  #chatLogNet .cm.me{align-self:flex-start}
  
  #chatLogNet .cm.sys{display:block;align-self:center;background:none;color:#8a9199;font-size:12.5px;text-align:center;padding:2px 6px}
  #chatNewNet{margin:7px auto 1px;padding:5px 14px;border:none;border-radius:999px;background:#2e7cf6;color:#fff;font:800 13px ui-rounded,system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.35)}
  #chatNewNet[hidden]{display:none}
  #chatFormNet{display:flex;gap:8px;margin:10px 12px 12px;padding:0;background:none;align-items:center}
  #chatInNet{flex:1;background:#fff;border:1px solid rgba(30,40,30,.07);border-radius:999px;color:#23262b;padding:14px 20px;font:inherit;font-size:17.5px;min-width:0;outline:none;box-shadow:0 1px 3px rgba(23,43,28,.07)}
  #chatInNet::placeholder{color:#9aa0a6}
  #chatFormNet button{background:#2e7cf6;border:none;color:#fff;border-radius:50%;width:46px;height:46px;flex:none;display:grid;place-items:center;cursor:pointer;box-shadow:0 4px 12px rgba(46,124,246,.4);padding:0}
  #chatFormNet button svg{width:20px;height:20px;display:block}
  #bChatNet svg{width:25px;height:25px;display:block}
  #bPeopleNet{position:relative}
  #bPeopleNet svg{width:22px;height:22px;display:block}
  #bPeopleNet b{position:absolute;right:-6px;top:-6px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#f6c945;color:#231a02;font:700 12px/17px ui-rounded,system-ui,sans-serif;text-align:center;border:2px solid #10182c;box-sizing:border-box}
  #peoplePanelNet{position:fixed;top:64px;right:10px;width:min(300px,calc(100vw - 20px));z-index:39;background:rgba(248,250,248,.9);border:1px solid rgba(255,255,255,.65);border-radius:22px;display:none;flex-direction:column;overflow:visible;backdrop-filter:blur(18px) saturate(1.35);box-shadow:0 18px 50px rgba(23,43,28,.35);font-family:ui-rounded,system-ui,sans-serif;color:#23262b}
  #peoplePanelNet::before{content:'';position:absolute;top:-7px;left:var(--nubx,270px);width:14px;height:14px;background:rgba(248,250,248,.98);border-left:1px solid rgba(255,255,255,.65);border-top:1px solid rgba(255,255,255,.65);border-radius:4px 0 0 0;transform:translateX(-50%) rotate(45deg)}
  #peoplePanelNet.open{display:flex}
  #peoplePanelNet header{display:flex;align-items:center;justify-content:space-between;padding:12px 16px 8px}
  #peoplePanelNet header b{font-size:15.5px;color:#20242a}
  #peoplePanelNet header button{background:rgba(255,255,255,.65);border:1px solid rgba(30,40,30,.06);color:#2b2f36;font-size:15px;cursor:pointer;width:34px;height:34px;border-radius:50%;box-shadow:0 2px 6px rgba(23,43,28,.12);padding:0}
  #peopleListNet{padding:8px 10px;display:flex;flex-direction:column;gap:5px;max-height:46vh;overflow-y:auto}
  #peopleListNet .pr{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 12px;border-radius:13px;background:rgba(255,255,255,.62);border:1px solid rgba(30,40,30,.05);font-size:14px}
  #peopleListNet .pr img.pfA{width:30px;height:30px;border-radius:50%;object-fit:cover;background:#bfe0f2;flex:none}
  #peopleListNet .pr .pn{flex:1;text-align:left}
  #peopleListNet .pr.me{background:rgba(46,124,246,.16)}
  #peopleListNet .pr .pw{color:#8a9199;font-size:12px;text-align:right}
  
  #peopleListNet .pr.go{cursor:pointer}
  #peopleListNet .pr.go:hover{background:rgba(255,255,255,.9)}
  #peopleListNet .pr .pg{color:#2E7CF6;background:rgba(46,124,246,.12);font-size:12.5px;font-weight:800;white-space:nowrap;padding:6px 12px;border-radius:999px}
  #peopleHintNet{padding:2px 16px 8px;color:#8a9199;font-size:11.5px}`;
  document.head.append(st);

  const CHAT_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.4c4.9 0 8.6 3.2 8.6 7.2s-3.7 7.2-8.6 7.2c-1 0-1.9-.1-2.8-.4C8 18.9 5.8 20.2 4.2 20.5c.9-1.3 1.5-2.7 1.6-4.1C4.3 15 3.4 12.9 3.4 10.6c0-4 3.7-7.2 8.6-7.2z"/></svg>';
  const PEOPLE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 13.6c2.9.1 5 2 5 4.9"/></svg>';
  const hudR = $('#hudR');
  const chatBtn = document.createElement('button');
  chatBtn.id = 'bChatNet'; chatBtn.className = 'ib pill'; chatBtn.type = 'button';
  chatBtn.setAttribute('aria-label', 'Chat'); chatBtn.title = 'E2 Chat (T)';
  chatBtn.innerHTML = CHAT_SVG + '<span class="bdg" id="chatBdgNet">0</span>';
  if (hudR) hudR.insertBefore(chatBtn, hudR.firstChild);
  const peopleBtn = document.createElement('button');
  peopleBtn.id = 'bPeopleNet'; peopleBtn.className = 'ib pill'; peopleBtn.type = 'button';
  peopleBtn.setAttribute('aria-label', "Who's playing"); peopleBtn.title = "Just you right now (P)";
  peopleBtn.innerHTML = PEOPLE_SVG + '<b id="peopleNNet">1</b>';
  if (hudR) hudR.insertBefore(peopleBtn, chatBtn.nextSibling);
  const toastEl = document.createElement('div'); toastEl.id = 'netToast'; document.body.append(toastEl);
  const panel = document.createElement('section');
  panel.id = 'chatPanelNet'; panel.setAttribute('aria-label', 'E2 Chat');
  panel.innerHTML = '<header><b>E2 Chat</b><button id="chatXNet" type="button" aria-label="Close chat">✕</button></header><div id="chatLogNet"></div><button id="chatNewNet" type="button" hidden></button><form id="chatFormNet"><input id="chatInNet" maxlength="80" placeholder="Say something..." autocomplete="off"><button type="submit" aria-label="Send"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M4.4 19.6l16.9-7.1c.8-.35.8-1.45 0-1.8L4.4 3.6c-.66-.29-1.39.2-1.39.91L3 9.12c0 .5.37.93.87.99L17 12 3.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .72.73 1.2 1.39.91z"/></svg></button></form>';
  document.body.append(panel);
  const peoplePanel = document.createElement('section');
  peoplePanel.id = 'peoplePanelNet'; peoplePanel.setAttribute('aria-label', "Who's playing");
  peoplePanel.innerHTML = '<header><b>Who\'s playing</b><button id="peopleXNet" type="button" aria-label="Close">✕</button></header><div id="peopleHintNet">Tap a player to teleport to them</div><div id="peopleListNet"></div>';
  document.body.append(peoplePanel);

  let toastTimer = 0;
  function toast(msg, ms = 2800) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms); }

  /* ---------------- identity ---------------- */
  let myNick = clean(Q.get('name')) || clean(localStorage.getItem('e2w2d-nick')) || '';
  const TESTW = location.pathname.indexOf('/testworld/') >= 0;
  function discordName() { const v = window.E2Verified && window.E2Verified(); if (!v || !v.name) return ''; const w = String(v.name).split(/\s+/).find(t => /[A-Za-z0-9]/.test(t)) || ''; const n = clean(w); return n ? n.charAt(0).toUpperCase() + n.slice(1) : ''; }
  function myName() { const G = window.E2Game; return myNick || discordName() || (G && NAMES[G.S.id]) || 'Guest'; }
  window.addEventListener('e2nick', e => { myNick = clean(e.detail || ''); sendState(true, true); });
  let lastDiscName = '';
  setInterval(() => { const d = discordName(); if (d !== lastDiscName) { lastDiscName = d; try { sendState(true, true); } catch (e) {} if (peopleOpen) renderPeople(); } }, 2000);

  /* ---------------- chat ---------------- */
  const feed = [];
  let unread = 0, chatOpen = false, peopleOpen = false;
  function setUnread() { for (const id of ['chatBdgNet']) { const b = document.getElementById(id); if (b) { b.textContent = unread; b.classList.toggle('on', unread > 0); } } }
  function addFeed(who, text, opts = {}) {
    const tms = opts.tm || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    feed.push({ who, text, me: !!opts.me, sys: !!opts.sys, c: opts.c || '', tm: tms }); if (feed.length > 40) feed.shift();
    // Chat history lives on this device now (Dave, Dec 1 2026: messages
    // "disappeared" on every refresh because the feed was page-session
    // only). The last 40 lines persist in localStorage and restore on
    // boot; the network itself still carries no backlog.
    if (!opts.quiet) try { localStorage.setItem('e2w2d-feed', JSON.stringify(feed)); } catch (e) {}
    const log = $('#chatLogNet'), d = document.createElement('div');
    d.className = 'cm' + (opts.me ? ' me' : '') + (opts.sys ? ' sys' : '');
    if (opts.sys) d.textContent = text;
    else { const body = document.createElement('div'); body.className = 'cmBody'; const w = document.createElement('span'); w.className = 'who'; w.textContent = who; const tm = document.createElement('span'); tm.className = 'tm'; tm.textContent = ' · ' + tms; w.append(tm); body.append(w, document.createTextNode(text)); const ava = opts.c && window.E2Game && E2Game.face ? E2Game.face(opts.c) : ''; if (ava) { const im = document.createElement('img'); im.className = 'cmAva'; im.src = ava; im.alt = ''; d.append(im, body); } else d.append(body); }
    const wasBottom = (log.scrollHeight - log.scrollTop - log.clientHeight < 40);
    log.append(d);
    if (opts.quiet || opts.me || wasBottom) { log.scrollTop = log.scrollHeight; clearNew(); }
    else if (!opts.sys) { newBelow++; const b = $('#chatNewNet'); if (b) { b.textContent = '\u2193 ' + newBelow + (newBelow === 1 ? ' new message' : ' new messages'); b.hidden = false; } }
    if (!opts.quiet && !chatOpen && !opts.me && !opts.sys) { unread++; setUnread(); }
  }
  // Restore the saved feed once the face atlas has had a moment to load.
  // If live lines already arrived, the saved history is merged in front
  // of them rather than dropped.
  setTimeout(() => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('e2w2d-feed') || 'null'); } catch (e) {}
    if (!Array.isArray(saved) || !saved.length) return;
    saved = saved.filter(e => e && typeof e.text === 'string');
    if (!saved.length) return;
    const live = feed.slice();
    feed.length = 0;
    const log = $('#chatLogNet'); if (log) log.textContent = '';
    for (const e of saved) addFeed(e.who, e.text, { me: !!e.me, sys: !!e.sys, c: e.c || '', tm: e.tm || '', quiet: true });
    for (const e of live) addFeed(e.who, e.text, { me: !!e.me, sys: !!e.sys, c: e.c || '', tm: e.tm || '', quiet: true });
    try { localStorage.setItem('e2w2d-feed', JSON.stringify(feed)); } catch (e) {}
    unread = 0; setUnread(); clearNew();
  }, 1600);
  let newBelow = 0;
  function clearNew() { newBelow = 0; const b = $('#chatNewNet'); if (b) b.hidden = true; }
  function jumpDown() { const l = $('#chatLogNet'); if (l) l.scrollTop = l.scrollHeight; clearNew(); }
  document.getElementById('chatNewNet').addEventListener('click', jumpDown);
  $('#chatLogNet').addEventListener('scroll', () => { const l = $('#chatLogNet'); if (l && (l.scrollHeight - l.scrollTop - l.clientHeight < 40)) clearNew(); });
  function openChat() { closePeople(); chatOpen = true; panel.classList.add('open'); unread = 0; setUnread(); clearNew(); requestAnimationFrame(() => { const l = $('#chatLogNet'); if (l) l.scrollTop = l.scrollHeight; }); setTimeout(() => $('#chatInNet').focus(), 30); }
  function closeChat() { chatOpen = false; panel.classList.remove('open'); const i = $('#chatInNet'); if (i) i.blur(); }
  function canTeleport(p) {
    if (!p || typeof p.w !== 'string') return false;
    if (TESTW) return p.w === '2d:test' || p.w.indexOf('2d:test:') === 0;
    if (p.w === '') return true;
    if (p.w.indexOf('2d:') !== 0 || p.w === '2d:test' || p.w.indexOf('2d:test:') === 0) return false;
    if (p.w === myW()) return true;   // same room as me: always fine
    const id = p.w.slice(3);
    if (id === 'sky') return true;   // Sky World has its own entry path (enterSky)
    const G = window.E2Game;   // nested rooms (the Sky Castle and friends) have no outdoor door: enter() would throw, so they are not offered (review item 18)
    return !!(G && G.doorRooms && G.doorRooms().includes(id));
  }
  function landNear(p) {
    const G = window.E2Game;
    if (G.freeSpot) for (const [ox, oy] of [[18, 0], [-18, 0], [0, 18], [0, -18], [26, 26], [-26, 26], [26, -26], [-26, -26]]) { const s = G.freeSpot(p.x + ox, p.y + oy); if (s && Math.hypot(s[0] - p.x, s[1] - p.y) > 10) { G.go(s[0], s[1]); return; } }
    G.go(p.x, p.y);
  }
  // Group duplicate custom display names only in the roster. Keep account
  // records separate for tips, chat and other identity-sensitive operations.
  function rosterPeers() {
    const rows = new Map(), now = Date.now();
    const self = normalizedName(myName());
    for (const [pid, p] of peers) {
      const nick = normalizedName(p.nm || '');
      const custom = nick && !defaultNames.has(nick);
      if (custom && nick === self) continue;
      const key = custom ? 'name:' + nick : 'pid:' + pid;
      const current = rows.get(key);
      // Keep the selection stable while both sessions are sending heartbeats.
      if (!current || (now - current[1].seen > 6500 && p.seen > current[1].seen)) {
        rows.set(key, [pid, p]);
      }
    }
    return rows;
  }
  function renderPeople() {
    // Built with DOM nodes and textContent, never innerHTML (review item
    // 0b): the pid and the display name both arrive from the network.
    const list = $('#peopleListNet'); if (!list) return;
    list.textContent = '';
    const mkRow = (cls, name, where, go, pid, faceId) => {
      const d = document.createElement('div'); d.className = 'pr' + (cls ? ' ' + cls : '');
      const ava = faceId && window.E2Game && E2Game.face ? E2Game.face(faceId) : '';
      if (ava) { const im = document.createElement('img'); im.className = 'pfA'; im.src = ava; im.alt = ''; d.append(im); }
      const a = document.createElement('span'); a.className = 'pn'; a.textContent = name;
      const b = document.createElement('span'); b.className = 'pw'; b.textContent = where;
      d.append(a, b);
      if (go) { const t = document.createElement('span'); t.className = 'pg'; t.textContent = '\u27A4 Teleport'; d.append(t); d.setAttribute('data-pid', pid); }
      return d;
    };
    list.append(mkRow('me', myName() + ' (you)', whereName(myW(), window.E2Game && E2Game.P ? E2Game.P.x : null, window.E2Game && E2Game.P ? E2Game.P.y : null), false, null, (window.E2Game && E2Game.S) ? E2Game.S.id : ''));
    for (const [pid, p] of rosterPeers().values()) { const go = canTeleport(p); list.append(mkRow(go ? 'go' : '', peerName(p), whereName(p.w, p.x, p.y), go, pid, p.c)); }
  }
  function teleportTo(p) {
    const G = window.E2Game; if (!G) return;
    const name = peerName(p);
    if (G.P.car || G.P.train || G.P.mount) G.teleport(G.P.x, G.P.y);
    if (G.P.ride) G.P.ride = null;   // a passenger teleports alone: never drag the ride along (review item 18)
    if (p.w === myW()) landNear(p);
    else if (p.w === '') G.teleport(p.x, p.y);
    else if (p.w === '2d:sky' || p.w === '2d:test:sky') { G.enterSky(); setTimeout(() => { try { landNear(p); } catch (e) {} }, 60); }
    else { try { G.enter(p.w.indexOf('2d:test:') === 0 ? p.w.slice(8) : p.w.slice(3)); } catch (e) {} setTimeout(() => { try { landNear(p); } catch (e) {} }, 60); }
    closePeople();
    addFeed(null, 'You teleported to ' + name + '.', { sys: true });
  }
  peoplePanel.addEventListener('click', e => {
    const row = e.target.closest ? e.target.closest('[data-pid]') : null;
    if (!row) return;
    const p = peers.get(row.getAttribute('data-pid'));
    if (p && canTeleport(p)) teleportTo(p);
  });
  function anchorPeople() { const b = peopleBtn.getBoundingClientRect(); const pw = peoplePanel.offsetWidth || 300; let left = b.left + b.width / 2 - pw / 2; left = Math.max(8, Math.min(left, window.innerWidth - pw - 8)); peoplePanel.style.left = left + 'px'; peoplePanel.style.right = 'auto'; peoplePanel.style.top = (b.bottom + 12) + 'px'; const cx = b.left + b.width / 2 - left; peoplePanel.style.setProperty('--nubx', Math.max(18, Math.min(cx, pw - 18)) + 'px'); }
  function openPeople() { closeChat(); peopleOpen = true; peoplePanel.classList.add('open'); anchorPeople(); renderPeople(); }
  window.addEventListener('resize', () => { if (peopleOpen) anchorPeople(); });
  function closePeople() { peopleOpen = false; peoplePanel.classList.remove('open'); }
  peopleBtn.onclick = () => peopleOpen ? closePeople() : openPeople();
  $('#peopleXNet').onclick = closePeople;
  setInterval(() => { hudCount(); }, 3000);
  chatBtn.onclick = () => chatOpen ? closeChat() : openChat();
  $('#chatXNet').onclick = closeChat;
  // while the chat is up, keep the game's keys out of it (document bubble fires before the game's window handler)
  const guard = e => { if (chatOpen) { if (e.type === 'keydown' && e.key === 'Escape') closeChat(); e.stopPropagation(); } };
  document.addEventListener('keydown', guard);
  document.addEventListener('keyup', guard);
  /* G Love requests by voice (Dave, Nov 22 2026): say it in chat and G Love
     loads it up for the whole island. "G Love play our music" starts the E2
     Music playlist (all the Dlaney songs); "G Love play chill music" starts
     the Chill Electronica list. Only the speaker's own client fires the
     request; everyone else hears it arrive as the usual rd broadcast. */
  function gloveAsk(text) {
    const t = ' ' + String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ') + ' ';
    const gm = t.match(/ g(?: love)? play (.+)$/) || t.match(/ glove play (.+)$/);
    if (!gm) return;
    const ask = ' ' + gm[1] + ' ';
    const go = (key, what) => { window.E2RadioRequest(key); toast('\u{1F3A7} G Love is playing ' + what, 3200); };
    if (ask.indexOf(' electronic ') >= 0 || ask.indexOf(' electronica ') >= 0 || ask.indexOf(' techno ') >= 0 || ask.indexOf(' edm ') >= 0 || ask.indexOf(' dance ') >= 0) go('pl:electronic', 'electronic music');
    else if (ask.indexOf(' our music ') >= 0 || ask.indexOf(' my music ') >= 0 || ask.indexOf(' e2 music ') >= 0 || ask.indexOf(' dlaney ') >= 0) go('pl:e2', 'our music');
    else if (ask.indexOf(' chill ') >= 0) go('pl:chill', 'chill electronica');
    else if (ask.indexOf(' 8 bit ') >= 0 || ask.indexOf(' 8bit ') >= 0 || ask.indexOf(' chiptune ') >= 0 || ask.indexOf(' nintendo ') >= 0) go('pl:8bit', 'the 8-bit island');
    else if (ask.indexOf(' reggae ') >= 0) go('st-ragga', 'reggae radio');
    else if (ask.indexOf(' jazz ') >= 0) go('st-jazz', 'jazz radio');
    else if (ask.indexOf(' classical ') >= 0) go('st-classical', 'classical radio');
    else if (ask.indexOf(' island vibes ') >= 0) go('pl:island', 'island vibes');
  }
  document.addEventListener('pointerdown', e => { if (chatOpen && !panel.contains(e.target) && !chatBtn.contains(e.target)) closeChat(); });
  addEventListener('keydown', e => {
    if (chatOpen || e.repeat) return;
    const G = window.E2Game;
    if (!G || !G.S || !G.S.id || (G.piano && G.piano())) return;
    if (e.key === 't' || e.key === 'T') { const rm = G.room && G.room(); if (!(rm && rm.id === 'customs')) openChat(); }   // in the Customs room, T belongs to the truck panel (review item 21)
    else if (e.key === 'p' || e.key === 'P') peopleOpen ? closePeople() : openPeople();
    else if (e.key === 'Escape' && peopleOpen) closePeople();
  });
  const local = {};   // say / tp ride the presence, exactly like the main game
  $('#chatFormNet').addEventListener('submit', e => {
    e.preventDefault();
    const m = cleanMsg($('#chatInNet').value); $('#chatInNet').value = '';
    if (!m) return;
    const tipm = /^\$tip\s+(.+)$/i.exec(m);
    if (tipm) { closeChat(); realTipCommand(tipm[1].trim()); return; }
    const airm = /^\$airdrop\s+(.+)$/i.exec(m);
    if (airm) { closeChat(); realAirdropCommand(airm[1].trim()); return; }
    const barem = /^\$\s*(\d+(?:\.\d+)?|\.\d+)\s*(?:p|pesos)?$/i.exec(m);
    if (barem) { closeChat(); realAirdropCommand(barem[1]); return; }   // just "$.10" or "$5" in chat drops that airdrop (Dave, Dec 4 2026)
    if (m.toLowerCase() === '$store') { closeChat(); if (window.E2Game && E2Game.openDeskPage) E2Game.openDeskPage('Tenerr Store', 'https://tenerr.net/'); return; }   // $store in chat pops the Tenerr store in the desk popup (Dave, Dec 4 2026)
    local.say = { m, t: Date.now() }; dirty = true;
    mySay = m; mySayT = 6;
    addFeed(myName(), m, { me: true, c: (window.E2Game && E2Game.S) ? E2Game.S.id : '' });
    meetingCall(m);
    gloveAsk(m);
    closeChat();   // like the main game: the box pops down again after you speak
  });
  /* ---------------- REAL Tippy money (e2-game-pay) ----------------
     $tip and airdrops used to be play money riding the presence state.
     Now they are real: the game asks the e2-game-pay worker (which
     checks the e2-auth session server side), and the VM poller moves
     real lamports in the Tippy ledger. Nothing here can move money
     without a verified Discord login, and amounts are capped by the
     worker, not by this page. */
  const GP = 'https://e2-game-pay.dlaneycreative.workers.dev';
  function gpTok() { const v = window.E2Verified && window.E2Verified(); return v && v.tok ? v.tok : ''; }
  async function gp(method, path, body) {
    const r = await fetch(GP + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + gpTok() }, body: body ? JSON.stringify(body) : undefined });
    return r.json().catch(() => ({ ok: false, error: 'bad reply' }));
  }
  // TEAM MEETING BY CHAT (Dave, Dec 1 2026): saying "team meeting" in chat
  // while in La Oficina calls the meeting (the same startMeeting the pill
  // runs; it no-ops outside the Oficina). "end team meeting", "team
  // meeting over" and friends end it. Heard from your own lines and from
  // anyone else's in the room, Mike the bot's call included.
  let netMeeting = false;
  function meetingCall(text) {
    const G = window.E2Game; if (!G || !G.callMeeting) return;
    const t = ' ' + String(text).toLowerCase().replace(/[^a-z ]/g, ' ') + ' ';
    if (!/ team meeting /.test(t)) return;
    if (/\b(end|over|done|adjourn|back to work)\b/.test(t)) { netMeeting = false; if (G.endMeetingCall) G.endMeetingCall(); }
    else { netMeeting = true; G.callMeeting(); }
  }
  // The Oficina meeting pill used to run startMeeting only on the
  // presser's own screen (Harsh, Dec 2 2026: the crew gathered at one
  // table for them and somewhere else for everyone else). The pill now
  // pings the call as a chat line, so every client in the room runs the
  // same meeting, and the mtg flag lets a late entrant catch up.
  window.E2NetMeetingPing = (on) => { netMeeting = !!on; local.say = { m: on ? 'team meeting' : 'end team meeting', t: Date.now() }; try { sendState(true); } catch (e) {} };
  function sayLine(text) { local.say = { m: text, t: Date.now() }; dirty = true; mySay = text; mySayT = 6; addFeed(myName(), text, { me: true, c: (window.E2Game && E2Game.S) ? E2Game.S.id : '' }); meetingCall(text); }
  function needLogin(what) { toast('\u{1F512} Log in with Discord to ' + what, 3600); if (window.E2Login) E2Login(); }
  function watchRec(id, onOpen, onFinal) {
    let opened = false, done = false, n = 0;
    const iv = setInterval(async () => {
      if (done) return; n++;
      let d = null; try { d = await gp('GET', '/status/' + id); } catch (e) {}
      if (d && d.ok && d.rec) {
        const st = d.rec.status;
        if (st === 'open' && !opened) { opened = true; if (onOpen) onOpen(d.rec); }
        if (st === 'paid' || st === 'failed' || st === 'settled' || st === 'refunded') { done = true; clearInterval(iv); if (onFinal) onFinal(d.rec); return; }
      }
      if (n > 90) clearInterval(iv);
    }, 1800);
  }
  function tipTarget(name) {
    const want = name.trim().toLowerCase();
    // The cast table wins FIRST (review item 0a): a presence uid is
    // self-asserted on a public broker, so anyone could publish as "Sam"
    // with their own uid and collect her tips. A cast name always means
    // the real cast member's account, never a presence uid.
    const castNames = { dave: 'Dave', harsh: 'Harsh', sam: 'Sam' };
    for (const id of Object.keys(TIPPY_IDS)) if (castNames[id] && castNames[id].toLowerCase() === want) return { uid: TIPPY_IDS[id], name: castNames[id] };
    for (const p of peers.values()) if (p.uid && peerName(p).toLowerCase() === want) {
      if (TIPPY_IDS[p.c]) continue;   // playing a cast character is not being that person
      return { uid: p.uid, name: peerName(p) };
    }
    return null;
  }
  async function realTipTo(t, pesos) {
    if (!(pesos >= 1)) { toast('Tips start at \u20B11', 2600); return; }
    toast('\u{1F49B} Sending \u20B1' + pesos + ' to ' + t.name + '\u2026', 2400);
    let d = null; try { d = await gp('POST', '/tip', { to_uid: t.uid, to_name: t.name, pesos }); } catch (e) {}
    if (!d || !d.ok) { toast('\u26A0\uFE0F ' + ((d && d.error) || 'the tip did not go through'), 3600); return; }
    watchRec(d.id, null, rec => {
      if (rec.status === 'paid') { window.E2MyTips += pesos; tipParty(myName(), pesos); toast('\u{1F49B} You tipped ' + t.name + ' \u20B1' + pesos + ' (real Tippy)', 3600); sayLine('\u{1F49B} tipped ' + t.name + ' \u20B1' + pesos + ' via Tippy'); fetchTippy(); }
      else toast('\u26A0\uFE0F Tip failed: ' + (rec.error || 'not enough Tippy balance'), 4000);
    });
  }
  async function realRain(pesos) {
    if (!(pesos >= 1)) { toast('Rain starts at \u20B11', 2600); return; }
    const seen = new Set(), to = [];
    for (const p of peers.values()) if (p.uid && !seen.has(p.uid)) { seen.add(p.uid); to.push({ uid: p.uid, name: peerName(p) }); }
    if (!to.length) { toast('\u{1F914} Nobody else here has a Tippy account yet', 3400); return; }
    toast('\u{1F327}\uFE0F Raining \u20B1' + pesos + ' on ' + to.length + (to.length === 1 ? ' person' : ' people') + '\u2026', 2400);
    let d = null; try { d = await gp('POST', '/rain', { pesos, to }); } catch (e) {}
    if (!d || !d.ok) { toast('\u26A0\uFE0F ' + ((d && d.error) || 'the rain did not go through'), 3600); return; }
    watchRec(d.id, null, rec => {
      if (rec.status === 'paid') { window.E2MyTips += pesos; tipParty(myName(), pesos); toast('\u{1F327}\uFE0F You rained \u20B1' + pesos + ' (real Tippy)', 3600); sayLine('\u{1F327}\uFE0F rained \u20B1' + pesos + ' on everyone here via Tippy'); fetchTippy(); }
      else toast('\u26A0\uFE0F Rain failed: ' + (rec.error || 'not enough Tippy balance'), 4000);
    });
  }
  function realTipCommand(rest) {
    if (!gpTok()) { needLogin('send real Tippy tips'); return; }
    let mm = /^@?([\p{L}][\w .'-]*?)\s+\u20B1?(\d+)$/u.exec(rest);
    if (mm) { const t = tipTarget(mm[1]); if (!t) { toast('\u{1F914} I cannot find ' + mm[1] + ' with a Tippy account here', 3200); return; } realTipTo(t, parseInt(mm[2], 10)); return; }
    mm = /^\u20B1?(\d+)\s*(?:p|pesos)?\s*(?:@?([\p{L}][\w .'-]*))?$/iu.exec(rest);
    if (mm) {
      const pesos = parseInt(mm[1], 10), who = (mm[2] || '').trim().toLowerCase();
      if (!who || who === 'here' || who === 'everyone' || who === 'all') { realRain(pesos); return; }
      const t = tipTarget(mm[2]); if (!t) { toast('\u{1F914} I cannot find ' + mm[2] + ' with a Tippy account here', 3200); return; }
      realTipTo(t, pesos); return;
    }
    toast('\u{1F4A1} Try $tip @Sam 5 or $tip 5 to rain on everyone here', 3600);
  }

  function realAirdropCommand(rest) {
    if (!gpTok()) { needLogin('drop a real airdrop'); return; }
    const mm = /^\u20B1?(\d+(?:\.\d+)?|\.\d+)\s*(?:p|pesos)?$/i.exec(rest);
    if (!mm) { toast('\u{1F4A1} Try $airdrop 5, $airdrop 1p or $airdrop .1p', 3600); return; }
    const pesos = Math.round(parseFloat(mm[1]) * 10) / 10;   // tenths allowed (Dave, Nov 30 2026): $airdrop .1 drops a silver coin
    if (!(pesos >= 0.1)) { toast('Airdrops start at \u20B10.1', 2600); return; }
    window.E2DropStart(pesos);
  }

  /* ---------------- airdrops: real coin piles in the world ---------------- */
  const drops = new Map();
  function addDrop(d) { if (!drops.has(d.id)) drops.set(d.id, Object.assign({ claimedByMe: false, mine: false }, d)); else Object.assign(drops.get(d.id), d); }
  window.E2Drops = () => [...drops.values()];
  window.E2DropStart = async (pesos) => {
    if (!gpTok()) { needLogin('drop a real airdrop'); return; }
    const G = window.E2Game; if (!G || !G.P) return;
    const x = Math.round(G.P.x), y = Math.round(G.P.y), w = myW();
    toast('\u{1F381} Dropping \u20B1' + pesos + '\u2026', 2200);
    let d = null; try { d = await gp('POST', '/airdrop', { pesos, x, y, w }); } catch (e) {}
    if (!d || !d.ok) { toast('\u26A0\uFE0F ' + ((d && d.error) || 'the airdrop did not start'), 3600); return; }
    /* Show the pile NOW (Dave, Nov 22 2026): funding can take up to a minute
       in the poller queue, and a dropper staring at nothing thinks it broke.
       The pile renders instantly at his feet and on his presence marker;
       watchRec refreshes the real ends_at when the drop opens, and the
       final callback removes the pile if funding fails. */
    addDrop({ id: d.id, x, y, w, pesos, fromName: ((window.E2Verified && E2Verified()) || {}).name || 'You', endsAt: Date.now() + 3600000, mine: true });
    sayLine('\u{1F381} dropped a \u20B1' + pesos + ' airdrop! Walk over the coins to claim a share');   // announce in E2 Chat right away, not only when funding opens (Dave, Dec 4 2026)
    local.dr = { id: d.id, x: Math.round(x * PX2U), y: Math.round(y * PX2U), p: pesos, e: Date.now() + 3600000, w }; dirty = true;
    watchRec(d.id, rec => {
      addDrop({ id: d.id, x: rec.x, y: rec.y, w: rec.w || '', pesos: rec.pesos, fromName: rec.from_name, endsAt: rec.ends_at, mine: true });
      local.dr = { id: d.id, x: Math.round(rec.x * PX2U), y: Math.round(rec.y * PX2U), p: rec.pesos, e: rec.ends_at, w: rec.w || '' }; dirty = true;
      toast('\u{1F381} Airdrop live! \u20B1' + rec.pesos + ' at your feet for 5 minutes', 3600);
    }, rec => {
      delete local.dr; dirty = true; drops.delete(d.id);
      if (rec.status === 'settled') { const names = (rec.results || []).map(r => r.name).join(', '); toast('\u{1F381} Airdrop settled: ' + names + ' shared \u20B1' + rec.pesos, 4200); sayLine('\u{1F381} my \u20B1' + rec.pesos + ' airdrop settled: ' + names + ' got a share'); }
      else if (rec.status === 'refunded') toast('\u{1F381} Airdrop refunded, nobody claimed it', 3600);
      else toast('\u26A0\uFE0F Airdrop failed: ' + (rec.error || ''), 4000);
    });
  };
  window.E2ClaimDrop = async (id) => {
    const d0 = drops.get(id); if (!d0 || d0.claimedByMe) return;
    if (!gpTok()) { needLogin('claim airdrops'); return; }
    if (d0.mine) {
      /* Picking up your OWN pile recalls the airdrop (Dave, Dec 3 2026):
         the worker closes it early, the poller settles any claims already
         in and refunds the rest. Big coin sound, pile gone. */
      if (d0.recalling) return; d0.recalling = true;
      let rd = null; try { rd = await gp('POST', '/claim', { drop_id: id }); } catch (e) {}
      if (!rd || !rd.ok) { d0.recalling = false; d0.claimRetryAt = Date.now() + 5000; return; }
      bigCoinSound();
      toast('\u{1F381} You picked your airdrop back up', 3200);
      if (local.dr && local.dr.id === id) { delete local.dr; dirty = true; }
      drops.delete(id);
      return;
    }
    d0.claimedByMe = true; d0.gotAt = Date.now();
    let d = null; try { d = await gp('POST', '/claim', { drop_id: id }); } catch (e) {}
    if (!d || !d.ok) { d0.claimedByMe = false; d0.gotAt = 0; d0.claimRetryAt = Date.now() + 5000; if (d && d.error === 'that airdrop just closed') { toast('\u231B That airdrop just closed', 3000); drops.delete(id); } else if (!d || d.error !== 'that airdrop is not open') toast('\u26A0\uFE0F ' + ((d && d.error) || 'the claim did not go through'), 3000); return; }
    bigCoinSound();
    toast('\u{1F381} You are in! Your share lands when the timer ends', 3200);
    sayLine('\u{1F381} claimed a share of ' + (d0.fromName || 'an') + "'s \u20B1" + d0.pesos + ' airdrop');   // claim shows in E2 Chat history too (Dave, Dec 4 2026)
    watchRec(id, null, rec => {
      drops.delete(id);
      if (rec.status === 'settled') {
        const v = window.E2Verified && window.E2Verified();
        const mine = (rec.results || []).find(r => v && r.uid === v.uid);
        if (mine) { const php = tippyData ? Math.max(1, Math.round(mine.net / 1e9 * parseFloat(tippyData.rates.PHP))) : null; toast('\u{1F381} You got ' + (php ? '\u20B1' + php : 'your share') + ' from ' + rec.from_name + "'s airdrop!", 4600); sayLine('\u{1F381} got a share of ' + rec.from_name + "'s \u20B1" + rec.pesos + ' airdrop'); fetchTippy(); }
      }
    });
  };
  setInterval(() => {
    const G = window.E2Game; if (!G || !G.P || !G.S || !G.S.id) return;
    const now = Date.now();
    for (const d of drops.values()) {
      if (d.endsAt && now > d.endsAt + 4000) { drops.delete(d.id); continue; }
      if (gpTok() && !d.claimedByMe && (!d.claimRetryAt || now > d.claimRetryAt) && (d.w || '') === myW()) {
        const dd = Math.hypot(G.P.x - d.x, G.P.y - d.y);
        /* Your own pile only picks back up after you have stepped away
           and walked back to it, so dropping one at your feet does not
           instantly recall it. */
        if (d.mine) { if (dd > 26) d.leftRadius = true; else if (d.leftRadius && dd < 30) E2ClaimDrop(d.id); }   // step off the coin and back on picks it up; 44px was too far, owners thought it was broken (Dave, Dec 4 2026)
        else if (dd < 30) E2ClaimDrop(d.id);
      }
    }
  }, 600);
  setInterval(async () => {
    if (!gpTok()) return;
    try { const d = await gp('GET', '/drops?w=' + encodeURIComponent(myW())); if (d.ok) for (const dr of d.drops) addDrop({ id: dr.id, x: dr.x, y: dr.y, w: dr.w || '', pesos: dr.pesos, fromName: dr.from_name, endsAt: dr.ends_at }); } catch (e) {}
  }, 10000);

  /* ---------------- Tippy: session wallet (game pesos for snacks) ---------------- */
  const coins = [];
  window.E2Tips = { log: [], total: 0, count: 0 }; window.E2MyTips = 0;
  let walletBal = parseFloat(localStorage.getItem('e2w2d-wallet') || '');
  if (isNaN(walletBal)) { walletBal = 0; try { localStorage.setItem('e2w2d-wallet', '0'); } catch (e) {} }   // Dave, Nov 23 2026: no fake starter float. The wallet starts at zero and only grows with money the player actually receives, so the ATM never shows money the player does not have
  window.E2Wallet = () => walletBal;
  window.E2WalletSpend = (n) => { if (walletBal < n) return false; walletAdd(-n); return true; };
  /* Real Tippy balance: Tippy publishes every balance at tippy.lol/dashboard-data.json (public, CORS open).
     Shown ONLY to the verified owner of the character (Discord login checked by the game), never to a
     guest who merely picked the character or typed the name. View only: spending still happens in Discord. */
  const TIPPY_IDS = { dave: '1559894536560316533', harsh: '868036806585761823', sam: '1561759370096803942' };
  let tippyData = null, tippyMine = null;
  function paintTippy() {
    const a = document.getElementById('atmTippy');
    const big = document.getElementById('atmBal');
    if (big) big.textContent = tippyMine ? ('₱' + Math.round(tippyMine.php).toLocaleString('en-US')) : ('₱' + walletBal.toLocaleString('en-US'));
    if (a) a.textContent = tippyMine ? (tippyMine.sol.toFixed(4) + ' SOL · live from tippy.lol') : 'Game wallet above. Log in with Discord to see your Tippy balance.';
    const p = document.getElementById('pmBalTxt');
    if (p) p.textContent = tippyMine ? ('Wallet ₱' + Math.round(tippyMine.php).toLocaleString('en-US')) : ('Game wallet ₱' + walletBal.toLocaleString('en-US'));
  }
  window.E2PaintTippy = paintTippy;
  function tippyLookup() {
    tippyMine = null;
    const v = window.E2Verified ? window.E2Verified() : null;
    if (tippyData && tippyData.balances && v && v.charId && TIPPY_IDS[v.charId] && window.E2Game && window.E2Game.S.id === v.charId) {
      const hit = tippyData.balances.find(b => b.id === TIPPY_IDS[v.charId]) || null;
      if (hit) { const sol = hit.lamports / 1e9; tippyMine = { name: hit.name, sol, php: sol * parseFloat(tippyData.rates.PHP) }; }
    }
    paintTippy();
  }
  function fetchTippy() { fetch('https://tippy.lol/dashboard-data.json', { cache: 'no-store' }).then(r => r.json()).then(d => { tippyData = d; tippyLookup(); }).catch(() => {}); }
  window.E2TippyBal = () => tippyMine;
  fetchTippy(); setInterval(fetchTippy, 300000); setInterval(tippyLookup, 20000);
  function walletAdd(v) { walletBal = Math.round((walletBal + v) * 100) / 100; try { localStorage.setItem('e2w2d-wallet', String(walletBal)); } catch (e) {} paintTippy(); }   // $ Dave himself has tipped this session (the dropdown balance)   // every tip seen in the world this session; Steve's desk reads this
  window.E2WalletAdd = walletAdd;   // game.js credits real receipts here (the Welcome Coin's 1 peso)
  /* The BIG coin sound (Dave, Dec 3 2026): a loud cascading coin arpeggio
     for picking up an airdrop pile, way bigger than the little UI chime. */
  function bigCoinSound() { chime(0, 784, .20); chime(0, 988, .24); chime(.07, 1319, .24); chime(.14, 1568, .24); chime(.22, 2093, .26); }
  function chime(delay, freq, vol) {
    try {
      const audioCtx = window.E2Audio ? E2Audio.ctx() : null;   // the one shared context from game.js (review item F); null when muted
      if (!audioCtx) return;
      const t0 = audioCtx.currentTime + delay, o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.1, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
      o.connect(g).connect(audioCtx.destination); o.start(t0); o.stop(t0 + 0.55);
    } catch (e) {}
  }
  function myPos() {
    const G = window.E2Game; if (!G) return null;
    const P = G.P;
    if (P.car) return { x: P.car.x, y: P.car.y };
    if (P.train && G.TR && G.TR.cars && G.TR.cars[1]) return { x: G.TR.cars[1].x, y: G.TR.cars[1].y };
    return { x: P.x, y: P.y };
  }
  function tipParty(fromName, amount) {
    const amt = parseFloat(amount) || 0;
    window.E2Tips.log.unshift({ who: fromName, n: amount, t: Date.now() });
    if (window.E2Tips.log.length > 12) window.E2Tips.log.pop();
    window.E2Tips.total += amt; window.E2Tips.count++;
    toast('🪙 ' + fromName + ' tipped everyone' + (amount ? ' ' + amount + 'p!' : '!'), 3200);
    addFeed('', '🪙 ' + fromName + ' tipped everyone' + (amount ? ' ' + amount + 'p' : ''), { sys: true });
    chime(0.05, 1318); chime(0.17, 1568); chime(0.29, 2093);
    const spots = []; const mp = myPos(); if (mp) spots.push(mp);
    for (const p of peers.values()) spots.push({ x: p.x, y: p.y });
    for (const s of spots) for (let i = 0; i < 14; i++)
      coins.push({ x: s.x + (Math.random() - 0.5) * 30, y: s.y - 44 - Math.random() * 10, vy: 16 + Math.random() * 24, vx: (Math.random() - 0.5) * 10, age: 0, spin: Math.random() * 6.28 });
  }

  /* ---------------- multiplayer: the main game's MQTT room ---------------- */
  const myId = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
  const peers = new Map();
  const lastRaw = new Map();
  let liveCharsCache = null;   // cached E2LiveChars set (review item 10): rebuilt only when peers join, leave or change character
  const clients = [];
  let dirty = true, netOn = false, bornAt = Date.now(), mySay = '', mySayT = 0;
  function peerName(p) { return p.nm || (NAMES[p.c] ? NAMES[p.c] + "'s player" : 'Someone'); }
  function loadMqttLib() {
    if (window.mqtt) return Promise.resolve();
    const urls = ['mqtt.min.js', 'https://cdn.jsdelivr.net/npm/mqtt@5.16.1/dist/mqtt.min.js', 'https://unpkg.com/mqtt@5.16.1/dist/mqtt.min.js'];
    const one = u => new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = u; sc.onload = () => window.mqtt ? res() : rej(0); sc.onerror = () => rej(0); document.head.append(sc); });
    return urls.reduce((p, u) => p.catch(() => window.mqtt ? 0 : one(u)), Promise.reject(0));
  }
  // A reload creates a new MQTT id. Prefer account ids, then custom nicknames.
  // Never collapse unrelated guests who just picked the same default character.
  const defaultNames = new Set(['guest', ...Object.values(NAMES).map(n => n.toLowerCase())]);
  const normalizedName = n => clean(n).normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').trim().toLowerCase();
  const recentVisits = new Map();
  const standby = new Map();
  function visitKeys(pid, p) {
    const keys = ['session:' + pid];
    if (p.uid) keys.push('account:' + p.uid);
    if (p.nm) keys.push('name:' + normalizedName(p.nm));
    return keys;
  }
  function rememberVisit(pid, p, now) {
    const keys = visitKeys(pid, p);
    const returning = keys.some(k => recentVisits.has(k) && now - recentVisits.get(k) < 300000);
    for (const k of keys) recentVisits.set(k, now);
    return returning;
  }
  function acceptSession(pid, uid, name, now) {
    const nick = normalizedName(name);
    const custom = nick && !defaultNames.has(nick);
    if (!uid && !custom) return true;
    for (const [otherId, other] of peers) {
      if (otherId === pid) continue;
      const same = uid && other.uid ? uid === other.uid : custom && normalizedName(other.nm) === nick;
      if (!same) continue;
      // Do not let alternating heartbeats steal the visible slot back.
      // Allow a backup to take over if the active session goes silent.
      if (now - other.seen < 6500 && (standby.has(pid) || (other.uid && !uid))) {
        standby.set(pid, now);
        lastRaw.delete(pid);
        if (peers.has(pid)) dropPeer(pid, true);
        return false;
      }
      standby.set(otherId, now);
      rememberVisit(otherId, other, now);
      lastRaw.delete(otherId);
      peers.delete(otherId);
      liveCharsCache = null;
    }
    standby.delete(pid);
    return true;
  }
  function dropPeer(pid, quiet) {
    const p = peers.get(pid); if (!p) return;
    peers.delete(pid);
    lastRaw.delete(pid);
    liveCharsCache = null;
    rememberVisit(pid, p, Date.now());
    if (!quiet && Date.now() - bornAt > 5000) toast(peerName(p) + ' left', 2000);
    hudCount();
  }
  function myRoomKey() {
    const G = window.E2Game, W = window.E2World;
    if (!G || !G.room) return '';
    const r = G.room(); if (!r) return '';
    if (r.id) return r.id;
    if (W && W.ROOMS) for (const k in W.ROOMS) if (W.ROOMS[k] === r) return k;
    return 'room';
  }
  function myW() { const k = myRoomKey(); if (TESTW) return k ? '2d:test:' + k : '2d:test'; return k ? '2d:' + k : ''; }
  function whereName(w, x, y) { // Frosthaven: outdoor region label from coords; no protocol change
    if (!w) return (window.E2Frost && x != null && E2Frost.inFrost(x, y)) ? 'on Frosthaven Isle' : 'on the island';
    if (w === '2d:test') return 'in the Test World';
    if (w.startsWith('2d:test:')) { const W = window.E2World, id = w.slice(8); return (W && W.ROOMS && W.ROOMS[id] && W.ROOMS[id].name) || 'in the Test World'; }
    if (w.startsWith('2d:')) { const W = window.E2World, id = w.slice(3); return (W && W.ROOMS && W.ROOMS[id] && W.ROOMS[id].name) || 'inside'; }
    return 'in E2 World 3D';
  }
  function hudCount() {
    const n = 1 + rosterPeers().size;
    const el = $('#chatNNet'); if (el) el.textContent = n + ' here';
    const b = $('#peopleNNet'); if (b) b.textContent = n;
    const pb = $('#bPeopleNet'); if (pb) pb.title = n === 1 ? "Just you right now (P)" : n + ' people playing (P)';
    if (peopleOpen) renderPeople();
  }
  const goneAt = new Map();   // tombstones: a departed pid stays dead for 10s, so a late packet on a slow broker cannot resurrect it (review item 1)
  function onMsg(topic, payload, bi) {
    const pid = topic.slice(TOPIC.length); if (!pid || pid === myId || pid.length > 40) return;
    if (!/^[\w-]{1,40}$/.test(pid)) return;   // the pid reaches DOM attributes: keep it to a safe alphabet (review item 0b)
    const raw = payload ? payload.toString() : '';
    const now = Date.now();
    if (!raw) { goneAt.set(pid, now); lastRaw.delete(pid); dropPeer(pid); return; }
    const gt = goneAt.get(pid); if (gt !== undefined && now - gt < 10000) return;
    const lm = lastRaw.get(pid);
    if (lm && lm.s === raw && now - lm.t < 400) return;
    lastRaw.set(pid, { s: raw, t: now });
    if (raw.length > 2500) return;
    let o; try { o = JSON.parse(raw); } catch (e) { return; }
    if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.x !== 'number' || typeof o.y !== 'number') return;
    const wNow = typeof o.w === 'string' ? o.w : '';
    let p = peers.get(pid), isNew = !p;
    // Broker affinity (review item 1): every packet arrives on up to 3
    // brokers with different latencies. Pin each peer to the first broker
    // heard from; another broker takes over only after 1.5s of silence.
    if (p && bi !== undefined && p.bi !== undefined && bi !== p.bi && now - (p.biT || 0) < 1500) return;
    const uid = 'u' in o ? (typeof o.u === 'string' && /^\d+$/.test(o.u) ? o.u : '') : (p?.uid || '');
    const name = 'nm' in o ? (typeof o.nm === 'string' ? clean(o.nm) : '') : (p?.nm || '');
    if (isNew || uid !== p.uid || name !== p.nm) {
      const localAccount = uid && window.E2Verified && window.E2Verified();
      if (localAccount && String(localAccount.uid) === uid) {
        if (p) dropPeer(pid, true);
        lastRaw.delete(pid);
        return;
      }
      if (!acceptSession(pid, uid, name, now)) return;
    }
    if (!p) { p = { x: o.x * U2PX, y: o.y * U2PX, tx: 0, ty: 0, dir: 0, t: Math.random() * 4, sayClock: 0, tpT: 0, rdT: 0, say: '', sayT: 0, w: null, buf: [], off: 0, vx: 0, vy: 0, cv: -1, pr: -1, c: 'dave', cOK: false }; peers.set(pid, p); }
    if (bi !== undefined) { p.bi = bi; p.biT = now; }
    if (typeof o.ts === 'number') { const off = now - o.ts; if (!p.off || off < p.off) p.off = off; else p.off += (off - p.off) * 0.01; }
    const prevCOK = p.cOK;
    if ('c' in o) { p.cRaw = typeof o.c === 'string' ? o.c : ''; p.cOK = CAST.includes(o.c); p.c = p.cOK ? o.c : 'dave'; }
    p.nm = name;
    if ('of' in o) { const nof = typeof o.of === 'string' ? o.of : ''; if (nof !== (p.of || '') && (typeof o.ts !== 'number' || o.ts >= (p.ofTs || 0))) { p.of = nof; p.ofTs = typeof o.ts === 'number' ? o.ts : Date.now(); if (window.E2Game && E2Game.clearFrames) E2Game.clearFrames(); } }
    p.uid = uid;
    if ('nh' in o) p.nh = o.nh ? 1 : 0;   // npc-host capable (a real game client; the bots never set it)
    if ('mtg' in o) p.mtg = o.mtg ? 1 : 0;   // a team meeting is on in La Oficina (late-joiner catch-up)
    if (isNew || prevCOK !== p.cOK) liveCharsCache = null;
    // Stale-packet guard (Harsh, Dec 2 2026): the same stream arrives on
    // three brokers at three different lags, so a packet OLDER than the
    // newest sample already buffered is a ghost from a slower broker. The
    // buffer used to drop it, but its state fields were still applied:
    // after a driver teleported away, a stale packet put them back in the
    // vehicle (cv) at the old spot, and the vehicle teleported with them
    // on everyone else's screen. A stale packet now changes no state at
    // all; the self-guarded fields below (say, drops, radio, parked cars)
    // still process because each carries its own freshness clock.
    const bt = typeof o.ts === 'number' ? o.ts + (p.off || 0) : now;
    if (!p.buf) p.buf = [];
    const lb0 = p.buf[p.buf.length - 1];
    const stale = !!lb0 && bt <= lb0.t;
    const prevW = p.w;
    if (!stale) {
      const ws2 = window.E2Game && E2Game.worldSize ? E2Game.worldSize() : [12928, 6912];
      p.tx = clamp(o.x * U2PX, 0, ws2[0]); p.ty = clamp(o.y * U2PX, 0, ws2[1]);
      if (isNew || p.w !== wNow) { p.x = p.tx; p.y = p.ty; }   // entering a building (or leaving one) is a jump, never a glide across worlds
      p.w = wNow;
      if (Number.isInteger(o.d2) && o.d2 >= 0 && o.d2 <= 3) p.dir = o.d2;
      else if (typeof o.r === 'number') { const vx = Math.sin(o.r), vy = -Math.cos(o.r); p.dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 2 : 1) : (vy > 0 ? 0 : 3); }
      p.spd = +o.s || 0; p.seen = now;
      // Every accepted packet is a full state (x/y are required above), so a
      // missing cv/pr means the peer is NOT in a vehicle. The old 'in' checks
      // kept the last vehicle forever: Sam stepped out of every plane she
      // delivered, but clients went on rendering her inside it (Dave, Dec 1 2026).
      p.cv = Number.isInteger(o.cv) && o.cv >= 0 ? o.cv : -1;
      p.pr = Number.isInteger(o.pr) && o.pr >= 0 ? o.pr : -1;
      // Snapshot buffer for interpolation (review item 2): positions are
      // timestamped with the sender's clock, shifted into local time by the
      // estimated offset. Out-of-order packets (older ts) are dropped here.
      if (isNew || prevW !== wNow) p.buf.length = 0;
      const lb = p.buf[p.buf.length - 1];
      if (!lb || bt > lb.t) {
        // A jump of more than 220px between samples is a teleport or a
        // room change, never a glide: clear the buffer so the peer snaps
        // to the new spot instead of sliding across the map (Harsh, Dec 2).
        if (lb && Math.hypot(p.tx - lb.x, p.ty - lb.y) > 220) p.buf.length = 0;
        // Adaptive render delay (Dec 2 2026, the 8-player smoothness pass):
        // track how far apart this peer's samples really land and keep the
        // render clock far enough behind to span the gaps, so a bursty
        // broker feed interpolates instead of freeze-jumping.
        else if (lb) { const gap = bt - lb.t; p.gapEMA = p.gapEMA ? p.gapEMA * 0.85 + gap * 0.15 : gap; p.delay = Math.max(150, Math.min(450, p.gapEMA * 1.7)); }
        p.buf.push({ t: bt, x: p.tx, y: p.ty }); if (p.buf.length > 30) p.buf.shift();
      }
    }
    // Riding with a driver who flies the balloon up to Sky World: come along instead of being dropped at the corner (Dave, Nov 22 2026)
    if (wNow === '2d:sky' && prevW !== '2d:sky' && p.cv >= 0 && window.E2Game && E2Game.P && E2Game.P.ride && E2Game.cars && E2Game.cars[p.cv] === E2Game.P.ride && E2Game.enterSkyRide) E2Game.enterSkyRide(E2Game.P.ride.x, E2Game.P.ride.y);
    const mtc = o.mtc; // E2 Customs: monster truck modification sync across all players (Harsh, Nov 22 2026)
    if (mtc && Array.isArray(mtc) && window.E2Game && E2Game.cars) {
      const mt = E2Game.cars.find(c => c.kind === 'monster');
      // Newest customs wins (review item 5): the timestamp was sent but
      // never compared, so two clients bounced the colours back and forth
      // and rebuilt the sprite up to 30x/sec. The rebuild itself is
      // deferred to idle time (review item I).
      if (mt && +mtc[2] > (mt._modT || 0)) {
        mt._modT = +mtc[2] || 0;
        if (mt.body !== mtc[0] || mt.accent !== mtc[1]) {
          mt.body = mtc[0];
          mt.accent = mtc[1];
          const rebuild = () => { if (window.E2Art && E2Art.car) mt.spr = E2Art.car('monster', mt.body, mt.accent); };
          if (window.requestIdleCallback) requestIdleCallback(rebuild, { timeout: 500 }); else setTimeout(rebuild, 50);
        }
      }
    }
    if (isNew) {
      const returning = rememberVisit(pid, p, now);
      if (!returning && now - bornAt > 5000) toast(peerName(p) + ' is here 👋', 2400);
      hudCount();
    }
    const sy = o.say;
    if (sy && typeof sy.m === 'string' && +sy.t > p.sayClock) {
      const fresh = p.sayClock !== 0 || now - ((+sy.t || 0) + (p.off || 0)) < 8000;
      p.sayClock = +sy.t || 0;
      if (fresh && sy.m.trim()) { p.say = sy.m.slice(0, 80); p.sayT = 6; addFeed(peerName(p), p.say, { c: p.c }); meetingCall(p.say); const tm = /tipped .*\u20B1(\d+(?:\.\d+)?)|rained \u20B1(\d+(?:\.\d+)?)/.exec(sy.m); if (tm) tipParty(peerName(p), tm[1] || tm[2]); }
    }
    const dr = o.dr;
    if (dr && dr.id && (typeof dr.w === 'string' ? dr.w : '') === myW()) addDrop({ id: dr.id, x: dr.x * U2PX, y: dr.y * U2PX, w: myW(), pesos: dr.p, fromName: peerName(p), endsAt: dr.e, mine: false });
    const mw = o.mw;
    if (mw && typeof mw.m === 'string' && window.E2MowSync) E2MowSync(mw.m, +mw.e || 1);
    const rd = o.rd;
    if (rd && typeof rd.k === 'string' && +rd.t > p.rdT) { const fresh = p.rdT !== 0 || now - ((+rd.t || 0) + (p.off || 0)) < 20000; p.rdT = +rd.t || 0; if (fresh && window.E2RadioPlay) { E2RadioPlay(rd.k, 'remote:' + peerName(p)); const what = rd.k.slice(0, 3) === 'pl:' ? ((window.E2Playlists || []).find(x => 'pl:' + x.id === rd.k) || {}).name : ((window.E2Songs || []).find(x => x.key === rd.k) || {}).title; if (what) toast('\u{1F3A7} G Love is playing ' + what + ' for ' + peerName(p), 3400); } }
    const ec = o.ec; // Ermalieh's empanada cart: newest push wins, island wide
    if (ec && Array.isArray(ec) && !TESTW && wNow === '' && window.E2Game && E2Game.setCart) E2Game.setCart(ec[0] * U2PX, ec[1] * U2PX, Math.min(+ec[2] || 0, Date.now() + 5000));   // a far-future cart timestamp would freeze the cart for everyone (review item 21)
    const cpk = o.cp;   // parked cars (review item 4): newest move wins, and a share never overrides a car someone is driving or riding right now
    if (cpk && Array.isArray(cpk) && wNow === '' && window.E2Game && E2Game.cars) for (const e of cpk) {
      if (!Array.isArray(e)) continue;
      const c = E2Game.cars[e[0]]; if (!c || c.kind !== e[5]) continue;   // no room skip: a room-homed car parked outside must land here too (same fix)
      if (!(+e[4] > (c.t || 0))) continue;
      if (c === E2Game.P.car || c === E2Game.P.ride || c.remote) continue;
      let driven = false; for (const q of peers.values()) if (q.cv === e[0]) { driven = true; break; }
      if (driven) continue;
      c.t = +e[4]; c.room = null; c.x = e[1] * U2PX; c.y = e[2] * U2PX; if (Number.isInteger(e[3]) && e[3] >= 0 && e[3] <= 3) c.dir = e[3];
    }
    const npk = o.np;   // NPC sync (Harsh, Dec 2 2026): the area authority's cast positions, applied onto the local npc objects; game.js steers each npc to its _net point while the entry is fresh
    if (npk && Array.isArray(npk) && !TESTW && pid === npcAuthority() && window.E2Game && E2Game.npcs) { const myRoom = E2Game.room ? E2Game.room() : null, byId = {}; for (const n of E2Game.npcs()) if (n.id && n.room === myRoom) byId[n.id] = n; const now2 = Date.now(); for (const e of npk) { if (!Array.isArray(e)) continue; const n = byId[e[0]]; if (!n || n.kind) continue; n._net = { x: e[1] * U2PX, y: e[2] * U2PX, dir: Number.isInteger(e[3]) && e[3] >= 0 && e[3] <= 3 ? e[3] : n.dir, t: now2 }; } }
  }
  /* One NPC simulation per area is shared by everyone in it (Harsh,
     Dec 2 2026: every client wandered its own copy of the cast, so the
     same person stood in different places on different screens). The
     authority for an area (outdoors, or one room) is the lowest pid
     among the game clients present there; the bots never qualify (no
     nh flag), and a lone client is its own authority and just plays
     locally as before. */
  function npcAuthority() { const mw = myW(); let best = myId; for (const [pid, p] of peers) if ((p.w || '') === mw && p.nh && pid < best) best = pid; return best; }
  function invIds() { try { if (window.E2Game && E2Game.inv) return E2Game.inv().slice(0, 6); } catch (e) {} try { const id = (window.E2Game && E2Game.S && E2Game.S.id) || 'dave'; let v = JSON.parse(localStorage.getItem('e2w2d-inventory-' + id) || 'null'); if (!Array.isArray(v) && id === 'dave') v = JSON.parse(localStorage.getItem('e2w2d-inventory') || '[]'); return Array.isArray(v) ? v.slice(0, 6) : []; } catch (e) { return []; } }
  let lastSentJson = '', lastPX = null, lastPY = null, lastPT = 0, lastSpd = 0, lastNpT = 0;
  function currentState(full) {
    const G = window.E2Game; if (!G || !G.S.id) return null;
    if (document.body.classList.contains('titleOn')) return null;   // still on the pick screen: no ghost on the island
    const P = G.P, pos = myPos(); if (!pos) return null;
    const now = performance.now();
    // Speed is measured over at least 50ms and smoothed (review item 6):
    // a forced send a few ms after a regular one used to report nonsense.
    let spd = lastSpd;
    if (lastPX !== null && now - lastPT >= 50) { const inst = Math.hypot(pos.x - lastPX, pos.y - lastPY) / ((now - lastPT) / 1000) * PX2U; spd = lastSpd * 0.65 + inst * 0.35; lastPX = pos.x; lastPY = pos.y; lastPT = now; lastSpd = spd; }
    const dir = P.car ? P.car.dir : P.dir;
    const cp = !TESTW && myW() === '' && G.cartPos ? G.cartPos() : null; if (cp && cp.t) local.ec = [Math.round(cp.x * PX2U), Math.round(cp.y * PX2U), cp.t]; else delete local.ec;
    if (P.car && G.cars) { const ci = G.cars.indexOf(P.car); if (ci >= 0) local.cv = ci; else delete local.cv; } else delete local.cv;
    if (P.ride && G.cars) { const ri = G.cars.indexOf(P.ride); if (ri >= 0) local.pr = ri; else delete local.pr; } else delete local.pr;
    // The outfit rides EVERY state, read fresh from the wardrobe (Harsh,
    // Dec 2 2026): it used to be set only at the moment it changed, so
    // after a re-login everyone else saw the default look until the
    // player next touched the wardrobe.
    if (window.E2Clothes && E2Clothes.getLookId) { try { local.of = E2Clothes.getLookId() || ''; } catch (e) {} }
    if (netMeeting) local.mtg = 1; else delete local.mtg;
    // NPC snapshots (Harsh, Dec 2 2026): as my area's authority I publish
    // the cast positions around me (my room, or the outdoors) a few times
    // a second; everyone else in the area mirrors them.
    if (!TESTW && G.npcs && npcAuthority() === myId) {
      const nowMs = Date.now();
      if (nowMs - lastNpT >= 450) { lastNpT = nowMs; const list = G.npcs(), arr = [], myRoom = G.room ? G.room() : null; for (let i = 0; i < list.length; i++) { const n = list[i]; if (n.kind || !n.id || n.room !== myRoom) continue; arr.push([n.id, Math.round(n.x * PX2U), Math.round(n.y * PX2U), n.dir]); } local.np = arr; }
    } else delete local.np;
    if (G.cars) {
      const mt = G.cars.find(c => c.kind === 'monster');
      if (mt && (mt.body !== '#2f6fe0' || (mt.accent && mt.accent !== '#f8e4b1'))) local.mtc = [mt.body, mt.accent, mt._modT || 0];
      else delete local.mtc;
    }
    { const vv = window.E2Verified && window.E2Verified(); if (vv && vv.uid) local.u = vv.uid; else delete local.u; }
    { const mg = window.E2MowGet && E2MowGet(); if (mg) local.mw = mg; else delete local.mw; }
    const s = {
      c: CAST.includes(G.S.id) ? G.S.id : 'dave',
      x: Math.round(pos.x * PX2U * 100) / 100, y: Math.round(pos.y * PX2U * 100) / 100,
      h: 7.6, r: DIR_YAW[dir] || 0, d2: dir, s: Math.round(Math.min(14, spd) * 10) / 10,
      w: myW(), nm: myName(), me: myId, nh: 1
    };
    // Fast packets (review item 6) carry only what changes at 10Hz; the
    // full state rides the 1.8s heartbeat and explicit full sends.
    // Receivers keep prior values for absent fields, and every field a
    // slim packet drops is read defensively by old clients, so a slim
    // packet cannot crash a V0.46 tab. ec rides along because the
    // empanada cart pattern is newest-push-wins, like item 4's cars.
    if (full) {
      s.iv = invIds(); s.fd = (G.S.found || []).length; s.mt = (G.S.met || []).length; s.wb = walletBal;
      Object.assign(s, local);
      if (G.cars && !TESTW && s.w === '') { const pk = []; for (let i = 0; i < G.cars.length; i++) { const c = G.cars[i]; if (c.t && !c.room) pk.push([i, Math.round(c.x * PX2U * 100) / 100, Math.round(c.y * PX2U * 100) / 100, c.dir, c.t, c.kind]); } if (pk.length) s.cp = pk; }
    } else {
      for (const k2 of ['say', 'rd', 'dr', 'cv', 'pr', 'u', 'ec', 'of', 'np', 'mtg']) if (k2 in local) s[k2] = local[k2];
    }
    return s;
  }
  function sendState(force, full) {
    const s = currentState(full); if (!s) return;
    const m = JSON.stringify(s);
    if (!force && m === lastSentJson) return;
    lastSentJson = m;
    const m2 = m.slice(0, -1) + ',"ts":' + Date.now() + '}';   // ts is injected after the change comparison, or every packet would differ (review item 2)
    for (const c of clients) if (c.connected) { try { c.publish(TOPIC + myId, m2, { qos: 0 }); } catch (e) {} }
  }
  async function connectNet() {
    try { await loadMqttLib(); } catch (e) { setTimeout(connectNet, 4000); return; }
    BROKERS.forEach((url, bi) => {
      try {
        const c = window.mqtt.connect(url, { clientId: 'e2w-' + myId, clean: true, connectTimeout: 6000, reconnectPeriod: 3000, keepalive: 20 });   // No Last Will (Harsh, Dec 2 2026): a will goodbye fired when a backgrounded tab's socket died, vanishing the player from everyone's screen; a real crash is now cleaned up by the silent peer expiry instead
        c.on('error', () => {});
        c.on('message', (t, pl) => onMsg(t, pl, bi));
        c.on('connect', () => { netOn = true; try { c.subscribe(TOPIC + '+', { qos: 0 }); } catch (e) {} sendState(true, true); });
        clients.push(c);
      } catch (e) {}
    });
    setInterval(() => { sendState(false); }, 100);   // sendState self-throttles: it only publishes when the state actually changed
    setInterval(() => {
      sendState(true, true);
      const now = Date.now();
      // 45s of silence before a peer fades out, and the fade is silent
      // (Harsh, Dec 2 2026): a backgrounded tab's timers throttle hard,
      // so the old 7s expiry dropped people who had only switched tabs.
      for (const [key, time] of recentVisits) if (now - time >= 300000) recentVisits.delete(key);
      for (const [key, time] of standby) if (now - time >= 45000) standby.delete(key);
      for (const [key, time] of goneAt) if (now - time >= 10000) goneAt.delete(key);
      for (const [pid, p] of peers) if (now - p.seen > 45000) dropPeer(pid, true);
      // Meeting catch-up: walking into La Oficina while a meeting is
      // already on (someone's state carries mtg) joins the same meeting.
      if (!netMeeting && myW() === '2d:oficina') { for (const p of peers.values()) if (p.mtg) { netMeeting = true; const G2 = window.E2Game; if (G2 && G2.callMeeting) G2.callMeeting(); break; } }
    }, 1800);
    const bye = () => { for (const c of clients) { try { c.publish(TOPIC + myId, '', { qos: 0 }); } catch (e) {} } };
    addEventListener('pagehide', bye); addEventListener('beforeunload', bye);
    // Going hidden is NOT leaving (Harsh, Dec 2 2026): the old handler
    // said goodbye on every tab switch, so the character vanished from
    // everyone's screen and the return spammed joined/left messages.
    // Stay in the world; on return, refresh everyone at once.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sendState(true, true); });
  }
  connectNet();

  /* ---------------- per-frame: remote players, names, bubbles, coins ---------------- */
  let lastCollect = performance.now();
  let lastFramePos = null, wasMoving = false, lastDir = 0;
  const netDriven = new Set();
  /* Snapshot interpolation (review item 2): each peer is sampled from its
     timestamped buffer behind real time by that peer's adaptive delay
     (see onMsg: ~170ms on a clean feed, up to 450ms on a bursty one).
     Past the newest sample the peer glides on its last heading with the
     speed decaying away, never a hard freeze followed by a jump.
     Senders without a ts keep the chase, with the factor written the
     frame-rate independent way. */
  function samplePeer(p, dt, nowMs) {
    const buf = p.buf || [];
    let nx = p.x, ny = p.y;
    if (buf.length) {
      const rt = nowMs - (p.delay || 170);
      while (buf.length > 2 && buf[1].t <= rt) buf.shift();
      const last = buf[buf.length - 1];
      if (buf.length === 1 || rt <= buf[0].t) { nx = buf[0].x; ny = buf[0].y; }
      else if (rt >= last.t) {
        const prev = buf.length > 1 ? buf[buf.length - 2] : last, span = Math.max(1, last.t - prev.t), ex = rt - last.t;
        let vx = (last.x - prev.x) / span * 1000, vy = (last.y - prev.y) / span * 1000;
        const sp = Math.hypot(vx, vy); if (sp > 420) { vx *= 420 / sp; vy *= 420 / sp; }
        const reach = 190 * (1 - Math.exp(-ex / 190));
        nx = last.x + vx / 1000 * reach; ny = last.y + vy / 1000 * reach;
      } else {
        for (let i = buf.length - 1; i > 0; i--) { if (buf[i - 1].t <= rt && rt <= buf[i].t) { const a = buf[i - 1], b = buf[i], f = (rt - a.t) / Math.max(1, b.t - a.t); nx = a.x + (b.x - a.x) * f; ny = a.y + (b.y - a.y) * f; break; } }
      }
      if (Math.hypot(nx - p.x, ny - p.y) > 600) { buf.length = 0; buf.push({ t: nowMs, x: p.tx, y: p.ty }); nx = p.tx; ny = p.ty; }
    } else {
      const kk = 1 - Math.exp(-dt * 10);
      nx = p.x + (p.tx - p.x) * kk; ny = p.y + (p.ty - p.y) * kk;
      if (Math.hypot(p.tx - p.x, p.ty - p.y) > 600) { nx = p.tx; ny = p.ty; }
    }
    if (dt > 0) { const rvx = (nx - p.x) / dt, rvy = (ny - p.y) / dt; p.vx = (p.vx || 0) + (rvx - (p.vx || 0)) * 0.45; p.vy = (p.vy || 0) + (rvy - (p.vy || 0)) * 0.45; }
    p.x = nx; p.y = ny;
    p.mv = Math.hypot(p.vx || 0, p.vy || 0) > 12 || p.spd > 0.4;
    if (p.mv) p.t += dt * 8;
    if (p.sayT > 0) p.sayT -= dt;
  }
  /* Name tags and speech bubbles are cached as small offscreen canvases
     (review item 11): measuring and wrapping text per peer per frame is
     too slow on mobile. SS is the supersample factor that keeps the
     cached text sharp under the game zoom. */
  const SS = 2, mctx = document.createElement('canvas').getContext('2d');
  const tagCache = new Map();
  function drawTag(g, cam, x, y, p, isMe) {
    const X = Math.round(x) - cam.x, Y = Math.round(y) - cam.y;
    const Zv = (window.E2Game && window.E2Game.view) ? window.E2Game.view().z : 3;
    const k = Math.min(3, Math.max(1, 3 / (Zv || 3)));
    if (!isMe) {
      const nm = p.nm || NAMES[p.c] || 'Player';
      const key = 'n|' + nm + '|' + k.toFixed(2);
      let e = tagCache.get(key);
      if (!e) {
        mctx.font = '700 ' + (7.5 * k) + 'px ui-rounded, system-ui, sans-serif';
        const tw = mctx.measureText(nm).width, pw2 = tw + 7 * k, ph2 = 10.5 * k;
        const cnv = document.createElement('canvas'); cnv.width = Math.max(1, Math.ceil(pw2 * SS)); cnv.height = Math.max(1, Math.ceil(ph2 * SS));
        const cx2 = cnv.getContext('2d'); cx2.scale(SS, SS);
        cx2.font = '700 ' + (7.5 * k) + 'px ui-rounded, system-ui, sans-serif'; cx2.textAlign = 'center'; cx2.textBaseline = 'middle';
        cx2.fillStyle = 'rgba(10,18,36,.55)'; cx2.beginPath(); cx2.roundRect(0, 0, pw2, ph2, 3 * k); cx2.fill();
        cx2.fillStyle = '#fff'; cx2.fillText(nm, pw2 / 2, ph2 / 2 + 0.5);
        e = { cnv, w: pw2, h: ph2 }; tagCache.set(key, e); if (tagCache.size > 80) tagCache.clear();
      }
      const py2 = Y - 40 - (k - 1) * 3;
      g.drawImage(e.cnv, X - e.w / 2, py2 - e.h / 2, e.w, e.h);
    }
    const say = isMe ? mySay : p.say, sayT = isMe ? mySayT : p.sayT;
    if (sayT > 0 && say) {
      const key = 's|' + say + '|' + k.toFixed(2);
      let e = tagCache.get(key);
      if (!e) {
        mctx.font = '600 ' + (7.5 * k) + 'px ui-rounded, system-ui, sans-serif';
        const words = say.split(' '), lines = []; let line = '';
        for (const w of words) { if (mctx.measureText(line + ' ' + w).width > 84 * (0.6 + 0.4 * k) && line) { lines.push(line); line = w; } else line = line ? line + ' ' + w : w; }
        if (line) lines.push(line);
        const wpx = Math.max(...lines.map(l => mctx.measureText(l).width)) + 6 * k + 4, hpx = lines.length * 9.5 * k + 5 * k;
        const cnv = document.createElement('canvas'); cnv.width = Math.max(1, Math.ceil(wpx * SS)); cnv.height = Math.max(1, Math.ceil((hpx + 3 * k) * SS));
        const cx2 = cnv.getContext('2d'); cx2.scale(SS, SS);
        cx2.font = '600 ' + (7.5 * k) + 'px ui-rounded, system-ui, sans-serif';
        cx2.fillStyle = 'rgba(255,255,255,.96)'; cx2.strokeStyle = 'rgba(15,30,60,.3)'; cx2.lineWidth = 0.7 * k;
        cx2.beginPath(); cx2.roundRect(0, 0, wpx, hpx, 3.5 * k); cx2.fill(); cx2.stroke();
        cx2.beginPath(); cx2.moveTo(wpx / 2 - 2.5 * k, hpx - 0.5); cx2.lineTo(wpx / 2 + 2.5 * k, hpx - 0.5); cx2.lineTo(wpx / 2, hpx + 3 * k); cx2.closePath(); cx2.fill();
        cx2.fillStyle = '#0f1e3c'; cx2.textAlign = 'center'; cx2.textBaseline = 'middle';
        lines.forEach((l, i) => cx2.fillText(l, wpx / 2, 2.5 * k + (i + 0.5) * 9.5 * k));
        e = { cnv, w: wpx, h: hpx }; tagCache.set(key, e); if (tagCache.size > 80) tagCache.clear();
      }
      g.drawImage(e.cnv, X - e.w / 2, Y - 48 - e.h - (k - 1) * 6, e.w, e.h + 3 * k);
    }
  }
  window.E2PongUrl = () => 'https://openarcade.lol/pong/?room=e2arcade2d&n=' + encodeURIComponent(myName());
  window.E2NetSyncCustoms = (body, accent) => {
    local.mtc = [body, accent, Date.now()];
    sendState(true, true);
  };
  window.E2NetSyncOutfit = (lookId) => {
    local.of = lookId || '';
    sendState(true, true);
  };
  const tagQueue = [];
  window.E2Net = {
    post: (who, text) => addFeed(who, text),
    syncCustoms: window.E2NetSyncCustoms,
    syncOutfit: window.E2NetSyncOutfit,
    flushTags(g2) { for (const e of tagQueue) { if (e.meSay) { const G = window.E2Game; if (!G) continue; const mp = myPos() || G.P; const mc = G.P.car || G.P.ride, ml = mc && (mc.balloon || mc.fly) ? (mc._lift || 0) : 0; drawTag(g2, e.cam, mp.x, mp.y - ml, null, true); } else drawTag(g2, e.cam, e.x, e.y, e.p, e.isMe); } tagQueue.length = 0; },
    collect(list, drawChar, g, cam) {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastCollect) / 1000); lastCollect = now;
      if (mySayT > 0) mySayT -= dt;
      const G = window.E2Game;
      // coins always rain (they fade fast); peers render only when they share your world: the same room, or both outdoors
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i]; c.age += dt; c.vy += 60 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
        if (c.age > 1.7) { coins.splice(i, 1); continue; }
        const cc = c;   // capture the coin itself: the old closure indexed coins[ci] at draw time, after splices (review item 17)
        list.push({ y: 1e7 + i, draw: () => {
          const X = Math.round(cc.x) - cam.x, Y = Math.round(cc.y) - cam.y;
          g.globalAlpha = cc.age > 1.3 ? Math.max(0, 1 - (cc.age - 1.3) / 0.4) : 1;
          const r = 2.6 * Math.abs(Math.cos(cc.age * 9 + cc.spin)) + 0.8;
          g.fillStyle = '#f6c945'; g.strokeStyle = '#a8741a'; g.lineWidth = 0.6;
          g.beginPath(); g.ellipse(X, Y, r, 3.1, 0, 0, 7); g.fill(); g.stroke();
          g.globalAlpha = 1;
        } });
      }
      if (!G) return;
      const mw = myW();
      const nowMs = Date.now();
      for (const p of peers.values()) samplePeer(p, dt, nowMs);
      // An immediate extra packet when I start, stop or turn (review item 2)
      if (G.P) { const mp2 = myPos(); if (mp2) { const mvNow = lastFramePos ? Math.hypot(mp2.x - lastFramePos.x, mp2.y - lastFramePos.y) > 0.5 : false; const dirNow = G.P.car ? G.P.car.dir : G.P.dir; if (mvNow !== wasMoving || (mvNow && dirNow !== lastDir)) { try { sendState(false); } catch (e) {} } wasMoving = mvNow; lastDir = dirNow; lastFramePos = { x: mp2.x, y: mp2.y }; } }
      if (G.cars) {
        for (const ci of netDriven) { const c = G.cars[ci]; if (c && c !== G.P.car) { c.remote = null; c.v = 0; c.ix = 0; c.iy = 0; } }
        netDriven.clear();
        for (const [pid, p] of peers) {
          if ((p.w || '') !== mw || !(p.cv >= 0)) continue;
          const c = G.cars[p.cv]; if (!c || c === G.P.car) continue;
          c.remote = pid; netDriven.add(p.cv);
          // The car's room follows its driver (Dave, Nov 25 2026: a garage tractor driven outside never rendered for other players, because room was a local-only state). Peers in this loop share my world, so the car lives where I live: outdoors it has no room, indoors it takes this room.
          c.room = mw === '' ? null : ((window.E2World && E2World.ROOMS && E2World.ROOMS[mw.slice(3)]) || c.room);
          // The car sits on its driver's interpolated position and takes
          // the driver's sampled velocity (review items 2 and 3):
          // frame-rate independent, and drawCar's diagonal test now reads
          // a true unit heading instead of a per-frame displacement.
          c.x = p.x; c.y = p.y;
          c.dir = p.dir;
          c.v = Math.hypot(p.vx || 0, p.vy || 0);
          c.ix = c.v > 2 ? (p.vx || 0) / c.v : 0; c.iy = c.v > 2 ? (p.vy || 0) / c.v : 0;
          if (c.kind === 'monster' && Math.abs(c.v) > 20) { if (G.squishAt) G.squishAt(c.x, c.y, 34); if (G.treeAt) G.treeAt(c.x, c.y); if (G.carAt) G.carAt(c.x, c.y); }
        }
      }
      const tr = g.getTransform();
      const vwU = tr.a ? g.canvas.width / tr.a : 480, vhU = tr.a ? g.canvas.height / tr.a : 320;
      for (const [pid, p] of peers) {
        if ((p.w || '') !== mw) continue;
        let ax = p.x, ay = p.y;
        if ((p.cv >= 0 || p.pr >= 0) && G.cars) { const carA = G.cars[p.cv >= 0 ? p.cv : p.pr]; if (carA) { ax = carA.x; ay = carA.y; if (p.pr >= 0) { let seated = false; if (G.rideSeats) { let si = 0; for (const [pid2, q] of peers) if (pid2 !== pid && q.pr === p.pr && pid2 < pid) si++; if (G.P && G.P.ride === carA && myId < pid) si++; const st = G.rideSeats(carA); if (st && st.length) { const so = st[Math.min(si, st.length - 1)]; ax = carA.x + so[0]; ay = carA.y + so[1]; seated = true; } } if (!seated) { let drv = null; for (const q of peers.values()) if (q.cv === p.pr) { drv = q; break; } if (drv) { ax = carA.x + (p.x - drv.x); ay = carA.y + (p.y - drv.y); } else if (G.P && G.P.car === carA) { const mp = myPos(); if (mp) { ax = carA.x + (p.x - mp.x); ay = carA.y + (p.y - mp.y); } } } } } }
        if (p.x < cam.x - 40 || p.y < cam.y - 60 || p.x > cam.x + vwU + 40 || p.y > cam.y + vhU + 60) continue;
        list.push({ y: ((p.cv >= 0 || p.pr >= 0) && ((G.cars || [])[p.cv >= 0 ? p.cv : p.pr] || {}).balloon || ((G.cars || [])[p.cv >= 0 ? p.cv : p.pr] || {}).fly) ? 99999 : (p.pr >= 0 && (G.cars || [])[p.pr] ? (G.cars || [])[p.pr].y + 8 : p.y + ((p.cv >= 0 || p.pr >= 0) ? 8 : 0.05)), draw: () => { const car = (p.cv >= 0 ? (G.cars || [])[p.cv] : p.pr >= 0 ? (G.cars || [])[p.pr] : null), lift = car && (car.balloon || car.fly) ? (car._lift || 0) : 0; if (p.cv >= 0 || p.pr >= 0) { if (G.drawHead) { if (p.pr >= 0) G.drawHead(p.c, car ? car.dir : p.dir, Math.round(ax) - cam.x, Math.round(ay) - cam.y - ((car && car.kind === 'plane' ? 2 : car && (car.balloon || car.fly) ? 18 : car && (car.kind === 'rickshaw' || car.kind === 'bike') ? 24 : car && car.kind === 'cigarette' ? 2 : car && car.kind === 'tractor' ? 2 : car && car.kind === 'monster' ? 2 : 13) + lift), car && car.kind === 'monster' ? 13 : 19); else { const cd = car ? car.dir : p.dir, dk = car && car.ix !== undefined && Math.abs(car.ix) > .25 ? (car.ix > 0 ? 2 : 1) : cd, cigSeat = car && car.kind === 'cigarette' ? (G.cigSeatAt ? G.cigSeatAt(car) : G.seatAt ? G.seatAt(car, 3, 3.5, true) : null) : null, ferrySeat = car && car.kind === 'ferry' && G.ferrySeatAt ? G.ferrySeatAt(car) : null, planeSeat = car && car.kind === 'plane' && G.seatAt ? G.seatAt(car, 3, 0) : null, tracSeat = car && car.kind === 'tractor' && G.seatAt ? G.seatAt(car, -4, 0) : null; G.drawHead(p.c, p.dir, Math.round(car ? car.x : p.x) - cam.x + (tracSeat ? Math.round(tracSeat[0] - car.x) : planeSeat ? Math.round(planeSeat[0] - car.x) : cigSeat ? Math.round(cigSeat[0] - car.x) : car && car.kind === 'rickshaw' ? (cd === 1 ? 10 : cd === 2 ? -10 : 0) : car && car.kind === 'foodtruck' ? (p.dir === 2 ? 48 : -48) : ferrySeat ? Math.round(ferrySeat[0] - car.x) : car && car.kind === 'ferry' ? (dk === 2 ? 30 : -30) : 0), Math.round(car ? car.y : p.y) - cam.y - (tracSeat ? Math.round(car.y - tracSeat[1]) + (car.dir === 0 ? 13 : 7) : planeSeat ? Math.round(car.y - planeSeat[1] + lift) : cigSeat ? Math.round(car.y - cigSeat[1]) : car && (car.balloon || car.fly) ? 18 + lift : car && car.kind === 'foodtruck' ? 50 : ferrySeat ? Math.round(car.y - ferrySeat[1]) : car && car.kind === 'ferry' ? 34 : car && car.kind === 'monster' ? (cd === 0 || cd === 3 ? 47 : 52) : car && car.kind === 'rickshaw' ? 26 : 13), car && car.balloon ? 17 : car && car.kind === 'monster' ? 13 : 19); } } else drawChar(p.c, p.x, p.y - 10, p.dir, 0, false, false, p.of || ''); tagQueue.push({ cam, x: ax, y: ay + 18 - lift, p, isMe: false }); } else { drawChar(p.c, p.x, p.y, p.dir, p.mv ? (p.t | 0) % 4 : 0, false, p.mv, p.of || ''); tagQueue.push({ cam, x: p.x, y: p.y, p, isMe: false }); } } });

      }
      if (mySayT > 0 && mySay) tagQueue.push({ cam, meSay: true });
    }
  };
  window.E2TipSend = n => { const v = Math.round(parseFloat(n) || 0); if (v > 0) { if (!gpTok()) { needLogin('send real Tippy tips'); return; } realRain(v); } };
  /* E2 Radio requests: ask G Love (in the talk panel) and the request rides
     the presence as rd, so every player hears it, island wide. */
  window.E2RadioRequest = key => {
    local.rd = { k: key, t: Date.now() };
    if (window.E2RadioPlay) E2RadioPlay(key, myName());
    try { sendState(true); } catch (e) {}
  };
  /* Full screen toggle (V0.70). Inside the Open Arcade viewer the viewer
     owns the real state (native fullscreen, or theater mode on iPhone where
     element fullscreen does not exist), so the tap is handed to the parent
     page and only falls back to a local request if the parent does not act.
     Played directly, the game toggles its own fullscreen. */
  const bFullEl = document.getElementById('bFull');
  if (bFullEl) bFullEl.addEventListener('click', () => {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl) { const ex = document.exitFullscreen || document.webkitExitFullscreen; if (ex) ex.call(document); return; }
    const local = () => { const el = document.documentElement, r = el.requestFullscreen || el.webkitRequestFullscreen; if (r) { try { const p = r.call(el); if (p && p.catch) p.catch(() => {}); } catch (e) {} } };
    if (window.parent !== window) {
      let acked = false;
      const onAck = e => { if (e.data && e.data.type === 'e2fs-ack') acked = true; };
      window.addEventListener('message', onAck);
      try { window.parent.postMessage({ type: 'e2fs-toggle' }, '*'); } catch (e) {}
      setTimeout(() => {
        window.removeEventListener('message', onAck);
        if (acked) return;
        if (document.fullscreenElement || document.webkitFullscreenElement) return;
        try { const pd = window.parent.document; if (pd && (pd.fullscreenElement || pd.webkitFullscreenElement || (pd.body && pd.body.classList.contains('theater')))) return; } catch (e) {}
        local();
      }, 450);
    } else local();
  });
  // Character ids currently played by REAL people (Dave, Nov 22 2026: the
  // NPC talk panel "should not show for REAL players"). game.js uses this to
  // keep a character's NPC twin out of sight and out of the talk rotation
  // while the real person is in the world.
  window.E2LiveChars = () => { if (!liveCharsCache) { const s = new Set(); for (const p of peers.values()) if (p.cOK) s.add(p.c); liveCharsCache = s; } return liveCharsCache; };
  window.E2NetDbg = { peers, get net() { return netOn; }, get myId() { return myId; }, get coins() { return coins.length; }, inject: (topic, payload) => onMsg(topic, payload), openChat, myPos, state: () => currentState(), myW, radioRequest: window.E2RadioRequest };
})();
