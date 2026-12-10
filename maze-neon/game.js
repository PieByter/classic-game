(() => {
  "use strict";

  const { clamp, lerp, randInt, num, storeSet } = Arcade;

  const SIZE = 23;
  const BEST_SCORE_KEY = "classicGame.mazeNeon.bestScore";
  const BEST_LEVEL_KEY = "classicGame.mazeNeon.bestLevel";
  const PLAYER_SPEED = 5.5;
  const FRIGHT_TIME = 6;
  const SCATTER_TIME = 7;
  const CHASE_TIME = 20;

  const DIRS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };
  const DIR_LIST = Object.values(DIRS);
  const PLAYER_SPAWN = { x: 11, y: 19 };
  const GUARD_SPAWNS = [
    { x: 9, y: 11, role: "hunter", color: "#ff5c6c", baseSpeed: 5.6, corner: 0 },
    { x: 11, y: 9, role: "cutter", color: "#ff5bd8", baseSpeed: 5.3, corner: 1 },
    { x: 13, y: 11, role: "wanderer", color: "#b388ff", baseSpeed: 5.0, corner: 2 }
  ];
  const CORNERS = [
    { x: 1, y: 1 },
    { x: 21, y: 1 },
    { x: 21, y: 21 },
    { x: 1, y: 21 }
  ];
  const BIG_PELLETS = [
    { x: 1, y: 1 },
    { x: 21, y: 1 },
    { x: 21, y: 21 },
    { x: 1, y: 21 }
  ];

  let shell;
  let ctx;
  let W = 800;
  let H = 700;
  let view = { tile: 24, ox: 0, oy: 0, board: 552 };
  let bgGrad = null;

  let state = "menu";
  let last = performance.now();
  let elapsed = 0;
  let hudClock = 0;

  let grid = [];
  let player;
  let guards = [];
  let particles = [];
  let floats = [];

  let score = 0;
  let lives = 3;
  let level = 1;
  let bestScore = num(BEST_SCORE_KEY, 0);
  let bestLevel = num(BEST_LEVEL_KEY, 0);
  let remainingPellets = 0;

  let mode = "scatter";
  let modeTimer = SCATTER_TIME;
  let frightTimer = 0;
  let frightChain = 0;
  let guardDelay = 1.5;
  let invuln = 1.5;
  let levelClearTimer = 0;
  let shake = 0;
  let flash = 0;
  let lastMunch = 0;

  let maps = { player: null, ambush: null, corners: [], timer: 0 };
  let badgeEl;
  let badgeLabel;
  let badgeBar;
  let dpadEl;
  const keys = Object.create(null);

  shell = Arcade.createShell({
    game: "mazeNeon",
    brand: "MAZE<span>NEON</span>",
    title: "MAZE NEON",
    footer: "MAZE NEON · LABIRIN / 12",
    accent: "#ffd166",
    status: "SIAP",
    hint: "<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> atau panah · usap layar di HP · makan pelet besar untuk membalik keadaan",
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

  badgeEl = document.createElement("div");
  badgeEl.className = "maze-badge";
  badgeEl.innerHTML = "<span></span><i><b></b></i>";
  shell.ui.appendChild(badgeEl);
  badgeLabel = badgeEl.querySelector("span");
  badgeBar = badgeEl.querySelector("b");

  dpadEl = document.createElement("div");
  dpadEl.className = "maze-dpad";
  dpadEl.innerHTML = `
    <button type="button" class="up" data-dir="up" aria-label="Atas">▲</button>
    <button type="button" class="left" data-dir="left" aria-label="Kiri">◀</button>
    <button type="button" class="right" data-dir="right" aria-label="Kanan">▶</button>
    <button type="button" class="down" data-dir="down" aria-label="Bawah">▼</button>
  `;
  shell.ui.appendChild(dpadEl);
  dpadEl.querySelectorAll("button").forEach((button) => {
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      event.stopPropagation();
      setWant(DIRS[button.dataset.dir]);
      button.blur();
    });
  });

  // ---------------------------------------------------------------------------
  // Labirin
  // ---------------------------------------------------------------------------

  function makeGrid() {
    return Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => ({
      wall: true,
      pellet: false,
      big: false
    })));
  }

  function carve(x, y) {
    if (x > 0 && x < SIZE - 1 && y > 0 && y < SIZE - 1) grid[y][x].wall = false;
  }

  function generateMaze() {
    grid = makeGrid();

    // DFS pada separuh kiri, lalu dicerminkan agar labirin simetris.
    const visited = new Set();
    const stack = [{ x: 11, y: 21 }];
    visited.add("11,21");
    carve(11, 21);

    while (stack.length) {
      const current = stack[stack.length - 1];
      const options = [];
      for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) {
        const nx = current.x + dx;
        const ny = current.y + dy;
        if (nx < 1 || nx > 11 || ny < 1 || ny > 21) continue;
        if (nx % 2 !== 1 || ny % 2 !== 1) continue;
        if (visited.has(`${nx},${ny}`)) continue;
        options.push({ nx, ny, dx, dy });
      }
      if (!options.length) {
        stack.pop();
        continue;
      }
      const pick = options[randInt(0, options.length - 1)];
      carve(current.x + pick.dx / 2, current.y + pick.dy / 2);
      carve(pick.nx, pick.ny);
      visited.add(`${pick.nx},${pick.ny}`);
      stack.push({ x: pick.nx, y: pick.ny });
    }

    for (let y = 1; y < SIZE - 1; y += 1) {
      for (let x = 1; x <= 10; x += 1) {
        if (!grid[y][x].wall) grid[y][SIZE - 1 - x].wall = false;
      }
    }

    // Beberapa koneksi tambahan agar ada pilihan rute dan loop.
    let loops = 0;
    let attempts = 0;
    while (loops < 16 && attempts < 700) {
      attempts += 1;
      const x = randInt(2, 9);
      const y = randInt(2, 20);
      if (!grid[y][x].wall) continue;
      const horizontal = !grid[y][x - 1].wall && !grid[y][x + 1].wall;
      const vertical = !grid[y - 1][x].wall && !grid[y + 1][x].wall;
      if (!horizontal && !vertical) continue;
      grid[y][x].wall = false;
      grid[y][SIZE - 1 - x].wall = false;
      loops += 1;
    }

    resetPellets();
    maps.corners = CORNERS.map((corner) => bfsFrom(corner.x, corner.y));
    maps.player = null;
    maps.ambush = null;
    maps.timer = 0;
  }

  function resetPellets() {
    remainingPellets = 0;
    for (let y = 1; y < SIZE - 1; y += 1) {
      for (let x = 1; x < SIZE - 1; x += 1) {
        const cell = grid[y][x];
        if (cell.wall) continue;
        cell.pellet = true;
        cell.big = false;
        remainingPellets += 1;
      }
    }
    for (const big of BIG_PELLETS) {
      if (!grid[big.y][big.x].wall) {
        grid[big.y][big.x].big = true;
      }
    }
    for (const spawn of [PLAYER_SPAWN, ...GUARD_SPAWNS]) {
      const cell = grid[spawn.y][spawn.x];
      if (cell.pellet) {
        cell.pellet = false;
        remainingPellets -= 1;
      }
      cell.big = false;
    }
  }

  function isWall(x, y) {
    if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return true;
    return grid[y][x].wall;
  }

  function canMove(x, y, dir) {
    return Boolean(dir) && !isWall(x + dir.x, y + dir.y);
  }

  function firstOpenDir(x, y) {
    for (const dir of [DIRS.up, DIRS.left, DIRS.right, DIRS.down]) {
      if (canMove(x, y, dir)) return { ...dir };
    }
    return { x: 0, y: 0 };
  }

  function bfsFrom(tx, ty) {
    const dist = new Int16Array(SIZE * SIZE).fill(-1);
    if (isWall(tx, ty)) return dist;
    const start = ty * SIZE + tx;
    dist[start] = 0;
    const queue = [start];
    let head = 0;
    while (head < queue.length) {
      const index = queue[head];
      head += 1;
      const x = index % SIZE;
      const y = (index / SIZE) | 0;
      const base = dist[index];
      for (const dir of DIR_LIST) {
        const nx = x + dir.x;
        const ny = y + dir.y;
        if (isWall(nx, ny)) continue;
        const next = ny * SIZE + nx;
        if (dist[next] !== -1) continue;
        dist[next] = base + 1;
        queue.push(next);
      }
    }
    return dist;
  }

  // ---------------------------------------------------------------------------
  // Aktor
  // ---------------------------------------------------------------------------

  function makeMover(tx, ty, dir, speed) {
    return {
      tx,
      ty,
      x: tx,
      y: ty,
      from: { x: tx, y: ty },
      to: { x: tx, y: ty },
      dir: { ...dir },
      want: { ...dir },
      wantTimer: 0,
      moving: false,
      progress: 0,
      speed,
      trail: []
    };
  }

  function resetActors() {
    player = makeMover(PLAYER_SPAWN.x, PLAYER_SPAWN.y, firstOpenDir(PLAYER_SPAWN.x, PLAYER_SPAWN.y), PLAYER_SPEED);
    guards = GUARD_SPAWNS.map((spawn) => {
      const guard = makeMover(spawn.x, spawn.y, firstOpenDir(spawn.x, spawn.y), spawn.baseSpeed);
      guard.role = spawn.role;
      guard.color = spawn.color;
      guard.baseSpeed = spawn.baseSpeed;
      guard.corner = spawn.corner;
      guard.spawn = { x: spawn.x, y: spawn.y };
      return guard;
    });
    particles = [];
    floats = [];
    mode = "scatter";
    modeTimer = SCATTER_TIME;
    frightTimer = 0;
    frightChain = 0;
    guardDelay = 1.4;
    invuln = 1.6;
    maps.timer = 0;
  }

  function newGame() {
    shell.audio.ensure();
    score = 0;
    lives = 3;
    level = 1;
    flash = 0;
    shake = 0;
    generateMaze();
    resetActors();
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("MAZE");
    updateHud(true);
    shell.audio.sweep(360, 920, 0.35, "triangle", 0.03);
    shell.toast("MAKAN SEMUA PELET · HINDARI PENJAGA", 1900);
  }

  function setWant(dir) {
    if (state !== "playing" || !player) return;
    player.want = { ...dir };
    player.wantTimer = 0.9;
  }

  function updatePlayer(dt) {
    if (player.wantTimer > 0) player.wantTimer -= dt;
    updateMover(player, dt, choosePlayerDir, onPlayerArrive);
    player.speed = PLAYER_SPEED;
    if (player.moving) {
      player.trail.unshift({ x: player.x, y: player.y });
      if (player.trail.length > 10) player.trail.pop();
    } else if (player.trail.length) {
      player.trail.pop();
    }
  }

  function choosePlayerDir(entity) {
    if (entity.wantTimer > 0 && canMove(entity.tx, entity.ty, entity.want)) {
      entity.wantTimer = 0;
      return { ...entity.want };
    }
    if (canMove(entity.tx, entity.ty, entity.dir)) return { ...entity.dir };
    return null;
  }

  function onPlayerArrive(entity) {
    const cell = grid[entity.ty][entity.tx];
    if (cell.pellet) {
      cell.pellet = false;
      remainingPellets -= 1;
      const big = cell.big;
      cell.big = false;
      score += big ? 50 : 10;
      const now = performance.now();
      if (big) {
        activateFright();
      } else if (now - lastMunch > 45) {
        lastMunch = now;
        shell.audio.tone(560 + Math.random() * 120, 0.035, "sine", 0.007);
      }
      updateHud(true);
      if (remainingPellets <= 0) {
        completeLevel();
        return false;
      }
    }
    return true;
  }

  function activateFright() {
    frightTimer = FRIGHT_TIME;
    frightChain = 0;
    shell.audio.sweep(460, 1180, 0.4, "triangle", 0.035);
    shell.toast("PEJAT KETAKUTAN · MAKAN PENJAGA!", 1300);
    updateBadge();
  }

  function updateMover(entity, dt, chooseDir, onArrive) {
    let budget = entity.speed * dt;
    let steps = 0;
    while (budget > 0.00001 && steps < 14) {
      steps += 1;
      if (!entity.moving) {
        const dir = chooseDir(entity);
        if (!dir) break;
        entity.dir = { ...dir };
        entity.from = { x: entity.tx, y: entity.ty };
        entity.to = { x: entity.tx + dir.x, y: entity.ty + dir.y };
        entity.progress = 0;
        entity.moving = true;
      }
      const need = 1 - entity.progress;
      const step = Math.min(budget, need);
      entity.progress += step;
      budget -= step;
      if (entity.progress >= 0.99999) {
        entity.tx = entity.to.x;
        entity.ty = entity.to.y;
        entity.x = entity.tx;
        entity.y = entity.ty;
        entity.moving = false;
        entity.progress = 0;
        if (onArrive && onArrive(entity) === false) break;
      } else {
        entity.x = lerp(entity.from.x, entity.to.x, entity.progress);
        entity.y = lerp(entity.from.y, entity.to.y, entity.progress);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Penjaga
  // ---------------------------------------------------------------------------

  function availableGuardDirs(guard) {
    const all = DIR_LIST.filter((dir) => canMove(guard.tx, guard.ty, dir));
    if (all.length <= 1) return all;
    const noReverse = all.filter((dir) => !(dir.x === -guard.dir.x && dir.y === -guard.dir.y));
    return noReverse.length ? noReverse : all;
  }

  function chooseGuardDir(guard) {
    const dirs = availableGuardDirs(guard);
    if (!dirs.length) return null;

    if (frightTimer > 0 && Math.random() < 0.22) {
      return { ...dirs[randInt(0, dirs.length - 1)] };
    }

    if (guard.role === "wanderer") {
      if (Math.random() < 0.72) {
        const straight = dirs.find((dir) => dir.x === guard.dir.x && dir.y === guard.dir.y);
        if (straight && Math.random() < 0.78) return { ...straight };
      }
      return { ...dirs[randInt(0, dirs.length - 1)] };
    }

    let map = null;
    if (frightTimer > 0) {
      let best = dirs[0];
      let bestDistance = -Infinity;
      for (const dir of dirs) {
        const nx = guard.tx + dir.x;
        const ny = guard.ty + dir.y;
        const d = Math.abs(nx - player.tx) + Math.abs(ny - player.ty);
        if (d > bestDistance) {
          bestDistance = d;
          best = dir;
        }
      }
      return { ...best };
    }

    if (mode === "scatter") {
      map = maps.corners[guard.corner];
    } else if (guard.role === "hunter") {
      map = maps.player;
    } else if (guard.role === "cutter") {
      map = maps.ambush;
    }

    if (map) {
      let bestDirs = [];
      let bestDistance = Infinity;
      for (const dir of dirs) {
        const nx = guard.tx + dir.x;
        const ny = guard.ty + dir.y;
        const value = map[ny * SIZE + nx];
        if (value < 0) continue;
        if (value < bestDistance) {
          bestDistance = value;
          bestDirs = [dir];
        } else if (value === bestDistance) {
          bestDirs.push(dir);
        }
      }
      if (bestDirs.length) return { ...bestDirs[randInt(0, bestDirs.length - 1)] };
    }

    return { ...dirs[randInt(0, dirs.length - 1)] };
  }

  function updateGuards(dt) {
    if (frightTimer > 0) {
      frightTimer = Math.max(0, frightTimer - dt);
      if (frightTimer === 0) {
        frightChain = 0;
        shell.setStatus("MAZE");
        shell.toast("PENJAGA KEMBALI NORMAL", 1200);
        updateBadge();
      }
    }
    for (const guard of guards) {
      const boost = 1 + (level - 1) * 0.05;
      guard.speed = guard.baseSpeed * boost * (frightTimer > 0 ? 0.68 : 1);
      updateMover(guard, dt, chooseGuardDir, null);
    }
  }

  function updateGuardsMap(dt) {
    maps.timer -= dt;
    if (maps.timer > 0) return;
    maps.timer = 0.24;
    if (!player) return;
    maps.player = bfsFrom(player.tx, player.ty);
    let ax = player.tx + player.dir.x * 4;
    let ay = player.ty + player.dir.y * 4;
    ax = clamp(ax, 1, SIZE - 2);
    ay = clamp(ay, 1, SIZE - 2);
    if (isWall(ax, ay)) {
      let found = false;
      for (let radius = 1; radius <= 3 && !found; radius += 1) {
        for (let dy = -radius; dy <= radius && !found; dy += 1) {
          for (let dx = -radius; dx <= radius && !found; dx += 1) {
            const nx = ax + dx;
            const ny = ay + dy;
            if (nx > 0 && nx < SIZE - 1 && ny > 0 && ny < SIZE - 1 && !isWall(nx, ny)) {
              ax = nx;
              ay = ny;
              found = true;
            }
          }
        }
      }
      if (!found) {
        ax = player.tx;
        ay = player.ty;
      }
    }
    maps.ambush = bfsFrom(ax, ay);
  }

  function updateMode(dt) {
    if (frightTimer > 0) return;
    modeTimer -= dt;
    if (modeTimer > 0) return;
    mode = mode === "scatter" ? "chase" : "scatter";
    modeTimer = mode === "scatter" ? SCATTER_TIME : CHASE_TIME;
    shell.audio.tone(mode === "chase" ? 220 : 440, 0.09, "square", 0.012);
    updateBadge();
  }

  // ---------------------------------------------------------------------------
  // Tabrakan dan ronde
  // ---------------------------------------------------------------------------

  function checkCollisions() {
    if (state !== "playing" || !player) return;
    for (const guard of guards) {
      const distance = Math.hypot(guard.x - player.x, guard.y - player.y);
      if (distance > 0.58) continue;
      if (frightTimer > 0) {
        eatGuard(guard);
      } else if (invuln <= 0) {
        loseLife();
        return;
      }
    }
  }

  function eatGuard(guard) {
    const points = 200 * Math.pow(2, Math.min(3, frightChain));
    frightChain += 1;
    score += points;
    floats.push({
      x: guard.x,
      y: guard.y,
      text: `+${points}`,
      color: "#5ee7ff",
      life: 0.9,
      max: 0.9
    });
    for (let i = 0; i < 18; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 4;
      particles.push({
        x: guard.x,
        y: guard.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.4 + Math.random() * 0.4,
        max: 0.8,
        size: 0.06 + Math.random() * 0.08,
        color: "#5ee7ff"
      });
    }
    guard.tx = guard.spawn.x;
    guard.ty = guard.spawn.y;
    guard.x = guard.tx;
    guard.y = guard.ty;
    guard.moving = false;
    guard.progress = 0;
    guard.dir = firstOpenDir(guard.tx, guard.ty);
    shake = Math.max(shake, 7);
    shell.audio.sweep(300, 1200, 0.26, "square", 0.03);
    updateHud(true);
  }

  function loseLife() {
    if (state !== "playing") return;
    lives -= 1;
    flash = 1;
    shake = 12;
    shell.audio.noise(0.4, 0.05, 420);
    shell.audio.sweep(300, 60, 0.5, "sawtooth", 0.04);
    updateHud(true);
    if (lives <= 0) {
      gameOver();
      return;
    }
    shell.toast(`NYAWA BERKURANG · ${lives} TERSISA`, 1500);
    resetActors();
    invuln = 2.5;
    guardDelay = 1.8;
    shell.setStatus("COBA LAGI");
  }

  function completeLevel() {
    if (state !== "playing") return;
    const bonus = 500 * level;
    score += bonus;
    bestScore = Math.max(bestScore, score);
    bestLevel = Math.max(bestLevel, level);
    storeSet(BEST_SCORE_KEY, bestScore);
    storeSet(BEST_LEVEL_KEY, bestLevel);
    state = "levelClear";
    levelClearTimer = 1.8;
    shake = 5;
    shell.audio.sweep(520, 1560, 0.6, "triangle", 0.04);
    shell.setStatus("LEVEL SELESAI");
    updateHud(true);
  }

  function finishLevel() {
    level += 1;
    resetPellets();
    resetActors();
    state = "playing";
    guardDelay = 1.6;
    shell.setStatus(`LEVEL ${level}`);
    updateHud(true);
    shell.toast(`LEVEL ${level} · PENJAGA LEBIH CEPAT`, 1500);
    shell.audio.tone(880, 0.14, "triangle", 0.025);
  }

  function gameOver() {
    state = "over";
    bestScore = Math.max(bestScore, score);
    bestLevel = Math.max(bestLevel, level);
    storeSet(BEST_SCORE_KEY, bestScore);
    storeSet(BEST_LEVEL_KEY, bestLevel);
    updateHud(true);
    shell.setStatus("TERTANGKAP");
    shell.showOverlay({
      mode: "over",
      eyebrow: "GAME OVER",
      title: "TERTANGKAP",
      text: `Skor ${score.toLocaleString("id-ID")} · level ${level}. Rekor skor ${bestScore.toLocaleString("id-ID")} dan level ${bestLevel}.`,
      button: "MAIN LAGI",
      onClick: newGame
    });
    shell.audio.sweep(320, 60, 0.7, "sawtooth", 0.045);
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
      particle.vx *= 0.94;
      particle.vy *= 0.94;
    }
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const float = floats[i];
      float.life -= dt;
      float.y -= dt * 0.7;
      if (float.life <= 0) floats.splice(i, 1);
    }
  }

  function update(dt) {
    if (state === "playing") {
      if (invuln > 0) invuln = Math.max(0, invuln - dt);
      if (flash > 0) flash = Math.max(0, flash - dt * 2.4);
      if (shake > 0) shake = Math.max(0, shake - dt * 34);
      if (guardDelay > 0) guardDelay = Math.max(0, guardDelay - dt);
      updateMode(dt);
      updateGuardsMap(dt);
      updatePlayer(dt);
      if (state === "playing" && guardDelay <= 0) updateGuards(dt);
      if (state === "playing") checkCollisions();
      updateParticles(dt);
    } else if (state === "levelClear") {
      levelClearTimer -= dt;
      updateParticles(dt);
      if (levelClearTimer <= 0) finishLevel();
    } else {
      updateParticles(dt * 0.4);
    }
  }

  // ---------------------------------------------------------------------------
  // HUD
  // ---------------------------------------------------------------------------

  function updateHud(force = false) {
    if (!force) {
      hudClock -= 1;
      if (hudClock > 0) return;
      hudClock = 6;
    }
    shell.setStat("score", score.toLocaleString("id-ID"));
    shell.setStat("lives", lives, { urgent: lives <= 1 });
    shell.setStat("level", level);
    shell.setStat("best", Math.max(bestScore, score).toLocaleString("id-ID"));
    updateBadge();
  }

  function updateBadge() {
    if (!badgeEl) return;
    if (state === "levelClear") {
      badgeLabel.textContent = "LEVEL SELESAI";
      badgeEl.className = "maze-badge";
      badgeBar.style.width = "100%";
      return;
    }
    if (frightTimer > 0) {
      badgeEl.className = "maze-badge fright";
      badgeLabel.textContent = `PEJAT · ${frightTimer.toFixed(1)}s`;
      badgeBar.style.width = `${clamp(frightTimer / FRIGHT_TIME, 0, 1) * 100}%`;
      return;
    }
    const chase = mode === "chase";
    badgeEl.className = `maze-badge${chase ? " chase" : ""}`;
    badgeLabel.textContent = `MODE · ${chase ? "KEJAR" : "TERSEBAR"} · ${Math.ceil(modeTimer)}s`;
    badgeBar.style.width = `${clamp(modeTimer / (chase ? CHASE_TIME : SCATTER_TIME), 0, 1) * 100}%`;
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      const tile = Math.max(10, Math.floor(Math.min(W - 24, H - 24) / SIZE));
      view = {
        tile,
        ox: Math.floor((W - tile * SIZE) / 2),
        oy: Math.floor((H - tile * SIZE) / 2),
        board: tile * SIZE
      };
      bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, "#040a12");
      bgGrad.addColorStop(0.55, "#02060b");
      bgGrad.addColorStop(1, "#061019");
    });
  }

  function cellCenter(x, y) {
    return {
      x: view.ox + (x + 0.5) * view.tile,
      y: view.oy + (y + 0.5) * view.tile
    };
  }

  function drawMaze() {
    const { tile, ox, oy, board } = view;
    ctx.fillStyle = bgGrad || "#03070d";
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.strokeStyle = "rgba(94, 231, 255, .5)";
    ctx.lineWidth = 1.5;
    ctx.shadowColor = "rgba(94, 231, 255, .45)";
    ctx.shadowBlur = 16;
    ctx.strokeRect(ox, oy, board, board);
    ctx.restore();

    // Isi dinding
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        if (!grid[y][x].wall) continue;
        ctx.fillStyle = (x + y) % 2 ? "rgba(8, 19, 31, .92)" : "rgba(7, 17, 28, .92)";
        ctx.fillRect(ox + x * tile, oy + y * tile, tile + 0.5, tile + 0.5);
      }
    }

    // Garis neon hanya pada sisi dinding yang berbatasan dengan koridor.
    const vertical = new Path2D();
    const horizontal = new Path2D();
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        if (!grid[y][x].wall) continue;
        const left = ox + x * tile;
        const top = oy + y * tile;
        if (!isWall(x, y - 1)) {
          horizontal.moveTo(left, top);
          horizontal.lineTo(left + tile, top);
        }
        if (!isWall(x, y + 1)) {
          horizontal.moveTo(left, top + tile);
          horizontal.lineTo(left + tile, top + tile);
        }
        if (!isWall(x - 1, y)) {
          vertical.moveTo(left, top);
          vertical.lineTo(left, top + tile);
        }
        if (!isWall(x + 1, y)) {
          vertical.moveTo(left + tile, top);
          vertical.lineTo(left + tile, top + tile);
        }
      }
    }
    ctx.save();
    ctx.lineWidth = Math.max(1.5, tile * 0.075);
    ctx.strokeStyle = "rgba(94, 231, 255, .5)";
    ctx.shadowColor = "rgba(94, 231, 255, .5)";
    ctx.shadowBlur = 7;
    ctx.stroke(vertical);
    ctx.strokeStyle = "rgba(179, 136, 255, .42)";
    ctx.shadowColor = "rgba(179, 136, 255, .45)";
    ctx.stroke(horizontal);
    ctx.restore();

    // Aksen sudut
    ctx.strokeStyle = "rgba(255, 209, 102, .5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox + 2, oy + 18);
    ctx.lineTo(ox + 2, oy + 2);
    ctx.lineTo(ox + 18, oy + 2);
    ctx.moveTo(ox + board - 2, oy + board - 18);
    ctx.lineTo(ox + board - 2, oy + board - 2);
    ctx.lineTo(ox + board - 18, oy + board - 2);
    ctx.stroke();
  }

  function drawPellets() {
    const { tile } = view;
    const pulse = 0.8 + Math.sin(elapsed * 5) * 0.2;
    for (let y = 1; y < SIZE - 1; y += 1) {
      for (let x = 1; x < SIZE - 1; x += 1) {
        const cell = grid[y][x];
        if (!cell.pellet) continue;
        const pos = cellCenter(x, y);
        if (cell.big) {
          ctx.save();
          ctx.fillStyle = "#ffd166";
          ctx.shadowColor = "#ffd166";
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, Math.max(2.6, tile * 0.19 * pulse), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = "rgba(255, 225, 150, .9)";
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, Math.max(1.1, tile * 0.07), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawPlayer() {
    if (!player) return;
    const tile = view.tile;
    const pos = cellCenter(player.x, player.y);
    const angle = Math.atan2(player.dir.y, player.dir.x);

    for (let i = player.trail.length - 1; i >= 0; i -= 1) {
      const point = player.trail[i];
      const p = cellCenter(point.x, point.y);
      ctx.globalAlpha = (1 - i / player.trail.length) * 0.16;
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(p.x, p.y, tile * (0.22 - i * 0.012), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (invuln > 0 && Math.floor(invuln * 12) % 2 === 0) return;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(angle);
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(tile * 0.38, 0);
    ctx.lineTo(tile * 0.06, -tile * 0.32);
    ctx.lineTo(-tile * 0.32, -tile * 0.24);
    ctx.lineTo(-tile * 0.16, 0);
    ctx.lineTo(-tile * 0.32, tile * 0.24);
    ctx.lineTo(tile * 0.06, tile * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#fff5c2";
    ctx.lineWidth = Math.max(1, tile * 0.055);
    ctx.stroke();
    ctx.fillStyle = "#5ee7ff";
    ctx.beginPath();
    ctx.arc(tile * 0.08, 0, tile * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGuards() {
    if (!guards.length) return;
    const tile = view.tile;
    const frightened = frightTimer > 0;
    const flashing = frightened && frightTimer < 1.6 && Math.floor(frightTimer * 8) % 2 === 0;
    for (const guard of guards) {
      const pos = cellCenter(guard.x, guard.y);
      const angle = Math.atan2(guard.dir.y, guard.dir.x);
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(angle);
      const color = frightened ? (flashing ? "#eafcff" : "#5ee7ff") : guard.color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 13;
      ctx.fillStyle = frightened ? "rgba(16, 43, 76, .96)" : "rgba(16, 12, 28, .96)";
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.4, tile * 0.07);
      ctx.beginPath();
      ctx.moveTo(tile * 0.34, -tile * 0.04);
      ctx.lineTo(0, -tile * 0.38);
      ctx.lineTo(-tile * 0.34, -tile * 0.04);
      ctx.lineTo(-tile * 0.27, tile * 0.22);
      ctx.lineTo(0, tile * 0.34);
      ctx.lineTo(tile * 0.27, tile * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = frightened ? color : "#eafcff";
      const eyeY = -tile * 0.1;
      ctx.beginPath();
      ctx.arc(-tile * 0.12, eyeY, tile * 0.075, 0, Math.PI * 2);
      ctx.arc(tile * 0.12, eyeY, tile * 0.075, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#04121a";
      ctx.beginPath();
      ctx.arc(-tile * 0.1, eyeY, tile * 0.035, 0, Math.PI * 2);
      ctx.arc(tile * 0.14, eyeY, tile * 0.035, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const particle of particles) {
      const pos = cellCenter(particle.x, particle.y);
      ctx.globalAlpha = clamp(particle.life / particle.max, 0, 1);
      ctx.fillStyle = particle.color;
      const size = Math.max(1.5, particle.size * view.tile);
      ctx.fillRect(pos.x - size / 2, pos.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    for (const float of floats) {
      const pos = cellCenter(float.x, float.y);
      ctx.globalAlpha = clamp(float.life / float.max, 0, 1);
      ctx.fillStyle = float.color;
      ctx.font = `900 ${Math.max(10, Math.round(view.tile * 0.48))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(float.text, pos.x, pos.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawBanner() {
    if (state === "levelClear") {
      ctx.save();
      ctx.fillStyle = "rgba(3, 8, 13, .72)";
      ctx.fillRect(view.ox, view.oy + view.board * 0.4, view.board, view.board * 0.2);
      ctx.fillStyle = "#ffd166";
      ctx.font = `900 ${Math.max(18, Math.round(view.tile * 0.95))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "#ffd166";
      ctx.shadowBlur = 24;
      ctx.fillText("LEVEL SELESAI", view.ox + view.board / 2, view.oy + view.board * 0.47);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(234, 252, 255, .8)";
      ctx.font = `700 ${Math.max(10, Math.round(view.tile * 0.34))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText(`BONUS ${(500 * level).toLocaleString("id-ID")} POIN`, view.ox + view.board / 2, view.oy + view.board * 0.53);
      ctx.restore();
    }
    if (flash > 0) {
      ctx.fillStyle = `rgba(255, 45, 85, ${flash * 0.16})`;
      ctx.fillRect(view.ox, view.oy, view.board, view.board);
    }
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake > 0.1) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    drawMaze();
    drawPellets();
    drawParticles();
    if (guards.length) drawGuards();
    if (player) drawPlayer();
    drawBanner();
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Alur game
  // ---------------------------------------------------------------------------

  function togglePause() {
    if (state === "paused") {
      state = "playing";
      shell.hideOverlay();
      shell.setStatus("MAZE");
      last = performance.now();
      return;
    }
    if (state !== "playing") return;
    state = "paused";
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
    if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLInputElement) return;
    const map = {
      ArrowUp: DIRS.up, KeyW: DIRS.up,
      ArrowDown: DIRS.down, KeyS: DIRS.down,
      ArrowLeft: DIRS.left, KeyA: DIRS.left,
      ArrowRight: DIRS.right, KeyD: DIRS.right
    };
    const dir = map[event.code];
    if (!dir) return;
    event.preventDefault();
    setWant(dir);
  }, { passive: false });

  Arcade.attachSwipe(shell.stage, (direction) => {
    const map = { up: DIRS.up, down: DIRS.down, left: DIRS.left, right: DIRS.right };
    setWant(map[direction]);
  });

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    elapsed += dt;
    update(dt);
    updateHud();
    render();
    requestAnimationFrame(loop);
  }

  function init() {
    generateMaze();
    resetActors();
    state = "menu";
    resize();
    updateHud(true);
    shell.showOverlay({
      mode: "start",
      eyebrow: "LABIRIN / 12",
      title: "MAZE NEON",
      text: "Makan semua pelet di labirin. Hindari tiga penjaga, dan makan pelet besar untuk membuat mereka ketakutan selama enam detik. Empat pelet besar tersembunyi di sudut labirin.",
      button: "MULAI",
      onClick: newGame
    });
    shell.setStatus("SIAP");
    last = performance.now();
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  init();
})();
