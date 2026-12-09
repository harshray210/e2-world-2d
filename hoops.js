/* E2 World 2D: Free Throws. A hold-and-release shootout at the basketball
   court by Chadwick's Gym (Dave, Dec 1 2026: first of the in-world
   sub-games). Hold SPACE (or press and hold) to charge the power meter,
   release in the green for a swish. 10 balls. Built on the ski.js pattern:
   own buffer canvas, own keys, game.js steps and draws us while active. */
window.E2Hoops = (() => {
  'use strict';
  const IW = 320, IH = 200, BEST_KEY = 'e2w2d-hoops-best';
  const buf = document.createElement('canvas');
  buf.width = IW; buf.height = IH;
  const b = buf.getContext('2d');
  let on = false, mode = 'title', t = 0;
  let shot = 0, made = 0, swishes = 0, best = 0;
  let power = 0, pdir = 1, ball = null, msg = '', msgT = 0, wait = 0;
  const FLOOR = 168, RIM_X = 37, RIM_Y = 88, HAND = { x: 232, y: 128 };
  const SWEET = [68, 72], RIMIN = [55, 85]; // Dave, Dec 1 2026: a swish only on a near-perfect release; the rest of the old sweet range is a rim-in now

  try { best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (e) {}

  function P(x, y, w, h, c) { b.fillStyle = c; b.fillRect(x | 0, y | 0, w | 0, h | 0); }
  function T(txt, x, y, c, size, align) {
    b.fillStyle = c || '#fff'; b.font = 'bold ' + (size || 10) + 'px monospace';
    b.textAlign = align || 'center'; b.fillText(txt, x, y);
  }
  function beep(f, d, type, vol) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!beep.ac) beep.ac = new AC();
      const o = beep.ac.createOscillator(), g = beep.ac.createGain();
      o.type = type || 'square'; o.frequency.value = f;
      g.gain.value = vol || .04; o.connect(g); g.connect(beep.ac.destination);
      o.start(); o.stop(beep.ac.currentTime + (d || .08));
    } catch (e) {}
  }
  function say(m, secs) { msg = m; msgT = secs || 1.4; }

  function open() {
    on = true; mode = 'title'; t = 0; ball = null; msg = ''; msgT = 0;
    const pr = document.querySelector('#prompt'); if (pr) pr.hidden = true;
    try { best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (e) {}
    beep(392, .08, 'square', .05); setTimeout(() => beep(523, .09, 'square', .05), 90);
  }
  function close() { on = false; ball = null; }
  function active() { return on; }

  function startRound() {
    shot = 0; made = 0; swishes = 0; power = 0; ball = null; wait = 0;
    mode = 'aim'; say('Ball 1 of 10. Hold SPACE to charge!', 1.8);
  }

  function shoot() {
    const p = power;
    let kind, E, C;
    if (p >= SWEET[0] && p <= SWEET[1]) { kind = 'swish'; E = { x: RIM_X, y: RIM_Y + 2 }; C = { x: 138, y: 26 }; }
    else if (p >= RIMIN[0] && p < SWEET[0]) { kind = 'rimin'; E = { x: RIM_X + 7, y: RIM_Y - 2 }; C = { x: 148, y: 34 }; }
    else if (p > SWEET[1] && p <= RIMIN[1]) { kind = 'rimin'; E = { x: RIM_X - 5, y: RIM_Y - 2 }; C = { x: 128, y: 22 }; }
    else if (p >= 46 && p < RIMIN[0]) { kind = 'short'; E = { x: RIM_X + 9, y: RIM_Y }; C = { x: 158, y: 46 }; }
    else if (p > RIMIN[1] && p <= 93) { kind = 'long'; E = { x: 27, y: 72 }; C = { x: 124, y: 20 }; }
    else if (p < 46) { kind = 'air'; E = { x: 108, y: FLOOR - 4 }; C = { x: 172, y: 62 }; }
    else { kind = 'waylong'; E = { x: 24, y: 60 }; C = { x: 118, y: 12 }; }
    ball = { kind, sx: HAND.x, sy: HAND.y, cx: C.x, cy: C.y, ex: E.x, ey: E.y, t: 0, dur: .72, phase: 'fly', bx: 0, by: 0, bt: 0 };
    mode = 'fly';
    beep(300 + p * 3, .07, 'square', .045);
  }

  function settleBall() {
    const k = ball.kind;
    if (k === 'swish') { made++; swishes++; say('SWISH! Nothing but net.', 1.5); beep(660, .08, 'square', .05); setTimeout(() => beep(880, .12, 'square', .05), 80); }
    else if (k === 'rimin') { made++; say('Off the rim... and in!', 1.5); beep(180, .06, 'square', .06); setTimeout(() => beep(587, .1, 'square', .05), 160); }
    else if (k === 'short') { say('Off the front rim.', 1.4); beep(160, .07, 'square', .06); }
    else if (k === 'long') { say('Too strong, off the board.', 1.4); beep(140, .07, 'square', .06); }
    else if (k === 'air') { say('Airball. More power!', 1.4); beep(120, .1, 'sawtooth', .04); }
    else { say('Way too much on that one.', 1.4); beep(140, .07, 'square', .06); }
    ball.phase = 'drop'; ball.bt = 0;
    ball.dx = ball.ex; ball.dy = ball.ey;
    if (k === 'swish' || k === 'rimin') { ball.tx = RIM_X + 1; ball.ty = FLOOR - 4; }
    else if (k === 'short') { ball.tx = 96; ball.ty = FLOOR - 4; }
    else if (k === 'long' || k === 'waylong') { ball.tx = 84; ball.ty = FLOOR - 4; }
    else { ball.tx = ball.ex; ball.ty = FLOOR - 4; }
  }

  function nextBall() {
    shot++;
    ball = null; power = 0;
    if (shot >= 10) {
      mode = 'done';
      if (made > best) { best = made; try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {} }
      beep(523, .09, 'square', .05); setTimeout(() => beep(659, .09, 'square', .05), 100); setTimeout(() => beep(784, .14, 'square', .05), 200);
    } else {
      mode = 'aim'; say('Ball ' + (shot + 1) + ' of 10.', 1.1);
    }
  }

  function step(dt) {
    t += dt;
    if (msgT > 0) msgT -= dt;
    if (mode === 'charge') {
      power += pdir * dt * 118;
      if (power >= 100) { power = 100; pdir = -1; }
      if (power <= 0) { power = 0; pdir = 1; }
    }
    if (mode === 'fly' && ball) {
      if (ball.phase === 'fly') {
        ball.t += dt / ball.dur;
        if (ball.t >= 1) { ball.t = 1; settleBall(); }
      } else {
        ball.bt += dt / .55;
        if (ball.bt >= 1) { wait += dt; if (wait > .55) { wait = 0; nextBall(); } }
      }
    }
  }

  function ballPos() {
    if (!ball) return null;
    if (ball.phase === 'fly') {
      const u = ball.t, v = 1 - u;
      return { x: v * v * ball.sx + 2 * v * u * ball.cx + u * u * ball.ex, y: v * v * ball.sy + 2 * v * u * ball.cy + u * u * ball.ey };
    }
    const u = Math.min(1, ball.bt), arc = (ball.kind === 'swish' || ball.kind === 'rimin') ? 0 : 14;
    return { x: ball.dx + (ball.tx - ball.dx) * u, y: ball.dy + (ball.ty - ball.dy) * u - Math.sin(u * Math.PI) * arc * (1 - u) };
  }

  function drawPlayer() {
    const x = 246, gy = FLOOR;
    const aiming = mode === 'aim' || mode === 'charge';
    P(x - 3, gy - 14, 3, 14, '#26325a'); P(x + 2, gy - 14, 3, 14, '#26325a'); // legs
    P(x - 3, gy - 2, 4, 2, '#fff'); P(x + 2, gy - 2, 4, 2, '#fff'); // shoes
    P(x - 5, gy - 30, 12, 17, '#2f6fe0'); // jersey
    P(x - 5, gy - 30, 12, 4, '#fff');
    b.fillStyle = '#e8b08a'; b.beginPath(); b.arc(x + 1, gy - 36, 6, 0, 6.3); b.fill(); // head
    P(x - 5, gy - 42, 12, 4, '#3a2a1a'); // hair
    if (aiming) { // arms up holding the ball
      P(x - 12, gy - 40, 3, 12, '#e8b08a'); P(x - 12, gy - 42, 10, 3, '#e8b08a');
    } else if (mode === 'fly') { // follow through
      P(x - 10, gy - 44, 3, 14, '#e8b08a');
    } else {
      P(x - 8, gy - 28, 3, 12, '#e8b08a'); P(x + 6, gy - 28, 3, 12, '#e8b08a');
    }
  }

  function drawBall(x, y) {
    b.fillStyle = '#e07b28'; b.beginPath(); b.arc(x, y, 5, 0, 6.3); b.fill();
    b.strokeStyle = '#8a4a12'; b.lineWidth = 1;
    b.beginPath(); b.moveTo(x - 5, y); b.lineTo(x + 5, y); b.stroke();
    b.beginPath(); b.moveTo(x, y - 5); b.lineTo(x, y + 5); b.stroke();
  }

  function draw() {
    // backdrop: evening gym glow
    P(0, 0, IW, IH, '#1d2a4a');
    P(0, 0, IW, 120, '#27396b');
    P(0, 118, IW, 50, '#7a4a26'); // wall base / court edge
    P(0, FLOOR, IW, IH - FLOOR, '#b5793a'); // court floor
    P(0, FLOOR, IW, 2, '#8a5a24');
    b.strokeStyle = 'rgba(255,255,255,.25)'; b.lineWidth = 1;
    for (let x = 16; x < IW; x += 32) { b.beginPath(); b.moveTo(x, FLOOR + 4); b.lineTo(x - 8, IH); b.stroke(); }
    // free throw line + key
    P(238, FLOOR, 2, IH - FLOOR, '#fff');
    P(30, FLOOR, 120, 2, 'rgba(255,255,255,.5)');
    // hoop: pole, arm, board, rim, net
    P(14, 62, 5, FLOOR - 62, '#44506a');
    P(19, 60, 10, 4, '#44506a');
    P(26, 52, 5, 38, '#f2f2f2');
    b.strokeStyle = '#e07b28'; b.lineWidth = 1; b.strokeRect(27.5, 66, 3, 12);
    P(31, RIM_Y, 15, 2, '#d8402a');
    b.strokeStyle = 'rgba(255,255,255,.85)';
    b.beginPath(); b.moveTo(32, RIM_Y + 2); b.lineTo(35, RIM_Y + 15); b.moveTo(38, RIM_Y + 2); b.lineTo(38, RIM_Y + 15); b.moveTo(45, RIM_Y + 2); b.lineTo(42, RIM_Y + 15); b.moveTo(35, RIM_Y + 8); b.lineTo(42, RIM_Y + 8); b.stroke();
    drawPlayer();
    const bp = ballPos();
    if (bp) drawBall(bp.x, bp.y);
    else if (mode === 'aim' || mode === 'charge') drawBall(HAND.x, HAND.y + Math.sin(t * 3) * 1.2);
    // meter
    if (mode === 'aim' || mode === 'charge' || mode === 'fly') {
      const mx = 60, mw = 200;
      P(mx - 2, 184, mw + 4, 12, '#101828');
      P(mx + mw * SWEET[0] / 100, 186, mw * (SWEET[1] - SWEET[0]) / 100, 8, '#2f9e44');
      P(mx + mw * RIMIN[0] / 100, 186, mw * (SWEET[0] - RIMIN[0]) / 100, 8, '#7ab648');
      P(mx + mw * SWEET[1] / 100, 186, mw * (RIMIN[1] - SWEET[1]) / 100, 8, '#7ab648');
      P(mx, 186, mw * power / 100, 8, '#ffd23e');
      T('POWER', 30, 193, '#cfe0ff', 9);
    }
    // HUD
    T('FREE THROWS', IW / 2, 18, '#ffd23e', 13);
    if (mode !== 'title') T('Shot ' + Math.min(shot + 1, 10) + '/10    Made ' + made + '    Swishes ' + swishes, IW / 2, 34, '#fff', 10);
    if (msgT > 0 && msg) T(msg, IW / 2, 50, '#ffe9a8', 10);
    if (mode === 'title') {
      P(40, 58, 240, 96, 'rgba(10,16,32,.88)');
      b.strokeStyle = '#ffd23e'; b.strokeRect(40.5, 58.5, 240, 96);
      T('FREE THROWS', IW / 2, 82, '#ffd23e', 14);
      T('Hold SPACE to charge your shot.', IW / 2, 102, '#fff', 10);
      T('Release in the green for a swish.', IW / 2, 116, '#fff', 10);
      T('10 balls. Best score saves here.', IW / 2, 130, '#fff', 10);
      T('Best so far: ' + best + ' of 10', IW / 2, 144, '#ffe9a8', 10);
      T('SPACE start · E or Esc leave', IW / 2, 166, '#cfe0ff', 9);
    }
    if (mode === 'done') {
      P(40, 58, 240, 96, 'rgba(10,16,32,.88)');
      b.strokeStyle = '#ffd23e'; b.strokeRect(40.5, 58.5, 240, 96);
      T('FULL TIME', IW / 2, 82, '#ffd23e', 14);
      T('You made ' + made + ' of 10', IW / 2, 104, '#fff', 12);
      T('Swishes: ' + swishes, IW / 2, 120, '#fff', 10);
      T(made >= best ? 'That is your best yet!' : 'Best so far: ' + best + ' of 10', IW / 2, 136, '#ffe9a8', 10);
      T('SPACE shoot again · E or Esc leave', IW / 2, 166, '#cfe0ff', 9);
    }
    if (mode === 'aim') T('Hold SPACE...', IW / 2, 178, '#cfe0ff', 9);
    if (mode === 'charge') T('Release!', IW / 2, 178, '#ffd23e', 9);
    // blit to the game canvas (same pattern as ski.js)
    const cv = document.getElementById('game');
    if (!cv) return;
    const sg = cv.getContext('2d');
    sg.fillStyle = '#10131f';
    sg.fillRect(0, 0, cv.width, cv.height);
    const scale = Math.max(1, Math.floor(Math.min(cv.width / IW, cv.height / IH)));
    const dw = IW * scale, dh = IH * scale;
    const dx = (cv.width - dw) >> 1, dy = (cv.height - dh) >> 1;
    sg.drawImage(buf, dx, dy, dw, dh);
  }

  function press() {
    if (mode === 'title' || mode === 'done') { startRound(); return; }
    if (mode === 'aim') { mode = 'charge'; power = 0; pdir = 1; }
  }
  function release() {
    if (mode === 'charge') shoot();
  }

  addEventListener('keydown', e => {
    if (!on) return;
    if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT')) return;
    const k = e.key === ' ' ? ' ' : e.key.toLowerCase();
    if (k === ' ' || k === 'enter') { e.preventDefault(); if (!e.repeat) press(); }
  });
  addEventListener('keyup', e => {
    if (!on) return;
    const k = e.key === ' ' ? ' ' : e.key.toLowerCase();
    if (k === ' ' || k === 'enter') release();
  });
  addEventListener('pointerdown', e => { if (on && e.target && e.target.tagName === 'CANVAS') press(); });
  addEventListener('pointerup', e => { if (on) release(); });

  return { open, close, active, step, draw };
})();
