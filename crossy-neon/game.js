(() => {
  "use strict";

  const { clamp, lerp, num, storeSet } = Arcade;

  const COLS = 9;
  const BEST_KEY = "classicGame.crossyNeon.bestScore";
  const HOP_TIME = 0.115;
  const QUEUE_WINDOW = 0.32;
  const CAUSES = {
    hit: { title: "TERTABRAK", status: "TERTABRAK" },
    drown: { title: "TENGGELAM", status: "TENGGELAM" },
    drift: { title: "TERBAWA ARUS", status: "HANYUT" }
  };
  const CAR_COLORS = ["#ff5c6c", "#5ee7ff", "#ffd166", "#b388ff", "#ff8b3d", "#4fffb0"];

  let shell;
  let ctx;
  let W = 900;
  let H = 700;
  let cell = 72;
  let originX = 0;
  let baseY = 560;
  let bgGrad = null;

  let state = "menu";
  let last = performance.now();
  let elapsed = 0;

  let rows = [];
  let player = { x: 4, y: 0, dispX: 4, dispY: 0, hop: null, dirX: 0, dirY: 1 };
  let queued = null;
  let queuedAt = 0;
  let camY = -0.9;
  let score = 0;
  let maxRow = 0;
  let bestScore = num(BEST_KEY, 0);
  let currentLog = null;
  let cause = null;
  let milestone = 0;
  let shake = 0;
  let deathFlash = 0;
  let deathAt = 0;
  let hintEl;

  shell = Arcade.createShell({
    game: "crossyNeon",
    brand: "CROSSY<span>NEON</span>",
    title: "CROSSY NEON",
    footer: "CROSSY NEON · SEBERANG / 29",
    accent: "#4fffb0",
    status: "SIAP",
    hint: "panah atau <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> melompat · usap layar atau ketuk untuk maju di HP · <kbd>P</kbd> pause",
    stats: [
      { key: "score", label: "SKOR", value: "0" },
      { key: "row", label: "LAJUR", value: "0", className: "accent-cyan" },
      { key: "best", label: "REKOR", value: String(bestScore), className: "accent-mint" }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  ctx = shell.canvas.getContext("2d");

  hintEl = document.createElement("div");
  hintEl.className = "cn-hint";
  hintEl.innerHTML = '<span class="cn-tip-desktop">PANAH / WASD · LOMPATI JALAN &amp; SUNGAI</span><span class="cn-tip-mobile">USAP ATAU KETUK UNTUK MAJU</span>';
  shell.ui.appendChild(hintEl);

  // ---------------------------------------------------------------------------
  // Dunia prosedural
  // ---------------------------------------------------------------------------

  function makeRow(index, type) {
    const row = { index, type, lane: null, props: [] };
    const difficulty = clamp(index / 70, 0, 1);

    if (type === "road") {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const speed = 1.15 + Math.random() * 1.15 + difficulty * 1.3;
      const long = Math.random() < 0.28 + difficulty * 0.3;
      const len = long ? 2 + (Math.random() < 0.45 ? 1 : 0) : 1;
      const gap = Math.max(2.5, 3.5 - difficulty * 0.7) + (len === 1 ? 0.35 : 0.15);
      const period = COLS + len + 2 * gap;
      const count = Math.max(1, Math.floor(period / (len + gap)));
      const spacing = period / count;
      const start = -len - gap + Math.random() * spacing * 0.5;
      const vehicles = [];
      for (let i = 0; i < count; i += 1) {
        vehicles.push({
          x: start + i * spacing + (Math.random() - 0.5) * (spacing - len - gap) * 0.5,
          len,
          color: CAR_COLORS[(index * 3 + i * 2) % CAR_COLORS.length]
        });
      }
      row.lane = { dir, speed, len, gap, period, vehicles };
    } else if (type === "river") {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const speed = 0.85 + Math.random() * 0.8 + difficulty * 0.75;
      const len = Math.random() < 0.42 ? 2 : 3;
      const gap = Math.max(1.75, 2.55 - difficulty * 0.45);
      const period = COLS + len + 2 * gap;
      const count = Math.max(1, Math.floor(period / (len + gap)));
      const spacing = period / count;
      const start = -len - gap + Math.random() * spacing * 0.5;
      const logs = [];
      for (let i = 0; i < count; i += 1) {
        logs.push({
          x: start + i * spacing + (Math.random() - 0.5) * (spacing - len - gap) * 0.4,
          len
        });
      }
      row.lane = { dir, speed, len, gap, period, logs };
    } else {
      const propCount = index === 0 ? 0 : Math.floor(Math.random() * 3);
      const used = new Set(index === 0 ? [4] : []);
      for (let i = 0; i < propCount; i += 1) {
        const col = Math.floor(Math.random() * COLS);
        if (used.has(col)) continue;
        used.add(col);
        row.props.push({ col, kind: Math.random() < 0.55 ? "tree" : "bush", tint: Math.random() });
      }
    }
    return row;
  }

  function ensureRows(upTo) {
    while (rows.length <= upTo) {
      const index = rows.length;
      let type;
      if (index === 0 || index % 5 === 0) {
        type = "grass";
      } else {
        const prev = rows[index - 1].type;
        const roll = Math.random();
        if (prev === "river") type = roll < 0.72 ? "road" : "grass";
        else if (prev === "road") type = roll < 0.48 ? "river" : roll < 0.88 ? "road" : "grass";
        else type = roll < 0.5 ? "road" : roll < 0.86 ? "river" : "grass";
      }
      rows.push(makeRow(index, type));
    }
  }

  function rowAt(y) {
    if (y < 0) return null;
    ensureRows(y);
    return rows[y];
  }

  function logUnder(cx, row) {
    if (!row || row.type !== "river") return null;
    const lane = row.lane;
    for (const log of lane.logs) {
      if (cx >= log.x && cx <= log.x + log.len) return log;
    }
    return null;
  }

  function updateLanes(dt) {
    ensureRows(player.y + 22);
    const minRow = Math.max(0, Math.floor(camY - 2));
    const maxRowDraw = Math.min(rows.length - 1, Math.ceil(camY + baseY / cell + 2));
    for (let r = minRow; r <= maxRowDraw; r += 1) {
      const row = rows[r];
      if (!row || !row.lane) continue;
      const lane = row.lane;
      const move = lane.dir * lane.speed * dt;
      const items = lane.vehicles || lane.logs;
      for (const item of items) {
        item.x += move;
        if (item.x >= COLS + lane.gap) item.x -= lane.period;
        else if (item.x < -lane.len - lane.gap) item.x += lane.period;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Pemain
  // ---------------------------------------------------------------------------

  function resetGame() {
    rows = [];
    queued = null;
    camY = -0.9;
    score = 0;
    maxRow = 0;
    milestone = 0;
    currentLog = null;
    cause = null;
    shake = 0;
    deathFlash = 0;
    player = { x: 4, y: 0, dispX: 4, dispY: 0, hop: null, dirX: 0, dirY: 1 };
    ensureRows(26);
    updateHud(true);
  }

  function newGame() {
    shell.audio.ensure();
    resetGame();
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("SEBERANG");
    shell.audio.sweep(380, 860, 0.28, "triangle", 0.03);
    shell.toast("SEBERANGI JALAN & SUNGAI", 1500);
    last = performance.now();
  }

  function queueHop(dx, dy) {
    if (state !== "playing") return;
    if (player.hop) {
      queued = { dx, dy };
      queuedAt = performance.now();
      return;
    }
    startHop(dx, dy);
  }

  function startHop(dx, dy) {
    const baseX = currentLog && !player.hop ? Math.round(player.x) : player.x;
    let tx = clamp(baseX + dx, 0, COLS - 1);
    let ty = clamp(player.y + dy, 0, 1e6);
    if (dx === 0 && dy === 0) return;
    if (tx === player.x && ty === player.y) return;
    if (currentLog && dx === 0) tx = clamp(Math.round(player.x), 0, COLS - 1);
    currentLog = null;
    player.dirX = dx;
    player.dirY = dy || player.dirY;
    player.hop = {
      fromX: player.dispX,
      fromY: player.dispY,
      toX: tx,
      toY: ty,
      t: 0
    };
    shell.audio.tone(360 + Math.min(6, player.y % 7) * 28, 0.045, "triangle", 0.014);
  }

  function landPlayer() {
    const to = { x: player.hop.toX, y: player.hop.toY };
    player.hop = null;
    player.x = to.x;
    player.y = to.y;
    player.dispX = to.x;
    player.dispY = to.y;
    const row = rowAt(player.y);
    if (row && row.type === "river") {
      const log = logUnder(player.x + 0.5, row);
      if (!log) {
        die("drown");
        return;
      }
      currentLog = log;
    } else {
      currentLog = null;
      if (row && row.type === "road") {
        hitVehicle(row);
        if (state !== "playing") return;
      }
    }
    if (player.y > maxRow) {
      maxRow = player.y;
      score = maxRow;
      updateHud(true);
      if (maxRow >= milestone + 5) {
        milestone = Math.floor(maxRow / 5) * 5;
        shell.audio.tone(520 + Math.min(5, Math.floor(maxRow / 10)) * 60, 0.07, "triangle", 0.02);
      }
    }
  }

  function hitVehicle(row) {
    const lane = row.lane;
    const px = player.x;
    for (const v of lane.vehicles) {
      if (px + 0.82 > v.x && px + 0.18 < v.x + v.len) {
        die("hit");
        return true;
      }
    }
    return false;
  }

  function die(reason) {
    if (state !== "playing") return;
    cause = reason;
    state = "over";
    deathFlash = 1;
    deathAt = performance.now();
    shake = 12;
    bestScore = Math.max(bestScore, score);
    storeSet(BEST_KEY, bestScore);
    updateHud(true);
    shell.setStatus(CAUSES[reason].status);
    shell.audio.noise(0.35, 0.05, 420);
    shell.audio.sweep(320, 70, 0.5, "sawtooth", 0.04);
    const bestNow = bestScore;
    shell.showOverlay({
      mode: "over",
      eyebrow: "GAME OVER",
      title: CAUSES[reason].title,
      text: `Skor ${score} lajur · rekor ${bestNow} lajur. Seberangi jalan dan tumpangi log di sungai untuk mencetak lajur baru.`,
      button: "MAIN LAGI",
      onClick: newGame
    });
  }

  function updatePlayer(dt) {
    if (player.hop) {
      const hop = player.hop;
      hop.t += dt / HOP_TIME;
      const t = clamp(hop.t, 0, 1);
      const ease = 1 - Math.pow(1 - t, 2);
      player.dispX = lerp(hop.fromX, hop.toX, ease);
      player.dispY = lerp(hop.fromY, hop.toY, ease);
      if (t >= 1) landPlayer();
    } else if (currentLog) {
      const row = rowAt(player.y);
      const lane = row && row.lane;
      if (lane) {
        player.x += lane.dir * lane.speed * dt;
        player.dispX = player.x;
        if (player.x < -0.75 || player.x > COLS - 0.25) {
          die("drift");
          return;
        }
        if (!logUnder(player.x + 0.5, row)) {
          currentLog = null;
          die("drown");
          return;
        }
      }
    }
    if (queued && performance.now() - queuedAt < QUEUE_WINDOW * 1000 && !player.hop) {
      const next = queued;
      queued = null;
      startHop(next.dx, next.dy);
    }
  }

  function checkHazards() {
    if (state !== "playing" || player.hop) return;
    const row = rowAt(player.y);
    if (!row) return;
    if (row.type === "road") hitVehicle(row);
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------

  function update(dt) {
    if (state === "playing") {
      updatePlayer(dt);
      if (state === "playing") {
        updateLanes(dt);
        checkHazards();
      }
      if (state === "playing") {
        const targetCam = Math.max(player.dispY - 4.4, -0.9);
        camY = lerp(camY, targetCam, 1 - Math.exp(-dt * 9));
      }
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 30);
    if (deathFlash > 0) deathFlash = Math.max(0, deathFlash - dt * 1.8);
  }

  // ---------------------------------------------------------------------------
  // HUD
  // ---------------------------------------------------------------------------

  function updateHud(force = false) {
    if (!force && state === "playing") return;
    shell.setStat("score", score);
    shell.setStat("row", player.y);
    shell.setStat("best", Math.max(bestScore, score));
  }

  function refreshHud() {
    shell.setStat("score", score);
    shell.setStat("row", player.y);
    shell.setStat("best", Math.max(bestScore, score));
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      cell = Math.max(28, Math.min((W - 20) / COLS, H / 12.2, 112));
      originX = Math.floor((W - cell * COLS) / 2);
      baseY = Math.round(H * 0.76);
      bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, "#03121a");
      bgGrad.addColorStop(0.55, "#04101a");
      bgGrad.addColorStop(1, "#020a0f");
    });
  }

  function rowScreenY(y) {
    return baseY - (y - camY) * cell;
  }

  function drawBackground() {
    ctx.fillStyle = bgGrad || "#03101a";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "rgba(94, 231, 255, .08)";
    for (let i = 0; i < 7; i += 1) {
      const bx = ((i * 173 + 40) % Math.max(1, W));
      const by = ((i * 97) % Math.max(1, H)) * 0.6;
      ctx.fillRect(bx, by, 2, 2);
    }
    ctx.restore();
  }

  function drawGrass(row, sy) {
    const parity = row.index % 2;
    for (let c = 0; c < COLS; c += 1) {
      const x = originX + c * cell;
      ctx.fillStyle = parity ? "#0a241f" : "#0c2b23";
      ctx.fillRect(x, sy, cell + 0.5, cell + 0.5);
      ctx.fillStyle = (c + row.index) % 2 ? "rgba(79, 255, 176, .045)" : "rgba(79, 255, 176, .02)";
      ctx.fillRect(x, sy, cell + 0.5, cell + 0.5);
    }
    ctx.fillStyle = "rgba(79, 255, 176, .16)";
    ctx.fillRect(originX, sy, cell * COLS, 1.5);
    for (const prop of row.props) {
      const cx = originX + (prop.col + 0.5) * cell;
      const cy = sy + cell * 0.5;
      ctx.save();
      ctx.translate(cx, cy);
      if (prop.kind === "tree") {
        const size = cell * 0.3;
        ctx.fillStyle = "rgba(4, 12, 12, .5)";
        ctx.beginPath();
        ctx.ellipse(0, size * 0.85, size * 0.7, size * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#123b2f";
        ctx.fillRect(-size * 0.12, -size * 0.1, size * 0.24, size * 0.9);
        ctx.fillStyle = prop.tint > 0.5 ? "#1b6a4d" : "#1a5a56";
        ctx.beginPath();
        ctx.arc(0, -size * 0.35, size * 0.62, 0, Math.PI * 2);
        ctx.arc(-size * 0.38, -size * 0.05, size * 0.42, 0, Math.PI * 2);
        ctx.arc(size * 0.38, -size * 0.05, size * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(79, 255, 176, .35)";
        ctx.beginPath();
        ctx.arc(-size * 0.22, -size * 0.55, size * 0.16, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const size = cell * 0.2;
        ctx.fillStyle = "#155040";
        ctx.beginPath();
        ctx.arc(-size * 0.5, 0, size * 0.7, 0, Math.PI * 2);
        ctx.arc(size * 0.5, 0, size * 0.7, 0, Math.PI * 2);
        ctx.arc(0, -size * 0.35, size * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 209, 102, .65)";
        ctx.beginPath();
        ctx.arc(size * 0.35, -size * 0.45, size * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawRoad(row, sy) {
    const lane = row.lane;
    for (let c = 0; c < COLS; c += 1) {
      const x = originX + c * cell;
      ctx.fillStyle = (c + row.index) % 2 ? "#0b1420" : "#0a121d";
      ctx.fillRect(x, sy, cell + 0.5, cell + 0.5);
    }
    ctx.save();
    ctx.strokeStyle = "rgba(94, 231, 255, .16)";
    ctx.lineWidth = 2;
    ctx.setLineDash([cell * 0.22, cell * 0.2]);
    ctx.beginPath();
    ctx.moveTo(originX, sy + cell * 0.5);
    ctx.lineTo(originX + cell * COLS, sy + cell * 0.5);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "rgba(94, 231, 255, .12)";
    ctx.fillRect(originX, sy, cell * COLS, 1);
    ctx.fillRect(originX, sy + cell - 1, cell * COLS, 1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(originX, sy, cell * COLS, cell);
    ctx.clip();
    for (const v of lane.vehicles) {
      renderVehicle(v, sy, lane.dir);
    }
    ctx.restore();
  }

  function renderVehicle(v, sy, dir) {
    const vx = originX + v.x * cell;
    const vy = sy + cell * 0.16;
    const vw = v.len * cell - cell * 0.12;
    const vh = cell * 0.68;
    if (vx + vw < originX - 2 || vx > originX + COLS * cell + 2) return;
    ctx.save();
    ctx.shadowColor = v.color;
    ctx.shadowBlur = cell * 0.22;
    ctx.fillStyle = v.color;
    roundRect(vx, vy, vw, vh, cell * 0.16);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(4, 10, 16, .62)";
    if (v.len === 1) {
      roundRect(vx + vw * 0.2, vy + vh * 0.16, vw * 0.6, vh * 0.4, cell * 0.08);
      ctx.fill();
    } else {
      roundRect(vx + vw * 0.12, vy + vh * 0.18, vw * 0.76, vh * 0.34, cell * 0.07);
      ctx.fill();
      ctx.fillStyle = "rgba(4, 10, 16, .28)";
      for (let i = 1; i < v.len; i += 1) {
        ctx.fillRect(vx + i * cell - cell * 0.06, vy + vh * 0.1, 2, vh * 0.8);
      }
    }
    ctx.fillStyle = "#fff7d6";
    const frontX = dir > 0 ? vx + vw - cell * 0.1 : vx + cell * 0.04;
    ctx.beginPath();
    ctx.arc(frontX, vy + vh * 0.72, cell * 0.065, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff5c6c";
    const backX = dir > 0 ? vx + cell * 0.04 : vx + vw - cell * 0.1;
    ctx.beginPath();
    ctx.arc(backX, vy + vh * 0.72, cell * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawRiver(row, sy) {
    const lane = row.lane;
    ctx.save();
    ctx.beginPath();
    ctx.rect(originX, sy, cell * COLS, cell);
    ctx.clip();
    const grad = ctx.createLinearGradient(0, sy, 0, sy + cell);
    grad.addColorStop(0, "#06203a");
    grad.addColorStop(1, "#04172c");
    ctx.fillStyle = grad;
    ctx.fillRect(originX, sy, cell * COLS, cell);
    ctx.strokeStyle = "rgba(94, 231, 255, .22)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i += 1) {
      const wy = sy + cell * (0.22 + i * 0.28);
      ctx.beginPath();
      for (let x = originX; x <= originX + cell * COLS; x += cell * 0.25) {
        const wave = Math.sin((x - originX) / (cell * 0.5) + elapsed * 2.2 + i * 1.7 + row.index) * cell * 0.035;
        if (x === originX) ctx.moveTo(x, wy + wave);
        else ctx.lineTo(x, wy + wave);
      }
      ctx.stroke();
    }
    for (const log of lane.logs) renderLog(log, sy);
    ctx.restore();
    ctx.fillStyle = "rgba(94, 231, 255, .18)";
    ctx.fillRect(originX, sy, cell * COLS, 2);
    ctx.fillRect(originX, sy + cell - 2, cell * COLS, 2);
  }

  function renderLog(log, sy) {
    const lx = originX + log.x * cell + cell * 0.05;
    const ly = sy + cell * 0.22;
    const lw = log.len * cell - cell * 0.1;
    const lh = cell * 0.56;
    if (lx + lw < originX - 4 || lx > originX + COLS * cell + 4) return;
    ctx.save();
    ctx.shadowColor = "rgba(255, 140, 66, .55)";
    ctx.shadowBlur = cell * 0.18;
    ctx.fillStyle = "#6b3a1c";
    roundRect(lx, ly, lw, lh, lh * 0.45);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ff8c42";
    ctx.lineWidth = Math.max(1.5, cell * 0.035);
    roundRect(lx, ly, lw, lh, lh * 0.45);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 209, 102, .35)";
    roundRect(lx + lw * 0.14, ly + lh * 0.2, lw * 0.72, lh * 0.14, lh * 0.07);
    ctx.fill();
    ctx.fillStyle = "#2b1609";
    ctx.beginPath();
    ctx.arc(lx + lw * 0.2, ly + lh * 0.5, lh * 0.12, 0, Math.PI * 2);
    ctx.fill();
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

  function drawPlayer() {
    const px = originX + (player.dispX + 0.5) * cell;
    const py = rowScreenY(player.dispY) + cell * 0.5;
    if (py < -cell || py > H + cell) return;
    let scaleX = 1;
    let scaleY = 1;
    let lift = 0;
    if (player.hop) {
      const t = clamp(player.hop.t, 0, 1);
      lift = Math.sin(t * Math.PI) * cell * 0.28;
      scaleY = 1 + Math.sin(t * Math.PI) * 0.1;
      scaleX = 1 - Math.sin(t * Math.PI) * 0.06;
    }
    ctx.save();
    ctx.translate(px, py - lift);
    ctx.fillStyle = "rgba(0, 0, 0, .35)";
    ctx.beginPath();
    ctx.ellipse(0, cell * 0.34 + lift * 0.5, cell * 0.26, cell * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(scaleX, scaleY);
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = cell * 0.32;
    ctx.fillStyle = "#ffd166";
    roundRect(-cell * 0.27, -cell * 0.3, cell * 0.54, cell * 0.58, cell * 0.2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#102028";
    ctx.beginPath();
    ctx.arc(-cell * 0.09, -cell * 0.06 + player.dirY * cell * 0.03, cell * 0.06, 0, Math.PI * 2);
    ctx.arc(cell * 0.09, -cell * 0.06 + player.dirY * cell * 0.03, cell * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5ee7ff";
    ctx.beginPath();
    ctx.arc(-cell * 0.09, -cell * 0.07, cell * 0.025, 0, Math.PI * 2);
    ctx.arc(cell * 0.09, -cell * 0.07, cell * 0.025, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff8c42";
    roundRect(-cell * 0.14, cell * 0.24, cell * 0.11, cell * 0.1, cell * 0.04);
    ctx.fill();
    roundRect(cell * 0.03, cell * 0.24, cell * 0.11, cell * 0.1, cell * 0.04);
    ctx.fill();
    ctx.restore();
  }

  function drawMarker() {
    ctx.save();
    ctx.font = `900 ${Math.max(9, Math.round(cell * 0.2))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(234, 252, 255, .28)";
    ctx.fillText("MULAI", originX + cell * COLS / 2, rowScreenY(0) + cell * 0.94);
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake > 0.2) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawBackground();

    const topRow = Math.max(0, Math.floor(camY - 1));
    const bottomRow = Math.min(rows.length - 1, Math.ceil(camY + baseY / cell + 1.5));
    // earth under row 0
    const groundY = rowScreenY(0) + cell;
    if (groundY < H) {
      const grad = ctx.createLinearGradient(0, groundY, 0, H);
      grad.addColorStop(0, "#0a1a17");
      grad.addColorStop(1, "#03090c");
      ctx.fillStyle = grad;
      ctx.fillRect(0, groundY, W, H - groundY);
    }

    for (let r = topRow; r <= bottomRow; r += 1) {
      const row = rows[r];
      if (!row) continue;
      const sy = rowScreenY(r);
      if (sy > H + 4 || sy + cell < -4) continue;
      if (row.type === "grass") drawGrass(row, sy);
      else if (row.type === "road") drawRoad(row, sy);
      else drawRiver(row, sy);
    }
    drawMarker();
    if (state !== "over" || deathAt === 0 || performance.now() - deathAt < 600) {
      if (state !== "over") drawPlayer();
    }
    ctx.restore();

    if (deathFlash > 0) {
      ctx.fillStyle = `rgba(255, 92, 108, ${deathFlash * 0.25})`;
      ctx.fillRect(0, 0, W, H);
    }
    // frame fade
    const fog = ctx.createLinearGradient(0, 0, 0, Math.min(120, H * 0.2));
    fog.addColorStop(0, "rgba(3, 16, 26, .85)");
    fog.addColorStop(1, "rgba(3, 16, 26, 0)");
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, W, Math.min(120, H * 0.2));
  }

  // ---------------------------------------------------------------------------
  // Alur game
  // ---------------------------------------------------------------------------

  function togglePause() {
    if (state === "paused") {
      state = "playing";
      shell.hideOverlay();
      shell.setStatus("SEBERANG");
      last = performance.now();
      return;
    }
    if (state !== "playing") return;
    state = "paused";
    shell.showOverlay({
      mode: "pause",
      eyebrow: "PAUSE",
      title: "PAUSE",
      text: `Skor ${score} lajur · rekor ${Math.max(bestScore, score)} lajur. Tekan P atau Escape untuk melanjutkan.`,
      button: "LANJUT",
      onClick: togglePause
    });
    shell.setStatus("PAUSE");
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  const KEY_DIRS = {
    ArrowUp: [0, 1], KeyW: [0, 1],
    ArrowDown: [0, -1], KeyS: [0, -1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0],
    ArrowRight: [1, 0], KeyD: [1, 0]
  };

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
    const dir = KEY_DIRS[event.code];
    if (!dir) return;
    event.preventDefault();
    if (state !== "playing") return;
    if (event.repeat) return;
    queueHop(dir[0], dir[1]);
  });

  // Swipe dan tap di canvas
  let swipeStart = null;
  shell.canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    swipeStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
    try {
      shell.canvas.setPointerCapture?.(event.pointerId);
    } catch { /* pointer sintetis atau sudah dilepas */ }
  });
  shell.canvas.addEventListener("pointerup", (event) => {
    if (!swipeStart || event.pointerId !== swipeStart.id) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = null;
    if (state !== "playing") return;
    if (Math.hypot(dx, dy) < 20) {
      queueHop(0, 1);
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) queueHop(dx > 0 ? 1 : -1, 0);
    else queueHop(0, dy > 0 ? -1 : 1);
  });
  shell.canvas.addEventListener("pointercancel", () => { swipeStart = null; });
  shell.canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  // ---------------------------------------------------------------------------
  // Loop
  // ---------------------------------------------------------------------------

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    elapsed += dt;
    update(dt);
    refreshHud();
    render();
    requestAnimationFrame(loop);
  }

  function init() {
    resetGame();
    state = "menu";
    resize();
    shell.showOverlay({
      mode: "start",
      eyebrow: "SEBERANG / 29",
      title: "CROSSY NEON",
      text: "Lompati jalan raya yang ramai dan tumpangi log di sungai. Setiap lajur yang berhasil dilewati menambah skor. Jangan tertabrak, tenggelam, atau terbawa arus.",
      button: "MULAI",
      onClick: newGame
    });
    shell.setStatus("SIAP");
    last = performance.now();
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);

  // ---------------------------------------------------------------------------
  // Debug
  // ---------------------------------------------------------------------------

  const snapshot = () => ({
    state,
    score,
    row: player.y,
    col: Math.round(player.x * 10) / 10,
    player: { x: Math.round(player.x * 100) / 100, y: player.y, hopping: Boolean(player.hop) },
    lanes: rows.length,
    bestScore,
    cause,
    riding: Boolean(currentLog)
  });

  const debug = () => snapshot();
  debug.advance = (steps = 1) => {
    if (state !== "playing") newGame();
    const n = Math.max(1, Number(steps) || 1);
    for (let i = 0; i < n; i += 1) {
      ensureRows(player.y + 3);
      const next = player.y + 1;
      const row = rowAt(next);
      let x = 4;
      if (row.type === "road" || row.type === "river") x = 4;
      player.y = next;
      player.x = x;
      player.dispX = x;
      player.dispY = next;
      player.hop = null;
      currentLog = null;
      if (row.type === "river") {
        // beri log tepat di bawah pemain agar aman
        const log = { x: -1.5, len: 6 };
        row.lane.logs = [log];
      }
    }
    maxRow = Math.max(maxRow, player.y);
    score = maxRow;
    camY = Math.max(player.y - 4.4, -0.9);
    updateHud(true);
    return snapshot();
  };
  debug.hit = () => {
    if (state === "playing") die("hit");
    return snapshot();
  };
  debug.drown = () => {
    if (state === "playing") die("drown");
    return snapshot();
  };
  debug.drift = () => {
    if (state === "playing") die("drift");
    return snapshot();
  };
  debug.restart = () => {
    newGame();
    return snapshot();
  };
  debug.rowsSample = (from = 0, count = 30) => {
    ensureRows(from + count);
    return rows.slice(from, from + count).map((row) => ({
      i: row.index,
      type: row.type,
      vehicles: row.lane && row.lane.vehicles ? row.lane.vehicles.length : 0,
      logs: row.lane && row.lane.logs ? row.lane.logs.length : 0,
      speed: row.lane ? Math.round(row.lane.speed * 100) / 100 : 0
    }));
  };
  for (const key of ["state", "score", "row", "lanes", "bestScore", "cause"]) {
    Object.defineProperty(debug, key, { get: () => snapshot()[key] });
  }
  window.__crossyDebug = debug;

  init();
})();
