/* E2 World 2D in VR and AR (Nov 30 2026, Dave's order): a theater mode for
   the flat game. Entry is by gold button only (Dave, Nov 30 2026, after a
   tap-anywhere build threw him into the headset the moment he picked a
   character): every page that loads this file, the flat game at
   /e2world2d/ and the /e2worldvr/ and /e2worldar/ shells alike, boots
   into the normal 2D browser game first, and the gold Enter VR and
   Enter AR buttons at the top of the page are the ONLY things that can
   start a WebXR session. Inside the session a big screen floats in
   front of the player. The screen shows the
   game's own canvas, composited each frame with the game's HUD overlays
   (place name, prompt, dialogue, banner, map) so talking, prompts and the
   map all stay readable in the headset. The 2D canvas alone would hide
   those, because they are page elements layered over the canvas.

   DIORAMA TABLE (Dave picked the mock-up, Dec 1 2026): the theater
   is a warm, cozy lounge at dusk. The cinema screen hangs straight
   ahead, and at the player's left a round wooden table holds the
   world map as a living miniature, a board on the tabletop with a
   gold marker showing where his character stands. The board sits
   at one steady size (Dec 2 2026: an earlier glance-to-grow build
   kept resizing it while Dave played, which he found distracting,
   so the resizing is gone). In AR the lounge furniture disappears
   into his real room, but the same virtual table, board and marker
   stay at his left.

   Controller input is translated into the same synthetic keyboard events
   pad.js produces, so every system in the game hears it identically:
     thumbstick (either hand)  walk (arrows), full tilt runs (Shift)
     trigger (button 0)        hold E: talk, open, drive, sail, advance
     A / X (button 4)          hold E as well
     thumbstick click (btn 3)  Space
     squeeze (button 1)        M: map open and close
     B / Y (button 5)          Escape: back out, close overlays
     trigger aimed at the screen and pressed: a tap on the page at
     that spot (profile, chat, dialogue choices, buttons), because
     select presses whose ray hits the screen become real clicks
     instead of E. A trigger press aimed anywhere else still holds E.
     Each controller carries a visible gold laser with a cursor dot
     where it lands (Dec 2 2026), so the player can see what he is
     aiming at, and the profile menu, chat panel and people panel
     are painted onto the screen when open, so what he opens in the
     headset is actually visible in the headset.
   In AR the theater room disappears and the screen floats in the real
   room. Entering VR from the title screen starts the last character
   automatically, so nobody has to tap the picker inside the headset.
   On hardware without WebXR the direct URL just loads the flat game. */
import * as THREE from 'three';

const gameCv = document.getElementById('game');
if (!gameCv) throw new Error('vr.js: no #game canvas');

/* ---------- synthetic keys, same convention as pad.js ---------- */
const held = {};
function keyDown(key) {
  if (!held[key]) {
    held[key] = true;
    window.dispatchEvent(new KeyboardEvent('keydown', { key: key, bubbles: true }));
  }
}
function keyUp(key) {
  if (held[key]) {
    delete held[key];
    window.dispatchEvent(new KeyboardEvent('keyup', { key: key, bubbles: true }));
  }
}
function keyPulse(key, mods) {
  window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: key, bubbles: true }, mods || {})));
  window.dispatchEvent(new KeyboardEvent('keyup', Object.assign({ key: key, bubbles: true }, mods || {})));
}
function zoomPulse(key) { keyPulse(key, { ctrlKey: true }); }
function releaseAll() { for (const k in held) keyUp(k); }

/* ---------- composite: game canvas plus HUD overlays ---------- */
const comp = document.createElement('canvas');
const cg = comp.getContext('2d');
const $ = id => document.getElementById(id);

function vis(el) {
  if (!el || el.hidden) return false;
  const cs = getComputedStyle(el);
  return cs.display !== 'none' && cs.visibility !== 'hidden';
}
function wrapText(text, x, y, maxW, lh, maxLines) {
  const words = String(text).split(/\s+/).filter(Boolean);
  let line = '', lines = 0;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (cg.measureText(test).width > maxW && line) {
      cg.fillText(line, x, y); y += lh; lines++;
      if (lines >= maxLines) return y;
      line = w;
    } else line = test;
  }
  if (line) { cg.fillText(line, x, y); y += lh; }
  return y;
}
function rr(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  cg.beginPath();
  cg.moveTo(x + r, y);
  cg.arcTo(x + w, y, x + w, y + h, r);
  cg.arcTo(x + w, y + h, x, y + h, r);
  cg.arcTo(x, y + h, x, y, r);
  cg.arcTo(x, y, x + w, y, r);
  cg.closePath();
}

