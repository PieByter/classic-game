(() => {
  "use strict";

  const { clamp, rand, randInt, num, storeSet } = Arcade;
  const BEST_KEY = "classicGame.spaceShooter.bestScore";

  let shell;
  let ctx;
  let W = 720;
  let H = 960;
  let S = 1;
  let state = "menu";
  let last = performance.now();

  let score = 0;
  let best = num(BEST_KEY, 0);
  let wave = 1;
  let combo = 1;
  let comboKills = 0;
  let comboTimer = 0;
  let shake = 0;

  let player;
  let bullets = [];
  let enemyBullets = [];
  let enemies = [];
  let powerups = [];
  let particles = [];
  let starsFar = [];
  let starsNear = [];
  let boss = null;
  let waveQueue = [];
  let waveSpawnTimer = 0;
  let waveSpawning = false;
  let nextWaveTimer = 0;

  const keys = Object.create(null);
  const keyMap = {
    ArrowUp: "up", KeyW: "up",
    ArrowDown: "down", KeyS: "down",
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right"
  };
  const drag = { active: false, pointerId: null, x: 0, y: 0 };

  // ---------------------------------------------------------------------------
  // Shell
  // ---------------------------------------------------------------------------

  shell = Arcade.createShell({
    game: "spaceShooter",
    brand: "SPACE<span>SHOOTER</span>",
    title: "SPACE SHOOTER NEON",
    footer: "SPACE SHOOTER NEON · ARCADE / 01",
    accent: "#5ee7ff",
    status: "SIAP",
    hint: "<kbd>WASD</kbd> / panah gerak · tembak otomatis · seret di HP",
    stats: [
      { key: "score", label: "SKOR", value: "0" },
      { key: "wave", label: "GELOMBANG", value: "1", className: "accent-cyan" },
      { key: "lives", label: "NYAWA", value: "3", className: "accent-pink" },
      { key: "best", label: "TERBAIK", value: String(best) }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  ctx = shell.canvas.getContext("2d");
  shell.setStat("best", best);

  const bossWrap = document.createElement("div");
  bossWrap.className = "ss-boss";
  bossWrap.innerHTML = '<div class="ss-boss-label"><span>BOSS</span><span data-role="boss-hp">100%</span></div><div class="ss-boss-track"><i></i></div>';
  shell.ui.appendChild(bossWrap);
  const bossFill = bossWrap.querySelector(".ss-boss-track i");
  const bossHpText = bossWrap.querySelector('[data-role="boss-hp"]');

  const comboBadge = document.createElement("div");
  comboBadge.className = "ss-combo";
  comboBadge.textContent = "COMBO x1";
  shell.ui.appendChild(comboBadge);

  const tip = document.createElement("div");
  tip.className = "ss-tip";
  tip.textContent = "TEMBAK OTOMATIS · HINDARI PELURU PINK";
  shell.ui.appendChild(tip);

  // ---------------------------------------------------------------------------
  // Init dan resize
  // ---------------------------------------------------------------------------

  function initStars() {
    starsFar = [];
    starsNear = [];
    for (let i = 0; i < 80; i += 1) {
      starsFar.push({ x: rand(0, W), y: rand(0, H), r: rand(0.4, 1.1), v: rand(10, 24) });
    }
    for (let i = 0; i < 34; i += 1) {
      starsNear.push({ x: rand(0, W), y: rand(0, H), r: rand(0.8, 1.8), v: rand(28, 58) });
    }
  }

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      S = clamp(H / 900, 0.68, 1.25);
      if (player) {
        player.x = clamp(player.x, 24 * S, W - 24 * S);
        player.y = clamp(player.y, 90 * S, H - 30 * S);
      }
      initStars();
    });
  }

  function resetGame() {
    score = 0;
    wave = 1;
    combo = 1;
    comboKills = 0;
    comboTimer = 0;
    shake = 0;
    bullets = [];
    enemyBullets = [];
    enemies = [];
    powerups = [];
    particles = [];
    boss = null;
    waveQueue = [];
    waveSpawnTimer = 0;
    waveSpawning = false;
    nextWaveTimer = 0;
    player = {
      x: W / 2,
      y: H - 74 * S,
      r: 14 * S,
      speed: 340 * S,
      lives: 3,
      invuln: 0,
      fire: 0,
      spread: 0,
      rapid: 0,
      shield: 0
    };
    shell.setStats({ score: 0, wave: 1, lives: 3, best });
    comboBadge.classList.remove("show");
    hideBoss();
    startWave(1);
  }

  function startGame() {
    shell.audio.ensure();
    resize();
    resetGame();
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("BERTAHAN");
    last = performance.now();
    shell.toast("GELOMBANG 1");
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("BERTAHAN");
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

  function gameOver() {
    if (state !== "playing") return;
    state = "over";
    if (score > best) {
      best = score;
      storeSet(BEST_KEY, best);
    }
    shell.setStats({ best, lives: 0 });
    shell.showOverlay({
      mode: "over",
      eyebrow: "GAME OVER",
      title: "HANCUR",
      text: `Skor ${score.toLocaleString("id-ID")} · gelombang ${wave}. Terbaik: ${best.toLocaleString("id-ID")}. Coba lagi?`,
      button: "MAIN LAGI",
      onClick: startGame
    });
    shell.setStatus("GAME OVER");
    shell.audio.sweep(220, 60, 0.7, "sawtooth", 0.04);
    shell.audio.noise(0.4, 0.035, 600);
  }

  // ---------------------------------------------------------------------------
  // Wave / spawn
  // ---------------------------------------------------------------------------

  function startWave(number) {
    wave = number;
    shell.setStat("wave", wave);
    waveQueue = [];
    waveSpawnTimer = 0.7;
    nextWaveTimer = 0;
    if (number % 5 === 0) {
      waveSpawning = false;
      spawnBoss();
      shell.audio.tone(110, 0.4, "sawtooth", 0.04);
      shell.audio.tone(80, 0.5, "sawtooth", 0.04, 0.25);
      shell.toast(`BOSS GELOMBANG ${wave}`, 1700);
      return;
    }
    waveSpawning = true;
    const count = Math.min(4 + number * 2, 18);
    for (let i = 0; i < count; i += 1) {
      const roll = Math.random();
      if (number >= 4 && roll > 0.78) waveQueue.push("brute");
      else if (number >= 2 && roll > 0.48) waveQueue.push("weaver");
      else waveQueue.push("drone");
    }
    shell.toast(`GELOMBANG ${wave}`);
  }

  function spawnEnemy(type) {
    const x = rand(36 * S, W - 36 * S);
    const base = { type, x, y: -40 * S, r: 15 * S, hp: 1, score: 50, phase: rand(0, 6.28), shoot: rand(1, 2.5), flash: 0 };
    if (type === "weaver") {
      Object.assign(base, { r: 16 * S, hp: 2, score: 80, vy: 58 * S, amp: 74 * S });
    } else if (type === "brute") {
      Object.assign(base, { r: 24 * S, hp: 4, score: 200, vy: 34 * S, shoot: 1.2 });
    } else {
      Object.assign(base, { vy: 78 * S + wave * 3 * S });
    }
    enemies.push(base);
  }

  function spawnBoss() {
    const hp = 70 + wave * 10;
    boss = {
      x: W / 2,
      y: 120 * S,
      r: 56 * S,
      hp,
      maxHp: hp,
      t: 0,
      dir: Math.random() < 0.5 ? -1 : 1,
      shoot: 1.2,
      flash: 0
    };
    bossWrap.classList.add("show");
    updateBossBar();
  }

  function hideBoss() {
    bossWrap.classList.remove("show");
  }

  function updateBossBar() {
    if (!boss) return;
    const pct = clamp(boss.hp / boss.maxHp, 0, 1);
    bossFill.style.width = `${pct * 100}%`;
    bossHpText.textContent = `${Math.round(pct * 100)}%`;
  }

  function updateSpawning(dt) {
    if (boss) return;
    if (waveSpawning) {
      if (waveQueue.length && enemies.length < 11) {
        waveSpawnTimer -= dt;
        if (waveSpawnTimer <= 0) {
          spawnEnemy(waveQueue.shift());
          waveSpawnTimer = Math.max(0.3, 0.82 - wave * 0.045);
        }
      }
      if (!waveQueue.length && enemies.length === 0) {
        waveSpawning = false;
        nextWaveTimer = 1.2;
      }
      return;
    }
    if (!waveSpawning && !boss) {
      nextWaveTimer -= dt;
      if (nextWaveTimer <= 0) startWave(wave + 1);
    }
  }

  // ---------------------------------------------------------------------------
  // Aksi pemain
  // ---------------------------------------------------------------------------

  function firePlayer() {
    const spread = player.spread > 0;
    const rapid = player.rapid > 0;
    const cooldown = rapid ? 0.085 : 0.16;
    if (player.fire > 0) return;
    player.fire = cooldown;
    const speed = 820 * S;
    const shots = spread ? [-0.24, 0, 0.24] : [0];
    for (const angle of shots) {
      bullets.push({
        x: player.x,
        y: player.y - 16 * S,
        vx: Math.sin(angle) * speed,
        vy: -Math.cos(angle) * speed,
        r: 3.2 * S,
        life: 2
      });
    }
    shell.audio.tone(rapid ? 1100 : 880, 0.035, "square", 0.012);
  }

  function hitPlayer() {
    if (state !== "playing" || player.invuln > 0) return;
    if (player.shield > 0) {
      player.shield = 0;
      player.invuln = 1.1;
      shake = 0.35;
      shell.audio.tone(300, 0.16, "triangle", 0.03);
      shell.toast("SHIELD PECAH");
      return;
    }
    player.lives -= 1;
    player.invuln = 1.7;
    combo = 1;
    comboKills = 0;
    comboTimer = 0;
    comboBadge.classList.remove("show");
    shake = 0.6;
    shell.setStat("lives", Math.max(0, player.lives), { urgent: player.lives <= 1 });
    shell.audio.sweep(260, 70, 0.35, "sawtooth", 0.045);
    shell.audio.noise(0.2, 0.025, 500);
    spawnBurst(player.x, player.y, 18, "#5ee7ff");
    if (player.lives <= 0) gameOver();
  }

  function applyPowerup(type) {
    if (type === "spread") player.spread = 10;
    else if (type === "rapid") player.rapid = 8;
    else if (type === "shield") player.shield = 1;
    shell.audio.tone(990, 0.08, "sine", 0.03);
    shell.audio.tone(1320, 0.1, "sine", 0.025, 0.06);
    shell.toast(type === "spread" ? "SPREAD +10 DETIK" : type === "rapid" ? "RAPID +8 DETIK" : "SHIELD AKTIF");
  }

  function onKill(enemy) {
    const base = enemy.type === "brute" ? 200 : enemy.type === "weaver" ? 80 : 50;
    comboKills += 1;
    if (comboKills % 4 === 0) combo = Math.min(5, combo + 1);
    comboTimer = 2.5;
    score += base * combo;
    shell.setStat("score", score.toLocaleString("id-ID"));
    if (score > best) {
      best = score;
      shell.setStat("best", best.toLocaleString("id-ID"));
    }
    comboBadge.textContent = `COMBO x${combo}`;
    comboBadge.classList.toggle("show", combo > 1);
    spawnBurst(enemy.x, enemy.y, enemy.type === "brute" ? 18 : 10, enemy.type === "weaver" ? "#ff5bd8" : "#ffd166");
    shell.audio.tone(180, 0.08, "square", 0.018);
    if (Math.random() < (enemy.type === "brute" ? 0.35 : 0.08)) {
      const types = ["spread", "rapid", "shield"];
      powerups.push({ x: enemy.x, y: enemy.y, r: 11 * S, vy: 82 * S, type: types[randInt(0, 2)], spin: rand(0, 6.28) });
    }
  }

  function spawnBurst(x, y, count, color) {
    for (let i = 0; i < count; i += 1) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(30, 180) * S;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: rand(0.25, 0.7),
        maxLife: 0.7,
        size: rand(1.5, 4) * S,
        color
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------

  function updatePlayer(dt) {
    let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (mx || my) {
      const len = Math.hypot(mx, my) || 1;
      player.x += (mx / len) * player.speed * dt;
      player.y += (my / len) * player.speed * dt;
    }
    player.x = clamp(player.x, player.r + 8, W - player.r - 8);
    player.y = clamp(player.y, 78 * S, H - player.r - 8);
    player.fire -= dt;
    if (player.fire <= 0) firePlayer();
    player.invuln = Math.max(0, player.invuln - dt);
    player.spread = Math.max(0, player.spread - dt);
    player.rapid = Math.max(0, player.rapid - dt);
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        combo = 1;
        comboKills = 0;
        comboBadge.classList.remove("show");
      }
    }
  }

  function updateEnemies(dt) {
    for (let i = enemies.length - 1; i >= 0; i -= 1) {
      const e = enemies[i];
      e.y += (e.vy || 70 * S) * dt;
      if (e.type === "weaver") {
        e.phase += dt * 3;
        e.x += Math.sin(e.phase) * e.amp * dt;
      } else if (e.type === "brute") {
        e.shoot -= dt;
        if (e.shoot <= 0 && e.y > 30 && e.y < H * 0.7) {
          e.shoot = rand(1.5, 2.4);
          const angle = Math.atan2(player.y - e.y, player.x - e.x);
          enemyBullets.push({ x: e.x, y: e.y + e.r, vx: Math.cos(angle) * 240 * S, vy: Math.sin(angle) * 240 * S, r: 5 * S, life: 6, color: "#ff5bd8" });
        }
      }
      e.x = clamp(e.x, -60 * S, W + 60 * S);
      e.flash = Math.max(0, e.flash - dt * 8);
      if (e.y > H + 60 * S) {
        enemies.splice(i, 1);
        continue;
      }
      if (player.invuln <= 0 && Math.hypot(e.x - player.x, e.y - player.y) < e.r + player.r) {
        enemies.splice(i, 1);
        spawnBurst(e.x, e.y, 10, "#ff5bd8");
        hitPlayer();
      }
    }
  }

  function updateBoss(dt) {
    if (!boss) return;
    boss.t += dt;
    boss.x += boss.dir * 74 * S * dt;
    if (boss.x > W - boss.r - 12) { boss.x = W - boss.r - 12; boss.dir = -1; }
    if (boss.x < boss.r + 12) { boss.x = boss.r + 12; boss.dir = 1; }
    boss.y = 118 * S + Math.sin(boss.t * 1.2) * 22 * S;
    boss.shoot -= dt;
    if (boss.shoot <= 0) {
      boss.shoot = Math.max(0.7, 1.5 - wave * 0.035);
      const count = wave >= 10 ? 7 : 5;
      for (let i = 0; i < count; i += 1) {
        const angle = Math.PI / 2 + (i - (count - 1) / 2) * 0.23;
        enemyBullets.push({
          x: boss.x,
          y: boss.y + boss.r * 0.7,
          vx: Math.cos(angle) * 230 * S,
          vy: Math.sin(angle) * 230 * S,
          r: 6 * S,
          life: 7,
          color: "#ff5bd8"
        });
      }
      shell.audio.tone(150, 0.16, "sawtooth", 0.018);
    }
    boss.flash = Math.max(0, boss.flash - dt * 8);
    if (player.invuln <= 0 && Math.hypot(boss.x - player.x, boss.y - player.y) < boss.r + player.r) {
      hitPlayer();
    }
  }

  function updateBullets(dt) {
    for (let i = bullets.length - 1; i >= 0; i -= 1) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.y < -30 || b.x < -30 || b.x > W + 30) {
        bullets.splice(i, 1);
        continue;
      }
      let hit = false;
      for (let j = enemies.length - 1; j >= 0; j -= 1) {
        const e = enemies[j];
        if (Math.hypot(b.x - e.x, b.y - e.y) < b.r + e.r) {
          e.hp -= 1;
          e.flash = 1;
          hit = true;
          if (e.hp <= 0) {
            enemies.splice(j, 1);
            onKill(e);
          }
          break;
        }
      }
      if (!hit && boss && Math.hypot(b.x - boss.x, b.y - boss.y) < b.r + boss.r) {
        boss.hp -= 1;
        boss.flash = 1;
        hit = true;
        updateBossBar();
        if (boss.hp <= 0) {
          score += 2000 * combo;
          shell.setStat("score", score.toLocaleString("id-ID"));
          if (score > best) best = score;
          shell.setStat("best", best.toLocaleString("id-ID"));
          spawnBurst(boss.x, boss.y, 46, "#ff5bd8");
          spawnBurst(boss.x, boss.y, 26, "#ffd166");
          shell.audio.noise(0.5, 0.05, 1600);
          shell.audio.sweep(440, 80, 0.6, "sawtooth", 0.04);
          boss = null;
          hideBoss();
          waveSpawning = false;
          nextWaveTimer = 2.2;
        }
      }
      if (hit) bullets.splice(i, 1);
    }

    for (let i = enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.y > H + 30 || b.y < -60 || b.x < -40 || b.x > W + 40) {
        enemyBullets.splice(i, 1);
        continue;
      }
      if (player.invuln <= 0 && Math.hypot(b.x - player.x, b.y - player.y) < b.r + player.r) {
        enemyBullets.splice(i, 1);
        hitPlayer();
      }
    }
  }

  function updatePowerups(dt) {
    for (let i = powerups.length - 1; i >= 0; i -= 1) {
      const p = powerups[i];
      p.y += p.vy * dt;
      p.spin += dt * 3;
      if (p.y > H + 30) {
        powerups.splice(i, 1);
        continue;
      }
      if (Math.hypot(p.x - player.x, p.y - player.y) < p.r + player.r + 6 * S) {
        applyPowerup(p.type);
        powerups.splice(i, 1);
      }
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-dt * 2.2);
      p.vy *= Math.exp(-dt * 2.2);
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function updateStars(dt) {
    for (const s of starsFar) {
      s.y += s.v * dt;
      if (s.y > H + 4) { s.y = -4; s.x = rand(0, W); }
    }
    for (const s of starsNear) {
      s.y += s.v * dt;
      if (s.y > H + 4) { s.y = -4; s.x = rand(0, W); }
    }
  }

  function update(dt) {
    updateStars(dt);
    if (state !== "playing") {
      updateParticles(dt);
      return;
    }
    updatePlayer(dt);
    updateSpawning(dt);
    updateEnemies(dt);
    updateBoss(dt);
    updateBullets(dt);
    updatePowerups(dt);
    updateParticles(dt);
    if (shake > 0) shake = Math.max(0, shake - dt * 2.4);
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#071426");
    grad.addColorStop(0.55, "#040a14");
    grad.addColorStop(1, "#02060c");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const nebula = ctx.createRadialGradient(W * 0.24, H * 0.28, 0, W * 0.24, H * 0.28, Math.max(W, H) * 0.5);
    nebula.addColorStop(0, "rgba(94, 231, 255, .07)");
    nebula.addColorStop(1, "rgba(94, 231, 255, 0)");
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, W, H);

    const nebula2 = ctx.createRadialGradient(W * 0.8, H * 0.7, 0, W * 0.8, H * 0.7, Math.max(W, H) * 0.45);
    nebula2.addColorStop(0, "rgba(255, 91, 216, .055)");
    nebula2.addColorStop(1, "rgba(255, 91, 216, 0)");
    ctx.fillStyle = nebula2;
    ctx.fillRect(0, 0, W, H);

    ctx.globalAlpha = 0.55;
    ctx.fillStyle = "#8fdcff";
    for (const s of starsFar) ctx.fillRect(s.x, s.y, s.r, s.r);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = "#d7f8ff";
    for (const s of starsNear) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawGlow(x, y, r, color, alpha = 0.3) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawPlayer() {
    if (!player) return;
    if (player.invuln > 0 && Math.floor(player.invuln * 12) % 2 === 0) return;
    const { x, y, r } = player;
    drawGlow(x, y, r * 3.2, "#5ee7ff", 0.26);
    if (player.shield > 0) {
      ctx.strokeStyle = "rgba(79, 255, 176, .8)";
      ctx.lineWidth = 2 * S;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#d9fbff";
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.6);
    ctx.lineTo(r * 0.95, r);
    ctx.lineTo(0, r * 0.55);
    ctx.lineTo(-r * 0.95, r);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#5ee7ff";
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.1);
    ctx.lineTo(r * 0.44, r * 0.3);
    ctx.lineTo(-r * 0.44, r * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ff8c42";
    ctx.beginPath();
    ctx.moveTo(-r * 0.25, r * 0.5);
    ctx.lineTo(0, r * 1.5 + Math.sin(performance.now() * 0.03) * r * 0.22);
    ctx.lineTo(r * 0.25, r * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawEnemies() {
    for (const e of enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const color = e.flash > 0 ? "#ffffff" : e.type === "brute" ? "#ffd166" : e.type === "weaver" ? "#ff5bd8" : "#ff8c42";
      if (e.type === "drone") {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, e.r);
        ctx.lineTo(e.r, -e.r * 0.7);
        ctx.lineTo(0, -e.r * 0.2);
        ctx.lineTo(-e.r, -e.r * 0.7);
        ctx.closePath();
        ctx.fill();
      } else if (e.type === "weaver") {
        ctx.rotate(e.phase || 0);
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2;
          const rr = i % 2 ? e.r * 0.7 : e.r;
          ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = color;
        ctx.fillRect(-e.r, -e.r * 0.7, e.r * 2, e.r * 1.4);
        ctx.fillStyle = "#20140a";
        ctx.fillRect(-e.r * 0.55, -e.r * 0.2, e.r * 1.1, e.r * 0.4);
        ctx.fillStyle = "#fff4c4";
        ctx.fillRect(-e.r * 0.7, e.r * 0.5, e.r * 1.4, e.r * 0.16);
      }
      if (e.hp > 1) {
        ctx.fillStyle = "rgba(0,0,0,.5)";
        ctx.fillRect(-e.r, -e.r - 8 * S, e.r * 2, 3 * S);
        ctx.fillStyle = "#ffd166";
        ctx.fillRect(-e.r, -e.r - 8 * S, e.r * 2 * (e.hp / (e.type === "brute" ? 4 : 2)), 3 * S);
      }
      ctx.restore();
    }
  }

  function drawBoss() {
    if (!boss) return;
    const { x, y, r } = boss;
    ctx.save();
    ctx.translate(x, y);
    drawGlow(0, 0, r * 2.2, "#ff5bd8", 0.18);
    ctx.fillStyle = boss.flash > 0 ? "#ffffff" : "#5b174d";
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.35);
    ctx.lineTo(-r * 0.55, -r);
    ctx.lineTo(r * 0.55, -r);
    ctx.lineTo(r, -r * 0.35);
    ctx.lineTo(r * 0.72, r * 0.72);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.72, r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ff5bd8";
    ctx.lineWidth = 2.2 * S;
    ctx.stroke();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(0, -r * 0.12, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2a0924";
    ctx.beginPath();
    ctx.arc(0, -r * 0.12, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff5bd8";
    for (const side of [-1, 1]) {
      ctx.fillRect(side * r * 0.8 - 3 * S, -r * 0.1, 6 * S, r * 0.65);
    }
    ctx.restore();
  }

  function drawProjectiles() {
    ctx.fillStyle = "#bff8ff";
    for (const b of bullets) {
      ctx.fillRect(b.x - b.r, b.y - b.r * 2.2, b.r * 2, b.r * 4.4);
    }
    for (const b of enemyBullets) {
      ctx.fillStyle = b.color || "#ff5bd8";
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
      const color = p.type === "spread" ? "#ffd166" : p.type === "rapid" ? "#5ee7ff" : "#4fffb0";
      ctx.fillStyle = color;
      ctx.fillRect(-p.r * 0.75, -p.r * 0.75, p.r * 1.5, p.r * 1.5);
      ctx.fillStyle = "#071018";
      ctx.font = `bold ${Math.round(11 * S)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.type === "spread" ? "S" : p.type === "rapid" ? "R" : "O", 0, 1);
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

  function draw() {
    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake * 10, (Math.random() - 0.5) * shake * 7);
    }
    drawBackground();
    drawPowerups();
    drawProjectiles();
    drawEnemies();
    drawBoss();
    drawPlayer();
    drawParticles();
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
  }, { passive: false });

  window.addEventListener("keyup", (event) => {
    const mapped = keyMap[event.code];
    if (mapped) keys[mapped] = false;
  });

  shell.canvas.addEventListener("pointerdown", (event) => {
    if (state !== "playing") return;
    drag.active = true;
    drag.pointerId = event.pointerId;
    drag.x = event.clientX;
    drag.y = event.clientY;
    shell.canvas.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  });

  shell.canvas.addEventListener("pointermove", (event) => {
    if (!drag.active || event.pointerId !== drag.pointerId || state !== "playing") return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    player.x = clamp(player.x + dx, player.r + 8, W - player.r - 8);
    player.y = clamp(player.y + dy, 78 * S, H - player.r - 8);
    event.preventDefault();
  });

  function endDrag(event) {
    if (event.pointerId !== drag.pointerId) return;
    drag.active = false;
    drag.pointerId = null;
  }
  shell.canvas.addEventListener("pointerup", endDrag);
  shell.canvas.addEventListener("pointercancel", endDrag);
  shell.canvas.addEventListener("lostpointercapture", endDrag);

  // ---------------------------------------------------------------------------
  // Loop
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
    initStars();
    player = {
      x: W / 2, y: H - 74 * S, r: 14 * S, speed: 340 * S, lives: 3,
      invuln: 0, fire: 0, spread: 0, rapid: 0, shield: 0
    };
    shell.showOverlay({
      mode: "start",
      eyebrow: "ARCADE / 01",
      title: "SPACE SHOOTER",
      text: "Tembakan otomatis. Hindari peluru pink, kumpulkan power-up, dan kalahkan boss setiap 5 gelombang.",
      button: "MULAI",
      onClick: startGame
    });
    shell.setStatus("SIAP");
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  init();
})();
