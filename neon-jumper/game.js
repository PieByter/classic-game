(() => {
  "use strict";

  const { clamp, lerp, num, storeSet } = Arcade;

  const BEST_SCORE_KEY = "classicGame.neonJumper.bestScore";
  const BEST_HEIGHT_KEY = "classicGame.neonJumper.bestHeight";
  const WORLD_W = 400;
  const METER = 25;
  const GRAVITY = 1500;
  const JUMP_V = 570;
  const SPRING_V = 880;
  const MOVE_ACCEL = 2100;
  const MAX_SPEED = 270;
  const PLAYER_R = 14;

  let shell;
  let ctx;
  let W = 900;
  let H = 700;
  let scale = 1;
  let offsetX = 0;
  let visibleH = 640;
  let bgGrad = null;

  let state = "menu";
  let last = performance.now();
  let elapsed = 0;

  let platforms = [];
  let particles = [];
  let trail = [];
  let player = { x: 200, y: 0, vx: 0, vy: JUMP_V, r: PLAYER_R, tilt: 0 };
  let camY = -400;
  let maxY = 0;
  let orbScore = 0;
  let bestScore = num(BEST_SCORE_KEY, 0);
  let bestHeight = num(BEST_HEIGHT_KEY, 0);
  let genY = 0;
  let genX = 200;
  let genW = 120;
  let lastType = "normal";
  let genIndex = 0;
  let orbCount = 0;
  let landed = 0;
  let shake = 0;
  let flash = 0;

  let keyDir = 0;
  let touchDir = 0;
  let leftBtn;
  let rightBtn;
  const pointerDirs = new Map();

  const stars = Array.from({ length: 64 }, (_, i) => ({
    x: ((i * 73.7) % 100) / 100,
    y: ((i * 41.3) % 100) / 100,
    size: 1 + (i % 3) * 0.7,
    phase: i * 1.9
  }));

  shell = Arcade.createShell({
    game: "neonJumper",
    brand: "NEON<span>JUMPER</span>",
    title: "NEON JUMPER",
    footer: "NEON JUMPER · LOMPAT / 30",
    accent: "#4fffb0",
    status: "SIAP",
    hint: "<kbd>A</kbd>/<kbd>D</kbd> atau panah kiri/kanan untuk bergerak · tombol ◀ ▶ di HP · pegas emas melompat lebih tinggi · <kbd>P</kbd> pause",
    stats: [
      { key: "score", label: "SKOR", value: "0" },
      { key: "height", label: "TINGGI", value: "0 m", className: "accent-cyan" },
      { key: "best", label: "REKOR", value: String(bestScore), className: "accent-mint" }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  ctx = shell.canvas.getContext("2d");

  // Tombol sentuh ◀ ▶
  const controls = document.createElement("div");
  controls.className = "nj-controls";
  leftBtn = document.createElement("button");
  leftBtn.type = "button";
  leftBtn.className = "nj-btn left";
  leftBtn.textContent = "◀";
  leftBtn.setAttribute("aria-label", "Gerak ke kiri");
  rightBtn = document.createElement("button");
  rightBtn.type = "button";
  rightBtn.className = "nj-btn right";
  rightBtn.textContent = "▶";
  rightBtn.setAttribute("aria-label", "Gerak ke kanan");
  controls.appendChild(leftBtn);
  controls.appendChild(rightBtn);
  shell.ui.appendChild(controls);

  function bindHoldButton(btn, dir) {
    const down = (event) => {
      event.preventDefault();
      event.stopPropagation();
      touchDir = dir;
      btn.classList.add("held");
      try {
        btn.setPointerCapture?.(event.pointerId);
      } catch { /* pointer sintetis atau sudah dilepas */ }
    };
    const up = (event) => {
      event.preventDefault();
      btn.classList.remove("held");
      if (touchDir === dir) touchDir = 0;
    };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("lostpointercapture", up);
    btn.addEventListener("contextmenu", (event) => event.preventDefault());
    btn.addEventListener("click", (event) => event.preventDefault());
  }
  bindHoldButton(leftBtn, -1);
  bindHoldButton(rightBtn, 1);

  // Tahan sisi layar untuk bergerak
  shell.canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (state !== "playing") return;
    const rect = shell.canvas.getBoundingClientRect();
    const side = event.clientX < rect.left + rect.width / 2 ? -1 : 1;
    pointerDirs.set(event.pointerId, side);
    try {
      shell.canvas.setPointerCapture?.(event.pointerId);
    } catch { /* pointer sintetis atau sudah dilepas */ }
  });
  const releasePointer = (event) => {
    pointerDirs.delete(event.pointerId);
  };
  shell.canvas.addEventListener("pointerup", releasePointer);
  shell.canvas.addEventListener("pointercancel", releasePointer);
  shell.canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  function currentDir() {
    let dir = keyDir + touchDir;
    for (const value of pointerDirs.values()) dir += value;
    return clamp(dir, -1, 1);
  }

  // ---------------------------------------------------------------------------
  // Dunia
  // ---------------------------------------------------------------------------

  function wrapDist(a, b) {
    return Math.abs((((a - b + WORLD_W * 1.5) % WORLD_W) + WORLD_W) % WORLD_W - WORLD_W / 2);
  }

  function difficulty() {
    return clamp((maxY / METER) / 140, 0, 1);
  }

  function pickType(diff, altitude) {
    if (altitude < 26) return "normal";
    const roll = Math.random();
    const fragileChance = lastType === "fragile" ? 0 : 0.05 + diff * 0.16;
    const movingChance = 0.1 + diff * 0.14;
    const springChance = 0.075;
    if (roll < fragileChance) return "fragile";
    if (roll < fragileChance + movingChance) return "moving";
    if (roll < fragileChance + movingChance + springChance) return "spring";
    return "normal";
  }

  function addPlatform(options) {
    const platform = {
      x: options.x,
      y: options.y,
      w: options.w,
      type: options.type || "normal",
      dir: Math.random() < 0.5 ? -1 : 1,
      speed: options.speed || 0,
      dead: false,
      breaking: false,
      breakT: 0,
      anim: 0,
      orb: options.orb ? { taken: false } : null,
      index: options.index || 0
    };
    platforms.push(platform);
    return platform;
  }

  function generateNext() {
    const diff = difficulty();
    const altitude = genY / METER;
    const gap = Math.min(94, 64 + Math.random() * 15 + diff * 12);
    genY += gap;
    genIndex += 1;
    const w = Math.max(48, 92 - diff * 30 - Math.random() * 14);
    let x = w / 2 + 8 + Math.random() * (WORLD_W - w - 16);
    if (wrapDist(x, genX) > 150) {
      const sign = ((x - genX + WORLD_W * 1.5) % WORLD_W) - WORLD_W / 2 >= 0 ? 1 : -1;
      x = ((genX + sign * 140) % WORLD_W + WORLD_W) % WORLD_W;
      x = clamp(x, w / 2 + 8, WORLD_W - w / 2 - 8);
    }
    const type = pickType(diff, altitude);
    const speed = type === "moving" ? 42 + Math.random() * 34 + diff * 22 : 0;
    addPlatform({
      x,
      y: genY,
      w,
      type,
      speed,
      orb: genIndex >= 3 && Math.random() < 0.3,
      index: genIndex
    });
    genX = x;
    genW = w;
    lastType = type;
  }

  function ensurePlatforms() {
    const top = camY + visibleH + 260;
    let guard = 0;
    while (genY < top && guard < 40) {
      generateNext();
      guard += 1;
    }
  }

  function prunePlatforms() {
    const floor = camY - 80;
    if (platforms.length > 40 && platforms[0].y < floor) {
      platforms = platforms.filter((p) => p.y > floor || (p.breaking && p.breakT < 0.35));
    }
  }

  function heightMeters() {
    return Math.max(0, Math.floor(maxY / METER));
  }

  function currentScore() {
    return heightMeters() + orbScore;
  }

  function updateHud() {
    const score = currentScore();
    shell.setStat("score", score);
    shell.setStat("height", `${heightMeters()} m`);
    shell.setStat("best", Math.max(bestScore, score));
  }

  // ---------------------------------------------------------------------------
  // Efek
  // ---------------------------------------------------------------------------

  function burst(x, y, color, count, power = 1) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (30 + Math.random() * 130) * power;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.3 + Math.random() * 0.35,
        max: 0.65,
        size: 2 + Math.random() * 3,
        color
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Alur permainan
  // ---------------------------------------------------------------------------

  function resetWorld() {
    platforms = [];
    particles = [];
    trail = [];
    orbScore = 0;
    landed = 0;
    maxY = 0;
    shake = 0;
    flash = 0;
    genY = 0;
    genX = 200;
    genW = 120;
    genIndex = 0;
    lastType = "normal";
    addPlatform({ x: 200, y: 0, w: 120, type: "normal", index: 0 });
    camY = -visibleH * 0.62;
    player = { x: 200, y: PLAYER_R, vx: 0, vy: JUMP_V, r: PLAYER_R, tilt: 0 };
    ensurePlatforms();
    updateHud();
  }

  function newGame() {
    shell.audio.ensure();
    resetWorld();
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("LOMPAT!");
    shell.audio.sweep(360, 820, 0.28, "triangle", 0.03);
    shell.toast("LOMPAT TERUS KE ATAS · KUMPULKAN ORB", 1700);
    last = performance.now();
  }

  function bounce(platform) {
    landed += 1;
    let jump = JUMP_V;
    if (platform.type === "spring") {
      jump = SPRING_V;
      platform.anim = 1;
      burst(platform.x, platform.y + 8, "#ffd166", 14, 1.1);
      shell.audio.sweep(420, 1000, 0.22, "triangle", 0.03);
    } else if (platform.type === "fragile") {
      platform.dead = true;
      platform.breaking = true;
      platform.breakT = 0;
      burst(platform.x, platform.y, "#ff8c42", 10, 0.8);
      shell.audio.tone(260, 0.08, "square", 0.017);
    } else {
      shell.audio.tone(340 + (landed % 5) * 32, 0.05, "triangle", 0.016);
    }
    player.vy = jump;
  }

  function collectOrb(platform) {
    const orb = platform.orb;
    if (!orb || orb.taken) return;
    orb.taken = true;
    orbScore += 25;
    orbCount += 1;
    burst(platform.x, platform.y + 42, "#4fffb0", 14, 1);
    shell.audio.tone(880 + (orbCount % 4) * 60, 0.08, "sine", 0.022);
    updateHud();
  }

  function gameOver() {
    if (state !== "playing") return;
    state = "over";
    const score = currentScore();
    const meters = heightMeters();
    bestScore = Math.max(bestScore, score);
    bestHeight = Math.max(bestHeight, meters);
    storeSet(BEST_SCORE_KEY, bestScore);
    storeSet(BEST_HEIGHT_KEY, bestHeight);
    shake = 10;
    updateHud();
    shell.setStatus("JATUH");
    shell.audio.noise(0.3, 0.05, 420);
    shell.audio.sweep(300, 70, 0.45, "sawtooth", 0.04);
    shell.showOverlay({
      mode: "over",
      eyebrow: "GAME OVER",
      title: "JATUH!",
      text: `Skor ${score} · tinggi ${meters} m · ${orbCount} orb. Rekor skor ${bestScore} dan tinggi ${bestHeight} m.`,
      button: "MAIN LAGI",
      onClick: newGame
    });
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------

  function update(dt) {
    if (shake > 0) shake = Math.max(0, shake - dt * 32);
    if (flash > 0) flash = Math.max(0, flash - dt * 2.4);
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= 160 * dt;
    }
    for (const platform of platforms) {
      if (platform.anim > 0) platform.anim = Math.max(0, platform.anim - dt * 4);
      if (platform.breaking) {
        platform.breakT += dt;
      }
      if (platform.type === "moving" && !platform.breaking) {
        platform.x += platform.dir * platform.speed * dt;
        if (platform.x > WORLD_W + platform.w / 2) platform.x = -platform.w / 2;
        if (platform.x < -platform.w / 2) platform.x = WORLD_W + platform.w / 2;
      }
    }
    if (platforms.some((p) => p.breaking && p.breakT > 0.45)) {
      platforms = platforms.filter((p) => !(p.breaking && p.breakT > 0.45));
    }

    if (state !== "playing") return;

    // Gerak horizontal
    const dir = currentDir();
    if (dir !== 0) {
      player.vx += dir * MOVE_ACCEL * dt;
      player.vx = clamp(player.vx, -MAX_SPEED, MAX_SPEED);
    } else {
      player.vx *= Math.exp(-dt * 9);
      if (Math.abs(player.vx) < 4) player.vx = 0;
    }
    player.x += player.vx * dt;
    // Layar membungkus kiri-kanan
    player.x = ((player.x % WORLD_W) + WORLD_W) % WORLD_W;
    player.tilt = lerp(player.tilt, clamp(player.vx / MAX_SPEED, -1, 1) * 0.28, 1 - Math.exp(-dt * 10));

    // Fisika vertikal
    const prevBottom = player.y - player.r;
    player.vy -= GRAVITY * dt;
    player.y += player.vy * dt;
    const newBottom = player.y - player.r;

    if (player.vy < 0) {
      let best = null;
      for (const platform of platforms) {
        if (platform.dead && !platform.breaking) continue;
        if (platform.breaking) continue;
        if (prevBottom >= platform.y - 2 && newBottom <= platform.y) {
          const limit = platform.w / 2 + player.r * 0.55;
          if (wrapDist(player.x, platform.x) <= limit) {
            if (!best || platform.y > best.y) best = platform;
          }
        }
      }
      if (best) {
        player.y = best.y + player.r;
        if (best.y > maxY) {
          maxY = best.y;
          updateHud();
          ensurePlatforms();
        }
        bounce(best);
      }
    }

    // Orb
    for (const platform of platforms) {
      if (!platform.orb || platform.orb.taken) continue;
      const ox = platform.x;
      const oy = platform.y + 42;
      const dx = wrapDist(player.x, ox);
      const dy = Math.abs(player.y - oy);
      if (dx < player.r + 17 && dy < player.r + 20) collectOrb(platform);
    }

    // Kamera hanya naik
    const targetCam = player.y - player.r - visibleH * 0.62;
    if (targetCam > camY) camY = targetCam;
    ensurePlatforms();
    prunePlatforms();

    // Jejak pemain
    trail.unshift({ x: player.x, y: player.y });
    if (trail.length > 10) trail.pop();

    // Jatuh keluar layar
    if (player.y + player.r < camY) {
      flash = 1;
      gameOver();
    }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      scale = Math.min(W / WORLD_W, H / 640);
      offsetX = (W - WORLD_W * scale) / 2;
      visibleH = H / scale;
      bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, "#040912");
      bgGrad.addColorStop(0.5, "#061425");
      bgGrad.addColorStop(1, "#081b26");
      if (state !== "playing" && state !== "paused" && state !== "over") {
        camY = -visibleH * 0.62;
        ensurePlatforms();
      }
    });
  }

  function sy(worldY) {
    return H - (worldY - camY) * scale;
  }

  function sx(worldX) {
    return offsetX + worldX * scale;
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

  function drawBackground() {
    ctx.fillStyle = bgGrad || "#040912";
    ctx.fillRect(0, 0, W, H);

    // Bintang parallax
    ctx.save();
    for (const star of stars) {
      const sx2 = ((star.x + star.y * 0.3) % 1) * W;
      const rawY = star.y * H + camY * 0.12 * scale * star.size;
      const sy2 = ((rawY % H) + H) % H;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(elapsed * 1.3 + star.phase));
      ctx.globalAlpha = 0.2 + tw * 0.45;
      ctx.fillStyle = star.size > 1.5 ? "#ffd166" : star.size > 1.1 ? "#b388ff" : "#dff7ff";
      ctx.fillRect(sx2, sy2, star.size * 1.6, star.size * 1.6);
    }
    ctx.restore();

    // Siluet kota di bawah (parallax)
    const skylineShift = ((-camY * 0.06 * scale) % 160 + 160) % 160;
    ctx.save();
    ctx.fillStyle = "#0a1c29";
    for (let i = -1; i < Math.ceil(W / 80) + 1; i += 1) {
      const bx = i * 80 + skylineShift;
      const seed = ((i + 1000) * 37) % 11;
      const bh = 40 + seed * 6;
      ctx.fillRect(bx, H - bh, 62, bh);
      ctx.fillStyle = "rgba(94, 231, 255, .18)";
      for (let wy = H - bh + 8; wy < H - 8; wy += 12) {
        for (let wx = bx + 8; wx < bx + 54; wx += 14) {
          if ((wx + wy + i) % 3 === 0) ctx.fillRect(wx, wy, 4, 5);
        }
      }
      ctx.fillStyle = "#0a1c29";
    }
    ctx.restore();

    // Playfield
    const fieldW = WORLD_W * scale;
    ctx.fillStyle = "rgba(5, 14, 24, .55)";
    ctx.fillRect(offsetX, 0, fieldW, H);
    // grid horizontal halus
    ctx.save();
    ctx.strokeStyle = "rgba(79, 255, 176, .05)";
    ctx.lineWidth = 1;
    const step = 50 * scale;
    const offset = ((camY * scale) % step + step) % step;
    for (let y = H - offset; y > 0; y -= step) {
      ctx.beginPath();
      ctx.moveTo(offsetX, y);
      ctx.lineTo(offsetX + fieldW, y);
      ctx.stroke();
    }
    ctx.restore();

    // Garis tepi playfield
    ctx.save();
    ctx.shadowColor = "rgba(79, 255, 176, .5)";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "rgba(79, 255, 176, .35)";
    ctx.fillRect(offsetX - 1.5, 0, 3, H);
    ctx.fillRect(offsetX + fieldW - 1.5, 0, 3, H);
    ctx.restore();
  }

  function drawPlatform(platform) {
    let py = sy(platform.y);
    const pw = Math.max(8, platform.w * scale);
    const ph = Math.max(8, 13 * scale);
    const px = sx(platform.x) - pw / 2;
    if (py < -60 || py > H + 60) return;
    let alpha = 1;
    let drop = 0;
    if (platform.breaking) {
      drop = platform.breakT * platform.breakT * 520 * scale;
      alpha = clamp(1 - platform.breakT / 0.42, 0, 1);
    }
    py += drop;
    const colors = {
      normal: "#4fffb0",
      moving: "#5ee7ff",
      fragile: "#ff8c42",
      spring: "#ffd166"
    };
    const color = colors[platform.type] || colors.normal;
    ctx.save();
    ctx.globalAlpha = alpha;
    // pegas
    if (platform.type === "spring") {
      const compress = platform.anim * 6 * scale;
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = Math.max(1.5, 2.4 * scale);
      ctx.shadowColor = "#ffd166";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      const cx = sx(platform.x);
      const base = py - 1;
      const top = base - (10 * scale - compress);
      ctx.moveTo(cx - 8 * scale, base);
      ctx.lineTo(cx + 6 * scale, base - (3 * scale - compress * 0.4));
      ctx.lineTo(cx - 6 * scale, base - (6 * scale - compress * 0.7));
      ctx.lineTo(cx + 1 * scale, top);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    // badan platform
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = "rgba(6, 18, 28, .92)";
    roundRect(px, py, pw, ph, ph / 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    roundRect(px, py, pw, ph, ph / 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // highlight atas
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha * 0.85;
    roundRect(px + pw * 0.08, py + ph * 0.18, pw * 0.84, Math.max(1.5, ph * 0.22), ph * 0.11);
    ctx.fill();
    // motif khusus
    if (platform.type === "fragile") {
      ctx.strokeStyle = "rgba(255, 140, 66, .7)";
      ctx.lineWidth = Math.max(1, 1.5 * scale);
      ctx.beginPath();
      ctx.moveTo(px + pw * 0.3, py + ph * 0.5);
      ctx.lineTo(px + pw * 0.42, py + ph * 0.85);
      ctx.lineTo(px + pw * 0.58, py + ph * 0.5);
      ctx.lineTo(px + pw * 0.72, py + ph * 0.85);
      ctx.stroke();
    } else if (platform.type === "moving") {
      ctx.fillStyle = "rgba(94, 231, 255, .8)";
      const cx = px + pw / 2;
      const cy = py + ph / 2;
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + sign * pw * 0.2, cy);
        ctx.lineTo(cx + sign * pw * 0.28, cy - ph * 0.25);
        ctx.lineTo(cx + sign * pw * 0.28, cy + ph * 0.25);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.globalAlpha = alpha;
    if (platform.orb && !platform.orb.taken) {
      const ox = sx(platform.x);
      const oy = sy(platform.y + 42);
      const pulse = 0.8 + Math.sin(elapsed * 5 + platform.index) * 0.2;
      ctx.shadowColor = "#4fffb0";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#4fffb0";
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(4, 6.5 * scale * pulse), 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(6, 18, 28, .8)";
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(2, 2.8 * scale), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      const px = sx(p.x);
      const py = sy(p.y);
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.5, p.size * scale * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayer() {
    if (state === "menu" || state === "over") return;
    // Jejak
    for (let i = trail.length - 1; i >= 0; i -= 1) {
      const point = trail[i];
      const px = sx(point.x);
      const py = sy(point.y);
      ctx.globalAlpha = (1 - i / trail.length) * 0.2;
      ctx.fillStyle = "#4fffb0";
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2, player.r * scale * (0.75 - i * 0.045)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const px = sx(player.x);
    const py = sy(player.y);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(player.tilt);
    const r = player.r * scale;
    ctx.shadowColor = "#4fffb0";
    ctx.shadowBlur = 20;
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.15, 0, 0, r);
    grad.addColorStop(0, "#f2fffb");
    grad.addColorStop(0.55, "#5ee7ff");
    grad.addColorStop(1, "#12a98a");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Mata
    ctx.fillStyle = "#082026";
    const eyeShift = clamp(player.vx / MAX_SPEED, -1, 1) * r * 0.16;
    ctx.beginPath();
    ctx.arc(-r * 0.3 + eyeShift, -r * 0.12, r * 0.17, 0, Math.PI * 2);
    ctx.arc(r * 0.26 + eyeShift, -r * 0.12, r * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-r * 0.26 + eyeShift, -r * 0.17, r * 0.06, 0, Math.PI * 2);
    ctx.arc(r * 0.3 + eyeShift, -r * 0.17, r * 0.06, 0, Math.PI * 2);
    ctx.fill();
    // Senyum
    ctx.strokeStyle = "#082026";
    ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.beginPath();
    ctx.arc(0, r * 0.12, r * 0.28, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake > 0.2) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawBackground();
    for (const platform of platforms) drawPlatform(platform);
    drawParticles();
    drawPlayer();
    ctx.restore();
    if (flash > 0) {
      ctx.fillStyle = `rgba(255, 92, 108, ${flash * 0.22})`;
      ctx.fillRect(0, 0, W, H);
    }
    // Indikator ketinggian di kanan atas playfield
    if (state !== "menu") {
      ctx.save();
      ctx.fillStyle = "rgba(234, 252, 255, .55)";
      ctx.font = `800 ${Math.max(9, Math.round(10 * Math.min(1.4, scale)))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "right";
      ctx.fillText(`${heightMeters()} m`, offsetX + WORLD_W * scale - 8, 22);
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Alur, pause, input
  // ---------------------------------------------------------------------------

  function togglePause() {
    if (state === "paused") {
      state = "playing";
      shell.hideOverlay();
      shell.setStatus("LOMPAT!");
      last = performance.now();
      return;
    }
    if (state !== "playing") return;
    state = "paused";
    keyDir = 0;
    touchDir = 0;
    pointerDirs.clear();
    leftBtn.classList.remove("held");
    rightBtn.classList.remove("held");
    shell.showOverlay({
      mode: "pause",
      eyebrow: "PAUSE",
      title: "PAUSE",
      text: `Skor ${currentScore()} · tinggi ${heightMeters()} m. Tekan P atau Escape untuk melanjutkan.`,
      button: "LANJUT",
      onClick: togglePause
    });
    shell.setStatus("PAUSE");
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
    if (event.code === "ArrowLeft" || event.code === "KeyA") {
      event.preventDefault();
      keyDir = -1;
    } else if (event.code === "ArrowRight" || event.code === "KeyD") {
      event.preventDefault();
      keyDir = 1;
    }
  });

  window.addEventListener("keyup", (event) => {
    if (((event.code === "ArrowLeft" || event.code === "KeyA") && keyDir === -1)
      || ((event.code === "ArrowRight" || event.code === "KeyD") && keyDir === 1)) {
      keyDir = 0;
    }
  });

  window.addEventListener("blur", () => {
    keyDir = 0;
    touchDir = 0;
    pointerDirs.clear();
    leftBtn.classList.remove("held");
    rightBtn.classList.remove("held");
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
    resetWorld();
    shell.showOverlay({
      mode: "start",
      eyebrow: "LOMPAT / 30",
      title: "NEON JUMPER",
      text: "Karakter neon memantul otomatis di platform. Gerakkan kiri-kanan untuk mendarat di platform berikutnya, kumpulkan orb energi, dan naik setinggi mungkin. Platform oranye rapuh, platform cyan bergerak, dan pegas emas melompat lebih tinggi.",
      button: "MULAI",
      onClick: newGame
    });
    shell.setStatus("SIAP");
    last = performance.now();
    requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------------------
  // Debug
  // ---------------------------------------------------------------------------

  const snapshot = () => ({
    state,
    score: currentScore(),
    height: heightMeters(),
    orbScore,
    orbs: orbCount,
    landed,
    player: {
      x: Math.round(player.x * 10) / 10,
      y: Math.round(player.y * 10) / 10,
      vx: Math.round(player.vx),
      vy: Math.round(player.vy)
    },
    platforms: platforms.length,
    camY: Math.round(camY),
    maxY: Math.round(maxY),
    bestScore,
    bestHeight
  });

  const debug = () => snapshot();
  debug.restart = () => {
    newGame();
    return snapshot();
  };
  debug.fall = () => {
    if (state === "playing") {
      player.y = camY - player.r - 30;
      gameOver();
    }
    return snapshot();
  };
  debug.climbTo = (meters) => {
    if (state !== "playing") newGame();
    const targetY = Math.max(0, Number(meters) || 0) * METER;
    maxY = Math.max(maxY, targetY);
    genY = Math.max(genY, targetY);
    camY = Math.max(camY, targetY - visibleH * 0.62);
    ensurePlatforms();
    const below = platforms
      .filter((p) => !p.dead && !p.breaking && p.y <= targetY + 70)
      .sort((a, b) => b.y - a.y)[0];
    const spot = below || addPlatform({ x: 200, y: targetY, w: 100, type: "normal", index: genIndex + 1 });
    player.x = spot.x;
    player.y = spot.y + player.r + 2;
    player.vx = 0;
    player.vy = JUMP_V;
    camY = Math.max(camY, player.y - visibleH * 0.62);
    updateHud();
    return snapshot();
  };
  debug.setInput = (dir) => {
    touchDir = clamp(Number(dir) || 0, -1, 1);
    return snapshot();
  };
  for (const key of ["state", "score", "height", "orbScore", "platforms", "bestScore", "bestHeight", "camY"]) {
    Object.defineProperty(debug, key, { get: () => snapshot()[key] });
  }
  window.__jumperDebug = debug;

  window.addEventListener("resize", resize);
  init();
})();
