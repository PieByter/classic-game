(() => {
  "use strict";

  const { clamp, rand, randInt, num, storeSet } = Arcade;

  const TOTAL_LEVELS = 6;
  const BEST_KEY = "classicGame.slingshotNeon.bestScore";
  const BEST_LEVEL_KEY = "classicGame.slingshotNeon.bestLevel";
  const G = 1500;
  const FIXED = 1 / 120;
  const MAX_SPEED = 1260;
  const MIN_POWER = 0.12;
  const OV_MIN = 6;
  const FRICTION = 700;
  const BONUS_PER_SHOT = 100;
  const TARGET_SIZE = 42;
  const reducedMotion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  const MATS = {
    kayu: { color: "#ffd166", hp: 44, mass: 1.0, bounce: 0.32 },
    kaca: { color: "#5ee7ff", hp: 24, mass: 0.78, bounce: 0.45 },
    batu: { color: "#8fa8ff", hp: 66, mass: 1.45, bounce: 0.22 }
  };

  const TARGETS = {
    circle: { color: "#ff5bd8", hp: 34 },
    diamond: { color: "#c78bff", hp: 40 },
    hex: { color: "#4fffb0", hp: 48 },
    triangle: { color: "#ff8c42", hp: 36 }
  };

  function B(mat, x, y, w, h) { return { kind: "block", mat, x, y, w, h }; }
  function T(shape, x, y) { return { kind: "target", shape, x, y, w: TARGET_SIZE, h: TARGET_SIZE }; }

  // x = jarak dari tepi kiri struktur, y = tinggi alas dari tanah (satuan dunia).
  const LEVELS = [
    {
      name: "MENARA PERTAMA",
      shots: 4,
      width: 232,
      bodies: [
        B("kayu", 30, 0, 24, 104), B("kayu", 134, 0, 24, 104), B("kayu", 28, 104, 132, 22),
        T("circle", 73, 126), T("diamond", 82, 0),
        B("kaca", 190, 0, 42, 42), T("triangle", 190, 42)
      ]
    },
    {
      name: "GERBANG KACA",
      shots: 4,
      width: 240,
      bodies: [
        B("kaca", 24, 0, 24, 104), B("kaca", 140, 0, 24, 104), B("batu", 10, 104, 168, 22),
        T("diamond", 71, 126),
        B("kayu", 50, 0, 42, 42), T("circle", 96, 0),
        B("kaca", 198, 0, 42, 42), T("triangle", 198, 42)
      ]
    },
    {
      name: "PIRAMIDA RAPUH",
      shots: 4,
      width: 258,
      bodies: [
        B("kayu", 10, 0, 42, 42), B("kayu", 52, 0, 42, 42), B("kayu", 94, 0, 42, 42), B("kayu", 136, 0, 42, 42),
        B("kaca", 31, 42, 42, 42), B("kaca", 115, 42, 42, 42),
        T("hex", 44, 84), T("diamond", 118, 84), T("triangle", 216, 0)
      ]
    },
    {
      name: "DUA MENARA",
      shots: 4,
      width: 248,
      bodies: [
        B("kaca", 14, 0, 24, 104), B("kaca", 82, 0, 24, 104), B("kayu", 8, 104, 104, 22),
        T("circle", 39, 0), T("diamond", 60, 126),
        B("kayu", 150, 0, 24, 104), B("kayu", 218, 0, 24, 104), B("batu", 144, 104, 104, 22),
        T("hex", 175, 0), T("triangle", 196, 126)
      ]
    },
    {
      name: "BENTENG BERLAPIS",
      shots: 5,
      width: 238,
      bodies: [
        B("batu", 20, 0, 24, 104), B("batu", 150, 0, 24, 104), B("kayu", 14, 104, 168, 22),
        T("diamond", 76, 126),
        B("kaca", 40, 126, 24, 104), B("kaca", 128, 126, 24, 104), B("kayu", 34, 230, 124, 22),
        T("circle", 70, 252),
        B("kayu", 50, 0, 42, 42), T("hex", 94, 0),
        B("kaca", 196, 0, 42, 42), T("triangle", 196, 42)
      ]
    },
    {
      name: "MAHKOTA TERAKHIR",
      shots: 5,
      width: 288,
      bodies: [
        B("batu", 18, 0, 24, 104), B("batu", 256, 0, 24, 104),
        B("kayu", 12, 104, 276, 22),
        B("kaca", 26, 126, 42, 42), T("circle", 26, 168),
        T("hex", 86, 126), T("triangle", 138, 126),
        B("kaca", 196, 126, 42, 42), T("diamond", 196, 168),
        B("kayu", 60, 0, 42, 42), B("kayu", 140, 0, 42, 42), B("kayu", 200, 0, 42, 42)
      ]
    }
  ];

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  let shell;
  let ctx;
  let W = 1000;
  let H = 700;
  let scale = 1;
  let worldW = 900;
  let worldH = 700;
  let groundY = 600;
  let slingX = 110;
  let maxPull = 100;
  let originX = 400;
  let levelWidth = 232;
  const anchor = { x: 110, y: 420 };

  let state = "menu";
  let phase = "ready";
  let last = performance.now();
  let acc = 0;
  let visualTime = 0;

  let level = 1;
  let score = 0;
  let best = num(BEST_KEY, 0);
  let bestLevel = clamp(num(BEST_LEVEL_KEY, 1), 1, TOTAL_LEVELS);
  let levelShots = 4;
  let shotsLeft = 4;
  let scoreAtLevelStart = 0;

  let bodies = [];
  let projectile = null;
  let particles = [];
  let floats = [];
  let shake = 0;
  let flash = 0;

  let aimAngle = 38;
  let aimPower = 0.62;
  let charging = false;
  let drag = null;
  let clearDelay = -1;
  let resolveTimer = 0;
  let levelClearTimer = 0;

  let bannerEl;
  let tipEl;
  let retryBtn;

  const stars = Array.from({ length: 56 }, (_, i) => ({
    x: (i * 197.3 + 41) % 1000 / 1000,
    y: (i * 89.7 + 17) % 1000 / 1000,
    r: 0.7 + ((i * 53) % 10) / 9,
    phase: (i * 1.7) % 6.28
  }));

  // ---------------------------------------------------------------------------
  // Shell
  // ---------------------------------------------------------------------------

  shell = Arcade.createShell({
    game: "slingshotNeon",
    brand: "SLINGSHOT<span>NEON</span>",
    title: "SLINGSHOT NEON",
    footer: "SLINGSHOT NEON · KATAPEL / 27",
    accent: "#ffd166",
    status: "SIAP",
    hint: "seret proyektil ke belakang lalu lepas · <kbd>←</kbd><kbd>→</kbd> sudut · tahan <kbd>Space</kbd> untuk kekuatan · <kbd>R</kbd> ulang level",
    stats: [
      { key: "score", label: "SKOR", value: "0" },
      { key: "level", label: "LEVEL", value: "1/6", className: "accent-cyan" },
      { key: "shots", label: "PELURU", value: "4", className: "accent-pink" },
      { key: "best", label: "REKOR", value: String(best) }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  ctx = shell.canvas.getContext("2d");

  tipEl = document.createElement("div");
  tipEl.className = "sn-tip";
  tipEl.innerHTML = '<span class="sn-keyboard"><b>SERET</b> proyektil ke belakang lalu lepas · <b>←/→</b> sudut · tahan <b>Spasi</b> = kekuatan · <b>R</b> ulang level</span><span class="sn-touch"><b>SERET</b> proyektil ke belakang lalu lepas</span>';
  shell.ui.appendChild(tipEl);

  bannerEl = document.createElement("div");
  bannerEl.className = "sn-banner";
  shell.ui.appendChild(bannerEl);

  retryBtn = document.createElement("button");
  retryBtn.type = "button";
  retryBtn.className = "sn-overlay-btn";
  retryBtn.textContent = "ULANGI LEVEL";
  retryBtn.hidden = true;
  shell.startBtn.insertAdjacentElement("afterend", retryBtn);
  retryBtn.addEventListener("click", () => {
    if (state !== "over") return;
    retryBtn.blur();
    shell.hideOverlay();
    retryLevel();
  });

  // ---------------------------------------------------------------------------
  // Layout dan level
  // ---------------------------------------------------------------------------

  function layoutWorld() {
    const aspect = clamp(W / Math.max(1, H), 0.4, 1.9);
    worldW = Math.round(clamp(aspect * 560, 520, 1140));
    scale = W / worldW;
    worldH = H / scale;
    groundY = worldH - 56;
    slingX = clamp(worldW * 0.115, 104, 132);
    maxPull = Math.min(114, slingX - 14);
    anchor.x = slingX;
    anchor.y = groundY - 178;
  }

  function computeOriginX(width) {
    return slingX + 104 + Math.max(0, worldW - slingX - 104 - 22 - width) * 0.6;
  }

  function makeBody(spec, index) {
    const isBlock = spec.kind === "block";
    const info = isBlock ? MATS[spec.mat] : TARGETS[spec.shape];
    const hp = spec.hp ?? info.hp;
    const w = spec.w;
    const h = spec.h;
    return {
      id: index,
      kind: spec.kind,
      mat: spec.mat || null,
      shape: spec.shape || null,
      w, h, hw: w / 2, hh: h / 2,
      x: originX + spec.x + w / 2,
      y: groundY - spec.y - h / 2,
      vx: 0, vy: 0,
      hp, maxHp: hp,
      color: info.color,
      mass: isBlock ? info.mass : 1.05,
      bounce: isBlock ? info.bounce : 0.38,
      sleeping: true,
      alive: true,
      flash: 0,
      seed: (index * 37 + 11) % 100
    };
  }

  function loadLevel(n, opts = {}) {
    level = clamp(Math.round(n), 1, TOTAL_LEVELS);
    const def = LEVELS[level - 1];
    levelWidth = def.width;
    layoutWorld();
    originX = computeOriginX(levelWidth);
    bodies = def.bodies.map(makeBody);
    levelShots = def.shots;
    shotsLeft = opts.shots ?? def.shots;
    if (opts.score !== undefined) score = opts.score;
    projectile = null;
    particles = [];
    floats = [];
    shake = 0;
    flash = 0;
    phase = "ready";
    aimAngle = 38;
    aimPower = 0.62;
    charging = false;
    drag = null;
    clearDelay = -1;
    resolveTimer = 0;
    bannerEl.classList.remove("show");
    if (level > bestLevel) {
      bestLevel = level;
      storeSet(BEST_LEVEL_KEY, bestLevel);
    }
    updateHud();
  }

  function updateHud() {
    const rekor = Math.max(best, score);
    shell.setStats({
      score: score.toLocaleString("id-ID"),
      level: `${level}/${TOTAL_LEVELS}`,
      shots: String(shotsLeft),
      best: rekor.toLocaleString("id-ID")
    });
    shell.setStat("shots", String(shotsLeft), {
      urgent: shotsLeft <= 1 && (state === "playing" || state === "paused")
    });
  }

  function addScore(points) {
    if (!points) return;
    score += points;
    if (score > best) {
      best = score;
      storeSet(BEST_KEY, best);
    }
    updateHud();
  }

  function cancelAim() {
    drag = null;
    charging = false;
  }

  function newRun() {
    shell.audio.ensure();
    score = 0;
    scoreAtLevelStart = 0;
    level = 1;
    loadLevel(1, { score: 0 });
    state = "playing";
    shell.hideOverlay();
    retryBtn.hidden = true;
    shell.setStatus("MAIN");
    last = performance.now();
    acc = 0;
    shell.toast(`LEVEL 1 · ${LEVELS[0].name}`, 1500);
    shell.audio.tone(520, 0.07, "triangle", 0.02);
  }

  function retryLevel() {
    shell.audio.ensure();
    loadLevel(level, { score: scoreAtLevelStart });
    state = "playing";
    retryBtn.hidden = true;
    bannerEl.classList.remove("show");
    shell.hideOverlay();
    shell.setStatus("MAIN");
    last = performance.now();
    acc = 0;
    shell.toast(`ULANGI LEVEL ${level}`, 1100);
  }

  function restartLevel() {
    if (state !== "playing") return;
    cancelAim();
    loadLevel(level, { score: scoreAtLevelStart });
    retryBtn.hidden = true;
    shell.setStatus("MAIN");
    last = performance.now();
    acc = 0;
    shell.toast(`LEVEL ${level} DIULANG`, 1000);
    shell.audio.tone(360, 0.06, "triangle", 0.018);
  }

  function levelClear() {
    if (state !== "playing") return;
    state = "levelclear";
    cancelAim();
    phase = "ready";
    clearDelay = -1;
    const bonus = Math.max(0, shotsLeft) * BONUS_PER_SHOT;
    addScore(bonus);
    scoreAtLevelStart = score;
    if (level > bestLevel) {
      bestLevel = level;
      storeSet(BEST_LEVEL_KEY, bestLevel);
    }
    bannerEl.innerHTML = `<strong>LEVEL ${level} SELESAI</strong><span>BONUS PELURU +${bonus.toLocaleString("id-ID")}</span>`;
    bannerEl.classList.add("show");
    levelClearTimer = 1.55;
    shell.setStatus("LEVEL SELESAI");
    shell.audio.sweep(420, 980, 0.32, "triangle", 0.03);
    shell.audio.tone(1320, 0.16, "sine", 0.025, 0.22);
    shell.audio.tone(1760, 0.2, "sine", 0.02, 0.34);
    updateHud();
  }

  function finishWin() {
    state = "win";
    bannerEl.classList.remove("show");
    bestLevel = TOTAL_LEVELS;
    storeSet(BEST_LEVEL_KEY, bestLevel);
    if (score > best) {
      best = score;
      storeSet(BEST_KEY, best);
    }
    updateHud();
    shell.showOverlay({
      mode: "over",
      eyebrow: "SEMUA LEVEL SELESAI",
      title: "JUARA NEON!",
      text: `Skor akhir ${score.toLocaleString("id-ID")} · rekor ${Math.max(best, score).toLocaleString("id-ID")}. Kamu menaklukkan keenam level katapel neon.`,
      button: "MAIN LAGI",
      onClick: newRun
    });
    retryBtn.hidden = true;
    shell.setStatus("MENANG");
    shell.audio.sweep(520, 1560, 0.5, "triangle", 0.035);
    shell.audio.tone(1320, 0.18, "sine", 0.03, 0.3);
    shell.audio.tone(1760, 0.22, "sine", 0.028, 0.44);
    shell.audio.tone(2090, 0.3, "sine", 0.025, 0.58);
  }

  function gameOver() {
    if (state !== "playing") return;
    state = "over";
    cancelAim();
    phase = "ready";
    clearDelay = -1;
    updateHud();
    shell.showOverlay({
      mode: "over",
      eyebrow: "GAME OVER",
      title: "PELURU HABIS",
      text: `Skor ${score.toLocaleString("id-ID")} · level ${level}/${TOTAL_LEVELS}. Rekor ${Math.max(best, score).toLocaleString("id-ID")}. Main lagi dari awal atau ulangi level ini.`,
      button: "MAIN LAGI",
      onClick: newRun
    });
    retryBtn.hidden = false;
    shell.setStatus("GAME OVER");
    shell.audio.sweep(300, 70, 0.45, "sawtooth", 0.035);
    shell.audio.noise(0.32, 0.03, 420);
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      cancelAim();
      retryBtn.hidden = true;
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `Level ${level}/${TOTAL_LEVELS} · skor ${score.toLocaleString("id-ID")} · sisa peluru ${shotsLeft}. Tekan P, Escape, atau tombol di bawah untuk lanjut.`,
        button: "LANJUT",
        onClick: resumeGame
      });
      shell.setStatus("PAUSE");
    } else if (state === "paused") {
      resumeGame();
    }
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("MAIN");
    last = performance.now();
    acc = 0;
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  function targetsLeft() {
    let count = 0;
    for (const b of bodies) if (b.alive && b.kind === "target") count += 1;
    return count;
  }

  function blocksLeft() {
    let count = 0;
    for (const b of bodies) if (b.alive && b.kind === "block") count += 1;
    return count;
  }

  function allSleeping() {
    for (const b of bodies) if (b.alive && !b.sleeping) return false;
    return true;
  }

  // ---------------------------------------------------------------------------
  // Fisika
  // ---------------------------------------------------------------------------

  function xOverlap(a, b) {
    return Math.min(a.x + a.hw, b.x + b.hw) - Math.max(a.x - a.hw, b.x - b.hw);
  }

  function hasSupport(b) {
    const bottom = b.y + b.hh;
    if (Math.abs(bottom - groundY) <= 3.5) return true;
    let any = false;
    let minL = Infinity;
    let maxR = -Infinity;
    for (const o of bodies) {
      if (o === b || !o.alive) continue;
      if (xOverlap(b, o) < OV_MIN) continue;
      const top = o.y - o.hh;
      if (Math.abs(bottom - top) <= 3.5) {
        any = true;
        minL = Math.min(minL, o.x - o.hw);
        maxR = Math.max(maxR, o.x + o.hw);
      }
    }
    return any && b.x >= minL - 2.5 && b.x <= maxR + 2.5;
  }

  function stepBody(b, h) {
    const prevBottom = b.y + b.hh;
    b.vy += G * h;
    b.y += b.vy * h;
    const newBottom = b.y + b.hh;

    let landingTop = null;
    let supporters = [];
    let viaGround = false;

    if (b.vy >= 0) {
      if (newBottom >= groundY && prevBottom <= groundY + 5) {
        landingTop = groundY;
        viaGround = true;
      }
      for (const o of bodies) {
        if (o === b || !o.alive) continue;
        if (xOverlap(b, o) < OV_MIN) continue;
        const top = o.y - o.hh;
        if (prevBottom <= top + 5 && newBottom >= top && b.y < o.y) {
          if (landingTop === null || top < landingTop - 0.5) {
            landingTop = top;
            supporters = [o];
            viaGround = false;
          } else if (Math.abs(top - landingTop) <= 0.5) {
            supporters.push(o);
          }
        }
      }
    }

    let onSurface = false;
    if (landingTop !== null) {
      const impact = b.vy;
      b.y = landingTop - b.hh;
      b.vy = 0;
      let stable = viaGround;
      if (!viaGround) {
        let minL = Infinity;
        let maxR = -Infinity;
        let dominant = null;
        let domOv = -1;
        for (const o of supporters) {
          minL = Math.min(minL, o.x - o.hw);
          maxR = Math.max(maxR, o.x + o.hw);
          const ov = xOverlap(b, o);
          if (ov > domOv) { domOv = ov; dominant = o; }
        }
        stable = b.x >= minL - 2.5 && b.x <= maxR + 2.5;
        if (!stable && dominant) {
          const dir = b.x >= dominant.x ? 1 : -1;
          b.vx = dir * Math.max(Math.abs(b.vx), 92);
        }
      }
      if (impact > 240) applyFallImpact(b, impact, supporters, viaGround);
      if (b.alive) onSurface = stable;
    }

    if (b.alive && b.vx !== 0) {
      b.x += b.vx * h;
      for (const o of bodies) {
        if (o === b || !o.alive) continue;
        const vert = Math.min(b.y + b.hh, o.y + o.hh) - Math.max(b.y - b.hh, o.y - o.hh);
        if (vert <= 4) continue;
        const minDist = b.hw + o.hw;
        const dx = b.x - o.x;
        if (Math.abs(dx) >= minDist) continue;
        const dir = dx >= 0 ? 1 : -1;
        const pen = minDist - Math.abs(dx);
        const speed = Math.abs(b.vx);
        if (speed > 55) {
          if (o.sleeping) {
            o.sleeping = false;
            o.vx += b.vx * 0.5 * (b.mass / Math.max(0.4, o.mass));
            if (speed > 220) {
              damageBody(o, (speed - 160) * 0.035, "gesek");
              damageBody(b, (speed - 220) * 0.02, "gesek");
            }
          } else {
            o.vx += b.vx * 0.25;
          }
        }
        if (!o.sleeping) {
          b.x -= dir * pen * 0.5;
          o.x += dir * pen * 0.5;
        } else {
          b.x -= dir * pen;
        }
        b.vx *= -0.14;
        if (Math.abs(b.vx) < 18) b.vx = 0;
        if (!b.alive) break;
      }
      const minX = b.hw + 2;
      const maxX = worldW - b.hw - 2;
      if (b.x < minX) { b.x = minX; b.vx = Math.abs(b.vx) * 0.25; }
      if (b.x > maxX) { b.x = maxX; b.vx = -Math.abs(b.vx) * 0.25; }
    }

    if (onSurface && b.alive) {
      const f = FRICTION * h;
      if (Math.abs(b.vx) <= f) b.vx = 0;
      else b.vx -= Math.sign(b.vx) * f;
      if (b.vx === 0) b.sleeping = true;
    }
  }

  function applyFallImpact(b, impact, supporters, viaGround) {
    if (impact > 280) {
      spawnDust(b.x, b.y + b.hh, impact);
      shell.audio.noise(0.06, Math.min(0.03, impact / 40000), 460);
    }
    const selfDmg = Math.max(0, (impact - 300) * 0.04);
    if (selfDmg > 0.5) damageBody(b, selfDmg, "jatuh");
    const crush = Math.max(0, (impact - 220) * 0.062);
    if (crush > 0.5 && !viaGround) {
      for (const o of supporters) {
        if (!o.alive) continue;
        damageBody(o, o.kind === "target" ? crush * 1.12 : crush, "hancur");
      }
      if (crush > 8) {
        shake = Math.max(shake, Math.min(0.9, impact / 1300));
        shell.audio.noise(0.12, 0.03, 700);
      }
    }
  }

  function wakeStack(base, kick) {
    for (const o of bodies) {
      if (o === base || !o.alive || !o.sleeping) continue;
      const bottom = o.y + o.hh;
      const top = base.y - base.hh;
      if (Math.abs(bottom - top) <= 4 && xOverlap(o, base) >= OV_MIN) {
        o.sleeping = false;
        o.vx += kick;
      }
    }
  }

  function damageBody(b, dmg, source) {
    if (!b.alive || dmg <= 0.4) return;
    b.hp -= dmg;
    b.flash = 1;
    if (source === "tembak" || source === "hancur") {
      spawnSparks(b.x, b.y, Math.min(10, 3 + Math.round(dmg / 8)), b.color);
    }
    if (b.hp <= 0) destroyBody(b);
  }

  function destroyBody(b) {
    if (!b.alive) return;
    b.alive = false;
    b.sleeping = true;
    const isTarget = b.kind === "target";
    const points = isTarget ? 500 : 100;
    addScore(points);
    spawnBurst(b.x, b.y, isTarget ? 24 : 14, b.color, isTarget ? 1.35 : 1);
    floats.push({
      x: b.x,
      y: b.y - b.hh,
      text: `+${points}`,
      color: isTarget ? "#ff9be6" : b.color,
      life: 1.1,
      maxLife: 1.1,
      size: isTarget ? 18 : 14
    });
    shake = Math.max(shake, isTarget ? 0.9 : 0.5);
    flash = Math.max(flash, isTarget ? 0.55 : 0.2);
    if (isTarget) {
      shell.audio.sweep(680, 1280, 0.16, "triangle", 0.03);
      shell.audio.tone(1560, 0.12, "sine", 0.02, 0.05);
      shell.toast(`TARGET HANCUR +${points}`, 850);
    } else {
      shell.audio.noise(0.14, 0.026, 900);
      shell.audio.tone(220 + randInt(0, 3) * 40, 0.07, "square", 0.014);
    }
  }

  function stepProjectile(dt) {
    if (!projectile) return;
    const p = projectile;
    p.age += dt;
    const speed = Math.hypot(p.vx, p.vy);
    const steps = clamp(Math.ceil((speed * dt) / 7), 1, 14);
    const h = dt / steps;
    let hit = false;

    for (let s = 0; s < steps; s += 1) {
      p.vy += G * h;
      p.x += p.vx * h;
      p.y += p.vy * h;

      if (p.x - p.r < 3) { p.x = 3 + p.r; p.vx = Math.abs(p.vx) * 0.5; }
      if (p.x + p.r > worldW - 3) { p.x = worldW - 3 - p.r; p.vx = -Math.abs(p.vx) * 0.5; }

      if (p.y + p.r > groundY) {
        p.y = groundY - p.r;
        if (p.vy > 90) {
          p.vy = -p.vy * 0.38;
          p.vx *= 0.78;
          spawnDust(p.x, groundY, p.vy);
          shell.audio.tone(150, 0.05, "triangle", 0.012);
        } else {
          p.vy = 0;
          p.vx *= 1 - Math.min(0.9, 5 * h);
        }
      }

      for (const b of bodies) {
        if (!b.alive) continue;
        const cx = clamp(p.x, b.x - b.hw, b.x + b.hw);
        const cy = clamp(p.y, b.y - b.hh, b.y + b.hh);
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 > p.r * p.r) continue;

        let nx;
        let ny;
        let pen;
        if (d2 > 0.0001) {
          const d = Math.sqrt(d2);
          nx = dx / d;
          ny = dy / d;
          pen = p.r - d;
        } else {
          const left = p.x - (b.x - b.hw);
          const right = (b.x + b.hw) - p.x;
          const top = p.y - (b.y - b.hh);
          const bottom = (b.y + b.hh) - p.y;
          const minPen = Math.min(left, right, top, bottom);
          if (minPen === left) { nx = -1; ny = 0; pen = left + p.r; }
          else if (minPen === right) { nx = 1; ny = 0; pen = right + p.r; }
          else if (minPen === top) { nx = 0; ny = -1; pen = top + p.r; }
          else { nx = 0; ny = 1; pen = bottom + p.r; }
        }

        p.x += nx * pen;
        p.y += ny * pen;
        const vn = p.vx * nx + p.vy * ny;
        if (vn < 0) {
          const impact = -vn;
          const e = b.bounce;
          p.vx -= (1 + e) * vn * nx;
          p.vy -= (1 + e) * vn * ny;
          p.vx += -ny * impact * 0.03;
          p.vy += nx * impact * 0.03;
          if (impact > 45) {
            const dmg = clamp((impact - 70) * 0.07, 0, 95);
            damageBody(b, dmg, "tembak");
            b.sleeping = false;
            const push = impact * 0.22 / Math.max(0.7, b.mass);
            b.vx += -nx * push;
            if (-ny > 0) b.vy += -ny * push * 0.7;
            wakeStack(b, -nx * push * 0.45);
            shake = Math.max(shake, Math.min(0.8, impact / 1500));
            shell.audio.tone(240 + randInt(0, 4) * 50, 0.045, "square", 0.015);
          }
          hit = true;
          break;
        }
      }
      if (hit) break;
    }

    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 12) p.trail.shift();
    const sp = Math.hypot(p.vx, p.vy);
    if (sp < 42 && p.y + p.r >= groundY - 2) p.rest += dt;
    else p.rest = Math.max(0, p.rest - dt * 2);

    if (p.age > 9 || p.rest > 0.7 || p.y > worldH + 200) {
      onProjectileDone();
    }
  }

  function onProjectileDone() {
    projectile = null;
    drag = null;
    charging = false;
    if (targetsLeft() === 0) {
      if (clearDelay < 0) clearDelay = 0.55;
      phase = "ready";
      return;
    }
    if (shotsLeft <= 0) {
      phase = "resolving";
      resolveTimer = 0;
      shell.setStatus("MENYELESAIKAN");
    } else {
      phase = "ready";
      shell.setStatus("MAIN");
    }
    updateHud();
  }

  function stepPhysics(dt) {
    acc += dt;
    let guard = 0;
    while (acc >= FIXED && guard < 10) {
      acc -= FIXED;
      guard += 1;
      for (const b of bodies) {
        if (!b.alive) continue;
        if (!b.sleeping) stepBody(b, FIXED);
        if (b.flash > 0) b.flash = Math.max(0, b.flash - FIXED * 4.5);
      }
      for (const b of bodies) {
        if (b.alive && b.sleeping && !hasSupport(b)) {
          b.sleeping = false;
          b.vy = 0;
        }
      }
      if (projectile) stepProjectile(FIXED);
      updateParticles(FIXED);
      updateFloats(FIXED);
      if (shake > 0) shake = Math.max(0, shake - FIXED * 2.2);
      if (flash > 0) flash = Math.max(0, flash - FIXED * 4);
      if (state !== "playing") break;
    }
    if (acc > FIXED * 12) acc = 0;
  }

  function update(dt) {
    if (state === "playing") {
      if (charging && phase === "ready") aimPower = Math.min(1, aimPower + dt * 0.85);
      stepPhysics(dt);
      if (state !== "playing") return;
      if (targetsLeft() === 0) {
        if (clearDelay < 0) clearDelay = 0.55;
        clearDelay -= dt;
        if (clearDelay <= 0) { levelClear(); return; }
      } else if (phase === "resolving") {
        resolveTimer += dt;
        if (allSleeping() || resolveTimer > 2.7) gameOver();
        return;
      }
    } else if (state === "levelclear") {
      levelClearTimer -= dt;
      if (levelClearTimer <= 0) {
        bannerEl.classList.remove("show");
        if (level < TOTAL_LEVELS) {
          const next = level + 1;
          scoreAtLevelStart = score;
          loadLevel(next, { score });
          state = "playing";
          shell.setStatus("MAIN");
          shell.toast(`LEVEL ${next} · ${LEVELS[next - 1].name}`, 1400);
          shell.audio.tone(660, 0.06, "triangle", 0.018);
          last = performance.now();
          acc = 0;
        } else {
          finishWin();
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Partikel, teks skor, tembakan
  // ---------------------------------------------------------------------------

  function spawnBurst(x, y, count, color, power = 1) {
    const n = reducedMotion.matches ? Math.ceil(count * 0.5) : count;
    for (let i = 0; i < n; i += 1) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(50, 260) * power;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 60,
        life: rand(0.3, 0.8),
        maxLife: 0.8,
        size: rand(1.6, 4) * power,
        color,
        gravity: 500
      });
    }
    trimParticles();
  }

  function spawnSparks(x, y, count, color) {
    const n = reducedMotion.matches ? Math.ceil(count * 0.6) : count;
    for (let i = 0; i < n; i += 1) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(30, 160);
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.14, 0.4),
        maxLife: 0.4,
        size: rand(1, 2.4),
        color,
        gravity: 260
      });
    }
    trimParticles();
  }

  function spawnDust(x, y, speed) {
    const n = reducedMotion.matches ? 3 : 6;
    for (let i = 0; i < n; i += 1) {
      particles.push({
        x: x + rand(-10, 10),
        y: y - 2,
        vx: rand(-60, 60),
        vy: rand(-90, -20),
        life: rand(0.2, 0.5),
        maxLife: 0.5,
        size: rand(1.5, 3.5),
        color: "#7ba6ad",
        gravity: 200
      });
    }
    trimParticles();
  }

  function trimParticles() {
    if (particles.length > 420) particles.splice(0, particles.length - 420);
  }

  function updateParticles(dt) {
    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.gravity || 0) * dt;
      p.vx *= 0.992;
    }
    if (particles.some((p) => p.life <= 0)) {
      particles = particles.filter((p) => p.life > 0);
    }
  }

  function updateFloats(dt) {
    for (const f of floats) {
      f.life -= dt;
      f.y -= 36 * dt;
    }
    if (floats.some((f) => f.life <= 0)) {
      floats = floats.filter((f) => f.life > 0);
    }
  }

  function aimVector() {
    const rad = aimAngle * Math.PI / 180;
    const dirx = Math.cos(rad);
    const diry = -Math.sin(rad);
    const pull = Math.max(0.001, aimPower) * maxPull;
    return {
      dirx,
      diry,
      pull,
      x: anchor.x - dirx * pull,
      y: anchor.y - diry * pull
    };
  }

  function fireShot(angleDeg, power) {
    if (state !== "playing" || phase !== "ready") return false;
    power = clamp(power, 0, 1);
    if (power < MIN_POWER) return false;
    const rad = clamp(angleDeg, 2, 88) * Math.PI / 180;
    const dirx = Math.cos(rad);
    const diry = -Math.sin(rad);
    const pull = power * maxPull;
    const speed = MAX_SPEED * power;
    projectile = {
      x: anchor.x - dirx * pull,
      y: anchor.y - diry * pull,
      vx: dirx * speed,
      vy: diry * speed,
      r: 11,
      age: 0,
      rest: 0,
      trail: []
    };
    shotsLeft = Math.max(0, shotsLeft - 1);
    phase = "flying";
    charging = false;
    drag = null;
    acc = 0;
    updateHud();
    spawnSparks(anchor.x, anchor.y, 5, "#ffd166");
    shell.audio.sweep(240, 720, 0.16, "triangle", 0.025);
    shell.audio.noise(0.08, 0.012, 1200);
    shell.setStatus("PROYEKTIL TERBANG");
    return true;
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  function fs(px) {
    return px / scale;
  }

  function roundRectPath(x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawSky() {
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, "#04070f");
    sky.addColorStop(0.55, "#071320");
    sky.addColorStop(1, "#0a131a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, worldW, worldH);

    const glow = ctx.createRadialGradient(worldW * 0.68, groundY - 240, 8, worldW * 0.68, groundY - 240, 330);
    glow.addColorStop(0, "rgba(255,209,102,.11)");
    glow.addColorStop(0.45, "rgba(255,91,216,.05)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, worldW, groundY);

    for (const s of stars) {
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(visualTime * 0.9 + s.phase));
      ctx.globalAlpha = tw * 0.7;
      ctx.fillStyle = s.r > 1.4 ? "#ffd166" : "#9fdfe8";
      const size = s.r * 1.7;
      ctx.fillRect(s.x * worldW, s.y * (groundY - 70), size, size);
    }
    ctx.globalAlpha = 1;

    const cx = clamp(originX + levelWidth * 0.5, worldW * 0.5, worldW * 0.82);
    const cy = groundY - 330;
    ctx.save();
    ctx.strokeStyle = "rgba(255,209,102,.12)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(94,231,255,.08)";
    ctx.beginPath();
    ctx.arc(cx, cy, 108, 0.4, 2.2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#050b12";
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(0, groundY - 78);
    ctx.lineTo(worldW * 0.16, groundY - 126);
    ctx.lineTo(worldW * 0.3, groundY - 70);
    ctx.lineTo(worldW * 0.48, groundY - 148);
    ctx.lineTo(worldW * 0.66, groundY - 82);
    ctx.lineTo(worldW * 0.82, groundY - 118);
    ctx.lineTo(worldW, groundY - 66);
    ctx.lineTo(worldW, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(94,231,255,.12)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = "#03070c";
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(0, groundY - 34);
    ctx.lineTo(worldW * 0.22, groundY - 66);
    ctx.lineTo(worldW * 0.42, groundY - 28);
    ctx.lineTo(worldW * 0.6, groundY - 56);
    ctx.lineTo(worldW * 0.78, groundY - 24);
    ctx.lineTo(worldW, groundY - 44);
    ctx.lineTo(worldW, groundY);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround() {
    const g = ctx.createLinearGradient(0, groundY, 0, worldH);
    g.addColorStop(0, "#0b1a22");
    g.addColorStop(1, "#03070c");
    ctx.fillStyle = g;
    ctx.fillRect(0, groundY, worldW, worldH - groundY);

    ctx.save();
    ctx.strokeStyle = "rgba(94,231,255,.08)";
    ctx.lineWidth = 1;
    const mid = worldW * 0.5;
    for (let i = -14; i <= 14; i += 1) {
      ctx.beginPath();
      ctx.moveTo(mid + i * (worldW / 30), groundY);
      ctx.lineTo(mid + i * (worldW / 13), worldH);
      ctx.stroke();
    }
    for (let k = 1; k <= 4; k += 1) {
      const y = groundY + k * k * 9;
      if (y > worldH) break;
      ctx.globalAlpha = 0.8 - k * 0.15;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(worldW, y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = "rgba(255,209,102,.8)";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(worldW, groundY);
    ctx.stroke();
    ctx.restore();

    const shadow = ctx.createRadialGradient(originX + levelWidth / 2, groundY + 8, 4, originX + levelWidth / 2, groundY + 8, levelWidth * 0.75);
    shadow.addColorStop(0, "rgba(0,0,0,.45)");
    shadow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = shadow;
    ctx.fillRect(originX - 60, groundY - 6, levelWidth + 120, 44);
  }

  function drawBlock(b) {
    const x = b.x - b.hw;
    const y = b.y - b.hh;
    const w = b.w;
    const h = b.h;
    const r = Math.min(6, w * 0.22, h * 0.35);
    const frac = clamp(b.hp / b.maxHp, 0, 1);
    ctx.save();
    ctx.globalAlpha = 0.5 + frac * 0.5;

    roundRectPath(x, y, w, h, r);
    ctx.fillStyle = "#0a1620";
    ctx.fill();
    ctx.globalAlpha = 0.13 + (1 - frac) * 0.12;
    ctx.fillStyle = b.color;
    ctx.fill();

    ctx.globalAlpha = 0.55 + frac * 0.45;
    ctx.lineWidth = 2;
    ctx.strokeStyle = b.color;
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 11;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.globalAlpha = 0.26;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 1;
    if (b.mat === "kayu") {
      for (let i = 1; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + 4, y + (h * i) / 3);
        ctx.lineTo(x + w - 4, y + (h * i) / 3);
        ctx.stroke();
      }
    } else if (b.mat === "kaca") {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.22, y + h - 4);
      ctx.lineTo(x + w * 0.72, y + 4);
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.4, y + h - 4);
      ctx.lineTo(x + w * 0.9, y + 4);
      ctx.stroke();
    } else {
      for (let i = 0; i < 3; i += 1) {
        for (let j = 0; j < 2; j += 1) {
          ctx.beginPath();
          ctx.arc(x + w * (0.28 + i * 0.22), y + h * (0.3 + j * 0.36), 1.4, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    if (frac < 0.72) {
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = "#040b11";
      ctx.lineWidth = 1.4;
      const s = b.seed % 7;
      ctx.beginPath();
      ctx.moveTo(x + w * (0.25 + s * 0.03), y + 3);
      ctx.lineTo(x + w * 0.45, y + h * 0.38);
      ctx.lineTo(x + w * 0.34, y + h * 0.62);
      ctx.lineTo(x + w * 0.58, y + h - 3);
      ctx.stroke();
      if (frac < 0.4) {
        ctx.beginPath();
        ctx.moveTo(x + w * 0.7, y + 4);
        ctx.lineTo(x + w * 0.6, y + h * 0.4);
        ctx.lineTo(x + w * 0.78, y + h * 0.68);
        ctx.stroke();
      }
    }

    if (frac < 0.995) {
      const bw = Math.max(14, w * 0.72);
      const bx = b.x - bw / 2;
      const by = y - 6;
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "rgba(4,10,16,.8)";
      roundRectPath(bx, by, bw, 3.2, 1.6);
      ctx.fill();
      ctx.fillStyle = frac > 0.5 ? "#ffd166" : frac > 0.25 ? "#ff8c42" : "#ff5c6c";
      roundRectPath(bx, by, Math.max(1, bw * frac), 3.2, 1.6);
      ctx.fill();
    }

    if (b.flash > 0) {
      ctx.globalAlpha = b.flash * 0.55;
      ctx.fillStyle = "#fff8ea";
      roundRectPath(x, y, w, h, r);
      ctx.fill();
    }
    ctx.restore();
  }

  function targetPath(cx, cy, r, shape) {
    ctx.beginPath();
    if (shape === "circle") {
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    } else if (shape === "diamond") {
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
    } else if (shape === "hex") {
      for (let i = 0; i < 6; i += 1) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else {
      for (let i = 0; i < 3; i += 1) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
  }

  function drawTarget(t) {
    const pulse = 1 + Math.sin(visualTime * 3.2 + t.seed) * 0.04;
    const R = t.w / 2 * pulse;
    const frac = clamp(t.hp / t.maxHp, 0, 1);
    ctx.save();

    const glow = ctx.createRadialGradient(t.x, t.y, 2, t.x, t.y, R * 2.1);
    glow.addColorStop(0, rgba(t.color, 0.32));
    glow.addColorStop(0.5, rgba(t.color, 0.1));
    glow.addColorStop(1, rgba(t.color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(t.x, t.y, R * 2.1, 0, Math.PI * 2);
    ctx.fill();

    targetPath(t.x, t.y, R, t.shape);
    ctx.fillStyle = rgba(t.color, 0.14 + (1 - frac) * 0.08);
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = t.color;
    ctx.shadowColor = t.color;
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.shadowBlur = 0;

    targetPath(t.x, t.y, R * 0.58, t.shape);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = rgba(t.color, 0.7);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(t.x, t.y, Math.max(1.8, R * 0.12), 0, Math.PI * 2);
    ctx.fillStyle = "#fdf4ff";
    ctx.fill();

    if (frac < 0.75) {
      ctx.strokeStyle = "rgba(5,10,16,.72)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(t.x - R * 0.3, t.y - R * 0.8);
      ctx.lineTo(t.x + R * 0.05, t.y - R * 0.15);
      ctx.lineTo(t.x - R * 0.18, t.y + R * 0.35);
      ctx.stroke();
    }

    if (t.flash > 0) {
      targetPath(t.x, t.y, R, t.shape);
      ctx.fillStyle = `rgba(255,250,255,${t.flash * 0.65})`;
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSling() {
    const forkY = anchor.y;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.fillStyle = "rgba(6,13,20,.9)";
    roundRectPath(slingX - 30, groundY - 15, 60, 15, 6);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,209,102,.35)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.strokeStyle = "#241b12";
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(slingX, groundY - 6);
    ctx.lineTo(slingX, forkY + 48);
    ctx.lineTo(slingX - 18, forkY - 2);
    ctx.moveTo(slingX, forkY + 48);
    ctx.lineTo(slingX + 18, forkY - 2);
    ctx.stroke();

    ctx.strokeStyle = "#ffd166";
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2.2;
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(slingX, groundY - 8);
    ctx.lineTo(slingX, forkY + 48);
    ctx.lineTo(slingX - 18, forkY - 2);
    ctx.moveTo(slingX, forkY + 48);
    ctx.lineTo(slingX + 18, forkY - 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = "#ffd166";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(slingX - 18, forkY - 2, 3.2, 0, Math.PI * 2);
    ctx.arc(slingX + 18, forkY - 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBand() {
    if (state !== "playing" || phase !== "ready") return;
    const v = aimVector();
    const left = { x: slingX - 18, y: anchor.y - 2 };
    const right = { x: slingX + 18, y: anchor.y - 2 };
    const pouch = { x: v.x, y: v.y };
    const sag = aimPower < 0.03 ? 18 : 0;
    if (sag) {
      pouch.x = slingX;
      pouch.y = anchor.y + 24;
    }
    ctx.save();
    ctx.lineCap = "round";
    const col = aimPower > 0.85 ? "#ff8c42" : "#ff5bd8";
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 3.2;
    ctx.shadowColor = col;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.quadraticCurveTo((left.x + pouch.x) / 2, (left.y + pouch.y) / 2 + sag, pouch.x, pouch.y);
    ctx.moveTo(right.x, right.y);
    ctx.quadraticCurveTo((right.x + pouch.x) / 2, (right.y + pouch.y) / 2 + sag, pouch.x, pouch.y);
    ctx.stroke();

    ctx.fillStyle = "#1b1410";
    ctx.strokeStyle = "rgba(255,209,102,.7)";
    ctx.lineWidth = 1.4;
    ctx.shadowBlur = 0;
    roundRectPath(pouch.x - 7, pouch.y - 9, 14, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawOrb(x, y, r, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    g.addColorStop(0, "rgba(255,248,224,.85)");
    g.addColorStop(0.35, "rgba(255,209,102,.35)");
    g.addColorStop(1, "rgba(255,209,102,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#fff3cf";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.34, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawProjectile() {
    if (projectile) {
      for (let i = 0; i < projectile.trail.length; i += 1) {
        const p = projectile.trail[i];
        const a = (i / projectile.trail.length) * 0.35;
        ctx.globalAlpha = a;
        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(p.x, p.y, projectile.r * (0.25 + (i / projectile.trail.length) * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      drawOrb(projectile.x, projectile.y, projectile.r);
    } else if (state === "playing" && phase === "ready") {
      const v = aimVector();
      drawOrb(v.x, v.y, 10.5, aimPower < 0.03 ? 0.65 : 1);
    }
  }

  // Simulasi lintasan yang identik dengan fireShot + stepProjectile sehingga
  // titik-titik pratinjau benar-benar jatuh di jalur proyektil sesungguhnya.
  function simulatePreview(angleDeg, power) {
    const p = clamp(power, 0, 1);
    const rad = clamp(angleDeg, 4, 86) * Math.PI / 180;
    const dirx = Math.cos(rad);
    const diry = -Math.sin(rad);
    const pull = p * maxPull;
    const speed = MAX_SPEED * p;
    const r = 11;
    let x = anchor.x - dirx * pull;
    let y = anchor.y - diry * pull;
    let vx = dirx * speed;
    let vy = diry * speed;
    const points = [{ x, y, t: 0, bounce: false, impact: false }];
    let t = 0;
    let bounces = 0;
    let sampleAcc = 0;
    const SAMPLE_EVERY = 1 / 60;

    while (t < 3.2 && points.length < 76) {
      const currentSpeed = Math.hypot(vx, vy);
      const steps = clamp(Math.ceil((currentSpeed * FIXED) / 7), 1, 14);
      const h = FIXED / steps;
      for (let s = 0; s < steps; s += 1) {
        vy += G * h;
        x += vx * h;
        y += vy * h;

        if (x - r < 3) { x = 3 + r; vx = Math.abs(vx) * 0.5; }
        if (x + r > worldW - 3) { x = worldW - 3 - r; vx = -Math.abs(vx) * 0.5; }

        if (y + r > groundY) {
          y = groundY - r;
          if (vy > 90) {
            vy = -vy * 0.38;
            vx *= 0.78;
            bounces += 1;
            if (bounces >= 2) {
              points.push({ x, y, t: t + h, bounce: true, impact: true });
              return points;
            }
          } else {
            vy = 0;
            vx *= 1 - Math.min(0.9, 5 * h);
          }
        }

        for (const b of bodies) {
          if (!b.alive) continue;
          const cx = clamp(x, b.x - b.hw, b.x + b.hw);
          const cy = clamp(y, b.y - b.hh, b.y + b.hh);
          const dx = x - cx;
          const dy = y - cy;
          if (dx * dx + dy * dy <= r * r) {
            points.push({ x, y, t: t + h, bounce: bounces > 0, impact: true });
            return points;
          }
        }
        t += h;
      }
      sampleAcc += FIXED;
      if (sampleAcc >= SAMPLE_EVERY - 1e-6) {
        sampleAcc = 0;
        const resting = Math.hypot(vx, vy) < 45 && Math.abs(y - (groundY - r)) < 2;
        points.push({ x, y, t, bounce: bounces > 0, impact: resting });
        if (resting) break;
      }
    }
    return points;
  }

  function drawAim() {
    if (state !== "playing" || phase !== "ready") return;
    const points = simulatePreview(aimAngle, aimPower);
    ctx.save();
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      const fade = clamp(1 - i / Math.max(26, points.length * 1.15), 0.1, 1);
      ctx.globalAlpha = p.bounce ? 0.36 * fade : 0.74 * fade;
      ctx.fillStyle = p.bounce ? "#ff9be6" : i < 2 ? "#fff6d8" : "#ffd166";
      const rr = clamp((p.bounce ? 3.2 : 4.2) - i * 0.05, 1.3, 4.2);
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    const lastPoint = points[points.length - 1];
    if (lastPoint && lastPoint.impact) {
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(lastPoint.x, lastPoint.y, 7.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lastPoint.x - 3.5, lastPoint.y);
      ctx.lineTo(lastPoint.x + 3.5, lastPoint.y);
      ctx.moveTo(lastPoint.x, lastPoint.y - 3.5);
      ctx.lineTo(lastPoint.x, lastPoint.y + 3.5);
      ctx.stroke();
    }
    ctx.restore();
    drawPowerBar();
  }

  function drawPowerBar() {
    const w = 108 / scale;
    const h = 7 / scale;
    const x = clamp(slingX - w / 2, 8, worldW - w - 8);
    const y = anchor.y - 86 / scale;
    ctx.save();
    ctx.fillStyle = "rgba(5,12,18,.72)";
    roundRectPath(x - 5 / scale, y - 18 / scale, w + 10 / scale, h + 30 / scale, 7 / scale);
    ctx.fill();

    ctx.font = `700 ${fs(8)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(160,196,204,.8)";
    ctx.fillText("KEKUATAN", x, y - 6 / scale);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffd166";
    ctx.fillText(`${Math.round(aimPower * 100)}%`, x + w, y - 6 / scale);

    ctx.fillStyle = "rgba(94,231,255,.12)";
    roundRectPath(x, y, w, h, h / 2);
    ctx.fill();
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, "#ffd166");
    grad.addColorStop(0.6, "#ff8c42");
    grad.addColorStop(1, "#ff5c6c");
    ctx.fillStyle = grad;
    roundRectPath(x, y, Math.max(h, w * aimPower), h, h / 2);
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(123,166,173,.75)";
    ctx.font = `700 ${fs(7.5)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(`SUDUT ${Math.round(aimAngle)}°`, x, y + h + 10 / scale);
    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const s = p.size;
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }

  function drawFloats() {
    for (const f of floats) {
      const alpha = clamp(f.life / f.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = f.color;
      ctx.font = `900 ${fs(f.size)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 10;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake > 0 && !reducedMotion.matches) {
      ctx.translate(rand(-1, 1) * shake * 7, rand(-1, 1) * shake * 5);
    }
    ctx.scale(scale, scale);
    drawSky();
    drawGround();

    const sorted = bodies.filter((b) => b.alive).sort((a, b) => (b.y + b.hh) - (a.y + a.hh));
    for (const b of sorted) {
      if (b.kind === "block") drawBlock(b);
      else drawTarget(b);
    }

    drawSling();
    drawBand();
    drawProjectile();
    drawAim();
    drawParticles();
    drawFloats();

    if (flash > 0) {
      ctx.fillStyle = `rgba(255,240,200,${flash * 0.16})`;
      ctx.fillRect(0, 0, worldW, worldH);
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  function pointerWorld(event) {
    const rect = shell.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / scale,
      y: (event.clientY - rect.top) / scale
    };
  }

  function applyPull(dx, dy) {
    dx = Math.min(0, dx);
    dx = clamp(dx, 10 - anchor.x, 0);
    const maxDown = groundY - 20 - anchor.y;
    dy = clamp(dy, -maxPull, Math.min(maxPull, maxDown));
    let len = Math.hypot(dx, dy);
    if (len > maxPull) {
      dx = (dx / len) * maxPull;
      dy = (dy / len) * maxPull;
      len = maxPull;
    }
    if (len < 0.5) return;
    const elev = Math.atan2(dy, -dx) * 180 / Math.PI;
    aimAngle = clamp(elev, 4, 86);
    aimPower = clamp(len / maxPull, 0, 1);
  }

  shell.canvas.addEventListener("pointerdown", (event) => {
    if (state !== "playing" || phase !== "ready") return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const p = pointerWorld(event);
    const v = aimVector();
    const nearSling = Math.hypot(p.x - anchor.x, p.y - anchor.y) < maxPull * 2.1;
    const nearOrb = Math.hypot(p.x - v.x, p.y - v.y) < 60;
    if (!nearSling && !nearOrb) return;
    drag = { id: event.pointerId };
    applyPull(p.x - anchor.x, p.y - anchor.y);
    try { shell.canvas.setPointerCapture(event.pointerId); } catch { /* opsional */ }
    event.preventDefault();
  });

  shell.canvas.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (state !== "playing" || phase !== "ready") return;
    const p = pointerWorld(event);
    applyPull(p.x - anchor.x, p.y - anchor.y);
    event.preventDefault();
  });

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    if (state === "playing" && phase === "ready" && aimPower >= MIN_POWER) {
      fireShot(aimAngle, aimPower);
    }
  }

  shell.canvas.addEventListener("pointerup", endDrag);
  shell.canvas.addEventListener("pointercancel", (event) => {
    if (drag && event.pointerId === drag.id) drag = null;
  });

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;

    if (event.code === "KeyR" && state === "playing") {
      event.preventDefault();
      restartLevel();
      return;
    }
    if (state !== "playing" || phase !== "ready") return;

    if (event.code === "ArrowLeft") {
      event.preventDefault();
      aimAngle = clamp(aimAngle + (event.repeat ? 1.4 : 2.6), 4, 86);
    } else if (event.code === "ArrowRight") {
      event.preventDefault();
      aimAngle = clamp(aimAngle - (event.repeat ? 1.4 : 2.6), 4, 86);
    } else if (event.code === "ArrowUp") {
      event.preventDefault();
      aimPower = clamp(aimPower + (event.repeat ? 0.025 : 0.05), 0, 1);
    } else if (event.code === "ArrowDown") {
      event.preventDefault();
      aimPower = clamp(aimPower - (event.repeat ? 0.025 : 0.05), 0, 1);
    } else if (event.code === "Space" && !event.repeat) {
      event.preventDefault();
      charging = true;
      aimPower = Math.max(aimPower, MIN_POWER);
    }
  }, { passive: false });

  window.addEventListener("keyup", (event) => {
    if (event.code !== "Space" || !charging) return;
    charging = false;
    if (state === "playing" && phase === "ready") {
      fireShot(aimAngle, aimPower);
    }
  });

  // ---------------------------------------------------------------------------
  // Resize, loop, init
  // ---------------------------------------------------------------------------

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      if (state === "playing" || state === "paused") {
        const keepShots = shotsLeft;
        const keepScore = score;
        loadLevel(level, { score: keepScore, shots: keepShots });
      } else if (state === "menu") {
        loadLevel(1, { score: 0 });
      } else {
        layoutWorld();
        originX = computeOriginX(levelWidth);
      }
    });
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (state !== "paused") visualTime += dt;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  const dbg = () => ({
    state,
    phase,
    level,
    levelName: LEVELS[level - 1].name,
    score,
    best,
    bestLevel,
    shotsLeft,
    targetsLeft: targetsLeft(),
    blocksLeft: blocksLeft(),
    bodies: bodies.filter((b) => b.alive).length,
    awake: bodies.filter((b) => b.alive && !b.sleeping).length,
    projectile: projectile ? {
      x: Math.round(projectile.x),
      y: Math.round(projectile.y),
      vx: Math.round(projectile.vx),
      vy: Math.round(projectile.vy)
    } : null,
    aimAngle: Math.round(aimAngle * 10) / 10,
    aimPower: Math.round(aimPower * 100) / 100,
    worldW,
    worldH: Math.round(worldH),
    groundY: Math.round(groundY),
    originX: Math.round(originX),
    scale,
    maxPull,
    anchor: { x: Math.round(anchor.x), y: Math.round(anchor.y) },
    aim: { x: Math.round(aimVector().x), y: Math.round(aimVector().y) }
  });

  dbg.bodies = () => bodies.filter((b) => b.alive).map((b) => ({
    kind: b.kind,
    mat: b.mat,
    shape: b.shape,
    x: Math.round(b.x * 10) / 10,
    y: Math.round(b.y * 10) / 10,
    hp: Math.round(b.hp * 10) / 10,
    sleeping: b.sleeping
  }));

  dbg.completeLevel = () => {
    if (state !== "playing") return false;
    for (const b of bodies) {
      if (b.alive && b.kind === "target") destroyBody(b);
    }
    clearDelay = 0.3;
    phase = "ready";
    return true;
  };

  dbg.fail = () => {
    if (state !== "playing") return false;
    shotsLeft = 0;
    projectile = null;
    phase = "ready";
    gameOver();
    return true;
  };

  dbg.skipToLevel = (n) => {
    if (state !== "playing" && state !== "paused" && state !== "menu") return false;
    scoreAtLevelStart = score;
    loadLevel(n, { score });
    state = "playing";
    retryBtn.hidden = true;
    bannerEl.classList.remove("show");
    shell.hideOverlay();
    last = performance.now();
    acc = 0;
    return true;
  };

  dbg.fire = (angle, power) => fireShot(angle ?? aimAngle, power ?? aimPower);
  dbg.preview = (angle, power) => simulatePreview(angle ?? aimAngle, power ?? aimPower);
  dbg.aim = () => ({ angle: aimAngle, power: aimPower, anchor: { x: anchor.x, y: anchor.y }, maxPull });

  // Menjalankan urutan tembakan secara sinkron (untuk menguji keterpecahan level).
  dbg.simulate = (shots) => {
    if (state !== "playing") return null;
    const results = [];
    for (const shot of shots) {
      if (state !== "playing" || phase !== "ready") break;
      if (!fireShot(shot[0], shot[1])) break;
      let t = 0;
      let guard = 0;
      while (t < 14 && state === "playing" && phase === "flying" && guard < 2400) {
        stepPhysics(FIXED);
        t += FIXED;
        guard += 1;
      }
      let settleGuard = 0;
      while (t < 16 && state === "playing" && phase === "ready" && targetsLeft() > 0 && !allSleeping() && settleGuard < 480) {
        stepPhysics(FIXED);
        t += FIXED;
        settleGuard += 1;
      }
      results.push({
        angle: shot[0],
        power: shot[1],
        targetsLeft: targetsLeft(),
        blocksLeft: blocksLeft(),
        score,
        phase,
        t: Math.round(t * 100) / 100
      });
      if (targetsLeft() === 0) break;
    }
    return {
      results,
      targetsLeft: targetsLeft(),
      blocksLeft: blocksLeft(),
      shotsLeft,
      score,
      phase,
      cleared: targetsLeft() === 0
    };
  };

  dbg.settle = () => {
    for (const b of bodies) {
      if (!b.alive) continue;
      b.sleeping = true;
      b.vx = 0;
      b.vy = 0;
    }
    projectile = null;
    phase = "ready";
  };

  window.__slingshotDebug = dbg;

  function init() {
    resize();
    state = "menu";
    loadLevel(1, { score: 0 });
    shell.showOverlay({
      mode: "start",
      eyebrow: "KATAPEL / 27",
      title: "SLINGSHOT NEON",
      text: "Tarik proyektil ke belakang, bidik titik lintasan, lalu lepas. Robohkan struktur balok dan hancurkan semua target dengan peluru terbatas di enam level.",
      button: "MULAI",
      onClick: newRun
    });
    shell.setStatus("SIAP");
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  init();
})();
