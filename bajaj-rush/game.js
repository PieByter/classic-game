(() => {
  "use strict";

  const { clamp, rand, randInt, num, storeSet } = Arcade;
  const BEST_KEY = "classicGame.bajajRush.bestScore";
  const BEST_DELIVERY_KEY = "classicGame.bajajRush.bestDeliveries";

  let shell;
  let ctx;
  let W = 720;
  let H = 960;
  let S = 1;
  let roadHalf = 300;
  let horizon = 300;
  let state = "menu";
  let last = performance.now();

  let score = 0;
  let best = num(BEST_KEY, 0);
  let bestDeliveries = num(BEST_DELIVERY_KEY, 0);
  let deliveries = 0;
  let combo = 0;
  let timeLeft = 60;
  let distance = 0;
  let travel = 0;
  let speed = 18;
  let shake = 0;
  let invuln = 0;
  let slowTimer = 0;
  let spawnGap = 20;
  let pickupDelay = 1.2;
  let dropoffDelay = 0;
  let mission = "none";
  let missionZone = null;
  let player = { lane: 0, targetLane: 0, x: 0 };
  let entities = [];
  let particles = [];
  let hudClock = 0;

  const keys = Object.create(null);

  shell = Arcade.createShell({
    game: "bajajRush",
    brand: "BAJAJ<span>RUSH</span>",
    title: "BAJAJ RUSH",
    footer: "BAJAJ RUSH · ARCADE / 06",
    accent: "#ff8c42",
    status: "SIAP",
    hint: "<kbd>A</kbd>/<kbd>D</kbd> pindah lajur · <kbd>W</kbd>/<kbd>S</kbd> gas/rem · usap di HP",
    stats: [
      { key: "score", label: "SKOR", value: "0" },
      { key: "time", label: "WAKTU", value: "60s", className: "accent-cyan", bar: true },
      { key: "deliver", label: "ANTAR", value: "0", className: "accent-mint" },
      { key: "best", label: "TERBAIK", value: String(best) }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  ctx = shell.canvas.getContext("2d");
  shell.setStat("best", best.toLocaleString("id-ID"));

  const objective = document.createElement("div");
  objective.className = "bajaj-objective";
  objective.textContent = "CARI PENUMPANG";
  shell.ui.appendChild(objective);

  const tip = document.createElement("div");
  tip.className = "bajaj-tip";
  tip.textContent = "JEMPUT PENUMPANG KUNING · ANTAR KE ZONA HIJAU · HINDARI KENDARAAN";
  shell.ui.appendChild(tip);

  // ---------------------------------------------------------------------------

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      S = clamp(Math.min(W / 700, H / 900), 0.62, 1.35);
      roadHalf = Math.min(W * 0.45, 330 * S);
      horizon = H * 0.3;
      player.x = laneX(player.lane, 1);
    });
  }

  function laneX(lane, scale) {
    return W / 2 + lane * roadHalf * 0.58 * scale;
  }

  function proj(z) {
    const scale = 1 / (1 + Math.max(0, z) * 0.034);
    return {
      scale,
      y: horizon + (H * 0.53) * scale
    };
  }

  function resetGame() {
    score = 0;
    deliveries = 0;
    combo = 0;
    timeLeft = 60;
    distance = 0;
    travel = 0;
    speed = 18;
    shake = 0;
    invuln = 0;
    slowTimer = 0;
    spawnGap = 20;
    pickupDelay = 1.2;
    dropoffDelay = 0;
    mission = "none";
    missionZone = null;
    player.lane = 0;
    player.targetLane = 0;
    player.x = laneX(0, 1);
    entities = [];
    particles = [];
    objective.textContent = "CARI PENUMPANG";
    objective.classList.remove("carry");
    updateHud(true);
  }

  function startGame() {
    shell.audio.ensure();
    resize();
    resetGame();
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("JALAN");
    last = performance.now();
    shell.toast("CARI PENUMPANG DI ZONA KUNING", 1800);
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("JALAN");
    last = performance.now();
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: "Jalanan sedang sepi. Tekan P, Escape, atau tombol di bawah untuk lanjut.",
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
    if (deliveries > bestDeliveries) {
      bestDeliveries = deliveries;
      storeSet(BEST_DELIVERY_KEY, bestDeliveries);
    }
    shell.setStats({ best: best.toLocaleString("id-ID"), time: "0s" });
    shell.setStat("time", "0s", { bar: 0, urgent: true });
    shell.setStat("best", best.toLocaleString("id-ID"));
    shell.showOverlay({
      mode: "over",
      eyebrow: "WAKTU HABIS",
      title: "SELESAI",
      text: `Skor ${score.toLocaleString("id-ID")} · ${deliveries} antar · combo x${combo}. Terbaik: ${best.toLocaleString("id-ID")}.`,
      button: "MAIN LAGI",
      onClick: startGame
    });
    shell.setStatus("GAME OVER");
    shell.audio.sweep(320, 80, 0.5, "sawtooth", 0.035);
  }

  function updateHud(force) {
    shell.setStat("score", Math.floor(score).toLocaleString("id-ID"));
    shell.setStat("deliver", deliveries);
    shell.setStat("time", `${Math.max(0, Math.ceil(timeLeft))}s`, {
      bar: clamp((timeLeft / 60) * 100, 0, 100),
      urgent: timeLeft <= 15
    });
    if (force) shell.setStat("best", best.toLocaleString("id-ID"));
  }

  // ---------------------------------------------------------------------------
  // Spawning
  // ---------------------------------------------------------------------------

  function spawnObstacles() {
    const lanes = [-1, 0, 1].sort(() => Math.random() - 0.5);
    const count = Math.random() < 0.32 ? 2 : 1;
    for (let i = 0; i < count; i += 1) {
      const roll = Math.random();
      const type = roll < 0.34 ? "car" : roll < 0.55 ? "bus" : roll < 0.78 ? "bike" : "hole";
      entities.push({
        kind: "obstacle",
        type,
        lane: lanes[i],
        z: 160 + i * 4 + rand(0, 8),
        w: type === "bus" ? 0.42 : type === "bike" ? 0.18 : type === "hole" ? 0.3 : 0.32,
        color: ["#ff5bd8", "#5ee7ff", "#ffd166", "#b388ff"][randInt(0, 3)]
      });
    }
  }

  function spawnMission(kind) {
    let lane = Math.random() < 0.5 ? -1 : 1;
    if (missionZone && lane === missionZone.lane) lane = -lane;
    missionZone = {
      kind,
      lane,
      z: 165,
      handled: false
    };
    entities.push(missionZone);
  }

  function crash(entity) {
    if (invuln > 0) return;
    entity.hit = true;
    invuln = 2;
    slowTimer = 1.5;
    combo = 0;
    timeLeft = Math.max(0, timeLeft - 3);
    shake = 0.7;
    speed *= 0.4;
    shell.audio.noise(0.25, 0.045, 600);
    shell.audio.sweep(280, 90, 0.3, "sawtooth", 0.035);
    shell.toast("TABRAKAN! -3 DETIK")
    for (let i = 0; i < 18; i += 1) {
      const a = rand(0, Math.PI * 2);
      particles.push({
        x: player.x,
        y: H * 0.8,
        vx: Math.cos(a) * rand(40, 220) * S,
        vy: Math.sin(a) * rand(30, 200) * S,
        life: rand(0.25, 0.65),
        maxLife: 0.65,
        size: rand(1.5, 4) * S,
        color: Math.random() < 0.5 ? "#ffd166" : "#ff8c42"
      });
    }
    if (timeLeft <= 0) gameOver();
  }

  function deliver() {
    deliveries += 1;
    combo += 1;
    const bonus = [25, 50, 75][Math.min(2, combo - 1)];
    const added = Math.round(8 + rand(0, 4));
    score += 100 + bonus;
    timeLeft = Math.min(90, timeLeft + added);
    mission = "none";
    missionZone = null;
    pickupDelay = 2;
    objective.textContent = "CARI PENUMPANG";
    objective.classList.remove("carry");
    shell.audio.tone(880, 0.08, "triangle", 0.03);
    shell.audio.tone(1180, 0.1, "triangle", 0.025, 0.08);
    shell.audio.tone(1480, 0.12, "sine", 0.02, 0.16);
    shell.toast(`ANTAR SELESAI +${added} DETIK · BONUS ${bonus}`);
    updateHud(true);
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------

  function updatePlayer(dt) {
    const laneDiff = player.targetLane - player.lane;
    player.lane += laneDiff * Math.min(1, dt * 9);
    if (Math.abs(laneDiff) < 0.01) player.lane = player.targetLane;
    player.x = laneX(player.lane, 1);
  }

  function updateWorld(dt) {
    if (invuln > 0) invuln -= dt;
    if (shake > 0) shake = Math.max(0, shake - dt * 2.2);
    if (slowTimer > 0) slowTimer -= dt;

    const base = 18 + Math.min(16, travel * 0.018);
    const gas = keys.up ? 1.18 : 1;
    const brake = keys.down ? 0.7 : 1;
    const slow = slowTimer > 0 ? 0.55 : 1;
    speed = base * gas * brake * slow;

    travel += speed * dt;
    distance += speed * dt;
    score += speed * dt * 0.7;
    timeLeft -= dt;

    updatePlayer(dt);

    spawnGap -= speed * dt;
    if (spawnGap <= 0) {
      spawnObstacles();
      spawnGap = rand(22, 34);
    }

    if (mission === "none") {
      if (pickupDelay > 0) {
        pickupDelay -= dt;
        if (pickupDelay <= 0) {
          spawnMission("pickup");
          mission = "pickup";
          objective.textContent = "JEMPUT PENUMPANG KUNING";
          objective.classList.remove("carry");
        }
      }
    } else if (mission === "carry") {
      if (!missionZone) {
        if (dropoffDelay > 0) {
          dropoffDelay -= dt;
          if (dropoffDelay <= 0) {
            spawnMission("dropoff");
            objective.textContent = "ANTAR KE ZONA HIJAU";
            objective.classList.add("carry");
          }
        }
      }
    }

    for (let i = entities.length - 1; i >= 0; i -= 1) {
      const e = entities[i];
      e.z -= speed * dt;

      if (e.kind === "obstacle") {
        if (!e.hit && e.z < 7 && e.z > -3 && Math.abs(player.lane - e.lane) < 0.58) {
          crash(e);
        }
      } else if (!e.handled && e.z <= 7 && e.z > -6) {
        e.handled = true;
        const inLane = Math.abs(player.lane - e.lane) < 0.6;
        if (e.kind === "pickup") {
          if (inLane && mission === "pickup") {
            mission = "carry";
            missionZone = null;
            dropoffDelay = 1.6;
            objective.textContent = "ANTAR KE ZONA HIJAU";
            objective.classList.add("carry");
            score += 40;
            shell.audio.tone(990, 0.08, "triangle", 0.03);
            shell.audio.tone(1320, 0.1, "triangle", 0.025, 0.07);
            shell.toast("PENUMPANG NAIK · ANTAR SEKARANG");
          } else {
            mission = "none";
            missionZone = null;
            pickupDelay = 2.4;
            objective.textContent = "CARI PENUMPANG";
            objective.classList.remove("carry");
            shell.toast("PENUMPANG TERLEWAT");
          }
        } else if (e.kind === "dropoff") {
          if (inLane && mission === "carry") {
            deliver();
          } else {
            missionZone = null;
            dropoffDelay = 2.2;
            objective.textContent = "TITIK ANTAR TERLEWAT · PUTAR BALIK";
            objective.classList.add("carry");
            shell.toast("TITIK ANTAR TERLEWAT");
          }
        }
      }

      if (e.z < -14) entities.splice(i, 1);
    }

    if (timeLeft <= 0) {
      timeLeft = 0;
      gameOver();
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 240 * S * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function update(dt) {
    if (state === "playing") {
      updateWorld(dt);
      hudClock += dt;
      if (hudClock > 0.1) {
        hudClock = 0;
        updateHud(false);
      }
    }
    updateParticles(dt);
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, horizon + 40 * S);
    g.addColorStop(0, "#07101c");
    g.addColorStop(0.7, "#0a1a27");
    g.addColorStop(1, "#123044");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, horizon + 40 * S);

    ctx.fillStyle = "rgba(94, 231, 255, .5)";
    for (let i = 0; i < 40; i += 1) {
      const x = (i * 97) % W;
      const y = (i * 53) % (horizon * 0.7);
      ctx.globalAlpha = 0.25 + (i % 5) * 0.1;
      ctx.fillRect(x, y, 1.4, 1.4);
    }
    ctx.globalAlpha = 1;

    const skyline = 34;
    for (let i = 0; i < skyline; i += 1) {
      const bw = W / skyline * 0.9;
      const x = (i / skyline) * W;
      const h = (14 + ((i * 37) % 55)) * S;
      ctx.fillStyle = i % 3 === 0 ? "#0c1d2a" : "#091722";
      ctx.fillRect(x, horizon - h, bw, h);
      ctx.fillStyle = i % 4 === 0 ? "rgba(255, 91, 216, .55)" : "rgba(94, 231, 255, .4)";
      ctx.fillRect(x, horizon - h, bw, 1.4 * S);
    }

    const glowY = horizon - 20 * S;
    const glow = ctx.createLinearGradient(0, glowY - 90 * S, 0, glowY + 90 * S);
    glow.addColorStop(0, "rgba(255, 140, 66, 0)");
    glow.addColorStop(0.5, "rgba(255, 140, 66, .09)");
    glow.addColorStop(1, "rgba(255, 140, 66, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, glowY - 90 * S, W, 180 * S);
  }

  function drawRoad() {
    const far = proj(170);
    const farHalf = roadHalf * far.scale;
    const bottomY = H;
    const horizonY = horizon;

    const roadGrad = ctx.createLinearGradient(0, horizonY, 0, bottomY);
    roadGrad.addColorStop(0, "#0c1a24");
    roadGrad.addColorStop(1, "#0a141d");
    ctx.fillStyle = roadGrad;
    ctx.beginPath();
    ctx.moveTo(W / 2 - farHalf, horizonY);
    ctx.lineTo(W / 2 + farHalf, horizonY);
    ctx.lineTo(W / 2 + roadHalf, bottomY);
    ctx.lineTo(W / 2 - roadHalf, bottomY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(94, 231, 255, .06)";
    ctx.beginPath();
    ctx.moveTo(W / 2 + farHalf, horizonY);
    ctx.lineTo(W / 2 + farHalf + farHalf * 0.22, horizonY);
    ctx.lineTo(W / 2 + roadHalf * 1.18, bottomY);
    ctx.lineTo(W / 2 + roadHalf, bottomY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255, 91, 216, .05)";
    ctx.beginPath();
    ctx.moveTo(W / 2 - farHalf, horizonY);
    ctx.lineTo(W / 2 - farHalf - farHalf * 0.22, horizonY);
    ctx.lineTo(W / 2 - roadHalf * 1.18, bottomY);
    ctx.lineTo(W / 2 - roadHalf, bottomY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(94, 231, 255, .55)";
    ctx.lineWidth = 2 * S;
    ctx.beginPath();
    ctx.moveTo(W / 2 - farHalf, horizonY);
    ctx.lineTo(W / 2 - roadHalf, bottomY);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 91, 216, .55)";
    ctx.beginPath();
    ctx.moveTo(W / 2 + farHalf, horizonY);
    ctx.lineTo(W / 2 + roadHalf, bottomY);
    ctx.stroke();

    const offset = travel % 18;
    for (let i = 0; i < 12; i += 1) {
      const z1 = i * 18 - offset + 10;
      const z2 = z1 + 7;
      if (z1 < 1) continue;
      const p1 = proj(z1);
      const p2 = proj(z2);
      for (const side of [-0.3, 0.3]) {
        ctx.strokeStyle = "rgba(94, 231, 255, .18)";
        ctx.lineWidth = Math.max(1, 5 * p1.scale) * S;
        ctx.beginPath();
        ctx.moveTo(W / 2 + roadHalf * side * p1.scale, p1.y);
        ctx.lineTo(W / 2 + roadHalf * side * p2.scale, p2.y);
        ctx.stroke();
      }
    }

    const lampOffset = travel % 40;
    for (let i = 0; i < 9; i += 1) {
      const z = i * 40 - lampOffset + 14;
      if (z < 3) continue;
      const p = proj(z);
      for (const side of [-1, 1]) {
        const x = W / 2 + side * roadHalf * 1.22 * p.scale;
        const poleH = 46 * p.scale * S;
        ctx.strokeStyle = "rgba(160, 200, 210, .35)";
        ctx.lineWidth = Math.max(1, 3 * p.scale) * S;
        ctx.beginPath();
        ctx.moveTo(x, p.y);
        ctx.lineTo(x, p.y - poleH);
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 209, 102, .75)";
        ctx.beginPath();
        ctx.arc(x, p.y - poleH, Math.max(1.4, 5 * p.scale * S), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.15;
        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(x, p.y - poleH, Math.max(4, 20 * p.scale * S), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    const buildOffset = travel % 64;
    for (let i = 0; i < 8; i += 1) {
      const z = i * 64 - buildOffset + 30;
      if (z < 8) continue;
      const p = proj(z);
      for (const side of [-1, 1]) {
        const x = W / 2 + side * roadHalf * (1.55 + (i % 3) * 0.16) * p.scale;
        const bw = (26 + (i % 4) * 14) * p.scale * S;
        const bh = (60 + (i % 5) * 40) * p.scale * S;
        ctx.fillStyle = "rgba(7, 17, 26, .95)";
        ctx.fillRect(x - bw / 2, p.y - bh, bw, bh);
        ctx.fillStyle = i % 2 === 0 ? "rgba(94, 231, 255, .7)" : "rgba(255, 91, 216, .7)";
        ctx.fillRect(x - bw / 2, p.y - bh, bw, Math.max(1.6, 3 * p.scale) * S);
        ctx.globalAlpha = 0.5;
        ctx.fillRect(x + (side > 0 ? -bw / 2 : bw / 2 - 2 * p.scale * S), p.y - bh, Math.max(1.2, 2.4 * p.scale) * S, bh);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "rgba(255, 209, 102, .28)";
        for (let wy = 0; wy < 3; wy += 1) {
          ctx.fillRect(x - bw * 0.25, p.y - bh + (0.25 + wy * 0.2) * bh, Math.max(1, 3 * p.scale * S), Math.max(1, 3 * p.scale * S));
        }
      }
    }
  }

  function drawMissionZone(e) {
    const p = proj(e.z);
    const x = laneX(e.lane, p.scale);
    const w = roadHalf * 0.44 * p.scale;
    const h = 46 * p.scale * S;
    const color = e.kind === "pickup" ? "#ffd166" : "#4fffb0";

    ctx.save();
    ctx.globalAlpha = e.z < 16 ? 0.9 : 0.55;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.2, 3 * p.scale * S);
    ctx.fillStyle = e.kind === "pickup" ? "rgba(255, 209, 102, .16)" : "rgba(79, 255, 176, .14)";
    ctx.beginPath();
    ctx.ellipse(x, p.y, w * 0.52, h * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (e.z < 120) {
      const bob = Math.sin(performance.now() * 0.006) * 2 * p.scale * S;
      if (e.kind === "pickup") {
        const r = Math.max(2, 9 * p.scale * S);
        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(x, p.y - 22 * p.scale * S + bob, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x - r * 0.8, p.y - 22 * p.scale * S + bob + r, r * 1.6, r * 1.4);
      } else {
        ctx.fillStyle = "#4fffb0";
        ctx.fillRect(x - 1.4 * p.scale * S, p.y - 30 * p.scale * S + bob, 2.8 * p.scale * S, 26 * p.scale * S);
        ctx.beginPath();
        ctx.moveTo(x, p.y - 32 * p.scale * S + bob);
        ctx.lineTo(x + 16 * p.scale * S, p.y - 26 * p.scale * S + bob);
        ctx.lineTo(x, p.y - 20 * p.scale * S + bob);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawObstacle(e) {
    const p = proj(e.z);
    if (p.scale < 0.04) return;
    const x = laneX(e.lane, p.scale);
    const unit = S * p.scale * 42;
    ctx.save();
    ctx.translate(x, p.y);
    ctx.scale(unit / 42, unit / 42);

    ctx.fillStyle = "rgba(0, 0, 0, .35)";
    ctx.beginPath();
    ctx.ellipse(0, 4, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    if (e.type === "hole") {
      ctx.fillStyle = "#02060a";
      ctx.beginPath();
      ctx.ellipse(0, 0, 30, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 92, 108, .65)";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (e.type === "bike") {
      ctx.fillStyle = "#0b1a24";
      ctx.fillRect(-8, -22, 16, 26);
      ctx.fillStyle = e.color;
      ctx.fillRect(-6, -34, 12, 14);
      ctx.beginPath();
      ctx.arc(0, -40, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === "bus") {
      ctx.fillStyle = "#0d2430";
      ctx.fillRect(-36, -74, 72, 76);
      ctx.fillStyle = e.color;
      ctx.fillRect(-36, -74, 72, 7);
      ctx.fillRect(-36, -20, 72, 4);
      ctx.fillStyle = "rgba(180, 240, 255, .35)";
      for (let i = 0; i < 3; i += 1) ctx.fillRect(-28 + i * 20, -58, 14, 16);
      ctx.fillStyle = "#ff5c6c";
      ctx.fillRect(-28, -6, 10, 4);
      ctx.fillRect(18, -6, 10, 4);
    } else {
      ctx.fillStyle = "#0d1c26";
      ctx.fillRect(-28, -44, 56, 48);
      ctx.fillStyle = e.color;
      ctx.fillRect(-28, -44, 56, 6);
      ctx.fillStyle = "rgba(180, 240, 255, .4)";
      ctx.fillRect(-20, -36, 40, 14);
      ctx.fillStyle = "#ff5c6c";
      ctx.fillRect(-22, -6, 10, 4);
      ctx.fillRect(12, -6, 10, 4);
    }
    ctx.restore();
  }

  function drawPlayer() {
    const x = player.x;
    const y = H * 0.83;
    const unit = 62 * S;
    const tilt = (player.targetLane - player.lane) * 0.18;
    const bounce = Math.sin(performance.now() * 0.02) * 1.2 * S;

    if (invuln > 0 && Math.floor(invuln * 12) % 2 === 0) return;

    ctx.save();
    ctx.translate(x, y + bounce);
    ctx.rotate(tilt);
    ctx.scale(unit / 62, unit / 62);

    ctx.fillStyle = "rgba(0, 0, 0, .4)";
    ctx.beginPath();
    ctx.ellipse(0, 10, 46, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ff8c42";
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-30, -50, 60, 56, 10) : ctx.rect(-30, -50, 60, 56);
    ctx.fill();
    ctx.fillStyle = "#ffb066";
    ctx.fillRect(-24, -44, 48, 8);

    ctx.fillStyle = "#1b120c";
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-34, -82, 68, 34, 8) : ctx.rect(-34, -82, 68, 34);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(-34, -82, 68, 4);
    ctx.fillStyle = "rgba(180, 240, 255, .35)";
    ctx.fillRect(-26, -74, 52, 12);

    if (mission === "carry") {
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(8, -64, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(3, -58, 10, 10);
    }

    ctx.fillStyle = "#05090c";
    for (const dx of [-24, 24]) {
      ctx.beginPath();
      ctx.arc(dx, 2, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 6, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ff5c6c";
    ctx.fillRect(-26, -8, 11, 4);
    ctx.fillRect(15, -8, 11, 4);
    ctx.fillStyle = "#4fffb0";
    ctx.fillRect(-16, -16, 32, 3);

    ctx.strokeStyle = "rgba(94, 231, 255, .8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-30, 4);
    ctx.lineTo(-38, 18);
    ctx.moveTo(30, 4);
    ctx.lineTo(38, 18);
    ctx.stroke();

    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawObjectiveArrow() {
    if (!missionZone || missionZone.z < 12) return;
    const p = proj(missionZone.z);
    const x = laneX(missionZone.lane, p.scale);
    const y = p.y - 48 * p.scale * S - Math.abs(Math.sin(performance.now() * 0.005)) * 8 * p.scale * S;
    const color = missionZone.kind === "pickup" ? "#ffd166" : "#4fffb0";
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + 12 * p.scale * S + 6);
    ctx.lineTo(x - 8 * p.scale * S, y + 2);
    ctx.lineTo(x + 8 * p.scale * S, y + 2);
    ctx.closePath();
    ctx.fill();
  }

  function draw() {
    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake * 14, (Math.random() - 0.5) * shake * 8);
    }

    drawSky();
    drawRoad();

    const sorted = entities.slice().sort((a, b) => b.z - a.z);
    for (const e of sorted) {
      if (e.kind === "obstacle") drawObstacle(e);
      else drawMissionZone(e);
    }

    drawObjectiveArrow();
    drawPlayer();
    drawParticles();
    ctx.restore();

    if (state === "playing" && timeLeft <= 15) {
      ctx.strokeStyle = "rgba(255, 92, 108, .18)";
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, W - 6, H - 6);
    }
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  window.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "KeyA", "ArrowRight", "KeyD", "ArrowUp", "KeyW", "ArrowDown", "KeyS", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === "ArrowLeft" || event.code === "KeyA") {
      if (!event.repeat) player.targetLane = Math.max(-1, player.targetLane - 1);
    } else if (event.code === "ArrowRight" || event.code === "KeyD") {
      if (!event.repeat) player.targetLane = Math.min(1, player.targetLane + 1);
    } else if (event.code === "ArrowUp" || event.code === "KeyW") {
      keys.up = true;
    } else if (event.code === "ArrowDown" || event.code === "KeyS") {
      keys.down = true;
    } else if (event.code === "Space") {
      if (state === "playing" && shell.audio) {
        shell.audio.tone(380, 0.12, "square", 0.02);
        shell.audio.tone(300, 0.14, "square", 0.02, 0.13);
      }
    }
  }, { passive: false });

  window.addEventListener("keyup", (event) => {
    if (event.code === "ArrowUp" || event.code === "KeyW") keys.up = false;
    if (event.code === "ArrowDown" || event.code === "KeyS") keys.down = false;
  });

  Arcade.attachSwipe(shell.stage, (dir) => {
    if (state !== "playing") return;
    if (dir === "left") player.targetLane = Math.max(-1, player.targetLane - 1);
    else if (dir === "right") player.targetLane = Math.min(1, player.targetLane + 1);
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
    resetGame();
    shell.showOverlay({
      mode: "start",
      eyebrow: "ARCADE / 06",
      title: "BAJAJ RUSH",
      text: "Jemput penumpang di zona kuning, antar ke zona hijau, dan hindari kendaraan. Setiap antar menambah waktu. Jangan sampai waktu habis!",
      button: "MULAI",
      onClick: startGame
    });
    shell.setStatus("SIAP");
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  init();
})();