/* ---------- top right navigation helpers for the composite ---------- */
let faceCache = { url: null, img: null };
function faceImgFor(el) {
  let url = null;
  try {
    const bg = getComputedStyle(el).backgroundImage || '';
    const m = bg.match(/url\(["']?([\s\S]*?)["']?\)/);
    if (m && m[1] && m[1] !== 'none') url = m[1];
  } catch (e) {}
  if (!url) return null;
  if (faceCache.url !== url) {
    const img = new Image();
    img.src = url;
    faceCache = { url: url, img: img };
  }
  const img = faceCache.img;
  return (img && img.complete && img.naturalWidth) ? img : null;
}
function drawBtnIcon(el, X, Y) {
  const svg = el.querySelector('svg');
  if (!svg) return;
  const sr = svg.getBoundingClientRect();
  if (sr.width < 2 || sr.height < 2) return;
  const vb = (svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width) || 24;
  const s = X(sr.width) / vb;
  cg.save();
  cg.translate(X(sr.left), Y(sr.top));
  cg.scale(s, s);
  cg.strokeStyle = el.classList.contains('off') ? 'rgba(255,255,255,.45)' : '#fff';
  cg.lineWidth = X(2) / s;
  cg.lineCap = 'round'; cg.lineJoin = 'round';
  for (const node of svg.querySelectorAll('path, circle')) {
    if (node.tagName.toLowerCase() === 'circle') {
      cg.beginPath();
      cg.arc(parseFloat(node.getAttribute('cx') || 0), parseFloat(node.getAttribute('cy') || 0), parseFloat(node.getAttribute('r') || 0), 0, 7);
      cg.stroke();
    } else {
      const d = node.getAttribute('d');
      if (d) cg.stroke(new Path2D(d));
    }
  }
  cg.restore();
}
function drawBtnBadges(el, X, Y) {
  for (const bdg of el.querySelectorAll('.bdg, b')) {
    if (!vis(bdg)) continue;
    const txt = bdg.textContent.trim();
    if (!txt) continue;
    const r = bdg.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const x = X(r.left), y = Y(r.top), w = X(r.width), h = Y(r.height);
    const gold = bdg.tagName === 'B';
    rr(x, y, w, h, h / 2);
    cg.fillStyle = gold ? '#f6c945' : '#e0302f'; cg.fill();
    if (gold) { cg.lineWidth = X(2); cg.strokeStyle = '#10182c'; cg.stroke(); }
    cg.font = '800 ' + X(11) + 'px system-ui, sans-serif';
    cg.fillStyle = gold ? '#231a02' : '#fff'; cg.textAlign = 'center'; cg.textBaseline = 'middle';
    cg.fillText(txt, x + w / 2, y + h / 2 + X(0.5));
  }
}

/* ---------- generic open panel painter ----------
   The profile dropdown, the chat panel and the people panel are page
   elements layered over the game canvas, so the bare canvas texture
   never showed them: in the headset Dave could tap his profile open
   and see nothing at all (Dec 2 2026). This painter walks an open
   panel's live DOM and repaints it onto the composite at the real
   rectangles: the panel's own background first, then every visible
   descendant's background, border, image, SVG icon and text, in
   document order so children land on top of their parents. */
function panelIsOpen(el) {
  if (!el) return false;
  if (el.classList && el.classList.contains('open')) return true;
  return vis(el);
}
function drawSvgIcon(el, X, Y, color) {
  const svg = el.querySelector ? el.querySelector('svg') : null;
  if (!svg) return;
  const sr = svg.getBoundingClientRect();
  if (sr.width < 2 || sr.height < 2) return;
  const vb = (svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width) || 24;
  const s = X(sr.width) / vb;
  cg.save();
  cg.translate(X(sr.left), Y(sr.top));
  cg.scale(s, s);
  cg.lineCap = 'round'; cg.lineJoin = 'round';
  for (const node of svg.querySelectorAll('path, circle, rect')) {
    const tag = node.tagName.toLowerCase();
    const fillAttr = node.getAttribute('fill');
    const useFill = fillAttr && fillAttr !== 'none';
    if (tag === 'circle') {
      cg.beginPath();
      cg.arc(parseFloat(node.getAttribute('cx') || 0), parseFloat(node.getAttribute('cy') || 0), parseFloat(node.getAttribute('r') || 0), 0, 7);
      if (useFill) { cg.fillStyle = color; cg.fill(); } else { cg.strokeStyle = color; cg.lineWidth = parseFloat(node.getAttribute('stroke-width') || 2); cg.stroke(); }
    } else if (tag === 'rect') {
      const rx = parseFloat(node.getAttribute('x') || 0), ry2 = parseFloat(node.getAttribute('y') || 0);
      const rw = parseFloat(node.getAttribute('width') || 0), rh = parseFloat(node.getAttribute('height') || 0);
      if (useFill) { cg.fillStyle = color; cg.fillRect(rx, ry2, rw, rh); } else { cg.strokeStyle = color; cg.lineWidth = parseFloat(node.getAttribute('stroke-width') || 2); cg.strokeRect(rx, ry2, rw, rh); }
    } else {
      const d = node.getAttribute('d');
      if (!d) continue;
      const p = new Path2D(d);
      if (useFill) { cg.fillStyle = color; cg.fill(p); } else { cg.strokeStyle = color; cg.lineWidth = parseFloat(node.getAttribute('stroke-width') || 2); cg.stroke(p); }
    }
  }
  cg.restore();
}
function drawPanelText(el, txt, x, y, w, h, X, Y, cs) {
  const fs = parseFloat(cs.fontSize) || 14;
  let lh = parseFloat(cs.lineHeight);
  if (!isFinite(lh) || lh <= 0) lh = fs * 1.3;
  cg.font = (cs.fontWeight || '400') + ' ' + X(fs) + 'px ' + (cs.fontFamily || 'system-ui, sans-serif');
  cg.fillStyle = cs.color || '#23262b';
  const padL = X(parseFloat(cs.paddingLeft) || 0), padR = X(parseFloat(cs.paddingRight) || 0);
  const padT = X(parseFloat(cs.paddingTop) || 0);
  const align = cs.textAlign || 'left';
  if (h <= X(lh) * 1.7) {
    cg.textBaseline = 'middle';
    if (align === 'center') { cg.textAlign = 'center'; cg.fillText(txt, x + w / 2, y + h / 2, Math.max(4, w - padL - padR)); }
    else if (align === 'right' || align === 'end') { cg.textAlign = 'right'; cg.fillText(txt, x + w - padR, y + h / 2, Math.max(4, w - padL - padR)); }
    else { cg.textAlign = 'left'; cg.fillText(txt, x + padL, y + h / 2, Math.max(4, w - padL - padR)); }
  } else {
    cg.textAlign = 'left'; cg.textBaseline = 'top';
    const maxLines = Math.max(1, Math.floor((h - padT) / X(lh)));
    wrapText(txt, x + padL, y + padT, Math.max(8, w - padL - padR), X(lh), maxLines);
  }
}
function drawPanel(root, X, Y) {
  if (!panelIsOpen(root)) return;
  const R = el => el.getBoundingClientRect();
  const rootR = R(root);
  if (rootR.width < 4 || rootR.height < 4) return;
  const rx = X(rootR.left), ry = Y(rootR.top), rw = X(rootR.width), rh = Y(rootR.height);
  const rootCs = getComputedStyle(root);
  const rootRad = Math.min(X(parseFloat(rootCs.borderTopLeftRadius) || 0), rh / 2, rw / 2);
  cg.save();
  rr(rx, ry, rw, rh, rootRad); cg.clip();
  let bg = rootCs.backgroundColor || '';
  if (!bg || /rgba\(0, 0, 0, 0\)|transparent/.test(bg)) bg = 'rgba(248,250,248,.94)';
  cg.fillStyle = bg; cg.fillRect(rx, ry, rw, rh);
  const nodes = [root].concat(Array.from(root.querySelectorAll('*')));
  for (const el of nodes) {
    if (el !== root && !vis(el)) continue;
    const r = R(el);
    if (r.width < 1 || r.height < 1) continue;
    const x = X(r.left), y = Y(r.top), w = X(r.width), h = Y(r.height);
    const cs = getComputedStyle(el);
    if (el !== root) {
      const ebg = cs.backgroundColor;
      if (ebg && !/rgba\(0, 0, 0, 0\)|transparent/.test(ebg)) {
        const rad = Math.min(X(parseFloat(cs.borderTopLeftRadius) || 0), h / 2, w / 2);
        rr(x, y, w, h, rad); cg.fillStyle = ebg; cg.fill();
      }
      const bw = parseFloat(cs.borderTopWidth) || 0;
      const bc = cs.borderTopColor || '';
      if (bw > 0 && bc && !/rgba\(0, 0, 0, 0\)/.test(bc)) {
        const rad = Math.min(X(parseFloat(cs.borderTopLeftRadius) || 0), h / 2, w / 2);
        rr(x, y, w, h, rad); cg.lineWidth = X(bw); cg.strokeStyle = bc; cg.stroke();
      }
    }
    if (el.tagName === 'IMG') {
      if (el.complete && el.naturalWidth) {
        cg.save();
        const rad = parseFloat(cs.borderTopLeftRadius) || 0;
        if (rad >= r.width / 2 - 1) { cg.beginPath(); cg.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, 7); }
        else rr(x, y, w, h, Math.min(X(rad), h / 2, w / 2));
        cg.clip(); cg.drawImage(el, x, y, w, h);
        cg.restore();
      }
      continue;
    }
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
      const txt = el.value || el.getAttribute('placeholder') || '';
      if (txt) drawPanelText(el, txt, x, y, w, h, X, Y, cs);
      continue;
    }
    if (el.querySelector && el.querySelector('svg')) drawSvgIcon(el, X, Y, cs.color || '#23262b');
    let txt = '';
    for (const n of el.childNodes) if (n.nodeType === 3) txt += n.textContent;
    txt = txt.replace(/\s+/g, ' ').trim();
    if (txt) drawPanelText(el, txt, x, y, w, h, X, Y, cs);
    if (el.classList && el.classList.contains('prow') && !el.classList.contains('pmMusicRow')) {
      cg.font = '400 ' + X(25) + 'px system-ui, sans-serif';
      cg.fillStyle = '#9aa0a6'; cg.textAlign = 'right'; cg.textBaseline = 'middle';
      cg.fillText('\u203A', x + w - X(10), y + h / 2);
    }
  }
  cg.restore();
  const rbw = parseFloat(rootCs.borderTopWidth) || 0;
  const rbc = rootCs.borderTopColor || '';
  if (rbw > 0 && rbc && !/rgba\(0, 0, 0, 0\)/.test(rbc)) {
    rr(rx, ry, rw, rh, rootRad); cg.lineWidth = X(rbw); cg.strokeStyle = rbc; cg.stroke();
  }
}

function drawComposite() {
  const W = gameCv.width, H = gameCv.height;
  if (!W || !H) return;
  if (comp.width !== W || comp.height !== H) { comp.width = W; comp.height = H; }
  const rect = gameCv.getBoundingClientRect();
  const k = W / (rect.width || window.innerWidth || W); // CSS px to canvas px
  const X = v => v * k, Y = v => v * k;
  const R = el => el.getBoundingClientRect();

  const grad = cg.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#2b6cc4'); grad.addColorStop(1, '#123a75');
  cg.fillStyle = grad; cg.fillRect(0, 0, W, H);
  cg.drawImage(gameCv, 0, 0);

  /* map overlay: image, rail and sky canvases already carry the zoom and
     pan in their on-screen rectangles, so drawing each into its own rect
     reproduces the flat view. Pins are tiny page sprites and are skipped. */
  const map = $('map');
  if (vis(map)) {
    cg.fillStyle = 'rgba(8,18,40,.72)'; cg.fillRect(0, 0, W, H);
    const sky = $('mapSky'), rail = $('mapRail'), img = $('mapImg');
    if (vis(sky)) cg.drawImage(sky, X(R(sky).left), Y(R(sky).top), X(R(sky).width), Y(R(sky).height));
    else if (img && img.complete && img.naturalWidth) {
      const r = R(img);
      cg.drawImage(img, X(r.left), Y(r.top), X(r.width), Y(r.height));
    }
    if (vis(rail)) cg.drawImage(rail, X(R(rail).left), Y(R(rail).top), X(R(rail).width), Y(R(rail).height));
    const dot = $('mapDot');
    if (vis(dot)) {
      const r = R(dot), cxp = X(r.left + r.width / 2), cyp = Y(r.top + r.height / 2), rad = X(11);
      cg.beginPath(); cg.arc(cxp, cyp, rad, 0, 7); cg.fillStyle = '#ffd23f'; cg.fill();
      cg.lineWidth = X(3); cg.strokeStyle = '#fff'; cg.stroke();
    }
    const here = $('mapHere');
    if (vis(here) && here.textContent.trim()) {
      const r = R(here);
      cg.font = '800 ' + X(14) + 'px system-ui, sans-serif';
      cg.fillStyle = '#ffd23f'; cg.textAlign = 'left'; cg.textBaseline = 'top';
      cg.fillText(here.textContent.trim(), X(r.left), Y(r.top));
    }
  }

  /* lookout scope */
  const lookout = $('lookout');
  if (vis(lookout)) {
    cg.fillStyle = 'rgba(12,28,56,.9)'; cg.fillRect(0, 0, W, H);
    const lc = $('lookoutCv'), box = $('lookoutBox');
    if (lc && box) { const r = R(box); cg.drawImage(lc, X(r.left), Y(r.top), X(r.width), Y(r.height)); }
  }

  /* place name and progress, top left */
  for (const id of ['place', 'prog']) {
    const el = $(id);
    if (vis(el) && el.textContent.trim()) {
      const r = R(el);
      cg.font = '800 ' + X(id === 'place' ? 16 : 13) + 'px system-ui, sans-serif';
      cg.fillStyle = '#fff'; cg.textAlign = 'left'; cg.textBaseline = 'top';
      cg.shadowColor = 'rgba(6,20,40,.65)'; cg.shadowBlur = X(6);
      cg.fillText(el.textContent.trim(), X(r.left), X(0) + Y(r.top));
      cg.shadowBlur = 0;
    }
  }

  /* top right navigation row: chat, people, map, full screen and the
     profile face. Drawn from the live DOM at their real rectangles so
     the headset shows the same navigation the flat page shows (Dave,
     Dec 1 2026: his profile and chats simply did not exist in VR
     before this, because the composite never drew them). */
  const hudR = $('hudR');
  if (hudR && vis(hudR)) {
    for (const el of hudR.children) {
      if (!vis(el)) continue;
      const r = R(el);
      if (r.width < 2 || r.height < 2) continue;
      const x = X(r.left), y = Y(r.top), w = X(r.width), h = Y(r.height);
      if (el.id === 'bFace') {
        cg.save();
        cg.beginPath(); cg.arc(x + w / 2, y + h / 2, w / 2, 0, 7); cg.clip();
        cg.fillStyle = '#8fd0f6'; cg.fillRect(x, y, w, h);
        const fimg = faceImgFor(el);
        if (fimg) cg.drawImage(fimg, x, y, w, h);
        cg.restore();
        cg.beginPath(); cg.arc(x + w / 2, y + h / 2, Math.max(1, w / 2 - X(1)), 0, 7);
        cg.lineWidth = X(2); cg.strokeStyle = '#fff'; cg.stroke();
      } else {
        rr(x, y, w, h, h / 2);
        cg.fillStyle = 'rgba(20,44,88,.56)'; cg.fill();
        cg.lineWidth = X(1); cg.strokeStyle = 'rgba(255,255,255,.16)'; cg.stroke();
        drawBtnIcon(el, X, Y);
        drawBtnBadges(el, X, Y);
      }
    }
  }

  /* banner: place announcements */
  const banner = $('banner');
  if (banner && banner.classList.contains('on')) {
    const small = banner.querySelector('small'), big = banner.querySelector('b');
    const cxp = W / 2, y0 = H * 0.16;
    cg.textAlign = 'center'; cg.textBaseline = 'top';
    if (small && small.textContent.trim()) {
      cg.font = '800 ' + X(13) + 'px system-ui, sans-serif'; cg.fillStyle = '#ffd23f';
      cg.fillText(small.textContent.trim().toUpperCase(), cxp, y0);
    }
    if (big && big.textContent.trim()) {
      cg.font = '900 ' + X(38) + 'px system-ui, sans-serif'; cg.fillStyle = '#fff';
      cg.shadowColor = 'rgba(0,0,0,.5)'; cg.shadowBlur = X(10);
      cg.fillText(big.textContent.trim(), cxp, y0 + X(20));
      cg.shadowBlur = 0;
    }
  }

  /* action prompt, bottom center */
  const prompt = $('prompt');
  if (vis(prompt) && prompt.textContent.trim()) {
    const r = R(prompt), txt = prompt.textContent.replace(/\s+/g, ' ').trim();
    cg.font = '700 ' + X(16) + 'px system-ui, sans-serif';
    const w = cg.measureText(txt).width + X(36), h = X(44);
    const x = X(r.left + r.width / 2) - w / 2, y = Y(r.top + r.height / 2) - h / 2;
    rr(x, y, w, h, h / 2); cg.fillStyle = 'rgba(20,44,88,.78)'; cg.fill();
    cg.lineWidth = X(1); cg.strokeStyle = 'rgba(255,255,255,.25)'; cg.stroke();
    cg.fillStyle = '#fff'; cg.textAlign = 'center'; cg.textBaseline = 'middle';
    cg.fillText(txt, X(r.left + r.width / 2), Y(r.top + r.height / 2));
  }

  /* dialogue bar */
  const dialog = $('dialog');
  if (vis(dialog)) {
    const r = R(dialog);
    const x = X(r.left), y = Y(r.top), w = X(r.width), h = Y(r.height);
    rr(x, y, w, h, X(24)); cg.fillStyle = 'rgba(16,34,70,.94)'; cg.fill();
    cg.lineWidth = X(1); cg.strokeStyle = 'rgba(255,255,255,.16)'; cg.stroke();
    const face = $('dFace');
    if (face && face.complete && face.naturalWidth) {
      const fr = R(face);
      cg.save();
      cg.beginPath(); cg.arc(X(fr.left + fr.width / 2), Y(fr.top + fr.height / 2), X(fr.width / 2), 0, 7);
      cg.clip(); cg.drawImage(face, X(fr.left), Y(fr.top), X(fr.width), Y(fr.height));
      cg.restore();
    }
    const name = $('dName'), text = $('dText');
    const tx = x + X(100);
    if (name && name.textContent.trim()) {
      cg.font = '900 ' + X(15) + 'px system-ui, sans-serif'; cg.fillStyle = '#ffd23f';
      cg.textAlign = 'left'; cg.textBaseline = 'top';
      cg.fillText(name.textContent.trim().toUpperCase(), tx, y + X(14));
    }
    if (text && text.textContent.trim()) {
      cg.font = '600 ' + X(18) + 'px system-ui, sans-serif'; cg.fillStyle = '#fff';
      wrapText(text.textContent, tx, y + X(38), w - X(124), X(24), 3);
    }
  }

  /* open panels: the profile dropdown, chat, people and inventory,
     painted from the live DOM so what the player opens with a ray
     tap is visible on the headset screen (Dave, Dec 2 2026) */
  drawPanel($('pmenu'), X, Y);
  drawPanel($('chatPanelNet'), X, Y);
  drawPanel($('peoplePanelNet'), X, Y);
  drawPanel($('profilePop'), X, Y);

  /* controller diagnostics on the headset screen itself, so a dead
     stick is visible in the headset: how many gamepads WebXR sees and
     what the first one's axes are doing right now */
  if (window.__e2vrSession && window.__e2vrInput) {
    const di = window.__e2vrInput;
    cg.font = '600 ' + X(13) + 'px system-ui, sans-serif';
    cg.fillStyle = 'rgba(255,255,255,.75)'; cg.textAlign = 'left'; cg.textBaseline = 'bottom';
    cg.fillText('VR controllers: ' + di.gamepads + ' gamepad' + (di.gamepads === 1 ? '' : 's') +
      (di.axes ? ' · stick ' + di.axes.join(', ') : ' · grab your controllers if this says 0'), X(14), H - X(10));
  }

  /* title screen: the picker itself stays on the flat page, and entering
     VR starts the last character automatically (see startSession). */
  const title = $('title');
  if (vis(title)) {
    cg.fillStyle = 'rgba(9,16,34,.88)'; cg.fillRect(0, 0, W, H);
    cg.textAlign = 'center'; cg.textBaseline = 'top'; cg.fillStyle = '#fff';
    cg.font = '900 ' + X(52) + 'px system-ui, sans-serif';
    cg.fillText('E2 WORLD 2D', W / 2, H * 0.3);
    cg.font = '600 ' + X(19) + 'px system-ui, sans-serif'; cg.fillStyle = 'rgba(255,255,255,.85)';
    cg.fillText('Your last character starts automatically.', W / 2, H * 0.3 + X(70));
    cg.fillText('Walk with the thumbstick. Trigger talks, opens, drives and sails.', W / 2, H * 0.3 + X(100));
  }
}

/* ---------- three.js theater ---------- */
let renderer = null, scene = null, camera = null, screenMesh = null, screenBack = null, tex = null;
let floorMesh = null, gridMesh = null, rugMesh = null, mode = null;
let mapGroup = null, marker = null, markerRing = null;
let tableGroup = null, tableTop = null;
let lampGroups = [];
let pointerCtl = [];           // per controller: { ctl, line, dot, kind } laser pointers
let activeSession = null;      // the live XRSession, for controller index lookups
const MAP_W = 3;               // map board width in metres (Dave, Dec 1 2026: small, off to the left)
let mapH = MAP_W * 6912 / 12928;
const MAP_CX = -3.4;           // board centre x: on the table at the player's left
const MAP_CZ = -3.6;           // board centre z: left and a little forward, glanced down at
const MAP_Y = 0.78;            // board surface height: just above the tabletop
const mapGrow = 1;             // the board never resizes (Dec 2 2026: glance-to-grow removed, it distracted Dave)
const EV_X0 = 5760, EV_DY = 2800; // same Euroville shift the game's own map uses

function buildTheater() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.domElement.style.cssText = 'position:fixed;inset:0;z-index:60;pointer-events:none';
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local-floor');
  document.body.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(70, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 100);

  tex = new THREE.CanvasTexture(comp);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;

  screenBack = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0x0b1430 }));
  scene.add(screenBack);
  screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: tex }));
  scene.add(screenMesh);

  /* the lounge floor: warm dark wood, a rust rug between the
     player and the table, and two standing lamps glowing warm at
     the back corners. The old polar grid stays built but hidden in
     this design. */
  floorMesh = new THREE.Mesh(
    new THREE.CircleGeometry(14, 48),
    new THREE.MeshBasicMaterial({ color: 0x3d2716 }));
  floorMesh.rotation.x = -Math.PI / 2;
  scene.add(floorMesh);
  rugMesh = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 40),
    new THREE.MeshBasicMaterial({ color: 0x7a4a26 }));
  rugMesh.rotation.x = -Math.PI / 2;
  rugMesh.position.set(MAP_CX / 2, 0.005, MAP_CZ / 2);
  scene.add(rugMesh);
  gridMesh = new THREE.PolarGridHelper(11, 12, 6, 40, 0x2a4a80, 0x1a3260);
  gridMesh.position.y = 0.01;
  gridMesh.visible = false;
  scene.add(gridMesh);
  lampGroups = [];
  for (const [lx, lz] of [[-5.5, -5.5], [5.5, -5.5]]) {
    const lamp = new THREE.Group();
    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 1.6, 10),
      new THREE.MeshBasicMaterial({ color: 0x17100b }));
    stand.position.y = 0.8;
    lamp.add(stand);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffb46b }));
    bulb.position.y = 1.6;
    lamp.add(bulb);
    lamp.position.set(lx, 0, lz);
    scene.add(lamp);
    lampGroups.push(lamp);
  }

  /* the diorama table: a round wooden table at the player's left,
     its top surface at 0.76, a chunky centre leg on a base disc.
     The map board sits on it (see mapGroup below). */
  tableGroup = new THREE.Group();
  tableGroup.position.set(MAP_CX, 0, MAP_CZ);
  tableTop = new THREE.Mesh(
    new THREE.CylinderGeometry(2.05, 2.05, 0.08, 40),
    new THREE.MeshBasicMaterial({ color: 0x6b4423 }));
  tableTop.position.y = 0.72;
  tableGroup.add(tableTop);
  const leg = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.64, 16),
    new THREE.MeshBasicMaterial({ color: 0x4a2e17 }));
  leg.position.y = 0.36;
  tableGroup.add(leg);
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 0.05, 32),
    new THREE.MeshBasicMaterial({ color: 0x4a2e17 }));
  base.position.y = 0.025;
  tableGroup.add(base);
  scene.add(tableGroup);

  /* the map board on the table: a shallow dark plinth under the
     game's own world map image, gold framed, so it reads as a
     physical board on the tabletop. The marker tracks the player
     with the same maths as the in-game map dot, Euroville shift
     included. The group stays at scale 1 for good. */
  mapGroup = new THREE.Group();
  mapGroup.position.set(MAP_CX, MAP_Y, MAP_CZ);
  scene.add(mapGroup);
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(1, 0.04, 1),
    new THREE.MeshBasicMaterial({ color: 0x2e1c0e }));
  plinth.scale.set(MAP_W + 0.34, 1, mapH + 0.34);
  plinth.name = 'plinth';
  mapGroup.add(plinth);
  const frame = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffd23f }));
  frame.rotation.x = -Math.PI / 2;
  frame.position.y = 0.022;
  frame.name = 'frame';
  mapGroup.add(frame);
  const mapTex = new THREE.TextureLoader().load('map.webp?v=17', t => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const img = t.image;
    if (img && img.width && img.height) {
      mapH = MAP_W * img.height / img.width;
      const m = mapGroup.getObjectByName('map');
      if (m) m.scale.set(MAP_W, mapH, 1);
      frame.scale.set(MAP_W + 0.3, mapH + 0.3, 1);
      plinth.scale.set(MAP_W + 0.34, 1, mapH + 0.34);
    }
  });
  const mapMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: mapTex }));
  mapMesh.rotation.x = -Math.PI / 2;
  mapMesh.position.y = 0.03;
  mapMesh.name = 'map';
  mapMesh.scale.set(MAP_W, mapH, 1);
  frame.scale.set(MAP_W + 0.3, mapH + 0.3, 1);
  mapGroup.add(mapMesh);

  marker = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.085, 24),
    new THREE.MeshBasicMaterial({ color: 0xffd23f }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.06;
  marker.add(disc);
  markerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.12, 0.155, 24),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
  markerRing.rotation.x = -Math.PI / 2;
  markerRing.position.y = 0.06;
  marker.add(markerRing);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.85, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.55 }));
  beam.position.y = 0.48;
  marker.add(beam);
  marker.visible = false;
  scene.add(marker);

  /* visible pointers (Dave, Dec 2 2026: he could not select
     anything in the top right corner because there was nothing to
     aim with): each controller gets a thin gold laser line and a
     small gold cursor dot that sits where the ray lands, on the
     theater screen or on the map board. Three.js updates the
     controller groups from the session every frame; updatePointers
     below does the raycasts and moves the dots. */
  pointerCtl = [];
  for (let i = 0; i < 2; i++) {
    const ctl = renderer.xr.getController(i);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -6)]);
    const line = new THREE.Line(lineGeo,
      new THREE.LineBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.8 }));
    line.name = 'laser';
    ctl.add(line);
    scene.add(ctl);
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffd23f }));
    dot.visible = false;
    dot.name = 'cursorDot';
    scene.add(dot);
    pointerCtl.push({ ctl, line, dot, kind: null });
  }
}

