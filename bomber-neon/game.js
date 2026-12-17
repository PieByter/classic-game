(() => {
  "use strict";

  const { clamp, randInt, num, storeSet } = Arcade;

  const COLS = 13;
  const ROWS = 11;
  const EMPTY = 0;
  const WALL = 1;
  const CRATE = 2;
  const FUSE = 2.2;
  const EXP_DUR = 0.46;
  const BASE_SPEED = 4.4;
  const SPEED_STEP = 0.5;
  const MAX_SPEED_LVL = 4;
  const SPAWN = { x: 1, y: 1 };
  const SAFE_CELLS = [
    [1, 1], [2, 1], [3, 1], [1, 2], [1, 3]
  ];
  const ENEMY_POOL = [
    [11, 9], [9, 9], [7, 9], [11, 7], [11, 5],
    [5, 9], [11, 1], [9, 1], [1, 9], [7, 7]
  ];
  const ENEMY_COLORS = ["#ff5c6c", "#b388ff", "#ff8c42", "#5ee7ff", "#4fffb0"];
  const BEST_SCORE_KEY = "classicGame.bomberNeon.bestScore";
  const BEST_LEVEL_KEY = "classicGame.bomberNeon.bestLevel";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let shell;
  let g;
  let W = 800;
  let H = 700;
  let tile = 48;
  let ox = 0;
  let oy = 0;
  let boardW = COLS * 48;
  let boardH = ROWS * 48;
  let touchLayout = false;

  let state = "menu";
  let last = performance.now();
  let elapsed = 0;

  let level = 1;
  let lives = 3;
  let score = 0;
  let bestScore = num(BEST_SCORE_KEY, 0);
  let bestLevel = num(BEST_LEVEL_KEY, 0);
  let grid = [];
  let hidden = new Map();
  let pickups = [];
  let bombs = [];
  let explosions = [];
  let enemies = [];
  let particles = [];
  let floats = [];
  let player = null;
  let levelClearTimer = 0;
  let shake = 0;
  let bombSeq = 0;
  let hudClock = 0;
  let toastFlags = { lowLife: false };

  const heldKeys = Object.create(null);
  const dirStack = [];
  let padDir = null;
  let bufferDir = null;
  let bufferTimer = 0;
  let dpadEl;
  let bomBtn;

  shell = Arcade.createShell({
    game: "bomberNeon",
    brand: "BOMBER<span>NEON</span>",
    title: "BOMBER NEON",
    footer: "BOMBER NEON · LABIRIN / 28",
    accent: "#ff5bd8",
    status: "SIAP",
    hint: "WASD / panah bergerak · <kbd>Space</kbd> pasang bom · <kbd>P</kbd> pause · <kbd>R</kbd> ulang",
    stats: [
      { key: "skor", label: "SKOR", value: "0" },
      { key: "nyawa", label: "NYAWA", value: "3", className: "accent-pink" },
      { key: "level", label: "LEVEL", value: "1", className: "accent-cyan" },
      { key: "rekor", label: "REKOR", value: String(bestScore), className: "accent-mint" }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  g = shell.canvas.getContext("2d");

  dpadEl = document.createElement("div");
  dpadEl.className = "bn-dpad";
  dpadEl.innerHTML = `
    <button type="button" class="up" data-dir="up" aria-label="Atas">▲</button>
    <button type="button" class="left" data-dir="left" aria-label="Kiri">◀</button>
    <button type="button" class="right" data-dir="right" aria-label="Kanan">▶</button>
    <button type="button" class="down" data-dir="down" aria-label="Bawah">▼</button>
  `;
  shell.ui.appendChild(dpadEl);

  bomBtn = document.createElement("button");
  bomBtn.type = "button";
  bomBtn.className = "bn-bom";
  bomBtn.textContent = "BOM";
  bomBtn.setAttribute("aria-label", "Pasang bom");
  shell.ui.appendChild(bomBtn);

  const hintEl = document.createElement("div");
  hintEl.className = "bn-hint";
  hintEl.textContent = "GERAK WASD / PANAH · SPASI = BOM";
  shell.ui.appendChild(hintEl);

  const DIRS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };

  function keyOf(x, y) { return `${x},${y}`; }
  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = randInt(0, i);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  function inBounds(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
  function isSafeCell(x, y) { return SAFE_CELLS.some(([sx, sy]) => sx === x && sy === y); }
  function playerSpeed() { return BASE_SPEED + player.speedLvl * SPEED_STEP; }

  // ---------------------------------------------------------------------------
  // Level
  // ---------------------------------------------------------------------------

  function buildGrid() {
    const next = [];
    for (let y = 0; y < ROWS; y += 1) {
      const row = [];
      for (let x = 0; x < COLS; x += 1) {
        const border = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
        const pillar = x % 2 === 0 && y % 2 === 0;
        row.push(border || pillar ? WALL : EMPTY);
      }
      next.push(row);
    }
    return next;
  }

  function freeNeighbors(x, y) {
    const out = [];
    for (const dir of Object.values(DIRS)) {
      const nx = x + dir.x;
      const ny = y + dir.y;
      if (!inBounds(nx, ny)) continue;
      if (nx === 0 || ny === 0 || nx === COLS - 1 || ny === ROWS - 1) continue;
      if (nx % 2 === 0 && ny % 2 === 0) continue;
      out.push({ x: nx, y: ny });
    }
    return out;
  }

  function setupLevel(nextLevel, options = {}) {
    level = nextLevel;
    grid = buildGrid();
    hidden = new Map();
    pickups = [];
    bombs = [];
    explosions = [];
    enemies = [];
    particles = [];
    floats = [];
    levelClearTimer = 0;
    shake = 0;
    toastFlags.lowLife = false;

    const enemyCount = Math.min(5, 2 + level);
    const spawnPool = shuffle(ENEMY_POOL.map(([x, y]) => ({ x, y })));
    const spawns = spawnPool.slice(0, enemyCount);
    const protectedCells = new Set(SAFE_CELLS.map(([x, y]) => keyOf(x, y)));
    for (const spawn of spawns) {
      protectedCells.add(keyOf(spawn.x, spawn.y));
      const neighbors = shuffle(freeNeighbors(spawn.x, spawn.y));
      for (let i = 0; i < Math.min(2, neighbors.length); i += 1) {
        protectedCells.add(keyOf(neighbors[i].x, neighbors[i].y));
      }
    }

    const free = [];
    for (let y = 1; y < ROWS - 1; y += 1) {
      for (let x = 1; x < COLS - 1; x += 1) {
        if (grid[y][x] !== EMPTY) continue;
        if (protectedCells.has(keyOf(x, y))) continue;
        free.push({ x, y });
      }
    }
    const crateRatio = Math.min(0.68, 0.5 + (level - 1) * 0.04);
    const crateCount = Math.round(free.length * crateRatio);
    const crateCells = shuffle(free.slice()).slice(0, crateCount);
    for (const cell of crateCells) grid[cell.y][cell.x] = CRATE;

    const powerCount = 3 + Math.min(3, level - 1);
    const types = ["fire", "bomb", "speed"];
    while (types.length < powerCount) types.push(["fire", "bomb", "speed"][randInt(0, 2)]);
    shuffle(types);
    const crates = crateCells.slice();
    shuffle(crates);
    for (let i = 0; i < Math.min(powerCount, crates.length); i += 1) {
      hidden.set(keyOf(crates[i].x, crates[i].y), types[i]);
    }

    enemies = spawns.map((spawn, index) => ({
      id: index + 1,
      x: spawn.x,
      y: spawn.y,
      fromX: spawn.x,
      fromY: spawn.y,
      toX: spawn.x,
      toY: spawn.y,
      fx: spawn.x,
      fy: spawn.y,
      moving: false,
      progress: 0,
      dir: { x: 0, y: 1 },
      speed: Math.min(3.2, 2.1 + (level - 1) * 0.22),
      color: ENEMY_COLORS[index % ENEMY_COLORS.length],
      alive: true,
      wobble: Math.random() * Math.PI * 2
    }));

    player = {
      x: SPAWN.x,
      y: SPAWN.y,
      fromX: SPAWN.x,
      fromY: SPAWN.y,
      toX: SPAWN.x,
      toY: SPAWN.y,
      moving: false,
      progress: 0,
      face: { x: 1, y: 0 },
      alive: true,
      invuln: 1.2,
      hitTimer: 0,
      fire: 2,
      maxBombs: 1,
      speedLvl: 0
    };

    if (options.record !== false) {
      if (level > bestLevel) {
        bestLevel = level;
        storeSet(BEST_LEVEL_KEY, bestLevel);
      }
    }
    updateHud(true);
    layoutBoard();
  }

  // ---------------------------------------------------------------------------
  // Alur permainan
  // ---------------------------------------------------------------------------

  function startGame() {
    shell.audio.ensure();
    score = 0;
    lives = 3;
    elapsed = 0;
    setupLevel(1);
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("SIAP TEMPUR");
    updateHud(true);
    last = performance.now();
    shell.toast("HANCURKAN PETI, KALAHKAN SEMUA MUSUH", 1800);
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("SIAP TEMPUR");
    last = performance.now();
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `Level ${level} · skor ${score} · nyawa ${lives}. Tekan P, Escape, atau tombol LANJUT untuk melanjutkan.`,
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

  function saveRecords() {
    if (score > bestScore) {
      bestScore = score;
      storeSet(BEST_SCORE_KEY, bestScore);
    }
    if (level > bestLevel) {
      bestLevel = level;
      storeSet(BEST_LEVEL_KEY, bestLevel);
    }
    updateHud(true);
  }

  function gameOver() {
    if (state === "over") return;
    state = "over";
    saveRecords();
    shell.setStatus("GAME OVER");
    shell.audio.sweep(360, 70, 0.6, "sawtooth", 0.045);
    shell.audio.noise(0.35, 0.04, 420);
    shell.showOverlay({
      mode: "over",
      eyebrow: "LABIRIN / 28",
      title: "SELESAI",
      text: `Skor ${score} · level ${level} · rekor ${bestScore} (level terbaik ${bestLevel}).\nLedakan terakhir menghabiskan nyawamu.`,
      button: "MAIN LAGI",
      onClick: startGame
    });
  }

  function updateHud() {
    shell.setStat("skor", score);
    shell.setStat("nyawa", lives, { urgent: lives <= 1 });
    shell.setStat("level", level);
    shell.setStat("rekor", Math.max(bestScore, score));
  }

  function addScore(points) {
    score += points;
    shell.setStat("skor", score);
    shell.setStat("rekor", Math.max(bestScore, score));
  }

  function floatText(x, y, text, color) {
    floats.push({
      x: (x + 0.5) * tile + ox,
      y: (y + 0.5) * tile + oy,
      text,
      color,
      life: 0.9,
      max: 0.9
    });
  }

  function burst(px, py, color, count = 10, power = 90) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = power * (0.35 + Math.random() * 0.9);
      particles.push({
        x: px,
        y: py,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - power * 0.35,
        size: 1.5 + Math.random() * 3,
        color,
        life: 0.35 + Math.random() * 0.45,
        max: 0.8
      });
    }
    if (particles.length > 260) particles.splice(0, particles.length - 260);
  }

  // ---------------------------------------------------------------------------
  // Gerakan pemain
  // ---------------------------------------------------------------------------

  function bombAt(x, y) {
    return bombs.find((bomb) => bomb.x === x && bomb.y === y) || null;
  }

  function canPlayerEnter(x, y) {
    if (!inBounds(x, y)) return false;
    if (grid[y][x] !== EMPTY) return false;
    const bomb = bombAt(x, y);
    if (bomb && !bomb.passThrough) return false;
    return true;
  }

  function candidateDirs() {
    const list = [];
    if (padDir) list.push(DIRS[padDir]);
    for (let i = dirStack.length - 1; i >= 0; i -= 1) {
      const name = dirStack[i];
      if (heldKeys[name]) list.push(DIRS[name]);
    }
    if (bufferTimer > 0 && bufferDir) list.push(DIRS[bufferDir]);
    return list.filter((dir, index) => dir && list.findIndex((d) => d && d.x === dir.x && d.y === dir.y) === index);
  }

  function currentCell() {
    return { x: Math.round(player.x), y: Math.round(player.y) };
  }

  function startPlayerMove(dir) {
    const cell = currentCell();
    player.fromX = cell.x;
    player.fromY = cell.y;
    player.toX = cell.x + dir.x;
    player.toY = cell.y + dir.y;
    player.progress = 0;
    player.moving = true;
    player.face = { x: dir.x, y: dir.y };
  }

  function respawnPlayer() {
    player.x = SPAWN.x;
    player.y = SPAWN.y;
    player.fromX = SPAWN.x;
    player.fromY = SPAWN.y;
    player.toX = SPAWN.x;
    player.toY = SPAWN.y;
    player.moving = false;
    player.progress = 0;
    player.alive = true;
    player.hitTimer = 0;
    player.invuln = 1.8;
    player.face = { x: 1, y: 0 };
    shell.setStatus("SIAP TEMPUR");
    burst((SPAWN.x + 0.5) * tile + ox, (SPAWN.y + 0.5) * tile + oy, "#5ee7ff", 14, 80);
  }

  function hitPlayer(force) {
    if (state !== "playing" || !player || !player.alive || player.hitTimer > 0) return;
    if (!force && player.invuln > 0) return;
    lives -= 1;
    updateHud(true);
    const px = (player.x + 0.5) * tile + ox;
    const py = (player.y + 0.5) * tile + oy;
    burst(px, py, "#ff5bd8", 24, 150);
    burst(px, py, "#ffd166", 10, 90);
    shake = reducedMotion ? 0 : 11;
    shell.audio.sweep(540, 90, 0.45, "sawtooth", 0.05);
    shell.audio.noise(0.3, 0.04, 620);
    for (const bomb of bombs) {
      burst((bomb.x + 0.5) * tile + ox, (bomb.y + 0.5) * tile + oy, "#ffd166", 4, 55);
    }
    bombs = [];
    player.moving = false;
    if (lives <= 0) {
      player.alive = false;
      player.hitTimer = 0;
      shell.toast("NYAWA HABIS", 1200);
      gameOver();
      return;
    }
    player.alive = false;
    player.hitTimer = 0.85;
    shell.setStatus("NYAWA BERKURANG");
    shell.toast(`NYAWA BERKURANG · SISA ${lives}`, 1400);
  }

  function collectPickups() {
    const cell = currentCell();
    for (let i = pickups.length - 1; i >= 0; i -= 1) {
      const pickup = pickups[i];
      if (pickup.x !== cell.x || pickup.y !== cell.y) continue;
      pickups.splice(i, 1);
      let label = "";
      let color = "#4fffb0";
      if (pickup.type === "fire") {
        color = "#ff8c42";
        if (player.fire < 6) {
          player.fire += 1;
          label = `API +1 · RADIUS ${player.fire}`;
        } else {
          label = "API SUDAH MAKS";
        }
      } else if (pickup.type === "bomb") {
        color = "#ff5bd8";
        if (player.maxBombs < 5) {
          player.maxBombs += 1;
          label = `BOM +1 · MAKS ${player.maxBombs}`;
        } else {
          label = "BOM SUDAH MAKS";
        }
      } else {
        color = "#5ee7ff";
        if (player.speedLvl < MAX_SPEED_LVL) {
          player.speedLvl += 1;
          label = "KECEPATAN +1";
        } else {
          label = "KECEPATAN MAKS";
        }
      }
      addScore(50);
      floatText(cell.x, cell.y, "+50", color);
      burst((cell.x + 0.5) * tile + ox, (cell.y + 0.5) * tile + oy, color, 12, 80);
      shell.audio.tone(760, 0.07, "triangle", 0.025);
      shell.audio.tone(1140, 0.09, "triangle", 0.02, 0.06);
      shell.toast(label, 1300);
    }
  }

  function updatePlayer(dt) {
    if (!player) return;
    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
    if (bufferTimer > 0) bufferTimer = Math.max(0, bufferTimer - dt);
    if (player.hitTimer > 0) {
      player.hitTimer -= dt;
      if (player.hitTimer <= 0) respawnPlayer();
      return;
    }
    if (!player.alive) return;

    const candidates = candidateDirs();
    if (player.moving) {
      const moveX = Math.sign(player.toX - player.fromX);
      const moveY = Math.sign(player.toY - player.fromY);
      const reverse = candidates.find((dir) => dir.x === -moveX && dir.y === -moveY);
      if (reverse) {
        const oldFromX = player.fromX;
        const oldFromY = player.fromY;
        player.fromX = player.toX;
        player.fromY = player.toY;
        player.toX = oldFromX;
        player.toY = oldFromY;
        player.progress = 1 - player.progress;
        player.face = { x: reverse.x, y: reverse.y };
      }
      player.progress += playerSpeed() * dt;
      if (player.progress >= 1) {
        player.x = player.toX;
        player.y = player.toY;
        player.fromX = player.toX;
        player.fromY = player.toY;
        player.progress = 0;
        player.moving = false;
        collectPickups();
        const next = candidates.find((dir) => canPlayerEnter(player.toX + dir.x, player.toY + dir.y));
        if (next && state === "playing") startPlayerMove(next);
      } else {
        player.x = player.fromX + (player.toX - player.fromX) * player.progress;
        player.y = player.fromY + (player.toY - player.fromY) * player.progress;
      }
    } else {
      const dir = candidates.find((candidate) => canPlayerEnter(currentCell().x + candidate.x, currentCell().y + candidate.y));
      if (dir) startPlayerMove(dir);
      else if (candidates.length) player.face = { x: candidates[0].x, y: candidates[0].y };
    }

    for (const bomb of bombs) {
      if (!bomb.passThrough) continue;
      const cell = currentCell();
      const onBomb = cell.x === bomb.x && cell.y === bomb.y;
      const leaving = player.moving && (
        (player.fromX === bomb.x && player.fromY === bomb.y) ||
        (player.toX === bomb.x && player.toY === bomb.y)
      );
      if (!onBomb && !leaving) bomb.passThrough = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Bom, ledakan, dan peti
  // ---------------------------------------------------------------------------

  function placeBomb() {
    if (state !== "playing" || !player || !player.alive || player.hitTimer > 0) return;
    if (levelClearTimer > 0) return;
    const cell = currentCell();
    if (bombAt(cell.x, cell.y)) return;
    if (bombs.length >= player.maxBombs) {
      shell.audio.tone(150, 0.05, "square", 0.015);
      return;
    }
    bombs.push({
      id: ++bombSeq,
      x: cell.x,
      y: cell.y,
      timer: FUSE,
      fire: player.fire,
      passThrough: true
    });
    shell.audio.tone(300, 0.06, "square", 0.02);
    shell.audio.tone(190, 0.09, "sine", 0.025, 0.05);
  }

  function removeBomb(bomb) {
    const index = bombs.indexOf(bomb);
    if (index >= 0) bombs.splice(index, 1);
  }

  function destroyCrate(x, y) {
    if (grid[y][x] !== CRATE) return;
    grid[y][x] = EMPTY;
    addScore(10);
    burst((x + 0.5) * tile + ox, (y + 0.5) * tile + oy, "#ffd166", 7, 65);
    const type = hidden.get(keyOf(x, y));
    if (type) {
      hidden.delete(keyOf(x, y));
      pickups.push({ x, y, type, age: 0 });
    }
  }

  function explodeCell(originX, originY, fire) {
    const cells = [{ x: originX, y: originY }];
    const chain = [];
    for (const dir of Object.values(DIRS)) {
      for (let radius = 1; radius <= fire; radius += 1) {
        const x = originX + dir.x * radius;
        const y = originY + dir.y * radius;
        if (!inBounds(x, y)) break;
        if (grid[y][x] === WALL) break;
        cells.push({ x, y });
        if (grid[y][x] === CRATE) {
          destroyCrate(x, y);
          break;
        }
        const other = bombAt(x, y);
        if (other) {
          chain.push(other);
          break;
        }
      }
    }
    explosions.push({ cells, timer: EXP_DUR, max: EXP_DUR });
    return chain;
  }

  function detonateBombs(list) {
    const queue = [];
    for (const bomb of list) {
      removeBomb(bomb);
      queue.push(bomb);
    }
    let guard = 0;
    while (queue.length && guard < 80) {
      guard += 1;
      const bomb = queue.shift();
      const chain = explodeCell(bomb.x, bomb.y, bomb.fire);
      for (const other of chain) {
        removeBomb(other);
        queue.push(other);
      }
    }
    shake = reducedMotion ? 0 : Math.max(shake, 6);
    shell.audio.noise(0.24, 0.045, 520);
    shell.audio.sweep(220, 55, 0.32, "sawtooth", 0.035);
    applyHazardDamage();
  }

  function updateBombs(dt) {
    const due = [];
    for (const bomb of bombs) {
      bomb.timer -= dt;
      if (bomb.timer <= 0) due.push(bomb);
    }
    if (due.length) detonateBombs(due);
  }

  function killEnemy(enemy) {
    if (!enemy.alive) return;
    enemy.alive = false;
    addScore(200);
    floatText(enemy.fx, enemy.fy, "+200", "#4fffb0");
    burst((enemy.fx + 0.5) * tile + ox, (enemy.fy + 0.5) * tile + oy, enemy.color, 16, 120);
    shell.audio.tone(520, 0.07, "square", 0.025);
    shell.audio.tone(880, 0.12, "triangle", 0.025, 0.06);
    checkLevelClear();
  }

  function applyHazardDamage() {
    if (state !== "playing") return;
    const flame = new Set();
    for (const explosion of explosions) {
      for (const cell of explosion.cells) flame.add(keyOf(cell.x, cell.y));
    }
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      const cells = [{ x: Math.round(enemy.fx), y: Math.round(enemy.fy) }];
      if (enemy.moving) cells.push({ x: enemy.toX, y: enemy.toY });
      if (cells.some((cell) => flame.has(keyOf(cell.x, cell.y)))) killEnemy(enemy);
    }
    if (!player || !player.alive || player.hitTimer > 0 || player.invuln > 0) return;
    const cells = [{ x: Math.round(player.x), y: Math.round(player.y) }];
    if (player.moving) {
      cells.push({ x: player.fromX, y: player.fromY });
      cells.push({ x: player.toX, y: player.toY });
    }
    if (cells.some((cell) => flame.has(keyOf(cell.x, cell.y)))) hitPlayer(false);
  }

  function updateExplosions(dt) {
    for (let i = explosions.length - 1; i >= 0; i -= 1) {
      explosions[i].timer -= dt;
      if (explosions[i].timer <= 0) explosions.splice(i, 1);
    }
  }

  // ---------------------------------------------------------------------------
  // Musuh
  // ---------------------------------------------------------------------------

  function canEnemyEnter(x, y) {
    if (!inBounds(x, y)) return false;
    if (grid[y][x] !== EMPTY) return false;
    if (bombAt(x, y)) return false;
    return true;
  }

  function chooseEnemyMove(enemy) {
    const options = [];
    for (const dir of Object.values(DIRS)) {
      if (canEnemyEnter(enemy.x + dir.x, enemy.y + dir.y)) options.push(dir);
    }
    if (!options.length) return;
    const nonReverse = options.filter((dir) => !(dir.x === -enemy.dir.x && dir.y === -enemy.dir.y));
    const choices = nonReverse.length ? nonReverse : options;
    let chosen;
    const chaseChance = Math.min(0.55, 0.2 + level * 0.05);
    if (Math.random() < chaseChance && player && player.alive) {
      const target = currentCell();
      let best = choices[0];
      let bestDist = Infinity;
      for (const dir of choices) {
        const dist = Math.abs(enemy.x + dir.x - target.x) + Math.abs(enemy.y + dir.y - target.y);
        if (dist < bestDist) {
          bestDist = dist;
          best = dir;
        }
      }
      chosen = best;
    } else if (Math.random() < 0.4) {
      const straight = choices.find((dir) => dir.x === enemy.dir.x && dir.y === enemy.dir.y);
      chosen = straight || choices[randInt(0, choices.length - 1)];
    } else {
      chosen = choices[randInt(0, choices.length - 1)];
    }
    enemy.dir = chosen;
    enemy.fromX = enemy.x;
    enemy.fromY = enemy.y;
    enemy.toX = enemy.x + chosen.x;
    enemy.toY = enemy.y + chosen.y;
    enemy.progress = 0;
    enemy.moving = true;
  }

  function updateEnemies(dt) {
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      if (!enemy.moving) {
        chooseEnemyMove(enemy);
        continue;
      }
      enemy.progress += enemy.speed * dt;
      if (enemy.progress >= 1) {
        enemy.x = enemy.toX;
        enemy.y = enemy.toY;
        enemy.fromX = enemy.x;
        enemy.fromY = enemy.y;
        enemy.fx = enemy.x;
        enemy.fy = enemy.y;
        enemy.progress = 0;
        enemy.moving = false;
        chooseEnemyMove(enemy);
      } else {
        enemy.fx = enemy.fromX + (enemy.toX - enemy.fromX) * enemy.progress;
        enemy.fy = enemy.fromY + (enemy.toY - enemy.fromY) * enemy.progress;
      }
    }
  }

  function checkContact() {
    if (!player || !player.alive || player.hitTimer > 0 || player.invuln > 0) return;
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      if (Math.hypot(player.x - enemy.fx, player.y - enemy.fy) < 0.62) {
        hitPlayer(false);
        return;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Level selesai
  // ---------------------------------------------------------------------------

  function checkLevelClear() {
    if (state !== "playing" || levelClearTimer > 0) return;
    if (enemies.length && enemies.every((enemy) => !enemy.alive)) beginLevelClear();
  }

  function beginLevelClear() {
    if (state !== "playing" || levelClearTimer > 0) return;
    levelClearTimer = 1.5;
    const bonus = 300 + level * 100;
    addScore(bonus);
    updateHud(true);
    bombs = [];
    shell.setStatus("LEVEL SELESAI");
    shell.toast(`LEVEL ${level} SELESAI · BONUS ${bonus}`, 1600);
    shell.audio.tone(523, 0.1, "triangle", 0.03);
    shell.audio.tone(659, 0.1, "triangle", 0.03, 0.09);
    shell.audio.tone(784, 0.12, "triangle", 0.03, 0.18);
    shell.audio.tone(1046, 0.16, "sine", 0.025, 0.27);
  }

  function advanceLevel() {
    const next = level + 1;
    setupLevel(next);
    state = "playing";
    shell.setStatus("SIAP TEMPUR");
    shell.toast(`LEVEL ${next} · ${Math.min(5, 2 + next)} MUSUH`, 1600);
    last = performance.now();
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const particle = particles[i];
      particle.life -= dt;
      if (particle.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 220 * dt;
      particle.vx *= 0.985;
    }
  }

  function updateFloats(dt) {
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      floats[i].life -= dt;
      floats[i].y -= 22 * dt;
      if (floats[i].life <= 0) floats.splice(i, 1);
    }
  }

  function update(dt) {
    if (state !== "playing") return;
    elapsed += dt;
    if (shake > 0) shake = Math.max(0, shake - dt * 30);

    if (levelClearTimer > 0) {
      levelClearTimer -= dt;
      updateExplosions(dt);
      updateParticles(dt);
      updateFloats(dt);
      if (levelClearTimer <= 0) advanceLevel();
      return;
    }

    updatePlayer(dt);
    if (state !== "playing") return;
    updateBombs(dt);
    if (state !== "playing") return;
    updateEnemies(dt);
    applyHazardDamage();
    if (state !== "playing") return;
    checkContact();
    updateExplosions(dt);
    updateParticles(dt);
    updateFloats(dt);
    for (const pickup of pickups) pickup.age += dt;
    checkLevelClear();

    hudClock += dt;
    if (hudClock > 0.2) {
      hudClock = 0;
      updateHud(false);
      if (lives === 1 && !toastFlags.lowLife) {
        toastFlags.lowLife = true;
        shell.toast("NYAWA TINGGAL SATU · HATI-HATI", 1400);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Layout dan render
  // ---------------------------------------------------------------------------

  function layoutBoard() {
    touchLayout = window.matchMedia("(pointer: coarse), (max-width: 760px)").matches;
    const reserve = touchLayout ? Math.min(190, H * 0.36) : 0;
    const availH = Math.max(120, H - reserve - 20);
    const maxTileW = (W - 20) / COLS;
    tile = Math.max(14, Math.floor(Math.min(maxTileW, availH / ROWS)));
    boardW = tile * COLS;
    boardH = tile * ROWS;
    ox = Math.round((W - boardW) / 2);
    oy = Math.round(10 + (availH - boardH) / 2);
  }

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      layoutBoard();
    });
  }

  function roundRect(x, y, w, h, radius) {
    const r = Math.min(radius, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function drawBackdrop() {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#05060f");
    bg.addColorStop(0.55, "#0a0718");
    bg.addColorStop(1, "#05060d");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    const glowA = g.createRadialGradient(W * 0.2, H * 0.16, 0, W * 0.2, H * 0.16, Math.max(W, H) * 0.55);
    glowA.addColorStop(0, "rgba(255, 91, 216, .09)");
    glowA.addColorStop(1, "rgba(255, 91, 216, 0)");
    g.fillStyle = glowA;
    g.fillRect(0, 0, W, H);

    const glowB = g.createRadialGradient(W * 0.82, H * 0.86, 0, W * 0.82, H * 0.86, Math.max(W, H) * 0.5);
    glowB.addColorStop(0, "rgba(94, 231, 255, .06)");
    glowB.addColorStop(1, "rgba(94, 231, 255, 0)");
    g.fillStyle = glowB;
    g.fillRect(0, 0, W, H);

    g.fillStyle = "rgba(255, 255, 255, .16)";
    for (let i = 0; i < 34; i += 1) {
      const x = ((i * 149) % 997) / 997 * W;
      const y = ((i * 277) % 631) / 631 * H;
      const twinkle = 0.25 + (Math.sin(elapsed * 1.3 + i * 1.7) + 1) * 0.25;
      g.globalAlpha = twinkle * 0.5;
      g.fillRect(x, y, 1.4, 1.4);
    }
    g.globalAlpha = 1;
  }

  function drawBoardPanel() {
    const pad = Math.max(4, tile * 0.2);
    g.save();
    g.shadowColor = "rgba(255, 91, 216, .35)";
    g.shadowBlur = Math.min(34, tile * 0.8);
    roundRect(ox - pad, oy - pad, boardW + pad * 2, boardH + pad * 2, Math.min(24, tile * 0.5));
    const panel = g.createLinearGradient(0, oy - pad, 0, oy + boardH + pad);
    panel.addColorStop(0, "#0b0e1e");
    panel.addColorStop(1, "#060811");
    g.fillStyle = panel;
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = "rgba(255, 91, 216, .42)";
    g.lineWidth = 1.5;
    g.stroke();
    g.restore();
  }

  function drawFloor(x, y) {
    const px = ox + x * tile;
    const py = oy + y * tile;
    g.fillStyle = (x + y) % 2 === 0 ? "rgba(13, 19, 37, .72)" : "rgba(10, 15, 31, .72)";
    g.fillRect(px, py, tile, tile);
    g.strokeStyle = "rgba(94, 231, 255, .05)";
    g.lineWidth = 1;
    g.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
    g.fillStyle = "rgba(94, 231, 255, .07)";
    g.fillRect(px + tile * 0.48, py + tile * 0.48, 1.4, 1.4);
  }

  function drawWall(x, y) {
    const px = ox + x * tile;
    const py = oy + y * tile;
    const inset = Math.max(1, tile * 0.05);
    const size = tile - inset * 2;
    const radius = Math.max(2, tile * 0.18);
    roundRect(px + inset, py + inset, size, size, radius);
    const grad = g.createLinearGradient(0, py, 0, py + tile);
    grad.addColorStop(0, "#1d2747");
    grad.addColorStop(0.5, "#131b33");
    grad.addColorStop(1, "#0a1021");
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = "rgba(255, 91, 216, .46)";
    g.lineWidth = Math.max(1, tile * 0.028);
    g.stroke();
    g.strokeStyle = "rgba(255, 255, 255, .1)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(px + inset + size * 0.2, py + inset + size * 0.18);
    g.lineTo(px + inset + size * 0.8, py + inset + size * 0.18);
    g.stroke();
    g.strokeStyle = "rgba(94, 231, 255, .13)";
    g.strokeRect(px + inset + size * 0.2, py + inset + size * 0.24, size * 0.6, size * 0.5);
  }

  function drawCrate(x, y) {
    const px = ox + x * tile;
    const py = oy + y * tile;
    const inset = Math.max(1.5, tile * 0.12);
    const size = tile - inset * 2;
    roundRect(px + inset, py + inset, size, size, Math.max(2, tile * 0.16));
    const grad = g.createLinearGradient(0, py, 0, py + tile);
    grad.addColorStop(0, "#3d2457");
    grad.addColorStop(1, "#1d1233");
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = "rgba(255, 209, 102, .8)";
    g.lineWidth = Math.max(1, tile * 0.03);
    g.stroke();

    g.strokeStyle = "rgba(255, 209, 102, .4)";
    g.lineWidth = Math.max(1, tile * 0.022);
    g.beginPath();
    g.moveTo(px + inset + size * 0.16, py + inset + size * 0.16);
    g.lineTo(px + inset + size * 0.84, py + inset + size * 0.84);
    g.moveTo(px + inset + size * 0.84, py + inset + size * 0.16);
    g.lineTo(px + inset + size * 0.16, py + inset + size * 0.84);
    g.stroke();

    g.fillStyle = "rgba(255, 233, 170, .8)";
    const dot = Math.max(1, tile * 0.035);
    for (const [dx, dy] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) {
      g.fillRect(px + inset + size * dx - dot, py + inset + size * dy - dot, dot * 2, dot * 2);
    }
  }

  function drawPickup(pickup) {
    const cx = ox + (pickup.x + 0.5) * tile;
    const cy = oy + (pickup.y + 0.5) * tile + Math.sin(elapsed * 4 + pickup.x * 1.3 + pickup.y) * tile * 0.05;
    const color = pickup.type === "fire" ? "#ff8c42" : pickup.type === "bomb" ? "#ff5bd8" : "#5ee7ff";
    const pulse = 1 + Math.sin(elapsed * 5 + pickup.x) * 0.06;
    const radius = tile * 0.28 * pulse;

    g.fillStyle = color;
    g.globalAlpha = 0.12;
    g.beginPath();
    g.arc(cx, cy, tile * 0.58, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;

    g.beginPath();
    g.arc(cx, cy, radius, 0, Math.PI * 2);
    g.fillStyle = "rgba(6, 10, 20, .88)";
    g.fill();
    g.strokeStyle = color;
    g.lineWidth = Math.max(1, tile * 0.035);
    g.stroke();

    g.save();
    g.translate(cx, cy);
    if (pickup.type === "fire") {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, -radius * 0.62);
      g.quadraticCurveTo(radius * 0.6, -radius * 0.05, radius * 0.32, radius * 0.42);
      g.quadraticCurveTo(0, radius * 0.72, -radius * 0.32, radius * 0.42);
      g.quadraticCurveTo(-radius * 0.6, -radius * 0.05, 0, -radius * 0.62);
      g.fill();
      g.fillStyle = "#ffe9b0";
      g.beginPath();
      g.arc(0, radius * 0.18, radius * 0.24, 0, Math.PI * 2);
      g.fill();
    } else if (pickup.type === "bomb") {
      g.fillStyle = "#2a1030";
      g.strokeStyle = color;
      g.lineWidth = Math.max(1, tile * 0.03);
      g.beginPath();
      g.arc(0, radius * 0.12, radius * 0.42, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.strokeStyle = "#ffd166";
      g.beginPath();
      g.moveTo(radius * 0.18, -radius * 0.28);
      g.quadraticCurveTo(radius * 0.4, -radius * 0.62, radius * 0.55, -radius * 0.5);
      g.stroke();
      g.fillStyle = "#ffd166";
      g.beginPath();
      g.arc(radius * 0.58, -radius * 0.5, radius * 0.1, 0, Math.PI * 2);
      g.fill();
    } else {
      g.strokeStyle = color;
      g.lineWidth = Math.max(1.5, tile * 0.055);
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(-radius * 0.42, -radius * 0.34);
      g.lineTo(-radius * 0.02, 0);
      g.lineTo(-radius * 0.42, radius * 0.34);
      g.moveTo(radius * 0.08, -radius * 0.34);
      g.lineTo(radius * 0.48, 0);
      g.lineTo(radius * 0.08, radius * 0.34);
      g.stroke();
    }
    g.restore();

    g.fillStyle = "#eafcff";
    g.font = `900 ${Math.max(7, Math.round(tile * 0.24))}px ui-sans-serif, system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("+", cx + radius * 0.72, cy - radius * 0.72);
  }

  function drawBomb(bomb) {
    const cx = ox + (bomb.x + 0.5) * tile;
    const cy = oy + (bomb.y + 0.5) * tile;
    const fuseRatio = clamp(bomb.timer / FUSE, 0, 1);
    const pulseRate = 7 + (1 - fuseRatio) * 16;
    const pulse = 1 + Math.sin(elapsed * pulseRate + bomb.id) * 0.06;
    const radius = tile * 0.3 * pulse;
    const hot = fuseRatio < 0.28;

    g.globalAlpha = bomb.passThrough ? 0.82 : 1;
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, tile * 0.62);
    glow.addColorStop(0, hot ? "rgba(255, 240, 180, .34)" : "rgba(255, 91, 216, .22)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = glow;
    g.beginPath();
    g.arc(cx, cy, tile * 0.62, 0, Math.PI * 2);
    g.fill();

    const body = g.createRadialGradient(cx - radius * 0.35, cy - radius * 0.4, radius * 0.1, cx, cy, radius);
    body.addColorStop(0, hot ? "#6a3a56" : "#4a1d44");
    body.addColorStop(0.6, "#25102a");
    body.addColorStop(1, "#0c050f");
    g.fillStyle = body;
    g.beginPath();
    g.arc(cx, cy, radius, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = hot ? "#fff3c4" : "#ff5bd8";
    g.lineWidth = Math.max(1, tile * 0.035);
    g.stroke();

    g.strokeStyle = "rgba(255, 255, 255, .55)";
    g.lineWidth = Math.max(1, tile * 0.025);
    g.beginPath();
    g.arc(cx, cy, radius * 0.72, Math.PI * 1.05, Math.PI * 1.45);
    g.stroke();

    g.strokeStyle = "#ffd166";
    g.lineWidth = Math.max(1, tile * 0.03);
    g.beginPath();
    g.moveTo(cx + radius * 0.3, cy - radius * 0.72);
    g.quadraticCurveTo(cx + radius * 0.62, cy - radius * 1.12, cx + radius * 0.82, cy - radius * 0.95);
    g.stroke();
    g.fillStyle = "#fff3c4";
    g.beginPath();
    g.arc(cx + radius * 0.86, cy - radius * 0.94, Math.max(1.4, tile * 0.05), 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = "rgba(255, 91, 216, .55)";
    g.lineWidth = Math.max(1, tile * 0.025);
    g.beginPath();
    g.arc(cx, cy, tile * 0.42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fuseRatio);
    g.stroke();
    g.globalAlpha = 1;
  }

  function drawFlames() {
    for (const explosion of explosions) {
      const alpha = clamp((explosion.timer / explosion.max) * 1.5, 0, 1);
      for (const cell of explosion.cells) {
        const px = ox + cell.x * tile;
        const py = oy + cell.y * tile;
        const wobble = Math.sin(elapsed * 24 + cell.x * 2 + cell.y * 3) * tile * 0.02;
        g.globalAlpha = alpha * 0.5;
        g.fillStyle = "#ff5bd8";
        roundRect(px + tile * 0.02, py + tile * 0.02, tile * 0.96, tile * 0.96, tile * 0.3);
        g.fill();
        g.globalAlpha = alpha * 0.8;
        g.fillStyle = "#ff8c42";
        roundRect(px + tile * 0.14 - wobble, py + tile * 0.14, tile * 0.72, tile * 0.72, tile * 0.24);
        g.fill();
        g.globalAlpha = alpha * 0.95;
        g.fillStyle = "#fff3c4";
        roundRect(px + tile * 0.3 + wobble, py + tile * 0.3, tile * 0.4, tile * 0.4, tile * 0.16);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  function drawEnemy(enemy) {
    if (!enemy.alive) return;
    const cx = ox + (enemy.fx + 0.5) * tile;
    const cy = oy + (enemy.fy + 0.5) * tile;
    const wobble = Math.sin(elapsed * 7 + enemy.wobble) * tile * 0.04;
    const radius = tile * 0.29;

    g.save();
    g.translate(cx, cy + wobble);
    g.shadowColor = enemy.color;
    g.shadowBlur = tile * 0.35;

    g.fillStyle = "rgba(8, 5, 16, .92)";
    g.strokeStyle = enemy.color;
    g.lineWidth = Math.max(1.5, tile * 0.04);
    g.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const angle = Math.PI / 6 + (Math.PI * 2 * i) / 6;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.stroke();
    g.shadowBlur = 0;

    g.fillStyle = enemy.color;
    for (const sign of [-1, 1]) {
      g.beginPath();
      g.moveTo(sign * radius * 0.5, -radius * 0.7);
      g.lineTo(sign * radius * 0.8, -radius * 1.15);
      g.lineTo(sign * radius * 0.22, -radius * 0.92);
      g.closePath();
      g.fill();
    }

    const lookX = player && player.alive ? clamp(player.x - enemy.fx, -1, 1) * tile * 0.03 : 0;
    const lookY = player && player.alive ? clamp(player.y - enemy.fy, -1, 1) * tile * 0.02 : 0;
    for (const sign of [-1, 1]) {
      g.fillStyle = "#f4fbff";
      g.beginPath();
      g.ellipse(sign * radius * 0.34 + lookX, -radius * 0.05 + lookY, radius * 0.22, radius * 0.3, sign * 0.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#160a1e";
      g.beginPath();
      g.arc(sign * radius * 0.34 + lookX * 1.6, -radius * 0.02 + lookY * 1.6, radius * 0.1, 0, Math.PI * 2);
      g.fill();
    }

    g.strokeStyle = "rgba(255, 255, 255, .22)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-radius * 0.5, radius * 0.55);
    g.lineTo(-radius * 0.2, radius * 0.78);
    g.moveTo(radius * 0.5, radius * 0.55);
    g.lineTo(radius * 0.2, radius * 0.78);
    g.stroke();
    g.restore();
  }

  function drawPlayer() {
    if (!player || !player.alive) return;
    const cx = ox + (player.x + 0.5) * tile;
    const cy = oy + (player.y + 0.5) * tile;
    const bob = player.moving ? Math.sin(player.progress * Math.PI) * tile * 0.07 : Math.sin(elapsed * 3) * tile * 0.015;
    const blink = player.invuln > 0 ? 0.5 + 0.5 * Math.abs(Math.sin(elapsed * 14)) : 1;
    const size = tile * 0.62;

    g.save();
    g.globalAlpha = blink;

    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, tile * 0.62);
    glow.addColorStop(0, "rgba(94, 231, 255, .3)");
    glow.addColorStop(1, "rgba(94, 231, 255, 0)");
    g.fillStyle = glow;
    g.beginPath();
    g.arc(cx, cy, tile * 0.62, 0, Math.PI * 2);
    g.fill();

    g.translate(cx, cy - bob);
    g.shadowColor = "#5ee7ff";
    g.shadowBlur = tile * 0.4;

    g.fillStyle = "#0a1524";
    for (const sign of [-1, 1]) {
      roundRect(sign * size * 0.26 - size * 0.11, size * 0.38, size * 0.22, size * 0.2, size * 0.08);
      g.fill();
    }

    roundRect(-size / 2, -size / 2, size, size, size * 0.28);
    const body = g.createLinearGradient(0, -size / 2, 0, size / 2);
    body.addColorStop(0, "#c9fbff");
    body.addColorStop(0.45, "#5ee7ff");
    body.addColorStop(1, "#1b9cc9");
    g.fillStyle = body;
    g.fill();
    g.strokeStyle = "rgba(234, 252, 255, .9)";
    g.lineWidth = Math.max(1, tile * 0.03);
    g.stroke();
    g.shadowBlur = 0;

    const faceX = player.face.x * size * 0.08;
    const faceY = player.face.y * size * 0.07;
    roundRect(-size * 0.31 + faceX, -size * 0.27 + faceY, size * 0.62, size * 0.34, size * 0.13);
    g.fillStyle = "#07111d";
    g.fill();
    g.fillStyle = "#dffcff";
    for (const sign of [-1, 1]) {
      g.beginPath();
      g.arc(faceX + sign * size * 0.13, faceY - size * 0.09, Math.max(1.2, size * 0.065), 0, Math.PI * 2);
      g.fill();
    }

    g.strokeStyle = "#ff5bd8";
    g.lineWidth = Math.max(1, tile * 0.035);
    g.beginPath();
    g.moveTo(0, -size / 2);
    g.lineTo(0, -size / 2 - size * 0.18);
    g.stroke();
    g.fillStyle = "#ff5bd8";
    g.beginPath();
    g.arc(0, -size / 2 - size * 0.22, Math.max(1.5, size * 0.07), 0, Math.PI * 2);
    g.fill();

    if (player.invuln > 0) {
      g.strokeStyle = "rgba(94, 231, 255, .7)";
      g.lineWidth = Math.max(1, tile * 0.03);
      g.setLineDash([tile * 0.14, tile * 0.1]);
      g.lineDashOffset = -elapsed * tile * 0.9;
      g.beginPath();
      g.arc(0, 0, tile * 0.46, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }
    g.restore();
    g.globalAlpha = 1;
  }

  function drawParticles() {
    for (const particle of particles) {
      const alpha = clamp(particle.life / particle.max, 0, 1);
      g.globalAlpha = alpha;
      g.fillStyle = particle.color;
      g.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    }
    g.globalAlpha = 1;
  }

  function drawFloats() {
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `900 ${Math.max(10, Math.round(tile * 0.28))}px ui-sans-serif, system-ui, sans-serif`;
    for (const float of floats) {
      g.globalAlpha = clamp(float.life / float.max, 0, 1);
      g.fillStyle = float.color;
      g.shadowColor = float.color;
      g.shadowBlur = 10;
      g.fillText(float.text, float.x, float.y);
    }
    g.shadowBlur = 0;
    g.globalAlpha = 1;
  }

  function drawLevelBanner() {
    if (levelClearTimer <= 0) return;
    const alpha = clamp(Math.min(levelClearTimer, 1.5 - levelClearTimer) / 0.2, 0, 1);
    const cx = ox + boardW / 2;
    const cy = oy + boardH / 2;
    g.globalAlpha = alpha;
    g.fillStyle = "rgba(5, 7, 16, .72)";
    roundRect(cx - boardW * 0.36, cy - boardH * 0.16, boardW * 0.72, boardH * 0.32, Math.min(18, tile * 0.5));
    g.fill();
    g.strokeStyle = "rgba(79, 255, 176, .6)";
    g.lineWidth = 1.5;
    g.stroke();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#4fffb0";
    g.shadowColor = "#4fffb0";
    g.shadowBlur = 16;
    g.font = `900 ${Math.max(16, Math.round(tile * 0.55))}px ui-sans-serif, system-ui, sans-serif`;
    g.fillText("LEVEL SELESAI", cx, cy - tile * 0.2);
    g.fillStyle = "#ffd166";
    g.shadowColor = "#ffd166";
    g.font = `900 ${Math.max(11, Math.round(tile * 0.32))}px ui-sans-serif, system-ui, sans-serif`;
    g.fillText(`BONUS +${300 + level * 100}`, cx, cy + tile * 0.34);
    g.shadowBlur = 0;
    g.globalAlpha = 1;
  }

  function draw() {
    g.clearRect(0, 0, W, H);
    g.save();
    if (shake > 0.2 && !reducedMotion) {
      g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    drawBackdrop();
    drawBoardPanel();

    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (grid[y][x] === WALL) continue;
        drawFloor(x, y);
      }
    }
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (grid[y][x] === WALL) drawWall(x, y);
        else if (grid[y][x] === CRATE) drawCrate(x, y);
      }
    }

    for (const pickup of pickups) drawPickup(pickup);
    for (const bomb of bombs) drawBomb(bomb);
    for (const enemy of enemies) drawEnemy(enemy);
    drawPlayer();
    drawFlames();
    drawParticles();
    drawFloats();
    drawLevelBanner();
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  const KEYMAP = {
    ArrowUp: "up",
    KeyW: "up",
    ArrowDown: "down",
    KeyS: "down",
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right"
  };

  function clearPad() {
    padDir = null;
    for (const button of dpadEl.querySelectorAll("button")) button.classList.remove("held");
  }

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
    const name = KEYMAP[event.code];
    if (name) {
      if (state !== "playing") return;
      event.preventDefault();
      if (!heldKeys[name]) {
        heldKeys[name] = true;
        dirStack.push(name);
      }
      bufferDir = name;
      bufferTimer = 0.28;
      return;
    }
    if (event.code === "Space") {
      if (state === "playing") {
        event.preventDefault();
        placeBomb();
      }
      return;
    }
    if (event.code === "KeyR" && (state === "playing" || state === "paused" || state === "over")) {
      event.preventDefault();
      startGame();
    }
  });

  window.addEventListener("keyup", (event) => {
    const name = KEYMAP[event.code];
    if (!name) return;
    heldKeys[name] = false;
    const index = dirStack.lastIndexOf(name);
    if (index >= 0) dirStack.splice(index, 1);
  });

  dpadEl.querySelectorAll("button").forEach((button) => {
    const name = button.dataset.dir;
    const release = () => {
      if (padDir === name) padDir = null;
      button.classList.remove("held");
    };
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (state !== "playing") return;
      if (button.setPointerCapture) button.setPointerCapture(event.pointerId);
      padDir = name;
      button.classList.add("held");
      bufferDir = name;
      bufferTimer = 0.28;
      button.blur();
    });
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  });

  bomBtn.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (state !== "playing") return;
    placeBomb();
    bomBtn.blur();
  });

  // ---------------------------------------------------------------------------
  // Debug
  // ---------------------------------------------------------------------------

  function snapshot() {
    const cell = player ? currentCell() : { x: -1, y: -1 };
    return {
      state,
      level,
      lives,
      score,
      bestScore,
      bestLevel,
      invuln: player ? Math.round(player.invuln * 100) / 100 : 0,
      fire: player ? player.fire : 0,
      maxBombs: player ? player.maxBombs : 0,
      speed: player ? Math.round(playerSpeed() * 100) / 100 : 0,
      player: player ? {
        x: Math.round(player.x * 100) / 100,
        y: Math.round(player.y * 100) / 100,
        cellX: cell.x,
        cellY: cell.y,
        alive: player.alive,
        moving: player.moving,
        fire: player.fire,
        maxBombs: player.maxBombs,
        speedLvl: player.speedLvl,
        hitTimer: Math.round(player.hitTimer * 100) / 100
      } : null,
      grid: grid.map((row) => row.slice()),
      crates: grid.reduce((list, row, y) => {
        row.forEach((value, x) => { if (value === CRATE) list.push({ x, y }); });
        return list;
      }, []),
      enemies: enemies.map((enemy) => ({
        id: enemy.id,
        x: enemy.x,
        y: enemy.y,
        fx: Math.round(enemy.fx * 100) / 100,
        fy: Math.round(enemy.fy * 100) / 100,
        alive: enemy.alive,
        moving: enemy.moving,
        speed: Math.round(enemy.speed * 100) / 100
      })),
      enemiesAlive: enemies.filter((enemy) => enemy.alive).length,
      bombs: bombs.map((bomb) => ({
        x: bomb.x,
        y: bomb.y,
        timer: Math.round(bomb.timer * 100) / 100,
        fire: bomb.fire,
        passThrough: bomb.passThrough
      })),
      pickups: pickups.map((pickup) => ({ x: pickup.x, y: pickup.y, type: pickup.type })),
      explosions: explosions.map((explosion) => ({
        cells: explosion.cells.length,
        timer: Math.round(explosion.timer * 100) / 100
      })),
      levelClearTimer: Math.round(levelClearTimer * 100) / 100,
      gridSize: [COLS, ROWS],
      board: { tile, ox, oy, w: boardW, h: boardH },
      storage: { bestScore: BEST_SCORE_KEY, bestLevel: BEST_LEVEL_KEY }
    };
  }

  const debug = function debug() { return snapshot(); };
  debug.snapshot = snapshot;
  debug.start = startGame;
  debug.placeBomb = placeBomb;
  debug.explodeAt = (x, y, fire = 2) => {
    if (state !== "playing") return false;
    const cx = clamp(Math.floor(x), 0, COLS - 1);
    const cy = clamp(Math.floor(y), 0, ROWS - 1);
    const chain = explodeCell(cx, cy, Math.max(1, Math.floor(fire)));
    const queue = chain.slice();
    for (const bomb of queue) removeBomb(bomb);
    let guard = 0;
    while (queue.length && guard < 80) {
      guard += 1;
      const bomb = queue.shift();
      const more = explodeCell(bomb.x, bomb.y, bomb.fire);
      for (const other of more) {
        removeBomb(other);
        queue.push(other);
      }
    }
    shake = reducedMotion ? 0 : 6;
    applyHazardDamage();
    checkLevelClear();
    return true;
  };
  debug.killEnemies = () => {
    let killed = 0;
    for (const enemy of enemies) {
      if (enemy.alive) {
        killEnemy(enemy);
        killed += 1;
      }
    }
    return killed;
  };
  debug.winLevel = debug.killEnemies;
  debug.hitPlayer = (force = true) => {
    hitPlayer(Boolean(force));
    return lives;
  };
  debug.gameOver = () => {
    if (state !== "playing") return false;
    lives = 0;
    updateHud(true);
    if (player) player.alive = false;
    gameOver();
    return true;
  };
  debug.setScore = (value) => {
    score = Math.max(0, Number(value) || 0);
    updateHud(true);
    return score;
  };
  debug.addScore = (value) => {
    addScore(Math.max(0, Number(value) || 0));
    return score;
  };
  debug.setInvuln = (seconds) => {
    if (player) player.invuln = Math.max(0, Number(seconds) || 0);
    return player ? player.invuln : 0;
  };
  debug.forceLevel = (value) => {
    const next = clamp(Math.floor(Number(value) || 1), 1, 99);
    setupLevel(next);
    state = "playing";
    shell.hideOverlay();
    updateHud(true);
    return next;
  };
  debug.restart = startGame;
  window.__bomberDebug = debug;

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
  score = 0;
  lives = 3;
  setupLevel(1, { record: false });
  state = "menu";
  updateHud(true);
  shell.showOverlay({
    mode: "start",
    eyebrow: "LABIRIN / 28",
    title: "BOMBER NEON",
    text: "Jelajahi labirin, ledakkan peti, dan habiskan semua musuh dengan bom. Ledakan bisa memicu bom lain. Ambil power-up di balik peti, dan jangan sampai kehabisan tiga nyawa.",
    button: "MULAI",
    onClick: startGame
  });
  shell.setStatus("SIAP");
  last = performance.now();
  requestAnimationFrame(loop);
})();
