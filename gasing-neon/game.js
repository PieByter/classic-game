(() => {
  "use strict";

  const { clamp, rand, num, storeSet } = Arcade;

  const BEST_SCORE_KEY = "classicGame.gasingNeon.bestScore";
  const BEST_WINS_KEY = "classicGame.gasingNeon.bestWins";
  const WINS_NEEDED = 2;
  const ROUND_TIME = 20;
  const TOP_R = 0.092;
  const BOOST_TIME = 0.3;
  const BOOST_COST = 8;
  const PLAYER_COOLDOWN = 0.95;
  const PLAYER_DRAIN = 4.2;
  const SWEET_CENTER = 0.84;
  const SWEET_HALF = 0.06;
  const METER_SPEED = 0.82;
  const DRAG = 2.0;
  const PLAYER_COLOR = "#ff8c42";
  const PLAYER_HOT = "#ffd166";
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const AI_ROUNDS = [
    {
      level: 1, color: "#b388ff", drain: 5.0, launch: [76, 88], cd: 1.35,
      think: [1.25, 2.05], speed: 1.0, aimErr: 0.18, dmgOut: 0.9, dmgIn: 1.0,
      acc: [0.55, 0.85], name: "UNGU"
    },
    {
      level: 2, color: "#ff5bd8", drain: 4.3, launch: [84, 94], cd: 1.1,
      think: [0.85, 1.4], speed: 1.08, aimErr: 0.1, dmgOut: 1.05, dmgIn: 0.96,
      acc: [0.72, 0.95], name: "PINK"
    },
    {
      level: 3, color: "#ff5c6c", drain: 3.7, launch: [90, 99], cd: 0.9,
      think: [0.55, 0.95], speed: 1.16, aimErr: 0.04, dmgOut: 1.15, dmgIn: 0.9,
      acc: [0.86, 1.0], name: "MERAH"
    }
  ];

  let shell;
  let ctx;
  let W = 800;
  let H = 700;
  let view = { cx: 400, cy: 340, r: 300 };
  let last = performance.now();
  let elapsed = 0;

  let state = "menu";
  let phase = "launch";
  let round = 1;
  let playerRoundWins = 0;
  let aiRoundWins = 0;
  let score = 0;
  let bestScore = num(BEST_SCORE_KEY, 0);
  let bestWins = num(BEST_WINS_KEY, 0);
  let matchWinner = null;

  let meter = 0;
  let meterDir = 1;
  let roundTime = ROUND_TIME;
  let roundEndTimer = 0;
  let roundEnd = null;
  let flash = null;
  let aiCfg = AI_ROUNDS[0];
  let aiPlan = { spin: 82, acc: 0.7, side: 1 };
  let aiThinkTimer = 1;
  let shake = 0;
  let hudCache = {};

  let player = makeTop(true);
  let ai = makeTop(false);
  const particles = [];
  const floats = [];
  const waves = [];

  let spaceHeld = false;
  let actionHold = false;
  let holdBoost = false;

  const fmt = (value) => Number(value).toLocaleString("id-ID");

  shell = Arcade.createShell({
    game: "gasingNeon",
    brand: "GASING<span>NEON</span>",
    title: "GASING NEON",
    footer: "GASING NEON · ADU GASING / 24",
    accent: "#ff8c42",
    status: "SIAP",
    hint: "tekan <kbd>Space</kbd>, klik, atau ketuk untuk lempar &amp; boost · tahan untuk boost berulang · <kbd>P</kbd> pause · <kbd>R</kbd> ulang",
    stats: [
      { key: "skor", label: "SKOR", value: "0" },
      { key: "ronde", label: "RONDE", value: "1/3" },
      { key: "putaran", label: "PUTARAN", value: "0%", className: "accent-orange", bar: true },
      { key: "rekor", label: "REKOR", value: fmt(bestScore) }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  ctx = shell.canvas.getContext("2d");

  const actionBtn = document.createElement("button");
  actionBtn.type = "button";
  actionBtn.className = "gn-action is-hidden";
  actionBtn.setAttribute("aria-label", "Tombol aksi: lempar, boost, atau lanjut");
  actionBtn.innerHTML = '<span class="gn-action-main">LEMPAR</span><span class="gn-action-sub">SPASI</span>';
  shell.ui.appendChild(actionBtn);
  let btnState = "";

  // ---------------------------------------------------------------------------
  // State gasing
  // ---------------------------------------------------------------------------

  function makeTop(isPlayer) {
    return {
      isPlayer,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      spin: 0,
      rot: 0,
      color: PLAYER_COLOR,
      drain: PLAYER_DRAIN,
      boosting: false,
      boostTimer: 0,
      boostDirX: 0,
      boostDirY: 0,
      boostSpeed: 0,
      cooldown: 0,
      contact: false,
      trail: [],
      trailTimer: 0
    };
  }

  function resetTop(top) {
    top.vx = 0;
    top.vy = 0;
    top.spin = 0;
    top.boosting = false;
    top.boostTimer = 0;
    top.cooldown = 0;
    top.contact = false;
    top.trail.length = 0;
    top.trailTimer = 0;
  }

  function resetRoundPose() {
    resetTop(player);
    resetTop(ai);
    player.x = 0;
    player.y = 0.78;
    ai.x = 0;
    ai.y = -0.78;
    player.rot = rand(0, Math.PI * 2);
    ai.rot = rand(0, Math.PI * 2);
    player.color = PLAYER_COLOR;
    player.drain = PLAYER_DRAIN;
    ai.color = aiCfg.color;
    ai.drain = aiCfg.drain;
  }

  function makeAiPlan() {
    return {
      spin: rand(aiCfg.launch[0], aiCfg.launch[1]),
      acc: rand(aiCfg.acc[0], aiCfg.acc[1]),
      side: Math.random() < 0.5 ? -1 : 1
    };
  }

  // ---------------------------------------------------------------------------
  // Alur pertandingan
  // ---------------------------------------------------------------------------

  function startMatch() {
    state = "playing";
    score = 0;
    round = 1;
    playerRoundWins = 0;
    aiRoundWins = 0;
    matchWinner = null;
    roundEnd = null;
    flash = null;
    particles.length = 0;
    floats.length = 0;
    waves.length = 0;
    shell.hideOverlay();
    shell.audio.ensure();
    startRound();
    shell.toast("KUNCI LEMPARAN DI ZONA EMAS", 1500);
  }

  function startRound() {
    state = "playing";
    phase = "launch";
    roundTime = ROUND_TIME;
    meter = 0;
    meterDir = 1;
    aiCfg = AI_ROUNDS[Math.min(round, 3) - 1];
    aiPlan = makeAiPlan();
    aiThinkTimer = rand(0.6, 1.2);
    resetRoundPose();
    roundEnd = null;
    flash = null;
    holdBoost = false;
    spaceHeld = false;
    actionHold = false;
    actionBtn.classList.remove("pressed");
    particles.length = 0;
    floats.length = 0;
    waves.length = 0;
    shake = 0;
    shell.setStatus("LEMPAR");
    refreshHud(true);
    syncAction();
    last = performance.now();
  }

  function launchStats(value) {
    const diff = Math.abs(value - SWEET_CENTER);
    const perfect = diff <= SWEET_HALF;
    const acc = perfect ? 1 : clamp(1 - (diff - SWEET_HALF) / 0.34, 0, 1);
    return {
      perfect,
      acc,
      spin: clamp(60 + 36 * value + (perfect ? 6 : 0), 0, 100),
      offset: (value - SWEET_CENTER) * 1.35,
      speed: 0.52 + 0.4 * value + (perfect ? 0.06 : 0)
    };
  }

  function doLaunch(value = meter) {
    if (state !== "playing" || phase !== "launch") return;
    const v = clamp(Number(value), 0, 1);
    const stats = launchStats(v);
    player.spin = stats.spin;
    player.rot = rand(0, Math.PI * 2);
    const ang = -Math.PI / 2 + stats.offset;
    player.vx = Math.cos(ang) * stats.speed;
    player.vy = Math.sin(ang) * stats.speed;
    player.cooldown = 0;

    ai.spin = clamp(aiPlan.spin, 0, 100);
    ai.rot = rand(0, Math.PI * 2);
    const aiAng = Math.PI / 2 + aiPlan.side * (1 - aiPlan.acc) * 0.7;
    const aiSpeed = 0.6 + 0.34 * aiPlan.acc;
    ai.vx = Math.cos(aiAng) * aiSpeed;
    ai.vy = Math.sin(aiAng) * aiSpeed;
    ai.cooldown = 0.25;

    phase = "battle";
    roundTime = ROUND_TIME;
    holdBoost = false;
    const text = stats.perfect ? "SEMPURNA!" : stats.acc > 0.6 ? "LEMPARAN BAGUS" : "KURANG TEPAT";
    flash = {
      text,
      sub: stats.perfect ? "SPIN AWAL MAKSIMAL" : `AKURASI ${Math.round(stats.acc * 100)}%`,
      color: stats.perfect ? PLAYER_HOT : stats.acc > 0.6 ? PLAYER_COLOR : "#7ba6ad",
      timer: 1.5,
      max: 1.5
    };
    addWave(0, 0, stats.perfect ? PLAYER_HOT : PLAYER_COLOR, 0.5);
    shell.setStatus("ADU");
    shell.audio.sweep(stats.perfect ? 620 : 380, stats.perfect ? 1240 : 720, 0.3, "triangle", 0.035);
    if (stats.perfect) {
      shell.audio.tone(1560, 0.18, "sine", 0.025, 0.12);
      shell.toast("SEMPURNA · +6 SPIN AWAL", 1400);
    } else if (stats.acc < 0.4) {
      shell.toast("LEMPARAN MIRING · ARAH KURANG TEPAT", 1400);
    }
    refreshHud(true);
    syncAction();
  }

  function addWave(x, y, color, size = 0.3) {
    waves.push({ x, y, color, life: 0.45, max: 0.45, size });
  }

  function addFloat(x, y, text, color, size = 1) {
    floats.push({ x, y, text, color, life: 0.95, max: 0.95, size });
  }

  function tryBoost(top, opponent) {
    if (state !== "playing" || phase !== "battle") return false;
    if (top.boosting || top.cooldown > 0) return false;
    if (top.spin < BOOST_COST + 2) {
      if (top === player) shell.toast("SPIN TERLALU RENDAH UNTUK BOOST", 900);
      return false;
    }
    let dx = opponent.x - top.x;
    let dy = opponent.y - top.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    if (top === ai) {
      const ang = Math.atan2(dy, dx) + (Math.random() * 2 - 1) * aiCfg.aimErr;
      dx = Math.cos(ang);
      dy = Math.sin(ang);
    }
    top.spin = Math.max(0, top.spin - BOOST_COST);
    top.boosting = true;
    top.boostTimer = BOOST_TIME;
    top.boostDirX = dx;
    top.boostDirY = dy;
    top.boostSpeed = top === player ? 1.08 : aiCfg.speed;
    top.cooldown = top === player ? PLAYER_COOLDOWN : aiCfg.cd;
    spawnBoostBurst(top);
    shell.audio.sweep(top === player ? 400 : 320, 760, 0.16, "sawtooth", 0.018);
    refreshHud(false);
    return true;
  }

  function endRound(winner, reason) {
    if (phase !== "battle") return;
    phase = "roundEnd";
    roundEndTimer = 2.35;
    let base = 0;
    let bonus = 0;
    let points = 0;
    if (winner === "player") {
      playerRoundWins += 1;
      base = 150;
      bonus = Math.round(player.spin) * 4;
      points = base + bonus;
      score += points;
      shell.audio.sweep(520, 1180, 0.4, "triangle", 0.04);
      shell.audio.tone(1320, 0.22, "sine", 0.02, 0.18);
    } else if (winner === "ai") {
      aiRoundWins += 1;
      shell.audio.sweep(340, 110, 0.4, "sawtooth", 0.035);
    } else {
      shell.audio.tone(260, 0.32, "square", 0.028);
    }
    if (playerRoundWins >= WINS_NEEDED) matchWinner = "player";
    else if (aiRoundWins >= WINS_NEEDED) matchWinner = "ai";
    roundEnd = { winner, reason, base, bonus, points };
    holdBoost = false;
    spaceHeld = false;
    actionHold = false;
    actionBtn.classList.remove("pressed");
    player.boosting = false;
    player.boostTimer = 0;
    ai.boosting = false;
    ai.boostTimer = 0;
    shake = Math.max(shake, winner === "player" ? 8 : 5);
    shell.setStatus(winner === "player" ? "RONDE MENANG" : winner === "ai" ? "RONDE KALAH" : "RONDE SERI");
    if (winner === "player") addWave(0, 0, PLAYER_COLOR, 0.9);
    else if (winner === "ai") addWave(0, 0, aiCfg.color, 0.9);
    refreshHud(true);
    syncAction();
  }

  function advanceAfterRound() {
    if (phase !== "roundEnd") return;
    if (roundEndTimer > 2.05) return;
    if (matchWinner) {
      finishMatch();
      return;
    }
    if (roundEnd && roundEnd.winner === "draw") {
      startRound();
      return;
    }
    round = Math.min(3, round + 1);
    startRound();
  }

  function finishMatch() {
    state = "over";
    phase = "matchEnd";
    let bonus = 0;
    if (matchWinner === "player") {
      bonus = 300;
      score += bonus;
      bestWins += 1;
      storeSet(BEST_WINS_KEY, bestWins);
      shell.audio.sweep(520, 1560, 0.6, "triangle", 0.045);
      shell.audio.tone(1560, 0.35, "sine", 0.03, 0.4);
    } else {
      shell.audio.sweep(420, 140, 0.6, "sawtooth", 0.04);
    }
    if (score > bestScore) {
      bestScore = score;
      storeSet(BEST_SCORE_KEY, bestScore);
    }
    refreshHud(true);
    syncAction();
    shell.setStatus(matchWinner === "player" ? "JUARA" : "SELESAI");
    const won = matchWinner === "player";
    shell.showOverlay({
      mode: "over",
      eyebrow: "PERTANDINGAN SELESAI",
      title: won ? "KAMU JUARA!" : "BELUM BERUNTUNG",
      text: `Ronde ${playerRoundWins} – ${aiRoundWins} · Skor ${fmt(score)}${won ? " (termasuk bonus juara +300)" : ""} · Rekor skor ${fmt(bestScore)} · Total kemenangan ${bestWins}. ${won ? "Arena menantimu lagi!" : "Lawan makin kuat di ronde berikutnya. Coba lagi!"}`,
      button: "MAIN LAGI",
      onClick: startMatch
    });
  }

  function primaryPress(allowHold = false) {
    if (state !== "playing") return;
    if (phase === "launch") {
      doLaunch();
      return;
    }
    if (phase === "battle") {
      if (allowHold) holdBoost = true;
      tryBoost(player, ai);
      return;
    }
    if (phase === "roundEnd") advanceAfterRound();
  }

  // ---------------------------------------------------------------------------
  // Fisika
  // ---------------------------------------------------------------------------

  function updateTopPhysics(top, dt) {
    if (top.spin > 0) top.spin = Math.max(0, top.spin - top.drain * dt);
    top.cooldown = Math.max(0, top.cooldown - dt);
    top.rot += (2.6 + top.spin * 0.13) * dt * (top === player ? 1 : -1);

    if (top.boostTimer > 0) {
      top.boostTimer = Math.max(0, top.boostTimer - dt);
      const k = Math.min(1, 18 * dt);
      top.vx += (top.boostDirX * top.boostSpeed - top.vx) * k;
      top.vy += (top.boostDirY * top.boostSpeed - top.vy) * k;
      if (top.boostTimer <= 0) top.boosting = false;
    } else {
      const damp = Math.exp(-DRAG * dt);
      top.vx *= damp;
      top.vy *= damp;
    }
    top.x += top.vx * dt;
    top.y += top.vy * dt;

    top.trailTimer -= dt;
    const speed = Math.hypot(top.vx, top.vy);
    if (speed > 0.08 && top.trailTimer <= 0) {
      top.trailTimer = 0.035;
      top.trail.push({ x: top.x, y: top.y, life: 0.32 });
      if (top.trail.length > 22) top.trail.shift();
    }
    for (let i = top.trail.length - 1; i >= 0; i -= 1) {
      top.trail[i].life -= dt;
      if (top.trail[i].life <= 0) top.trail.splice(i, 1);
    }
  }

  function collideTops() {
    const dx = ai.x - player.x;
    const dy = ai.y - player.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    if (dist > TOP_R * 2 + 0.03) {
      player.contact = false;
      ai.contact = false;
      return;
    }
    if (dist >= TOP_R * 2) return;
    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = TOP_R * 2 - dist;
    player.x -= (nx * overlap) / 2;
    player.y -= (ny * overlap) / 2;
    ai.x += (nx * overlap) / 2;
    ai.y += (ny * overlap) / 2;

    const rvx = ai.vx - player.vx;
    const rvy = ai.vy - player.vy;
    const vn = rvx * nx + rvy * ny;
    const pressureP = Math.max(0, player.vx * nx + player.vy * ny) * (player.boosting ? 1.7 : 1) + 0.1;
    const pressureA = Math.max(0, -(ai.vx * nx + ai.vy * ny)) * (ai.boosting ? 1.7 : 1) + 0.1;

    if (vn < 0) {
      const e = 0.95;
      const j = (-(1 + e) * vn) / 2;
      player.vx -= j * nx;
      player.vy -= j * ny;
      ai.vx += j * nx;
      ai.vy += j * ny;

      if (!player.contact) {
        const impact = Math.abs(vn);
        const total = 4.5 + impact * 16;
        const dmgP = total * (0.32 + 0.68 * (pressureA / (pressureP + pressureA))) * aiCfg.dmgOut;
        const dmgA = total * (0.32 + 0.68 * (pressureP / (pressureP + pressureA))) * aiCfg.dmgIn;
        player.spin = Math.max(0, player.spin - dmgP);
        ai.spin = Math.max(0, ai.spin - dmgA);
        const mx = (player.x + ai.x) / 2;
        const my = (player.y + ai.y) / 2;
        spawnSparks(mx, my, nx, ny, impact);
        addWave(mx, my, player.boosting ? PLAYER_HOT : "#eafcff", 0.22 + impact * 0.1);
        addFloat(mx - 0.03, my - 0.02, `-${Math.round(dmgP)}`, PLAYER_COLOR, 0.9);
        addFloat(mx + 0.06, my + 0.05, `-${Math.round(dmgA)}`, aiCfg.color, 0.9);
        shake = Math.max(shake, Math.min(16, 5 + impact * 9));
        shell.audio.noise(0.16 + impact * 0.08, 0.035, 700);
        shell.audio.tone(150 + impact * 90, 0.12, "square", 0.02);
        refreshHud(false);
      }
      player.contact = true;
      ai.contact = true;
    }
  }

  function spawnSparks(x, y, nx, ny, impact) {
    const count = REDUCED ? 8 : Math.round(10 + impact * 12);
    for (let i = 0; i < count; i += 1) {
      const base = Math.atan2(ny, nx);
      const ang = base + (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 2.4;
      const speed = 0.6 + Math.random() * (1.4 + impact);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        life: 0.25 + Math.random() * 0.4,
        max: 0.65,
        size: 0.006 + Math.random() * 0.012,
        color: Math.random() < 0.45 ? PLAYER_HOT : Math.random() < 0.5 ? "#ffffff" : aiCfg.color
      });
    }
  }

  function spawnBoostBurst(top) {
    const count = REDUCED ? 5 : 12;
    for (let i = 0; i < count; i += 1) {
      const ang = Math.atan2(-top.boostDirY, -top.boostDirX) + (Math.random() - 0.5) * 1.2;
      const speed = 0.3 + Math.random() * 0.8;
      particles.push({
        x: top.x,
        y: top.y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        life: 0.2 + Math.random() * 0.28,
        max: 0.48,
        size: 0.008 + Math.random() * 0.012,
        color: top === player ? PLAYER_COLOR : aiCfg.color
      });
    }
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
      p.vx *= Math.exp(-2.4 * dt);
      p.vy *= Math.exp(-2.4 * dt);
    }
    for (let i = waves.length - 1; i >= 0; i -= 1) {
      const w = waves[i];
      w.life -= dt;
      if (w.life <= 0) waves.splice(i, 1);
    }
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const f = floats[i];
      f.life -= dt;
      f.y -= dt * 0.16;
      if (f.life <= 0) floats.splice(i, 1);
    }
  }

  function updateBattle(dt) {
    roundTime = Math.max(0, roundTime - dt);
    updateTopPhysics(player, dt);
    updateTopPhysics(ai, dt);

    if (holdBoost && player.cooldown <= 0) tryBoost(player, ai);

    aiThinkTimer -= dt;
    if (aiThinkTimer <= 0) {
      if (ai.cooldown <= 0) {
        if (ai.spin > BOOST_COST + 3) {
          tryBoost(ai, player);
        }
        aiThinkTimer = rand(aiCfg.think[0], aiCfg.think[1]);
      } else {
        aiThinkTimer = 0.1;
      }
    }

    collideTops();

    if (phase !== "battle") return;

    const pDist = Math.hypot(player.x, player.y);
    const aDist = Math.hypot(ai.x, ai.y);
    const pOut = pDist > 1.01;
    const aOut = aDist > 1.01;
    const pSpinOut = player.spin <= 0;
    const aSpinOut = ai.spin <= 0;

    if (pOut || aOut || pSpinOut || aSpinOut) {
      let winner = "draw";
      let reason = "spin";
      if (pOut && !aOut) {
        winner = "ai";
        reason = "keluar";
      } else if (aOut && !pOut) {
        winner = "player";
        reason = "keluar";
      } else if (pSpinOut && !aSpinOut) {
        winner = "ai";
        reason = "spin";
      } else if (aSpinOut && !pSpinOut) {
        winner = "player";
        reason = "spin";
      } else if (player.spin > ai.spin + 0.5) {
        winner = "player";
      } else if (ai.spin > player.spin + 0.5) {
        winner = "ai";
      }
      endRound(winner, reason);
      return;
    }

    if (roundTime <= 0) {
      if (player.spin > ai.spin + 0.5) endRound("player", "waktu");
      else if (ai.spin > player.spin + 0.5) endRound("ai", "waktu");
      else endRound("draw", "waktu");
      return;
    }

    refreshHud(false);
    syncAction();
  }

  function update(dt) {
    elapsed += dt;
    if (shake > 0) shake = Math.max(0, shake - dt * 42);
    if (flash) {
      flash.timer -= dt;
      if (flash.timer <= 0) flash = null;
    }
    updateParticles(dt);

    if (state !== "playing") return;

    if (phase === "launch") {
      meter += meterDir * METER_SPEED * dt;
      if (meter >= 1) {
        meter = 1;
        meterDir = -1;
      } else if (meter <= 0) {
        meter = 0;
        meterDir = 1;
      }
      player.rot += dt * 1.4;
      ai.rot -= dt * 1.4;
    } else if (phase === "battle") {
      updateBattle(dt);
    } else if (phase === "roundEnd") {
      roundEndTimer -= dt;
      player.rot += dt * 0.4;
      ai.rot -= dt * 0.4;
      if (roundEndTimer <= 0) advanceAfterRound();
    }
  }

  // ---------------------------------------------------------------------------
  // HUD dan tombol aksi
  // ---------------------------------------------------------------------------

  function refreshHud(force) {
    const values = {
      skor: fmt(score),
      ronde: `${Math.min(round, 3)}/3`,
      putaran: `${Math.round(player.spin)}%`,
      rekor: fmt(Math.max(bestScore, score))
    };
    if (force || values.skor !== hudCache.skor) shell.setStat("skor", values.skor);
    if (force || values.ronde !== hudCache.ronde) shell.setStat("ronde", values.ronde);
    if (force || values.putaran !== hudCache.putaran) {
      shell.setStat("putaran", values.putaran, { urgent: player.spin < 25, bar: player.spin });
    }
    if (force || values.rekor !== hudCache.rekor) shell.setStat("rekor", values.rekor);
    hudCache = values;
  }

  function syncAction() {
    const hidden = state !== "playing";
    let main = "LEMPAR";
    let sub = "SPASI / KETUK";
    let cooling = false;
    if (phase === "battle") {
      main = "BOOST";
      sub = holdBoost ? "TAHAN" : "TEKAN / TAHAN";
      cooling = player.cooldown > 0 || player.boosting;
    } else if (phase === "roundEnd") {
      main = "LANJUT";
      sub = "KETUK / SPASI";
    }
    const key = `${hidden}|${main}|${sub}|${cooling}`;
    if (key === btnState) return;
    btnState = key;
    actionBtn.classList.toggle("is-hidden", hidden);
    actionBtn.classList.toggle("cooling", cooling);
    actionBtn.querySelector(".gn-action-main").textContent = main;
    actionBtn.querySelector(".gn-action-sub").textContent = sub;
  }

  // ---------------------------------------------------------------------------
  // Pause dan input
  // ---------------------------------------------------------------------------

  function releaseHolds() {
    holdBoost = false;
    spaceHeld = false;
    actionHold = false;
    actionBtn.classList.remove("pressed");
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      releaseHolds();
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "JEDA SEJENAK",
        text: `Ronde ${Math.min(round, 3)}/3 · skor ${fmt(score)} · spin ${Math.round(player.spin)}%. Tekan P atau Escape untuk melanjutkan.`,
        button: "LANJUT",
        onClick: resumeGame
      });
      shell.setStatus("PAUSE");
      syncAction();
      return;
    }
    if (state === "paused") resumeGame();
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus(phase === "launch" ? "LEMPAR" : phase === "battle" ? "ADU" : "RONDE SELESAI");
    last = performance.now();
    syncAction();
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  actionBtn.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    actionBtn.blur();
    if (state !== "playing") return;
    actionHold = true;
    actionBtn.classList.add("pressed");
    primaryPress(true);
  });
  actionBtn.addEventListener("click", (event) => {
    if (event.detail === 0) primaryPress();
  });
  window.addEventListener("pointerup", () => {
    if (!actionHold) return;
    actionHold = false;
    actionBtn.classList.remove("pressed");
    if (!spaceHeld) holdBoost = false;
  });
  window.addEventListener("pointercancel", () => {
    actionHold = false;
    actionBtn.classList.remove("pressed");
    if (!spaceHeld) holdBoost = false;
  });

  shell.canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (state !== "playing") return;
    event.preventDefault();
    primaryPress(false);
  });

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
    if (shell.overlayVisible) return;
    if (event.code === "Space" || event.code === "Enter") {
      event.preventDefault();
      if (event.repeat) return;
      if (event.code === "Space") spaceHeld = true;
      primaryPress(event.code === "Space");
    } else if (event.code === "KeyR" && state === "playing") {
      event.preventDefault();
      startMatch();
    }
  }, { passive: false });

  window.addEventListener("keyup", (event) => {
    if (event.code !== "Space") return;
    spaceHeld = false;
    if (!actionHold) holdBoost = false;
  });

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function roundRect(x, y, w, h, radius) {
    const r = Math.min(radius, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  const px = (x) => view.cx + x * view.r;
  const py = (y) => view.cy + y * view.r;

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      const reserve = 100;
      const availW = Math.max(160, W - 32);
      const availH = Math.max(160, H - reserve - 46);
      const r = Math.min(availW, availH) / 2;
      view = { cx: W / 2, cy: 34 + availH / 2, r };
    });
  }

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#060a12");
    bg.addColorStop(0.55, "#04070d");
    bg.addColorStop(1, "#0a0709");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(view.cx, view.cy, view.r * 0.15, view.cx, view.cy, view.r * 1.9);
    glow.addColorStop(0, "rgba(255, 140, 66, .11)");
    glow.addColorStop(0.5, "rgba(179, 136, 255, .05)");
    glow.addColorStop(1, "rgba(255, 140, 66, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    for (let i = 0; i < 46; i += 1) {
      const x = ((i * 173 + 37) % 997) / 997 * W;
      const y = ((i * 281 + 11) % 991) / 991 * H;
      const twinkle = 0.18 + (Math.sin(elapsed * 1.3 + i * 1.7) + 1) * 0.12;
      ctx.globalAlpha = REDUCED ? 0.16 : twinkle;
      ctx.fillStyle = i % 9 === 0 ? PLAYER_HOT : "#9fd7e0";
      ctx.fillRect(x, y, 1.4, 1.4);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawArena() {
    const { cx, cy, r } = view;

    const floor = ctx.createRadialGradient(cx, cy - r * 0.1, r * 0.05, cx, cy, r);
    floor.addColorStop(0, "rgba(28, 19, 15, .95)");
    floor.addColorStop(0.55, "rgba(14, 11, 14, .96)");
    floor.addColorStop(1, "rgba(7, 8, 13, .98)");
    ctx.fillStyle = floor;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = "rgba(255, 140, 66, .08)";
    ctx.lineWidth = 1;
    for (const ratio of [0.25, 0.5, 0.75]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * ratio, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(94, 231, 255, .055)";
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();

    ctx.setLineDash([3, 10]);
    ctx.strokeStyle = "rgba(255, 209, 102, .16)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.88, elapsed * 0.05, elapsed * 0.05 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Emblem tengah
    const em = r * 0.055;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(elapsed * 0.25);
    ctx.strokeStyle = "rgba(255, 209, 102, .4)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -em);
    ctx.lineTo(em, 0);
    ctx.lineTo(0, em);
    ctx.lineTo(-em, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "rgba(255, 140, 66, .55)";
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.012, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Tepi arena bercahaya
    ctx.save();
    ctx.shadowColor = "rgba(255, 140, 66, .8)";
    ctx.shadowBlur = REDUCED ? 10 : 26;
    ctx.strokeStyle = "rgba(255, 140, 66, .82)";
    ctx.lineWidth = clamp(r * 0.016, 3, 7);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = "rgba(255, 209, 102, .4)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.985, 0, Math.PI * 2);
    ctx.stroke();

    // Tanda tepi
    ctx.save();
    for (let i = 0; i < 36; i += 1) {
      const a = (i / 36) * Math.PI * 2;
      const major = i % 6 === 0;
      ctx.strokeStyle = major ? "rgba(255, 209, 102, .45)" : "rgba(255, 140, 66, .22)";
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 1.012, cy + Math.sin(a) * r * 1.012);
      ctx.lineTo(cx + Math.cos(a) * r * (major ? 1.06 : 1.04), cy + Math.sin(a) * r * (major ? 1.06 : 1.04));
      ctx.stroke();
    }
    ctx.restore();

    // Peringatan tepi jika ada gasing dekat batas
    if (phase === "battle" || phase === "roundEnd") {
      for (const top of [player, ai]) {
        const d = Math.hypot(top.x, top.y);
        if (d < 0.74) continue;
        const a = Math.atan2(top.y, top.x);
        const alpha = clamp((d - 0.74) / 0.26, 0, 1);
        ctx.save();
        ctx.strokeStyle = top.color;
        ctx.globalAlpha = alpha * (0.35 + Math.sin(elapsed * 9) * 0.15);
        ctx.lineWidth = clamp(r * 0.02, 3, 8);
        ctx.shadowColor = top.color;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(cx, cy, r, a - 0.3, a + 0.3);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawTrails() {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const top of [player, ai]) {
      const tr = view.r * TOP_R;
      for (const point of top.trail) {
        const alpha = clamp(point.life / 0.32, 0, 1);
        ctx.globalAlpha = alpha * 0.28;
        ctx.fillStyle = top.color;
        ctx.beginPath();
        ctx.arc(px(point.x), py(point.y), tr * (0.16 + alpha * 0.42), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawTop(top, isPlayer) {
    const tr = view.r * TOP_R;
    const dist = Math.hypot(top.x, top.y);
    const out = dist > 1.01;
    let ox = px(top.x);
    let oy = py(top.y);
    const wobble = top.spin > 0 && top.spin < 24 ? (24 - top.spin) / 24 : 0;
    if (wobble > 0) {
      ox += Math.sin(elapsed * 22) * tr * 0.09 * wobble;
      oy += Math.cos(elapsed * 19) * tr * 0.07 * wobble;
    }

    const color = top.color;
    ctx.save();
    ctx.globalAlpha = out ? 0.5 : 1;

    // Bayangan
    ctx.fillStyle = "rgba(0, 0, 0, .45)";
    ctx.beginPath();
    ctx.ellipse(ox + tr * 0.08, oy + tr * 0.18, tr * 1.02, tr * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();

    // Aura
    const aura = ctx.createRadialGradient(ox, oy, tr * 0.2, ox, oy, tr * 1.9);
    aura.addColorStop(0, color + "44");
    aura.addColorStop(1, color + "00");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(ox, oy, tr * 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(ox, oy);
    ctx.rotate(top.rot);

    // Cakram luar
    const disc = ctx.createRadialGradient(-tr * 0.3, -tr * 0.35, tr * 0.1, 0, 0, tr);
    disc.addColorStop(0, "rgba(64, 42, 26, .98)");
    disc.addColorStop(0.6, "rgba(28, 20, 18, .98)");
    disc.addColorStop(1, "rgba(12, 10, 14, .98)");
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(0, 0, tr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.6, tr * 0.13);
    ctx.shadowColor = color;
    ctx.shadowBlur = top.spin < 24 ? 8 : 16;
    ctx.beginPath();
    ctx.arc(0, 0, tr * 0.94, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Segmen berputar
    for (let i = 0; i < 6; i += 1) {
      const a0 = (i / 6) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? color : "rgba(255, 209, 102, .8)";
      ctx.globalAlpha = out ? 0.25 : 0.62;
      ctx.lineWidth = Math.max(1.4, tr * 0.1);
      ctx.beginPath();
      ctx.arc(0, 0, tr * 0.68, a0, a0 + Math.PI / 5);
      ctx.stroke();
    }
    ctx.globalAlpha = out ? 0.5 : 1;

    // Titik orbit
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? color : PLAYER_HOT;
      ctx.globalAlpha = out ? 0.3 : 0.85;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * tr * 0.8, Math.sin(a) * tr * 0.8, tr * 0.075, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = out ? 0.5 : 1;

    // Cincin tengah
    ctx.strokeStyle = "rgba(234, 252, 255, .3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, tr * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    // Inti
    const core = ctx.createRadialGradient(-tr * 0.12, -tr * 0.16, tr * 0.03, 0, 0, tr * 0.4);
    core.addColorStop(0, "#fff7ea");
    core.addColorStop(0.35, color);
    core.addColorStop(1, "rgba(12, 10, 14, .95)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, tr * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, .55)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 255, 255, .85)";
    ctx.beginPath();
    ctx.arc(0, 0, tr * 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Kilau tetap
    ctx.save();
    ctx.globalAlpha = out ? 0.3 : 0.55;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(1, tr * 0.06);
    ctx.beginPath();
    ctx.arc(ox, oy, tr * 0.82, Math.PI * 1.08, Math.PI * 1.42);
    ctx.stroke();
    ctx.restore();

    // Efek boost
    if (top.boosting) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.5, tr * 0.08);
      for (let i = 0; i < 3; i += 1) {
        const off = tr * (1.25 + i * 0.28);
        ctx.beginPath();
        ctx.arc(ox - top.boostDirX * off, oy - top.boostDirY * off, tr * (0.7 - i * 0.12), Math.PI * 0.7, Math.PI * 1.3);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Cooldown boost pemain
    if (isPlayer) {
      const cd = player.cooldown;
      const ratio = 1 - clamp(cd / PLAYER_COOLDOWN, 0, 1);
      ctx.save();
      ctx.strokeStyle = "rgba(255, 209, 102, .18)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(ox, oy, tr * 1.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = ratio >= 1 ? PLAYER_HOT : "rgba(255, 140, 66, .8)";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ox, oy, tr * 1.35, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Bar spin
    if (phase !== "launch") {
      const bw = Math.max(46, tr * 2.3);
      const bh = Math.max(5, tr * 0.3);
      const bx = ox - bw / 2;
      const by = oy - tr - Math.max(18, tr * 1.05);
      const ratio = clamp(top.spin / 100, 0, 1);
      ctx.fillStyle = "rgba(4, 8, 13, .75)";
      roundRect(bx - 2, by - 2, bw + 4, bh + 4, 4);
      ctx.fill();
      ctx.fillStyle = "rgba(234, 252, 255, .14)";
      roundRect(bx, by, bw, bh, 3);
      ctx.fill();
      const low = top.spin < 25;
      ctx.fillStyle = low ? "#ff5c6c" : top.spin < 50 ? "#ff8c42" : color;
      roundRect(bx, by, Math.max(2, bw * ratio), bh, 3);
      ctx.fill();
      ctx.fillStyle = low ? "#ff5c6c" : "rgba(234, 252, 255, .78)";
      ctx.font = `800 ${Math.max(8, Math.round(tr * 0.42))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(isPlayer ? "KAMU" : `AI · L${Math.min(round, 3)}`, ox, by - 4);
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
      const size = Math.max(1.4, p.size * view.r * (0.5 + alpha));
      ctx.fillRect(px(p.x) - size / 2, py(p.y) - size / 2, size, size);
    }
    for (const w of waves) {
      const t = 1 - w.life / w.max;
      ctx.globalAlpha = (1 - t) * 0.55;
      ctx.strokeStyle = w.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px(w.x), py(w.y), view.r * (w.size + t * 0.22), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawFloats() {
    for (const f of floats) {
      const alpha = clamp(f.life / f.max, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = f.color;
      ctx.font = `900 ${Math.max(10, Math.round(view.r * 0.042 * f.size))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 10;
      ctx.fillText(f.text, px(f.x), py(f.y));
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  }

  function drawCanvasHud() {
    const k = clamp(view.r / 320, 0.7, 1.05);
    const font = (weight, size) => `${weight} ${Math.round(size * k)}px ui-sans-serif, system-ui, sans-serif`;
    const y = 8;
    const h = 22 * k + 6;

    const label = phase === "launch"
      ? `RONDE ${Math.min(round, 3)} · FASE LEMPAR`
      : phase === "battle"
        ? `RONDE ${Math.min(round, 3)} · ${roundTime.toFixed(1)} DETIK`
        : phase === "roundEnd"
          ? `RONDE ${Math.min(round, 3)} · SELESAI`
          : `RONDE ${Math.min(round, 3)}`;
    ctx.font = font(900, 9.5);
    const tw = ctx.measureText(label).width + 22 * k;
    ctx.fillStyle = "rgba(4, 9, 14, .78)";
    roundRect(view.cx - tw / 2, y, tw, h, h / 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 140, 66, .32)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = phase === "battle" && roundTime < 6 ? "#ff5c6c" : "rgba(255, 209, 102, .9)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, view.cx, y + h / 2 + 0.5);

    const drawPips = (side, title, wins, color, alignRight) => {
      const pips = 2;
      const gap = 7 * k;
      const dot = 5 * k;
      ctx.font = font(900, 9);
      const textW = ctx.measureText(title).width;
      const total = textW + 8 * k + pips * dot + (pips - 1) * gap;
      const x = alignRight ? view.cx + view.r - 12 - total : view.cx - view.r + 12;
      const py0 = y + h / 2 + 0.5;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = color;
      ctx.fillText(title, x, py0);
      for (let i = 0; i < pips; i += 1) {
        const dx = x + textW + 8 * k + i * (dot + gap);
        ctx.beginPath();
        ctx.arc(dx + dot / 2, py0, dot / 2, 0, Math.PI * 2);
        if (i < wins) {
          ctx.fillStyle = color;
          ctx.fill();
        } else {
          ctx.strokeStyle = "rgba(234, 252, 255, .3)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    };
    if (phase !== "matchEnd" && view.r > 120) {
      drawPips("left", "KAMU", playerRoundWins, PLAYER_COLOR, false);
      drawPips("right", `AI L${Math.min(round, 3)}`, aiRoundWins, aiCfg.color, true);
    }
  }

  function drawLaunchPrelude() {
    const stats = launchStats(meter);
    const ang = -Math.PI / 2 + stats.offset;
    ctx.save();
    ctx.strokeStyle = stats.perfect ? "rgba(255, 209, 102, .75)" : "rgba(255, 140, 66, .4)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.moveTo(px(player.x), py(player.y));
    ctx.lineTo(px(player.x + Math.cos(ang) * 0.42), py(player.y + Math.sin(ang) * 0.42));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawLaunchMeter() {
    const r = view.r;
    const w = clamp(r * 1.55, 236, 470);
    const barH = clamp(r * 0.06, 12, 18);
    const panelH = 56 + barH;
    const panelX = view.cx - w / 2;
    const panelY = view.cy - panelH / 2 + r * 0.03;
    const pad = 16;
    const barX = panelX + pad;
    const barW = w - pad * 2;
    const barY = panelY + 34;

    ctx.save();
    ctx.fillStyle = "rgba(4, 9, 15, .82)";
    roundRect(panelX, panelY, w, panelH, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 140, 66, .32)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const k = clamp(r / 320, 0.72, 1);
    ctx.font = `900 ${Math.round(9.5 * k)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255, 209, 102, .9)";
    ctx.fillText(`FASE LEMPAR · RONDE ${Math.min(round, 3)}`, panelX + pad, panelY + 15);

    const stats = launchStats(meter);
    ctx.textAlign = "right";
    ctx.fillStyle = stats.perfect ? PLAYER_HOT : "rgba(234, 252, 255, .62)";
    ctx.fillText(stats.perfect ? "SEMPURNA" : `AKURASI ${Math.round(stats.acc * 100)}%`, panelX + w - pad, panelY + 15);

    // Zona emas
    const sweetX = barX + barW * (SWEET_CENTER - SWEET_HALF);
    const sweetW = barW * SWEET_HALF * 2;
    ctx.fillStyle = "rgba(255, 209, 102, .12)";
    roundRect(barX, barY, barW, barH, barH / 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 209, 102, .26)";
    roundRect(sweetX, barY - 3, sweetW, barH + 6, 4);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 209, 102, .75)";
    ctx.lineWidth = 1.2;
    roundRect(sweetX, barY - 3, sweetW, barH + 6, 4);
    ctx.stroke();

    // Marker
    const markerX = barX + barW * meter;
    ctx.save();
    ctx.shadowColor = stats.perfect ? PLAYER_HOT : PLAYER_COLOR;
    ctx.shadowBlur = 14;
    ctx.fillStyle = stats.perfect ? "#fff5d6" : "#ffe2cc";
    roundRect(markerX - 2, barY - 6, 4, barH + 12, 2);
    ctx.fill();
    ctx.restore();

    // Garis skala
    ctx.strokeStyle = "rgba(234, 252, 255, .16)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i += 1) {
      const x = barX + (barW * i) / 10;
      ctx.beginPath();
      ctx.moveTo(x, barY + barH + 3);
      ctx.lineTo(x, barY + barH + 6);
      ctx.stroke();
    }

    ctx.textAlign = "center";
    ctx.fillStyle = stats.perfect ? PLAYER_HOT : "rgba(255, 209, 102, .72)";
    ctx.font = `800 ${Math.round(8.5 * k)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText("ZONA EMAS = LEMPARAN SEMPURNA · TEKAN UNTUK MENGUNCI", view.cx, panelY + panelH - 9);
    ctx.restore();
  }

  function reasonText(winner, reason) {
    if (reason === "keluar") {
      return winner === "player" ? "Gasing lawan terlempar keluar arena" : winner === "ai" ? "Gasingmu terlempar keluar arena" : "Kedua gasing keluar arena";
    }
    if (reason === "spin") {
      return winner === "player" ? "Spin lawan habis" : winner === "ai" ? "Spin gasingmu habis" : "Kedua gasing kehabisan spin";
    }
    if (reason === "waktu") {
      return winner === "draw" ? "Waktu habis · spin seimbang" : "Waktu habis · spin terbanyak menang";
    }
    return "Ronde dihentikan";
  }

  function drawRoundBanner() {
    if (!roundEnd) return;
    const winner = roundEnd.winner;
    const color = winner === "player" ? PLAYER_COLOR : winner === "ai" ? aiCfg.color : "#ffd166";
    const w = clamp(view.r * 1.7, 270, 540);
    const h = clamp(view.r * 0.62, 148, 196);
    const x = view.cx - w / 2;
    const y = view.cy - h / 2;
    ctx.save();
    ctx.fillStyle = "rgba(3, 8, 13, .82)";
    roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.globalAlpha = 1;

    const k = clamp(view.r / 320, 0.72, 1.05);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.font = `900 ${Math.round(23 * k)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.shadowColor = color;
    ctx.shadowBlur = 20;
    const title = winner === "player" ? "RONDE DIMENANGKAN!" : winner === "ai" ? "RONDE UNTUK LAWAN" : "RONDE SERI";
    ctx.fillText(title, view.cx, y + h * 0.25);
    ctx.shadowBlur = 0;

    ctx.fillStyle = "rgba(234, 252, 255, .82)";
    ctx.font = `700 ${Math.round(10.5 * k)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(reasonText(winner, roundEnd.reason), view.cx, y + h * 0.44);

    let line;
    if (winner === "player") {
      line = `+${roundEnd.base} POIN RONDE · +${roundEnd.bonus} BONUS SPIN = +${roundEnd.points}`;
    } else if (winner === "ai") {
      line = "TANPA POIN RONDE";
    } else {
      line = "RONDE DIULANG";
    }
    ctx.fillStyle = winner === "player" ? PLAYER_HOT : "rgba(234, 252, 255, .55)";
    ctx.font = `900 ${Math.round(10 * k)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(line, view.cx, y + h * 0.61);

    if (matchWinner) {
      ctx.fillStyle = matchWinner === "player" ? PLAYER_HOT : aiCfg.color;
      ctx.font = `900 ${Math.round(11 * k)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText(matchWinner === "player" ? "KAMU JUARA PERTANDINGAN!" : "LAWAN JUARA PERTANDINGAN", view.cx, y + h * 0.75);
    } else if (roundEnd.winner === "draw") {
      ctx.fillStyle = "rgba(234, 252, 255, .5)";
      ctx.font = `700 ${Math.round(9 * k)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText("RONDE YANG SAMA DIULANG", view.cx, y + h * 0.75);
    } else {
      ctx.fillStyle = "rgba(234, 252, 255, .5)";
      ctx.font = `700 ${Math.round(9 * k)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText(`SKOR RONDE ${playerRoundWins} – ${aiRoundWins}`, view.cx, y + h * 0.75);
    }

    ctx.fillStyle = "rgba(234, 252, 255, .5)";
    ctx.font = `800 ${Math.round(8.5 * k)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(roundEndTimer > 2.05 ? "BERSIAP..." : "TEKAN / KETUK UNTUK LANJUT", view.cx, y + h * 0.89);
    ctx.restore();
  }

  function drawFlash() {
    if (!flash) return;
    const alpha = clamp(flash.timer / flash.max, 0, 1);
    const k = clamp(view.r / 320, 0.75, 1.1);
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha * 1.6);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = flash.color;
    ctx.font = `900 ${Math.round(25 * k)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.shadowColor = flash.color;
    ctx.shadowBlur = 22;
    ctx.fillText(flash.text, view.cx, view.cy - view.r * 0.52);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(234, 252, 255, .72)";
    ctx.font = `800 ${Math.round(9.5 * k)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(flash.sub, view.cx, view.cy - view.r * 0.52 + 24 * k);
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    ctx.save();
    if (shake > 0.2 && !REDUCED) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    drawArena();
    drawTrails();
    if (phase === "launch") drawLaunchPrelude();
    drawTop(player, true);
    drawTop(ai, false);
    drawParticles();
    drawFloats();
    drawCanvasHud();
    if (phase === "launch") drawLaunchMeter();
    drawFlash();
    if (phase === "roundEnd") drawRoundBanner();
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Loop, init, debug
  // ---------------------------------------------------------------------------

  function loop(now) {
    const dt = Math.min(0.04, Math.max(0, (now - last) / 1000));
    last = now;
    if (state !== "paused") update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function init() {
    resize();
    aiCfg = AI_ROUNDS[0];
    resetRoundPose();
    round = 1;
    phase = "launch";
    refreshHud(true);
    syncAction();
    shell.showOverlay({
      mode: "start",
      eyebrow: "ADU GASING / 24",
      title: "GASING NEON",
      text: "Kunci lemparan di zona emas, lalu adu gasing di arena. Tahan tombol untuk boost ke arah lawan — kuras spin lawan atau lempar keluar arena. Menang 2 ronde untuk menjadi juara.",
      button: "MULAI",
      onClick: startMatch
    });
    shell.setStatus("SIAP");
    last = performance.now();
    requestAnimationFrame(loop);
  }

  window.__gasingDebug = function debugSnapshot() {
    return {
      state,
      phase,
      round: Math.min(round, 3),
      playerRoundWins,
      aiRoundWins,
      playerWins: playerRoundWins,
      aiWins: aiRoundWins,
      playerSpin: Math.round(player.spin * 10) / 10,
      aiSpin: Math.round(ai.spin * 10) / 10,
      score,
      bestScore,
      bestWins,
      wins: bestWins,
      meter: Math.round(meter * 1000) / 1000,
      roundTime: Math.round(roundTime * 10) / 10,
      playerCooldown: Math.round(player.cooldown * 100) / 100,
      aiCooldown: Math.round(ai.cooldown * 100) / 100,
      playerBoosting: player.boosting,
      aiBoosting: ai.boosting,
      playerPos: { x: Math.round(player.x * 1000) / 1000, y: Math.round(player.y * 1000) / 1000 },
      aiPos: { x: Math.round(ai.x * 1000) / 1000, y: Math.round(ai.y * 1000) / 1000 },
      matchWinner,
      overlay: shell.overlayVisible,
      aiLevel: Math.min(round, 3)
    };
  };
  window.__gasingDebug.setSpins = (p, a) => {
    if (state !== "playing" || phase !== "battle") return false;
    player.spin = clamp(Number(p), 0, 100);
    if (a !== undefined) ai.spin = clamp(Number(a), 0, 100);
    refreshHud(true);
    return true;
  };
  window.__gasingDebug.finishRound = (winner = "player") => {
    if (state !== "playing" || phase !== "battle") return false;
    endRound(winner, "debug");
    return true;
  };
  window.__gasingDebug.forceLaunch = (value = SWEET_CENTER) => {
    if (state !== "playing" || phase !== "launch") return false;
    doLaunch(clamp(Number(value), 0, 1));
    return true;
  };
  window.__gasingDebug.skipRoundEnd = () => {
    if (phase !== "roundEnd") return false;
    roundEndTimer = 2;
    advanceAfterRound();
    return true;
  };
  window.__gasingDebug.setAiSpin = (value) => {
    if (state !== "playing" || phase !== "battle") return false;
    ai.spin = clamp(Number(value), 0, 100);
    refreshHud(true);
    return true;
  };

  window.addEventListener("resize", resize);
  init();
})();
