(() => {
  "use strict";

  const { clamp, lerp, num, storeSet } = Arcade;

  const BEST_SCORE_KEY = "classicGame.lompatBatuNeon.bestScore";
  const BEST_LEVEL_KEY = "classicGame.lompatBatuNeon.bestLevel";
  const WORLD_W = 760;
  const START_X = 72;
  const STONE_X = 486;
  const STONE_W = 126;
  const STONE_CENTER = STONE_X + STONE_W / 2;
  const CRASH_X = STONE_X - 16;
  const QUALITY = {
    perfect: { label: "PERFECT!", color: "#ffd166", base: 300 },
    good: { label: "BAGUS!", color: "#4fffb0", base: 150 },
    ok: { label: "CUKUP", color: "#5ee7ff", base: 50 }
  };

  let shell;
  let ctx;
  let W = 900;
  let H = 700;
  let scale = 1;
  let offsetX = 0;
  let groundY = 470;

  let state = "menu";
  let phase = "run";
  let last = performance.now();
  let elapsed = 0;

  let score = 0;
  let lives = 3;
  let level = 1;
  let bestScore = num(BEST_SCORE_KEY, 0);
  let bestLevel = num(BEST_LEVEL_KEY, 0);
  let combo = 0;

  let cfg = { stoneH: 88, zoneLen: 152, speed: 290, jumpDur: 0.62 };
  let px = START_X;
  let py = 0;
  let zoneStart = 0;
  let zoneEnd = 0;
  let sweetX = 0;

  let phaseTime = 0;
  let phaseTotal = 0;
  let jump = null;
  let crashKind = null;
  let shake = 0;
  let flash = 0;
  let landGlow = 0;
  let runStartAt = 0;
  let lastQuality = null;
  let particles = [];
  let floats = [];
  let jumpBtn;
  let pressedTimer = null;

  shell = Arcade.createShell({
    game: "lompatBatuNeon",
    brand: "LOMPAT BATU<span>NEON</span>",
    title: "LOMPAT BATU NEON",
    footer: "LOMPAT BATU NEON · NIAS / 33",
    accent: "#ff8c42",
    status: "SIAP",
    hint: "<kbd>Space</kbd>, klik, atau ketuk untuk melompat saat pelari masuk zona takeoff · tombol <b>LOMPAT</b> di HP · <kbd>P</kbd> pause",
    stats: [
      { key: "score", label: "SKOR", value: "0" },
      { key: "lives", label: "NYAWA", value: "3", className: "accent-cyan" },
      { key: "level", label: "LEVEL", value: "1", className: "accent-mint" },
      { key: "best", label: "REKOR", value: String(bestScore) }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  ctx = shell.canvas.getContext("2d");

  // Tombol LOMPAT on-screen
  const controls = document.createElement("div");
  controls.className = "lb-controls";
  jumpBtn = document.createElement("button");
  jumpBtn.type = "button";
  jumpBtn.className = "lb-jump";
  jumpBtn.innerHTML = '<b>LOMPAT</b><span class="lb-tag">SPACE</span>';
  jumpBtn.setAttribute("aria-label", "Lompat");
  controls.appendChild(jumpBtn);
  shell.ui.appendChild(controls);

  jumpBtn.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    pressJump();
    jumpBtn.classList.add("pressed");
    clearTimeout(pressedTimer);
    pressedTimer = setTimeout(() => jumpBtn.classList.remove("pressed"), 130);
  });
  jumpBtn.addEventListener("click", (event) => {
    event.preventDefault();
    jumpBtn.blur();
  });

  // ---------------------------------------------------------------------------
  // Konfigurasi level
  // ---------------------------------------------------------------------------

  function configFor(lv) {
    const k = lv - 1;
    return {
      stoneH: Math.min(238, 88 + k * 10),
      zoneLen: Math.max(76, 152 - k * 6.5),
      speed: Math.min(420, 290 + k * 11),
      jumpDur: 0.62
    };
  }

  function applyConfig() {
    cfg = configFor(level);
    zoneEnd = STONE_X - 26;
    zoneStart = zoneEnd - cfg.zoneLen;
    sweetX = (zoneStart + zoneEnd) / 2;
  }

  // ---------------------------------------------------------------------------
  // Efek
  // ---------------------------------------------------------------------------

  function burst(x, y, color, count, power = 1) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (40 + Math.random() * 140) * power;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + 40 * power,
        life: 0.35 + Math.random() * 0.4,
        max: 0.75,
        size: 2 + Math.random() * 3,
        color
      });
    }
  }

  function addFloat(text, x, y, color) {
    floats.push({ text, x, y, color, life: 1, max: 1 });
  }

  // ---------------------------------------------------------------------------
  // Alur permainan
  // ---------------------------------------------------------------------------

  function updateHud() {
    shell.setStat("score", score);
    shell.setStat("lives", lives, { urgent: lives <= 1 });
    shell.setStat("level", level);
    shell.setStat("best", Math.max(bestScore, score));
  }

  function startRun() {
    applyConfig();
    px = START_X;
    py = 0;
    phase = "run";
    phaseTime = 0;
    phaseTotal = 0;
    jump = null;
    crashKind = null;
    runStartAt = performance.now();
    jumpBtn.classList.add("is-live");
    jumpBtn.classList.remove("is-hot");
  }

  function newGame() {
    shell.audio.ensure();
    score = 0;
    lives = 3;
    level = 1;
    combo = 0;
    particles = [];
    floats = [];
    shake = 0;
    flash = 0;
    lastQuality = null;
    startRun();
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("LOMPAT!");
    updateHud();
    shell.audio.sweep(360, 780, 0.28, "triangle", 0.03);
    shell.toast("TEKAN SAAT PELARI MASUK ZONA ORANYE", 1700);
    last = performance.now();
  }

  function pressJump() {
    if (state !== "playing" || phase !== "run") return;
    const half = cfg.zoneLen / 2;
    const rel = Math.abs(px - sweetX) / half;
    if (rel > 1) {
      failRun(px < sweetX ? "early" : "late");
      return;
    }
    let quality = "ok";
    if (rel <= 0.34) quality = "perfect";
    else if (rel <= 0.68) quality = "good";
    const info = QUALITY[quality];
    let points = info.base;
    if (quality === "perfect") points += Math.min(200, combo * 50);
    else if (quality === "good") points += Math.min(100, combo * 25);
    if (quality === "perfect" || quality === "good") combo += 1;
    else combo = 0;
    score += points;
    lastQuality = quality;
    addFloat(`+${points}${combo > 1 && quality !== "ok" ? ` · x${combo}` : ""}`, STONE_CENTER, cfg.stoneH + 62, info.color);
    phase = "jump";
    phaseTime = 0;
    jump = {
      fromX: px,
      fromY: 0,
      toX: STONE_CENTER,
      toY: cfg.stoneH,
      dur: cfg.jumpDur,
      peak: Math.max(cfg.stoneH * 0.5, 64) + 44,
      quality
    };
    jumpBtn.classList.remove("is-live", "is-hot");
    shell.audio.sweep(300, quality === "perfect" ? 980 : 720, 0.2, "triangle", 0.03);
    if (quality === "perfect") shell.audio.tone(1180, 0.12, "sine", 0.022, 0.12);
    updateHud();
  }

  function failRun(kind) {
    crashKind = kind;
    phase = "crash";
    phaseTime = 0;
    phaseTotal = 0.95;
    combo = 0;
    lives = Math.max(0, lives - 1);
    shake = 13;
    flash = 1;
    burst(STONE_X - 4, cfg.stoneH * 0.4, "#ff5c6c", 22, 1.3);
    addFloat(kind === "early" ? "TERLALU CEPAT" : "MENABRAK BATU", STONE_X - 40, cfg.stoneH * 0.55 + 40, "#ff5c6c");
    jumpBtn.classList.remove("is-live", "is-hot");
    shell.audio.noise(0.32, 0.05, 380);
    shell.audio.sweep(300, 70, 0.5, "sawtooth", 0.04);
    shell.toast(kind === "early" ? "TERLALU CEPAT!" : "MENABRAK BATU!", 1000);
    updateHud();
  }

  function finishCrash() {
    if (lives <= 0) {
      gameOver();
      return;
    }
    shell.setStatus("LOMPAT!");
    shell.toast(`NYAWA ${lives} · COBA LAGI`, 1100);
    startRun();
  }

  function land() {
    phase = "landed";
    phaseTime = 0;
    phaseTotal = 0.85;
    px = jump.toX;
    py = jump.toY;
    const info = QUALITY[jump.quality];
    landGlow = 1;
    shake = Math.max(shake, 3);
    burst(STONE_CENTER, cfg.stoneH, info.color, 16, 0.8);
    shell.audio.tone(jump.quality === "perfect" ? 920 : 700, 0.12, "triangle", 0.026);
    jump = null;
    jumpBtn.classList.remove("is-live", "is-hot");
  }

  function nextLevel() {
    level += 1;
    bestLevel = Math.max(bestLevel, level - 1);
    storeSet(BEST_LEVEL_KEY, bestLevel);
    shell.setStatus("LEVEL " + level);
    shell.toast(`LEVEL ${level} · BATU LEBIH TINGGI`, 1400);
    shell.audio.tone(760, 0.1, "triangle", 0.024);
    startRun();
    updateHud();
  }

  function gameOver() {
    state = "over";
    jumpBtn.classList.remove("is-live", "is-hot");
    bestScore = Math.max(bestScore, score);
    bestLevel = Math.max(bestLevel, level);
    storeSet(BEST_SCORE_KEY, bestScore);
    storeSet(BEST_LEVEL_KEY, bestLevel);
    updateHud();
    shell.setStatus("SELESAI");
    shell.showOverlay({
      mode: "over",
      eyebrow: "GAME OVER",
      title: "NYAWA HABIS",
      text: `Skor ${score.toLocaleString("id-ID")} · level ${level} · rekor ${bestScore.toLocaleString("id-ID")} dan level ${bestLevel}. Lompat tepat di tengah zona untuk PERFECT dan combo.`,
      button: "MAIN LAGI",
      onClick: newGame
    });
    shell.audio.sweep(320, 70, 0.6, "sawtooth", 0.045);
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------

  function update(dt) {
    if (shake > 0) shake = Math.max(0, shake - dt * 32);
    if (flash > 0) flash = Math.max(0, flash - dt * 2.2);
    if (landGlow > 0) landGlow = Math.max(0, landGlow - dt * 1.6);
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= 260 * dt;
    }
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const f = floats[i];
      f.life -= dt;
      f.y += dt * 26;
      if (f.life <= 0) floats.splice(i, 1);
    }
    if (state !== "playing") return;
    phaseTime += dt;
    if (phase === "run") {
      px += cfg.speed * dt;
      const inZone = px >= zoneStart && px <= zoneEnd;
      jumpBtn.classList.toggle("is-hot", inZone);
      if (px >= CRASH_X) {
        failRun("late");
      }
    } else if (phase === "jump" && jump) {
      const t = clamp(phaseTime / jump.dur, 0, 1);
      px = lerp(jump.fromX, jump.toX, t);
      py = lerp(jump.fromY, jump.toY, t) + 4 * jump.peak * t * (1 - t);
      if (t >= 1) land();
    } else if (phase === "landed") {
      if (phaseTime >= phaseTotal) nextLevel();
    } else if (phase === "crash") {
      if (crashKind === "early") {
        px = lerp(px, STONE_X - 26, Math.min(1, dt * 10));
      }
      py = Math.max(0, py - dt * 180);
      if (phaseTime >= phaseTotal) finishCrash();
    }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      scale = Math.min(W / WORLD_W, H / 430);
      offsetX = (W - WORLD_W * scale) / 2;
      groundY = Math.round(H * 0.68);
    });
  }

  function drawSky() {
    const horizon = groundY;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#0b0724");
    sky.addColorStop(0.42, "#2a1044");
    sky.addColorStop(0.72, "#701c46");
    sky.addColorStop(0.92, "#d24a35");
    sky.addColorStop(1, "#ff8c42");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon);

    // Bintang
    ctx.save();
    for (let i = 0; i < 46; i += 1) {
      const sx = ((i * 173.3) % 100) / 100 * W;
      const sy = ((i * 61.7) % 100) / 100 * horizon * 0.62;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(elapsed * 1.4 + i));
      ctx.globalAlpha = 0.25 + tw * 0.4;
      ctx.fillStyle = i % 5 === 0 ? "#ffd166" : "#dff7ff";
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.restore();

    // Matahari senja
    const sunX = W * 0.73;
    const sunY = horizon - Math.min(H * 0.26, 200);
    const sunR = Math.max(42, Math.min(W, H) * 0.085);
    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 3.4);
    glow.addColorStop(0, "rgba(255, 190, 110, .5)");
    glow.addColorStop(0.4, "rgba(255, 120, 80, .2)");
    glow.addColorStop(1, "rgba(255, 120, 80, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - sunR * 3.4, sunY - sunR * 3.4, sunR * 6.8, sunR * 6.8);
    const sun = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sun.addColorStop(0, "#ffe08a");
    sun.addColorStop(0.55, "#ff9d4d");
    sun.addColorStop(1, "#ff5c6c");
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Awan parallax
    ctx.save();
    for (let i = 0; i < 4; i += 1) {
      const span = W + 320;
      const travel = ((elapsed * (5 + i * 2) + i * 260) % span);
      const cx = W + 120 - travel;
      const cy = horizon * (0.24 + i * 0.1);
      const cw = 90 + i * 26;
      ctx.globalAlpha = 0.14 + (i % 2) * 0.05;
      ctx.fillStyle = i % 2 ? "#ffd9c2" : "#b388ff";
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, cw * 0.22, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cw * 0.42, cy - cw * 0.1, cw * 0.55, cw * 0.18, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - cw * 0.46, cy + cw * 0.03, cw * 0.48, cw * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Bukit berlapis
    const hills = [
      { color: "#2a1238", amp: 0.1, freq: 0.006, off: 0, alpha: 0.9 },
      { color: "#1b0c2c", amp: 0.075, freq: 0.009, off: 140, alpha: 0.95 },
      { color: "#120a20", amp: 0.05, freq: 0.013, off: 300, alpha: 1 }
    ];
    for (const hill of hills) {
      ctx.fillStyle = hill.color;
      ctx.globalAlpha = hill.alpha;
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      for (let x = 0; x <= W; x += 16) {
        const y = horizon - (0.35 + Math.sin(x * hill.freq + hill.off) * 0.5 + Math.sin(x * hill.freq * 2.3 + hill.off * 0.5) * 0.18) * horizon * hill.amp * 2.2;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, horizon);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Siluet pohon kelapa
    const palms = [0.08, 0.24, 0.9, 0.97];
    ctx.save();
    ctx.fillStyle = "#0c0816";
    ctx.strokeStyle = "#0c0816";
    for (let i = 0; i < palms.length; i += 1) {
      const bx = palms[i] * W;
      const by = horizon + 2;
      const height = 66 + (i % 2) * 26;
      const lean = (i % 2 ? 1 : -1) * 14;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + lean * 0.4, by - height * 0.6, bx + lean, by - height);
      ctx.stroke();
      ctx.lineWidth = 3;
      for (let f = 0; f < 5; f += 1) {
        const angle = -Math.PI * 0.9 + f * (Math.PI * 0.45) + (i % 2 ? 0.2 : -0.2);
        const tx = bx + lean + Math.cos(angle) * 30;
        const ty = by - height + Math.sin(angle) * 22 + 6;
        ctx.beginPath();
        ctx.moveTo(bx + lean, by - height);
        ctx.quadraticCurveTo(bx + lean + Math.cos(angle) * 18, by - height - 10, tx, ty);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawGround() {
    const grad = ctx.createLinearGradient(0, groundY, 0, H);
    grad.addColorStop(0, "#18222c");
    grad.addColorStop(0.25, "#0e151d");
    grad.addColorStop(1, "#04070b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, groundY, W, H - groundY);
    // Garis tanah neon
    ctx.save();
    ctx.shadowColor = "rgba(255, 140, 66, .55)";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "rgba(255, 140, 66, .65)";
    ctx.fillRect(offsetX, groundY - 1, WORLD_W * scale, 2.5);
    ctx.restore();
    // Tekstur tanah
    ctx.fillStyle = "rgba(255, 209, 102, .05)";
    for (let i = 0; i < 30; i += 1) {
      const gx = offsetX + ((i * 97.3) % WORLD_W) * scale;
      const gy = groundY + 12 + ((i * 53.7) % Math.max(20, H - groundY - 20));
      ctx.fillRect(gx, gy, 3, 2);
    }
  }

  function worldTransform() {
    ctx.save();
    ctx.translate(offsetX, groundY);
    ctx.scale(scale, scale);
  }

  function drawStone() {
    const h = cfg.stoneH;
    const cx = STONE_CENTER;
    const tiers = [
      { frac: 0.3, width: STONE_W + 42 },
      { frac: 0.34, width: STONE_W + 20 },
      { frac: 0.36, width: STONE_W }
    ];
    let bottom = 0;
    for (let i = 0; i < tiers.length; i += 1) {
      const tier = tiers[i];
      const th = h * tier.frac;
      const top = bottom + th;
      const w = tier.width;
      ctx.save();
      const grad = ctx.createLinearGradient(0, -top, 0, -bottom);
      grad.addColorStop(0, "#232f3d");
      grad.addColorStop(1, "#0d141d");
      ctx.fillStyle = grad;
      roundRect(cx - w / 2, -top, w, th + 1, 8);
      ctx.fill();
      ctx.strokeStyle = "rgba(94, 231, 255, .16)";
      ctx.lineWidth = 2;
      roundRect(cx - w / 2, -top, w, th + 1, 8);
      ctx.stroke();
      // garis batu
      ctx.strokeStyle = "rgba(0, 0, 0, .35)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - w / 2 + 6, -top + th * 0.5);
      ctx.lineTo(cx + w / 2 - 6, -top + th * 0.5);
      ctx.moveTo(cx - 16 + i * 10, -top + 2);
      ctx.lineTo(cx - 16 + i * 10, -top + th * 0.5);
      ctx.moveTo(cx + 22 - i * 8, -top + th * 0.5);
      ctx.lineTo(cx + 22 - i * 8, -bottom - 2);
      ctx.stroke();
      ctx.restore();
      bottom = top;
    }
    // Puncak batu menyala
    const topW = STONE_W;
    ctx.save();
    ctx.shadowColor = "#ff8c42";
    ctx.shadowBlur = 16 + landGlow * 26;
    ctx.fillStyle = landGlow > 0.05 ? "#ffd166" : "#ff8c42";
    ctx.fillRect(cx - topW / 2 + 4, -h - 2, topW - 8, 4 + landGlow * 2);
    ctx.restore();
    // Ornamen spiral khas
    ctx.save();
    ctx.strokeStyle = "rgba(255, 209, 102, .35)";
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 2; i += 1) {
      const oy = -h * (0.46 + i * 0.24);
      const ox = cx + (i === 0 ? -22 : 24);
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 2.4; a += 0.25) {
        const r = 3 + a * 2.6;
        const sx = ox + Math.cos(a) * r;
        const sy = oy + Math.sin(a) * r * 0.8;
        if (a === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawZone() {
    if (phase !== "run" && state === "playing") return;
    // pita zona di tanah
    const segments = [
      { from: zoneStart, to: sweetX - cfg.zoneLen * 0.34, color: "rgba(94, 231, 255, .34)" },
      { from: sweetX - cfg.zoneLen * 0.34, to: sweetX - cfg.zoneLen * 0.17, color: "rgba(79, 255, 176, .42)" },
      { from: sweetX - cfg.zoneLen * 0.17, to: sweetX + cfg.zoneLen * 0.17, color: "rgba(255, 209, 102, .65)" },
      { from: sweetX + cfg.zoneLen * 0.17, to: sweetX + cfg.zoneLen * 0.34, color: "rgba(79, 255, 176, .42)" },
      { from: sweetX + cfg.zoneLen * 0.34, to: zoneEnd, color: "rgba(94, 231, 255, .34)" }
    ];
    for (const seg of segments) {
      ctx.fillStyle = seg.color;
      ctx.fillRect(seg.from, -5, seg.to - seg.from, 5);
    }
    ctx.fillStyle = "rgba(255, 209, 102, .85)";
    ctx.fillRect(sweetX - 1.5, -12, 3, 12);
    ctx.save();
    ctx.fillStyle = "rgba(234, 252, 255, .55)";
    ctx.font = "800 12px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ZONA TAKE OFF", (zoneStart + zoneEnd) / 2, 16);
    ctx.restore();
  }

  function drawRunner(x, wy, mode, t) {
    const y = -wy;
    const running = mode === "run";
    const airborne = mode === "jump" || mode === "crash";
    const cycle = t * 13;
    const legSwing = running ? Math.sin(cycle) * 13 : airborne ? 10 : 2;
    const armSwing = running ? Math.cos(cycle) * 12 : airborne ? -16 : 0;
    const bob = running ? Math.abs(Math.sin(cycle)) * 3 : 0;
    ctx.save();
    ctx.translate(x, y);
    // bayangan
    if (wy < 4) {
      ctx.fillStyle = "rgba(0, 0, 0, .35)";
      ctx.beginPath();
      ctx.ellipse(0, 2, 20, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.translate(0, -bob);
    // jejak lari
    if (running) {
      ctx.strokeStyle = "rgba(255, 209, 102, .28)";
      ctx.lineWidth = 3;
      for (let i = 1; i <= 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(-20 - i * 12, -30 - i * 4 + Math.sin(cycle - i) * 4);
        ctx.lineTo(-32 - i * 12, -30 - i * 4 + Math.sin(cycle - i) * 4);
        ctx.stroke();
      }
    }
    // kaki
    ctx.strokeStyle = "#eafcff";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4, -28);
    ctx.lineTo(-4 + legSwing, -4);
    ctx.moveTo(4, -28);
    ctx.lineTo(4 - legSwing * 0.8, -4);
    ctx.stroke();
    // lengan
    ctx.strokeStyle = "#5ee7ff";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-9, -50);
    ctx.lineTo(-14 - armSwing, -36);
    ctx.moveTo(9, -50);
    ctx.lineTo(14 + armSwing, -36);
    ctx.stroke();
    // badan
    ctx.save();
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#ffd166";
    roundRect(-12, -60, 24, 34, 9);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(255, 255, 255, .25)";
    roundRect(-8, -56, 6, 22, 3);
    ctx.fill();
    // kepala
    ctx.fillStyle = "#ffe0a8";
    ctx.beginPath();
    ctx.arc(2, -70, 11, 0, Math.PI * 2);
    ctx.fill();
    // ikat kepala
    ctx.fillStyle = "#ff5c6c";
    ctx.fillRect(-9, -76, 22, 5);
    ctx.beginPath();
    ctx.moveTo(-9, -75);
    ctx.lineTo(-26, -70 + Math.sin(cycle * 1.5) * 3);
    ctx.lineTo(-9, -70);
    ctx.closePath();
    ctx.fill();
    // mata
    ctx.fillStyle = "#0b1a22";
    ctx.beginPath();
    ctx.arc(7, -71, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawParticlesWorld() {
    for (const p of particles) {
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, -p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of floats) {
      ctx.globalAlpha = clamp(f.life / f.max, 0, 1);
      ctx.fillStyle = f.color;
      ctx.font = "900 20px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(f.text, f.x, -f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawMeter() {
    if (state !== "playing") return;
    if (phase !== "run" && phase !== "jump") return;
    const barW = Math.min(W - 56, 420);
    const barH = 16;
    const bx = (W - barW) / 2;
    const by = Math.max(14, Math.min(groundY - cfg.stoneH * scale - 74, groundY - 120));
    const rangeStart = zoneStart - 42;
    const rangeEnd = zoneEnd + 8;
    const mapX = (worldX) => bx + clamp((worldX - rangeStart) / (rangeEnd - rangeStart), 0, 1) * barW;
    ctx.save();
    ctx.fillStyle = "rgba(5, 12, 20, .8)";
    roundRect(bx - 4, by - 4, barW + 8, barH + 8, 12);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 92, 108, .35)";
    roundRect(bx, by, barW, barH, 8);
    ctx.fill();
    // Zona CUKUP
    ctx.fillStyle = "rgba(94, 231, 255, .55)";
    ctx.fillRect(mapX(zoneStart), by, mapX(zoneEnd) - mapX(zoneStart), barH);
    // Zona BAGUS kiri & kanan
    ctx.fillStyle = "rgba(79, 255, 176, .75)";
    ctx.fillRect(mapX(zoneStart + cfg.zoneLen * 0.16), by, mapX(sweetX - cfg.zoneLen * 0.17) - mapX(zoneStart + cfg.zoneLen * 0.16), barH);
    ctx.fillRect(mapX(sweetX + cfg.zoneLen * 0.17), by, mapX(zoneEnd - cfg.zoneLen * 0.16) - mapX(sweetX + cfg.zoneLen * 0.17), barH);
    // Zona PERFECT
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(mapX(sweetX - cfg.zoneLen * 0.17), by, mapX(sweetX + cfg.zoneLen * 0.17) - mapX(sweetX - cfg.zoneLen * 0.17), barH);
    // Penanda posisi pelari
    const mx = mapX(px);
    const pulse = 1 + Math.sin(elapsed * 16) * 0.12;
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#ffffff";
    roundRect(mx - 3 * pulse, by - 7, 6 * pulse, barH + 14, 4);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Label
    ctx.font = "800 9px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(234, 252, 255, .55)";
    ctx.fillText("TIMING LOMPATAN", bx + barW / 2, by - 12);
    ctx.fillStyle = "rgba(6, 16, 24, .85)";
    ctx.font = "900 9px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText("PERFECT", bx + barW / 2, by + barH - 4);
    ctx.restore();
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
    drawSky();
    drawGround();
    worldTransform();
    drawStone();
    drawZone();
    drawParticlesWorld();
    if (state !== "menu") {
      const mode = phase === "run" ? "run" : phase === "jump" ? "jump" : phase === "crash" ? "crash" : "idle";
      drawRunner(px, py, mode, elapsed);
    }
    ctx.restore();
    drawMeter();
    ctx.restore();
    if (flash > 0) {
      ctx.fillStyle = `rgba(255, 92, 108, ${flash * 0.2})`;
      ctx.fillRect(0, 0, W, H);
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
    jumpBtn.classList.remove("is-hot");
    shell.showOverlay({
      mode: "pause",
      eyebrow: "PAUSE",
      title: "PAUSE",
      text: `Skor ${score.toLocaleString("id-ID")} · level ${level} · ${lives} nyawa. Tekan P atau Escape untuk melanjutkan.`,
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
    if (event.code === "Space" || event.code === "ArrowUp" || event.code === "KeyW") {
      event.preventDefault();
      if (event.repeat) return;
      pressJump();
    }
  }, { passive: false });

  shell.canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    pressJump();
  });
  shell.canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    elapsed += dt;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function init() {
    state = "menu";
    phase = "run";
    applyConfig();
    px = START_X;
    py = 0;
    resize();
    updateHud();
    shell.showOverlay({
      mode: "start",
      eyebrow: "TRADISI NIAS / 33",
      title: "LOMPAT BATU NEON",
      text: "Pelari berlari otomatis menuju batu bertingkat. Tekan LOMPAT saat pelari berada di zona take off; makin tengah, makin tinggi skor dan combo. Tiga nyawa untuk mencetak rekor tertinggi.",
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
    phase,
    score,
    lives,
    level,
    px: Math.round(px * 10) / 10,
    sweetX: Math.round(sweetX * 10) / 10,
    zoneStart: Math.round(zoneStart * 10) / 10,
    zoneEnd: Math.round(zoneEnd * 10) / 10,
    runTime: phase === "run" ? Math.round((performance.now() - runStartAt)) / 1000 : 0,
    takeoffWindow: Math.round((cfg.zoneLen / cfg.speed) * 1000) / 1000,
    combo,
    lastQuality,
    bestScore,
    bestLevel,
    stoneH: cfg.stoneH
  });

  const debug = () => snapshot();
  debug.pressAt = (kind = "perfect") => {
    if (state === "menu" || state === "over") newGame();
    else if (state === "paused") togglePause();
    if (phase !== "run") return snapshot();
    const half = cfg.zoneLen / 2;
    const offsets = { perfect: 0, good: half * 0.5, ok: half * 0.85, early: -half * 1.35, late: half * 1.6 };
    px = sweetX + (offsets[kind] ?? 0);
    pressJump();
    return snapshot();
  };
  debug.setPx = (value) => {
    if (state === "playing" && phase === "run") px = Number(value) || 0;
    return snapshot();
  };
  debug.restart = () => {
    newGame();
    return snapshot();
  };
  debug.finish = () => {
    if (state === "playing" && phase === "jump") {
      phaseTime = jump.dur;
      update(0);
    }
    return snapshot();
  };
  debug.skipPhase = () => {
    if (state === "playing") {
      if (phase === "landed") {
        phaseTime = phaseTotal;
        update(0);
      } else if (phase === "crash") {
        phaseTime = phaseTotal;
        update(0);
      } else if (phase === "jump" && jump) {
        phaseTime = jump.dur;
        update(0);
      }
    }
    return snapshot();
  };
  for (const key of ["state", "phase", "score", "lives", "level", "combo", "bestScore", "bestLevel"]) {
    Object.defineProperty(debug, key, { get: () => snapshot()[key] });
  }
  window.__lompatDebug = debug;

  window.addEventListener("resize", resize);
  init();
})();