function layoutScreen() {
  if (!screenMesh) return;
  const ar = mode === 'immersive-ar';
  const aspect = (gameCv.width || 16) / (gameCv.height || 9);
  const sw = ar ? 6.2 : 9.2;
  const sh = sw / aspect;
  const cy = ar ? 2.05 : 2.95, cz = ar ? -5.6 : -8.2;
  screenMesh.scale.set(sw, sh, 1);
  screenMesh.position.set(0, cy, cz);
  screenBack.scale.set(sw + 0.2, sh + 0.2, 1);
  screenBack.position.set(0, cy, cz - 0.03);
}

function applyMode() {
  const ar = mode === 'immersive-ar';
  scene.background = ar ? null : new THREE.Color(0x140d08);
  if (floorMesh) floorMesh.visible = !ar;
  if (rugMesh) rugMesh.visible = !ar;
  for (const lamp of lampGroups) lamp.visible = !ar;
  if (gridMesh) gridMesh.visible = false;
  layoutScreen();
  renderer.setClearColor(0x000000, 0);
}

/* The board used to lean in and grow while the player looked at it
   (glance-to-grow). Dave, Dec 2 2026: "the map keeps getting bigger
   and smaller", and it had to go. The board now sits at scale 1
   permanently. updateGrow and setViewDir survive as no-ops so older
   QA harnesses that still call them do not break; they change
   nothing, ever. */
