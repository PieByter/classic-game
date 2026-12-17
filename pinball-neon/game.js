(() => {
  "use strict";

  const { clamp, rand, num, storeSet } = Arcade;

  const BEST_KEY = "classicGame.pinballNeon.bestScore";
  const TW = 450;
  const TH = 800;
  const BALL_R = 8.5;
  const GRAVITY = 1500;
  const MAX_SPEED = 1900;
  const FIXED_DT = 1 / 120;
  const SUBSTEPS = 3;
  const MISSION_TIME = 8;
  const EXTRA_SCORE = 15000;
  const LANE_X = 416;
  const LANE_FLOOR = 762;
  const LANE_REST = LANE_FLOOR - BALL_R;
  const ARCH_CX = 225;
  const ARCH_CY = 233;
  const ARCH_R = 209;
  const GATE_Y = 195;
  const INNER_WALL_TOP = 205;
  const TAU = Math.PI * 2;
  const LEFT_CODES = new Set(["KeyA", "ArrowLeft", "KeyL"]);
  const RIGHT_CODES = new Set(["KeyD", "ArrowRight", "KeyR"]);
  const HINT = "<kbd>A</kbd>/<kbd>L</kbd> flipper kiri · <kbd>D</kbd>/<kbd>R</kbd> flipper kanan · tahan <kbd>Space</kbd> untuk peluncur · <kbd>P</kbd> pause";
  const fmt = (value) => Math.round(value).toLocaleString("id-ID");

  let shell;
  let g;
  let W = 720;
  let H = 900;
  let scale = 1;
  let tableX = 0;
  let tableY = 0;
  let state = "menu";
  let last = performance.now();
  let acc = 0;
  let elapsed = 0;
  let touchVisible = false;
  let wallCd = 0;

  let score = 0;
  let best = num(BEST_KEY, 0);
  let ballNumber = 1;
  let totalBalls = 3;
  let ballsUsed = 0;
  let multiplier = 1;
  let extraAwarded = false;
  let missionActive = false;
  let missionTimer = 0;
  let missionFlash = 0;
  let drainFlash = 0;
  let shake = 0;
  let stuckTimer = 0;
  let laneTrapTimer = 0;

  const ball = { x: LANE_X, y: LANE_REST, vx: 0, vy: 0 };
  const plunger = { charging: false, charge: 0, sources: new Set(), releaseAnim: 0, fullPinged: false };
  const heldLeft = new Set();
  const heldRight = new Set();
  let flippers = [];
  let bumpers = [];
  let targets = [];
  let rollovers = [];
  let segments = [];
  let slingShapes = [];
  let slingFlashes = [0, 0];
  let particles = [];
  let floats = [];
  let trail = [];
  let staticCanvas = null;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  shell = Arcade.createShell({
    game: "pinballNeon",
    brand: "PINBALL<span>NEON</span>",
    title: "PINBALL NEON",
    footer: "PINBALL NEON · FLIPPER / 26",
    accent: "#ff5bd8",
    status: "SIAP",
    hint: HINT,
    stats: [
      { key: "skor", label: "SKOR", value: "0" },
      { key: "bola", label: "BOLA", value: "1/3", className: "accent-pink" },
      { key: "kali", label: "KALI", value: "x1", className: "accent-mint" },
      { key: "rekor", label: "REKOR", value: fmt(best) }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  g = shell.canvas.getContext("2d");

  const tipEl = document.createElement("div");
  tipEl.className = "pn-tip";
  tipEl.textContent = "A / L · KIRI    D / R · KANAN    SPASI · PELUNCUR";
  shell.ui.appendChild(tipEl);

  const touchWrap = document.createElement("div");
  touchWrap.className = "pn-touch";
  touchWrap.innerHTML = `
    <button class="pn-btn left" type="button" aria-label="Flipper kiri">KIRI<small>A / L</small></button>
    <button class="pn-btn plunge" type="button" aria-label="Peluncur bola">LUNCUR<small>TAHAN</small></button>
    <button class="pn-btn right" type="button" aria-label="Flipper kanan">KANAN<small>D / R</small></button>
  `;
  shell.ui.appendChild(touchWrap);
  const leftBtn = touchWrap.querySelector(".left");
  const rightBtn = touchWrap.querySelector(".right");
  const plungeBtn = touchWrap.querySelector(".plunge");

  // ---------------------------------------------------------------------------
  // HUD, alur, dan overlay
  // ---------------------------------------------------------------------------

  function updateHud() {
    shell.setStat("skor", fmt(score));
    shell.setStat("bola", `${ballNumber}/${totalBalls}`, {
      urgent: state === "playing" && ballNumber === totalBalls
    });
    shell.setStat("kali", `x${multiplier}`);
    shell.setStat("rekor", fmt(best));
  }

  function showMenu() {
    state = "menu";
    updateHud();
    shell.showOverlay({
      mode: "start",
      eyebrow: "FLIPPER / 26",
      title: "PINBALL NEON",
      text: "Tarik peluncur, lepas untuk menembak bola. Pukul bumper, slingshot, dan tiga target drop untuk membuka MISI JACKPOT. Kamu punya tiga bola.",
      button: "MULAI",
      hint: HINT,
      onClick: startGame
    });
    shell.setStatus("SIAP");
  }

  function startGame() {
    score = 0;
    ballNumber = 1;
    totalBalls = 3;
    ballsUsed = 0;
    multiplier = 1;
    extraAwarded = false;
    missionActive = false;
    missionTimer = 0;
    missionFlash = 0;
    drainFlash = 0;
    shake = 0;
    stuckTimer = 0;
    laneTrapTimer = 0;
    particles = [];
    floats = [];
    trail = [];
    targets.forEach((t) => { t.enabled = true; t.flash = 0; t.anim = 1; });
    flippers.forEach((f) => { f.held = false; f.angle = f.rest; f.omega = 0; });
    slingFlashes = [0, 0];
    releaseAll();
    resetBallToLane();
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("MAIN");
    updateHud();
    acc = 0;
    last = performance.now();
    shell.audio.ensure();
    shell.toast("TAHAN SPASI ATAU LUNCUR UNTUK MENEMBAK BOLA", 1900);
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      releaseAll();
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `Skor ${fmt(score)} · bola ${ballNumber}/${totalBalls} · pengali x${multiplier}. Tekan P atau Escape untuk melanjutkan.`,
        button: "LANJUT",
        hint: HINT,
        onClick: resumeGame
      });
      shell.setStatus("PAUSE");
      return;
    }
    if (state === "paused") resumeGame();
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("MAIN");
    acc = 0;
    last = performance.now();
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  function gameOver() {
    state = "over";
    ballsUsed = ballNumber;
    const newBest = score > best;
    if (newBest) {
      best = score;
      storeSet(BEST_KEY, best);
    }
    updateHud();
    shell.setStatus("GAME OVER");
    shell.audio.sweep(360, 70, 0.6, "triangle", 0.035);
    shell.showOverlay({
      mode: "over",
      eyebrow: newBest ? "REKOR BARU" : "GAME OVER",
      title: "SELESAI",
      text: `Skor ${fmt(score)} · bola terpakai ${ballsUsed} dari ${totalBalls}.\nRekor ${fmt(best)} poin.`,
      button: "MAIN LAGI",
      hint: HINT,
      onClick: startGame
    });
  }

  function addScore(points) {
    score += Math.round(points);
    if (!extraAwarded && score >= EXTRA_SCORE) {
      extraAwarded = true;
      totalBalls += 1;
      shell.toast("BOLA EKSTRA!", 1700);
      addFloat(225, 370, "BOLA EKSTRA", "#4fffb0", 1.6);
      shell.audio.sweep(620, 1480, 0.35, "triangle", 0.03);
      shell.audio.tone(1860, 0.16, "sine", 0.018, 0.25);
    }
    updateHud();
  }

  function addFloat(x, y, text, color, life = 0.95) {
    floats.push({ x, y, text, color, life, max: life });
  }

  function spawnBurst(x, y, count, color, spread = 180) {
    const n = reduceMotion ? Math.ceil(count / 2) : count;
    for (let i = 0; i < n; i += 1) {
      const angle = rand(0, TAU);
      const speed = rand(spread * 0.25, spread);
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: rand(0.22, 0.55),
        max: 0.55,
        size: rand(1.4, 3.4),
        color
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Suara
  // ---------------------------------------------------------------------------

  function sfx(name, value = 1) {
    const audio = shell.audio;
    if (name === "wall") {
      if (wallCd > 0) return;
      wallCd = 0.055;
      audio.tone(170 + value * 90, 0.03, "triangle", 0.011);
    } else if (name === "flip") {
      audio.tone(210, 0.028, "square", 0.012);
    } else if (name === "bumper") {
      audio.tone(540 + value * 70, 0.06, "triangle", 0.019);
      audio.tone(810 + value * 60, 0.05, "sine", 0.011, 0.02);
    } else if (name === "jackpot") {
      audio.tone(760, 0.07, "square", 0.02);
      audio.tone(1140, 0.08, "triangle", 0.018, 0.045);
      audio.tone(1520, 0.1, "sine", 0.014, 0.09);
    } else if (name === "sling") {
      audio.tone(430, 0.05, "square", 0.014);
    } else if (name === "target") {
      audio.tone(620, 0.06, "triangle", 0.02);
      audio.tone(930, 0.05, "sine", 0.012, 0.03);
    } else if (name === "roll") {
      audio.tone(980, 0.045, "sine", 0.012);
    } else if (name === "pull") {
      audio.tone(150, 0.05, "triangle", 0.012);
    } else if (name === "full") {
      audio.tone(880, 0.05, "sine", 0.014);
    } else if (name === "launch") {
      audio.sweep(140, 680, 0.28, "triangle", 0.028);
      audio.noise(0.1, 0.018, 900);
    } else if (name === "dry") {
      audio.tone(110, 0.04, "square", 0.01);
    } else if (name === "flipHit") {
      audio.tone(300, 0.04, "square", 0.014);
    }
  }

  function releaseAll() {
    heldLeft.clear();
    heldRight.clear();
    flippers.forEach((f) => { f.held = false; });
    plunger.sources.clear();
    plunger.charging = false;
    plunger.charge = 0;
    plunger.fullPinged = false;
    touchWrap.querySelectorAll(".pn-btn").forEach((el) => el.classList.remove("active"));
  }

  // ---------------------------------------------------------------------------
  // Meja
  // ---------------------------------------------------------------------------

  function addSeg(x1, y1, x2, y2, options = {}) {
    const seg = {
      x1, y1, x2, y2,
      e: 0.55,
      f: 0.02,
      enabled: true,
      cool: 0,
      ...options
    };
    segments.push(seg);
    return seg;
  }

  function buildTable() {
    segments = [];
    slingShapes = [];
    // Lengkung atas: setengah lingkaran dari dinding kiri ke kanan.
    const cx = ARCH_CX;
    const cy = ARCH_CY;
    const radius = ARCH_R;
    const steps = 40;
    let prev = null;
    for (let i = 0; i <= steps; i += 1) {
      const a = Math.PI + (Math.PI * i) / steps;
      const x = cx + Math.cos(a) * radius;
      const y = cy + Math.sin(a) * radius;
      if (prev) addSeg(prev.x, prev.y, x, y, { e: 0.58 });
      prev = { x, y };
    }
    // Dinding kiri dan pemandu bawah kiri. Pemandu berakhir tepat di poros
    // flipper kiri agar tidak ada celah sempit tempat bola tersangkut.
    addSeg(16, 233, 16, 648);
    addSeg(16, 648, 116, 720);
    // Dinding kanan luar, lantai jalur peluncur, dan sekat jalur.
    // Lantai jalur diberi pantulan rendah agar bola cepat tenang saat menunggu peluncur.
    addSeg(434, 233, 434, 786);
    addSeg(398, LANE_FLOOR, 434, LANE_FLOOR, { e: 0.18 });
    addSeg(398, LANE_FLOOR, 398, INNER_WALL_TOP);
    // Pemandu bawah kanan, berakhir di poros flipper kanan.
    addSeg(398, 648, 298, 720);
    // Gerbang satu arah di mulut jalur peluncur. Diletakkan cukup jauh di bawah
    // lengkung atas (GATE_Y=195 vs lengkung di x=416 sekitar y=148) supaya bola
    // tidak terjepit di antara gerbang dan lengkung, dan sekat berhenti 10px di
    // bawah gerbang agar bola bisa keluar ke kiri setelah melewati gerbang.
    addSeg(398, GATE_Y, 434, GATE_Y, { oneWay: true, e: 0.4 });

    // Slingshot: dua segitiga dengan sisi aktif menghadap tengah meja.
    const shapes = [
      { a: { x: 66, y: 566 }, b: { x: 146, y: 628 }, c: { x: 52, y: 636 }, side: -1 },
      { a: { x: 348, y: 566 }, b: { x: 268, y: 628 }, c: { x: 362, y: 636 }, side: 1 }
    ];
    shapes.forEach((shape, index) => {
      slingShapes.push(shape);
      addSeg(shape.a.x, shape.a.y, shape.b.x, shape.b.y, {
        type: "sling", id: index, kick: 470, e: 0.45
      });
      addSeg(shape.a.x, shape.a.y, shape.c.x, shape.c.y, { e: 0.45 });
      addSeg(shape.c.x, shape.c.y, shape.b.x, shape.b.y, { e: 0.45 });
    });

    // Tiga target drop.
    targets = [48, 94, 140].map((cxTarget, index) => addSeg(cxTarget - 18, 322, cxTarget + 18, 322, {
      type: "target", id: index, e: 0.35, flash: 0, anim: 1
    }));

    bumpers = [
      { x: 225, y: 138, r: 21, flash: 0, cool: 0, id: 0 },
      { x: 158, y: 202, r: 19, flash: 0, cool: 0, id: 1 },
      { x: 290, y: 202, r: 19, flash: 0, cool: 0, id: 2 }
    ];

    rollovers = [
      { x: 44, y: 436, r: 20, flash: 0, cool: 0 },
      { x: 372, y: 436, r: 20, flash: 0, cool: 0 }
    ];

    flippers = [
      {
        side: -1, px: 116, py: 720, len: 76, r: 9,
        rest: 0.454, up: -0.454, angle: 0.454, omega: 0,
        held: false, tipX: 0, tipY: 0
      },
      {
        side: 1, px: 298, py: 720, len: 76, r: 9,
        rest: Math.PI - 0.454, up: Math.PI + 0.454, angle: Math.PI - 0.454,
        omega: 0, held: false, tipX: 0, tipY: 0
      }
    ];
    flippers.forEach((f) => updateFlipper(f, 0));
  }

  function updateFlipper(f, h) {
    const target = f.held ? f.up : f.rest;
    const speed = f.held ? 17.5 : 11.5;
    const previous = f.angle;
    if (f.angle < target) f.angle = Math.min(target, f.angle + speed * h);
    else if (f.angle > target) f.angle = Math.max(target, f.angle - speed * h);
    f.omega = h > 0 ? (f.angle - previous) / h : 0;
    f.tipX = f.px + Math.cos(f.angle) * f.len;
    f.tipY = f.py + Math.sin(f.angle) * f.len;
  }

  function resetBallToLane() {
    ball.x = LANE_X;
    ball.y = LANE_REST;
    ball.vx = 0;
    ball.vy = 0;
    trail = [];
    stuckTimer = 0;
    laneTrapTimer = 0;
  }

  function isBallReady() {
    return state === "playing"
      && ball.x > 405
      && ball.y > 735
      && Math.abs(ball.vx) < 30
      && Math.abs(ball.vy) < 45;
  }

  // Segmen tumbukan flipper dipotong sedikit dari poros agar ujung bulat pangkal
  // flipper tidak membentuk celah sempit dengan pemandu tempat bola tersangkut.
  function flipperCollider(f) {
    const trim = 10;
    const dx = Math.cos(f.angle);
    const dy = Math.sin(f.angle);
    return { x1: f.px + dx * trim, y1: f.py + dy * trim, x2: f.tipX, y2: f.tipY };
  }

  function isOnFlipper() {
    for (const f of flippers) {
      const seg = flipperCollider(f);
      const cp = closestOnSeg(ball.x, ball.y, seg.x1, seg.y1, seg.x2, seg.y2);
      if (Math.hypot(ball.x - cp.x, ball.y - cp.y) < BALL_R + f.r + 3) return true;
    }
    return false;
  }

  function pressPlunger(source) {
    if (state !== "playing" || !isBallReady()) return;
    plunger.sources.add(source);
    if (!plunger.charging) {
      plunger.charging = true;
      plunger.charge = 0;
      plunger.fullPinged = false;
      sfx("pull");
    }
  }

  function releasePlunger(source) {
    plunger.sources.delete(source);
    if (!plunger.charging || plunger.sources.size > 0) return;
    plunger.charging = false;
    const charge = plunger.charge;
    plunger.charge = 0;
    plunger.fullPinged = false;
    if (charge >= 0.12 && isBallReady()) {
      ball.vx = 0;
      ball.vy = -(760 + charge * 1250);
      plunger.releaseAnim = 1;
      trail = [];
      sfx("launch");
      addFloat(LANE_X - 34, 690, "LUNCUR!", "#ffd166", 0.8);
    } else {
      sfx("dry");
    }
  }

  function setFlipper(index, held) {
    const f = flippers[index];
    if (!f || f.held === held) return;
    f.held = held;
    if (held) sfx("flip");
  }

  // ---------------------------------------------------------------------------
  // Misi dan target
  // ---------------------------------------------------------------------------

  function dropTarget(target) {
    if (!target.enabled) return;
    target.enabled = false;
    target.flash = 1;
    const points = 150 * multiplier;
    addScore(points);
    addFloat((target.x1 + target.x2) / 2, target.y - 18, `+${fmt(points)}`, "#ffd166");
    spawnBurst((target.x1 + target.x2) / 2, target.y, 8, "#ffd166", 170);
    sfx("target");
    const remaining = targets.filter((t) => t.enabled).length;
    if (remaining > 0) {
      shell.toast(`TARGET ${3 - remaining}/3 · ${remaining} LAGI`, 900);
    } else {
      startMission();
    }
  }

  function startMission() {
    if (missionActive) return;
    missionActive = true;
    missionTimer = MISSION_TIME;
    missionFlash = 1;
    addScore(500);
    addFloat(225, 300, "MISI JACKPOT!", "#ffd166", 1.4);
    spawnBurst(225, 300, 24, "#ffd166", 260);
    shell.toast("MISI AKTIF · BUMPER JACKPOT 8 DETIK", 1900);
    shell.audio.sweep(520, 1320, 0.4, "triangle", 0.03);
    shell.audio.tone(1560, 0.16, "sine", 0.018, 0.2);
    updateHud();
  }

  function endMission(resetTargets = true) {
    if (!missionActive) return;
    missionActive = false;
    missionTimer = 0;
    multiplier = 1;
    if (resetTargets) {
      targets.forEach((t) => { t.enabled = true; t.flash = 0; });
    }
    addFloat(225, 300, "MISI SELESAI", "#5ee7ff", 1.1);
    updateHud();
  }

  function hitBumper(bumper) {
    bumper.flash = 1;
    let points;
    if (missionActive) {
      multiplier = Math.min(6, multiplier + 1);
      points = 500 * multiplier;
      addFloat(bumper.x, bumper.y - bumper.r - 10, `JACKPOT +${fmt(points)}`, "#ffd166", 1.15);
      sfx("jackpot");
      spawnBurst(bumper.x, bumper.y, 14, "#ffd166", 230);
      shake = Math.max(shake, 4);
    } else {
      points = 100 * multiplier;
      addFloat(bumper.x, bumper.y - bumper.r - 10, `+${fmt(points)}`, "#ff8ce6");
      sfx("bumper", bumper.id);
      spawnBurst(bumper.x, bumper.y, 9, "#ff5bd8", 190);
      shake = Math.max(shake, 2.5);
    }
    addScore(points);
    updateHud();
  }

  function handleDrain() {
    if (state !== "playing") return;
    drainFlash = 1;
    shake = Math.max(shake, 5);
    shell.audio.sweep(420, 80, 0.5, "sawtooth", 0.032);
    shell.audio.noise(0.22, 0.028, 520);
    endMission(true);
    releaseAll();
    if (ballNumber >= totalBalls) {
      gameOver();
      return;
    }
    ballNumber += 1;
    resetBallToLane();
    updateHud();
    shell.toast(`BOLA ${ballNumber} DARI ${totalBalls}`, 1400);
    addFloat(225, 610, `BOLA ${ballNumber}`, "#5ee7ff", 1.3);
  }

  // ---------------------------------------------------------------------------
  // Efek visual
  // ---------------------------------------------------------------------------

  function updateEffects(dt) {
    if (shake > 0) shake = Math.max(0, shake - dt * 22);
    if (missionFlash > 0) missionFlash = Math.max(0, missionFlash - dt * 2.2);
    if (drainFlash > 0) drainFlash = Math.max(0, drainFlash - dt * 2.4);
    slingFlashes = slingFlashes.map((value) => Math.max(0, value - dt * 5));
    bumpers.forEach((b) => { b.flash = Math.max(0, b.flash - dt * 4); });
    targets.forEach((t) => {
      t.flash = Math.max(0, t.flash - dt * 5);
      t.anim = t.enabled ? Math.min(1, t.anim + dt * 7) : Math.max(0, t.anim - dt * 7);
    });
    rollovers.forEach((r) => { r.flash = Math.max(0, r.flash - dt * 3); });

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + 180 * dt;
    }
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const f = floats[i];
      f.life -= dt;
      f.y -= dt * 22;
      if (f.life <= 0) floats.splice(i, 1);
    }
    if (!reduceMotion && state === "playing") {
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > 90) {
        trail.push({ x: ball.x, y: ball.y });
        if (trail.length > 14) trail.shift();
      } else if (trail.length) {
        trail.shift();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Fisika
  // ---------------------------------------------------------------------------

  function closestOnSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lengthSq = dx * dx + dy * dy;
    let t = lengthSq > 0 ? ((px - x1) * dx + (py - y1) * dy) / lengthSq : 0;
    t = clamp(t, 0, 1);
    return { x: x1 + dx * t, y: y1 + dy * t };
  }

  function limitSpeed(body) {
    const speed = Math.hypot(body.vx, body.vy);
    if (speed > MAX_SPEED) {
      body.vx = (body.vx / speed) * MAX_SPEED;
      body.vy = (body.vy / speed) * MAX_SPEED;
    }
  }

  function collideSegment(body, seg) {
    if (!seg.enabled) return;
    if (seg.oneWay && body.y > seg.y1 && body.vy < -20) return;
    const cp = closestOnSeg(body.x, body.y, seg.x1, seg.y1, seg.x2, seg.y2);
    const dx = body.x - cp.x;
    const dy = body.y - cp.y;
    const distSq = dx * dx + dy * dy;
    if (distSq > BALL_R * BALL_R) return;

    let dist = Math.sqrt(distSq);
    let nx;
    let ny;
    if (dist < 0.0001) {
      nx = 0;
      ny = -1;
      dist = 0;
    } else {
      nx = dx / dist;
      ny = dy / dist;
    }
    body.x = cp.x + nx * BALL_R;
    body.y = cp.y + ny * BALL_R;

    const vn = body.vx * nx + body.vy * ny;
    if (vn >= 0) return;
    const restitution = seg.e ?? 0.55;
    body.vx -= (1 + restitution) * vn * nx;
    body.vy -= (1 + restitution) * vn * ny;

    const tx = -ny;
    const ty = nx;
    const vt = body.vx * tx + body.vy * ty;
    const friction = seg.f ?? 0.02;
    body.vx -= vt * friction * tx;
    body.vy -= vt * friction * ty;

    if (seg.type === "sling" && vn < -25) {
      if (seg.cool <= 0) {
        seg.cool = 0.12;
        const points = 25 * multiplier;
        addScore(points);
        addFloat(cp.x, cp.y - 18, `+${fmt(points)}`, "#5ee7ff");
        sfx("sling");
        spawnBurst(cp.x, cp.y, 5, "#5ee7ff", 140);
      }
      body.vx += nx * seg.kick;
      body.vy += ny * seg.kick;
      slingFlashes[seg.id] = 1;
      shake = Math.max(shake, 2);
    } else if (seg.type === "target" && vn < -20) {
      dropTarget(seg);
    } else if (vn < -140) {
      sfx("wall", Math.min(1, -vn / 900));
    }
  }

  function collideFlipper(body, flipper) {
    const seg = flipperCollider(flipper);
    const cp = closestOnSeg(body.x, body.y, seg.x1, seg.y1, seg.x2, seg.y2);
    const dx = body.x - cp.x;
    const dy = body.y - cp.y;
    const distSq = dx * dx + dy * dy;
    const reach = BALL_R + flipper.r;
    if (distSq > reach * reach) return;

    let dist = Math.sqrt(distSq);
    let nx;
    let ny;
    if (dist < 0.0001) {
      nx = Math.cos(flipper.angle + Math.PI / 2);
      ny = Math.sin(flipper.angle + Math.PI / 2);
    } else {
      nx = dx / dist;
      ny = dy / dist;
    }
    body.x = cp.x + nx * reach;
    body.y = cp.y + ny * reach;

    const rx = cp.x - flipper.px;
    const ry = cp.y - flipper.py;
    const surfaceVx = -flipper.omega * ry;
    const surfaceVy = flipper.omega * rx;
    const relativeVn = (body.vx - surfaceVx) * nx + (body.vy - surfaceVy) * ny;
    if (relativeVn < 0) {
      const restitution = 0.36;
      body.vx -= (1 + restitution) * relativeVn * nx;
      body.vy -= (1 + restitution) * relativeVn * ny;
      if (relativeVn < -260) {
        sfx("flipHit");
        spawnBurst(cp.x, cp.y, 4, "#ffd166", 120);
      }
    }
  }

  function collideBumper(body, bumper) {
    const dx = body.x - bumper.x;
    const dy = body.y - bumper.y;
    const reach = BALL_R + bumper.r;
    const distSq = dx * dx + dy * dy;
    if (distSq > reach * reach) return;

    const dist = Math.sqrt(distSq) || 0.001;
    const nx = dx / dist;
    const ny = dy / dist;
    body.x = bumper.x + nx * reach;
    body.y = bumper.y + ny * reach;

    const vn = body.vx * nx + body.vy * ny;
    body.vx -= 1.7 * vn * nx;
    body.vy -= 1.7 * vn * ny;
    const outward = body.vx * nx + body.vy * ny;
    const wanted = Math.max(520, -vn * 0.5 + 380);
    if (outward < wanted) {
      body.vx += (wanted - outward) * nx;
      body.vy += (wanted - outward) * ny;
    }
    bumper.flash = 1;
    if (bumper.cool <= 0) {
      bumper.cool = 0.09;
      hitBumper(bumper);
    }
  }

  function checkRollovers() {
    for (const rollover of rollovers) {
      if (rollover.cool > 0) continue;
      const dx = ball.x - rollover.x;
      const dy = ball.y - rollover.y;
      if (dx * dx + dy * dy < rollover.r * rollover.r) {
        rollover.cool = 0.8;
        rollover.flash = 1;
        const points = 50 * multiplier;
        addScore(points);
        addFloat(rollover.x, rollover.y - 26, `+${fmt(points)}`, "#5ee7ff");
        sfx("roll");
      }
    }
  }

  // Jaring pengaman: kembalikan bola ke dalam meja bila ia sempat lolos dari
  // dinding/lengkung karena tumbukan kecepatan tinggi.
  function containBall() {
    const r = BALL_R;
    if (ball.y < ARCH_CY) {
      const dx = ball.x - ARCH_CX;
      const dy = ball.y - ARCH_CY;
      const d = Math.hypot(dx, dy);
      const limit = ARCH_R - r;
      if (d > limit + 3) {
        const nx = dx / (d || 1);
        const ny = dy / (d || 1);
        ball.x = ARCH_CX + nx * limit;
        ball.y = ARCH_CY + ny * limit;
        const vn = ball.vx * nx + ball.vy * ny;
        if (vn > 0) {
          ball.vx -= 1.5 * vn * nx;
          ball.vy -= 1.5 * vn * ny;
        }
      }
    } else {
      const left = 16 + r;
      const right = 434 - r;
      if (ball.x < left - 3) {
        ball.x = left;
        if (ball.vx < 0) ball.vx = -ball.vx * 0.55;
      } else if (ball.x > right + 3) {
        ball.x = right;
        if (ball.vx > 0) ball.vx = -ball.vx * 0.55;
      }
    }
  }

  function substep(h) {
    for (const flipper of flippers) updateFlipper(flipper, h);

    ball.vy += GRAVITY * h;
    limitSpeed(ball);
    ball.x += ball.vx * h;
    ball.y += ball.vy * h;

    for (let iteration = 0; iteration < 2; iteration += 1) {
      for (const seg of segments) collideSegment(ball, seg);
      for (const bumper of bumpers) collideBumper(ball, bumper);
      for (const flipper of flippers) collideFlipper(ball, flipper);
    }
    containBall();
    limitSpeed(ball);
    checkRollovers();

    if (ball.y > TH + 18 || ball.x < -40 || ball.x > TW + 40) {
      handleDrain();
    }
  }

  function stepFixed(dt) {
    if (plunger.charging) {
      plunger.charge = Math.min(1, plunger.charge + dt * 1.35);
      if (plunger.charge >= 1 && !plunger.fullPinged) {
        plunger.fullPinged = true;
        sfx("full");
      }
    }
    plunger.releaseAnim = Math.max(0, plunger.releaseAnim - dt * 9);
    if (missionActive) {
      missionTimer -= dt;
      if (missionTimer <= 0) endMission(true);
    }
    for (const seg of segments) if (seg.cool > 0) seg.cool -= dt;
    for (const bumper of bumpers) if (bumper.cool > 0) bumper.cool -= dt;
    if (wallCd > 0) wallCd -= dt;

    const h = dt / SUBSTEPS;
    for (let i = 0; i < SUBSTEPS && state === "playing"; i += 1) substep(h);

    if (state !== "playing") return;

    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < 24 && !isBallReady() && !isOnFlipper()) {
      stuckTimer += dt;
    } else {
      stuckTimer = Math.max(0, stuckTimer - dt * 3);
    }
    if (stuckTimer > 1.5) {
      stuckTimer = 0;
      const direction = ball.x < 225 ? 1 : -1;
      ball.vx += direction * rand(140, 220);
      ball.vy -= rand(240, 340);
      addFloat(ball.x, ball.y - 22, "BANTUAN", "#5ee7ff", 0.8);
    }

    // Bola yang berhenti/tertahan di mulut jalur peluncur (di atas gerbang satu
    // arah) didorong ke kiri agar masuk kembali ke area permainan.
    const inLaneMouth = ball.x > 390 && ball.y < GATE_Y + 6 && !isBallReady();
    if (inLaneMouth) {
      laneTrapTimer += dt;
    } else {
      laneTrapTimer = Math.max(0, laneTrapTimer - dt * 2);
    }
    if (laneTrapTimer > 0.45) {
      laneTrapTimer = 0;
      ball.x = Math.min(ball.x, 420);
      ball.y = Math.min(ball.y, GATE_Y - BALL_R);
      ball.vx = -rand(230, 320);
      ball.vy = -rand(140, 230);
      sfx("wall", 0.4);
      addFloat(ball.x, ball.y - 22, "KELUAR JALUR", "#5ee7ff", 0.8);
    }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function roundRect(c, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + radius, y);
    c.arcTo(x + w, y, x + w, y + h, radius);
    c.arcTo(x + w, y + h, x, y + h, radius);
    c.arcTo(x, y + h, x, y, radius);
    c.arcTo(x, y, x + w, y, radius);
    c.closePath();
  }

  function tablePath(c) {
    c.beginPath();
    c.moveTo(16, 233);
    c.arc(225, 233, 209, Math.PI, Math.PI * 2, false);
    c.lineTo(434, 786);
    c.quadraticCurveTo(434, 804, 416, 804);
    c.lineTo(34, 804);
    c.quadraticCurveTo(16, 804, 16, 786);
    c.closePath();
  }

  function buildStatic() {
    staticCanvas = document.createElement("canvas");
    staticCanvas.width = TW * 2;
    staticCanvas.height = TH * 2;
    const c = staticCanvas.getContext("2d");
    c.setTransform(2, 0, 0, 2, 0, 0);
    drawTableStatic(c);
  }

  function drawTableStatic(c) {
    tablePath(c);
    const base = c.createLinearGradient(0, 20, 0, 804);
    base.addColorStop(0, "#170a28");
    base.addColorStop(0.5, "#0d0618");
    base.addColorStop(1, "#07040e");
    c.fillStyle = base;
    c.fill();

    c.save();
    tablePath(c);
    c.clip();

    const glow = c.createRadialGradient(225, 130, 20, 225, 260, 340);
    glow.addColorStop(0, "rgba(255,91,216,.16)");
    glow.addColorStop(0.55, "rgba(179,136,255,.05)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = glow;
    c.fillRect(0, 0, TW, TH);

    c.strokeStyle = "rgba(94,231,255,.032)";
    c.lineWidth = 1;
    for (let y = 60; y < 800; y += 44) {
      c.beginPath();
      c.moveTo(18, y);
      c.lineTo(432, y);
      c.stroke();
    }
    for (let x = 40; x < 440; x += 44) {
      c.beginPath();
      c.moveTo(x, 60);
      c.lineTo(x, 800);
      c.stroke();
    }

    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "rgba(255,91,216,.05)";
    c.font = "900 60px ui-sans-serif, system-ui, sans-serif";
    c.fillText("PINBALL", 225, 474);
    c.fillStyle = "rgba(94,231,255,.055)";
    c.font = "900 28px ui-sans-serif, system-ui, sans-serif";
    c.fillText("N E O N", 225, 512);

    c.strokeStyle = "rgba(94,231,255,.09)";
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(225, 233, 176, Math.PI * 1.05, Math.PI * 1.95);
    c.stroke();
    c.strokeStyle = "rgba(255,209,102,.07)";
    c.beginPath();
    c.arc(225, 233, 142, Math.PI * 1.1, Math.PI * 1.9);
    c.stroke();

    // Jalur peluncur dan pegas.
    c.fillStyle = "rgba(255,91,216,.05)";
    c.fillRect(399, 161, 34, 601);
    c.strokeStyle = "rgba(255,91,216,.14)";
    c.lineWidth = 1;
    c.setLineDash([4, 8]);
    c.beginPath();
    c.moveTo(416, 180);
    c.lineTo(416, 700);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = "rgba(255,209,102,.18)";
    c.font = "700 8px ui-sans-serif, system-ui, sans-serif";
    c.save();
    c.translate(425, 690);
    c.rotate(-Math.PI / 2);
    c.fillText("PELUNCUR", 0, 0);
    c.restore();

    // Lubang drain.
    const pit = c.createLinearGradient(0, 738, 0, 804);
    pit.addColorStop(0, "#0a0412");
    pit.addColorStop(1, "#000000");
    c.fillStyle = pit;
    c.beginPath();
    c.moveTo(116, 738);
    c.lineTo(298, 738);
    c.lineTo(310, 804);
    c.lineTo(104, 804);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(255,91,216,.28)";
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = "rgba(255,91,216,.3)";
    c.font = "700 8px ui-sans-serif, system-ui, sans-serif";
    c.fillText("D R A I N", 207, 792);

    // Slingshot.
    for (const shape of slingShapes) {
      const fill = c.createLinearGradient(shape.a.x, shape.a.y, shape.c.x, shape.c.y);
      fill.addColorStop(0, "#2b0c3a");
      fill.addColorStop(1, "#10061c");
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(shape.a.x, shape.a.y);
      c.lineTo(shape.b.x, shape.b.y);
      c.lineTo(shape.c.x, shape.c.y);
      c.closePath();
      c.fill();
      c.strokeStyle = "rgba(255,91,216,.5)";
      c.lineWidth = 1.6;
      c.stroke();

      const gx = (shape.a.x + shape.b.x + shape.c.x) / 3;
      const gy = (shape.a.y + shape.b.y + shape.c.y) / 3;
      const inner = [shape.a, shape.b, shape.c].map((p) => ({
        x: p.x + (gx - p.x) * 0.32,
        y: p.y + (gy - p.y) * 0.32
      }));
      c.fillStyle = "rgba(94,231,255,.06)";
      c.beginPath();
      c.moveTo(inner[0].x, inner[0].y);
      c.lineTo(inner[1].x, inner[1].y);
      c.lineTo(inner[2].x, inner[2].y);
      c.closePath();
      c.fill();
    }

    // Slot target drop.
    for (const target of targets) {
      roundRect(c, target.x1 - 3, target.y - 5, target.x2 - target.x1 + 6, 10, 5);
      c.fillStyle = "#05020a";
      c.fill();
      c.strokeStyle = "rgba(255,209,102,.18)";
      c.lineWidth = 1;
      c.stroke();
    }
    c.fillStyle = "rgba(255,209,102,.34)";
    c.font = "800 8px ui-sans-serif, system-ui, sans-serif";
    c.fillText("D R O P   T A R G E T", 94, 298);

    // Basis bumper dan rollover.
    for (const bumper of bumpers) {
      c.fillStyle = "#10071c";
      c.beginPath();
      c.arc(bumper.x, bumper.y, bumper.r + 3, 0, TAU);
      c.fill();
      c.strokeStyle = "rgba(255,91,216,.22)";
      c.lineWidth = 2;
      c.stroke();
    }
    for (const rollover of rollovers) {
      c.strokeStyle = "rgba(94,231,255,.16)";
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(rollover.x, rollover.y, rollover.r, 0, TAU);
      c.stroke();
      c.fillStyle = "rgba(94,231,255,.05)";
      c.beginPath();
      c.arc(rollover.x, rollover.y, rollover.r - 3, 0, TAU);
      c.fill();
    }

    // Dinding meja.
    c.save();
    c.lineCap = "round";
    for (const seg of segments) {
      if (seg.type === "sling" || seg.type === "target") continue;
      c.beginPath();
      c.moveTo(seg.x1, seg.y1);
      c.lineTo(seg.x2, seg.y2);
      if (seg.oneWay) {
        c.setLineDash([5, 6]);
        c.strokeStyle = "rgba(94,231,255,.5)";
        c.lineWidth = 1.8;
        c.stroke();
        c.setLineDash([]);
        continue;
      }
      c.strokeStyle = "rgba(255,91,216,.13)";
      c.lineWidth = 9;
      c.stroke();
      c.strokeStyle = "#ff7ce4";
      c.lineWidth = 2.2;
      c.shadowColor = "#ff5bd8";
      c.shadowBlur = 10;
      c.stroke();
      c.shadowBlur = 0;
    }
    c.restore();

    // Chevron jalur peluncur.
    c.strokeStyle = "rgba(255,209,102,.24)";
    c.lineWidth = 1.4;
    for (let y = 706; y < 744; y += 14) {
      c.beginPath();
      c.moveTo(410, y + 4);
      c.lineTo(416, y);
      c.lineTo(422, y + 4);
      c.stroke();
    }
    c.restore();

    // Bingkai neon meja.
    c.save();
    tablePath(c);
    c.strokeStyle = "rgba(255,91,216,.22)";
    c.lineWidth = 8;
    c.stroke();
    c.strokeStyle = "#ff8ce6";
    c.lineWidth = 2.4;
    c.shadowColor = "#ff5bd8";
    c.shadowBlur = 18;
    c.stroke();
    c.shadowBlur = 0;
    c.restore();
  }

  function drawAmbient(now) {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#05030b");
    bg.addColorStop(0.55, "#04070d");
    bg.addColorStop(1, "#0a0412");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    const leftGlow = g.createRadialGradient(W * 0.1, H * 0.32, 10, W * 0.1, H * 0.32, Math.max(200, W * 0.32));
    leftGlow.addColorStop(0, "rgba(255,91,216,.085)");
    leftGlow.addColorStop(1, "rgba(255,91,216,0)");
    g.fillStyle = leftGlow;
    g.fillRect(0, 0, W, H);

    const rightGlow = g.createRadialGradient(W * 0.92, H * 0.7, 10, W * 0.92, H * 0.7, Math.max(200, W * 0.32));
    rightGlow.addColorStop(0, "rgba(94,231,255,.06)");
    rightGlow.addColorStop(1, "rgba(94,231,255,0)");
    g.fillStyle = rightGlow;
    g.fillRect(0, 0, W, H);

    g.strokeStyle = "rgba(94,231,255,.028)";
    g.lineWidth = 1;
    const step = 58;
    for (let x = (W / 2) % step; x < W; x += step) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, H);
      g.stroke();
    }
    for (let y = 0; y < H; y += step) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }

    for (let i = 0; i < 28; i += 1) {
      const x = (((i * 173 + 37) % 997) / 997) * W;
      const y = (((i * 311 + 83) % 991) / 991) * H;
      const twinkle = 0.16 + 0.2 * (0.5 + 0.5 * Math.sin(now * 0.0016 + i * 1.7));
      g.globalAlpha = twinkle;
      g.fillStyle = i % 5 === 0 ? "#ffd166" : "#ff9fe8";
      g.fillRect(x, y, 1.6, 1.6);
    }
    g.globalAlpha = 1;

    if (W - TW * scale > 180) {
      g.save();
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "rgba(255,91,216,.16)";
      g.font = "800 12px ui-sans-serif, system-ui, sans-serif";
      g.translate(tableX / 2, H / 2);
      g.rotate(-Math.PI / 2);
      g.fillText("F L I P P E R   /   2 6", 0, 0);
      g.restore();
      g.save();
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "rgba(94,231,255,.14)";
      g.font = "800 12px ui-sans-serif, system-ui, sans-serif";
      g.translate(W - (W - tableX - TW * scale) / 2, H / 2);
      g.rotate(Math.PI / 2);
      g.fillText("P I N B A L L   N E O N", 0, 0);
      g.restore();
    }
  }

  function drawMissionBanner(now) {
    const centerX = 225;
    const top = 40;
    const width = 206;
    const height = 30;
    if (missionActive) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.01);
      g.save();
      g.shadowColor = "rgba(255,209,102,.65)";
      g.shadowBlur = 18;
      roundRect(g, centerX - width / 2, top, width, height, 15);
      g.fillStyle = "rgba(36,14,6,.88)";
      g.fill();
      g.strokeStyle = `rgba(255,209,102,${0.55 + 0.3 * pulse})`;
      g.lineWidth = 1.6;
      g.stroke();
      g.shadowBlur = 0;
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillStyle = "#ffd166";
      g.font = "900 10px ui-sans-serif, system-ui, sans-serif";
      g.fillText("MISI JACKPOT", centerX - width / 2 + 14, top + 11);
      g.textAlign = "right";
      g.fillStyle = "#ffe9b0";
      g.fillText(`${missionTimer.toFixed(1)}s`, centerX + width / 2 - 14, top + 11);
      const barW = width - 28;
      const barY = top + 19;
      g.fillStyle = "rgba(255,209,102,.16)";
      roundRect(g, centerX - width / 2 + 14, barY, barW, 5, 2.5);
      g.fill();
      g.fillStyle = "#ffd166";
      roundRect(g, centerX - width / 2 + 14, barY, Math.max(2, barW * (missionTimer / MISSION_TIME)), 5, 2.5);
      g.fill();
      g.restore();
      return;
    }
    const hit = targets.filter((target) => !target.enabled).length;
    g.save();
    roundRect(g, centerX - 74, top + 3, 148, 24, 12);
    g.fillStyle = "rgba(10,5,18,.72)";
    g.fill();
    g.strokeStyle = "rgba(255,209,102,.22)";
    g.lineWidth = 1;
    g.stroke();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "rgba(255,209,102,.8)";
    g.font = "800 9px ui-sans-serif, system-ui, sans-serif";
    g.fillText(`TARGET DROP ${hit}/3`, centerX, top + 11);
    for (let i = 0; i < 3; i += 1) {
      g.beginPath();
      g.arc(centerX - 22 + i * 22, top + 21.5, 2.4, 0, TAU);
      g.fillStyle = i < hit ? "#ffd166" : "rgba(255,209,102,.18)";
      g.fill();
    }
    g.restore();
  }

  function drawRollovers(now) {
    rollovers.forEach((rollover, index) => {
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.003 + index * 2.4);
      g.save();
      g.strokeStyle = rollover.flash > 0
        ? "#ffd166"
        : `rgba(94,231,255,${0.24 + 0.24 * pulse})`;
      g.lineWidth = rollover.flash > 0 ? 3 : 1.8;
      g.shadowColor = "#5ee7ff";
      g.shadowBlur = rollover.flash * 16;
      g.beginPath();
      g.arc(rollover.x, rollover.y, rollover.r, 0, TAU);
      g.stroke();
      g.shadowBlur = 0;
      g.fillStyle = rollover.flash > 0 ? "rgba(255,209,102,.4)" : "rgba(94,231,255,.08)";
      g.beginPath();
      g.arc(rollover.x, rollover.y, rollover.r * 0.45, 0, TAU);
      g.fill();
      g.restore();
    });
  }

  function drawSlingshots() {
    slingShapes.forEach((shape, index) => {
      const flash = slingFlashes[index] || 0;
      g.save();
      g.lineCap = "round";
      g.strokeStyle = flash > 0 ? "#ffe9b0" : "#5ee7ff";
      g.lineWidth = 2.2 + flash * 2.4;
      g.shadowColor = flash > 0 ? "#ffd166" : "#5ee7ff";
      g.shadowBlur = 8 + flash * 18;
      g.beginPath();
      g.moveTo(shape.a.x, shape.a.y);
      g.lineTo(shape.b.x, shape.b.y);
      g.stroke();
      g.shadowBlur = 0;
      g.restore();
    });
  }

  function drawTargets() {
    for (const target of targets) {
      if (target.anim <= 0.02) continue;
      const centerX = (target.x1 + target.x2) / 2;
      g.save();
      g.translate(centerX, target.y);
      g.scale(1, 0.3 + 0.7 * target.anim);
      g.translate(-centerX, -target.y);
      g.lineCap = "round";
      g.shadowColor = "#ffd166";
      g.shadowBlur = 10 + target.flash * 18;
      g.strokeStyle = target.flash > 0 ? "#ffffff" : "#ffd166";
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(target.x1 + 3, target.y);
      g.lineTo(target.x2 - 3, target.y);
      g.stroke();
      g.shadowBlur = 0;
      g.strokeStyle = "rgba(255,255,255,.55)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(target.x1 + 5, target.y - 2);
      g.lineTo(target.x2 - 5, target.y - 2);
      g.stroke();
      g.restore();
    }
  }

  function drawBumpers(now) {
    for (const bumper of bumpers) {
      const flash = bumper.flash;
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0035 + bumper.id * 2.1);
      g.save();
      const halo = g.createRadialGradient(bumper.x, bumper.y, bumper.r * 0.4, bumper.x, bumper.y, bumper.r * 2.4);
      halo.addColorStop(0, missionActive
        ? `rgba(255,209,102,${0.24 + 0.16 * pulse})`
        : `rgba(255,91,216,${0.17 + 0.12 * pulse})`);
      halo.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = halo;
      g.beginPath();
      g.arc(bumper.x, bumper.y, bumper.r * 2.4, 0, TAU);
      g.fill();

      const body = g.createRadialGradient(
        bumper.x - bumper.r * 0.35, bumper.y - bumper.r * 0.4, 2,
        bumper.x, bumper.y, bumper.r
      );
      body.addColorStop(0, missionActive ? "#5a3c12" : "#4a123f");
      body.addColorStop(0.65, "#1b0a2a");
      body.addColorStop(1, "#0b0514");
      g.fillStyle = body;
      g.beginPath();
      g.arc(bumper.x, bumper.y, bumper.r, 0, TAU);
      g.fill();

      g.strokeStyle = missionActive ? "rgba(255,209,102,.9)" : "rgba(255,91,216,.85)";
      g.lineWidth = 2.4;
      g.shadowColor = missionActive ? "#ffd166" : "#ff5bd8";
      g.shadowBlur = 10 + flash * 18;
      g.beginPath();
      g.arc(bumper.x, bumper.y, bumper.r - 1, 0, TAU);
      g.stroke();
      g.strokeStyle = "rgba(94,231,255,.5)";
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(bumper.x, bumper.y, bumper.r * 0.62, 0, TAU);
      g.stroke();
      g.shadowBlur = 0;

      g.fillStyle = missionActive ? "#ffd166" : "#ff9fe8";
      g.beginPath();
      g.arc(bumper.x, bumper.y, bumper.r * 0.3, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.85)";
      g.beginPath();
      g.arc(bumper.x - 2, bumper.y - 2, bumper.r * 0.12, 0, TAU);
      g.fill();

      if (flash > 0) {
        g.strokeStyle = `rgba(255,255,255,${flash * 0.8})`;
        g.lineWidth = 2 + flash * 2;
        g.beginPath();
        g.arc(bumper.x, bumper.y, bumper.r + 4 + (1 - flash) * 20, 0, TAU);
        g.stroke();
      }

      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = missionActive ? "rgba(255,209,102,.8)" : "rgba(255,143,230,.62)";
      g.font = "700 8px ui-sans-serif, system-ui, sans-serif";
      g.fillText(missionActive ? "JACKPOT" : "100", bumper.x, bumper.y + bumper.r + 11);
      g.restore();
    }
  }

  function drawFlippers() {
    for (const flipper of flippers) {
      const active = flipper.held;
      g.save();
      g.lineCap = "round";
      g.strokeStyle = active ? "rgba(255,209,102,.22)" : "rgba(255,91,216,.16)";
      g.lineWidth = 2 * (flipper.r + 5);
      g.beginPath();
      g.moveTo(flipper.px, flipper.py);
      g.lineTo(flipper.tipX, flipper.tipY);
      g.stroke();

      g.shadowColor = active ? "#ffd166" : "#ff5bd8";
      g.shadowBlur = active ? 18 : 8;
      g.strokeStyle = active ? "#ffd166" : "#ff7ce4";
      g.lineWidth = 2 * flipper.r;
      g.beginPath();
      g.moveTo(flipper.px, flipper.py);
      g.lineTo(flipper.tipX, flipper.tipY);
      g.stroke();
      g.shadowBlur = 0;

      g.strokeStyle = "rgba(255,255,255,.5)";
      g.lineWidth = 2.4;
      const hx = flipper.px + Math.cos(flipper.angle) * 14;
      const hy = flipper.py + Math.sin(flipper.angle) * 14;
      const ex = flipper.px + Math.cos(flipper.angle) * (flipper.len - 14);
      const ey = flipper.py + Math.sin(flipper.angle) * (flipper.len - 14);
      g.beginPath();
      g.moveTo(hx, hy);
      g.lineTo(ex, ey);
      g.stroke();

      g.fillStyle = "#1a0a2a";
      g.beginPath();
      g.arc(flipper.px, flipper.py, flipper.r + 1, 0, TAU);
      g.fill();
      g.strokeStyle = active ? "#ffd166" : "rgba(255,209,102,.6)";
      g.lineWidth = 1.5;
      g.stroke();
      g.restore();
    }
  }

  function drawPlunger(now) {
    const charge = plunger.charge;
    const offset = charge * 10;
    const topY = 764 + offset;
    g.save();
    g.strokeStyle = charge > 0 ? "rgba(255,209,102,.9)" : "rgba(255,209,102,.38)";
    g.lineWidth = 1.6;
    g.shadowColor = "#ffd166";
    g.shadowBlur = charge > 0 ? 10 : 0;
    g.beginPath();
    const coils = 6;
    for (let i = 0; i <= coils; i += 1) {
      const y = topY + (i / coils) * (796 - topY);
      const x = LANE_X + (i % 2 === 0 ? -7 : 7);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.shadowBlur = 0;
    g.fillStyle = "#2a1230";
    g.fillRect(LANE_X - 3, topY + 2, 6, 800 - topY);
    g.fillStyle = charge > 0.98 ? "#ffd166" : "#ff9fe8";
    roundRect(g, LANE_X - 12, topY - 3, 24, 6, 3);
    g.fill();
    g.restore();

    if (charge > 0.01) {
      const barH = 70 * charge;
      g.fillStyle = "rgba(255,209,102,.18)";
      roundRect(g, 423, 700, 5, 70, 2.5);
      g.fill();
      g.fillStyle = "#ffd166";
      g.shadowColor = "#ffd166";
      g.shadowBlur = 10;
      roundRect(g, 423, 700 + 70 - barH, 5, barH, 2.5);
      g.fill();
      g.shadowBlur = 0;
    }
    if (plunger.releaseAnim > 0) {
      g.strokeStyle = `rgba(255,209,102,${plunger.releaseAnim * 0.6})`;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(LANE_X, 748, 10 + (1 - plunger.releaseAnim) * 24, 0, TAU);
      g.stroke();
    }
  }

  function drawTrail() {
    if (reduceMotion) return;
    for (let i = 0; i < trail.length; i += 1) {
      const point = trail[i];
      const k = i / trail.length;
      g.globalAlpha = k * 0.16;
      g.fillStyle = "#ff9fe8";
      g.beginPath();
      g.arc(point.x, point.y, BALL_R * (0.35 + 0.55 * k), 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  function drawBall() {
    g.save();
    g.shadowColor = "rgba(255,91,216,.9)";
    g.shadowBlur = 16;
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(ball.x, ball.y, BALL_R, 0, TAU);
    g.fill();
    g.shadowBlur = 0;
    const chrome = g.createRadialGradient(ball.x - 3, ball.y - 3.5, 1, ball.x, ball.y, BALL_R);
    chrome.addColorStop(0, "#ffffff");
    chrome.addColorStop(0.45, "#ffe6fb");
    chrome.addColorStop(0.8, "#ff9fe8");
    chrome.addColorStop(1, "#a13c86");
    g.fillStyle = chrome;
    g.beginPath();
    g.arc(ball.x, ball.y, BALL_R, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(255,255,255,.9)";
    g.beginPath();
    g.arc(ball.x - 2.8, ball.y - 3.2, 2.1, 0, TAU);
    g.fill();
    g.restore();
  }

  function drawParticles() {
    for (const particle of particles) {
      const alpha = clamp(particle.life / particle.max, 0, 1);
      g.globalAlpha = alpha;
      g.fillStyle = particle.color;
      g.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    }
    g.globalAlpha = 1;
  }

  function drawFloats() {
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const float of floats) {
      const alpha = clamp(float.life / float.max, 0, 1);
      g.globalAlpha = alpha;
      g.fillStyle = float.color;
      g.font = "900 10px ui-sans-serif, system-ui, sans-serif";
      g.shadowColor = float.color;
      g.shadowBlur = 10;
      g.fillText(float.text, float.x, float.y);
      g.shadowBlur = 0;
    }
    g.globalAlpha = 1;
  }

  function drawDrainGlow(now) {
    const pulse = 0.4 + 0.3 * Math.sin(now * 0.004);
    const grad = g.createRadialGradient(207, 800, 8, 207, 800, 150);
    grad.addColorStop(0, `rgba(255,91,216,${0.14 * pulse + drainFlash * 0.4})`);
    grad.addColorStop(1, "rgba(255,91,216,0)");
    g.fillStyle = grad;
    g.fillRect(80, 700, 260, 104);
    if (missionActive) {
      const tint = g.createRadialGradient(225, 240, 40, 225, 240, 360);
      tint.addColorStop(0, "rgba(255,209,102,.05)");
      tint.addColorStop(1, "rgba(255,209,102,0)");
      g.fillStyle = tint;
      g.fillRect(0, 0, TW, TH);
    }
    if (drainFlash > 0) {
      g.fillStyle = `rgba(255,255,255,${drainFlash * 0.12})`;
      g.fillRect(0, 0, TW, TH);
    }
  }

  function draw(now) {
    g.clearRect(0, 0, W, H);
    drawAmbient(now);
    const shakeX = !reduceMotion && shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
    const shakeY = !reduceMotion && shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
    g.save();
    g.translate(tableX + shakeX, tableY + shakeY);
    g.scale(scale, scale);
    if (staticCanvas) g.drawImage(staticCanvas, 0, 0, TW, TH);
    g.save();
    tablePath(g);
    g.clip();
    drawMissionBanner(now);
    drawRollovers(now);
    drawSlingshots();
    drawTargets();
    drawBumpers(now);
    drawPlunger(now);
    drawFlippers();
    drawTrail();
    drawBall();
    drawParticles();
    drawFloats();
    drawDrainGlow(now);
    g.restore();
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Input, resize, loop, dan debug
  // ---------------------------------------------------------------------------

  function bindHold(element, onDown, onUp) {
    let pointerId = null;
    element.addEventListener("pointerdown", (event) => {
      if (state !== "playing") return;
      event.preventDefault();
      if (pointerId !== null) return;
      pointerId = event.pointerId;
      try { element.setPointerCapture(pointerId); } catch { /* opsional */ }
      element.classList.add("active");
      shell.audio.ensure();
      onDown();
    });
    const finish = (event) => {
      if (pointerId === null || (event && event.pointerId !== undefined && event.pointerId !== pointerId)) return;
      pointerId = null;
      element.classList.remove("active");
      onUp();
    };
    element.addEventListener("pointerup", finish);
    element.addEventListener("pointercancel", finish);
    element.addEventListener("lostpointercapture", finish);
    element.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  bindHold(leftBtn, () => setFlipper(0, true), () => setFlipper(0, false));
  bindHold(rightBtn, () => setFlipper(1, true), () => setFlipper(1, false));
  bindHold(plungeBtn, () => pressPlunger("btn"), () => releasePlunger("btn"));

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
    if (state !== "playing") return;
    if (LEFT_CODES.has(event.code)) {
      event.preventDefault();
      const wasEmpty = heldLeft.size === 0;
      heldLeft.add(event.code);
      if (wasEmpty) setFlipper(0, true);
    } else if (RIGHT_CODES.has(event.code)) {
      event.preventDefault();
      const wasEmpty = heldRight.size === 0;
      heldRight.add(event.code);
      if (wasEmpty) setFlipper(1, true);
    } else if (event.code === "Space") {
      event.preventDefault();
      if (!event.repeat) pressPlunger("key");
    }
  });

  window.addEventListener("keyup", (event) => {
    if (LEFT_CODES.has(event.code)) {
      heldLeft.delete(event.code);
      if (heldLeft.size === 0) setFlipper(0, false);
    } else if (RIGHT_CODES.has(event.code)) {
      heldRight.delete(event.code);
      if (heldRight.size === 0) setFlipper(1, false);
    } else if (event.code === "Space") {
      releasePlunger("key");
    }
  });

  window.addEventListener("blur", releaseAll);

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      touchVisible = window.matchMedia("(pointer: coarse)").matches || W < 640;
      touchWrap.classList.toggle("show", touchVisible);
      const reserve = touchVisible ? 80 : 0;
      const availW = W - (touchVisible ? 12 : 24);
      const availH = H - reserve - 12;
      scale = Math.max(0.1, Math.min(availW / TW, availH / TH));
      const tableW = TW * scale;
      const tableH = TH * scale;
      tableX = (W - tableW) / 2;
      tableY = Math.max(4, (H - reserve - tableH) / 2);
      if (tableY + tableH > H - reserve - 2) {
        tableY = Math.max(4, H - reserve - tableH - 2);
      }
    });
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    elapsed += dt;
    if (state === "playing") {
      acc += dt;
      let guard = 0;
      while (acc >= FIXED_DT && guard < 8 && state === "playing") {
        stepFixed(FIXED_DT);
        acc -= FIXED_DT;
        guard += 1;
      }
      if (guard >= 8) acc = 0;
      updateEffects(dt);
    }
    draw(now);
    requestAnimationFrame(loop);
  }

  function debugSnapshot() {
    return {
      state,
      score,
      best,
      multiplier,
      balls: totalBalls - ballNumber + 1,
      ballNumber,
      totalBalls,
      ballsUsed,
      missionActive,
      mission: { active: missionActive, timer: Math.round(missionTimer * 100) / 100 },
      ball: {
        x: Math.round(ball.x * 10) / 10,
        y: Math.round(ball.y * 10) / 10,
        vx: Math.round(ball.vx * 10) / 10,
        vy: Math.round(ball.vy * 10) / 10,
        speed: Math.round(Math.hypot(ball.vx, ball.vy)),
        inLane: ball.x > 398
      },
      flippers: flippers.map((f) => ({
        angle: Math.round((f.angle * 180) / Math.PI),
        held: f.held
      })),
      targets: targets.map((t) => t.enabled),
      plunger: { charging: plunger.charging, charge: Math.round(plunger.charge * 100) / 100 },
      extraAwarded,
      stuckTimer: Math.round(stuckTimer * 100) / 100,
      particles: particles.length,
      trail: trail.length
    };
  }

  window.__pinballDebug = debugSnapshot;
  window.__pinballDebug.drain = () => {
    if (state !== "playing") return false;
    ball.x = 225;
    ball.y = 830;
    ball.vx = 0;
    ball.vy = 500;
    return true;
  };
  window.__pinballDebug.hitTargets = () => {
    if (state !== "playing") return false;
    targets.forEach((target) => {
      if (target.enabled) dropTarget(target);
    });
    return missionActive;
  };
  window.__pinballDebug.startMission = () => {
    if (state !== "playing" || missionActive) return false;
    startMission();
    return true;
  };
  window.__pinballDebug.endMission = () => {
    if (state !== "playing") return false;
    endMission(true);
    return true;
  };
  window.__pinballDebug.setMissionTimer = (seconds) => {
    if (state !== "playing" || !missionActive) return false;
    missionTimer = clamp(Number(seconds) || 0, 0.01, 30);
    return true;
  };
  window.__pinballDebug.launch = (charge = 1) => {
    if (state !== "playing") return false;
    resetBallToLane();
    const value = clamp(Number(charge) || 1, 0.1, 1);
    ball.vy = -(760 + value * 1250);
    plunger.releaseAnim = 1;
    return true;
  };
  window.__pinballDebug.place = (x, y, vx = 0, vy = 0) => {
    if (state !== "playing") return false;
    ball.x = Number(x) || 225;
    ball.y = Number(y) || 400;
    ball.vx = Number(vx) || 0;
    ball.vy = Number(vy) || 0;
    trail = [];
    return true;
  };
  window.__pinballDebug.forceBumper = (index = 0) => {
    const bumper = bumpers[index];
    if (state !== "playing" || !bumper) return false;
    ball.x = bumper.x + bumper.r + BALL_R + 1;
    ball.y = bumper.y;
    ball.vx = -320;
    ball.vy = 0;
    return true;
  };
  window.__pinballDebug.addScore = (points = 15000) => {
    if (state !== "playing") return false;
    addScore(Number(points) || 0);
    return true;
  };

  window.addEventListener("resize", resize);
  buildTable();
  buildStatic();
  resize();
  updateHud();
  showMenu();
  last = performance.now();
  requestAnimationFrame(loop);
})();
