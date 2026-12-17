(() => {
  "use strict";

  const { clamp, num, storeSet } = Arcade;

  const BEST_SCORE_KEY = "classicGame.kelerengNeon.bestScore";
  const BEST_LEVEL_KEY = "classicGame.kelerengNeon.bestLevel";

  const MARBLE_R = 0.046;
  const START = { x: 0, y: 0.8 };
  const BASE_RING = 0.52;
  const MIN_RING = 0.3;
  const RING_STEP = 0.028;
  const MAX_TARGETS = 10;
  const STEP = 1 / 180;
  const DRAG = 1.55;
  const STOP_SPEED = 0.04;
  const RESTITUTION = 0.96;
  const WALL_RESTITUTION = 0.86;
  const MIN_SHOT_SPEED = 1.4;
  const MAX_SHOT_SPEED = 5.2;
  const MIN_POWER = 0.06;
  const CHARGE_TIME = 1.1;
  const AIM_RATE = 2.1;
  const TAU = Math.PI * 2;
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TARGET_COLORS = ["#5ee7ff", "#ff5bd8", "#ffd166", "#4fffb0", "#b388ff", "#ff8c42", "#7ef9ff", "#ff7aa8", "#9dff6b", "#ffa94d"];

  let shell;
  let ctx;
  let W = 800;
  let H = 700;
  let view = { cx: 400, cy: 340, r: 300, maxPull: 160 };
  let last = performance.now();
  let elapsed = 0;

  let state = "menu";
  let phase = "aim";
  let level = 1;
  let score = 0;
  let shotsLeft = 0;
  let shotsTotal = 0;
  let ringR = BASE_RING;
  let bestScore = num(BEST_SCORE_KEY, 0);
  let bestLevel = num(BEST_LEVEL_KEY, 0);

  let targets = [];
  let ghosts = [];
  let shooter = { x: START.x, y: START.y, vx: 0, vy: 0, r: MARBLE_R, spin: 0 };
  let shotHits = 0;
  let levelClearTimer = 0;
  let accum = 0;
  let aimAngle = -Math.PI / 2;
  let charging = false;
  let chargePower = 0;
  let drag = null;
  let keys = { left: false, right: false };
  let particles = [];
  let floats = [];
  let ripples = [];
  let stepEvents = [];
  let shake = 0;
  let flashBanner = null;
  let lastClack = 0;
  let lastWall = 0;
  let hudCache = {};

  const fmt = (value) => Number(value).toLocaleString("id-ID");
  const round3 = (value) => Math.round(value * 1000) / 1000;

  shell = Arcade.createShell({
    game: "kelerengNeon",
    brand: "KELERENG<span>NEON</span>",
    title: "KELERENG NEON",
    footer: "KELERENG NEON · MARBLES / 34",
    accent: "#5ee7ff",
    status: "SIAP",
    hint: "tarik &amp; lepas untuk menembak · panah kiri/kanan putar bidikan · tahan <kbd>Space</kbd> isi power lalu lepas untuk tembak · <kbd>P</kbd> pause",
    stats: [
      { key: "skor", label: "SKOR", value: "0" },
      { key: "level", label: "LEVEL", value: "1", className: "accent-mint" },
      { key: "peluru", label: "TEMBAKAN", value: "6", className: "accent-orange" },
      { key: "rekor", label: "REKOR", value: fmt(bestScore) }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  ctx = shell.canvas.getContext("2d");

  // ---------------------------------------------------------------------------
  // Aturan level
  // ---------------------------------------------------------------------------

  function shotsForLevel(n) {
    return n <= 2 ? 6 : 5;
  }

  function targetsForLevel(n) {
    return Math.min(MAX_TARGETS, 4 + n);
  }

  function ringForLevel(n) {
    return Math.max(MIN_RING, BASE_RING - (n - 1) * RING_STEP);
  }

  function makeTarget(x, y, index) {
    return {
      x,
      y,
      vx: 0,
      vy: 0,
      r: MARBLE_R,
      color: TARGET_COLORS[index % TARGET_COLORS.length],
      spin: (index * 1.7) % TAU,
      style: index % 4
    };
  }

  function spawnTargets(count) {
    const list = [];
    const maxDist = Math.max(0.08, ringR - MARBLE_R - 0.025);
    let minGap = MARBLE_R * 2 + 0.02;
    let guard = 0;
    while (list.length < count && guard < 6000) {
      guard += 1;
      if (guard === 2500) minGap = MARBLE_R * 2 + 0.006;
      const rad = Math.sqrt(Math.random()) * Math.max(0.04, maxDist - MARBLE_R * 0.4);
      const ang = Math.random() * TAU;
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      if (list.some((t) => Math.hypot(t.x - x, t.y - y) < minGap)) continue;
      list.push(makeTarget(x, y, list.length));
    }
    // Cadangan deterministik bila sampling acak belum cukup.
    let attempt = 0;
    while (list.length < count && attempt < 400) {
      attempt += 1;
      const ring = maxDist * (0.35 + 0.65 * ((attempt % 5) / 4));
      const ang = attempt * 2.39996 + list.length;
      const x = Math.cos(ang) * ring;
      const y = Math.sin(ang) * ring;
      if (list.some((t) => Math.hypot(t.x - x, t.y - y) < MARBLE_R * 2 + 0.002)) continue;
      list.push(makeTarget(x, y, list.length));
    }
    return list;
  }

  function setupLevel(n, options = {}) {
    const { record = true, banner = true } = options;
    level = n;
    if (record && level > bestLevel) {
      bestLevel = level;
      storeSet(BEST_LEVEL_KEY, bestLevel);
    }
    ringR = ringForLevel(level);
    shotsTotal = shotsForLevel(level);
    shotsLeft = shotsTotal;
    shotHits = 0;
    shooter.x = START.x;
    shooter.y = START.y;
    shooter.vx = 0;
    shooter.vy = 0;
    shooter.spin = 0;
    aimAngle = -Math.PI / 2;
    charging = false;
    chargePower = 0;
    drag = null;
    targets = spawnTargets(targetsForLevel(level));
    ghosts = [];
    particles = [];
    floats = [];
    ripples = [];
    stepEvents = [];
    accum = 0;
    phase = "aim";
    flashBanner = banner
      ? { text: `LEVEL ${level}`, sub: `${targets.length} SASARAN · ${shotsTotal} TEMBAKAN`, color: "#5ee7ff", timer: 1.7, max: 1.7 }
      : null;
    refreshHud(true);
    if (state === "playing") shell.setStatus("BIDIK");
  }

  function startGame() {
    score = 0;
    state = "playing";
    shell.hideOverlay();
    shell.audio.ensure();
    setupLevel(1);
    shell.setStatus("BIDIK");
    shell.toast("TARIK & LEPAS UNTUK MENEMBAK", 1600);
    last = performance.now();
    refreshHud(true);
  }

  function refreshHud(force) {
    const values = {
      skor: fmt(score),
      level: String(level),
      peluru: String(shotsLeft),
      rekor: fmt(Math.max(bestScore, score))
    };
    if (force || values.skor !== hudCache.skor) shell.setStat("skor", values.skor);
    if (force || values.level !== hudCache.level) shell.setStat("level", values.level);
    if (force || values.peluru !== hudCache.peluru) {
      shell.setStat("peluru", values.peluru, { urgent: shotsLeft <= 1 && state === "playing" && phase === "aim" });
    }
    if (force || values.rekor !== hudCache.rekor) shell.setStat("rekor", values.rekor);
    hudCache = values;
  }

  // ---------------------------------------------------------------------------
  // Efek
  // ---------------------------------------------------------------------------

  function addRipple(x, y, color, size = 0.06) {
    ripples.push({ x, y, color, size, life: 0.45, max: 0.45 });
  }

  function addFloat(x, y, text, color, size = 1) {
    floats.push({ x, y, text, color, size, life: 0.95, max: 0.95 });
  }

  function spawnBurst(x, y, color, count = 10) {
    const total = REDUCED ? Math.ceil(count * 0.5) : count;
    for (let i = 0; i < total; i += 1) {
      const ang = Math.random() * TAU;
      const speed = 0.35 + Math.random() * 1.15;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        life: 0.25 + Math.random() * 0.35,
        max: 0.6,
        size: 0.007 + Math.random() * 0.011,
        color: Math.random() < 0.3 ? "#ffffff" : color
      });
    }
  }

  function updateFx(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-2.6 * dt);
      p.vy *= Math.exp(-2.6 * dt);
    }
    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      ripples[i].life -= dt;
      if (ripples[i].life <= 0) ripples.splice(i, 1);
    }
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const f = floats[i];
      f.life -= dt;
      f.y -= dt * 0.2;
      if (f.life <= 0) floats.splice(i, 1);
    }
    for (let i = ghosts.length - 1; i >= 0; i -= 1) {
      const g = ghosts[i];
      g.life -= dt;
      if (g.life <= 0) {
        ghosts.splice(i, 1);
        continue;
      }
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.spin += dt * 8;
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 34);
  }

  // ---------------------------------------------------------------------------
  // Fisika kelereng
  // ---------------------------------------------------------------------------

  function collideMarbles(a, b) {
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    let dist = Math.hypot(dx, dy);
    const min = a.r + b.r;
    if (dist >= min) return;
    if (dist < 1e-6) {
      dx = 0.001;
      dy = 0;
      dist = 0.001;
    }
    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = min - dist;
    a.x -= nx * overlap * 0.5;
    a.y -= ny * overlap * 0.5;
    b.x += nx * overlap * 0.5;
    b.y += ny * overlap * 0.5;
    const rvx = b.vx - a.vx;
    const rvy = b.vy - a.vy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      const j = (-(1 + RESTITUTION) * vn) / 2;
      a.vx -= j * nx;
      a.vy -= j * ny;
      b.vx += j * nx;
      b.vy += j * ny;
      const impact = Math.abs(vn);
      if (impact > 0.3) {
        stepEvents.push({
          type: "hit",
          x: a.x + nx * a.r,
          y: a.y + ny * a.r,
          impact,
          color: a === shooter ? "#eafcff" : a.color,
          other: b === shooter ? "#eafcff" : b.color
        });
      }
    }
  }

  function collideWall(m) {
    const d = Math.hypot(m.x, m.y);
    const limit = 1 - m.r;
    if (d <= limit) return;
    const nx = d > 0 ? m.x / d : 0;
    const ny = d > 0 ? m.y / d : 1;
    m.x = nx * limit;
    m.y = ny * limit;
    const vn = m.vx * nx + m.vy * ny;
    if (vn > 0) {
      m.vx -= (1 + WALL_RESTITUTION) * vn * nx;
      m.vy -= (1 + WALL_RESTITUTION) * vn * ny;
      if (vn > 0.55) {
        stepEvents.push({ type: "wall", x: m.x, y: m.y, impact: vn, color: m === shooter ? "#5ee7ff" : m.color });
      }
    }
  }

  function collectTarget(index) {
    const t = targets[index];
    targets.splice(index, 1);
    shotHits += 1;
    const combo = shotHits >= 2;
    const points = 100 + (shotHits - 1) * 50;
    score += points;
    ghosts.push({ x: t.x, y: t.y, vx: t.vx, vy: t.vy, r: t.r, color: t.color, spin: t.spin, life: 0.55, max: 0.55 });
    addFloat(t.x, t.y - 0.05, combo ? `COMBO ×${shotHits} +${points}` : `+${points}`, combo ? "#ffd166" : t.color, combo ? 1.05 : 1);
    addRipple(t.x, t.y, t.color, 0.055);
    spawnBurst(t.x, t.y, t.color, combo ? 16 : 10);
    shell.audio.tone(500 + shotHits * 95, 0.09, "triangle", 0.03);
    if (combo) shell.audio.tone(760 + shotHits * 95, 0.08, "sine", 0.02, 0.05);
    refreshHud(false);
  }

  function stepPhysics(h) {
    const damp = Math.exp(-DRAG * h);
    // Integrasi
    for (const m of targets) {
      if (m.vx === 0 && m.vy === 0) continue;
      m.vx *= damp;
      m.vy *= damp;
      m.x += m.vx * h;
      m.y += m.vy * h;
      m.spin += Math.hypot(m.vx, m.vy) * h * 9;
      if (Math.hypot(m.vx, m.vy) < STOP_SPEED) {
        m.vx = 0;
        m.vy = 0;
      }
    }
    if (shooter.vx !== 0 || shooter.vy !== 0) {
      shooter.vx *= damp;
      shooter.vy *= damp;
      shooter.x += shooter.vx * h;
      shooter.y += shooter.vy * h;
      shooter.spin += Math.hypot(shooter.vx, shooter.vy) * h * 10;
      if (Math.hypot(shooter.vx, shooter.vy) < STOP_SPEED) {
        shooter.vx = 0;
        shooter.vy = 0;
      }
    }

    // Tumbukan dan dinding (dua iterasi untuk tumpukan)
    const marbles = [shooter, ...targets];
    for (let iter = 0; iter < 2; iter += 1) {
      for (const m of marbles) collideWall(m);
      for (let i = 0; i < marbles.length; i += 1) {
        for (let j = i + 1; j < marbles.length; j += 1) {
          collideMarbles(marbles[i], marbles[j]);
        }
      }
    }
    for (const m of marbles) {
      const d = Math.hypot(m.x, m.y);
      const limit = 1 - m.r;
      if (d > limit) {
        m.x = (m.x / d) * limit;
        m.y = (m.y / d) * limit;
      }
    }

    // Kelereng sasaran yang keluar ring sasaran dihitung
    for (let i = targets.length - 1; i >= 0; i -= 1) {
      const t = targets[i];
      if (Math.hypot(t.x, t.y) > ringR) collectTarget(i);
    }
  }

  function anyMoving() {
    if (shooter.vx !== 0 || shooter.vy !== 0) return true;
    for (const t of targets) {
      if (t.vx !== 0 || t.vy !== 0) return true;
    }
    return false;
  }

  function processStepEvents() {
    if (!stepEvents.length) return;
    let clack = false;
    let wall = false;
    let strongest = 0;
    for (const ev of stepEvents) {
      if (ev.type === "hit") {
        if (elapsed - lastClack > 0.045) {
          lastClack = elapsed;
          clack = true;
          strongest = Math.max(strongest, ev.impact);
        }
        if (ev.impact > 0.5) {
          addRipple(ev.x, ev.y, ev.color, 0.02);
          spawnBurst(ev.x, ev.y, ev.other, 4);
        }
      } else if (ev.type === "wall") {
        if (elapsed - lastWall > 0.06) {
          lastWall = elapsed;
          wall = true;
        }
        if (ev.impact > 0.9) {
          addRipple(ev.x, ev.y, ev.color, 0.025);
        }
      }
    }
    if (clack) {
      const f = clamp(strongest, 0.3, 5);
      shell.audio.tone(360 + f * 85, 0.045, "triangle", clamp(0.012 + f * 0.005, 0.012, 0.032));
      shell.audio.noise(0.035, clamp(0.008 + f * 0.004, 0.008, 0.025), 1500);
      shake = Math.max(shake, Math.min(5, strongest * 1.4 + f * 0.8));
    }
    if (wall) {
      shell.audio.tone(150, 0.05, "sine", 0.02);
    }
    stepEvents.length = 0;
  }

  function resolveShot() {
    shooter.vx = 0;
    shooter.vy = 0;
    for (const t of targets) {
      t.vx = 0;
      t.vy = 0;
    }
    shotHits = 0;
    accum = 0;

    // Semua sasaran sudah keluar: level selesai, bonus sisa tembakan
    if (targets.length === 0) {
      const bonus = shotsLeft * 100;
      score += bonus;
      phase = "levelClear";
      levelClearTimer = 1.9;
      flashBanner = {
        text: "LEVEL SELESAI!",
        sub: `BONUS ${shotsLeft} TEMBAKAN × 100 = +${bonus}`,
        color: "#ffd166",
        timer: 1.9,
        max: 1.9
      };
      addRipple(0, 0, "#ffd166", ringR);
      addFloat(0, -ringR * 0.45, `+${bonus}`, "#ffd166", 1.4);
      spawnBurst(0, 0, "#ffd166", 22);
      shell.audio.sweep(520, 1320, 0.45, "triangle", 0.04);
      shell.audio.tone(1560, 0.25, "sine", 0.025, 0.3);
      shell.toast(`LEVEL SELESAI · BONUS +${fmt(bonus)}`, 1600);
      shell.setStatus("LEVEL SELESAI");
      refreshHud(true);
      return;
    }

    if (shotsLeft <= 0) {
      gameOver();
      return;
    }

    // Penembak di dalam ring lanjut dari posisi itu; di luar ring kembali ke titik awal
    const dist = Math.hypot(shooter.x, shooter.y);
    if (dist >= ringR) {
      addRipple(shooter.x, shooter.y, "#5ee7ff", 0.05);
      shooter.x = START.x;
      shooter.y = START.y;
      addRipple(shooter.x, shooter.y, "#5ee7ff", 0.08);
    }
    shooter.vx = 0;
    shooter.vy = 0;
    aimAngle = Math.atan2(-shooter.y, -shooter.x);
    charging = false;
    chargePower = 0;
    drag = null;
    phase = "aim";
    shell.setStatus("BIDIK");
    refreshHud(true);
  }

  function gameOver() {
    state = "over";
    phase = "over";
    charging = false;
    chargePower = 0;
    drag = null;
    flashBanner = null;
    let newBest = false;
    if (score > bestScore) {
      bestScore = score;
      newBest = true;
      storeSet(BEST_SCORE_KEY, bestScore);
    }
    if (level > bestLevel) {
      bestLevel = level;
      storeSet(BEST_LEVEL_KEY, bestLevel);
    }
    refreshHud(true);
    shell.setStatus("SELESAI");
    shell.audio.sweep(420, 110, 0.55, "sawtooth", 0.04);
    shell.showOverlay({
      mode: "over",
      eyebrow: "TEMBAKAN HABIS",
      title: "PERMAINAN SELESAI",
      text: `Skor ${fmt(score)} · Level ${level} · ${targets.length} sasaran tersisa. Rekor skor ${fmt(bestScore)}${newBest ? " (rekor baru!)" : ""} · Level tertinggi ${bestLevel}.`,
      button: "MAIN LAGI",
      onClick: startGame
    });
  }

  // ---------------------------------------------------------------------------
  // Membidik dan menembak
  // ---------------------------------------------------------------------------

  function getDragShot(d) {
    const dx = d.startX - d.curX;
    const dy = d.startY - d.curY;
    const dist = Math.hypot(dx, dy);
    const power = clamp(dist / view.maxPull, 0, 1);
    const angle = dist > 0.001 ? Math.atan2(dy, dx) : aimAngle;
    return { angle, power, dist };
  }

  function currentAim() {
    if (drag) {
      const s = getDragShot(drag);
      return { angle: s.dist > 2 ? s.angle : aimAngle, power: s.power, active: true };
    }
    return { angle: aimAngle, power: charging ? chargePower : 0, active: charging };
  }

  function fireShot(angle, power) {
    if (state !== "playing" || phase !== "aim") return false;
    if (shotsLeft <= 0) return false;
    const p = clamp(Number(power), 0, 1);
    if (p < MIN_POWER) return false;
    shotsLeft -= 1;
    shotHits = 0;
    const speed = MIN_SHOT_SPEED + (MAX_SHOT_SPEED - MIN_SHOT_SPEED) * p;
    aimAngle = angle;
    shooter.vx = Math.cos(angle) * speed;
    shooter.vy = Math.sin(angle) * speed;
    phase = "rolling";
    charging = false;
    chargePower = 0;
    drag = null;
    accum = 0;
    stepEvents = [];
    flashBanner = null;
    addRipple(shooter.x, shooter.y, "#5ee7ff", 0.06);
    spawnBurst(shooter.x - Math.cos(angle) * MARBLE_R, shooter.y - Math.sin(angle) * MARBLE_R, "#5ee7ff", 7);
    shell.audio.sweep(210 + p * 190, 85, 0.14, "triangle", 0.03);
    shell.audio.noise(0.07, 0.018, 1500);
    shell.setStatus("MELUNCUR");
    refreshHud(true);
    return true;
  }

  function updateAim(dt) {
    if (drag) {
      const s = getDragShot(drag);
      if (s.dist > 2) aimAngle = s.angle;
      return;
    }
    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (dir !== 0) aimAngle += dir * AIM_RATE * dt;
    if (charging) chargePower = clamp(chargePower + dt / CHARGE_TIME, 0, 1);
  }

  function updateRolling(dt) {
    accum += dt;
    stepEvents = [];
    let steps = 0;
    while (accum >= STEP && steps < 14) {
      accum -= STEP;
      stepPhysics(STEP);
      steps += 1;
    }
    if (accum > STEP * 14) accum = 0;
    processStepEvents();
    if (phase !== "rolling") return;
    if (!anyMoving()) resolveShot();
  }

  function update(dt) {
    elapsed += dt;
    if (flashBanner) {
      flashBanner.timer -= dt;
      if (flashBanner.timer <= 0) flashBanner = null;
    }
    updateFx(dt);
    if (state !== "playing") return;

    if (phase === "aim") {
      updateAim(dt);
    } else if (phase === "rolling") {
      updateRolling(dt);
    } else if (phase === "levelClear") {
      levelClearTimer -= dt;
      if (levelClearTimer <= 0) setupLevel(level + 1);
    }
    if (state !== "playing") return;
    refreshHud(false);
  }

  // ---------------------------------------------------------------------------
  // Pause dan input
  // ---------------------------------------------------------------------------

  function releaseInput() {
    keys.left = false;
    keys.right = false;
    charging = false;
    chargePower = 0;
    if (drag) {
      try { shell.canvas.releasePointerCapture(drag.id); } catch { /* opsional */ }
      drag = null;
    }
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      releaseInput();
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "JEDA SEJENAK",
        text: `Level ${level} · skor ${fmt(score)} · ${targets.length} sasaran tersisa · ${shotsLeft} tembakan. Tekan P atau Escape untuk melanjutkan.`,
        button: "LANJUT",
        onClick: resumeGame
      });
      shell.setStatus("PAUSE");
      refreshHud(true);
      return;
    }
    if (state === "paused") resumeGame();
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    accum = 0;
    shell.hideOverlay();
    shell.setStatus(phase === "aim" ? "BIDIK" : phase === "rolling" ? "MELUNCUR" : "LEVEL SELESAI");
    last = performance.now();
    refreshHud(true);
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  function canvasPos(event) {
    const rect = shell.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  shell.canvas.addEventListener("pointerdown", (event) => {
    if (state !== "playing" || phase !== "aim") return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    shell.audio.ensure();
    const pos = canvasPos(event);
    drag = { id: event.pointerId, startX: pos.x, startY: pos.y, curX: pos.x, curY: pos.y };
    charging = false;
    chargePower = 0;
    try { shell.canvas.setPointerCapture(event.pointerId); } catch { /* opsional */ }
  });

  shell.canvas.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const pos = canvasPos(event);
    drag.curX = pos.x;
    drag.curY = pos.y;
  });

  function endDrag(event, cancelled) {
    if (!drag || event.pointerId !== drag.id) return;
    const finished = drag;
    drag = null;
    try { shell.canvas.releasePointerCapture(event.pointerId); } catch { /* opsional */ }
    if (cancelled || state !== "playing" || phase !== "aim") return;
    const shot = getDragShot(finished);
    if (shot.power >= MIN_POWER) {
      fireShot(shot.dist > 2 ? shot.angle : aimAngle, shot.power);
    }
  }

  shell.canvas.addEventListener("pointerup", (event) => endDrag(event, false));
  shell.canvas.addEventListener("pointercancel", (event) => endDrag(event, true));

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
    if (shell.overlayVisible) return;
    if (state !== "playing") return;
    if (event.code === "ArrowLeft") {
      event.preventDefault();
      keys.left = true;
    } else if (event.code === "ArrowRight") {
      event.preventDefault();
      keys.right = true;
    } else if (event.code === "Space") {
      event.preventDefault();
      if (event.repeat) return;
      if (phase === "aim" && !drag && !charging) {
        charging = true;
        chargePower = 0;
      }
    } else if (event.code === "KeyR") {
      event.preventDefault();
      startGame();
    }
  }, { passive: false });

  window.addEventListener("keyup", (event) => {
    if (event.code === "ArrowLeft") {
      keys.left = false;
    } else if (event.code === "ArrowRight") {
      keys.right = false;
    } else if (event.code === "Space") {
      if (!charging) return;
      const power = chargePower;
      charging = false;
      chargePower = 0;
      if (state === "playing" && phase === "aim" && power >= MIN_POWER) {
        fireShot(aimAngle, power);
      }
    }
  });

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function roundRect(x, y, w, h, radius) {
    const r = Math.min(radius, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function shade(hex, factor) {
    const n = parseInt(hex.slice(1), 16);
    const r = clamp(Math.round(((n >> 16) & 255) * factor), 0, 255);
    const g = clamp(Math.round(((n >> 8) & 255) * factor), 0, 255);
    const b = clamp(Math.round((n & 255) * factor), 0, 255);
    return `rgb(${r}, ${g}, ${b})`;
  }

  const px = (x) => view.cx + x * view.r;
  const py = (y) => view.cy + y * view.r;

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      const topPad = 42;
      const bottomPad = 112;
      const size = Math.min(W - 28, H - topPad - bottomPad);
      const r = Math.max(80, size / 2);
      const cx = W / 2;
      const cy = topPad + Math.max(0, H - topPad - bottomPad) / 2;
      view = { cx, cy, r, maxPull: clamp(r * 0.95, 72, 210) };
    });
  }

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#050b14");
    bg.addColorStop(0.55, "#04070d");
    bg.addColorStop(1, "#050910");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(view.cx, view.cy, view.r * 0.2, view.cx, view.cy, view.r * 1.9);
    glow.addColorStop(0, "rgba(94, 231, 255, .11)");
    glow.addColorStop(0.55, "rgba(179, 136, 255, .05)");
    glow.addColorStop(1, "rgba(94, 231, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    for (let i = 0; i < 44; i += 1) {
      const x = ((i * 157 + 23) % 991) / 991 * W;
      const y = ((i * 263 + 41) % 997) / 997 * H;
      const twinkle = 0.16 + (Math.sin(elapsed * 1.4 + i * 1.9) + 1) * 0.12;
      ctx.globalAlpha = REDUCED ? 0.14 : twinkle;
      ctx.fillStyle = i % 8 === 0 ? "#ff5bd8" : "#9fd7e0";
      ctx.fillRect(x, y, 1.4, 1.4);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawArena() {
    const { cx, cy, r } = view;
    const rr = ringR * r;

    // Lantai arena
    const floor = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
    floor.addColorStop(0, "rgba(13, 32, 46, .96)");
    floor.addColorStop(0.6, "rgba(7, 17, 28, .97)");
    floor.addColorStop(1, "rgba(4, 9, 16, .99)");
    ctx.fillStyle = floor;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();

    // Panduan konsentris
    ctx.save();
    ctx.strokeStyle = "rgba(94, 231, 255, .06)";
    ctx.lineWidth = 1;
    for (const ratio of [0.3, 0.55, 0.8]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * ratio, 0, TAU);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(94, 231, 255, .05)";
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.12, cy + Math.sin(a) * r * 0.12);
      ctx.lineTo(cx + Math.cos(a) * r * 0.97, cy + Math.sin(a) * r * 0.97);
      ctx.stroke();
    }
    ctx.restore();

    // Area ring sasaran
    ctx.fillStyle = "rgba(255, 209, 102, .045)";
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, TAU);
    ctx.fill();

    // Ring sasaran bercahaya
    ctx.save();
    ctx.strokeStyle = "rgba(255, 209, 102, .86)";
    ctx.lineWidth = clamp(r * 0.016, 2.5, 5.5);
    ctx.shadowColor = "rgba(255, 209, 102, .85)";
    ctx.shadowBlur = REDUCED ? 8 : 18;
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, TAU);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = "rgba(94, 231, 255, .34)";
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 8]);
    ctx.lineDashOffset = -elapsed * 16;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(6, rr - r * 0.024), 0, TAU);
    ctx.stroke();
    ctx.restore();

    // Tanda ukur di luar ring sasaran
    ctx.save();
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * TAU;
      const major = i % 6 === 0;
      const r1 = rr + r * 0.02;
      const r2 = r1 + (major ? r * 0.03 : r * 0.015);
      ctx.strokeStyle = major ? "rgba(255, 209, 102, .55)" : "rgba(255, 209, 102, .25)";
      ctx.lineWidth = major ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();

    // Dinding arena neon
    ctx.save();
    ctx.shadowColor = "rgba(94, 231, 255, .8)";
    ctx.shadowBlur = REDUCED ? 10 : 24;
    ctx.strokeStyle = "rgba(94, 231, 255, .84)";
    ctx.lineWidth = clamp(r * 0.018, 3, 6.5);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = "rgba(234, 252, 255, .16)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.972, 0, TAU);
    ctx.stroke();

    // Titik tengah
    ctx.fillStyle = "rgba(94, 231, 255, .4)";
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1.5, r * 0.008), 0, TAU);
    ctx.fill();
  }

  function drawStartMarker() {
    const sxp = px(START.x);
    const syp = py(START.y);
    const rpx = view.r * MARBLE_R;
    const away = Math.hypot(shooter.x - START.x, shooter.y - START.y) > 0.02;
    const pulse = away ? 0.55 + Math.sin(elapsed * 4) * 0.25 : 0.42;
    ctx.save();
    ctx.strokeStyle = `rgba(94, 231, 255, ${pulse})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 5]);
    ctx.lineDashOffset = -elapsed * 10;
    ctx.beginPath();
    ctx.arc(sxp, syp, rpx * 1.72, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(94, 231, 255, ${pulse})`;
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * TAU + Math.PI / 4;
      ctx.beginPath();
      ctx.arc(sxp + Math.cos(a) * rpx * 2.0, syp + Math.sin(a) * rpx * 2.0, Math.max(1.2, rpx * 0.11), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMarble(ppx, ppy, rpx, color, spin, alpha = 1, isShooter = false, style = 0) {
    ctx.save();
    ctx.globalAlpha = alpha;

    // Bayangan
    ctx.fillStyle = "rgba(0, 0, 0, .45)";
    ctx.beginPath();
    ctx.ellipse(ppx + rpx * 0.14, ppy + rpx * 0.24, rpx * 1.0, rpx * 0.82, 0, 0, TAU);
    ctx.fill();

    // Halo
    const halo = ctx.createRadialGradient(ppx, ppy, rpx * 0.4, ppx, ppy, rpx * 1.9);
    halo.addColorStop(0, color + "55");
    halo.addColorStop(1, color + "00");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(ppx, ppy, rpx * 1.9, 0, TAU);
    ctx.fill();

    // Badan kelereng
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = Math.max(8, rpx * 0.95);
    const body = ctx.createRadialGradient(ppx - rpx * 0.36, ppy - rpx * 0.42, rpx * 0.06, ppx, ppy, rpx * 1.05);
    body.addColorStop(0, shade(color, 1.9));
    body.addColorStop(0.28, color);
    body.addColorStop(0.82, shade(color, 0.58));
    body.addColorStop(1, shade(color, 0.24));
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(ppx, ppy, rpx, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Pola dalam berputar
    ctx.save();
    ctx.beginPath();
    ctx.arc(ppx, ppy, rpx * 0.92, 0, TAU);
    ctx.clip();
    ctx.translate(ppx, ppy);
    ctx.rotate(spin);
    ctx.fillStyle = "rgba(255, 255, 255, .34)";
    ctx.beginPath();
    ctx.ellipse(0, 0, rpx * 0.62, rpx * 0.22, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, .2)";
    ctx.beginPath();
    ctx.ellipse(0, 0, rpx * 0.22, rpx * 0.62, 0, 0, TAU);
    ctx.fill();
    if (isShooter) {
      ctx.fillStyle = "rgba(4, 12, 20, .6)";
      ctx.beginPath();
      ctx.arc(0, 0, rpx * 0.3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#eafcff";
      ctx.beginPath();
      ctx.arc(0, 0, rpx * 0.12, 0, TAU);
      ctx.fill();
    } else if (style % 2 === 0) {
      ctx.fillStyle = "rgba(4, 12, 20, .5)";
      ctx.beginPath();
      ctx.arc(0, 0, rpx * 0.2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Rim
    ctx.strokeStyle = isShooter ? "rgba(234, 252, 255, .85)" : shade(color, 1.5);
    ctx.lineWidth = Math.max(1, rpx * 0.12);
    ctx.beginPath();
    ctx.arc(ppx, ppy, rpx * 0.94, 0, TAU);
    ctx.stroke();

    // Kilau
    ctx.fillStyle = "rgba(255, 255, 255, .78)";
    ctx.beginPath();
    ctx.ellipse(ppx - rpx * 0.36, ppy - rpx * 0.4, rpx * 0.24, rpx * 0.15, -0.7, 0, TAU);
    ctx.fill();

    if (isShooter) {
      ctx.strokeStyle = "rgba(94, 231, 255, .8)";
      ctx.lineWidth = Math.max(1.2, rpx * 0.1);
      ctx.beginPath();
      ctx.arc(ppx, ppy, rpx * 1.2, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGhosts() {
    for (const g of ghosts) {
      const t = clamp(g.life / g.max, 0, 1);
      const rpx = view.r * g.r * (0.55 + 0.45 * t);
      drawMarble(px(g.x), py(g.y), rpx, g.color, g.spin, t * 0.85, false, 1);
    }
  }

  function drawTargets() {
    const rpx = view.r * MARBLE_R;
    for (const t of targets) {
      drawMarble(px(t.x), py(t.y), rpx, t.color, t.spin, 1, false, t.style);
    }
  }

  function drawShooter() {
    const rpx = view.r * MARBLE_R;
    drawMarble(px(shooter.x), py(shooter.y), rpx, "#5ee7ff", shooter.spin, 1, true, 0);
  }

  function drawRipples() {
    ctx.save();
    for (const rp of ripples) {
      const t = 1 - rp.life / rp.max;
      ctx.globalAlpha = (1 - t) * 0.6;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px(rp.x), py(rp.y), view.r * (rp.size + t * 0.13), 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawParticles() {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of particles) {
      const alpha = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const size = Math.max(1.4, p.size * view.r * (0.5 + alpha));
      ctx.fillRect(px(p.x) - size / 2, py(p.y) - size / 2, size, size);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawFloats() {
    for (const f of floats) {
      const alpha = clamp(f.life / f.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha * 1.4);
      ctx.fillStyle = f.color;
      ctx.font = `900 ${Math.max(10, Math.round(view.r * 0.04 * f.size))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 12;
      ctx.fillText(f.text, px(f.x), py(f.y));
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawTopHint() {
    let hint = "";
    if (state === "playing") {
      if (phase === "aim") hint = drag ? "LEPAS UNTUK MENEMBAK" : charging ? "LEPAS SPASI UNTUK MENEMBAK" : "TARIK & LEPAS · ATAU PANAH + TAHAN SPASI";
      else if (phase === "rolling") hint = "MENUNGGU KELERENG BERHENTI...";
      else if (phase === "levelClear") hint = "BERSIAP UNTUK LEVEL BERIKUTNYA...";
    } else if (state === "menu") {
      hint = "TARIK & LEPAS UNTUK MENEMBAK";
    }
    if (!hint) return;
    ctx.save();
    ctx.font = `800 ${clamp(view.r * 0.032, 9.5, 12)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = state === "playing" && phase === "aim" ? "rgba(234, 252, 255, .74)" : "rgba(123, 166, 173, .88)";
    ctx.fillText(hint, W / 2, 22);
    ctx.restore();
  }

  function drawGauge() {
    const aim = state === "playing" && phase === "aim" ? currentAim() : { power: 0, active: false };
    const power = state === "playing" && phase === "aim" ? aim.power : 0;
    const panelW = clamp(W - 32, 280, 430);
    const panelH = 48;
    const panelX = W / 2 - panelW / 2;
    const panelY = H - 100;
    const barX = panelX + 14;
    const barY = panelY + 25;
    const barW = panelW - 28;
    const barH = 11;
    const k = clamp(view.r / 320, 0.85, 1.05);

    ctx.save();
    ctx.fillStyle = "rgba(4, 9, 15, .8)";
    roundRect(panelX, panelY, panelW, panelH, 13);
    ctx.fill();
    ctx.strokeStyle = aim.active ? "rgba(94, 231, 255, .45)" : "rgba(94, 231, 255, .18)";
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.font = `900 ${Math.round(9 * k)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(123, 166, 173, .95)";
    ctx.fillText("POWER", panelX + 14, panelY + 13);

    ctx.textAlign = "right";
    ctx.fillStyle = power >= 0.85 ? "#ffd166" : power > 0 ? "#5ee7ff" : "rgba(234, 252, 255, .45)";
    ctx.fillText(`${Math.round(power * 100)}%`, panelX + panelW - 14, panelY + 13);

    // Bar
    ctx.fillStyle = "rgba(255, 255, 255, .08)";
    roundRect(barX, barY, barW, barH, barH / 2);
    ctx.fill();
    if (power > 0) {
      ctx.save();
      roundRect(barX, barY, barW, barH, barH / 2);
      ctx.clip();
      const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      grad.addColorStop(0, "#5ee7ff");
      grad.addColorStop(0.55, "#ffd166");
      grad.addColorStop(1, "#ff5bd8");
      ctx.fillStyle = grad;
      ctx.fillRect(barX, barY, barW * power, barH);
      ctx.fillStyle = "rgba(255, 255, 255, .28)";
      ctx.fillRect(barX, barY, barW * power, barH * 0.4);
      ctx.restore();
      const mx = barX + barW * power;
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "#5ee7ff";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(mx, barY + barH / 2, 4.5, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    // Penanda 25/50/75
    ctx.strokeStyle = "rgba(4, 9, 15, .55)";
    ctx.lineWidth = 1.5;
    for (const ratio of [0.25, 0.5, 0.75]) {
      const x = barX + barW * ratio;
      ctx.beginPath();
      ctx.moveTo(x, barY + 1);
      ctx.lineTo(x, barY + barH - 1);
      ctx.stroke();
    }
    ctx.restore();

    // Petunjuk bawah
    let foot = "TARIK & LEPAS · ATAU PANAH + TAHAN SPASI";
    if (state === "playing" && phase === "aim") {
      if (drag) foot = "LEPAS UNTUK MENEMBAK";
      else if (charging) foot = "LEPAS SPASI UNTUK MENEMBAK";
    }
    ctx.save();
    ctx.font = `800 ${Math.round(8.5 * k)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(123, 166, 173, .78)";
    ctx.fillText(foot, W / 2, H - 28);
    ctx.restore();
  }

  function drawBanner() {
    if (!flashBanner) return;
    const fb = flashBanner;
    const fadeIn = clamp((fb.max - fb.timer) / 0.2 + 0.25, 0, 1);
    const fadeOut = clamp(fb.timer / 0.35, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut);
    const k = clamp(view.r / 320, 0.8, 1.08);
    const titleSize = Math.round(26 * k);
    const subSize = Math.round(10 * k);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 ${subSize}px ui-sans-serif, system-ui, sans-serif`;
    const subW = ctx.measureText(fb.sub).width;
    ctx.font = `900 ${titleSize}px ui-sans-serif, system-ui, sans-serif`;
    const titleW = ctx.measureText(fb.text).width;
    const w = Math.max(subW, titleW) + 44 * k;
    const h = 68 * k;
    const x = view.cx - w / 2;
    const y = view.cy - h / 2;
    ctx.fillStyle = "rgba(3, 8, 13, .8)";
    roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = fb.color;
    ctx.globalAlpha = alpha * 0.55;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.globalAlpha = alpha;

    ctx.fillStyle = fb.color;
    ctx.shadowColor = fb.color;
    ctx.shadowBlur = 18;
    ctx.fillText(fb.text, view.cx, y + h * 0.36);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(234, 252, 255, .82)";
    ctx.font = `800 ${subSize}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(fb.sub, view.cx, y + h * 0.74);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawArrow(ex, ey, angle, size, color) {
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.8, size * 0.65);
    ctx.lineTo(-size * 0.35, 0);
    ctx.lineTo(-size * 0.8, -size * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function predict(angle, power) {
    if (power < MIN_POWER) return [];
    const speed = MIN_SHOT_SPEED + (MAX_SHOT_SPEED - MIN_SHOT_SPEED) * power;
    let x = shooter.x;
    let y = shooter.y;
    let vx = Math.cos(angle) * speed;
    let vy = Math.sin(angle) * speed;
    const pts = [];
    const h = 1 / 120;
    const statics = targets.map((t) => ({ x: t.x, y: t.y, r: t.r }));
    const limit = 1 - MARBLE_R;
    let hits = 0;
    let lastX = x;
    let lastY = y;
    const totalSteps = Math.ceil(1.25 / h);
    for (let i = 0; i < totalSteps; i += 1) {
      const damp = Math.exp(-DRAG * h);
      vx *= damp;
      vy *= damp;
      x += vx * h;
      y += vy * h;
      const d = Math.hypot(x, y);
      if (d > limit) {
        const nx = x / d;
        const ny = y / d;
        x = nx * limit;
        y = ny * limit;
        const vn = vx * nx + vy * ny;
        if (vn > 0) {
          vx -= (1 + WALL_RESTITUTION) * vn * nx;
          vy -= (1 + WALL_RESTITUTION) * vn * ny;
          hits += 1;
        }
      }
      for (const t of statics) {
        const dx = t.x - x;
        const dy = t.y - y;
        let dist = Math.hypot(dx, dy);
        const min = MARBLE_R + t.r;
        if (dist >= min) continue;
        if (dist < 1e-5) {
          dist = 1e-5;
        }
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = min - dist;
        x -= nx * overlap;
        y -= ny * overlap;
        const vn = vx * nx + vy * ny;
        if (vn > 0) {
          const k = (1 + RESTITUTION) / 2;
          vx -= nx * vn * k;
          vy -= ny * vn * k;
          hits += 1;
        }
      }
      if (Math.hypot(x - lastX, y - lastY) > 0.04) {
        pts.push({ x, y });
        lastX = x;
        lastY = y;
      }
      if (hits > 6) break;
      if (Math.hypot(vx, vy) < 0.3) break;
      if (pts.length > 64) break;
    }
    return pts;
  }

  function drawAim() {
    if (state !== "playing" || phase !== "aim") return;
    const aim = currentAim();
    const dirX = Math.cos(aim.angle);
    const dirY = Math.sin(aim.angle);
    const sxp = px(shooter.x);
    const syp = py(shooter.y);
    const rpx = view.r * MARBLE_R;

    // Panduan arah samar saat menunggu tarikan
    if (!aim.active || aim.power < MIN_POWER) {
      ctx.save();
      ctx.strokeStyle = "rgba(94, 231, 255, .42)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 7]);
      const len = view.r * 0.36;
      const sx0 = sxp + dirX * rpx * 1.5;
      const sy0 = syp + dirY * rpx * 1.5;
      const ex = sx0 + dirX * len;
      const ey = sy0 + dirY * len;
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
      drawArrow(ex, ey, aim.angle, Math.max(6, rpx * 0.55), "rgba(94, 231, 255, .65)");
      ctx.restore();
      return;
    }

    // Band pull-back ke arah berlawanan
    const pullPx = rpx * 0.6 + aim.power * view.r * 0.27;
    const kx = sxp - dirX * pullPx;
    const ky = syp - dirY * pullPx;
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(234, 252, 255, .26)";
    ctx.lineWidth = Math.max(2.5, rpx * 0.28);
    ctx.beginPath();
    ctx.moveTo(sxp, syp);
    ctx.lineTo(kx, ky);
    ctx.stroke();
    ctx.strokeStyle = "rgba(94, 231, 255, .5)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sxp, syp);
    ctx.lineTo(kx, ky);
    ctx.stroke();
    ctx.fillStyle = "rgba(4, 9, 15, .92)";
    ctx.strokeStyle = "#5ee7ff";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#5ee7ff";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(kx, ky, Math.max(6, rpx * 0.62), 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Garis bidik
    const sx0 = sxp + dirX * rpx * 1.4;
    const sy0 = syp + dirY * rpx * 1.4;
    ctx.save();
    ctx.strokeStyle = "rgba(94, 231, 255, .75)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    const lineLen = view.r * (0.2 + aim.power * 0.2);
    const ex = sx0 + dirX * lineLen;
    const ey = sy0 + dirY * lineLen;
    ctx.beginPath();
    ctx.moveTo(sx0, sy0);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    drawArrow(ex, ey, aim.angle, Math.max(6, rpx * 0.5), "rgba(94, 231, 255, .85)");
    ctx.restore();

    // Pratinjau lintasan
    const pts = predict(aim.angle, aim.power);
    ctx.save();
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      const t = 1 - i / Math.max(1, pts.length);
      ctx.globalAlpha = 0.18 + t * 0.62;
      ctx.fillStyle = i < 2 ? "#eafcff" : "#5ee7ff";
      ctx.beginPath();
      ctx.arc(px(p.x), py(p.y), Math.max(1.4, rpx * (0.15 + 0.18 * t)), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // Arc power di sekitar penembak
    const pr = rpx * 2.05;
    ctx.save();
    ctx.strokeStyle = "rgba(234, 252, 255, .16)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sxp, syp, pr, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = aim.power >= 0.85 ? "#ffd166" : "#5ee7ff";
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 10;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(sxp, syp, pr, -Math.PI / 2, -Math.PI / 2 + TAU * aim.power);
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    ctx.save();
    if (shake > 0.2 && !REDUCED) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    drawArena();
    drawStartMarker();
    drawRipples();
    drawGhosts();
    drawAim();
    drawTargets();
    drawShooter();
    drawParticles();
    drawFloats();
    drawTopHint();
    drawGauge();
    drawBanner();
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Loop, init, debug
  // ---------------------------------------------------------------------------

  function loop(now) {
    const dt = Math.min(0.04, Math.max(0, (now - last) / 1000));
    last = now;
    if (state !== "paused") update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function init() {
    resize();
    score = 0;
    setupLevel(1, { record: false, banner: false });
    state = "menu";
    refreshHud(true);
    shell.showOverlay({
      mode: "start",
      eyebrow: "MARBLES / 34",
      title: "KELERENG NEON",
      text: "Tarik mundur untuk membidik dan mengisi power, lalu lepas untuk menembak. Keluarkan kelereng sasaran dari ring emas. Semua sasaran keluar = level naik; jatah tembakan habis = permainan selesai.",
      button: "MULAI",
      onClick: startGame
    });
    shell.setStatus("SIAP");
    last = performance.now();
    requestAnimationFrame(loop);
  }

  window.__kelerengDebug = function debugSnapshot() {
    const aim = currentAim();
    return {
      state,
      phase,
      level,
      score,
      shotsLeft,
      shotsTotal,
      targetsRemaining: targets.length,
      targetsTotal: targetsForLevel(level),
      moving: anyMoving(),
      ringR: round3(ringR),
      aimAngle: round3(aim.angle),
      power: round3(state === "playing" && phase === "aim" ? aim.power : 0),
      charging,
      dragging: Boolean(drag),
      shooter: {
        x: round3(shooter.x),
        y: round3(shooter.y),
        inRing: Math.hypot(shooter.x, shooter.y) < ringR
      },
      targets: targets.map((t) => ({ x: round3(t.x), y: round3(t.y), color: t.color })),
      bestScore,
      bestLevel,
      overlay: shell.overlayVisible
    };
  };
  window.__kelerengDebug.placeTargets = (list) => {
    if (state !== "playing" || phase !== "aim" || !Array.isArray(list)) return false;
    const next = [];
    for (let i = 0; i < list.length && i < MAX_TARGETS; i += 1) {
      const item = list[i];
      const x = Array.isArray(item) ? Number(item[0]) : Number(item.x);
      const y = Array.isArray(item) ? Number(item[1]) : Number(item.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
      next.push(makeTarget(clamp(x, -0.85, 0.85), clamp(y, -0.85, 0.85), i));
    }
    targets = next;
    phase = "aim";
    refreshHud(true);
    return true;
  };
  window.__kelerengDebug.shoot = (angle, power) => fireShot(Number(angle), Number(power));
  window.__kelerengDebug.clearAim = () => {
    charging = false;
    chargePower = 0;
    return true;
  };
  window.__kelerengDebug.setShots = (count) => {
    if (state !== "playing") return false;
    shotsLeft = clamp(Math.round(Number(count)), 0, 99);
    refreshHud(true);
    return true;
  };
  window.__kelerengDebug.stopAll = () => {
    shooter.vx = 0;
    shooter.vy = 0;
    for (const t of targets) {
      t.vx = 0;
      t.vy = 0;
    }
    return true;
  };
  window.__kelerengDebug.skipLevelClear = () => {
    if (state !== "playing" || phase !== "levelClear") return false;
    setupLevel(level + 1);
    return true;
  };

  window.addEventListener("resize", resize);
  init();
})();