function updateGrow(dt) {
  if (mapGroup) mapGroup.scale.setScalar(1);
}

/* the gold marker on the table board: where your character stands
   right now, using the same transform as the game's own map dot.
   The board scale is a constant 1, so the marker maths is plain. */
let markerClock = 0;
function updateMarker(dt) {
  if (!marker) return;
  markerClock += dt || 0.016;
  const G = window.E2Game;
  let show = false;
  if (G && G.P && G.worldSize && !G.room()) {
    const sz = G.worldSize();
    if (sz && sz[0] > 0 && sz[1] > 0) {
      const my = G.P.x >= EV_X0 ? G.P.y - EV_DY : G.P.y;
      marker.position.set(
        MAP_CX + (G.P.x / sz[0] - 0.5) * MAP_W * mapGrow,
        MAP_Y,
        MAP_CZ + (my / sz[1] - 0.5) * mapH * mapGrow);
      show = true;
    }
  }
  marker.visible = show;
  if (show && markerRing) {
    const s = 1 + Math.sin(markerClock * 4) * 0.18;
    markerRing.scale.set(s, s, 1);
  }
}
/* One XR frame, called by the animation loop below. This is the ONLY
   driver of the game while a session is live (Dave's Quest report, Nov 30
   2026: the theater rendered but nothing moved, because the game's own
   loop runs on the page's requestAnimationFrame, which the browser pauses
   inside an immersive session, so the game froze solid). Poll the
   controllers first, then step the game with the same frame time, then
   composite what the step drew onto the theater screen. */
