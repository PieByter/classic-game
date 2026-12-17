(() => {
  "use strict";

  const { clamp, lerp, num, storeSet } = Arcade;

  const TARGET = 7;
  const DIFFS = {
    easy: { label: "SANTAI", key: "winsEasy", speed: 0.62, err: 34, react: 0.24 },
    medium: { label: "SEDANG", key: "winsMedium", speed: 0.87, err: 15, react: 0.12 },
    hard: { label: "SULIT", key: "winsHard", speed: 1.1, err: 5, react: 0.04 }
  };
  const DIFF_ORDER = ["easy", "medium", "hard"];
  const STORE_PREFIX = "classicGame.airHockeyNeon.";

  let shell;
  let ctx;
  let W = 900;
  let H = 700;

  let state = "menu";
  let phase = "countdown";
  let phaseT = 0;
  let mode = "1p";
  let menuMode = "1p";
  let difficulty = "medium";
  let menuDiff = "medium";

  let geom = { tx: 0, ty: 0, tw: 360, th: 545, cx: 180, cy: 272, puckR: 13, malletR: 22, goalHalf: 68 };
  let scores = [0, 0];
  let winner = null;
  let lastScorer = null;
  let goalFlash = 0;
  let goalFlashSide = 0;
  let shake = 0;
  let elapsed = 0;
  let last = performance.now();
  let idleT = 0;
  let lastHitSound = 0;
  let trail = [];
  let particles = [];

  const puck = { x: 180, y: 272, vx: 0, vy: 0 };
  const mallets = [
    { x: 180, y: 450, vx: 0, vy: 0 },
    { x: 180, y: 100, vx: 0, vy: 0 }
  ];
  const targets = [{ x: 180, y: 450 }, { x: 180, y: 100 }];
  const aiTarget = { x: 180, y: 100 };
  let aiTimer = 0;
  const pointers = new Map();
  const keys = new Set();

  let menuEl;
  let recordEl;
  let nextBtn;
  let modeBtns = [];
  let diffBtns = [];
  let diffsWrap;

  shell = Arcade.createShell({
    game: "airHockeyNeon",
    brand: "AIR HOCKEY<span>NEON</span>",
    title: "AIR HOCKEY NEON",
    footer: "AIR HOCKEY NEON · MEJA / 31",
    accent: "#5ee7ff",
    status: "SIAP",
    hint: "<kbd>WASD</kbd>/panah menggerakkan mallet atau seret dengan mouse/sentuh · 2 pemain: P1 <kbd>WASD</kbd>, P2 panah · <kbd>P</kbd> pause",
    stats: [
      { key: "score", label: "SKOR", value: "0 - 0" },
      { key: "mode", label: "MODE", value: "1P", className: "accent-cyan" },
      { key: "target", label: "TARGET", value: String(TARGET), className: "accent-mint" },
      { key: "wins", label: "MENANG", value: "0" }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  ctx = shell.canvas.getContext("2d");

  // ---------------------------------------------------------------------------
  // Menu overlay
  // ---------------------------------------------------------------------------

  const panel = shell.overlay.querySelector(".arcade-panel");
  panel.classList.add("ah-panel");
  menuEl = document.createElement("div");
  menuEl.className = "ah-menu";
  menuEl.innerHTML = `
    <p class="ah-label">MODE PERMAINAN</p>
    <div class="ah-modes">
      <button type="button" class="ah-choice" data-mode="1p"><b>1 PEMAIN</b><span>vs AI</span></button>
      <button type="button" class="ah-choice" data-mode="2p"><b>2 PEMAIN</b><span>satu perangkat</span></button>
    </div>
    <p class="ah-label">KESULITAN AI</p>
    <div class="ah-diffs">
      <button type="button" class="ah-choice" data-diff="easy"><b>SANTAI</b><span>AI lambat</span></button>
      <button type="button" class="ah-choice" data-diff="medium"><b>SEDANG</b><span>seimbang</span></button>
      <button type="button" class="ah-choice" data-diff="hard"><b>SULIT</b><span>AI agresif</span></button>
    </div>
    <div class="ah-record"></div>
  `;
  panel.insertBefore(menuEl, shell.startBtn);
  nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "ah-overlay-btn";
  nextBtn.textContent = "PILIH MODE";
  nextBtn.hidden = true;
  shell.startBtn.insertAdjacentElement("afterend", nextBtn);
  nextBtn.addEventListener("click", showMenu);

  modeBtns = [...menuEl.querySelectorAll("[data-mode]")];
  diffBtns = [...menuEl.querySelectorAll("[data-diff]")];
  diffsWrap = menuEl.querySelector(".ah-diffs");
  recordEl = menuEl.querySelector(".ah-record");
  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      menuMode = btn.dataset.mode;
      mode = menuMode;
      refreshMenu();
      shell.audio.tone(menuMode === "1p" ? 520 : 620, 0.05, "triangle", 0.018);
    });
  });
  diffBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      menuDiff = btn.dataset.diff;
      refreshMenu();
      shell.audio.tone(menuDiff === "easy" ? 460 : menuDiff === "medium" ? 540 : 620, 0.05, "triangle", 0.018);
    });
  });

  // ---------------------------------------------------------------------------
  // Penyimpanan
  // ---------------------------------------------------------------------------

  function readWins(key) {
    return num(STORE_PREFIX + key, 0);
  }

  function winsSummary() {
    const easy = readWins("winsEasy");
    const medium = readWins("winsMedium");
    const hard = readWins("winsHard");
    const p1 = readWins("wins2p1");
    const p2 = readWins("wins2p2");
    return {
      winsEasy: easy,
      winsMedium: medium,
      winsHard: hard,
      p1,
      p2
    };
  }

  function refreshMenu() {
    modeBtns.forEach((btn) => btn.classList.toggle("active", btn.dataset.mode === menuMode));
    diffBtns.forEach((btn) => btn.classList.toggle("active", btn.dataset.diff === menuDiff));
    diffsWrap.dataset.disabled = String(menuMode === "2p");
    const summary = winsSummary();
    recordEl.innerHTML = menuMode === "1p"
      ? `KEMENANGAN VS AI · SANTAI <b>${summary.easy}</b> · SEDANG <b>${summary.medium}</b> · SULIT <b>${summary.hard}</b>`
      : `KEMENANGAN 2 PEMAIN · P1 <b>${summary.p1}</b> · P2 <b>${summary.p2}</b>`;
    shell.setStat("score", "0 - 0");
    shell.setStat("mode", menuMode === "1p" ? "1P" : "2P");
    shell.setStat("target", String(TARGET));
    shell.setStat("wins", menuMode === "1p" ? String(summary[DIFFS[menuDiff].key]) : `${summary.p1} - ${summary.p2}`);
    if (state === "menu") {
      shell.startBtn.textContent = menuMode === "1p" ? `MAIN · 1P ${DIFFS[menuDiff].label}` : "MAIN · 2 PEMAIN";
    }
  }

  // ---------------------------------------------------------------------------
  // Geometri
  // ---------------------------------------------------------------------------

  function maxSpeed() {
    return geom.tw * 2.5;
  }

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      const tw = Math.max(220, Math.min(W - 20, (H - 20) * 0.66, 520));
      const th = tw / 0.66;
      const tx = (W - tw) / 2;
      const ty = (H - th) / 2;
      const old = geom;
      const next = {
        tx,
        ty,
        tw,
        th,
        cx: tw / 2,
        cy: th / 2,
        puckR: tw * 0.036,
        malletR: tw * 0.062,
        goalHalf: tw * 0.19
      };
      const hadOld = old && old.tw && state !== "menu";
      geom = next;
      if (hadOld) {
        const kx = tw / old.tw;
        const ky = th / old.th;
        for (let i = 0; i < 2; i += 1) {
          mallets[i].x *= kx;
          mallets[i].y *= ky;
          targets[i].x *= kx;
          targets[i].y *= ky;
          clampMallet(mallets[i], i);
        }
        puck.x *= kx;
        puck.y *= ky;
        puck.vx *= kx;
        puck.vy *= ky;
        trail = [];
      } else {
        homePositions();
      }
    });
  }

  function clampMallet(m, index) {
    const r = geom.malletR;
    m.x = clamp(m.x, r, geom.tw - r);
    if (index === 0) m.y = clamp(m.y, geom.cy + r, geom.th - r);
    else m.y = clamp(m.y, r, geom.cy - r);
  }

  function homePositions() {
    mallets[0].x = geom.cx;
    mallets[0].y = geom.th * 0.82;
    mallets[1].x = geom.cx;
    mallets[1].y = geom.th * 0.18;
    for (let i = 0; i < 2; i += 1) {
      mallets[i].vx = 0;
      mallets[i].vy = 0;
      clampMallet(mallets[i], i);
      targets[i].x = mallets[i].x;
      targets[i].y = mallets[i].y;
    }
    aiTarget.x = mallets[1].x;
    aiTarget.y = mallets[1].y;
    puck.x = geom.cx;
    puck.y = geom.cy;
    puck.vx = 0;
    puck.vy = 0;
    trail = [];
    idleT = 0;
  }

  // ---------------------------------------------------------------------------
  // Efek
  // ---------------------------------------------------------------------------

  function burst(x, y, color, count, power = 1) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (geom.tw * 0.2 + Math.random() * geom.tw * 0.85) * power;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.3 + Math.random() * 0.4,
        max: 0.7,
        size: 1.5 + Math.random() * 3,
        color
      });
    }
  }

  function hitSound(strength = 1) {
    const now = performance.now();
    if (now - lastHitSound < 55) return;
    lastHitSound = now;
    shell.audio.tone(300 + Math.random() * 260 + strength * 80, 0.04, "triangle", 0.016 + Math.min(0.02, strength * 0.01));
  }

  function wallSound() {
    const now = performance.now();
    if (now - lastHitSound < 70) return;
    lastHitSound = now;
    shell.audio.tone(210, 0.04, "sine", 0.014);
  }

  // ---------------------------------------------------------------------------
  // Update HUD
  // ---------------------------------------------------------------------------

  function updateHud() {
    const summary = winsSummary();
    shell.setStat("score", `${scores[0]} - ${scores[1]}`);
    shell.setStat("mode", mode === "1p" ? "1P" : "2P");
    shell.setStat("target", String(TARGET));
    if (mode === "1p") {
      shell.setStat("wins", String(summary[DIFFS[difficulty].key]));
    } else {
      shell.setStat("wins", `${summary.p1} - ${summary.p2}`);
    }
  }

  // ---------------------------------------------------------------------------
  // Alur permainan
  // ---------------------------------------------------------------------------

  function startMatch(nextMode = menuMode, nextDiff = menuDiff) {
    shell.audio.ensure();
    mode = nextMode === "2p" ? "2p" : "1p";
    difficulty = DIFFS[nextDiff] ? nextDiff : "medium";
    menuMode = mode;
    menuDiff = difficulty;
    scores = [0, 0];
    winner = null;
    lastScorer = null;
    goalFlash = 0;
    shake = 0;
    particles = [];
    pointers.clear();
    keys.clear();
    homePositions();
    aiTimer = 0;
    state = "playing";
    phase = "countdown";
    phaseT = 1.35;
    menuEl.hidden = true;
    nextBtn.hidden = true;
    updateHud();
    shell.hideOverlay();
    shell.setStatus("SIAP");
    shell.audio.sweep(360, 720, 0.22, "triangle", 0.025);
    shell.toast(mode === "1p" ? `1 PEMAIN · AI ${DIFFS[difficulty].label}` : "2 PEMAIN · SIAP!", 1400);
    last = performance.now();
  }

  function showMenu() {
    state = "menu";
    phase = "countdown";
    phaseT = 0;
    winner = null;
    lastScorer = null;
    scores = [0, 0];
    mode = menuMode;
    pointers.clear();
    keys.clear();
    particles = [];
    homePositions();
    menuEl.hidden = false;
    nextBtn.hidden = true;
    refreshMenu();
    shell.showOverlay({
      mode: "start",
      eyebrow: "MEJA / 31",
      title: "AIR HOCKEY NEON",
      text: "Kalahkan AI pada tiga tingkat kesulitan atau tantang teman dalam mode dua pemain. Masukkan puck ke gawang lawan; pemain pertama yang mencetak 7 gol menang.",
      button: menuMode === "1p" ? `MAIN · 1P ${DIFFS[menuDiff].label}` : "MAIN · 2 PEMAIN",
      onClick: () => startMatch(menuMode, menuDiff)
    });
    shell.setStatus("SIAP");
  }

  function beginCountdown() {
    phase = "countdown";
    phaseT = 1.35;
    puck.x = geom.cx;
    puck.y = geom.cy;
    puck.vx = 0;
    puck.vy = 0;
    trail = [];
    idleT = 0;
    homePositions();
    shell.setStatus("SIAP");
  }

  function startPlay() {
    phase = "play";
    const dir = lastScorer === 0 ? -1 : lastScorer === 1 ? 1 : (Math.random() < 0.5 ? -1 : 1);
    const speed = geom.tw * 0.6;
    puck.vx = (Math.random() - 0.5) * speed * 0.7;
    puck.vy = dir * speed;
    shell.setStatus("BERTANDING");
    shell.audio.tone(520, 0.07, "triangle", 0.02);
  }

  function scoreGoal(side) {
    if (state !== "playing" || phase !== "play") return;
    scores[side] += 1;
    lastScorer = side;
    goalFlash = 1;
    goalFlashSide = side;
    shake = 8;
    phase = "goal";
    phaseT = 0.95;
    const gy = side === 0 ? 0 : geom.th;
    burst(geom.cx, gy, side === 0 ? "#5ee7ff" : "#ff5bd8", 34, 1.1);
    burst(puck.x, puck.y, "#ffd166", 18, 0.9);
    if (scores[side] >= TARGET) winner = side;
    shell.audio.sweep(side === 0 ? 520 : 420, side === 0 ? 1400 : 260, 0.35, "sawtooth", 0.035);
    shell.audio.noise(0.25, 0.035, 900);
    updateHud();
    shell.setStatus(side === 0 ? "GOL PEM1" : mode === "1p" ? "GOL AI" : "GOL PEM2");
  }

  function finishMatch() {
    clearInputs();
    state = "over";
    const summary = winsSummary();
    if (mode === "1p") {
      if (winner === 0) storeSet(STORE_PREFIX + DIFFS[difficulty].key, readWins(DIFFS[difficulty].key) + 1);
    } else if (winner === 0) {
      storeSet(STORE_PREFIX + "wins2p1", readWins("wins2p1") + 1);
    } else {
      storeSet(STORE_PREFIX + "wins2p2", readWins("wins2p2") + 1);
    }
    updateHud();
    refreshMenu();
    const fresh = winsSummary();
    nextBtn.hidden = false;
    menuEl.hidden = true;
    shell.setStatus(winner === 0 ? "PEM1 MENANG" : mode === "1p" ? "AI MENANG" : "PEM2 MENANG");
    const title = winner === 0
      ? (mode === "1p" ? "KAMU MENANG!" : "PEMAIN 1 MENANG!")
      : (mode === "1p" ? "AI MENANG!" : "PEMAIN 2 MENANG!");
    const recordText = mode === "1p"
      ? `Total kemenangan vs AI (${DIFFS[difficulty].label}): ${readWins(DIFFS[difficulty].key)}.`
      : `Total kemenangan 2P: P1 ${fresh.p1} · P2 ${fresh.p2}.`;
    if (winner === 0) shell.audio.sweep(520, 1500, 0.5, "triangle", 0.04);
    else shell.audio.sweep(360, 120, 0.5, "sawtooth", 0.035);
    shell.showOverlay({
      mode: "over",
      eyebrow: "PERTANDINGAN SELESAI",
      title,
      text: `Skor akhir ${scores[0]} - ${scores[1]}. ${recordText}`,
      button: "MAIN LAGI",
      onClick: () => startMatch(mode, difficulty)
    });
  }

  function clearInputs() {
    pointers.clear();
    keys.clear();
    targets[0].x = mallets[0].x;
    targets[0].y = mallets[0].y;
    targets[1].x = mallets[1].x;
    targets[1].y = mallets[1].y;
  }

  // ---------------------------------------------------------------------------
  // Gerak mallet
  // ---------------------------------------------------------------------------

  function moveMalletToward(m, index, tx, ty, maxStep, dt) {
    const ox = m.x;
    const oy = m.y;
    const dx = tx - ox;
    const dy = ty - oy;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.01) {
      const step = Math.min(dist, maxStep);
      m.x += (dx / dist) * step;
      m.y += (dy / dist) * step;
    }
    clampMallet(m, index);
    m.vx = dt > 0 ? (m.x - ox) / dt : 0;
    m.vy = dt > 0 ? (m.y - oy) / dt : 0;
  }

  function playerHasPointer(index) {
    for (const value of pointers.values()) {
      if (value === index) return true;
    }
    return false;
  }

  function updatePlayerMallet(index, dt) {
    const m = mallets[index];
    let dirX = 0;
    let dirY = 0;
    if (index === 0) {
      if (keys.has("KeyA")) dirX -= 1;
      if (keys.has("KeyD")) dirX += 1;
      if (keys.has("KeyW")) dirY -= 1;
      if (keys.has("KeyS")) dirY += 1;
      if (mode === "1p") {
        if (keys.has("ArrowLeft")) dirX -= 1;
        if (keys.has("ArrowRight")) dirX += 1;
        if (keys.has("ArrowUp")) dirY -= 1;
        if (keys.has("ArrowDown")) dirY += 1;
      }
    } else if (keys.has("ArrowLeft")) dirX -= 1;
    if (index === 1) {
      if (keys.has("ArrowRight")) dirX += 1;
      if (keys.has("ArrowUp")) dirY -= 1;
      if (keys.has("ArrowDown")) dirY += 1;
    }
    const speed = maxSpeed();
    if (dirX !== 0 || dirY !== 0) {
      const len = Math.hypot(dirX, dirY) || 1;
      const ox = m.x;
      const oy = m.y;
      const step = speed * 0.9 * dt;
      m.x += (dirX / len) * step;
      m.y += (dirY / len) * step;
      clampMallet(m, index);
      m.vx = dt > 0 ? (m.x - ox) / dt : 0;
      m.vy = dt > 0 ? (m.y - oy) / dt : 0;
      return;
    }
    if (playerHasPointer(index)) {
      moveMalletToward(m, index, targets[index].x, targets[index].y, speed * dt, dt);
    } else {
      m.vx = 0;
      m.vy = 0;
    }
  }

  function updateAI(dt) {
    const cfg = DIFFS[difficulty];
    const m = mallets[1];
    const r = geom.malletR;
    const pr = geom.puckR;
    aiTimer -= dt;
    if (aiTimer <= 0) {
      aiTimer = cfg.react + 0.02;
      let tx = geom.cx + (puck.x - geom.cx) * 0.45;
      let ty = geom.th * 0.2;
      const puckInAiHalf = puck.y < geom.cy + pr;
      const approaching = puck.vy < -geom.tw * 0.04 && puck.y < geom.th * 0.74;
      if (puckInAiHalf) {
        const dx = puck.x - geom.cx;
        const dy = puck.y - geom.th;
        const len = Math.hypot(dx, dy) || 1;
        const off = (r + pr) * 0.78;
        tx = puck.x - (dx / len) * off;
        ty = puck.y - (dy / len) * off;
      } else if (approaching) {
        const targetY = clamp(geom.th * 0.17, r, geom.cy - r);
        const t = Math.max(0, (targetY - puck.y) / (puck.vy || -1));
        let px = puck.x + puck.vx * t;
        px = ((px % geom.tw) + geom.tw) % geom.tw;
        if (px > geom.tw - pr) px = 2 * (geom.tw - pr) - px;
        if (px < pr) px = 2 * pr - px;
        tx = px;
        ty = targetY;
      }
      const err = cfg.err * geom.tw / 420;
      aiTarget.x = clamp(tx + (Math.random() - 0.5) * err * 2, r, geom.tw - r);
      aiTarget.y = clamp(ty + (Math.random() - 0.5) * err * 1.4, r, geom.cy - r);
    }
    moveMalletToward(m, 1, aiTarget.x, aiTarget.y, maxSpeed() * cfg.speed * dt, dt);
  }

  // ---------------------------------------------------------------------------
  // Fisika puck
  // ---------------------------------------------------------------------------

  function collidePuckMallet(m, index) {
    const dx = puck.x - m.x;
    const dy = puck.y - m.y;
    const minD = geom.puckR + geom.malletR;
    const d2 = dx * dx + dy * dy;
    if (d2 >= minD * minD) return;
    const d = Math.sqrt(d2) || 0.001;
    const nx = dx / d;
    const ny = dy / d;
    puck.x = m.x + nx * minD;
    puck.y = m.y + ny * minD;
    const rvx = puck.vx - m.vx;
    const rvy = puck.vy - m.vy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      const j = -(1 + 1.0) * vn;
      puck.vx += nx * j;
      puck.vy += ny * j;
    }
    const malletSpeed = Math.hypot(m.vx, m.vy);
    let speed = Math.hypot(puck.vx, puck.vy);
    const minKick = malletSpeed * 0.6 + geom.tw * 0.16;
    if (speed < minKick) {
      const boost = minKick - speed;
      puck.vx += nx * boost;
      puck.vy += ny * boost;
      speed = minKick;
    }
    const maxP = geom.tw * 3;
    if (speed > maxP) {
      puck.vx *= maxP / speed;
      puck.vy *= maxP / speed;
    }
    burst(m.x + nx * geom.malletR, m.y + ny * geom.malletR, index === 0 ? "#5ee7ff" : "#ff5bd8", 4, 0.35);
    hitSound(Math.min(1.6, malletSpeed / Math.max(1, maxSpeed()) + 0.3));
  }

  function stepPuck(dt) {
    const substeps = Math.max(2, Math.ceil(dt / 0.004));
    const h = dt / substeps;
    const r = geom.puckR;
    const mouthHalf = geom.goalHalf - r * 0.15;
    for (let s = 0; s < substeps; s += 1) {
      puck.x += puck.vx * h;
      puck.y += puck.vy * h;
      const damp = Math.exp(-h * 0.45);
      puck.vx *= damp;
      puck.vy *= damp;

      for (let i = 0; i < 2; i += 1) collidePuckMallet(mallets[i], i);

      // Dinding kiri & kanan
      if (puck.x < r) {
        puck.x = r;
        puck.vx = Math.abs(puck.vx) * 0.9;
        wallSound();
      } else if (puck.x > geom.tw - r) {
        puck.x = geom.tw - r;
        puck.vx = -Math.abs(puck.vx) * 0.9;
        wallSound();
      }

      const inMouth = Math.abs(puck.x - geom.cx) < mouthHalf;
      // Gawang atas (pemain 1 mencetak gol)
      if (puck.y < r) {
        if (inMouth) {
          if (puck.y < -r * 0.9) {
            scoreGoal(0);
            return true;
          }
        } else {
          puck.y = r;
          puck.vy = Math.abs(puck.vy) * 0.9;
          wallSound();
        }
      }
      // Gawang bawah (AI / pemain 2 mencetak gol)
      if (puck.y > geom.th - r) {
        if (inMouth) {
          if (puck.y > geom.th + r * 0.9) {
            scoreGoal(1);
            return true;
          }
        } else {
          puck.y = geom.th - r;
          puck.vy = -Math.abs(puck.vy) * 0.9;
          wallSound();
        }
      }
    }
    // Batas aman
    puck.x = clamp(puck.x, r, geom.tw - r);
    if (Math.abs(puck.x - geom.cx) >= mouthHalf) {
      puck.y = clamp(puck.y, r, geom.th - r);
    } else {
      puck.y = clamp(puck.y, -r * 1.4, geom.th + r * 1.4);
    }
    // Dorongan bila puck diam terlalu lama
    const speed = Math.hypot(puck.vx, puck.vy);
    if (speed < geom.tw * 0.04) {
      idleT += dt;
      if (idleT > 2.6) {
        idleT = 0;
        const angle = (Math.random() - 0.5) * 1.2;
        const s2 = geom.tw * 0.42;
        puck.vx = Math.sin(angle) * s2;
        puck.vy = (puck.y < geom.cy ? -1 : 1) * Math.cos(angle) * s2;
        shell.audio.tone(360, 0.05, "triangle", 0.016);
      }
    } else {
      idleT = 0;
    }
    trail.unshift({ x: puck.x, y: puck.y });
    if (trail.length > 11) trail.pop();
    return false;
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------

  function update(dt) {
    if (shake > 0) shake = Math.max(0, shake - dt * 32);
    if (goalFlash > 0) goalFlash = Math.max(0, goalFlash - dt * 1.4);
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-dt * 2);
      p.vy *= Math.exp(-dt * 2);
    }
    if (state !== "playing") return;

    if (phase === "goal") {
      mallets[0].vx = 0;
      mallets[0].vy = 0;
      mallets[1].vx = 0;
      mallets[1].vy = 0;
      phaseT -= dt;
      if (phaseT <= 0) {
        if (winner !== null) finishMatch();
        else beginCountdown();
      }
      return;
    }

    updatePlayerMallet(0, dt);
    if (mode === "2p") updatePlayerMallet(1, dt);
    else updateAI(dt);

    if (phase === "countdown") {
      phaseT -= dt;
      if (phaseT <= 0) startPlay();
      return;
    }

    stepPuck(dt);
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function sx(x) {
    return geom.tx + x;
  }

  function sy(y) {
    return geom.ty + y;
  }

  function roundRect(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake > 0.2) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    // Latar
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#040811");
    bg.addColorStop(1, "#071523");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const { tx, ty, tw, th, cx, cy, puckR, malletR, goalHalf } = geom;

    // Meja
    ctx.save();
    ctx.shadowColor = "rgba(94, 231, 255, .35)";
    ctx.shadowBlur = 26;
    roundRect(tx, ty, tw, th, Math.min(22, tw * 0.06));
    const tableGrad = ctx.createLinearGradient(tx, ty, tx, ty + th);
    tableGrad.addColorStop(0, "rgba(255, 91, 216, .07)");
    tableGrad.addColorStop(0.5, "#071625");
    tableGrad.addColorStop(1, "rgba(94, 231, 255, .08)");
    ctx.fillStyle = tableGrad;
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = "rgba(94, 231, 255, .55)";
    ctx.lineWidth = 2;
    roundRect(tx, ty, tw, th, Math.min(22, tw * 0.06));
    ctx.stroke();

    // Marka meja
    const line = "rgba(94, 231, 255, .2)";
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([tw * 0.03, tw * 0.03]);
    ctx.beginPath();
    ctx.moveTo(tx + tw * 0.04, sy(cy));
    ctx.lineTo(tx + tw * 0.96, sy(cy));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(sx(cx), sy(cy), tw * 0.14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx(cx), sy(cy), tw * 0.022, 0, Math.PI * 2);
    ctx.stroke();
    // Area gawang
    ctx.beginPath();
    ctx.arc(sx(cx), sy(0), goalHalf * 1.45, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx(cx), sy(th), goalHalf * 1.45, Math.PI, Math.PI * 2);
    ctx.stroke();
    // Sudut
    for (const [ax, ay, sa, ea] of [
      [tx, ty, 0, Math.PI / 2],
      [tx + tw, ty, Math.PI / 2, Math.PI],
      [tx + tw, ty + th, Math.PI, Math.PI * 1.5],
      [tx, ty + th, Math.PI * 1.5, Math.PI * 2]
    ]) {
      ctx.beginPath();
      ctx.arc(ax, ay, tw * 0.1, sa, ea);
      ctx.stroke();
    }
    ctx.restore();

    // Mulut gawang
    drawGoal(0);
    drawGoal(1);

    // Partikel
    for (const p of particles) {
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx(p.x), sy(p.y), p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Jejak puck
    if (state === "playing" && phase === "play") {
      for (let i = trail.length - 1; i >= 0; i -= 1) {
        const point = trail[i];
        ctx.globalAlpha = (1 - i / trail.length) * 0.22;
        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(sx(point.x), sy(point.y), puckR * (0.8 - i * 0.055), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Mallet
    drawMallet(mallets[1], "#ff5bd8", mode === "2p" ? "P2" : "AI");
    drawMallet(mallets[0], "#5ee7ff", "P1");

    // Puck
    if (phase !== "goal") drawPuck();

    // Teks fase
    if (state === "playing") {
      if (phase === "goal") {
        const label = lastScorer === 0 ? "GOL!" : mode === "1p" ? "AI MENCETAK GOL" : "GOL P2!";
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `900 ${Math.max(26, Math.round(tw * 0.11))}px ui-sans-serif, system-ui, sans-serif`;
        ctx.shadowColor = lastScorer === 0 ? "#5ee7ff" : "#ff5bd8";
        ctx.shadowBlur = 26;
        ctx.fillStyle = lastScorer === 0 ? "#5ee7ff" : "#ff5bd8";
        ctx.fillText(label, sx(cx), sy(cy));
        ctx.restore();
      } else if (phase === "countdown") {
        const number = Math.max(1, Math.ceil(phaseT / 0.45));
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `900 ${Math.max(40, Math.round(tw * 0.2))}px ui-sans-serif, system-ui, sans-serif`;
        ctx.shadowColor = "#ffd166";
        ctx.shadowBlur = 30;
        ctx.fillStyle = "#ffd166";
        ctx.fillText(String(number), sx(cx), sy(cy));
        ctx.font = `800 ${Math.max(9, Math.round(tw * 0.032))}px ui-sans-serif, system-ui, sans-serif`;
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(234, 252, 255, .6)";
        ctx.fillText(number === 1 ? "SIAP!" : "BERSIAP", sx(cx), sy(cy) + tw * 0.15);
        ctx.restore();
      }
    }

    ctx.restore();

    // Kilat gol
    if (goalFlash > 0) {
      const color = goalFlashSide === 0 ? "94, 231, 255" : "255, 91, 216";
      const grad = ctx.createRadialGradient(sx(cx), sy(goalFlashSide === 0 ? 0 : th), 10, sx(cx), sy(goalFlashSide === 0 ? 0 : th), Math.max(W, H) * 0.7);
      grad.addColorStop(0, `rgba(${color}, ${goalFlash * 0.28})`);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawGoal(side) {
    const { tx, ty, tw, th, cx, goalHalf } = geom;
    const gy = side === 0 ? ty : ty + th;
    const dir = side === 0 ? 1 : -1;
    const depth = Math.min(16, geom.malletR * 0.7);
    ctx.save();
    const color = side === 0 ? "#5ee7ff" : "#ff5bd8";
    ctx.fillStyle = side === 0 ? "rgba(94, 231, 255, .14)" : "rgba(255, 91, 216, .14)";
    ctx.fillRect(tx + cx - goalHalf, Math.min(gy, gy + dir * depth), goalHalf * 2, depth);
    // jaring
    ctx.strokeStyle = side === 0 ? "rgba(94, 231, 255, .35)" : "rgba(255, 91, 216, .35)";
    ctx.lineWidth = 1;
    for (let gx = -goalHalf + 6; gx < goalHalf; gx += 8) {
      ctx.beginPath();
      ctx.moveTo(tx + cx + gx, gy);
      ctx.lineTo(tx + cx + gx + dir * 4, gy + dir * depth);
      ctx.stroke();
    }
    // tiang gawang
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    const postW = Math.max(3, tw * 0.012);
    ctx.fillRect(tx + cx - goalHalf - postW / 2, gy - (side === 0 ? 0 : postW), postW, postW);
    ctx.fillRect(tx + cx + goalHalf - postW / 2, gy - (side === 0 ? 0 : postW), postW, postW);
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawMallet(m, color, label) {
    const r = geom.malletR;
    const px = sx(m.x);
    const py = sy(m.y);
    ctx.save();
    // rel bawah
    ctx.fillStyle = "rgba(0, 0, 0, .35)";
    ctx.beginPath();
    ctx.ellipse(px + 2, py + 4, r, r * 0.94, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    const grad = ctx.createRadialGradient(px - r * 0.3, py - r * 0.35, r * 0.15, px, py, r);
    grad.addColorStop(0, "#f4fdff");
    grad.addColorStop(0.45, color);
    grad.addColorStop(1, "rgba(8, 20, 32, .95)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, r * 0.14);
    ctx.beginPath();
    ctx.arc(px, py, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(6, 16, 24, .55)";
    ctx.beginPath();
    ctx.arc(px, py, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(234, 252, 255, .8)";
    ctx.font = `900 ${Math.max(8, Math.round(r * 0.55))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, px, py + 0.5);
    ctx.restore();
  }

  function drawPuck() {
    const r = geom.puckR;
    const px = sx(puck.x);
    const py = sy(puck.y);
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, .35)";
    ctx.beginPath();
    ctx.ellipse(px + 1.5, py + 3, r, r * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 16;
    const grad = ctx.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.1, px, py, r);
    grad.addColorStop(0, "#fffbe8");
    grad.addColorStop(0.55, "#ffd166");
    grad.addColorStop(1, "#a35c12");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255, 255, 255, .6)";
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.beginPath();
    ctx.arc(px, py, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Pause & input
  // ---------------------------------------------------------------------------

  function togglePause() {
    if (state === "paused") {
      resumeMatch();
      return;
    }
    if (state !== "playing") return;
    state = "paused";
    clearInputs();
    menuEl.hidden = true;
    nextBtn.hidden = false;
    shell.showOverlay({
      mode: "pause",
      eyebrow: "PAUSE",
      title: "PAUSE",
      text: `Skor ${scores[0]} - ${scores[1]} · target ${TARGET} gol. Tekan P atau Escape untuk melanjutkan.`,
      button: "LANJUT",
      onClick: resumeMatch
    });
    shell.setStatus("PAUSE");
  }

  function resumeMatch() {
    if (state !== "paused") return;
    state = "playing";
    nextBtn.hidden = true;
    shell.hideOverlay();
    shell.setStatus(phase === "play" ? "BERTANDING" : "SIAP");
    last = performance.now();
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  function canvasLocal(event) {
    const rect = shell.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function setPointerTarget(pointerId, screen) {
    const index = pointers.get(pointerId);
    if (index === undefined) return;
    const x = clamp(screen.x - geom.tx, 0, geom.tw);
    const y = clamp(screen.y - geom.ty, 0, geom.th);
    targets[index].x = x;
    targets[index].y = y;
  }

  shell.canvas.addEventListener("pointerdown", (event) => {
    if (state !== "playing") return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    shell.audio.ensure();
    const p = canvasLocal(event);
    const tableY = p.y - geom.ty;
    const index = mode === "1p" ? 0 : (tableY >= geom.cy ? 0 : 1);
    pointers.set(event.pointerId, index);
    setPointerTarget(event.pointerId, p);
    try {
      shell.canvas.setPointerCapture?.(event.pointerId);
    } catch { /* pointer sintetis atau sudah dilepas */ }
  });
  shell.canvas.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId)) return;
    event.preventDefault();
    setPointerTarget(event.pointerId, canvasLocal(event));
  });
  const releasePointer = (event) => {
    pointers.delete(event.pointerId);
  };
  shell.canvas.addEventListener("pointerup", releasePointer);
  shell.canvas.addEventListener("pointercancel", releasePointer);
  shell.canvas.addEventListener("lostpointercapture", releasePointer);
  shell.canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  const GAME_KEYS = new Set([
    "KeyW", "KeyA", "KeyS", "KeyD",
    "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"
  ]);

  window.addEventListener("keydown", (event) => {
    if (!GAME_KEYS.has(event.code)) return;
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    event.preventDefault();
    keys.add(event.code);
  });

  window.addEventListener("keyup", (event) => {
    keys.delete(event.code);
  });

  window.addEventListener("blur", () => {
    keys.clear();
    pointers.clear();
  });

  function loop(now) {
    const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
    last = now;
    elapsed += dt;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function init() {
    state = "menu";
    resize();
    refreshMenu();
    showMenu();
    last = performance.now();
    requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------------------
  // Debug
  // ---------------------------------------------------------------------------

  const snapshot = () => ({
    state,
    phase,
    mode,
    difficulty,
    score: [...scores],
    puck: { x: Math.round(puck.x), y: Math.round(puck.y), vx: Math.round(puck.vx), vy: Math.round(puck.vy) },
    player: { x: Math.round(mallets[0].x), y: Math.round(mallets[0].y) },
    ai: { x: Math.round(mallets[1].x), y: Math.round(mallets[1].y) },
    winner,
    target: TARGET,
    wins: winsSummary()
  });

  const debug = () => snapshot();
  debug.goal = (side) => {
    if (state !== "playing") return snapshot();
    if (phase !== "play") {
      // selesaikan jeda gol / hitung mundur agar gol bisa diberikan
      if (phase === "goal") {
        phaseT = 0;
        update(0);
      }
      if (phase === "countdown") {
        phaseT = 0;
        update(0);
      }
    }
    if (state !== "playing" || phase !== "play") return snapshot();
    scoreGoal(side === 1 || side === "p2" || side === "ai" ? 1 : 0);
    return snapshot();
  };
  debug.skip = () => {
    if (state === "playing") {
      if (phase === "goal") {
        phaseT = 0;
        update(0);
      } else if (phase === "countdown") {
        phaseT = 0;
        update(0);
      }
    }
    return snapshot();
  };
  debug.setPuck = (x, y, vx = 0, vy = 0) => {
    if (state === "playing") {
      puck.x = clamp(Number(x) || 0, geom.puckR, geom.tw - geom.puckR);
      puck.y = clamp(Number(y) || 0, geom.puckR, geom.th - geom.puckR);
      puck.vx = Number(vx) || 0;
      puck.vy = Number(vy) || 0;
      trail = [];
    }
    return snapshot();
  };
  debug.restart = () => {
    startMatch(mode, difficulty);
    return snapshot();
  };
  debug.newGame = (nextMode = mode, nextDiff = difficulty) => {
    startMatch(nextMode, nextDiff);
    return snapshot();
  };
  for (const key of ["state", "phase", "mode", "difficulty", "score", "winner"]) {
    Object.defineProperty(debug, key, { get: () => snapshot()[key] });
  }
  window.__airHockeyDebug = debug;

  window.addEventListener("resize", resize);
  init();
})();
