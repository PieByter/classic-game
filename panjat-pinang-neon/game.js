(() => {
  "use strict";

  const { clamp, num, storeSet } = Arcade;

  const BEST_SCORE_KEY = "classicGame.panjatPinangNeon.bestScore";
  const BEST_HEIGHT_KEY = "classicGame.panjatPinangNeon.bestHeight";
  const TIME_LIMIT = 45;
  const TOP_HEIGHT = 100;
  const GATE_HEIGHTS = [20, 40, 60, 80];
  const GATE_ZONE_HALF = 0.16;
  const GATE_SPEED = 0.8;
  const GATE_LIMIT = 2.4;
  const PEAK_BONUS = 300;
  const TIME_BONUS_PER_SECOND = 25;
  const PRIZE_DATA = [
    { height: 25, name: "KERUPUK", bonus: 100, color: "#5ee7ff" },
    { height: 50, name: "KERANJANG", bonus: 200, color: "#4fffb0" },
    { height: 75, name: "SEPEDA", bonus: 300, color: "#ff5bd8" },
    { height: 100, name: "PIALA", bonus: 500, color: "#ffd166" }
  ];

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let shell;
  let g;
  let W = 900;
  let H = 760;
  let ppm = 18;
  let anchorY = 390;
  let poleX = 450;
  let poleW = 46;
  let narrow = false;
  let skyGrad = null;
  let highGrad = null;

  let state = "menu";
  let lastWon = false;
  let lastTimeBonus = 0;
  let score = 0;
  let height = 0;
  let timeLeft = TIME_LIMIT;
  let slip = 0;
  let prizeBonus = 0;
  let falls = 0;
  let gatesCleared = 0;
  let nextGateIndex = 0;
  let nextHand = "left";
  let lastSide = null;
  let lastPressTime = 0;
  let gateActive = false;
  let gateTime = 0;
  let gateMarker = 0;
  let fallAnim = null;
  let camY = 8;
  let shake = 0;
  let slipFlash = 0;
  let handAnim = { left: 0, right: 0 };
  let elapsed = 0;
  let last = performance.now();
  let announce = null;
  let particles = [];
  let floats = [];
  let prizes = PRIZE_DATA.map((prize) => ({ ...prize, collected: false }));
  let bestScore = num(BEST_SCORE_KEY, 0);
  let bestHeight = num(BEST_HEIGHT_KEY, 0);

  let leftBtn;
  let rightBtn;
  let gateBtn;

  const stars = Array.from({ length: 74 }, (_, i) => ({
    x: ((i * 137.5) % 100) / 100,
    y: ((i * 61.7) % 100) / 100,
    size: 1 + (i % 3) * 0.7,
    phase: i * 1.7
  }));

  shell = Arcade.createShell({
    game: "panjatPinangNeon",
    brand: "PANJAT PINANG<span>NEON</span>",
    title: "PANJAT PINANG NEON",
    footer: "PANJAT PINANG NEON · TRADISI / 32",
    accent: "#ffd166",
    status: "SIAP",
    hint: "<kbd>A</kbd> <kbd>D</kbd> bergantian memanjat · <kbd>Space</kbd> cekam gerbang · di HP: tombol KIRI / KANAN / CEKAM",
    stats: [
      { key: "skor", label: "SKOR", value: "0" },
      { key: "tinggi", label: "TINGGI", value: "0 m", className: "accent-mint" },
      { key: "waktu", label: "WAKTU", value: "45.0s", className: "accent-cyan", bar: true },
      { key: "rekor", label: "REKOR", value: String(bestScore) }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  g = shell.canvas.getContext("2d");
  shell.setStat("rekor", bestScore.toLocaleString("id-ID"));

  // Kontrol sentuh -------------------------------------------------------------
  const controls = document.createElement("div");
  controls.className = "pp-controls";
  controls.innerHTML = `
    <button class="pp-btn pp-left" type="button" data-hand="left" aria-label="Panjat tangan kiri (A)">
      <span class="pp-tag">A</span><b>◀ KIRI</b>
    </button>
    <button class="pp-btn pp-grip" type="button" data-action="gate" aria-label="Cekam gerbang (Spasi)">
      <span class="pp-tag">SPASI</span><b>CEKAM</b>
    </button>
    <button class="pp-btn pp-right" type="button" data-hand="right" aria-label="Panjat tangan kanan (D)">
      <span class="pp-tag">D</span><b>KANAN ▶</b>
    </button>
  `;
  shell.ui.appendChild(controls);

  leftBtn = controls.querySelector(".pp-left");
  rightBtn = controls.querySelector(".pp-right");
  gateBtn = controls.querySelector(".pp-grip");

  function flashButton(button) {
    button.classList.add("pressed");
    setTimeout(() => button.classList.remove("pressed"), 110);
  }

  function bindButton(button, action) {
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      action();
      flashButton(button);
      button.blur();
    });
    button.addEventListener("click", (event) => {
      if (event.detail !== 0) return;
      action();
      flashButton(button);
    });
  }

  bindButton(leftBtn, () => pressHand("left"));
  bindButton(rightBtn, () => pressHand("right"));
  bindButton(gateBtn, () => pressGate());

  // ---------------------------------------------------------------------------
  // Alur permainan
  // ---------------------------------------------------------------------------

  function resetRun() {
    score = 0;
    height = 0;
    timeLeft = TIME_LIMIT;
    slip = 0;
    prizeBonus = 0;
    falls = 0;
    gatesCleared = 0;
    nextGateIndex = 0;
    nextHand = "left";
    lastSide = null;
    lastPressTime = 0;
    gateActive = false;
    gateTime = 0;
    gateMarker = 0;
    fallAnim = null;
    camY = 8;
    shake = 0;
    slipFlash = 0;
    handAnim = { left: 0, right: 0 };
    announce = null;
    particles = [];
    floats = [];
    prizes = PRIZE_DATA.map((prize) => ({ ...prize, collected: false }));
    lastWon = false;
    lastTimeBonus = 0;
  }

  function startGame() {
    resetRun();
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("PANJAT!");
    shell.audio.ensure();
    updateHud();
    shell.toast("A / D BERGANTIAN · CEKAM SAAT DI ZONA HIJAU", 1900);
    setAnnounce("PANJAT!", "RAIH PUNCAK 100 M", "#ffd166");
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus(gateActive ? "CEKAM!" : "PANJAT!");
    lastPressTime = performance.now();
    last = performance.now();
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `Tinggi ${Math.floor(height)} m · skor ${liveScore().toLocaleString("id-ID")} · sisa waktu ${Math.max(0, timeLeft).toFixed(1)} dtk.\nTekan P, Escape, atau tombol di bawah untuk melanjutkan.`,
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

  function liveScore() {
    return Math.floor(height) + prizeBonus;
  }

  function updateHud() {
    const shownScore = state === "over" ? score : liveScore();
    shell.setStat("skor", shownScore.toLocaleString("id-ID"));
    shell.setStat("tinggi", `${Math.floor(height)} m`);
    shell.setStat("waktu", `${Math.max(0, timeLeft).toFixed(1)}s`, {
      bar: clamp((timeLeft / TIME_LIMIT) * 100, 0, 100),
      urgent: timeLeft <= 10
    });
    shell.setStat("rekor", Math.max(bestScore, shownScore).toLocaleString("id-ID"));
    leftBtn.classList.toggle("is-next", state === "playing" && !gateActive && !fallAnim && nextHand === "left");
    rightBtn.classList.toggle("is-next", state === "playing" && !gateActive && !fallAnim && nextHand === "right");
    gateBtn.classList.toggle("is-hot", state === "playing" && gateActive);
  }

  function collectPrizes() {
    for (const prize of prizes) {
      if (!prize.collected && height >= prize.height) {
        prize.collected = true;
        prizeBonus += prize.bonus;
        if (state === "playing") {
          setAnnounce(`HADIAH ${prize.height} M`, `${prize.name} · +${prize.bonus}`, prize.color);
          spawnBurst(0, prize.height, 18, [prize.color, "#ffffff", "#ffd166"], 70, 2.4);
          shell.audio.tone(720, 0.08, "triangle", 0.028);
          shell.audio.tone(960, 0.1, "triangle", 0.024, 0.08);
          shell.audio.tone(1240, 0.14, "sine", 0.02, 0.16);
        }
      }
    }
  }

  function finishAttempt(won) {
    if (state !== "playing") return;
    state = "over";
    lastWon = won;
    gateActive = false;
    fallAnim = null;
    collectPrizes();
    const finalHeight = won ? TOP_HEIGHT : clamp(Math.floor(height), 0, TOP_HEIGHT);
    height = finalHeight;
    lastTimeBonus = won ? Math.ceil(Math.max(0, timeLeft)) * TIME_BONUS_PER_SECOND : 0;
    score = finalHeight + prizeBonus + (won ? PEAK_BONUS + lastTimeBonus : 0);
    const isNewBest = score > bestScore;
    if (score > bestScore) {
      bestScore = score;
      storeSet(BEST_SCORE_KEY, bestScore);
    }
    if (finalHeight > bestHeight) {
      bestHeight = finalHeight;
      storeSet(BEST_HEIGHT_KEY, bestHeight);
    }
    updateHud();
    shell.setStatus(won ? "PUNCAK!" : "SELESAI");

    if (won) {
      spawnBurst(0, 100, 34, ["#ffd166", "#4fffb0", "#5ee7ff", "#ff5bd8"], 130, 4.5);
      shell.audio.sweep(420, 1200, 0.5, "triangle", 0.04);
      shell.audio.tone(1320, 0.22, "sine", 0.03, 0.36);
      shell.audio.tone(1760, 0.24, "sine", 0.022, 0.5);
    } else {
      shell.audio.sweep(320, 80, 0.55, "sawtooth", 0.04);
      shell.audio.noise(0.35, 0.035, 500);
    }

    const collected = prizes.filter((prize) => prize.collected).length;
    const lines = [
      `Skor ${score.toLocaleString("id-ID")} · Tinggi ${finalHeight} m`,
      `Hadiah ${collected}/${prizes.length} · +${prizeBonus.toLocaleString("id-ID")}`
    ];
    if (won) {
      lines.push(`Bonus: puncak +${PEAK_BONUS} · waktu +${lastTimeBonus.toLocaleString("id-ID")}`);
    } else {
      lines.push("Waktu habis sebelum mencapai puncak.");
    }
    lines.push(`Rekor: ${bestScore.toLocaleString("id-ID")} poin · ${bestHeight} m`);

    shell.showOverlay({
      mode: "over",
      eyebrow: isNewBest ? "REKOR BARU" : won ? "PUNCAK DIRAIH" : "WAKTU HABIS",
      title: won ? "MENANG!" : "SELESAI",
      text: lines.join("\n"),
      button: "MAIN LAGI",
      onClick: startGame
    });
  }

  // ---------------------------------------------------------------------------
  // Mekanik memanjat
  // ---------------------------------------------------------------------------

  function otherHand(side) {
    return side === "left" ? "right" : "left";
  }

  function setAnnounce(text, sub, color) {
    announce = { text, sub, color, life: 1.25, max: 1.25 };
  }

  function addFloat(text, color, offsetX = 0, offsetY = 0) {
    floats.push({
      text,
      color,
      xOff: offsetX + (Math.random() - 0.5) * 18,
      y: height + 0.9 + offsetY,
      life: 1,
      max: 1
    });
  }

  function spawnBurst(xOff, y, count, colors, speed = 80, up = 2.2) {
    const total = reduceMotion ? Math.ceil(count * 0.45) : count;
    for (let i = 0; i < total; i += 1) {
      particles.push({
        x: xOff + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 1.2,
        vx: (Math.random() - 0.5) * speed,
        vy: (Math.random() - 0.2) * up,
        gravity: 4.6,
        size: 1.6 + Math.random() * 3,
        life: 0.5 + Math.random() * 0.6,
        max: 1.1,
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: Math.random() < 0.5 ? "dot" : "shard"
      });
    }
  }

  function triggerSlip(reason) {
    if (state !== "playing" || fallAnim) return;
    slip = 0;
    falls += 1;
    const target = Math.max(0, height - 10);
    fallAnim = { from: height, to: target, t: 0, dur: 0.5 };
    gateActive = false;
    shake = 11;
    slipFlash = 1;
    spawnBurst(0, height, 22, ["#ff5c6c", "#ff8c42", "#ffd166"], 130, 1.2);
    setAnnounce("LICIN!", reason === "gate" ? "TERGELINCIR · -10 M" : "TIANG TERLALU LICIN · -10 M", "#ff5c6c");
    addFloat("-10 m", "#ff5c6c", 0, 0.4);
    shell.audio.noise(0.32, 0.05, 520);
    shell.audio.sweep(300, 60, 0.5, "sawtooth", 0.04);
    shell.setStatus("TERGELINCIR!");
    updateHud();
  }

  function activateGate() {
    if (gateActive || nextGateIndex >= GATE_HEIGHTS.length) return;
    gateActive = true;
    gateTime = 0;
    gateMarker = 0;
    shell.audio.tone(520, 0.09, "square", 0.025);
    shell.audio.tone(780, 0.12, "triangle", 0.022, 0.08);
    shell.setStatus("CEKAM!");
    updateHud();
  }

  function resolveGate(success) {
    if (!gateActive) return;
    gateActive = false;
    if (success) {
      gatesCleared += 1;
      nextGateIndex += 1;
      slip = Math.max(0, slip - 30);
      spawnBurst(0, height, 14, ["#4fffb0", "#ffd166", "#ffffff"], 90, 2.8);
      setAnnounce("CEKAM!", "CENGKERAMAN KUAT · LICIN TURUN", "#4fffb0");
      shell.audio.tone(880, 0.09, "triangle", 0.03);
      shell.audio.tone(1180, 0.12, "sine", 0.024, 0.07);
      shell.audio.tone(1480, 0.16, "sine", 0.02, 0.15);
      shell.setStatus("PANJAT!");
    } else {
      slip = Math.min(96, slip + 12);
      timeLeft = Math.max(0, timeLeft - 2);
      triggerSlip("gate");
      addFloat("-2 dtk", "#ff8c42", 0, 1.5);
      if (timeLeft <= 0) {
        finishAttempt(false);
        return;
      }
    }
    updateHud();
  }

  function pressGate() {
    if (state !== "playing" || !gateActive) return;
    const hit = Math.abs(gateMarker - 0.5) <= GATE_ZONE_HALF;
    resolveGate(hit);
  }

  function pressHand(side) {
    if (state !== "playing" || gateActive || fallAnim) return;
    if (height >= TOP_HEIGHT) return;
    const now = performance.now();
    const isFirst = lastSide === null;
    const correct = isFirst || side === nextHand;

    if (!correct) {
      slip = Math.min(100, slip + 22);
      shake = Math.max(shake, 6);
      slipFlash = 1;
      handAnim[side] = 1;
      addFloat("SALAH TANGAN!", "#ff5c6c", side === "left" ? -22 : 22, 0.2);
      shell.audio.tone(180, 0.1, "square", 0.03);
      shell.audio.noise(0.08, 0.02, 700);
      if (slip >= 100) triggerSlip("slip");
      updateHud();
      return;
    }

    const dtPress = lastPressTime ? (now - lastPressTime) / 1000 : 99;
    lastPressTime = now;
    lastSide = side;
    nextHand = otherHand(side);
    handAnim[side] = 1;

    if (dtPress < 0.095) {
      slip = Math.min(100, slip + 16);
      slipFlash = 1;
      addFloat("KEBURU!", "#ff8c42", side === "left" ? -18 : 18, 0.1);
      shake = Math.max(shake, 3);
      shell.audio.tone(210, 0.06, "square", 0.02);
      if (slip >= 100) triggerSlip("slip");
      updateHud();
      return;
    }

    height = Math.min(TOP_HEIGHT, height + 1);
    if (dtPress < 0.14) {
      slip = Math.min(100, slip + 4);
      slipFlash = Math.max(slipFlash, 0.55);
      addFloat("+1 m", "#ffd166", side === "left" ? -16 : 16, 0);
      shell.audio.tone(side === "left" ? 500 : 560, 0.045, "triangle", 0.018);
    } else {
      slip = Math.max(0, slip - 2);
      addFloat("+1 m", "#4fffb0", side === "left" ? -16 : 16, 0);
      shell.audio.tone(side === "left" ? 460 : 520, 0.04, "triangle", 0.015);
    }
    spawnBurst(side === "left" ? -poleW * 0.7 : poleW * 0.7, height, 3, ["#ffd166", "#ffffff"], 40, 1.6);
    collectPrizes();

    if (height >= TOP_HEIGHT) {
      finishAttempt(true);
      return;
    }
    if (slip >= 100) {
      triggerSlip("slip");
      return;
    }
    if (nextGateIndex < GATE_HEIGHTS.length && height >= GATE_HEIGHTS[nextGateIndex]) {
      activateGate();
    }
    updateHud();
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------

  function update(dt) {
    elapsed += dt;
    shake = Math.max(0, shake - dt * 30);
    slipFlash = Math.max(0, slipFlash - dt * 2.6);
    handAnim.left = Math.max(0, handAnim.left - dt * 6);
    handAnim.right = Math.max(0, handAnim.right - dt * 6);

    if (announce) {
      announce.life -= dt;
      if (announce.life <= 0) announce = null;
    }

    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const float = floats[i];
      float.life -= dt;
      float.y += dt * 2.1;
      if (float.life <= 0) floats.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const particle = particles[i];
      particle.life -= dt;
      if (particle.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy -= particle.gravity * dt;
    }

    if (state === "playing") {
      timeLeft = Math.max(0, timeLeft - dt);

      if (fallAnim) {
        fallAnim.t += dt;
        const k = clamp(fallAnim.t / fallAnim.dur, 0, 1);
        height = fallAnim.from + (fallAnim.to - fallAnim.from) * (k * k);
        if (k >= 1) {
          height = fallAnim.to;
          fallAnim = null;
          updateHud();
        }
      } else {
        if (!gateActive) slip = Math.max(0, slip - 3.5 * dt);
        if (nextGateIndex < GATE_HEIGHTS.length && height >= GATE_HEIGHTS[nextGateIndex] && !gateActive) {
          activateGate();
        }
      }

      if (gateActive) {
        gateTime += dt;
        const phase = (gateTime * GATE_SPEED) % 2;
        gateMarker = phase <= 1 ? phase : 2 - phase;
        if (gateTime >= GATE_LIMIT) resolveGate(false);
      }

      if (state === "playing" && timeLeft <= 0) finishAttempt(false);
    }

    const target = clamp(height, 8, 88);
    camY += (target - camY) * (1 - Math.exp(-dt * 5.5));
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function roundRect(x, y, w, h, r) {
    const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    g.beginPath();
    g.moveTo(x + radius, y);
    g.arcTo(x + w, y, x + w, y + h, radius);
    g.arcTo(x + w, y + h, x, y + h, radius);
    g.arcTo(x, y + h, x, y, radius);
    g.arcTo(x, y, x + w, y, radius);
    g.closePath();
  }

  const toScreenY = (meters) => anchorY - (meters - camY) * ppm;

  function resize() {
    shell.resizeCanvas2D((width, heightPx) => {
      W = width;
      H = heightPx;
      narrow = W < 620;
      poleX = W / 2;
      poleW = clamp(W * 0.075, 26, 54);
      ppm = clamp(H / 44, 12, 20);
      anchorY = H * (narrow ? 0.5 : 0.52);
      skyGrad = g.createLinearGradient(0, 0, 0, H);
      skyGrad.addColorStop(0, "#190a34");
      skyGrad.addColorStop(0.32, "#45125c");
      skyGrad.addColorStop(0.58, "#9c1f66");
      skyGrad.addColorStop(0.8, "#e34a55");
      skyGrad.addColorStop(1, "#ff9a52");
      highGrad = g.createLinearGradient(0, 0, 0, H);
      highGrad.addColorStop(0, "#04061a");
      highGrad.addColorStop(0.5, "#0a0a2a");
      highGrad.addColorStop(1, "#1c1038");
    });
  }

  function drawSky() {
    g.fillStyle = skyGrad;
    g.fillRect(0, 0, W, H);
    const k = clamp((camY - 8) / 80, 0, 1);
    if (k > 0.01) {
      g.globalAlpha = k * 0.88;
      g.fillStyle = highGrad;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }
    if (k > 0.04) {
      for (const star of stars) {
        const alpha = k * (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(elapsed * 1.6 + star.phase)));
        g.globalAlpha = alpha;
        g.fillStyle = star.phase % 3 < 1 ? "#ffd166" : "#cfeaff";
        g.fillRect(star.x * W, star.y * H * 0.72, star.size, star.size);
      }
      g.globalAlpha = 1;
    }
  }

  function drawSun() {
    const sy = toScreenY(10);
    const r = clamp(W * 0.16, 52, 138);
    if (sy - r > H + 60 || sy + r < -80) return;
    const sx = W * 0.26;
    const glow = g.createRadialGradient(sx, sy, r * 0.2, sx, sy, r * 2.6);
    glow.addColorStop(0, "rgba(255, 190, 110, .34)");
    glow.addColorStop(0.5, "rgba(255, 110, 130, .12)");
    glow.addColorStop(1, "rgba(255, 90, 120, 0)");
    g.fillStyle = glow;
    g.fillRect(sx - r * 2.6, sy - r * 2.6, r * 5.2, r * 5.2);

    g.save();
    g.beginPath();
    g.arc(sx, sy, r, 0, Math.PI * 2);
    g.clip();
    const sunGrad = g.createLinearGradient(0, sy - r, 0, sy + r);
    sunGrad.addColorStop(0, "#ffe8a0");
    sunGrad.addColorStop(0.5, "#ffc35c");
    sunGrad.addColorStop(1, "#ff6a5a");
    g.fillStyle = sunGrad;
    g.fillRect(sx - r, sy - r, r * 2, r * 2);
    for (let i = 0; i < 5; i += 1) {
      const bandY = sy + r * 0.12 + i * r * 0.17;
      g.fillStyle = `rgba(45, 12, 50, ${0.16 + i * 0.05})`;
      g.fillRect(sx - r, bandY, r * 2, Math.max(2, r * 0.055));
    }
    g.restore();
    g.strokeStyle = "rgba(255, 220, 150, .4)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(sx, sy, r, 0, Math.PI * 2);
    g.stroke();
  }

  function drawClouds() {
    for (let i = 0; i < 6; i += 1) {
      const cy = toScreenY(22 + i * 15);
      if (cy < -60 || cy > H + 60) continue;
      const drift = (elapsed * (4 + i * 1.2) + i * 173) % (W + 260);
      const cx = drift - 130;
      const scale = 0.7 + (i % 3) * 0.22;
      g.fillStyle = i % 2 ? "rgba(255, 150, 190, .07)" : "rgba(120, 160, 255, .06)";
      for (let j = 0; j < 4; j += 1) {
        g.beginPath();
        g.ellipse(cx + j * 26 * scale, cy + Math.sin(j + i) * 4, 34 * scale, 11 * scale, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  function drawHorizon() {
    const groundY = toScreenY(0);
    if (groundY < -120 || groundY > H + 120) return;
    const hill = g.createLinearGradient(0, groundY - 110, 0, groundY + 30);
    hill.addColorStop(0, "rgba(9, 6, 22, .1)");
    hill.addColorStop(1, "rgba(9, 6, 22, .94)");
    g.fillStyle = hill;
    g.beginPath();
    g.moveTo(0, groundY);
    for (let x = 0; x <= W; x += 24) {
      const y = groundY - 26 - Math.sin(x * 0.012 + 1.2) * 22 - Math.sin(x * 0.031) * 12;
      g.lineTo(x, y);
    }
    g.lineTo(W, groundY + 40);
    g.lineTo(0, groundY + 40);
    g.closePath();
    g.fill();

    // Rooftop dan pohon palem.
    g.fillStyle = "rgba(6, 5, 16, .96)";
    for (let i = 0; i < 9; i += 1) {
      const x = (i / 8) * W + Math.sin(i * 2.7) * 22;
      const h = 18 + (i * 13) % 34;
      g.fillRect(x - 16, groundY - h, 32, h + 6);
      if (i % 2 === 0) {
        g.fillRect(x + 10, groundY - h - 10, 2, 12);
        g.fillStyle = "rgba(255, 209, 102, .55)";
        g.fillRect(x - 8 + (i % 3) * 7, groundY - h + 8, 2.5, 2.5);
        g.fillStyle = "rgba(6, 5, 16, .96)";
      }
    }
    drawPalm(W * 0.1, groundY, 78);
    drawPalm(W * 0.9, groundY, 96);

    // Tanah dan panggung bawah.
    const ground = g.createLinearGradient(0, groundY, 0, H);
    ground.addColorStop(0, "rgba(12, 9, 24, .98)");
    ground.addColorStop(1, "rgba(4, 5, 12, .99)");
    g.fillStyle = ground;
    g.fillRect(0, groundY, W, H - groundY);

    // Penonton di garis tanah.
    const count = Math.max(16, Math.floor(W / 34));
    for (let i = 0; i < count; i += 1) {
      const x = ((i + 0.5) / count) * W + Math.sin(i * 4.1) * 8;
      if (Math.abs(x - poleX) < poleW * 1.1) continue;
      const size = 7 + (i * 7) % 7;
      const bob = Math.sin(elapsed * 2.2 + i * 0.9) * 1.5;
      const cy = groundY - size * 0.5 + bob;
      g.fillStyle = "rgba(3, 5, 12, .95)";
      g.beginPath();
      g.arc(x, cy - size * 0.8, size * 0.42, 0, Math.PI * 2);
      g.fill();
      g.fillRect(x - size * 0.36, cy - size * 0.45, size * 0.72, size * 1.15);
      if (i % 4 === 0) {
        g.strokeStyle = i % 8 === 0 ? "rgba(255, 209, 102, .7)" : "rgba(94, 231, 255, .55)";
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x + size * 0.3, cy - size * 0.5);
        g.lineTo(x + size * 0.3, cy - size * 1.8);
        g.stroke();
        g.fillStyle = i % 8 === 0 ? "#ffd166" : "#5ee7ff";
        g.fillRect(x + size * 0.3 - 1.5, cy - size * 1.9, 3, 3);
      }
    }
  }

  function drawPalm(x, baseY, height) {
    g.strokeStyle = "rgba(5, 6, 14, .95)";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x, baseY);
    g.quadraticCurveTo(x - height * 0.16, baseY - height * 0.55, x + height * 0.08, baseY - height);
    g.stroke();
    for (let i = 0; i < 6; i += 1) {
      const angle = -Math.PI * 0.9 + (i / 5) * Math.PI * 1.1;
      g.beginPath();
      g.moveTo(x + height * 0.08, baseY - height);
      g.quadraticCurveTo(
        x + height * 0.08 + Math.cos(angle) * height * 0.34,
        baseY - height + Math.sin(angle) * height * 0.3 - 6,
        x + height * 0.08 + Math.cos(angle) * height * 0.5,
        baseY - height + Math.sin(angle) * height * 0.16 + 14
      );
      g.lineWidth = 2.4;
      g.stroke();
    }
  }

  function drawSpotlights() {
    g.save();
    g.globalCompositeOperation = "screen";
    const beams = [
      { x: -W * 0.1, color: "rgba(255, 91, 216, .06)" },
      { x: W * 0.72, color: "rgba(94, 231, 255, .05)" }
    ];
    for (const beam of beams) {
      const grad = g.createLinearGradient(beam.x, H, W * 0.5, H * 0.1);
      grad.addColorStop(0, beam.color);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(beam.x, H);
      g.lineTo(beam.x + W * 0.16, H);
      g.lineTo(W * 0.62, H * 0.06);
      g.lineTo(W * 0.48, H * 0.06);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  function drawPole() {
    const left = poleX - poleW / 2;
    const right = poleX + poleW / 2;
    const topY = toScreenY(TOP_HEIGHT + 1.8);
    const bottomY = toScreenY(-1);
    const drawTop = Math.max(topY, -60);
    const drawBottom = Math.min(bottomY, H + 60);
    if (drawBottom <= drawTop) return;

    // Bayangan tiang.
    g.fillStyle = "rgba(0, 0, 0, .28)";
    g.fillRect(right + 4, drawTop + 6, poleW * 0.3, drawBottom - drawTop);

    const wood = g.createLinearGradient(left, 0, right, 0);
    wood.addColorStop(0, "#22120e");
    wood.addColorStop(0.22, "#57301e");
    wood.addColorStop(0.52, "#7b4a2a");
    wood.addColorStop(0.78, "#4b2a1b");
    wood.addColorStop(1, "#1a0e0b");
    g.fillStyle = wood;
    g.fillRect(left, drawTop, poleW, drawBottom - drawTop);

    // Serat kayu.
    const minM = camY - (H - anchorY) / ppm - 2;
    const maxM = camY + anchorY / ppm + 2;
    g.strokeStyle = "rgba(20, 9, 8, .5)";
    g.lineWidth = 1;
    for (let m = Math.max(0, Math.ceil(minM / 1.4) * 1.4); m <= Math.min(TOP_HEIGHT, maxM); m += 1.4) {
      const y = toScreenY(m);
      g.beginPath();
      g.moveTo(left + 2, y);
      g.quadraticCurveTo(poleX, y + Math.sin(m * 2.3) * 2.2, right - 2, y + 1);
      g.stroke();
    }

    // Kilau licin bergerak.
    g.save();
    g.beginPath();
    g.rect(left, drawTop, poleW, drawBottom - drawTop);
    g.clip();
    const danger = slip > 65 || slipFlash > 0.4;
    for (let i = 0; i < 7; i += 1) {
      const travel = drawBottom - drawTop + 160;
      const y = drawTop - 80 + ((elapsed * 26 + i * 91) % travel);
      const band = g.createLinearGradient(left, y - 18, left, y + 18);
      band.addColorStop(0, "rgba(255, 240, 210, 0)");
      band.addColorStop(0.5, danger ? "rgba(255, 120, 90, .22)" : "rgba(255, 240, 210, .13)");
      band.addColorStop(1, "rgba(255, 240, 210, 0)");
      g.fillStyle = band;
      g.beginPath();
      g.moveTo(left - 4, y - 18);
      g.lineTo(right + 4, y - 32);
      g.lineTo(right + 4, y + 8);
      g.lineTo(left - 4, y + 22);
      g.closePath();
      g.fill();
    }
    const shine = g.createLinearGradient(left, 0, right, 0);
    shine.addColorStop(0, "rgba(255,255,255,0)");
    shine.addColorStop(0.42, "rgba(255, 235, 200, .16)");
    shine.addColorStop(0.55, "rgba(255, 235, 200, .05)");
    shine.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = shine;
    g.fillRect(left, drawTop, poleW, drawBottom - drawTop);
    g.restore();

    // Tepi neon.
    g.strokeStyle = danger ? "rgba(255, 92, 108, .7)" : "rgba(255, 209, 102, .34)";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(left + 0.7, drawTop);
    g.lineTo(left + 0.7, drawBottom);
    g.moveTo(right - 0.7, drawTop);
    g.lineTo(right - 0.7, drawBottom);
    g.stroke();

    // Takik ketinggian dan label.
    g.font = "700 8px ui-sans-serif, system-ui, sans-serif";
    g.textAlign = "right";
    g.textBaseline = "middle";
    for (let m = 0; m <= TOP_HEIGHT; m += 5) {
      const y = toScreenY(m);
      if (y < -10 || y > H + 10) continue;
      g.strokeStyle = m % 10 === 0 ? "rgba(255, 209, 102, .45)" : "rgba(255, 230, 190, .18)";
      g.lineWidth = m % 10 === 0 ? 1.5 : 1;
      g.beginPath();
      g.moveTo(left - (m % 10 === 0 ? 9 : 5), y);
      g.lineTo(left, y);
      g.stroke();
      if (m % 10 === 0 && m > 0 && m < TOP_HEIGHT) {
        g.fillStyle = "rgba(234, 252, 255, .34)";
        g.fillText(`${m} m`, left - 12, y);
      }
    }

    // Penanda gerbang.
    for (let i = 0; i < GATE_HEIGHTS.length; i += 1) {
      const y = toScreenY(GATE_HEIGHTS[i]);
      if (y < -16 || y > H + 16) continue;
      const cleared = i < nextGateIndex;
      g.strokeStyle = cleared ? "rgba(79, 255, 176, .4)" : "rgba(255, 209, 102, .8)";
      g.fillStyle = cleared ? "rgba(79, 255, 176, .4)" : "rgba(255, 209, 102, .85)";
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(left - 4, y);
      g.lineTo(left - 20, y);
      g.stroke();
      g.beginPath();
      g.moveTo(left - 20, y);
      g.lineTo(left - 13, y - 5);
      g.lineTo(left - 13, y + 5);
      g.closePath();
      g.fill();
    }

    drawSummit(topY);
  }

  function drawSummit(topY) {
    const buntingY = toScreenY(101.6);
    if (buntingY < -80 || buntingY > H + 40) return;
    const colors = ["#ffd166", "#ff5bd8", "#5ee7ff", "#4fffb0"];
    g.strokeStyle = "rgba(255, 220, 160, .45)";
    g.lineWidth = 1.2;
    g.beginPath();
    for (let x = 0; x <= W; x += 12) {
      const y = buntingY + Math.sin(x * 0.02 + elapsed * 1.2) * 5;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    for (let x = 10, i = 0; x < W; x += 28, i += 1) {
      const y = buntingY + Math.sin(x * 0.02 + elapsed * 1.2) * 5;
      const wave = Math.sin(elapsed * 3 + i) * 2;
      g.fillStyle = colors[i % colors.length];
      g.globalAlpha = 0.85;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 13 + wave, y + 2);
      g.lineTo(x + 6, y + 15);
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;

    // Bendera puncak.
    g.strokeStyle = "rgba(255, 224, 170, .8)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(poleX, topY + 4);
    g.lineTo(poleX, topY - 34);
    g.stroke();
    g.fillStyle = "#ffd166";
    g.shadowColor = "rgba(255, 209, 102, .8)";
    g.shadowBlur = 16;
    g.beginPath();
    g.moveTo(poleX, topY - 34);
    g.lineTo(poleX + 30 + Math.sin(elapsed * 3) * 4, topY - 27);
    g.lineTo(poleX, topY - 18);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;

    // Piala bercahaya di puncak.
    const glow = g.createRadialGradient(poleX, topY + 10, 2, poleX, topY + 10, 58);
    glow.addColorStop(0, "rgba(255, 225, 140, .35)");
    glow.addColorStop(1, "rgba(255, 209, 102, 0)");
    g.fillStyle = glow;
    g.fillRect(poleX - 58, topY - 48, 116, 116);
  }

  function drawPrizeCards() {
    const cardW = clamp(W * 0.36, 126, 186);
    const cardH = 40;
    for (const prize of prizes) {
      const cy = toScreenY(prize.height);
      if (cy < -60 || cy > H + 60) continue;
      const x = Math.min(poleX + poleW / 2 + 13, W - cardW - 8);
      const y = cy - cardH / 2;
      const active = !prize.collected;
      g.globalAlpha = prize.collected ? 0.52 : 1;

      g.strokeStyle = prize.collected ? "rgba(123, 166, 173, .3)" : prize.color;
      g.globalAlpha *= 0.5;
      g.lineWidth = 1;
      g.setLineDash([3, 5]);
      g.beginPath();
      g.moveTo(poleX + poleW / 2 + 1, cy);
      g.lineTo(x, y + cardH / 2);
      g.stroke();
      g.setLineDash([]);
      g.globalAlpha = prize.collected ? 0.52 : 1;

      roundRect(x, y, cardW, cardH, 10);
      g.fillStyle = "rgba(7, 15, 25, .86)";
      g.fill();
      g.strokeStyle = prize.collected ? "rgba(123, 166, 173, .3)" : prize.color;
      g.lineWidth = 1.2;
      if (active) {
        g.shadowColor = prize.color;
        g.shadowBlur = 12;
      }
      g.stroke();
      g.shadowBlur = 0;

      // Ikon kado.
      const ix = x + 16;
      const iy = y + cardH / 2;
      g.fillStyle = prize.collected ? "rgba(123, 166, 173, .5)" : prize.color;
      g.fillRect(ix - 7, iy - 5, 14, 11);
      g.fillRect(ix - 8, iy - 7, 16, 4);
      g.fillStyle = "rgba(7, 15, 25, .9)";
      g.fillRect(ix - 1, iy - 7, 2, 13);
      g.fillRect(ix - 8, iy - 1, 16, 1.5);

      g.textAlign = "left";
      g.textBaseline = "middle";
      g.font = "800 8px ui-sans-serif, system-ui, sans-serif";
      g.fillStyle = "rgba(123, 166, 173, .85)";
      g.fillText(`${prize.height} M`, x + 29, y + 12);
      g.font = "900 9px ui-sans-serif, system-ui, sans-serif";
      g.fillStyle = prize.collected ? "rgba(234, 252, 255, .6)" : "#eafcff";
      g.fillText(prize.name, x + 29, y + 24);
      g.textAlign = "right";
      g.font = "900 11px ui-sans-serif, system-ui, sans-serif";
      g.fillStyle = prize.collected ? "rgba(123, 166, 173, .7)" : prize.color;
      g.fillText(prize.collected ? "✓" : `+${prize.bonus}`, x + cardW - 10, y + cardH / 2);
      g.textAlign = "left";
      g.globalAlpha = 1;
    }
  }

  function drawCharacter() {
    const cy = toScreenY(height);
    if (cy < -120 || cy > H + 120) return;
    const u = clamp(ppm * 3.2, 46, 64);
    const bob = Math.sin(elapsed * 2.8) * 1.3;
    const skin = "#f2b482";
    const outline = "rgba(5, 9, 18, .92)";
    const shirt = "#ff5bd8";
    const shirtDark = "#b52b93";

    g.save();
    g.translate(poleX, cy + bob);
    if (fallAnim) g.rotate(Math.sin(fallAnim.t * 26) * 0.12);

    // Kaki mencengkeram tiang.
    g.lineCap = "round";
    g.strokeStyle = outline;
    g.lineWidth = u * 0.13;
    g.beginPath();
    g.moveTo(-u * 0.08, -u * 0.08);
    g.lineTo(-u * 0.3, u * 0.18);
    g.lineTo(-u * 0.18, u * 0.3);
    g.moveTo(u * 0.08, -u * 0.08);
    g.lineTo(u * 0.3, u * 0.18);
    g.lineTo(u * 0.18, u * 0.3);
    g.stroke();
    g.strokeStyle = skin;
    g.lineWidth = u * 0.075;
    g.stroke();

    // Celana.
    roundRect(-u * 0.22, -u * 0.18, u * 0.44, u * 0.24, u * 0.07);
    g.fillStyle = "#26365e";
    g.fill();
    g.strokeStyle = outline;
    g.lineWidth = 2;
    g.stroke();

    // Badan dengan garis kaos.
    roundRect(-u * 0.22, -u * 0.52, u * 0.44, u * 0.4, u * 0.11);
    const shirtGrad = g.createLinearGradient(-u * 0.2, 0, u * 0.2, 0);
    shirtGrad.addColorStop(0, shirtDark);
    shirtGrad.addColorStop(0.55, shirt);
    shirtGrad.addColorStop(1, "#ff8ce6");
    g.fillStyle = shirtGrad;
    g.fill();
    g.strokeStyle = outline;
    g.lineWidth = 2.4;
    g.stroke();
    g.strokeStyle = "rgba(94, 231, 255, .7)";
    g.lineWidth = 1.3;
    for (let i = 0; i < 3; i += 1) {
      g.beginPath();
      g.moveTo(-u * 0.18, -u * 0.44 + i * u * 0.1);
      g.lineTo(u * 0.18, -u * 0.44 + i * u * 0.1);
      g.stroke();
    }

    // Kepala.
    const headY = -u * 0.73;
    g.beginPath();
    g.arc(0, headY, u * 0.19, 0, Math.PI * 2);
    g.fillStyle = skin;
    g.fill();
    g.strokeStyle = outline;
    g.lineWidth = 2.4;
    g.stroke();

    // Rambut dan ikat kepala.
    g.beginPath();
    g.arc(0, headY - u * 0.02, u * 0.19, Math.PI * 1.02, Math.PI * 1.98);
    g.fillStyle = "#20141a";
    g.fill();
    g.fillStyle = "#ffd166";
    g.fillRect(-u * 0.2, headY - u * 0.08, u * 0.4, u * 0.055);
    g.fillStyle = "#eafcff";
    g.fillRect(-u * 0.2, headY - u * 0.08, u * 0.08, u * 0.055);

    // Mata dan mulut.
    g.fillStyle = "#141018";
    g.beginPath();
    g.arc(-u * 0.06, headY + u * 0.02, u * 0.022, 0, Math.PI * 2);
    g.arc(u * 0.06, headY + u * 0.02, u * 0.022, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#7a3a36";
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(0, headY + u * 0.07, u * 0.05, 0.15, Math.PI - 0.15);
    g.stroke();

    // Tangan kiri dan kanan.
    drawArm(-1, "left", u, skin, outline);
    drawArm(1, "right", u, skin, outline);

    g.restore();

    // Label tangan berikutnya di atas kepala.
    if (state === "playing" && !fallAnim) {
      const label = gateActive ? "CEKAM!" : nextHand === "left" ? "KIRI" : "KANAN";
      const color = gateActive ? "#ffd166" : nextHand === "left" ? "#5ee7ff" : "#ff5bd8";
      const pillW = gateActive ? 66 : 58;
      const pillY = cy - u * 1.28 + bob;
      roundRect(poleX - pillW / 2, pillY, pillW, 18, 9);
      g.fillStyle = "rgba(5, 12, 20, .82)";
      g.fill();
      g.strokeStyle = color;
      g.lineWidth = 1.1;
      g.stroke();
      g.fillStyle = color;
      g.font = "900 9px ui-sans-serif, system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(label, poleX, pillY + 9.5);
      g.beginPath();
      g.moveTo(poleX - 4, pillY + 18);
      g.lineTo(poleX + 4, pillY + 18);
      g.lineTo(poleX, pillY + 23);
      g.closePath();
      g.fill();
      g.textAlign = "left";
    }
  }

  function drawArm(sign, side, u, skin, outline) {
    const next = state === "playing" && !gateActive && !fallAnim && nextHand === side;
    const anim = handAnim[side];
    const shoulderX = sign * u * 0.17;
    const shoulderY = -u * 0.44;
    const handX = sign * (poleW / 2 + u * 0.09);
    const lift = (next ? u * 0.07 + Math.sin(elapsed * 6) * 1.8 : 0) + anim * u * 0.14;
    const handY = -u * 0.68 - lift;
    const color = side === "left" ? "#5ee7ff" : "#ff5bd8";

    g.strokeStyle = outline;
    g.lineWidth = u * 0.115;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(shoulderX, shoulderY);
    g.quadraticCurveTo(sign * u * 0.3, -u * 0.58, handX, handY);
    g.stroke();
    g.strokeStyle = skin;
    g.lineWidth = u * 0.07;
    g.stroke();

    if (next) {
      const pulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(elapsed * 7));
      g.strokeStyle = color;
      g.globalAlpha = pulse;
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(handX, handY, u * 0.13, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(handX - 4, handY - u * 0.2);
      g.lineTo(handX + 4, handY - u * 0.2);
      g.lineTo(handX, handY - u * 0.28);
      g.closePath();
      g.fill();
    }

    g.beginPath();
    g.arc(handX, handY, u * 0.055, 0, Math.PI * 2);
    g.fillStyle = skin;
    g.fill();
    g.strokeStyle = outline;
    g.lineWidth = 1.4;
    g.stroke();
  }

  function drawParticles() {
    for (const particle of particles) {
      const alpha = clamp(particle.life / particle.max, 0, 1);
      const y = toScreenY(particle.y);
      if (y < -20 || y > H + 20) continue;
      g.globalAlpha = alpha;
      g.fillStyle = particle.color;
      const x = poleX + particle.x;
      if (particle.shape === "shard") {
        g.save();
        g.translate(x, y);
        g.rotate(particle.life * 4);
        g.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size * 0.6);
        g.restore();
      } else {
        g.beginPath();
        g.arc(x, y, particle.size, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  function drawFloats() {
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const float of floats) {
      const alpha = clamp(float.life / float.max, 0, 1);
      const y = toScreenY(float.y);
      if (y < -20 || y > H + 20) continue;
      g.globalAlpha = alpha;
      g.fillStyle = float.color;
      g.font = "900 12px ui-sans-serif, system-ui, sans-serif";
      g.shadowColor = float.color;
      g.shadowBlur = 10;
      g.fillText(float.text, poleX + float.xOff, y);
      g.shadowBlur = 0;
    }
    g.globalAlpha = 1;
    g.textAlign = "left";
  }

  function drawLicinPanel() {
    const panelW = clamp(W * 0.47, 158, 220);
    const x = 12;
    const y = 12;
    roundRect(x, y, panelW, 46, 12);
    g.fillStyle = "rgba(5, 12, 21, .78)";
    g.fill();
    g.strokeStyle = slip > 70 ? "rgba(255, 92, 108, .6)" : "rgba(94, 231, 255, .2)";
    g.lineWidth = 1;
    g.stroke();

    g.textBaseline = "middle";
    g.font = "900 9px ui-sans-serif, system-ui, sans-serif";
    g.fillStyle = "rgba(234, 252, 255, .62)";
    g.fillText("LICIN", x + 12, y + 15);
    g.textAlign = "right";
    g.fillStyle = slip > 70 ? "#ff5c6c" : slip > 40 ? "#ffd166" : "#4fffb0";
    g.fillText(`${Math.round(slip)}%`, x + panelW - 12, y + 15);
    g.textAlign = "left";

    const barX = x + 12;
    const barY = y + 27;
    const barW = panelW - 24;
    const barH = 9;
    roundRect(barX, barY, barW, barH, 4.5);
    g.fillStyle = "rgba(255, 255, 255, .08)";
    g.fill();
    const fillW = (barW * clamp(slip, 0, 100)) / 100;
    if (fillW > 1) {
      roundRect(barX, barY, Math.max(3, fillW), barH, 4.5);
      const grad = g.createLinearGradient(barX, 0, barX + barW, 0);
      grad.addColorStop(0, "#4fffb0");
      grad.addColorStop(0.55, "#ffd166");
      grad.addColorStop(1, "#ff5c6c");
      g.fillStyle = grad;
      if (slip > 70 || slipFlash > 0.2) {
        g.shadowColor = "rgba(255, 92, 108, .65)";
        g.shadowBlur = 12;
      }
      g.fill();
      g.shadowBlur = 0;
    }
    g.strokeStyle = "rgba(255, 255, 255, .12)";
    g.lineWidth = 1;
    roundRect(barX, barY, barW, barH, 4.5);
    g.stroke();
  }

  function drawRail() {
    const x = 18;
    const top = 74;
    const bottom = H - 148;
    if (bottom - top < 90) return;
    const railH = bottom - top;
    g.strokeStyle = "rgba(255, 255, 255, .12)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x, top);
    g.lineTo(x, bottom);
    g.stroke();
    g.strokeStyle = "rgba(255, 209, 102, .18)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, top);
    g.lineTo(x, bottom);
    g.stroke();

    g.font = "700 7px ui-sans-serif, system-ui, sans-serif";
    g.textAlign = "left";
    g.textBaseline = "middle";
    for (let m = 0; m <= 100; m += 25) {
      const y = bottom - (m / 100) * railH;
      g.strokeStyle = "rgba(234, 252, 255, .25)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x - 3, y);
      g.lineTo(x + 3, y);
      g.stroke();
      g.fillStyle = "rgba(234, 252, 255, .32)";
      g.fillText(String(m), x + 7, y);
    }
    for (const prize of prizes) {
      const y = bottom - (prize.height / 100) * railH;
      g.fillStyle = prize.collected ? "rgba(123, 166, 173, .5)" : prize.color;
      g.beginPath();
      g.moveTo(x + 11, y);
      g.lineTo(x + 15, y - 3);
      g.lineTo(x + 19, y);
      g.lineTo(x + 15, y + 3);
      g.closePath();
      g.fill();
    }
    const py = bottom - (clamp(height, 0, 100) / 100) * railH;
    g.fillStyle = "#ffd166";
    g.shadowColor = "rgba(255, 209, 102, .8)";
    g.shadowBlur = 10;
    g.beginPath();
    g.moveTo(x - 9, py);
    g.lineTo(x - 3, py - 4);
    g.lineTo(x - 3, py + 4);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.textAlign = "left";
  }

  function drawGatePanel() {
    if (!gateActive) return;
    const panelW = Math.min(W - 24, 440);
    const panelH = 74;
    const x = (W - panelW) / 2;
    const y = clamp(H * 0.085, 62, 88);
    roundRect(x, y, panelW, panelH, 14);
    g.fillStyle = "rgba(5, 13, 20, .88)";
    g.fill();
    g.strokeStyle = "#ffd166";
    g.lineWidth = 1.5;
    g.shadowColor = "rgba(255, 209, 102, .45)";
    g.shadowBlur = 16;
    g.stroke();
    g.shadowBlur = 0;

    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "900 10px ui-sans-serif, system-ui, sans-serif";
    g.fillStyle = "#ffd166";
    g.fillText(`GERBANG ${GATE_HEIGHTS[nextGateIndex]} M · CEKAM!`, W / 2, y + 15);

    const barX = x + 16;
    const barY = y + 28;
    const barW = panelW - 32;
    const barH = 22;
    roundRect(barX, barY, barW, barH, 8);
    g.fillStyle = "rgba(255, 255, 255, .06)";
    g.fill();

    const zoneW = barW * GATE_ZONE_HALF * 2;
    const zoneX = barX + barW * (0.5 - GATE_ZONE_HALF);
    roundRect(zoneX, barY, zoneW, barH, 6);
    const zoneGrad = g.createLinearGradient(zoneX, 0, zoneX + zoneW, 0);
    zoneGrad.addColorStop(0, "rgba(79, 255, 176, .28)");
    zoneGrad.addColorStop(0.5, "rgba(79, 255, 176, .6)");
    zoneGrad.addColorStop(1, "rgba(79, 255, 176, .28)");
    g.fillStyle = zoneGrad;
    g.fill();
    g.strokeStyle = "rgba(79, 255, 176, .9)";
    g.lineWidth = 1.2;
    g.stroke();

    // Penanda.
    const markerX = barX + gateMarker * barW;
    g.fillStyle = "#ffffff";
    g.shadowColor = "#ffd166";
    g.shadowBlur = 14;
    g.fillRect(markerX - 2, barY - 4, 4, barH + 8);
    g.beginPath();
    g.moveTo(markerX - 5, barY - 4);
    g.lineTo(markerX + 5, barY - 4);
    g.lineTo(markerX, barY + 3);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;

    const left = Math.max(0, GATE_LIMIT - gateTime);
    g.font = "700 8px ui-sans-serif, system-ui, sans-serif";
    g.fillStyle = left < 0.7 ? "#ff5c6c" : "rgba(234, 252, 255, .55)";
    g.fillText(`ZONA HIJAU · ${left.toFixed(1)} dtk`, W / 2, y + 64);
    g.textAlign = "left";
  }

  function drawAnnounce() {
    if (!announce) return;
    const k = announce.life / announce.max;
    const alpha = clamp(k * 1.6, 0, 1);
    const rise = (1 - k) * 12;
    const y = H * 0.32 - rise;
    g.globalAlpha = alpha;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = announce.color;
    g.shadowColor = announce.color;
    g.shadowBlur = 18;
    g.font = `900 ${clamp(W * 0.04, 20, 28)}px ui-sans-serif, system-ui, sans-serif`;
    g.fillText(announce.text, W / 2, y);
    g.shadowBlur = 0;
    g.font = "800 9px ui-sans-serif, system-ui, sans-serif";
    g.fillStyle = "rgba(234, 252, 255, .78)";
    g.fillText(announce.sub, W / 2, y + 23);
    g.globalAlpha = 1;
    g.textAlign = "left";
  }

  function drawForegroundCrowd() {
    const baseY = H - 34;
    const count = Math.max(10, Math.floor(W / 42));
    for (let i = 0; i < count; i += 1) {
      const x = ((i + 0.5) / count) * W;
      const h = 26 + ((i * 13) % 18);
      const bob = Math.sin(elapsed * 2 + i) * 1.5;
      g.fillStyle = "rgba(3, 6, 12, .82)";
      g.beginPath();
      g.arc(x, baseY - h + bob, h * 0.2, 0, Math.PI * 2);
      g.fill();
      g.fillRect(x - h * 0.22, baseY - h * 0.85 + bob, h * 0.44, h * 0.9);
      if (i % 3 === 0) {
        g.strokeStyle = i % 2 ? "rgba(255, 91, 216, .5)" : "rgba(255, 209, 102, .5)";
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(x + h * 0.2, baseY - h * 0.7 + bob);
        g.lineTo(x + h * 0.2 + Math.sin(elapsed * 4 + i) * 5, baseY - h * 1.25 + bob);
        g.stroke();
      }
    }
  }

  function draw() {
    g.clearRect(0, 0, W, H);
    g.save();
    if (shake > 0.4 && !reduceMotion) {
      g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    drawSky();
    drawSun();
    drawClouds();
    drawHorizon();
    drawSpotlights();
    drawPole();
    drawPrizeCards();
    drawCharacter();
    drawParticles();
    drawFloats();
    drawForegroundCrowd();
    g.restore();

    drawRail();
    drawLicinPanel();
    drawGatePanel();
    drawAnnounce();
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.repeat) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
    if (state !== "playing") return;
    if (event.code === "KeyA" || event.code === "ArrowLeft") {
      event.preventDefault();
      pressHand("left");
    } else if (event.code === "KeyD" || event.code === "ArrowRight") {
      event.preventDefault();
      pressHand("right");
    } else if (event.code === "Space") {
      event.preventDefault();
      pressGate();
    }
  }, { passive: false });

  shell.stage.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (state !== "playing") return;
    if (gateActive) {
      pressGate();
      return;
    }
    const rect = shell.stage.getBoundingClientRect();
    const x = event.clientX - rect.left;
    pressHand(x < rect.width / 2 ? "left" : "right");
  });

  // ---------------------------------------------------------------------------
  // Loop dan init
  // ---------------------------------------------------------------------------

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  resize();
  shell.showOverlay({
    mode: "start",
    eyebrow: "TRADISI / 32",
    title: "PANJAT PINANG",
    text: "Naiklah tiang licin setinggi 100 m. Tekan KIRI dan KANAN bergantian — jangan terlalu cepat atau salah tangan, karena meter LICIN bisa membuatmu tergelincir. Saat gerbang muncul, tekan CEKAM tepat di zona hijau. Raih hadiah dan puncak sebelum 45 detik habis.",
    button: "MULAI",
    onClick: startGame
  });
  shell.setStatus("SIAP");
  updateHud();

  function snapshot() {
    return {
      state,
      result: state === "over" ? (lastWon ? "win" : "timeout") : null,
      won: state === "over" ? lastWon : false,
      score: state === "over" ? score : liveScore(),
      height: Math.round(height * 10) / 10,
      timeLeft: Math.round(timeLeft * 100) / 100,
      slip: Math.round(slip * 10) / 10,
      nextGate: nextGateIndex < GATE_HEIGHTS.length ? GATE_HEIGHTS[nextGateIndex] : null,
      gatesCleared,
      gateActive,
      gateMarker: Math.round(gateMarker * 1000) / 1000,
      expectedHand: nextHand,
      prizes: prizes.map((prize) => ({ ...prize })),
      prizeBonus,
      peakBonus: lastWon ? PEAK_BONUS : 0,
      timeBonus: lastTimeBonus,
      falls,
      bestScore,
      bestHeight
    };
  }

  const debug = () => snapshot();
  debug.reachTop = () => {
    if (state === "menu" || state === "over") startGame();
    else if (state === "paused") resumeGame();
    height = TOP_HEIGHT;
    collectPrizes();
    finishAttempt(true);
    return snapshot();
  };
  debug.timeout = () => {
    if (state === "menu" || state === "over") startGame();
    else if (state === "paused") resumeGame();
    timeLeft = 0;
    finishAttempt(false);
    return snapshot();
  };
  debug.restart = () => {
    startGame();
    return snapshot();
  };
  debug.setTimeLeft = (value) => {
    if (state === "playing") {
      timeLeft = clamp(Number(value) || 0, 0, TIME_LIMIT);
      updateHud();
    }
    return snapshot();
  };
  debug.setHeight = (value) => {
    if (state === "playing" && !fallAnim) {
      height = clamp(Number(value) || 0, 0, TOP_HEIGHT);
      collectPrizes();
      if (height >= TOP_HEIGHT) finishAttempt(true);
      else updateHud();
    }
    return snapshot();
  };
  debug.gate = () => {
    if (state === "playing" && nextGateIndex < GATE_HEIGHTS.length && !gateActive && !fallAnim) {
      height = Math.max(height, GATE_HEIGHTS[nextGateIndex]);
      collectPrizes();
      activateGate();
    }
    return snapshot();
  };
  for (const key of ["state", "score", "height", "timeLeft", "slip", "nextGate", "gateActive", "prizes", "bestScore", "bestHeight"]) {
    Object.defineProperty(debug, key, { get: () => snapshot()[key] });
  }
  window.__panjatDebug = debug;
  window.__panjatDebugReachTop = () => debug.reachTop();
  window.__panjatDebugTimeout = () => debug.timeout();
  window.__panjatDebugRestart = () => debug.restart();

  last = performance.now();
  requestAnimationFrame(loop);
})();