function frameStep(session, frame) {
  const now = performance.now();
  const dt = Math.min(0.05, Math.max(0.001, (now - (frameStep.last || now)) / 1000));
  frameStep.last = now;
  pollInput(session);
  const t = $('title');
  if (window.E2Game && E2Game.step && !(t && vis(t))) { try { E2Game.step(dt); } catch (e) {} }
  drawComposite();
  if (tex) tex.needsUpdate = true;
  try { updatePointers(session, frame); } catch (e) {}
  try { updateMarker(dt); } catch (e) {}
  if (renderer) renderer.render(scene, camera);
}
window.__e2vr = { buildTheater, startSession, updateMarker, updateGrow, applyMode, pollInput, frameStep,
  drawComposite, composite: () => comp,
  selectStart: onSelectStart, select: onSelect, screenHit: screenHitPagePoint,
  updatePointers,
  clickHeld: src => clickPress.has(src),
  setViewDir: v => { /* glance-to-grow is gone: the view direction changes nothing now */ },
  setMode: k => { mode = k; if (renderer && scene) applyMode(); },
  pose: (pos, look) => { if (!renderer) return; camera.position.set(pos[0], pos[1], pos[2]); camera.lookAt(look[0], look[1], look[2]); camera.updateMatrixWorld(); renderer.render(scene, camera); },
  state: () => ({ built: !!renderer, markerVisible: marker ? marker.visible : null,
    markerPos: marker ? [marker.position.x, marker.position.y, marker.position.z] : null,
    screenScale: screenMesh ? [screenMesh.scale.x, screenMesh.scale.y] : null,
    pointers: pointerCtl.map(p => ({ visible: p.dot ? p.dot.visible : false, kind: p.kind || null,
      pos: p.dot && p.dot.visible ? [p.dot.position.x, p.dot.position.y, p.dot.position.z] : null })),
    mapScale: mapGroup && mapGroup.getObjectByName('map') ? (() => { const s = mapGroup.getObjectByName('map').scale; return [s.x, s.y]; })() : null,
    mapPos: mapGroup ? [mapGroup.position.x, mapGroup.position.y, mapGroup.position.z] : null,
    mapGroupScale: mapGroup ? mapGroup.scale.x : null,
    mapGrow,
    tablePos: tableGroup ? [tableGroup.position.x, tableGroup.position.z] : null,
    tableTopY: tableTop ? tableTop.position.y + tableTop.geometry.parameters.height / 2 : null,
    lounge: { floor: floorMesh ? floorMesh.visible : null, rug: rugMesh ? rugMesh.visible : null,
      lamps: lampGroups.map(l => l.visible), grid: gridMesh ? gridMesh.visible : null,
      table: tableGroup ? tableGroup.visible : null,
      bg: scene && scene.background ? '#' + scene.background.getHexString() : null },
    mapH }) };

