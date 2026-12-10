(() => {
  "use strict";

  const { clamp, num, storeSet, randInt } = Arcade;

  const BLOCK_H = 0.6;
  const BASE_WIDTH = 6;
  const PERFECT_EPS = 0.18;
  const BEST_HEIGHT_KEY = "classicGame.candiStack.bestHeight";
  const BEST_SCORE_KEY = "classicGame.candiStack.bestScore";

  let shell;
  let g;
  let W = 800;
  let H = 700;
  let scale = 90;
  let sy = 70;
  let camY = 0;
  let shake = 0;
  let elapsed = 0;
  let last = performance.now();

  let state = "menu";
  let blocks = [];
  let moving = null;
  let speed = 2.5;
  let score = 0;
  let perfects = 0;
  let bestHeight = num(BEST_HEIGHT_KEY, 0);
  let bestScore = num(BEST_SCORE_KEY, 0);

  let debris = [];
  let dust = [];
  let floats = [];
  let badgeEl;
  let badgeTimer = null;
  let dropTimer = null;

  shell = Arcade.createShell({
    game: "candiStack",
    brand: "CANDI<span>STACK</span>",
    title: "CANDI STACK",
    footer: "CANDI STACK · TIMING / 16",
    accent: "#ffd166",
    status: "SIAP",
    hint: "klik, ketuk, atau <kbd>Space</kbd> untuk menjatuhkan balok · <kbd>P</kbd> pause · <kbd>R</kbd> ulang",
    stats: [
      { key: "height", label: "TINGGI", value: "0" },
      { key: "score", label: "SKOR", value: "0", className: "accent-cyan" },
      { key: "perfect", label: "PERFECT", value: "0", className: "accent-mint" },
      { key: "best", label: "REKOR", value: String(bestScore) }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  g = shell.canvas.getContext("2d");

  badgeEl = document.createElement("div");
  badgeEl.className = "cs-badge";
  shell.ui.appendChild(badgeEl);

  const tapEl = document.createElement("div");
  tapEl.className = "cs-tap";
  tapEl.textContent = "KLIK / KETUK / SPASI UNTUK MENJATUHKAN";
  shell.ui.appendChild(tapEl);

  function showBadge(text, perfect = false) {
    badgeEl.textContent = text;
    badgeEl.className = `cs-badge show${perfect ? " perfect" : ""}`;
    clearTimeout(badgeTimer);
    badgeTimer = setTimeout(() => badgeEl.classList.remove("show"), 1000);
  }

  // ---------------------------------------------------------------------------
  // Alur
  // ---------------------------------------------------------------------------

  function newMoving(width) {
    const minX = -4.8 + width / 2;
    const maxX = 4.8 - width / 2;
    return {
      x: minX,
      dir: 1,
      width,
      speed: 2.5 * Math.pow(1.03, blocks.length - 1),
      minX,
      maxX
    };
  }

  function startGame() {
    clearTimeout(dropTimer);
    blocks = [{ x: 0, width: BASE_WIDTH }];
    camY = 0;
    score = 0;
    perfects = 0;
    debris = [];
    dust = [];
    floats = [];
    shake = 0;
    speed = 2.5;
    score = 0;
    perfects = 0;
    moving = newMoving(BASE_WIDTH);
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("SUSUN");
    updateHud();
    shell.audio.ensure();
    shell.toast("JATUHKAN TEPAT DI ATAS BALOK", 1400);
  }

  function backToMenu() {
    state = "menu";
    clearTimeout(dropTimer);
    blocks = [{ x: 0, width: BASE_WIDTH }];
    moving = null;
    camY = 0;
    score = 0;
    perfects = 0;
    debris = [];
    dust = [];
    floats = [];
    updateHud();
    shell.showOverlay({
      mode: "start",
      eyebrow: "TIMING / 16",
      title: "CANDI STACK",
      text: "Balok bergerak ke kiri dan kanan. Jatuhkan tepat di atas balok sebelumnya untuk menyusun candi setinggi mungkin. Bagian yang tidak bertumpu akan terpotong.",
      button: "MULAI",
      onClick: startGame
    });
    shell.setStatus("SIAP");
  }

  function updateHud() {
    const height = Math.max(0, blocks.length - 1);
    shell.setStat("height", height);
    shell.setStat("score", score);
    shell.setStat("perfect", perfects);
    shell.setStat("best", Math.max(bestScore, score));
  }

  function saveRecords() {
    const height = Math.max(0, blocks.length - 1);
    if (height > bestHeight) {
      bestHeight = height;
      storeSet(BEST_HEIGHT_KEY, bestHeight);
    }
    if (score > bestScore) {
      bestScore = score;
      storeSet(BEST_SCORE_KEY, bestScore);
    }
    updateHud();
  }

  function gameOver() {
    state = "over";
    saveRecords();
    shell.setStatus("RUNTUH");
    shell.audio.noise(0.4, 0.05, 420);
    shell.audio.sweep(300, 55, 0.55, "sawtooth", 0.045);
    clearTimeout(dropTimer);
    dropTimer = setTimeout(() => {
      shell.showOverlay({
        mode: "over",
        eyebrow: "CANDI RUNTUH",
        title: "SELESAI",
        text: `Tinggi ${Math.max(0, blocks.length - 1)} tingkat · skor ${score.toLocaleString("id-ID")} · ${perfects} perfect.\nRekor: ${bestHeight} tingkat · ${bestScore.toLocaleString("id-ID")} poin.`,
        button: "MAIN LAGI",
        onClick: startGame
      });
    }, 650);
  }

  function spawnDust(x, y, count = 12) {
    for (let i = 0; i < count; i += 1) {
      dust.push({
        x: x + (Math.random() - 0.5) * 0.6,
        y,
        vx: (Math.random() - 0.5) * 2.2,
        vy: Math.random() * 1.4,
        life: 0.4 + Math.random() * 0.4,
        max: 0.8,
        size: 0.03 + Math.random() * 0.05
      });
    }
  }

  function spawnDebris(x, y, width) {
    if (width <= 0.02) return;
    const pieces = Math.max(2, Math.round(width * 4));
    for (let i = 0; i < pieces; i += 1) {
      debris.push({
        x: x + (Math.random() - 0.5) * width,
        y,
        vx: (Math.random() - 0.5) * 2.4,
        vy: 0.4 + Math.random() * 1.8,
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 8,
        life: 0.8 + Math.random() * 0.5,
        max: 1.3,
        size: 0.06 + Math.random() * 0.09
      });
    }
  }

  function drop() {
    if (state !== "playing" || !moving) return;
    const prev = blocks[blocks.length - 1];
    const movingLeft = moving.x - moving.width / 2;
    const movingRight = moving.x + moving.width / 2;
    const prevLeft = prev.x - prev.width / 2;
    const prevRight = prev.x + prev.width / 2;
    const left = Math.max(movingLeft, prevLeft);
    const right = Math.min(movingRight, prevRight);
    const overlap = right - left;
    const y = blocks.length * BLOCK_H;

    if (overlap <= 0.001) {
      spawnDebris(moving.x, y, moving.width);
      shake = 10;
      moving = null;
      gameOver();
      return;
    }

    const perfect = Math.abs(moving.x - prev.x) < PERFECT_EPS;
    const width = perfect ? prev.width : overlap;
    const center = perfect ? moving.x : (left + right) / 2;

    if (!perfect) {
      if (left > movingLeft + 0.02) spawnDebris((movingLeft + left) / 2, y, left - movingLeft);
      if (movingRight > right + 0.02) spawnDebris((right + movingRight) / 2, y, movingRight - right);
    }

    blocks.push({ x: center, width });
    score += 10 + (perfect ? 50 : 0);
    if (perfect) {
      perfects += 1;
      showBadge("PERFECT +50", true);
      floats.push({ x: center, y, text: "PERFECT", life: 0.9, max: 0.9, color: "#4fffb0" });
      shell.audio.sweep(720, 1320, 0.24, "triangle", 0.03);
    } else {
      shell.audio.noise(0.09, 0.035, 700);
      shell.audio.tone(180, 0.08, "square", 0.02);
    }
    spawnDust(center, y, perfect ? 18 : 12);
    shake = perfect ? 3 : 5;
    updateHud();

    moving = newMoving(width);
    shell.audio.tone(320, 0.05, "triangle", 0.015);
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------

  function update(dt) {
    elapsed += dt;
    if (shake > 0) shake = Math.max(0, shake - dt * 26);

    if (state === "playing" && moving) {
      moving.x += moving.dir * moving.speed * dt;
      if (moving.x >= moving.maxX) {
        moving.x = moving.maxX;
        moving.dir = -1;
      } else if (moving.x <= moving.minX) {
        moving.x = moving.minX;
        moving.dir = 1;
      }
      const top = blocks.length * BLOCK_H;
      const visible = Math.max(4.5, (H - 150) / sy);
      const target = Math.max(0, top + 1.2 - visible);
      camY += (target - camY) * Math.min(1, dt * 4);
    }

    for (let i = debris.length - 1; i >= 0; i -= 1) {
      const piece = debris[i];
      piece.life -= dt;
      if (piece.life <= 0) {
        debris.splice(i, 1);
        continue;
      }
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.vy -= 4.8 * dt;
      piece.rot += piece.spin * dt;
    }
    for (let i = dust.length - 1; i >= 0; i -= 1) {
      const particle = dust[i];
      particle.life -= dt;
      if (particle.life <= 0) {
        dust.splice(i, 1);
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy -= 2.2 * dt;
    }
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const float = floats[i];
      float.life -= dt;
      float.y += dt * 0.5;
      if (float.life <= 0) floats.splice(i, 1);
    }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      scale = Math.min(W / 10.2, H / 7.4);
      sy = scale * 0.78;
    });
    const visible = Math.max(4.5, (H - 150) / sy);
    camY = Math.max(0, blocks.length * BLOCK_H + 1.2 - visible);
  }

  const sx = (x) => W / 2 + x * scale;
  const syOf = (y) => H - 74 - (y - camY) * sy;

  function drawBackground() {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#050a16");
    bg.addColorStop(0.5, "#0a0d1c");
    bg.addColorStop(1, "#140f12");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // Bintang
    for (let i = 0; i < 70; i += 1) {
      const x = ((i * 197) % 1000) / 1000 * W;
      const y = ((i * 331) % 520) / 1000 * H * 0.6;
      const twinkle = 0.3 + (Math.sin(elapsed * 1.6 + i) + 1) * 0.28;
      g.globalAlpha = twinkle;
      g.fillStyle = i % 7 === 0 ? "#ffd166" : "#bfe9ff";
      g.fillRect(x, y, 1.6, 1.6);
    }
    g.globalAlpha = 1;

    // Bulan
    const moonX = W * 0.8;
    const moonY = H * 0.19;
    const moonR = Math.min(W, H) * 0.075;
    const halo = g.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 3);
    halo.addColorStop(0, "rgba(255, 209, 102, .22)");
    halo.addColorStop(1, "rgba(255, 209, 102, 0)");
    g.fillStyle = halo;
    g.fillRect(moonX - moonR * 3, moonY - moonR * 3, moonR * 6, moonR * 6);
    g.fillStyle = "#ffe8b0";
    g.shadowColor = "rgba(255, 224, 150, .85)";
    g.shadowBlur = 28;
    g.beginPath();
    g.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = "rgba(210, 190, 150, .18)";
    g.beginPath();
    g.arc(moonX - moonR * 0.3, moonY - moonR * 0.2, moonR * 0.22, 0, Math.PI * 2);
    g.arc(moonX + moonR * 0.28, moonY + moonR * 0.3, moonR * 0.16, 0, Math.PI * 2);
    g.fill();

    // Siluet candi
    const offset = Math.min(160, camY * sy * 0.3);
    const baseY = H - 74 + offset;
    drawTemple(W * 0.16, baseY, scale * 1.3, "rgba(7, 10, 18, .92)");
    drawTemple(W * 0.84, baseY, scale * 1.1, "rgba(7, 10, 18, .88)");
    drawTemple(W * 0.5, baseY, scale * 0.8, "rgba(6, 9, 16, .8)");

    // Pohon
    for (let i = 0; i < 12; i += 1) {
      const x = (i / 11) * W + Math.sin(i * 3.1) * 26;
      const h = (30 + (i * 37) % 40) * (H / 700);
      g.fillStyle = "rgba(4, 8, 12, .85)";
      g.beginPath();
      g.moveTo(x, baseY - h);
      g.lineTo(x + h * 0.34, baseY);
      g.lineTo(x - h * 0.34, baseY);
      g.closePath();
      g.fill();
    }

    // Kabut
    const fog = g.createLinearGradient(0, H - 200, 0, H);
    fog.addColorStop(0, "rgba(4, 8, 14, 0)");
    fog.addColorStop(1, "rgba(4, 8, 14, .75)");
    g.fillStyle = fog;
    g.fillRect(0, H - 200, W, 200);
  }

  function drawTemple(cx, baseY, size, color) {
    g.fillStyle = color;
    const tiers = 5;
    for (let i = 0; i < tiers; i += 1) {
      const w = size * (1 - i * 0.15);
      const h = size * 0.16;
      g.fillRect(cx - w / 2, baseY - (i + 1) * h, w, h);
    }
    g.beginPath();
    g.moveTo(cx, baseY - tiers * size * 0.16 - size * 0.16);
    g.lineTo(cx + size * 0.12, baseY - tiers * size * 0.16);
    g.lineTo(cx - size * 0.12, baseY - tiers * size * 0.16);
    g.closePath();
    g.fill();
  }

  function drawBlock(x, width, bottom, top, highlight) {
    const left = sx(x - width / 2);
    const right = sx(x + width / 2);
    const topY = syOf(top);
    const bottomY = syOf(bottom);
    const dx = scale * 0.2;
    const dy = scale * 0.13;

    // Sisi kanan
    g.fillStyle = highlight ? "rgba(84, 68, 40, .95)" : "rgba(34, 31, 30, .95)";
    g.beginPath();
    g.moveTo(right, topY);
    g.lineTo(right + dx, topY - dy);
    g.lineTo(right + dx, bottomY - dy);
    g.lineTo(right, bottomY);
    g.closePath();
    g.fill();

    // Muka depan
    const front = g.createLinearGradient(0, topY, 0, bottomY);
    if (highlight) {
      front.addColorStop(0, "#3d3526");
      front.addColorStop(1, "#211c15");
    } else {
      front.addColorStop(0, "#302d2b");
      front.addColorStop(1, "#191716");
    }
    g.fillStyle = front;
    g.fillRect(left, topY, right - left, bottomY - topY);

    // Atap atas
    g.fillStyle = highlight ? "#5a4a2a" : "#3c3733";
    g.beginPath();
    g.moveTo(left, topY);
    g.lineTo(right, topY);
    g.lineTo(right + dx, topY - dy);
    g.lineTo(left + dx, topY - dy);
    g.closePath();
    g.fill();

    // Garis batu
    const heightPx = bottomY - topY;
    if (heightPx > 12) {
      g.strokeStyle = "rgba(255, 255, 255, .05)";
      g.lineWidth = 1;
      for (let i = 1; i < 3; i += 1) {
        const y = topY + (heightPx * i) / 3;
        g.beginPath();
        g.moveTo(left + 2, y);
        g.lineTo(right - 2, y);
        g.stroke();
      }
    }

    // Tepi neon
    g.strokeStyle = highlight ? "rgba(255, 209, 102, .9)" : "rgba(255, 209, 102, .34)";
    g.lineWidth = highlight ? 2 : 1;
    g.strokeRect(left + 0.5, topY + 0.5, right - left - 1, bottomY - topY - 1);
    if (highlight) {
      g.shadowColor = "rgba(255, 209, 102, .65)";
      g.shadowBlur = 18;
      g.strokeRect(left, topY, right - left, bottomY - topY);
      g.shadowBlur = 0;
    }

    // Motif candi
    if (right - left > 26 && heightPx > 16) {
      const cx = (left + right) / 2;
      const cy = (topY + bottomY) / 2;
      const size = Math.min((right - left) * 0.2, heightPx * 0.4);
      g.strokeStyle = highlight ? "rgba(255, 233, 170, .75)" : "rgba(255, 209, 102, .28)";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(cx, cy - size);
      g.lineTo(cx + size, cy);
      g.lineTo(cx, cy + size);
      g.lineTo(cx - size, cy);
      g.closePath();
      g.stroke();
    }
  }

  function draw() {
    g.save();
    if (shake > 0.2) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawBackground();

    const topY = blocks.length * BLOCK_H;
    for (let i = 0; i < blocks.length; i += 1) {
      const block = blocks[i];
      const bottom = i * BLOCK_H;
      if (syOf(bottom + BLOCK_H) > H + 40 || syOf(bottom) < -80) continue;
      drawBlock(block.x, block.width, bottom, bottom + BLOCK_H, i === blocks.length - 1);
    }

    if (state === "playing" && moving) {
      drawBlock(moving.x, moving.width, topY, topY + BLOCK_H, true);
      // Garis jatuh
      g.strokeStyle = "rgba(255, 209, 102, .18)";
      g.setLineDash([4, 7]);
      g.beginPath();
      g.moveTo(sx(moving.x), syOf(topY));
      g.lineTo(sx(moving.x), syOf(0));
      g.stroke();
      g.setLineDash([]);
    }

    // Pecahan
    for (const piece of debris) {
      const alpha = clamp(piece.life / piece.max, 0, 1);
      g.save();
      g.globalAlpha = alpha;
      g.translate(sx(piece.x), syOf(piece.y));
      g.rotate(piece.rot);
      const size = piece.size * scale;
      g.fillStyle = "#39342e";
      g.strokeStyle = "rgba(255, 209, 102, .35)";
      g.lineWidth = 1;
      g.fillRect(-size / 2, -size / 2, size, size * 0.7);
      g.strokeRect(-size / 2, -size / 2, size, size * 0.7);
      g.restore();
    }

    // Debu
    for (const particle of dust) {
      g.globalAlpha = clamp(particle.life / particle.max, 0, 1) * 0.7;
      g.fillStyle = "#d8c9a8";
      const size = Math.max(1.5, particle.size * scale);
      g.fillRect(sx(particle.x), syOf(particle.y), size, size);
    }
    g.globalAlpha = 1;

    // Teks melayang
    for (const float of floats) {
      g.globalAlpha = clamp(float.life / float.max, 0, 1);
      g.fillStyle = float.color;
      g.font = "900 16px ui-sans-serif, system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.shadowColor = float.color;
      g.shadowBlur = 14;
      g.fillText(float.text, sx(float.x), syOf(float.y) - 10);
      g.shadowBlur = 0;
    }
    g.globalAlpha = 1;
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Pause dan input
  // ---------------------------------------------------------------------------

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `Tinggi ${Math.max(0, blocks.length - 1)} · skor ${score} · ${perfects} perfect. Tekan P atau Escape untuk melanjutkan.`,
        button: "LANJUT",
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
    shell.setStatus("SUSUN");
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
    if (event.code === "Space" || event.code === "Enter") {
      if (state === "playing") {
        event.preventDefault();
        drop();
      }
    } else if (event.code === "KeyR" && (state === "playing" || state === "paused" || state === "over")) {
      event.preventDefault();
      startGame();
    }
  });

  shell.stage.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    if (state === "playing") drop();
  });

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  resize();
  backToMenu();
  window.__candiDebug = () => ({
    state,
    height: Math.max(0, blocks.length - 1),
    score,
    perfects,
    moving: moving ? Math.round(moving.x * 100) / 100 : null,
    camY: Math.round(camY * 100) / 100
  });
  last = performance.now();
  requestAnimationFrame(loop);
})();
