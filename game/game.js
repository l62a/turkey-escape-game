/* Turkey Escape! — an original Thanksgiving runner.
 * No external assets: every sprite is drawn with canvas paths, every sound
 * is synthesized with WebAudio. No network requests are made.
 * Controls: Space / ArrowUp / W = jump, ArrowDown / S = slide,
 * P = pause, M = mute, Enter = start / restart. Mouse & touch buttons work too.
 */
(function () {
  'use strict';

  var W = 960, H = 540, GROUND_Y = 470;
  var ESCAPE_DIST = 1500;          // metres to the forest = win
  var GRAVITY = 2600, JUMP_V = -980;
  var BASE_SPEED = 330, MAX_SPEED = 640;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  function $(id) { return document.getElementById(id); }
  var el = {
    hud: $('hud'), score: $('hud-score'), dist: $('hud-dist'), lives: $('hud-lives'),
    speed: $('hud-speed'), best: $('hud-best'), escapeBar: $('escape-bar'),
    escapeFill: $('escape-fill'), escapeText: $('escape-text'),
    title: $('screen-title'), pause: $('screen-pause'), caught: $('screen-caught'),
    escaped: $('screen-escaped'), touch: $('touch-controls'),
    titleBest: $('title-best'), titleBestDist: $('title-best-dist')
  };

  // ------------------------------------------------------------ state
  var state = 'title';             // title | playing | paused | caught | escaped
  var muted = false;
  var best = 0, bestDist = 0;
  try {
    best = parseInt(localStorage.getItem('turkey-escape-best') || '0', 10) || 0;
    bestDist = parseInt(localStorage.getItem('turkey-escape-best-dist') || '0', 10) || 0;
  } catch (e) { /* storage unavailable (e.g. file:// in some browsers) */ }

  var G = null;                    // per-run game state
  var leaves = [];                 // ambient falling leaves
  var clouds = [];                 // drifting clouds
  var lastTs = 0, rafId = 0;

  function newRun() {
    return {
      t: 0, dist: 0, score: 0, corn: 0, golden: 0, bonus: 0, lives: 3, shield: false,
      speed: BASE_SPEED, level: 1,
      turkey: { x: 150, y: GROUND_Y, vy: 0, jumping: false, sliding: false, slideT: 0, invuln: 0, runPhase: 0 },
      obstacles: [], pickups: [], particles: [],
      spawnT: 1.4, cornT: 0.8, elapsed: 0,
      shake: 0, gobbleT: 2.5
    };
  }

  // ------------------------------------------------------------ audio (synthesized)
  var audioCtx = null;
  function ac() {
    if (!audioCtx) {
      try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    var c = ac(); if (!c) return;
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.12, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }
  var sfx = {
    jump: function () { tone(300, 0.16, 'square', 0.07, 620); },
    corn: function () { tone(880, 0.09, 'sine', 0.12); setTimeout(function () { tone(1318, 0.12, 'sine', 0.10); }, 70); },
    golden: function () { [660, 880, 1100, 1320].forEach(function (f, i) { setTimeout(function () { tone(f, 0.14, 'triangle', 0.12); }, i * 80); }); },
    hit: function () { tone(160, 0.25, 'sawtooth', 0.16, 60); tone(90, 0.3, 'square', 0.10, 45); },
    feather: function () { tone(520, 0.12, 'sine', 0.10, 1040); },
    win: function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { setTimeout(function () { tone(f, 0.25, 'triangle', 0.13); }, i * 130); }); },
    caught: function () { [400, 350, 300, 200, 120].forEach(function (f, i) { setTimeout(function () { tone(f, 0.28, 'sawtooth', 0.10); }, i * 150); }); },
    gobble: function () { tone(220, 0.07, 'square', 0.05, 180); setTimeout(function () { tone(200, 0.07, 'square', 0.05, 160); }, 90); }
  };

  // ------------------------------------------------------------ helpers
  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function show(node, on) { node.classList.toggle('hidden', !on); }
  function fmt(n) { return String(Math.floor(n)); }

  function saveBest() {
    var changed = false;
    if (G.score > best) { best = G.score; changed = true; }
    if (G.dist > bestDist) { bestDist = Math.floor(G.dist); changed = true; }
    try {
      localStorage.setItem('turkey-escape-best', String(best));
      localStorage.setItem('turkey-escape-best-dist', String(bestDist));
    } catch (e) { /* ignore */ }
    return changed;
  }

  // ------------------------------------------------------------ flow
  function setState(s) {
    state = s;
    show(el.title, s === 'title');
    show(el.pause, s === 'paused');
    show(el.caught, s === 'caught');
    show(el.escaped, s === 'escaped');
    show(el.hud, s === 'playing' || s === 'paused');
    show(el.escapeBar, s === 'playing' || s === 'paused');
    show(el.touch, s === 'playing');
    if (s === 'title') {
      el.titleBest.textContent = fmt(best);
      el.titleBestDist.textContent = fmt(bestDist) + ' m';
    }
  }

  function startGame() {
    G = newRun();
    setState('playing');
    ac(); // unlock audio on the user's gesture
    updateHUD();
  }
  function pauseGame() { if (state === 'playing') setState('paused'); }
  function resumeGame() { if (state === 'paused') setState('playing'); }
  function quitToTitle() { G = newRun(); setState('title'); }

  function endCaught() {
    var isBest = saveBest();
    $('caught-text').textContent = 'Farmer Gus got you after ' + fmt(G.dist) +
      ' m — only ' + fmt(ESCAPE_DIST - G.dist) + ' m from the forest!';
    $('final-score').textContent = fmt(G.score);
    $('final-dist').textContent = fmt(G.dist) + ' m';
    $('final-corn').textContent = fmt(G.corn);
    $('final-best').textContent = fmt(best);
    show($('new-best'), isBest);
    setState('caught');
    sfx.caught();
  }
  function endEscaped() {
    var isBest = saveBest();
    $('win-score').textContent = fmt(G.score);
    $('win-time').textContent = fmt(G.elapsed) + ' s';
    $('win-corn').textContent = fmt(G.corn);
    $('win-best').textContent = fmt(best);
    show($('win-new-best'), isBest);
    setState('escaped');
    sfx.win();
  }

  // ------------------------------------------------------------ actions
  function doJump() {
    if (state !== 'playing' || !G) return;
    var tk = G.turkey;
    if (!tk.jumping) {
      tk.jumping = true; tk.vy = JUMP_V; tk.sliding = false; tk.slideT = 0;
      sfx.jump();
      dust(tk.x + 10, GROUND_Y, 5);
    }
  }
  function doSlide() {
    if (state !== 'playing' || !G) return;
    var tk = G.turkey;
    if (tk.jumping) return; // cannot slide mid-air
    tk.sliding = true; tk.slideT = 0.55;
  }

  // ------------------------------------------------------------ spawning
  var OBSTACLES = ['oven', 'knife', 'fence', 'pumpkin', 'branch'];
  function spawnObstacle() {
    var type = OBSTACLES[Math.floor(Math.random() * OBSTACLES.length)];
    var o = { type: type, x: W + 40, passed: false };
    if (type === 'oven') { o.w = 66; o.h = 82; }
    else if (type === 'knife') { o.w = 60; o.h = 42; }
    else if (type === 'fence') { o.w = 74; o.h = 54; }
    else if (type === 'pumpkin') { o.w = 54; o.h = 46; }
    else { o.w = 84; o.h = 26; o.y = GROUND_Y - 78; } // branch: slide under it
    G.obstacles.push(o);
  }
  function spawnPickup() {
    var r = Math.random();
    if (r < 0.08) { // magic feather: one free hit
      G.pickups.push({ kind: 'feather', x: W + 40, y: GROUND_Y - 120, w: 30, h: 30 });
    } else if (r < 0.22) { // golden corn
      G.pickups.push({ kind: 'gold', x: W + 40, y: GROUND_Y - 110, w: 30, h: 30 });
    } else { // corn row (3 kernels, sometimes high so you jump for them)
      var high = Math.random() < 0.4, y = high ? GROUND_Y - 120 : GROUND_Y - 34;
      for (var i = 0; i < 3; i++) {
        G.pickups.push({ kind: 'corn', x: W + 40 + i * 38, y: y, w: 26, h: 26 });
      }
    }
  }

  // ------------------------------------------------------------ particles
  function dust(x, y, n) {
    for (var i = 0; i < n; i++) {
      G.particles.push({ kind: 'dust', x: x + rand(-8, 8), y: y - rand(0, 6), vx: rand(-40, -10), vy: rand(-50, -10), life: rand(0.3, 0.6), max: 0.6, r: rand(2, 5) });
    }
  }
  function featherBurst(x, y) {
    for (var i = 0; i < 10; i++) {
      G.particles.push({ kind: 'feather', x: x, y: y, vx: rand(-120, 60), vy: rand(-160, -40), life: rand(0.6, 1.1), max: 1.1, r: rand(3, 6), rot: rand(0, 6.28), vr: rand(-6, 6) });
    }
  }

  // ------------------------------------------------------------ update
  function turkeyBox() {
    var tk = G.turkey;
    var h = tk.sliding ? 34 : 58;
    return { x: tk.x - 26, y: tk.y - h, w: 56, h: h };
  }
  function obstacleBox(o) {
    var y = (o.type === 'branch') ? o.y : GROUND_Y - o.h;
    return { x: o.x + 5, y: y + 4, w: o.w - 10, h: o.h - 4 };
  }
  function hit(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function update(dt) {
    if (state !== 'playing' || !G) return;
    G.t += dt; G.elapsed += dt;
    var tk = G.turkey;

    // speed & level ramp with distance
    G.speed = Math.min(MAX_SPEED, BASE_SPEED + G.dist * 0.22);
    G.level = 1 + Math.floor(G.dist / 250);
    G.dist += (G.speed * dt) / 14; // ~1 m per 14 px at base speed
    G.score = Math.floor(G.dist) + G.corn * 10 + G.golden * 40 + G.bonus;

    // turkey physics
    if (tk.jumping) {
      tk.vy += GRAVITY * dt; tk.y += tk.vy * dt;
      if (tk.y >= GROUND_Y) { tk.y = GROUND_Y; tk.jumping = false; tk.vy = 0; dust(tk.x + 10, GROUND_Y, 4); }
    }
    if (tk.sliding) { tk.slideT -= dt; if (tk.slideT <= 0) tk.sliding = false; }
    tk.runPhase += dt * (G.speed / 28);
    if (tk.invuln > 0) tk.invuln -= dt;
    if (!tk.jumping && Math.floor(G.t * 10) % 3 === 0 && Math.random() < 0.3) dust(tk.x - 20, GROUND_Y, 1);

    // occasional gobble
    G.gobbleT -= dt;
    if (G.gobbleT <= 0) { G.gobbleT = rand(3, 6); sfx.gobble(); }

    // spawn
    G.spawnT -= dt;
    if (G.spawnT <= 0) {
      spawnObstacle();
      G.spawnT = clamp(950 - G.speed * 0.55, 380, 950) / 1000 * rand(0.85, 1.3);
    }
    G.cornT -= dt;
    if (G.cornT <= 0) { spawnPickup(); G.cornT = rand(1.6, 3.2); }

    // move obstacles & pickups
    var i, o, p;
    for (i = G.obstacles.length - 1; i >= 0; i--) {
      o = G.obstacles[i]; o.x -= G.speed * dt;
      if (!o.passed && o.x + o.w < tk.x) { o.passed = true; G.bonus += 5; }
      if (o.x + o.w < -20) G.obstacles.splice(i, 1);
    }
    for (i = G.pickups.length - 1; i >= 0; i--) {
      p = G.pickups[i]; p.x -= G.speed * dt;
      if (p.x < -40) { G.pickups.splice(i, 1); continue; }
      if (hit(turkeyBox(), { x: p.x, y: p.y, w: p.w, h: p.h })) {
        if (p.kind === 'corn') { G.corn++; sfx.corn(); }
        else if (p.kind === 'gold') { G.corn++; G.golden = (G.golden || 0) + 1; sfx.golden(); }
        else { G.shield = true; sfx.feather(); }
        G.pickups.splice(i, 1);
      }
    }

    // collisions
    if (tk.invuln <= 0) {
      var tb = turkeyBox();
      for (i = 0; i < G.obstacles.length; i++) {
        if (hit(tb, obstacleBox(G.obstacles[i]))) {
          G.obstacles.splice(i, 1);
          if (G.shield) {
            G.shield = false; tk.invuln = 1.2; featherBurst(tk.x, tk.y - 30);
            sfx.feather();
          } else {
            G.lives--; tk.invuln = 1.4; G.shake = 0.35; featherBurst(tk.x, tk.y - 30);
            sfx.hit();
            if (G.lives <= 0) { updateHUD(); endCaught(); return; }
          }
          break;
        }
      }
    }

    // particles
    for (i = G.particles.length - 1; i >= 0; i--) {
      p = G.particles[i]; p.life -= dt;
      if (p.life <= 0) { G.particles.splice(i, 1); continue; }
      p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt;
      if (p.kind === 'feather') { p.vy += 120 * dt; p.rot += p.vr * dt; }
    }
    if (G.shake > 0) G.shake -= dt;

    // win!
    if (G.dist >= ESCAPE_DIST) { updateHUD(); endEscaped(); return; }
    updateHUD();
  }

  function updateHUD() {
    if (!G) return;
    el.score.textContent = fmt(G.score);
    el.dist.textContent = fmt(G.dist) + ' m';
    el.lives.textContent = '♥'.repeat(Math.max(0, G.lives)) + '♡'.repeat(Math.max(0, 3 - G.lives)) + (G.shield ? ' 🪶' : '');
    el.speed.textContent = 'Lv ' + G.level;
    el.best.textContent = fmt(Math.max(best, G.score));
    var pct = clamp(G.dist / ESCAPE_DIST * 100, 0, 100);
    el.escapeFill.style.width = pct + '%';
    el.escapeText.textContent = 'ESCAPE: ' + fmt(G.dist) + ' / ' + ESCAPE_DIST + ' m — the forest is near!';
  }

  // ------------------------------------------------------------ drawing
  function initScenery() {
    leaves = []; clouds = [];
    for (var i = 0; i < 26; i++) leaves.push({ x: rand(0, W), y: rand(0, H), s: rand(4, 9), vy: rand(18, 46), vx: rand(-14, 14), rot: rand(0, 6.28), vr: rand(-1.5, 1.5), c: ['#e67e22', '#d35400', '#f1c40f', '#c0392b'][i % 4] });
    for (var j = 0; j < 5; j++) clouds.push({ x: rand(0, W), y: rand(30, 130), s: rand(0.7, 1.4), v: rand(6, 16) });
  }

  function drawBackground(dt) {
    // sunset sky
    var sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#ff9a3c'); sky.addColorStop(0.55, '#ff7b54'); sky.addColorStop(1, '#c94b6d');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, GROUND_Y + 2);
    // low sun
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(780, 150, 46, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,243,176,.35)';
    ctx.beginPath(); ctx.arc(780, 150, 66, 0, 6.29); ctx.fill();
    // clouds
    ctx.fillStyle = 'rgba(255,235,205,.85)';
    clouds.forEach(function (c) {
      c.x += c.v * dt; if (c.x > W + 90) c.x = -90;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 52 * c.s, 16 * c.s, 0, 0, 6.29);
      ctx.ellipse(c.x - 30 * c.s, c.y + 6, 30 * c.s, 12 * c.s, 0, 0, 6.29);
      ctx.ellipse(c.x + 32 * c.s, c.y + 6, 32 * c.s, 12 * c.s, 0, 0, 6.29);
      ctx.fill();
    });
    // distant hills + farmhouse + barn (parallax, slow)
    var off = G ? (G.dist * 2 % 960) : 0;
    ctx.fillStyle = '#8e4a2f';
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y);
    for (var x = -960; x <= W; x += 120) ctx.quadraticCurveTo(x + 60 - off * 0.2, GROUND_Y - 70, x + 120 - off * 0.2, GROUND_Y);
    ctx.lineTo(W, GROUND_Y); ctx.closePath(); ctx.fill();
    drawFarmhouse(180 - off * 0.35, GROUND_Y - 78);
    drawBarn(700 - off * 0.35, GROUND_Y - 92);
    // cornfield stalks
    ctx.strokeStyle = '#5d8a2a'; ctx.lineWidth = 3;
    for (var s = 0; s < 14; s++) {
      var sx = ((s * 73 - (G ? G.dist * 6 : 0)) % (W + 60) + W + 60) % (W + 60) - 30;
      ctx.beginPath(); ctx.moveTo(sx, GROUND_Y); ctx.lineTo(sx + 4, GROUND_Y - 52); ctx.stroke();
      ctx.fillStyle = '#f1c40f';
      ctx.beginPath(); ctx.ellipse(sx + 8, GROUND_Y - 40, 6, 12, 0.5, 0, 6.29); ctx.fill();
    }
    // ground
    ctx.fillStyle = '#7a4a21'; ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = '#8f5c2c'; ctx.fillRect(0, GROUND_Y, W, 8);
    ctx.fillStyle = '#5d8a2a'; ctx.fillRect(0, GROUND_Y - 4, W, 6);
    // ground dashes rushing past
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    for (var d = 0; d < 8; d++) {
      var dx = ((d * 137 - (G ? G.dist * 14 : 0)) % (W + 80) + W + 80) % (W + 80) - 40;
      ctx.fillRect(dx, GROUND_Y + 30, 34, 5);
      ctx.fillRect(dx + 50, GROUND_Y + 56, 22, 4);
    }
    // falling leaves
    leaves.forEach(function (l) {
      l.y += l.vy * dt; l.x += (l.vx + Math.sin(l.y / 40) * 12) * dt; l.rot += l.vr * dt;
      if (l.y > H) { l.y = -10; l.x = rand(0, W); }
      ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.rot);
      ctx.fillStyle = l.c;
      ctx.beginPath(); ctx.ellipse(0, 0, l.s, l.s * 0.55, 0, 0, 6.29); ctx.fill();
      ctx.restore();
    });
  }

  function drawFarmhouse(x, y) {
    ctx.fillStyle = '#f5e6c8'; ctx.fillRect(x, y, 90, 78);
    ctx.fillStyle = '#a93226';
    ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.lineTo(x + 45, y - 34); ctx.lineTo(x + 98, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a2d00'; ctx.fillRect(x + 36, y + 44, 18, 34);
    ctx.fillStyle = '#ffd966'; ctx.fillRect(x + 12, y + 16, 16, 16); ctx.fillRect(x + 62, y + 16, 16, 16);
  }
  function drawBarn(x, y) {
    ctx.fillStyle = '#b03a2e'; ctx.fillRect(x, y, 100, 92);
    ctx.fillStyle = '#7b241c';
    ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 50, y - 30); ctx.lineTo(x + 106, y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f5e6c8'; ctx.lineWidth = 3;
    ctx.strokeRect(x + 34, y + 34, 32, 58);
    ctx.beginPath(); ctx.moveTo(x + 34, y + 34); ctx.lineTo(x + 66, y + 92); ctx.moveTo(x + 66, y + 34); ctx.lineTo(x + 34, y + 92); ctx.stroke();
  }

  function drawTurkey(tk) {
    var x = tk.x, y = tk.y, slide = tk.sliding, jump = tk.jumping;
    var blink = (tk.invuln > 0 && Math.floor(G.t * 12) % 2 === 0);
    ctx.save();
    if (blink) ctx.globalAlpha = 0.35;
    ctx.translate(x, y);
    if (slide) ctx.scale(1.25, 0.62);
    var legSwing = jump ? 0 : Math.sin(tk.runPhase) * 10;
    // legs
    ctx.strokeStyle = '#e67e22'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(-8 + legSwing, 0); ctx.moveTo(8, -14); ctx.lineTo(8 - legSwing, 0); ctx.stroke();
    ctx.fillStyle = '#e67e22';
    ctx.beginPath(); ctx.ellipse(-8 + legSwing, 0, 7, 3, 0, 0, 6.29); ctx.ellipse(8 - legSwing, 0, 7, 3, 0, 0, 6.29); ctx.fill();
    // tail feathers (fanned, behind = left)
    var cols = ['#b5651d', '#d2691e', '#8b4513', '#e67e22', '#a0522d'];
    for (var i = 0; i < 5; i++) {
      var ang = -2.4 + i * 0.42, flap = jump ? 0.15 : Math.sin(tk.runPhase) * 0.05;
      ctx.save(); ctx.translate(-22, -26); ctx.rotate(ang + flap);
      ctx.fillStyle = cols[i];
      ctx.beginPath(); ctx.ellipse(-16, 0, 17, 7, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#f1c40f';
      ctx.beginPath(); ctx.ellipse(-28, 0, 5, 3.5, 0, 0, 6.29); ctx.fill();
      ctx.restore();
    }
    // body
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath(); ctx.ellipse(0, -28, 30, 22, -0.12, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#a9713f';
    ctx.beginPath(); ctx.ellipse(4, -22, 20, 13, -0.1, 0, 6.29); ctx.fill();
    // wing
    var wingFlap = jump ? -0.7 : Math.sin(tk.runPhase * 1.2) * 0.18;
    ctx.save(); ctx.translate(-4, -30); ctx.rotate(wingFlap);
    ctx.fillStyle = '#6e4423';
    ctx.beginPath(); ctx.ellipse(-6, 0, 16, 9, -0.4, 0, 6.29); ctx.fill();
    ctx.restore();
    // head
    ctx.fillStyle = '#a06a35';
    ctx.beginPath(); ctx.arc(24, -52, 12, 0, 6.29); ctx.fill();
    // beak + wattle + snood
    ctx.fillStyle = '#f39c12';
    ctx.beginPath(); ctx.moveTo(34, -54); ctx.lineTo(46, -50); ctx.lineTo(34, -47); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e74c3c';
    ctx.beginPath(); ctx.ellipse(30, -42, 4, 7, 0.3, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.ellipse(28, -60, 3, 6, -0.3, 0, 6.29); ctx.fill();
    // eye
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(27, -55, 3.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(28, -55, 1.8, 0, 6.29); ctx.fill();
    ctx.restore();
    // shield ring
    if (G.shield) {
      ctx.strokeStyle = 'rgba(155,225,93,.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y - 30, 46 + Math.sin(G.t * 5) * 3, 0, 6.29); ctx.stroke();
    }
  }

  function drawFarmer() {
    if (!G) return;
    var gap = 20 + G.lives * 18; // the fewer lives, the closer he gets
    var x = G.turkey.x - gap - 30, y = GROUND_Y;
    var ph = G.turkey.runPhase * 1.15, swing = Math.sin(ph) * 12;
    ctx.save(); ctx.translate(x, y);
    // legs (overalls)
    ctx.strokeStyle = '#2e5aa8'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4, -34); ctx.lineTo(-4 + swing, 0); ctx.moveTo(6, -34); ctx.lineTo(6 - swing, 0); ctx.stroke();
    // body: red plaid shirt
    ctx.fillStyle = '#c0392b'; ctx.fillRect(-14, -62, 30, 30);
    ctx.strokeStyle = '#7b241c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-14, -52); ctx.lineTo(16, -52); ctx.moveTo(-14, -42); ctx.lineTo(16, -42); ctx.moveTo(-4, -62); ctx.lineTo(-4, -32); ctx.stroke();
    // overalls straps + front
    ctx.fillStyle = '#2e5aa8'; ctx.fillRect(-10, -62, 22, 12);
    // reaching arm
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(12, -56); ctx.lineTo(30, -48 + Math.sin(ph) * 3); ctx.stroke();
    ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(31, -48 + Math.sin(ph) * 3, 5, 0, 6.29); ctx.fill();
    // head + beard + straw hat
    ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(4, -72, 11, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#e5e5e5'; ctx.beginPath(); ctx.ellipse(4, -63, 9, 6, 0, 0, 3.15); ctx.fill();
    ctx.fillStyle = '#f1c40f';
    ctx.beginPath(); ctx.ellipse(4, -80, 20, 5, 0, 0, 6.29); ctx.fill();
    ctx.fillRect(-8, -92, 24, 10);
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(8, -74, 1.8, 0, 6.29); ctx.fill();
    // pitchfork in the other hand
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-16, -58); ctx.lineTo(-26, -96); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-30, -96); ctx.lineTo(-26, -104); ctx.moveTo(-26, -96); ctx.lineTo(-22, -104); ctx.moveTo(-26, -96); ctx.lineTo(-26, -106); ctx.stroke();
    ctx.restore();
    // "he's getting closer" warning
    if (G.lives === 1) {
      ctx.fillStyle = '#ff5b6e'; ctx.font = 'bold 15px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('⚠ HE IS RIGHT BEHIND YOU!', x + 10, y - 116);
    }
  }

  function drawObstacle(o) {
    var y = GROUND_Y;
    if (o.type === 'oven') {
      var ox = o.x, oy = y - o.h;
      ctx.fillStyle = '#5d6d7e'; ctx.fillRect(ox, oy, o.w, o.h);
      ctx.fillStyle = '#2c3e50'; ctx.fillRect(ox + 6, oy + 34, o.w - 12, 38);
      ctx.fillStyle = '#ff7b2f';
      ctx.beginPath(); ctx.arc(ox + o.w / 2, oy + 53, 9, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#f1c40f';
      for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(ox + 16 + k * 17, oy + 12, 4, 0, 6.29); ctx.fill(); }
      ctx.fillStyle = '#2c3e50'; ctx.fillRect(ox + o.w - 14, oy - 16, 10, 16);
      ctx.fillStyle = '#e74c3c'; ctx.font = 'bold 11px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('HOT!', ox + o.w / 2, oy + 26);
    } else if (o.type === 'knife') {
      ctx.save(); ctx.translate(o.x + o.w / 2, y); ctx.rotate(-0.5);
      ctx.fillStyle = '#dfe6e9';
      ctx.beginPath(); ctx.moveTo(-26, -6); ctx.lineTo(18, -14); ctx.lineTo(30, -4); ctx.lineTo(-26, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6e2c00'; ctx.fillRect(-38, -5, 14, 10);
      ctx.restore();
      ctx.fillStyle = '#7f8c8d'; ctx.beginPath(); ctx.ellipse(o.x + o.w / 2, y + 2, 30, 4, 0, 0, 6.29); ctx.fill();
    } else if (o.type === 'fence') {
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(o.x, y - 52, 8, 52); ctx.fillRect(o.x + o.w - 8, y - 52, 8, 52);
      ctx.fillRect(o.x, y - 48, o.w, 9); ctx.fillRect(o.x, y - 26, o.w, 9);
      ctx.fillStyle = '#a9713f'; ctx.fillRect(o.x, y - 48, o.w, 3);
    } else if (o.type === 'pumpkin') {
      ctx.fillStyle = '#e67e22';
      ctx.beginPath(); ctx.ellipse(o.x + o.w / 2, y - 22, 27, 23, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#c85a00'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(o.x + o.w / 2, y - 44); ctx.lineTo(o.x + o.w / 2, y - 2); ctx.stroke();
      ctx.fillStyle = '#2e7d32'; ctx.fillRect(o.x + o.w / 2 - 3, y - 52, 6, 10);
      ctx.fillStyle = '#2c1a08';
      ctx.beginPath(); ctx.arc(o.x + 18, y - 28, 3, 0, 6.29); ctx.arc(o.x + 36, y - 28, 3, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(o.x + 27, y - 16, 7, 0.15, 2.9); ctx.stroke();
    } else if (o.type === 'branch') {
      ctx.strokeStyle = '#6e4423'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(o.x - 6, o.y + 12); ctx.lineTo(o.x + o.w + 6, o.y + 12); ctx.stroke();
      ctx.fillStyle = '#c0392b';
      [[12, -2], [34, 6], [58, -4], [74, 4]].forEach(function (p) {
        ctx.beginPath(); ctx.ellipse(o.x + p[0], o.y + 12 + p[1], 9, 6, 0.6, 0, 6.29); ctx.fill();
      });
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('▼ SLIDE! ▼', o.x + o.w / 2, o.y - 8);
    }
  }

  function drawPickup(p) {
    if (p.kind === 'corn') {
      ctx.fillStyle = '#f1c40f';
      ctx.beginPath(); ctx.ellipse(p.x + 13, p.y + 13, 9, 13, 0.4, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#27ae60';
      ctx.beginPath(); ctx.ellipse(p.x + 6, p.y + 22, 7, 4, -0.6, 0, 6.29); ctx.fill();
    } else if (p.kind === 'gold') {
      ctx.fillStyle = '#ffd700';
      ctx.beginPath(); ctx.arc(p.x + 15, p.y + 15, 13, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#b8860b'; ctx.font = 'bold 15px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('★', p.x + 15, p.y + 21);
    } else {
      ctx.fillStyle = '#9be15d';
      ctx.save(); ctx.translate(p.x + 15, p.y + 15); ctx.rotate(-0.5);
      ctx.beginPath(); ctx.ellipse(0, 0, 6, 14, 0, 0, 6.29); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 10px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('SHIELD', p.x + 15, p.y + 34);
    }
  }

  function drawParticles() {
    G.particles.forEach(function (p) {
      var a = clamp(p.life / p.max, 0, 1);
      if (p.kind === 'dust') {
        ctx.fillStyle = 'rgba(190,150,100,' + (a * 0.7) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * a + 1, 0, 6.29); ctx.fill();
      } else {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
        ctx.fillStyle = 'rgba(180,110,50,' + a + ')';
        ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.5, 0, 0, 6.29); ctx.fill();
        ctx.restore();
      }
    });
  }

  function render(dt) {
    ctx.save();
    if (G && G.shake > 0) ctx.translate(rand(-4, 4), rand(-3, 3));
    drawBackground(dt);
    if (G) {
      G.obstacles.forEach(drawObstacle);
      G.pickups.forEach(drawPickup);
      drawFarmer();
      drawTurkey(G.turkey);
      drawParticles();
      // distance markers every 250 m
      if (state === 'playing') {
        ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = 'bold 13px Trebuchet MS, sans-serif'; ctx.textAlign = 'right';
        ctx.fillText(Math.floor(G.dist / 250) * 250 + ' m checkpoint', W - 14, 72);
      }
    } else {
      // idle title backdrop: a turkey waiting on the farm
      var idle = { x: 300, y: GROUND_Y, vy: 0, jumping: false, sliding: false, slideT: 0, invuln: 0, runPhase: 1.2 };
      var keep = G; G = { t: 0.5, shield: false, particles: [] };
      drawTurkey(idle);
      G = keep;
    }
    ctx.restore();
  }

  // ------------------------------------------------------------ main loop
  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    var dt = Math.min(0.033, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts;
    if (state === 'playing') update(dt);
    render(dt);
  }

  // ------------------------------------------------------------ input
  document.addEventListener('keydown', function (e) {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (state === 'title' || state === 'caught' || state === 'escaped') startGame();
      else doJump();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault(); doSlide();
    } else if (e.code === 'KeyP') {
      if (state === 'playing') pauseGame(); else if (state === 'paused') resumeGame();
    } else if (e.code === 'KeyM') { toggleMute(); }
    else if (e.code === 'Enter') {
      if (state === 'title' || state === 'caught' || state === 'escaped') startGame();
      else if (state === 'paused') resumeGame();
    } else if (e.code === 'Escape') {
      if (state === 'playing') pauseGame(); else if (state === 'paused') resumeGame();
    }
  });
  canvas.addEventListener('pointerdown', function (e) {
    if (state !== 'playing') return;
    // left half = jump, right half = slide (simple touch scheme)
    if (e.offsetX < W / 2) doJump(); else doSlide();
  });

  function toggleMute() {
    muted = !muted;
    $('btn-mute').textContent = muted ? '🔇' : '🔊';
  }

  $('btn-start').addEventListener('click', startGame);
  $('btn-retry').addEventListener('click', startGame);
  $('btn-again').addEventListener('click', startGame);
  $('btn-resume').addEventListener('click', resumeGame);
  $('btn-quit').addEventListener('click', quitToTitle);
  $('btn-title-caught').addEventListener('click', quitToTitle);
  $('btn-title-win').addEventListener('click', quitToTitle);
  $('btn-pause').addEventListener('click', function () { if (state === 'playing') pauseGame(); else if (state === 'paused') resumeGame(); });
  $('btn-mute').addEventListener('click', toggleMute);
  $('btn-jump').addEventListener('click', doJump);
  $('btn-slide').addEventListener('click', doSlide);

  // ------------------------------------------------------------ test hooks (not part of play)
  window.TurkeyGame = {
    get state() { return state; },
    get run() { return G; },
    get best() { return best; },
    get escapeDist() { return ESCAPE_DIST; },
    start: startGame, jump: doJump, slide: doSlide,
    pause: pauseGame, resume: resumeGame,
    debug: {
      setDistance: function (m) { if (G) { G.dist = m; G.score = Math.floor(m); } },
      setLives: function (n) { if (G) G.lives = n; },
      spawn: function (type) { if (G) { var o = { type: type, x: G.turkey.x + 30, passed: false }; if (type === 'oven') { o.w = 66; o.h = 82; } else if (type === 'knife') { o.w = 60; o.h = 42; } else if (type === 'fence') { o.w = 74; o.h = 54; } else if (type === 'pumpkin') { o.w = 54; o.h = 46; } else { o.w = 84; o.h = 26; o.y = GROUND_Y - 78; } G.obstacles.push(o); } }
    }
  };
  window.__turkeyGame = window.TurkeyGame;

  // ------------------------------------------------------------ boot
  G = newRun();
  initScenery();
  setState('title');
  updateHUD();
  requestAnimationFrame(loop);
})();