/* ---------- controller input ---------- */
const DEAD = 0.35;
const prevBtns = new Map(); // inputSource -> last button states

function pollInput(session) {
  const want = { arrowleft: false, arrowright: false, arrowup: false, arrowdown: false, shift: false, e: false };
  for (const src of session.inputSources) {
    const gp = src.gamepad;
    if (!gp) continue;
    let ax = 0, ay = 0;
    if (gp.axes.length >= 4) { ax = gp.axes[2] || 0; ay = gp.axes[3] || 0; }
    if (!ax && !ay && gp.axes.length >= 2) { ax = gp.axes[0] || 0; ay = gp.axes[1] || 0; }
    if (ax < -DEAD) want.arrowleft = true;
    if (ax > DEAD) want.arrowright = true;
    if (ay < -DEAD) want.arrowup = true;
    if (ay > DEAD) want.arrowdown = true;
    if (Math.hypot(ax, ay) > 0.92) want.shift = true;
    const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const clicking = clickPress.has(src); // this trigger press began on the screen: it is a tap, not E
    if ((b(0) || b(4)) && !clicking) want.e = true;
    if (b(6) || b(7)) want.shift = true; // analog triggers as run, like pad.js shoulders
    const prev = prevBtns.get(src) || {};
    if (!clicking) {
      if (b(1) && !prev[1]) keyPulse('m');
      if (b(5) && !prev[5]) keyPulse('escape');
      if (b(3) && !prev[3]) keyPulse(' ');
    }
    prevBtns.set(src, { 1: b(1), 3: b(3), 5: b(5) });
  }
  for (const key in want) {
    if (want[key]) keyDown(key); else keyUp(key);
  }
  /* diagnostics, drawn onto the headset screen by drawComposite */
  let gpCount = 0, firstAxes = null;
  for (const src of session.inputSources) {
    if (src.gamepad) { gpCount++; if (!firstAxes) firstAxes = Array.from(src.gamepad.axes).map(a => Math.round(a * 100) / 100); }
  }
  window.__e2vrInput = { sources: session.inputSources.length, gamepads: gpCount, axes: firstAxes };
}

