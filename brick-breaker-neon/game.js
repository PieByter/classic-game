(() => {
  "use strict";

  const { clamp, rand, randInt, num, storeSet } = Arcade;
  const BEST_KEY = "classicGame.brickBreaker.bestScore";

  const LEVELS = [
    [
      "1111111111",
      "1111111111",
      "1111111111",
      "0000000000",
      "0000000000"
    ],
    [
      "0001111000",
      "0011111100",
      "0111111110",
      "1111111111",
      "0111111110",
      "0011111100"
    ],
    [
      "0001100000",
      "0011110000",
      "0111111000",
      "1111111100",
      "0111111000",
      "0011110000",
      "0001100000"
    ],
    [
      "1010101010",
      "0101010101",
      "1010101010",
      "0101010101",
      "1010101010",
      "0101010101"
    ],
    [
      "1111111111",
      "1222222221",
      "1211111121",
      "1212222121",
      "1211111121",
      "1222222221",
      "1111111111"
    ]
  ];

  let shell;
  let ctx;
  let W = 720;
  let H = 960;
  let S = 1;
  let state = "menu";
  let last = performance.now();

  let score = 0;
  let best = num(BEST_KEY, 0);
  let lives = 3;
  let level = 1;
  let combo = 0;
  let shake = 0;
  let flash = 0;

  let paddle;
  let balls = [];
  let bricks = [];
  let powerups = [];
  let particles = [];

  let wideTimer = 0;
  let slowTimer = 0;
  let serving = true;
  let pointerTarget = null;

  const keys = Object.create(null);
  const keyMap = {
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right"
  };

  shell = Arcade.createShell({
    game: "brickBreaker",
    brand: "BRICK<span>BREAKER</span>",
    title: "BRICK BREAKER NEON",
    footer: "BRICK BREAKER NEON · ARCADE / 02",
    accent: "#ffd166",
    status: "SIAP",
    hint: "<kbd>A</kbd>/<kbd>D</kbd> atau mouse · <kbd>Space</kbd> luncurkan bola",
    stats: [
      { key: "score", label: "SKOR", value: "0" },
      { key: "level", label: "LEVEL", value: "1", className: "accent-cyan" },
      { key: "lives", label: "NYAWA", value: "3", className: "accent-pink" },
      { key: "best", label: "TERBAIK", value: String(best) }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  ctx = shell.canvas.getContext("2d");
  shell.setStat("best", best.toLocaleString("id-ID"));

  const powerBadge = document.createElement("div");
  powerBadge.className = "bb-power";
  shell.ui.appendChild(powerBadge);

  const tip = document.createElement("div");
  tip.className = "bb-tip";
  tip.textContent = "JAGA BOLA TETAP DI LAYAR · PECAHKAN SEMUA BATA";
  shell.ui.appendChild(tip);

  // ---------------------------------------------------------------------------

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      S = clamp(Math.min(W / 620, H / 880), 0.62, 1.35);
      if (paddle) {
        paddle.w = basePaddleWidth();
        paddle.x = clamp(paddle.x, paddle.w / 2 + 6, W - paddle.w / 2 - 6);
        paddle.y = H - 34 * S;
        if (serving && balls[0]) {
          balls[0].x = paddle.x;
          balls[0].y = paddle.y - paddle.h / 2 - 10 * S;
        }
      }
      if (bricks.length) buildBricks(level);
    });
  }

  function basePaddleWidth() {
    return clamp(W * 0.2, 84 * S, 150 * S);
  }

  function resetPaddle() {
    paddle = {
      x: W / 2,
      y: H - 34 * S,
      w: basePaddleWidth(),
      h: 14 * S,
      speed: 620 * S
    };
  }

  function buildBricks(targetLevel) {
    const rows = LEVELS[(targetLevel - 1) % LEVELS.length];
    const cols = rows[0].length;
    const gap = 4 * S;
    const margin = 14 * S;
    const top = 34 * S;
    const cellW = (W - margin * 2 - gap * (cols - 1)) / cols;
    const cellH = clamp(20 * S, 14, 26);
    bricks = [];
    rows.forEach((row, r) => {
      for (let c = 0; c < cols; c += 1) {
        const ch = row[c];
        if (!ch || ch === "0") continue;
        const hp = ch === "2" ? 2 : 1;
        bricks.push({
          x: margin + c * (cellW + gap),
          y: top + r * (cellH + gap),
          w: cellW,
          h: cellH,
          hp,
          maxHp: hp,
          flash: 0,
          color: hp === 2 ? "#ff5bd8" : ["#5ee7ff", "#ffd166", "#4fffb0", "#b388ff"][(r + c) % 4]
        });
      }
    });
  }

  function newBall(x, y, vx, vy) {
    return { x, y, vx, vy, r: 5.5 * S, trail: [] };
  }

  function baseSpeed() {
    return 340 * S * (1 + (level - 1) * 0.04);
  }

  function serveBall() {
    serving = true;
    balls = [newBall(paddle.x, paddle.y - paddle.h / 2 - 12 * S, 0, 0)];
  }

  function launch() {
    if (state !== "playing" || !serving) return;
    serving = false;
    const angle = rand(-0.5, 0.5) - Math.PI / 2;
    const speed = baseSpeed();
    balls[0].vx = Math.cos(angle) * speed;
    balls[0].vy = Math.sin(angle) * speed;
    shell.audio.tone(520, 0.06, "square", 0.02);
  }

  function resetGame() {
    score = 0;
    lives = 3;
    level = 1;
    combo = 0;
    shake = 0;
    flash = 0;
    powerups = [];
    particles = [];
    wideTimer = 0;
    slowTimer = 0;
    pointerTarget = null;
    resetPaddle();
    buildBricks(level);
    serveBall();
    updateHud();
    updatePowerBadge();
  }

  function startGame() {
    shell.audio.ensure();
    resize();
    resetGame();
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("MAIN");
    last = performance.now();
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("MAIN");
    last = performance.now();
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: "Game dijeda. Tekan P, Escape, atau tombol di bawah untuk lanjut.",
        button: "LANJUT",
        onClick: resumeGame
      });
      shell.setStatus("PAUSE");
    } else if (state === "paused") {
      resumeGame();
    }
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  function updateHud() {
    shell.setStats({
      score: score.toLocaleString("id-ID"),
      level,
      lives: Math.max(0, lives),
      best: best.toLocaleString("id-ID")
    });
    shell.setStat("lives", Math.max(0, lives), { urgent: lives <= 1 });
  }

  function levelClear() {
    if (state !== "playing") return;
    state = "levelclear";
    shell.audio.sweep(520, 1040, 0.35, "triangle", 0.03);
    shell.audio.tone(1320, 0.14, "sine", 0.025, 0.2);
    shell.showOverlay({
      mode: "level",
      eyebrow: `LEVEL ${level} SELESAI`,
      title: "BERSIH!",
      text: `Skor ${score.toLocaleString("id-ID")} · ${level < LEVELS.length ? "Lanjut ke level berikutnya." : "Semua level selesai! Main lagi untuk skor lebih tinggi."}`,
      button: level < LEVELS.length ? "LANJUT" : "MAIN LAGI",
      onClick: () => {
        if (level < LEVELS.length) {
          level += 1;
          powerups = [];
          wideTimer = 0;
          slowTimer = 0;
          paddle.w = basePaddleWidth();
          buildBricks(level);
          serveBall();
          updateHud();
          state = "playing";
          shell.hideOverlay();
          shell.setStatus("MAIN");
          last = performance.now();
        } else {
          startGame();
        }
      }
    });
    shell.setStatus("LEVEL SELESAI");
  }

  function loseLife() {
    lives -= 1;
    combo = 0;
    wideTimer = 0;
    slowTimer = 0;
    paddle.w = basePaddleWidth();
    updateHud();
    shake = 0.7;
    shell.audio.sweep(240, 60, 0.4, "sawtooth", 0.04);
    if (lives <= 0) {
      gameOver();
      return;
    }
    powerups = [];
    serveBall();
    shell.toast(`NYAWA BERKURANG · SISA ${lives}`);
  }

  function gameOver() {
    state = "over";
    if (score > best) {
      best = score;
      storeSet(BEST_KEY, best);
      shell.setStat("best", best.toLocaleString("id-ID"));
    }
    shell.showOverlay({
      mode: "over",
      eyebrow: "GAME OVER",
      title: "SELESAI",
      text: `Skor ${score.toLocaleString("id-ID")} · level ${level}. Terbaik: ${best.toLocaleString("id-ID")}. Coba lagi?`,
      button: "MAIN LAGI",
      onClick: startGame
    });
    shell.setStatus("GAME OVER");
    shell.audio.noise(0.4, 0.04, 500);
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------

  function updatePaddle(dt) {
    const keyDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (keyDir) {
      paddle.x += keyDir * paddle.speed * dt;
      pointerTarget = null;
    } else if (pointerTarget !== null) {
      paddle.x += (pointerTarget - paddle.x) * Math.min(1, dt * 18);
    }
    const half = paddle.w / 2;
    paddle.x = clamp(paddle.x, half + 6, W - half - 6);
  }

  function updateBalls(dt) {
    const speedScale = slowTimer > 0 ? 0.65 : 1;
    for (let i = balls.length - 1; i >= 0; i -= 1) {
      const ball = balls[i];
      if (serving) {
        ball.x = paddle.x;
        ball.y = paddle.y - paddle.h / 2 - 12 * S;
        continue;
      }
      const steps = Math.max(1, Math.ceil((Math.hypot(ball.vx, ball.vy) * speedScale * dt) / (ball.r * 0.8)));
      const stepDt = dt / steps;
      let lost = false;
      for (let s = 0; s < steps; s += 1) {
        ball.x += ball.vx * speedScale * stepDt;
        ball.y += ball.vy * speedScale * stepDt;

        if (ball.x - ball.r < 4) { ball.x = 4 + ball.r; ball.vx = Math.abs(ball.vx); paddleBounceSound(); }
        if (ball.x + ball.r > W - 4) { ball.x = W - 4 - ball.r; ball.vx = -Math.abs(ball.vx); paddleBounceSound(); }
        if (ball.y - ball.r < 4) { ball.y = 4 + ball.r; ball.vy = Math.abs(ball.vy); paddleBounceSound(); }

        if (ball.vy > 0) {
          const px = clamp(ball.x, paddle.x - paddle.w / 2, paddle.x + paddle.w / 2);
          const py = clamp(ball.y, paddle.y - paddle.h / 2, paddle.y + paddle.h / 2);
          if (Math.hypot(ball.x - px, ball.y - py) < ball.r) {
            ball.y = paddle.y - paddle.h / 2 - ball.r - 0.5;
            const offset = clamp((ball.x - paddle.x) / (paddle.w / 2), -1, 1);
            const angle = -Math.PI / 2 + offset * (Math.PI / 4) * 0.85;
            const speed = Math.max(baseSpeed(), Math.hypot(ball.vx, ball.vy));
            ball.vx = Math.cos(angle) * speed;
            ball.vy = Math.sin(angle) * speed;
            combo = 0;
            paddleBounceSound();
          }
        }

        if (ball.y - ball.r > H + 20) {
          lost = true;
          break;
        }

        for (let b = 0; b < bricks.length; b += 1) {
          const brick = bricks[b];
          if (brick.hp <= 0) continue;
          const nx = clamp(ball.x, brick.x, brick.x + brick.w);
          const ny = clamp(ball.y, brick.y, brick.y + brick.h);
          if (Math.hypot(ball.x - nx, ball.y - ny) > ball.r) continue;

          const overlapX = Math.min(ball.x + ball.r - brick.x, brick.x + brick.w - (ball.x - ball.r));
          const overlapY = Math.min(ball.y + ball.r - brick.y, brick.y + brick.h - (ball.y - ball.r));
          if (overlapX < overlapY) {
            ball.vx = -ball.vx;
            ball.x += ball.vx > 0 ? overlapX : -overlapX;
          } else {
            ball.vy = -ball.vy;
            ball.y += ball.vy > 0 ? overlapY : -overlapY;
          }
          brick.hp -= 1;
          brick.flash = 1;
          spawnBurst(ball.x, ball.y, 5, brick.color);
          if (brick.hp <= 0) {
            combo += 1;
            const mult = Math.min(5, 1 + Math.floor(combo / 4));
            score += (brick.maxHp === 2 ? 100 : 50) * mult;
            updateHud();
            shell.audio.tone(700 + randInt(0, 5) * 60, 0.05, "square", 0.014);
            if (score > best) {
              best = score;
              shell.setStat("best", best.toLocaleString("id-ID"));
            }
            if (Math.random() < 0.1) {
              powerups.push({
                x: brick.x + brick.w / 2,
                y: brick.y + brick.h / 2,
                r: 10 * S,
                vy: 120 * S,
                type: ["wide", "multi", "slow"][randInt(0, 2)],
                spin: rand(0, 6.28)
              });
            }
          } else {
            shell.audio.tone(320, 0.05, "square", 0.012);
          }
          break;
        }
      }
      if (lost) {
        balls.splice(i, 1);
      }
    }

    if (!serving && balls.length === 0) {
      if (bricks.every((b) => b.hp <= 0)) {
        levelClear();
      } else {
        loseLife();
      }
    }
  }

  function paddleBounceSound() {
    shell.audio.tone(240, 0.04, "triangle", 0.01);
  }

  function updateBricks(dt) {
    for (const b of bricks) b.flash = Math.max(0, b.flash - dt * 5);
    if (!serving && bricks.length && bricks.every((b) => b.hp <= 0)) levelClear();
  }

  function updatePowerups(dt) {
    for (let i = powerups.length - 1; i >= 0; i -= 1) {
      const p = powerups[i];
      p.y += p.vy * dt;
      p.spin += dt * 4;
      if (p.y > H + 20) { powerups.splice(i, 1); continue; }
      if (p.y + p.r > paddle.y - paddle.h / 2 && p.y - p.r < paddle.y + paddle.h / 2 &&
          p.x > paddle.x - paddle.w / 2 - p.r && p.x < paddle.x + paddle.w / 2 + p.r) {
        applyPowerup(p.type);
        powerups.splice(i, 1);
      }
    }
  }

  function applyPowerup(type) {
    if (type === "wide") {
      wideTimer = 10;
      paddle.w = basePaddleWidth() * 1.5;
    } else if (type === "multi") {
      if (balls.length && !serving) {
        const source = balls[0];
        for (let i = 0; i < 2; i += 1) {
          const angle = Math.atan2(source.vy, source.vx) + (i === 0 ? -0.5 : 0.5);
          const speed = Math.hypot(source.vx, source.vy);
          balls.push(newBall(source.x, source.y, Math.cos(angle) * speed, Math.sin(angle) * speed));
        }
      }
    } else if (type === "slow") {
      slowTimer = 6;
    }
    updatePowerBadge();
    shell.audio.tone(990, 0.08, "sine", 0.03);
    shell.audio.tone(1320, 0.1, "sine", 0.025, 0.07);
    shell.toast(type === "wide" ? "PADDLE LEBAR 10 DETIK" : type === "multi" ? "MULTI BOLA 8 DETIK" : "BOLA MELAMBAT 6 DETIK");
  }

  function updatePowerBadge() {
    const parts = [];
    if (wideTimer > 0) parts.push(`LEBAR ${Math.ceil(wideTimer)}s`);
    if (slowTimer > 0) parts.push(`LAMBAT ${Math.ceil(slowTimer)}s`);
    powerBadge.textContent = parts.join(" · ");
    powerBadge.classList.toggle("show", parts.length > 0);
  }

  function spawnBurst(x, y, count, color) {
    for (let i = 0; i < count; i += 1) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(40, 190) * S;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: rand(0.2, 0.55),
        maxLife: 0.55,
        size: rand(1.5, 3.6) * S,
        color
      });
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * S * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function update(dt) {
    if (state !== "playing") {
      updateParticles(dt);
      if (shake > 0) shake = Math.max(0, shake - dt * 2.4);
      return;
    }
    if (wideTimer > 0) {
      wideTimer -= dt;
      if (wideTimer <= 0) paddle.w = basePaddleWidth();
    }
    if (slowTimer > 0) slowTimer -= dt;
    updatePaddle(dt);
    updateBalls(dt);
    updateBricks(dt);
    updatePowerups(dt);
    updateParticles(dt);
    updatePowerBadge();
    if (shake > 0) shake = Math.max(0, shake - dt * 2.4);
    if (flash > 0) flash = Math.max(0, flash - dt * 4);
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#071420");
    g.addColorStop(0.6, "#040b12");
    g.addColorStop(1, "#02060a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(94, 231, 255, .05)";
    ctx.lineWidth = 1;
    const grid = 44 * S;
    for (let x = 0; x < W; x += grid) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += grid) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    ctx.strokeStyle = "rgba(94, 231, 255, .3)";
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, W - 4, H - 4);
  }

  function drawBricks() {
    for (const b of bricks) {
      if (b.hp <= 0) continue;
      const color = b.flash > 0 ? "#ffffff" : b.hp === 2 ? "#ff5bd8" : b.color;
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = color;
      ctx.fillRect(b.x - 2 * S, b.y - 2 * S, b.w + 4 * S, b.h + 4 * S);
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = "rgba(255, 255, 255, .22)";
      ctx.fillRect(b.x, b.y, b.w, Math.max(1.5, 2.4 * S));
      ctx.fillStyle = "rgba(0, 0, 0, .25)";
      ctx.fillRect(b.x, b.y + b.h - 2 * S, b.w, 2 * S);
      if (b.hp === 2) {
        ctx.fillStyle = "rgba(5, 10, 16, .6)";
        ctx.beginPath();
        ctx.arc(b.x + b.w / 2, b.y + b.h / 2, 3.2 * S, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawPaddle() {
    const x = paddle.x - paddle.w / 2;
    const y = paddle.y - paddle.h / 2;
    ctx.save();
    ctx.shadowColor = "rgba(94, 231, 255, .8)";
    ctx.shadowBlur = 16 * S;
    ctx.fillStyle = "#5ee7ff";
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, paddle.w, paddle.h, paddle.h / 2) : ctx.rect(x, y, paddle.w, paddle.h);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(255, 255, 255, .55)";
    ctx.fillRect(x + paddle.w * 0.18, y + 2 * S, paddle.w * 0.64, 2 * S);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(paddle.x - 8 * S, y + 2 * S, 16 * S, paddle.h - 4 * S);
  }

  function drawBalls() {
    for (const b of balls) {
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 4);
      g.addColorStop(0, "rgba(255, 255, 255, .5)");
      g.addColorStop(1, "rgba(94, 231, 255, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ecfeff";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPowerups() {
    for (const p of powerups) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      const color = p.type === "wide" ? "#5ee7ff" : p.type === "multi" ? "#ffd166" : "#4fffb0";
      ctx.fillStyle = color;
      ctx.fillRect(-p.r * 0.8, -p.r * 0.8, p.r * 1.6, p.r * 1.6);
      ctx.fillStyle = "#061018";
      ctx.font = `bold ${Math.round(10 * S)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.type === "wide" ? "W" : p.type === "multi" ? "M" : "S", 0, 1);
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawServeHint() {
    if (!serving || state !== "playing") return;
    ctx.fillStyle = "rgba(234, 252, 255, .75)";
    ctx.font = `600 ${Math.round(11 * S)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("TEKAN SPACE ATAU KETUK UNTUK MELUNCURKAN BOLA", W / 2, paddle.y - 50 * S);
  }

  function draw() {
    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake * 12, (Math.random() - 0.5) * shake * 8);
    }
    drawBackground();
    drawBricks();
    drawPowerups();
    drawBalls();
    drawPaddle();
    drawParticles();
    drawServeHint();
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  window.addEventListener("keydown", (event) => {
    const mapped = keyMap[event.code];
    if (mapped) {
      event.preventDefault();
      keys[mapped] = true;
    }
    if (event.code === "Space" && state === "playing") {
      event.preventDefault();
      if (serving) launch();
    }
  }, { passive: false });

  window.addEventListener("keyup", (event) => {
    const mapped = keyMap[event.code];
    if (mapped) keys[mapped] = false;
  });

  function onPointerMove(event) {
    if (state !== "playing") return;
    const rect = shell.canvas.getBoundingClientRect();
    pointerTarget = clamp(event.clientX - rect.left, 0, W);
  }

  shell.canvas.addEventListener("pointermove", onPointerMove);
  shell.canvas.addEventListener("pointerdown", (event) => {
    if (state !== "playing") return;
    onPointerMove(event);
    if (serving) launch();
    shell.canvas.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  });

  shell.stage.addEventListener("pointermove", (event) => {
    if (event.target === shell.canvas) return;
    if (state !== "playing") return;
    const rect = shell.canvas.getBoundingClientRect();
    pointerTarget = clamp(event.clientX - rect.left, 0, W);
  });

  // ---------------------------------------------------------------------------

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function init() {
    resize();
    resetPaddle();
    buildBricks(1);
    serveBall();
    shell.showOverlay({
      mode: "start",
      eyebrow: "ARCADE / 02",
      title: "BRICK BREAKER",
      text: "Pecahkan semua bata di lima level. Ambil power-up, jaga bola tetap di layar, dan kejar skor tertinggi.",
      button: "MULAI",
      onClick: startGame
    });
    shell.setStatus("SIAP");
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  init();
})();
