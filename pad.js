/* E2 World 2D gamepad support (Nov 29 2026, Dave's order): Switch Pro,
   Joy-Con, Xbox and PlayStation pads in the browser standard mapping.
   Every connected pad is scanned every frame, either stick pair can
   drive (some pads put the stick on axes 2 and 3), and buttons follow
   the pad's own mapping. Left stick or D-pad walks (full tilt runs),
   A/B talk, interact and advance dialogue, Y opens chat, X toggles
   the map, Start backs out like Escape, shoulders hold run. On an
   xr-standard pad the trigger, A/X and B/Y all talk and interact,
   squeeze toggles the map and the stick click is Space, matching the
   in-headset scheme. The pad is translated into the same key events
   the keyboard produces, so every system in the game hears it
   identically.
   What a flat page cannot do: Dave's Dec 2 2026 readout from his real
   Quest 3 (openarcade.lol/padtest) proved the flat Quest Browser
   hands a 2D page no gamepads at all. Its controllers arrive only as
   a laser pointer, and their sticks work only inside an immersive
   session, where vr.js reads them directly. So the flat control
   scheme for pointer-only browsers is the visible pointer joystick
   plus ACTION button in buildStick below. The gamepad polling here
   stays for browsers that do expose pads. */
(function () {
  var DEAD = 0.35;
  var heldBy = {}; // key -> { pad: bool, ptr: bool }: two owners can hold one key
  var was = {};
  function down(key, src) {
    src = src || 'pad';
    var h = heldBy[key] || (heldBy[key] = {});
    if (h[src]) return;
    var wasAny = !!(h.pad || h.ptr);
    h[src] = true;
    if (!wasAny) window.dispatchEvent(new KeyboardEvent('keydown', { key: key, bubbles: true }));
  }
  function up(key, src) {
    src = src || 'pad';
    var h = heldBy[key];
    if (!h || !h[src]) return;
    h[src] = false;
    if (!h.pad && !h.ptr) window.dispatchEvent(new KeyboardEvent('keyup', { key: key, bubbles: true }));
  }
  function pulse(key) {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: key, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: key, bubbles: true }));
  }
  function typing() {
    var a = document.activeElement;
    return !!(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'));
  }
  function releaseAll(all) {
    for (var k in heldBy) { up(k, 'pad'); if (all) up(k, 'ptr'); }
    was = {};
  }
  function isXRPad(gp) {
    return gp.mapping === 'xr-standard' || /oculus|quest|openxr/i.test(gp.id || '');
  }
  function readPad(gp, want, tap) {
    function b(n) { return !!(gp.buttons[n] && gp.buttons[n].pressed); }
    var ax = 0, ay = 0;
    if (gp.axes && gp.axes.length >= 2) { ax = gp.axes[0] || 0; ay = gp.axes[1] || 0; }
    if (gp.axes && gp.axes.length >= 4) {
      var bx = gp.axes[2] || 0, by = gp.axes[3] || 0;
      if (Math.hypot(bx, by) > Math.hypot(ax, ay)) { ax = bx; ay = by; }
    }
    var mag = Math.hypot(ax, ay);
    if (ax < -DEAD) want.left = true;
    if (ax > DEAD) want.right = true;
    if (ay < -DEAD) want.up = true;
    if (ay > DEAD) want.down = true;
    if (mag > 0.92) want.run = true;
    if (isXRPad(gp)) {
      /* xr-standard buttons: 0 trigger, 1 squeeze, 3 stick click,
         4 is A on the right pad and X on the left, 5 is B and Y. */
      if (b(0) || b(4) || b(5)) want.e = true;
      if (b(6) || b(7)) want.run = true;
      if (b(1)) tap.map = true;
      if (b(3)) tap.space = true;
    } else {
      if (b(14)) want.left = true;
      if (b(15)) want.right = true;
      if (b(12)) want.up = true;
      if (b(13)) want.down = true;
      if (b(4) || b(5) || b(6) || b(7)) want.run = true;
      if (b(0) || b(1)) want.e = true;
      if (b(2)) tap.chat = true;
      if (b(3)) tap.map = true;
      if (b(8) || b(9)) tap.esc = true;
    }
  }
  /* Pointer joystick + ACTION button (Dec 2 2026): the flat control
     scheme for pointer-only browsers, per the header note. A 120px
     joystick sits bottom-left, stacked above where the game's own
     touch stick renders (game stick: bottom 26px, 108px tall, its top
     edge near 134px up; this base's bottom edge sits at 150px), with
     a round gold ACTION button beside it that holds E. The game's own
     stick and ACTION button are pointer-driven too and would serve,
     but they only render when the browser reports a coarse pointer,
     and Dave's Quest Browser reports a fine pointer, so he never sees
     them; this set always renders in flat mode. Dragging the knob
     past a 0.3 deadzone holds the matching arrow keys through the
     same down()/up() translation the pads use (a diagonal holds two
     keys), and past 0.92 it also holds Shift to run. The set hides
     inside a headset session, on the title screen and while typing,
     and fades to a whisper for 2 seconds after any real gamepad
     input, so pad players are not cluttered. Nothing outside the two
     controls' own circles is covered, so no game click is blocked. */
  var padActiveAt = 0;
  var ctlEl = null, stickEl = null, knobEl = null, ctlShown = null, ctlFaded = null;
  var stickPid = null;
  var STICK_KEYS = ['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'shift'];
  function stickDrive(x, y, mag) {
    if (typing()) { x = 0; y = 0; mag = 0; }
    var on = {
      arrowleft: x < -0.3, arrowright: x > 0.3,
      arrowup: y < -0.3, arrowdown: y > 0.3,
      shift: mag > 0.92
    };
    for (var i = 0; i < STICK_KEYS.length; i++) {
      var k = STICK_KEYS[i];
      if (on[k]) down(k, 'ptr'); else up(k, 'ptr');
    }
  }
  function stickEnd() {
    stickPid = null;
    stickDrive(0, 0, 0);
    if (knobEl) knobEl.style.transform = '';
    if (stickEl) stickEl.classList.remove('on');
  }
  function stickPoint(ev) {
    var r = stickEl.getBoundingClientRect(), R = r.width / 2;
    var dx = ev.clientX - r.left - R, dy = ev.clientY - r.top - R;
    var l = Math.hypot(dx, dy) || 1;
    var m = Math.min(l, R - 10);
    knobEl.style.transform = 'translate(' + (dx / l * m) + 'px,' + (dy / l * m) + 'px)';
    var v = Math.min(1, l / Math.max(R - 8, 46));
    if (v < 0.18) stickDrive(0, 0, 0);
    else stickDrive(dx / l * v, dy / l * v, v);
  }
  function buildStick() {
    var css = document.createElement('style');
    css.textContent =
      '#padCtl{position:fixed;left:0;bottom:0;width:0;height:0;z-index:70;touch-action:none;' +
      '-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;transition:opacity .3s}' +
      '#padStick{position:fixed;left:max(22px,env(safe-area-inset-left,0px));bottom:150px;width:120px;height:120px;box-sizing:border-box;' +
      'border-radius:50%;background:rgba(8,18,40,.45);border:2px solid rgba(255,255,255,.4);' +
      'touch-action:none;cursor:pointer}' +
      '#padStick.on{background:rgba(8,18,40,.65)}' +
      '#padKnob{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;' +
      'border-radius:50%;background:rgba(255,255,255,.88);box-shadow:0 2px 8px rgba(0,0,0,.35);pointer-events:none}' +
      '#padAct{position:fixed;left:158px;bottom:172px;width:76px;height:76px;border-radius:50%;border:0;' +
      'background:#ffd23f;color:#0f1e3c;font:900 13px system-ui,sans-serif;letter-spacing:.04em;cursor:pointer;' +
      'box-shadow:0 6px 0 #b98f14,0 10px 22px rgba(8,18,40,.4);touch-action:none;padding:0}' +
      '#padAct.on{background:#ffe27a}';
    document.head.appendChild(css);
    ctlEl = document.createElement('div');
    ctlEl.id = 'padCtl';
    stickEl = document.createElement('div');
    stickEl.id = 'padStick';
    stickEl.setAttribute('aria-label', 'walk joystick: hold and drag to walk');
    knobEl = document.createElement('div');
    knobEl.id = 'padKnob';
    stickEl.appendChild(knobEl);
    stickEl.addEventListener('pointerdown', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      if (stickPid !== null) return;
      stickPid = ev.pointerId;
      try { stickEl.setPointerCapture(stickPid); } catch (e) {}
      stickEl.classList.add('on');
      stickPoint(ev);
    });
    /* The drag is tracked on window, not on the element: pointer
       capture can be dropped early by the browser (a lostpointercapture
       right after pointerdown killed the first build's drags), while
       window pointermove and pointerup keep arriving for the active
       pointer either way. lostpointercapture is deliberately NOT an
       end signal here. */
    window.addEventListener('pointermove', function (ev) {
      if (stickPid !== null && ev.pointerId === stickPid) stickPoint(ev);
    }, true);
    function end(ev) {
      if (stickPid === null) return;
      if (ev && ev.pointerId !== undefined && ev.pointerId !== stickPid) return;
      stickEnd();
    }
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
    var act = document.createElement('button');
    act.type = 'button';
    act.id = 'padAct';
    act.textContent = 'ACTION';
    act.setAttribute('aria-label', 'action: talk, interact, advance');
    var actPid = null;
    act.addEventListener('pointerdown', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      if (actPid !== null) return;
      actPid = ev.pointerId;
      try { act.setPointerCapture(actPid); } catch (e) {}
      act.classList.add('on');
      if (!typing()) down('e', 'ptr');
    });
    function actEnd(ev) {
      if (actPid === null) return;
      if (ev && ev.pointerId !== undefined && ev.pointerId !== actPid) return;
      actPid = null;
      act.classList.remove('on');
      up('e', 'ptr');
    }
    window.addEventListener('pointerup', actEnd, true);
    window.addEventListener('pointercancel', actEnd, true);
    ctlEl.appendChild(stickEl);
    ctlEl.appendChild(act);
    ctlEl.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    document.body.appendChild(ctlEl);
  }
  function ctlTick() {
    if (!ctlEl) { if (document.body) buildStick(); else return; }
    /* Dave, Dec 2 2026: the pointer joystick + ACTION overlay comes OFF,
       on desktop and mobile alike. It duplicated the game's own touch
       controls (the bottom-left stick and bottom-right ACTION the shells
       show on touch devices) and splashed across the desktop game where
       it never belonged. The physical gamepad polling below stays; only
       the visible overlay is retired. */
    /* Scoped exception, same day, from Dave's Quest readout in the VR
       chat (openarcade.lol/padtest): the flat Quest Browser reports a
       FINE pointer, so the game's own touch controls never render
       there, and it exposes no gamepads at all, so the laser pointer
       is the only input that page will ever get. On exactly that
       shape (touch present, pointer not coarse) this overlay is the
       only way to walk, so it shows there and only there. On touch
       devices the game's own controls appear and this stays off; on
       plain desktops it stays off. Both of Dave's orders hold. */
    var show = ('ontouchstart' in window) && !matchMedia('(pointer: coarse)').matches;
    if (window.__e2vrSession) show = false;
    else if (document.body.classList.contains('titleOn')) show = false;
    else { var t = document.getElementById('title'); if (t && !t.hidden) show = false; }
    if (show && typing()) show = false;
    var faded = show && performance.now() - padActiveAt < 2000;
    if (show !== ctlShown) {
      ctlShown = show;
      ctlEl.style.display = show ? 'block' : 'none';
      if (!show && stickPid !== null) stickEnd();
    }
    if (show && faded !== ctlFaded) { ctlFaded = faded; ctlEl.style.opacity = faded ? '0.25' : '1'; }
  }
  function frame() {
    requestAnimationFrame(frame);
    ctlTick();
    if (window.__e2vrSession) { releaseAll(true); return; } // vr.js drives input inside a headset session
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    var want = { left: false, right: false, up: false, down: false, run: false, e: false };
    var tap = { chat: false, map: false, esc: false, space: false };
    var any = false;
    for (var i = 0; i < pads.length; i++) {
      var gp = pads[i];
      if (!gp || !gp.connected) continue;
      any = true;
      readPad(gp, want, tap);
    }
    if (want.left || want.right || want.up || want.down || want.run || want.e ||
        tap.chat || tap.map || tap.esc || tap.space) padActiveAt = performance.now();
    if (!any || typing()) { releaseAll(); return; }
    if (want.left) down('arrowleft'); else up('arrowleft');
    if (want.right) down('arrowright'); else up('arrowright');
    if (want.up) down('arrowup'); else up('arrowup');
    if (want.down) down('arrowdown'); else up('arrowdown');
    if (want.run) down('shift'); else up('shift');
    if (want.e) down('e'); else up('e');
    if (tap.chat && !was.chat) pulse('t');
    if (tap.map && !was.map) pulse('m');
    if (tap.esc && !was.esc) pulse('escape');
    if (tap.space && !was.space) pulse(' ');
    was = tap;
  }
  requestAnimationFrame(frame);
})();