/* ---------- pointing at the screen: ray taps on the page ----------
   A trigger press whose controller ray lands on the theater screen is
   a tap on the page at that spot, not an E press. On selectstart the
   ray is tested against the screen; if it hits, the page point is
   remembered, pollInput leaves that pad's E alone for the whole
   press, and on select a real click sequence is dispatched to
   whatever element sits at that point on the flat page (the profile
   face, the chat button, dialogue choices, any button). A press that
   misses the screen keeps the trigger's normal job of holding E.

   Why the first build felt dead on a real Quest (Dec 2 2026): the
   ONLY ray source was the pose read from the selectstart and select
   event frames, every step wrapped in a try/catch that swallowed
   failures, so when the event-frame pose was not available the hit
   test silently never ran, and even a successful tap opened panels
   the composite never painted, with no visible laser or cursor to
   aim by. Now the event-frame pose is the first source, the
   three.js controller object's own matrix (updated by the renderer
   from the session every frame) is the fallback, the lasers and
   cursor dots are always visible, and the panels are painted. */
const clickPress = new Map(); // inputSource -> page point held from selectstart
function raycasterFromPose(frame, src) {
  if (!frame || !src || !src.targetRaySpace || !renderer) return null;
  let pose = null;
  try { pose = frame.getPose(src.targetRaySpace, renderer.xr.getReferenceSpace()); } catch (e) {}
  if (!pose || !pose.transform) return null;
  const t = pose.transform;
  const m = new THREE.Matrix4();
  if (t.matrix) m.fromArray(t.matrix);
  else if (t.position && t.orientation) {
    m.compose(
      new THREE.Vector3(t.position.x, t.position.y, t.position.z),
      new THREE.Quaternion(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w),
      new THREE.Vector3(1, 1, 1));
  } else return null;
  const origin = new THREE.Vector3().setFromMatrixPosition(m);
  const quat = new THREE.Quaternion().setFromRotationMatrix(m);
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(quat).normalize();
  return new THREE.Raycaster(origin, dir, 0.01, 80);
}
function raycasterFromController(ctl) {
  if (!ctl) return null;
  try {
    ctl.updateMatrixWorld();
    const origin = new THREE.Vector3().setFromMatrixPosition(ctl.matrixWorld);
    const quat = new THREE.Quaternion();
    ctl.getWorldQuaternion(quat);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(quat).normalize();
    if (!isFinite(origin.x) || !isFinite(dir.x)) return null;
    return new THREE.Raycaster(origin, dir, 0.01, 80);
  } catch (e) { return null; }
}
function controllerForSource(src) {
  if (!activeSession || !src) return null;
  const idx = Array.from(activeSession.inputSources || []).indexOf(src);
  return idx >= 0 && pointerCtl[idx] ? pointerCtl[idx].ctl : null;
}
function raycasterForSource(frame, src) {
  return raycasterFromPose(frame, src) || raycasterFromController(controllerForSource(src));
}
function hitScreen(rc) {
  if (!rc || !screenMesh) return null;
  screenMesh.updateWorldMatrix(true, false);
  const hits = rc.intersectObject(screenMesh, false);
  return (hits.length && hits[0].uv) ? hits[0] : null;
}
function screenHitPagePoint(frame, src) {
  const hit = hitScreen(raycasterForSource(frame, src));
  if (!hit) return null;
  const uv = hit.uv;
  /* UV to page CSS coordinates, through the composite canvas: the
     painter scales page CSS pixels to composite pixels by
     k = comp.width / canvasRect.width (the same k for both axes),
     so divide the composite pixel back out by that k. */
  const rect = gameCv.getBoundingClientRect();
  const k = comp.width / (rect.width || comp.width);
  const px = uv.x * comp.width, py = (1 - uv.y) * comp.height;
  return { x: rect.left + px / k, y: rect.top + py / k };
}
/* Move the laser cursor dots: raycast each controller against the
   screen and the map board, park the dot on the nearest hit, and
   shorten the laser line so it ends at the surface it touches. */
function updatePointers(session, frame) {
  if (!pointerCtl.length) return;
  const sources = session ? Array.from(session.inputSources || []) : [];
  const targets = [];
  if (screenMesh) targets.push(screenMesh);
  const mapMesh = mapGroup ? mapGroup.getObjectByName('map') : null;
  if (mapMesh) targets.push(mapMesh);
  for (const t of targets) t.updateWorldMatrix(true, false);
  pointerCtl.forEach((p, i) => {
    p.kind = null;
    const src = sources[i] || null;
    const rc = src ? raycasterForSource(frame, src) : raycasterFromController(p.ctl);
    if (!rc || !targets.length) { p.dot.visible = false; p.line.scale.z = 1; return; }
    const hits = rc.intersectObjects(targets, false);
    if (hits.length) {
      const h = hits[0];
      p.kind = h.object === screenMesh ? 'screen' : 'board';
      p.dot.position.copy(h.point).addScaledVector(rc.ray.direction, -0.012);
      p.dot.visible = true;
      p.line.scale.z = Math.max(0.04, h.distance / 6);
    } else {
      p.dot.visible = false;
      p.line.scale.z = 1;
    }
  });
}
function dispatchPageClick(pt) {
  const el = document.elementFromPoint(pt.x, pt.y);
  if (!el) return false;
  const opts = { bubbles: true, cancelable: true, clientX: pt.x, clientY: pt.y, view: window, button: 0 };
  try {
    el.dispatchEvent(new PointerEvent('pointerdown', opts));
    el.dispatchEvent(new MouseEvent('mousedown', opts));
    el.dispatchEvent(new PointerEvent('pointerup', opts));
    el.dispatchEvent(new MouseEvent('mouseup', opts));
    el.dispatchEvent(new MouseEvent('click', opts));
  } catch (e) { return false; }
  return true;
}
function onSelectStart(src, frame) {
  const pt = screenHitPagePoint(frame, src);
  if (pt) clickPress.set(src, pt); else clickPress.delete(src);
}
function onSelect(src, frame) {
  const heldPt = clickPress.get(src);
  clickPress.delete(src);
  const pt = heldPt || screenHitPagePoint(frame, src);
  if (!pt) return false;
  return dispatchPageClick(pt);
}

