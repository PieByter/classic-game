(() => {
  "use strict";

  const { clamp, num, storeSet } = Arcade;

  const WINS_P1_KEY = "classicGame.tankDuel.winsP1";
  const WINS_P2_KEY = "classicGame.tankDuel.winsP2";
  const BULLET_SPEED = 14;
  const COOLDOWN = 0.7;
  const TANK_HALF = 0.6;
  const ARENA_W = 16;
  const ARENA_H = 12;
  const TARGET_ROUNDS = 3;

  const COLORS = {
    p1: "#5ee7ff",
    p1Dim: "rgba(94, 231, 255, .24)",
    p2: "#ff5bd8",
    p2Dim: "rgba(255, 91, 216, .24)",
    wall: "#7ba6ad",
    gold: "#ffd166",
    mint: "#4fffb0"
  };

  const OBSTACLES = [
    { x: 2.6, y: 2.4, w: 2.4, h: 0.7 },
    { x: 11.0, y: 2.4, w: 2.4, h: 0.7 },
    { x: 2.6, y: 8.9, w: 2.4, h: 0.7 },
    { x: 11.0, y: 8.9, w: 2.4, h: 0.7 },
    { x: 5.0, y: 5.3, w: 0.8, h: 1.4 },
    { x: 10.2, y: 5.3, w: 0.8, h: 1.4 }
  ];

  let shell;
  let ctx;
  let W = 800;
  let H = 600;
  let view = { ox: 0, oy: 0, s: 40, w: 640, h: 480 };
  let bgGrad = null;

  let state = "menu";
  let pausedState = "playing";
  let confirmPrev = "playing";
  let last = performance.now();
  let elapsed = 0;
  let countdown = 0;
  let lastCount = 4;
  let roundOverTimer = 0;
  let roundWinner = null;
  let matchWinner = null;
  let round = 1;
  let p1Rounds = 0;
  let p2Rounds = 0;
  let winsP1 = num(WINS_P1_KEY, 0);
  let winsP2 = num(WINS_P2_KEY, 0);
  let shake = 0;
  let engineClock = 0;
  let roundTime = 0;

  let p1;
  let p2;
  let bullets = [];
  let particles = [];
  const keys = Object.create(null);

  const isFire = {
    p1: () => keys.KeyF || keys.Space,
    p2: () => keys.Enter || keys.NumpadEnter
  };

  shell = Arcade.createShell({
    game: "tankDuel",
    brand: "TANK<span>DUEL</span>",
    title: "TANK DUEL NEON",
    footer: "TANK DUEL NEON · DUEL LOKAL / 11",
    accent: "#5ee7ff",
    status: "SIAP",
    hint: "<b style=\"color:#5ee7ff\">P1</b> <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> + <kbd>F</kbd> · <b style=\"color:#ff5bd8\">P2</b> <kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> + <kbd>Enter</kbd> · <kbd>R</kbd> ulangi · <kbd>P</kbd> pause",
    stats: [
      { key: "p1hp", label: "P1 HP", value: "3", className: "accent-cyan", bar: true },
      { key: "rounds", label: "RONDE", value: "0 – 0" },
      { key: "p2hp", label: "P2 HP", value: "3", className: "accent-pink", bar: true },
      { key: "record", label: "REKOR", value: `${winsP1} – ${winsP2}` }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  ctx = shell.canvas.getContext("2d");

  const tipEl = document.createElement("div");
  tipEl.className = "tank-tip";
  tipEl.innerHTML = "<span><b>P1</b> <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> · <kbd>F</kbd></span><span><b class=\"p2\">P2</b> <kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> · <kbd>ENTER</kbd></span>";
  shell.ui.appendChild(tipEl);

  const modeEl = document.createElement("div");
  modeEl.className = "tank-mode";
  modeEl.textContent = "DUEL LOKAL · PERTAMA KE 3 RONDE";
  shell.ui.appendChild(modeEl);

  // ---------------------------------------------------------------------------
  // Tank dan ronde
  // ---------------------------------------------------------------------------

  function makeTank(id, x, aimX) {
    return {
      id,
      x,
      y: ARENA_H / 2,
      aim: { x: aimX, y: 0 },
      hp: 3,
      cooldown: 0,
      hitFlash: 0,
      muzzle: 0,
      recoil: 0,
      moving: false,
      firePrev: false
    };
  }

  function resetTanks() {
    p1 = makeTank("p1", 2.6, 1);
    p2 = makeTank("p2", ARENA_W - 2.6, -1);
  }

  function startMatch() {
    shell.audio.ensure();
    round = 1;
    p1Rounds = 0;
    p2Rounds = 0;
    matchWinner = null;
    bullets = [];
    particles = [];
    startRound();
  }

  function startRound() {
    bullets = [];
    particles = [];
    shake = 0;
    roundWinner = null;
    roundTime = 0;
    resetTanks();
    state = "countdown";
    countdown = 3;
    lastCount = 4;
    last = performance.now();
    shell.hideOverlay();
    shell.setStatus("HITUNG MUNDUR");
    refreshStats();
    shell.audio.tone(420, 0.09, "triangle", 0.02);
  }

  function endRound(winner) {
    if (state !== "playing") return;
    state = "roundOver";
    roundWinner = winner;
    roundOverTimer = 2.4;
    if (winner === "p1") {
      p1Rounds += 1;
      shell.audio.sweep(520, 1040, 0.3, "triangle", 0.035);
    } else if (winner === "p2") {
      p2Rounds += 1;
      shell.audio.sweep(520, 1040, 0.3, "triangle", 0.035);
    } else {
      shell.audio.tone(300, 0.3, "square", 0.03);
    }

    if (winner === "p1" || winner === "p2") {
      matchWinner = p1Rounds >= TARGET_ROUNDS ? "p1" : p2Rounds >= TARGET_ROUNDS ? "p2" : null;
    }
    shell.setStatus(winner === "draw" ? "RONDE SERI" : `${winner.toUpperCase()} MENANG RONDE`);
    shell.toast(
      winner === "draw"
        ? "KEDUA TANK HANCUR · RONDE DIULANG"
        : `${winner.toUpperCase()} MEMENANGKAN RONDE ${round}`,
      1600
    );
    refreshStats();
  }

  function finishMatch() {
    state = "matchOver";
    if (matchWinner === "p1") {
      winsP1 += 1;
      storeSet(WINS_P1_KEY, winsP1);
    } else {
      winsP2 += 1;
      storeSet(WINS_P2_KEY, winsP2);
    }
    refreshStats();
    shell.setStatus(`${matchWinner.toUpperCase()} JUARA`);
    shell.showOverlay({
      mode: "over",
      eyebrow: "PERTANDINGAN SELESAI",
      title: matchWinner === "p1" ? "P1 JUARA!" : "P2 JUARA!",
      text: `Skor ronde ${p1Rounds} – ${p2Rounds}. Rekor pertemuan ${winsP1} – ${winsP2}. Tekan tombol untuk rematch.`,
      button: "REMATCH",
      onClick: startMatch
    });
    shell.audio.sweep(520, 1560, 0.6, "triangle", 0.045);
    shell.audio.tone(1560, 0.35, "sine", 0.03, 0.35);
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  function requestRestart() {
    if (!["playing", "countdown", "roundOver"].includes(state)) return;
    confirmPrev = state;
    state = "confirm";
    shell.showOverlay({
      mode: "custom",
      eyebrow: "KONFIRMASI",
      title: "ULANGI PERTANDINGAN?",
      text: `Skor ${p1Rounds} – ${p2Rounds} pada pertandingan ini akan dihapus. Tekan R atau tombol ULANGI untuk memulai dari ronde 1, Esc untuk batal.`,
      button: "ULANGI",
      onClick: startMatch
    });
    shell.setStatus("KONFIRMASI");
  }

  window.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLInputElement) return;
    if (state === "confirm" && (event.code === "KeyR" || event.code === "Escape" || event.code === "KeyP")) {
      event.preventDefault();
      if (event.code === "KeyR") {
        startMatch();
      } else {
        state = confirmPrev;
        shell.hideOverlay();
        last = performance.now();
        shell.setStatus("DUEL");
      }
      return;
    }
    if (shell.overlayVisible) return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Enter", "NumpadEnter"].includes(event.code)) {
      event.preventDefault();
    }
    keys[event.code] = true;
    if (event.code === "KeyR") requestRestart();
  }, { passive: false });

  window.addEventListener("keyup", (event) => {
    keys[event.code] = false;
  });

  // ---------------------------------------------------------------------------
  // Geometri dan tabrakan
  // ---------------------------------------------------------------------------

  function tankRect(x, y) {
    return { x: x - TANK_HALF, y: y - TANK_HALF, w: TANK_HALF * 2, h: TANK_HALF * 2 };
  }

  function aabb(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function hitsObstacle(rect) {
    for (const obstacle of OBSTACLES) {
      if (aabb(rect, obstacle)) return true;
    }
    return false;
  }

  function canPlace(x, y, other) {
    if (x - TANK_HALF < 0.28 || x + TANK_HALF > ARENA_W - 0.28) return false;
    if (y - TANK_HALF < 0.28 || y + TANK_HALF > ARENA_H - 0.28) return false;
    const rect = tankRect(x, y);
    if (hitsObstacle(rect)) return false;
    if (other && other.hp > 0 && aabb(rect, tankRect(other.x, other.y))) return false;
    return true;
  }

  function moveTank(tank, other, dx, dy, dt) {
    const len = Math.hypot(dx, dy);
    if (len === 0) {
      tank.moving = false;
      return;
    }
    const nx = dx / len;
    const ny = dy / len;
    tank.aim.x = nx;
    tank.aim.y = ny;
    tank.moving = true;
    const speed = 4 * dt;
    const targetX = tank.x + nx * speed;
    if (canPlace(targetX, tank.y, other)) tank.x = targetX;
    const targetY = tank.y + ny * speed;
    if (canPlace(tank.x, targetY, other)) tank.y = targetY;
  }

  // ---------------------------------------------------------------------------
  // Aksi
  // ---------------------------------------------------------------------------

  function fire(tank) {
    if (tank.cooldown > 0 || tank.hp <= 0) return;
    tank.cooldown = COOLDOWN;
    tank.muzzle = 0.09;
    tank.recoil = 0.16;
    const mx = tank.x + tank.aim.x * 0.92;
    const my = tank.y + tank.aim.y * 0.92;
    bullets.push({
      x: mx,
      y: my,
      vx: tank.aim.x * BULLET_SPEED,
      vy: tank.aim.y * BULLET_SPEED,
      owner: tank.id,
      life: 3.5,
      trail: []
    });
    shake = Math.max(shake, 3.5);
    shell.audio.sweep(tank.id === "p1" ? 900 : 720, 240, 0.12, "square", 0.022);
  }

  function spawnBurst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.9);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.3 + Math.random() * 0.45,
        max: 0.75,
        size: 0.05 + Math.random() * 0.11,
        color
      });
    }
  }

  function damageTank(tank, attacker) {
    if (tank.hp <= 0) return;
    tank.hp -= 1;
    tank.hitFlash = 0.18;
    shake = 8;
    spawnBurst(tank.x, tank.y, attacker === "p1" ? COLORS.p1 : COLORS.p2, 12, 5);
    spawnBurst(tank.x, tank.y, COLORS.gold, 5, 3.4);
    shell.audio.noise(0.2, 0.035, 620);
    shell.audio.sweep(360, 120, 0.22, "sawtooth", 0.03);
    if (tank.hp <= 0) {
      spawnBurst(tank.x, tank.y, COLORS.gold, 24, 7);
      spawnBurst(tank.x, tank.y, "#ffffff", 10, 5);
      shell.audio.noise(0.42, 0.05, 300);
      shell.audio.sweep(300, 60, 0.5, "sawtooth", 0.04);
    }
    refreshStats();
  }

  function wallImpact(b) {
    spawnBurst(b.x, b.y, COLORS.gold, 4, 2.6);
    shell.audio.tone(190, 0.045, "square", 0.011);
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------

  function updateTank(tank, other, input, dt) {
    if (tank.hp <= 0) {
      tank.moving = false;
      return;
    }
    const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    moveTank(tank, other, dx, dy, dt);
    tank.cooldown = Math.max(0, tank.cooldown - dt);
    tank.hitFlash = Math.max(0, tank.hitFlash - dt);
    tank.muzzle = Math.max(0, tank.muzzle - dt);
    tank.recoil = Math.max(0, tank.recoil - dt * 2);
    const firing = input.fire();
    if (firing) fire(tank);
    tank.firePrev = firing;
  }

  function updateBullets(dt) {
    for (let i = bullets.length - 1; i >= 0; i -= 1) {
      const b = bullets[i];
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 7) b.trail.shift();
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      if (b.life <= 0 || b.x < 0 || b.x > ARENA_W || b.y < 0 || b.y > ARENA_H) {
        wallImpact(b);
        bullets.splice(i, 1);
        continue;
      }

      const pointRect = { x: b.x - 0.15, y: b.y - 0.15, w: 0.3, h: 0.3 };
      if (hitsObstacle(pointRect)) {
        wallImpact(b);
        bullets.splice(i, 1);
        continue;
      }

      let hit = false;
      for (const tank of [p1, p2]) {
        if (tank.id === b.owner || tank.hp <= 0) continue;
        if (aabb(pointRect, tankRect(tank.x, tank.y))) {
          damageTank(tank, b.owner);
          bullets.splice(i, 1);
          hit = true;
          break;
        }
      }
      if (hit) continue;
    }
  }

  function updatePlaying(dt) {
    roundTime += dt;
    updateTank(p1, p2, {
      up: keys.KeyW, down: keys.KeyS, left: keys.KeyA, right: keys.KeyD, fire: isFire.p1
    }, dt);
    updateTank(p2, p1, {
      up: keys.ArrowUp, down: keys.ArrowDown, left: keys.ArrowLeft, right: keys.ArrowRight, fire: isFire.p2
    }, dt);
    updateBullets(dt);

    if (state !== "playing") return;

    const p1down = p1.hp <= 0;
    const p2down = p2.hp <= 0;
    if (p1down && p2down) endRound("draw");
    else if (p1down) endRound("p2");
    else if (p2down) endRound("p1");

    engineClock -= dt;
    if (engineClock <= 0 && (p1.moving || p2.moving)) {
      engineClock = 0.22;
      shell.audio.tone(62, 0.16, "sawtooth", 0.004);
    }
  }

  function updateCountdown(dt) {
    countdown -= dt;
    const n = Math.ceil(countdown);
    if (n > 0 && n !== lastCount) {
      lastCount = n;
      shell.audio.tone(n === 3 ? 440 : n === 2 ? 520 : 660, 0.1, "triangle", 0.028);
    }
    if (countdown <= 0) {
      state = "playing";
      last = performance.now();
      shell.setStatus("DUEL");
      shell.audio.tone(920, 0.18, "square", 0.03);
      shell.toast("TEMBAK! PERTAMA KE 3 RONDE MENANG", 1500);
    }
  }

  function updateRoundOver(dt) {
    roundOverTimer -= dt;
    if (roundOverTimer > 0) return;
    if (matchWinner) {
      finishMatch();
      return;
    }
    round += 1;
    startRound();
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
  }

  // ---------------------------------------------------------------------------
  // HUD
  // ---------------------------------------------------------------------------

  function refreshStats() {
    shell.setStat("p1hp", String(p1 ? p1.hp : 3), { urgent: p1 ? p1.hp <= 1 : false, bar: p1 ? (p1.hp / 3) * 100 : 100 });
    shell.setStat("p2hp", String(p2 ? p2.hp : 3), { urgent: p2 ? p2.hp <= 1 : false, bar: p2 ? (p2.hp / 3) * 100 : 100 });
    shell.setStat("rounds", `${p1Rounds} – ${p2Rounds}`);
    shell.setStat("record", `${winsP1} – ${winsP2}`);
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function roundRect(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function tx(u) { return view.ox + u * view.s; }
  function ty(v) { return view.oy + v * view.s; }

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      const margin = clamp(Math.min(W, H) * 0.045, 16, 40);
      const availW = Math.max(200, W - margin * 2);
      const availH = Math.max(160, H - margin * 2);
      const s = Math.min(availW / ARENA_W, availH / ARENA_H);
      const aw = ARENA_W * s;
      const ah = ARENA_H * s;
      view = { ox: (W - aw) / 2, oy: (H - ah) / 2, s, w: aw, h: ah };
      bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, "#050c14");
      bgGrad.addColorStop(0.55, "#03070d");
      bgGrad.addColorStop(1, "#071018");
    });
  }

  function drawArena() {
    const { ox, oy, s } = view;
    ctx.fillStyle = bgGrad || "#03070d";
    ctx.fillRect(0, 0, W, H);

    // Cahaya tim di sisi arena
    const g1 = ctx.createRadialGradient(ox, oy + view.h / 2, 0, ox, oy + view.h / 2, view.w * 0.55);
    g1.addColorStop(0, "rgba(94, 231, 255, .10)");
    g1.addColorStop(1, "transparent");
    ctx.fillStyle = g1;
    ctx.fillRect(ox, oy, view.w, view.h);
    const g2 = ctx.createRadialGradient(ox + view.w, oy + view.h / 2, 0, ox + view.w, oy + view.h / 2, view.w * 0.55);
    g2.addColorStop(0, "rgba(255, 91, 216, .10)");
    g2.addColorStop(1, "transparent");
    ctx.fillStyle = g2;
    ctx.fillRect(ox, oy, view.w, view.h);

    // Grid
    ctx.strokeStyle = "rgba(94, 231, 255, .07)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 1; x < ARENA_W; x += 1) {
      if (x % 4 === 0) continue;
      ctx.moveTo(tx(x), oy);
      ctx.lineTo(tx(x), oy + view.h);
    }
    for (let y = 1; y < ARENA_H; y += 1) {
      if (y % 4 === 0) continue;
      ctx.moveTo(ox, ty(y));
      ctx.lineTo(ox + view.w, ty(y));
    }
    ctx.stroke();
    ctx.strokeStyle = "rgba(94, 231, 255, .13)";
    ctx.beginPath();
    for (let x = 4; x < ARENA_W; x += 4) {
      ctx.moveTo(tx(x), oy);
      ctx.lineTo(tx(x), oy + view.h);
    }
    for (let y = 4; y < ARENA_H; y += 4) {
      ctx.moveTo(ox, ty(y));
      ctx.lineTo(ox + view.w, ty(y));
    }
    ctx.stroke();

    // Lingkaran tengah
    ctx.strokeStyle = "rgba(255, 209, 102, .18)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ox + view.w / 2, oy + view.h / 2, s * 1.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ox + view.w / 2, oy + view.h / 2, s * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 209, 102, .3)";
    ctx.fill();

    // Border arena
    ctx.save();
    ctx.shadowColor = "rgba(94, 231, 255, .65)";
    ctx.shadowBlur = 16;
    ctx.strokeStyle = "rgba(94, 231, 255, .7)";
    ctx.lineWidth = 2.5;
    roundRect(ox, oy, view.w, view.h, 10);
    ctx.stroke();
    ctx.restore();

    // Aksen sudut tim
    ctx.strokeStyle = COLORS.p1;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ox + 2, oy + 38);
    ctx.lineTo(ox + 2, oy + 2);
    ctx.lineTo(ox + 38, oy + 2);
    ctx.stroke();
    ctx.strokeStyle = COLORS.p2;
    ctx.beginPath();
    ctx.moveTo(ox + view.w - 2, oy + view.h - 38);
    ctx.lineTo(ox + view.w - 2, oy + view.h - 2);
    ctx.lineTo(ox + view.w - 38, oy + view.h - 2);
    ctx.stroke();
  }

  function drawObstacles() {
    for (const o of OBSTACLES) {
      const x = tx(o.x);
      const y = ty(o.y);
      const w = o.w * view.s;
      const h = o.h * view.s;
      ctx.fillStyle = "rgba(9, 22, 31, .95)";
      roundRect(x, y, w, h, 4);
      ctx.fill();
      ctx.strokeStyle = "rgba(123, 166, 173, .55)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = "rgba(94, 231, 255, .28)";
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 3);
      ctx.lineTo(x + w - 4, y + 3);
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 209, 102, .5)";
      ctx.fillRect(x + w / 2 - 1.5, y + h / 2 - 1.5, 3, 3);
    }
  }

  function drawTank(tank, color, dim) {
    const cx = tx(tank.x);
    const cy = ty(tank.y);
    const s = view.s;
    const angle = Math.atan2(tank.aim.y, tank.aim.x) + Math.PI / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    if (tank.hp <= 0) {
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = "#1a1214";
      roundRect(-s * 0.5, -s * 0.52, s, s * 1.04, s * 0.14);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 92, 108, .45)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Track
    ctx.fillStyle = "#050b10";
    ctx.strokeStyle = dim;
    ctx.lineWidth = 1.2;
    roundRect(-s * 0.61, -s * 0.56, s * 0.2, s * 1.12, s * 0.06);
    ctx.fill();
    ctx.stroke();
    roundRect(s * 0.41, -s * 0.56, s * 0.2, s * 1.12, s * 0.06);
    ctx.fill();
    ctx.stroke();

    // Roda
    ctx.fillStyle = "rgba(123, 166, 173, .4)";
    for (let i = -1; i <= 1; i += 1) {
      ctx.fillRect(-s * 0.58, i * s * 0.31 - s * 0.04, s * 0.14, s * 0.08);
      ctx.fillRect(s * 0.44, i * s * 0.31 - s * 0.04, s * 0.14, s * 0.08);
    }

    // Badan
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = tank.hitFlash > 0 ? 26 : 12;
    ctx.fillStyle = tank.hitFlash > 0 ? "#ffffff" : "#0b1a22";
    roundRect(-s * 0.46, -s * 0.55, s * 0.92, s * 1.1, s * 0.13);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Panel depan
    ctx.fillStyle = dim;
    ctx.fillRect(-s * 0.18, -s * 0.5, s * 0.36, s * 0.12);
    ctx.fillStyle = color;
    ctx.fillRect(-s * 0.07, -s * 0.49, s * 0.14, s * 0.05);

    // Meriam
    const recoil = tank.recoil * s * 0.24;
    ctx.fillStyle = color;
    roundRect(-s * 0.075, -s * (0.98 - tank.recoil * 0.15) + recoil * 0.3, s * 0.15, s * 0.72, s * 0.04);
    ctx.fill();
    ctx.fillStyle = "#eafcff";
    ctx.fillRect(-s * 0.1, -s * (1.01 - tank.recoil * 0.15), s * 0.2, s * 0.07);

    // Turret
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#04121a";
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.13, 0, Math.PI * 2);
    ctx.fill();

    // muzzle flash
    if (tank.muzzle > 0) {
      ctx.fillStyle = "rgba(255, 209, 102, .9)";
      ctx.beginPath();
      ctx.arc(0, -s * 1.06, s * 0.16 * (tank.muzzle / 0.09), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Pips HP dan label
    const pipW = s * 0.26;
    const pipH = s * 0.08;
    const startX = cx - (pipW * 3 + s * 0.08 * 2) / 2;
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < tank.hp ? color : "rgba(123, 166, 173, .18)";
      ctx.fillRect(startX + i * (pipW + s * 0.08), cy - s * 0.98, pipW, pipH);
    }
    ctx.fillStyle = color;
    ctx.font = `900 ${Math.max(9, Math.round(s * 0.2))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(tank.id === "p1" ? "P1" : "P2", cx, cy - s * 1.05);
  }

  function drawBullets() {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const b of bullets) {
      const color = b.owner === "p1" ? COLORS.p1 : COLORS.p2;
      if (b.trail.length > 1) {
        for (let i = 0; i < b.trail.length - 1; i += 1) {
          const p = b.trail[i];
          const q = b.trail[i + 1];
          ctx.strokeStyle = color;
          ctx.globalAlpha = ((i + 1) / b.trail.length) * 0.35;
          ctx.lineWidth = view.s * 0.07 * ((i + 1) / b.trail.length);
          ctx.beginPath();
          ctx.moveTo(tx(p.x), ty(p.y));
          ctx.lineTo(tx(q.x), ty(q.y));
          ctx.stroke();
        }
        const lastTrail = b.trail[b.trail.length - 1];
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = view.s * 0.065;
        ctx.beginPath();
        ctx.moveTo(tx(lastTrail.x), ty(lastTrail.y));
        ctx.lineTo(tx(b.x), ty(b.y));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(tx(b.x), ty(b.y), Math.max(2.4, view.s * 0.095), 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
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
      const size = Math.max(1.5, p.size * view.s * (0.5 + alpha));
      ctx.fillRect(tx(p.x) - size / 2, ty(p.y) - size / 2, size, size);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawTopHud() {
    const k = clamp(view.s / 44, 0.72, 1.2);
    const pad = 10;
    const chipW = 96 * k;
    const chipH = 26 * k;
    const y = view.oy + pad;

    function chip(x, label, color, tank) {
      ctx.fillStyle = "rgba(4, 12, 18, .8)";
      roundRect(x, y, chipW, chipH, 7);
      ctx.fill();
      ctx.strokeStyle = "rgba(94, 231, 255, .16)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = `900 ${Math.round(9 * k)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x + 7 * k, y + chipH / 2);
      const barW = 42 * k;
      const barX = x + chipW - barW - 7 * k;
      const barY = y + chipH / 2 - 2.5 * k;
      ctx.fillStyle = "rgba(255, 255, 255, .12)";
      ctx.fillRect(barX, barY, barW, 5 * k);
      ctx.fillStyle = tank && tank.hp > 0 && tank.cooldown <= 0 ? color : "rgba(123, 166, 173, .5)";
      const ratio = tank ? 1 - clamp(tank.cooldown / COOLDOWN, 0, 1) : 1;
      ctx.fillRect(barX, barY, barW * ratio, 5 * k);
    }

    chip(view.ox + pad, "P1  F", COLORS.p1, p1);
    chip(view.ox + view.w - chipW - pad, "P2  ENTER", COLORS.p2, p2);

    ctx.fillStyle = "rgba(255, 209, 102, .8)";
    ctx.font = `900 ${Math.round(10 * k)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`RONDE ${round}`, view.ox + view.w / 2, y + chipH / 2);

    // Skor ronde sebagai pips
    const yPips = view.oy + view.h - 16 * k;
    const drawPips = (startX, count, color, alignRight) => {
      for (let i = 0; i < TARGET_ROUNDS; i += 1) {
        const px = alignRight ? startX - i * 11 * k : startX + i * 11 * k;
        ctx.fillStyle = i < count ? color : "rgba(123, 166, 173, .2)";
        ctx.fillRect(px, yPips, 7 * k, 4 * k);
      }
    };
    drawPips(view.ox + pad, p1Rounds, COLORS.p1, false);
    drawPips(view.ox + view.w - pad - 7 * k, p2Rounds, COLORS.p2, true);
  }

  function drawBanner() {
    if (state === "countdown" || state === "playing" || state === "roundOver") {
      if (state === "roundOver") {
        const p1win = roundWinner === "p1";
        const p2win = roundWinner === "p2";
        const color = roundWinner === "draw" ? COLORS.gold : p1win ? COLORS.p1 : COLORS.p2;
        const title = roundWinner === "draw" ? "RONDE SERI" : `${roundWinner.toUpperCase()} MENANG`;
        ctx.save();
        ctx.fillStyle = "rgba(3, 8, 13, .72)";
        ctx.fillRect(view.ox, ty(4.4), view.w, ty(1.2) - ty(0));
        ctx.strokeStyle = color + "66";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(view.ox, ty(4.4));
        ctx.lineTo(view.ox + view.w, ty(4.4));
        ctx.moveTo(view.ox, ty(5.6));
        ctx.lineTo(view.ox + view.w, ty(5.6));
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.font = `900 ${Math.round(view.s * 0.62)}px ui-sans-serif, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = color;
        ctx.shadowBlur = 24;
        ctx.fillText(title, view.ox + view.w / 2, ty(4.95));
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(234, 252, 255, .7)";
        ctx.font = `700 ${Math.round(view.s * 0.23)}px ui-sans-serif, system-ui, sans-serif`;
        ctx.fillText(
          matchWinner ? `${matchWinner.toUpperCase()} JUARA PERTANDINGAN` : `SKOR ${p1Rounds} – ${p2Rounds} · RONDE BERIKUTNYA`,
          view.ox + view.w / 2,
          ty(5.42)
        );
        ctx.restore();
      } else if (state === "countdown") {
        const n = Math.max(1, Math.ceil(countdown));
        ctx.save();
        ctx.fillStyle = "rgba(3, 8, 13, .55)";
        ctx.fillRect(view.ox, ty(4.1), view.w, ty(2.0) - ty(0));
        ctx.fillStyle = COLORS.gold;
        ctx.font = `900 ${Math.round(view.s * 2.1)}px ui-sans-serif, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = COLORS.gold;
        ctx.shadowBlur = 32;
        ctx.fillText(String(n), view.ox + view.w / 2, ty(5.05));
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(234, 252, 255, .8)";
        ctx.font = `900 ${Math.round(view.s * 0.3)}px ui-sans-serif, system-ui, sans-serif`;
        ctx.fillText(`RONDE ${round} · BERSIAP`, view.ox + view.w / 2, ty(5.85));
        ctx.restore();
      } else if (round === 1 && roundTime < 2.2) {
        ctx.save();
        ctx.fillStyle = "rgba(94, 231, 255, .85)";
        ctx.font = `900 ${Math.round(view.s * 0.28)}px ui-sans-serif, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("TEMBAK!", view.ox + view.w / 2, ty(6));
        ctx.restore();
      }
    }
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake > 0.1) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    drawArena();
    drawObstacles();
    drawBullets();
    if (p1) drawTank(p1, COLORS.p1, COLORS.p1Dim);
    if (p2) drawTank(p2, COLORS.p2, COLORS.p2Dim);
    drawParticles();
    drawTopHud();
    drawBanner();
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Loop dan alur
  // ---------------------------------------------------------------------------

  function togglePause() {
    if (state === "confirm") {
      state = confirmPrev;
      shell.hideOverlay();
      shell.setStatus("DUEL");
      last = performance.now();
      return;
    }
    if (state === "paused") {
      state = pausedState;
      shell.hideOverlay();
      shell.setStatus(state === "playing" ? "DUEL" : state === "countdown" ? "HITUNG MUNDUR" : "RONDE SELESAI");
      last = performance.now();
      return;
    }
    if (!["playing", "countdown", "roundOver"].includes(state)) return;
    pausedState = state;
    state = "paused";
    shell.showOverlay({
      mode: "pause",
      eyebrow: "PAUSE",
      title: "ISTIRAHAT SEJENAK",
      text: `Ronde ${round} · skor ${p1Rounds} – ${p2Rounds}. Tekan P atau Escape untuk melanjutkan.`,
      button: "LANJUT",
      onClick: togglePause
    });
    shell.setStatus("PAUSE");
  }

  function autoPause() {
    if (["playing", "countdown", "roundOver"].includes(state)) togglePause();
  }

  function loop(now) {
    const dt = Math.min(0.04, Math.max(0, (now - last) / 1000));
    last = now;
    elapsed += dt;

    if (state === "countdown") updateCountdown(dt);
    else if (state === "playing") updatePlaying(dt);
    else if (state === "roundOver") updateRoundOver(dt);

    if (state !== "paused" && state !== "confirm" && state !== "matchOver") {
      updateParticles(dt);
    }
    if (shake > 0) shake = Math.max(0, shake - 42 * dt);

    render();
    requestAnimationFrame(loop);
  }

  function init() {
    resetTanks();
    resize();
    refreshStats();
    shell.showOverlay({
      mode: "start",
      eyebrow: "DUEL LOKAL / 11",
      title: "TANK DUEL NEON",
      text: "Dua pemain, satu keyboard. Bergerak, bidik dengan arah gerak terakhir, dan tembak lawan. HP 3 per ronde; pertama yang memenangkan 3 ronde menjadi juara.",
      button: "MULAI DUEL",
      onClick: startMatch
    });
    shell.setStatus("SIAP");
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  window.__tankDebug = () => ({ state, countdown, elapsed, last, now: performance.now(), p1x: p1?.x, p2x: p2?.x });
  init();
})();