/* ---------- session flow ---------- */
let starting = false;
let statusEl = null;
function setStatus(txt) {
  if (statusEl) { statusEl.textContent = txt; statusEl.style.display = txt ? '' : 'none'; }
  console.info('E2 World 2D VR:', txt);
}

async function startSession(kind, btn) {
  if (starting || window.__e2vrSession) return;
  starting = true;
  try {
    setStatus(kind === 'immersive-ar' ? 'Entering AR…' : 'Entering VR…');
    if (!renderer) buildTheater();
    mode = kind;
    const session = await navigator.xr.requestSession(kind, { optionalFeatures: ['local-floor'] });
    applyMode();
    window.__e2vrSession = true;
    activeSession = session;
    session.addEventListener('end', () => {
      window.__e2vrSession = false;
      activeSession = null;
      mode = null;
      releaseAll();
      prevBtns.clear();
      clickPress.clear();
      for (const p of pointerCtl) { p.dot.visible = false; p.kind = null; }
      renderer.setAnimationLoop(null);
      zoomPulse('0'); // back to 100% flat zoom
      setStatus('Session ended. The gold Enter VR button is waiting on the page.');
    });
    /* Canonical select path: the session select events, with the
       ray built at the moment of the click from the event's own
       frame: event.frame.getPose(event.inputSource.targetRaySpace,
       referenceSpace). raycasterFromPose does exactly that, with
       the controller matrix as its fallback. */
    session.addEventListener('selectstart', ev => { try { onSelectStart(ev.inputSource, ev.frame); } catch (e) {} });
    session.addEventListener('select', ev => { try { onSelect(ev.inputSource, ev.frame); } catch (e) {} });
    session.addEventListener('selectend', ev => { try { clickPress.delete(ev.inputSource); } catch (e) {} });
    await renderer.xr.setSession(session);
    frameStep.last = performance.now();
    renderer.setAnimationLoop((time, frame) => frameStep(session, frame));
    setStatus('');
    // From the title screen, start the last played character so nobody
    // has to work the picker with a controller ray. Retry for a few
    // seconds: one click at 400ms was not reliable enough.
    let tries = 0;
    const autoStart = setInterval(() => {
      tries++;
      const t = $('title');
      if (!t || !vis(t) || tries > 12) { clearInterval(autoStart); return; }
      const b = t.querySelector('.who.last') || t.querySelector('.who');
      if (b) b.click();
    }, 450);
    // Dave in VR: start zoomed out, you can see a lot in a headset.
    // Three Ctrl+'-' steps reach the game's widest view (50%).
    setTimeout(() => { zoomPulse('-'); setTimeout(() => zoomPulse('-'), 90); setTimeout(() => zoomPulse('-'), 180); }, 1100);
  } catch (err) {
    window.__e2vrSession = false;
    activeSession = null;
    mode = null;
    releaseAll();
    setStatus('The headset said no (' + (err && err.name ? err.name : 'error') + '). Use the gold button to try again.');
    console.warn('E2 World 2D VR:', err);
  } finally {
    starting = false;
  }
}

/* Gold entry buttons (Dave, Nov 30 2026, final word): a WebXR session
   starts ONLY from a click or tap on one of these two buttons, never
   from any other tap on the page. The tap-anywhere build that came
   before this entered VR on the very tap Dave used to pick his
   character, so he never got to play in the browser first. Now the
   game boots into the normal 2D experience on every page that loads
   this file: pick a character, play in the browser, and press the
   gold button when you actually want the headset. Each button shows
   only when the browser reports its session type as supported, so a
   desktop browser without WebXR just gets the plain game. The
   window.__e2vrKind flag the /e2worldvr/ and /e2worldar/ shells set,
   and the old ?vr and ?ar query flags, no longer auto-start anything;
   they simply load the same game with the same buttons.
   Dec 1 2026, Dave's call: the gold buttons belong ONLY on the
   /e2worldvr/ and /e2worldar/ entry pages. Normal players on the plain
   game page, phones included, never see them, even when their browser
   reports WebXR support (Android Chrome reports immersive-ar on most
   phones, which was splashing both buttons across the normal game). */
statusEl = document.createElement('div');
statusEl.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:80;background:rgba(10,20,44,.88);color:#ffd23f;font:700 15px system-ui,sans-serif;padding:10px 20px;border-radius:999px;border:1px solid rgba(255,210,63,.5);pointer-events:none;text-align:center;max-width:92vw';
statusEl.style.display = 'none';
document.body.appendChild(statusEl);

const btnBar = document.createElement('div');
btnBar.style.cssText = 'position:fixed;top:calc(10px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:90;display:none;gap:10px;justify-content:center;align-items:center';
function makeGoldButton(label, kind) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.style.cssText = 'background:linear-gradient(#ffd94d,#f5a623);color:#4a2c00;border:3px solid #b97e10;border-radius:999px;padding:11px 26px;font:900 17px system-ui,sans-serif;cursor:pointer;box-shadow:inset 0 2px 0 rgba(255,255,255,.55),0 8px 22px rgba(0,0,0,.4);letter-spacing:.01em;white-space:nowrap';
  b.addEventListener('pointerdown', e => e.stopPropagation());
  b.addEventListener('click', e => { e.stopPropagation(); startSession(kind, b); });
  return b;
}
const vrBtn = makeGoldButton('Enter VR', 'immersive-vr');
const arBtn = makeGoldButton('Enter AR', 'immersive-ar');
vrBtn.style.display = 'none';
arBtn.style.display = 'none';
btnBar.appendChild(vrBtn);
btnBar.appendChild(arBtn);
document.body.appendChild(btnBar);
window.__e2vrButtons = { bar: btnBar, vr: vrBtn, ar: arBtn };
if (window.__e2vrKind && navigator.xr && navigator.xr.isSessionSupported) {
  const probe = (kind, btn) => {
    navigator.xr.isSessionSupported(kind).then(ok => {
      btn.style.display = ok ? '' : 'none';
      if (ok) btnBar.style.display = 'flex';
    }).catch(() => { btn.style.display = 'none'; });
  };
  probe('immersive-vr', vrBtn);
  probe('immersive-ar', arBtn);
}
window.addEventListener('blur', releaseAll);
