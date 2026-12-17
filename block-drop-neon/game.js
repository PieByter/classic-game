(() => {
  "use strict";

  const { num, storeSet } = Arcade;

  const COLS = 10;
  const ROWS = 20;
  const TYPES = ["I", "J", "L", "O", "S", "T", "Z"];
  const NEXT_COUNT = 5;

  const BEST_SCORE_KEY = "classicGame.blockDropNeon.bestScore";
  const BEST_LINES_KEY = "classicGame.blockDropNeon.bestLines";

  const LINE_BASE = [0, 100, 300, 500, 800];
  const LINE_NAME = ["", "SINGLE", "DOUBLE", "TRIPLE", "QUAD"];
  const LOCK_DELAY = 450;
  const MAX_LOCK_RESETS = 15;
  const DAS_DELAY = 150;
  const ARR_INTERVAL = 45;
  const SOFT_INTERVAL = 40;

  // Bentuk dasar tiap jenis blok (matriks persegi, diputar searah jarum jam).
  const BASE = {
    I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
    J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
    L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
    O: [[1, 1], [1, 1]],
    S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
    T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
    Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]]
  };
  const SPAWN_X = { I: 3, J: 3, L: 3, O: 4, S: 3, T: 3, Z: 3 };
  const KICKS = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1], [0, -2]];

  function rotateMatrixCW(matrix) {
    const n = matrix.length;
    return matrix.map((row, r) => row.map((_, c) => matrix[n - 1 - c][r]));
  }

  // SHAPES[type][rot] = daftar offset [dx, dy]; BOUNDS[type] = bentuk ternormalisasi untuk pratinjau.
  const SHAPES = {};
  const BOUNDS = {};
  for (const type of TYPES) {
    let matrix = BASE[type];
    SHAPES[type] = [];
    for (let rot = 0; rot < 4; rot += 1) {
      const cells = [];
      for (let r = 0; r < matrix.length; r += 1) {
        for (let c = 0; c < matrix.length; c += 1) {
          if (matrix[r][c]) cells.push([c, r]);
        }
      }
      SHAPES[type][rot] = cells;
      if (rot === 0) {
        const minC = Math.min(...cells.map(([c]) => c));
        const maxC = Math.max(...cells.map(([c]) => c));
        const minR = Math.min(...cells.map(([, r2]) => r2));
        const maxR = Math.max(...cells.map(([, r2]) => r2));
        const cols = maxC - minC + 1;
        const rows = maxR - minR + 1;
        const fill = new Set(cells.map(([c, r2]) => `${c - minC},${r2 - minR}`));
        BOUNDS[type] = { cols, rows, fill };
      }
      matrix = rotateMatrixCW(matrix);
    }
  }

  function gravityMs(lv) {
    return Math.max(70, Math.round(1000 * Math.pow(0.84, lv - 1)));
  }

  const fmtNum = (value) => Math.round(value).toLocaleString("id-ID");

  // State ---------------------------------------------------------------------
  let shell;
  let state = "menu";
  let board = [];
  let active = null;
  let queue = [];
  let bag = [];
  let hold = null;
  let canHold = true;

  let score = 0;
  let lines = 0;
  let level = 1;
  let combo = -1;
  let bestScore = num(BEST_SCORE_KEY, 0);
  let bestLines = num(BEST_LINES_KEY, 0);
  let runStartBest = { score: 0, lines: 0 };

  let gravityTimer = 0;
  let lockTimer = 0;
  let lockResets = 0;

  let holdLeft = false;
  let holdRight = false;
  let holdDown = false;
  let moveDir = 0;
  let moveTimer = 0;
  let movePhase = "first";

  let cellPx = 30;
  let last = performance.now();

  // Elemen ---------------------------------------------------------------------
  let gameEl;
  let boardWrap;
  let boardEl;
  let gridEl;
  let fxEl;
  let floatEl;
  let holdSlot;
  let nextSlots;
  let comboEl;
  let padEl;
  let cellEls = [];

  shell = Arcade.createShell({
    game: "blockDropNeon",
    brand: "BLOCK DROP<span>NEON</span>",
    title: "BLOCK DROP NEON",
    footer: "BLOCK DROP NEON · BLOK / 23",
    accent: "#b388ff",
    status: "SIAP",
    hint: "<kbd>A</kbd>/<kbd>D</kbd> geser · <kbd>W</kbd>/<kbd>X</kbd> putar · <kbd>Z</kbd> putar balik · <kbd>S</kbd> turun · <kbd>Space</kbd> drop · <kbd>C</kbd> tahan · <kbd>R</kbd> ulang · <kbd>P</kbd> pause",
    stats: [
      { key: "score", label: "SKOR", value: "0" },
      { key: "lines", label: "BARIS", value: "0", className: "accent-cyan" },
      { key: "level", label: "LEVEL", value: "1", className: "accent-mint" },
      { key: "best", label: "REKOR", value: fmtNum(bestScore) }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  buildUi();
  layout();
  window.addEventListener("resize", layout);
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => layout());
    ro.observe(boardWrap);
  }

  function buildUi() {
    const wrap = document.createElement("div");
    wrap.className = "bd-wrap";
    wrap.innerHTML = `
      <div class="bd-game">
        <div class="bd-hold">
          <div class="bd-panel bd-hold-panel">
            <div class="bd-label">HOLD <kbd>C</kbd></div>
            <div class="bd-slot" id="bdHoldSlot"></div>
          </div>
          <div class="bd-combo"><span>COMBO</span><strong id="bdCombo">—</strong></div>
          <div class="bd-legend">
            <p><kbd>A</kbd><kbd>D</kbd> geser</p>
            <p><kbd>W</kbd><kbd>X</kbd> putar</p>
            <p><kbd>Z</kbd> putar balik</p>
            <p><kbd>S</kbd> turun pelan</p>
            <p><kbd>Space</kbd> drop</p>
            <p><kbd>C</kbd> tahan blok</p>
            <p><kbd>R</kbd> ulang</p>
          </div>
        </div>
        <div class="bd-next">
          <div class="bd-label">NEXT</div>
          <div class="bd-slots" id="bdNextSlots"></div>
        </div>
        <div class="bd-board-wrap">
          <div class="bd-board">
            <div class="bd-grid"></div>
            <div class="bd-fx"></div>
          </div>
          <div class="bd-float" aria-live="polite"></div>
        </div>
        <div class="bd-pad" role="group" aria-label="Kontrol sentuh">
          <button type="button" class="bd-btn" data-act="left" aria-label="Geser kiri">KIRI</button>
          <button type="button" class="bd-btn" data-act="right" aria-label="Geser kanan">KANAN</button>
          <button type="button" class="bd-btn" data-act="rotate" aria-label="Putar blok">ROTASI</button>
          <button type="button" class="bd-btn" data-act="down" aria-label="Turun pelan">TURUN</button>
          <button type="button" class="bd-btn primary" data-act="drop" aria-label="Jatuhkan blok">DROP</button>
          <button type="button" class="bd-btn" data-act="hold" aria-label="Tahan blok">HOLD</button>
        </div>
      </div>
    `;
    shell.ui.appendChild(wrap);

    gameEl = wrap.querySelector(".bd-game");
    boardWrap = wrap.querySelector(".bd-board-wrap");
    boardEl = wrap.querySelector(".bd-board");
    gridEl = wrap.querySelector(".bd-grid");
    fxEl = wrap.querySelector(".bd-fx");
    floatEl = wrap.querySelector(".bd-float");
    holdSlot = wrap.querySelector("#bdHoldSlot");
    nextSlots = wrap.querySelector("#bdNextSlots");
    comboEl = wrap.querySelector("#bdCombo");
    padEl = wrap.querySelector(".bd-pad");

    gridEl.innerHTML = "";
    cellEls = [];
    for (let i = 0; i < COLS * ROWS; i += 1) {
      const cell = document.createElement("div");
      cell.className = "bd-cell";
      gridEl.appendChild(cell);
      cellEls.push(cell);
    }

    padEl.querySelectorAll(".bd-btn").forEach(bindPad);
  }

  function layout() {
    if (!boardWrap) return;
    const rect = boardWrap.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    const cell = Math.floor(Math.min((rect.width - 8) / COLS, (rect.height - 8) / ROWS));
    cellPx = Math.max(8, cell);
    gameEl.style.setProperty("--cell", `${cellPx}px`);
  }

  // Papan ----------------------------------------------------------------------

  function emptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function resetBag() {
    bag = TYPES.slice();
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }

  function nextType() {
    if (!bag.length) resetBag();
    return bag.pop();
  }

  function fillQueue() {
    while (queue.length < NEXT_COUNT + 1) queue.push(nextType());
  }

  function collidesAt(type, x, y, rot) {
    const cells = SHAPES[type][rot];
    for (let i = 0; i < cells.length; i += 1) {
      const cx = x + cells[i][0];
      const cy = y + cells[i][1];
      if (cx < 0 || cx >= COLS || cy >= ROWS) return true;
      if (cy >= 0 && board[cy][cx]) return true;
    }
    return false;
  }

  function canMove(piece, dx, dy) {
    if (!piece) return false;
    return !collidesAt(piece.type, piece.x + dx, piece.y + dy, piece.rot);
  }

  function activeCells(piece) {
    const result = [];
    const cells = SHAPES[piece.type][piece.rot];
    for (let i = 0; i < cells.length; i += 1) {
      result.push([piece.x + cells[i][0], piece.y + cells[i][1]]);
    }
    return result;
  }

  function ghostY(piece) {
    let gy = piece.y;
    let guard = 0;
    while (guard < ROWS && !collidesAt(piece.type, piece.x, gy + 1, piece.rot)) {
      gy += 1;
      guard += 1;
    }
    return gy;
  }

  function pieceMarkup(type) {
    const shape = BOUNDS[type];
    const key = type.toLowerCase();
    let html = `<div class="bd-piece" style="grid-template-columns:repeat(${shape.cols},var(--pc));">`;
    for (let r = 0; r < shape.rows; r += 1) {
      for (let c = 0; c < shape.cols; c += 1) {
        html += shape.fill.has(`${c},${r}`)
          ? `<span class="bd-pcell filled t-${key}"></span>`
          : '<span class="bd-pcell"></span>';
      }
    }
    html += "</div>";
    return html;
  }

  function renderPreviews() {
    holdSlot.innerHTML = hold ? pieceMarkup(hold) : "";
    let html = "";
    for (let i = 0; i < NEXT_COUNT; i += 1) {
      const type = queue[i];
      html += `<div class="bd-slot next">${type ? pieceMarkup(type) : ""}</div>`;
    }
    nextSlots.innerHTML = html;
  }

  function renderBoard() {
    const act = new Uint8Array(COLS * ROWS);
    const ghost = new Uint8Array(COLS * ROWS);
    let activeKey = "";
    if (active) {
      activeKey = active.type.toLowerCase();
      for (const [cx, cy] of activeCells(active)) {
        if (cy >= 0 && cy < ROWS && cx >= 0 && cx < COLS) act[cy * COLS + cx] = 1;
      }
      const gy = ghostY(active);
      if (gy !== active.y) {
        for (const [dx, dy] of SHAPES[active.type][active.rot]) {
          const x = active.x + dx;
          const y = gy + dy;
          if (y >= 0 && y < ROWS && x >= 0 && x < COLS) ghost[y * COLS + x] = 1;
        }
      }
    }
    for (let y = 0; y < ROWS; y += 1) {
      const row = board[y];
      for (let x = 0; x < COLS; x += 1) {
        const i = y * COLS + x;
        const cell = cellEls[i];
        let cls = "bd-cell";
        if (row[x]) cls += ` filled t-${row[x].toLowerCase()}`;
        else if (act[i]) cls += ` filled active t-${activeKey}`;
        else if (ghost[i]) cls += ` ghost t-${activeKey}`;
        if (cell.className !== cls) cell.className = cls;
      }
    }
  }

  function renderCombo() {
    if (!comboEl) return;
    comboEl.textContent = combo >= 1 ? `×${combo}` : "—";
    comboEl.parentElement.classList.toggle("hot", combo >= 1);
  }

  function updateHud() {
    shell.setStat("score", fmtNum(score));
    shell.setStat("lines", lines);
    shell.setStat("level", level);
    shell.setStat("best", fmtNum(bestScore));
    renderCombo();
  }

  function updateBest() {
    if (score > bestScore) {
      bestScore = score;
      storeSet(BEST_SCORE_KEY, bestScore);
    }
    if (lines > bestLines) {
      bestLines = lines;
      storeSet(BEST_LINES_KEY, bestLines);
    }
  }

  // Efek visual ----------------------------------------------------------------

  function floatText(text) {
    if (!floatEl) return;
    floatEl.textContent = text;
    floatEl.classList.remove("show");
    void floatEl.offsetWidth;
    floatEl.classList.add("show");
  }

  function flashRows(rows) {
    for (const y of rows) {
      const bar = document.createElement("div");
      bar.className = "bd-flash-row";
      bar.style.setProperty("--row", String(y));
      fxEl.appendChild(bar);
    }
    setTimeout(() => { fxEl.innerHTML = ""; }, 420);
  }

  // Alur permainan -------------------------------------------------------------

  function startGame() {
    state = "playing";
    board = emptyBoard();
    queue = [];
    bag = [];
    resetBag();
    fillQueue();
    hold = null;
    canHold = true;
    score = 0;
    lines = 0;
    level = 1;
    combo = -1;
    runStartBest = { score: bestScore, lines: bestLines };
    gravityTimer = 0;
    lockTimer = 0;
    lockResets = 0;
    active = null;
    releaseInputs();
    fxEl.innerHTML = "";
    floatEl.classList.remove("show");
    spawnNext();
    updateHud();
    renderPreviews();
    renderBoard();
    last = performance.now();
    shell.hideOverlay();
    shell.setStatus("MAIN");
    shell.audio.ensure();
    shell.toast("SUSUN DAN HAPUS BARIS", 1400);
  }

  function showMenu() {
    state = "menu";
    board = emptyBoard();
    queue = [];
    bag = [];
    fillQueue();
    hold = null;
    canHold = true;
    score = 0;
    lines = 0;
    level = 1;
    combo = -1;
    active = null;
    releaseInputs();
    fxEl.innerHTML = "";
    floatEl.classList.remove("show");
    updateHud();
    renderPreviews();
    renderBoard();
    shell.showOverlay({
      mode: "start",
      eyebrow: "BLOK / 23",
      title: "BLOCK DROP NEON",
      text: "Susun blok jatuh untuk mengisi baris penuh dan menghapusnya. Tujuh bentuk blok, antrean lima blok berikutnya, dan satu slot tahan. Hapus beberapa baris sekaligus untuk skor besar.",
      button: "MULAI",
      onClick: startGame
    });
    shell.setStatus("SIAP");
  }

  function spawnPiece(type) {
    active = { type, rot: 0, x: SPAWN_X[type], y: 0 };
    gravityTimer = 0;
    lockTimer = 0;
    lockResets = 0;
    if (collidesAt(active.type, active.x, active.y, active.rot)) {
      active = null;
      gameOver();
      return false;
    }
    renderPreviews();
    renderBoard();
    return true;
  }

  function takeNext() {
    fillQueue();
    const type = queue.shift();
    fillQueue();
    return type;
  }

  function spawnNext() {
    canHold = true;
    return spawnPiece(takeNext());
  }

  function resetLockDelay() {
    if (!active) return;
    if (!canMove(active, 0, 1) && lockResets < MAX_LOCK_RESETS) {
      lockTimer = 0;
      lockResets += 1;
    }
  }

  function tryMove(dx) {
    if (state !== "playing" || !active) return false;
    if (!canMove(active, dx, 0)) return false;
    active.x += dx;
    resetLockDelay();
    renderBoard();
    shell.audio.tone(230 + (active.x % 4) * 22, 0.025, "square", 0.012);
    return true;
  }

  function rotate(dir) {
    if (state !== "playing" || !active) return false;
    const nextRot = (active.rot + dir + 4) % 4;
    if (active.type === "O") {
      active.rot = nextRot;
      return true;
    }
    for (let i = 0; i < KICKS.length; i += 1) {
      const nx = active.x + KICKS[i][0];
      const ny = active.y + KICKS[i][1];
      if (!collidesAt(active.type, nx, ny, nextRot)) {
        active.x = nx;
        active.y = ny;
        active.rot = nextRot;
        resetLockDelay();
        renderBoard();
        shell.audio.tone(dir > 0 ? 420 : 360, 0.04, "triangle", 0.018);
        return true;
      }
    }
    return false;
  }

  function tryStepDown(soft) {
    if (state !== "playing" || !active) return false;
    if (!canMove(active, 0, 1)) return false;
    active.y += 1;
    lockTimer = 0;
    lockResets = 0;
    if (soft) {
      score += 1;
      updateBest();
      updateHud();
    }
    renderBoard();
    return true;
  }

  function hardDrop() {
    if (state !== "playing" || !active) return false;
    let dropped = 0;
    while (canMove(active, 0, 1)) {
      active.y += 1;
      dropped += 1;
    }
    if (dropped > 0) {
      score += dropped * 2;
      updateBest();
    }
    gravityTimer = 0;
    shell.audio.noise(0.07, 0.03, 700);
    shell.audio.tone(150, 0.07, "square", 0.022);
    lockPiece();
    return true;
  }

  function doHold() {
    if (state !== "playing" || !active || !canHold) return false;
    const current = active.type;
    let incoming;
    if (hold === null) {
      hold = current;
      incoming = takeNext();
    } else {
      incoming = hold;
      hold = current;
    }
    gravityTimer = 0;
    lockTimer = 0;
    lockResets = 0;
    canHold = false;
    shell.audio.tone(520, 0.05, "sine", 0.02);
    renderPreviews();
    if (!spawnPiece(incoming)) return false;
    canHold = false;
    return true;
  }

  function lockPiece() {
    if (!active) return;
    const lockedType = active.type;
    const cells = activeCells(active);
    active = null;
    for (const [cx, cy] of cells) {
      if (cy >= 0 && cy < ROWS && cx >= 0 && cx < COLS) board[cy][cx] = lockedType;
    }

    const cleared = [];
    for (let y = ROWS - 1; y >= 0; y -= 1) {
      if (board[y].every((value) => value !== null)) {
        board.splice(y, 1);
        board.unshift(Array(COLS).fill(null));
        cleared.push(y);
      }
    }

    let leveledUp = false;
    if (cleared.length > 0) {
      const lvl = level;
      combo += 1;
      const basePoints = (LINE_BASE[cleared.length] || 0) * lvl;
      const bonus = combo > 0 ? 50 * combo * lvl : 0;
      score += basePoints + bonus;
      lines += cleared.length;
      const nextLevel = Math.floor(lines / 10) + 1;
      if (nextLevel > level) {
        level = nextLevel;
        leveledUp = true;
      }
      flashRows(cleared);
      const label = LINE_NAME[cleared.length] || "CLEAR";
      let text = `${label} +${basePoints}`;
      if (bonus > 0) text += ` · COMBO ×${combo} +${bonus}`;
      floatText(text);
      if (cleared.length === 4) {
        shell.audio.sweep(520, 1560, 0.36, "triangle", 0.035);
        shell.audio.tone(1760, 0.16, "sine", 0.022, 0.2);
      } else {
        shell.audio.tone(620 + cleared.length * 110, 0.09, "triangle", 0.03);
        shell.audio.tone(930 + cleared.length * 130, 0.12, "sine", 0.024, 0.06);
      }
      if (leveledUp) {
        shell.toast(`LEVEL ${level} · LEBIH CEPAT`, 1300);
        shell.audio.sweep(600, 1200, 0.28, "triangle", 0.028);
      }
    } else {
      combo = -1;
      shell.audio.tone(200, 0.05, "triangle", 0.016);
    }

    updateBest();
    updateHud();
    lockTimer = 0;
    lockResets = 0;
    gravityTimer = 0;
    renderBoard();
    spawnNext();
  }

  function gameOver() {
    if (state === "over") return;
    state = "over";
    releaseInputs();
    updateBest();
    updateHud();
    renderBoard();
    const isRecord = score > runStartBest.score || lines > runStartBest.lines;
    shell.setStatus("SELESAI");
    shell.audio.noise(0.36, 0.045, 380);
    shell.audio.sweep(320, 60, 0.5, "sawtooth", 0.04);
    shell.showOverlay({
      mode: "over",
      eyebrow: isRecord ? "REKOR BARU" : "HASIL",
      title: "GAME OVER",
      text: `Skor ${fmtNum(score)} · ${lines} baris · level ${level}.\nRekor: ${fmtNum(bestScore)} poin · ${bestLines} baris.`,
      button: "MAIN LAGI",
      onClick: startGame
    });
  }

  // Simulasi -------------------------------------------------------------------

  function simulate(dt) {
    if (state !== "playing" || !active) return;

    // Geser kiri/kanan berulang (DAS/ARR)
    if (moveDir !== 0) {
      moveTimer += dt;
      let guard = 0;
      while (moveDir !== 0 && active && guard < 20) {
        const threshold = movePhase === "first" ? DAS_DELAY : ARR_INTERVAL;
        if (moveTimer < threshold) break;
        moveTimer -= threshold;
        movePhase = "repeat";
        guard += 1;
        if (!tryMove(moveDir)) {
          moveTimer = 0;
          break;
        }
      }
    }

    // Gravitasi dan soft drop
    gravityTimer += dt;
    let guard = 0;
    while (active && state === "playing" && guard < 40) {
      const interval = holdDown ? SOFT_INTERVAL : gravityMs(level);
      if (gravityTimer < interval) break;
      gravityTimer -= interval;
      guard += 1;
      if (canMove(active, 0, 1)) {
        active.y += 1;
        lockResets = 0;
        if (holdDown) {
          score += 1;
          updateBest();
          updateHud();
        }
        renderBoard();
      } else {
        gravityTimer = 0;
        break;
      }
    }

    // Lock delay singkat saat blok menyentuh tumpukan/dasar
    if (active && state === "playing") {
      if (!canMove(active, 0, 1)) {
        lockTimer += dt;
        if (lockTimer >= LOCK_DELAY) {
          lockPiece();
        }
      } else {
        lockTimer = 0;
      }
    }
  }

  function frame(now) {
    const dt = Math.min(50, Math.max(0, now - last));
    last = now;
    if (state === "playing") simulate(dt);
    requestAnimationFrame(frame);
  }

  // Pause ----------------------------------------------------------------------

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      releaseInputs();
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `Skor ${fmtNum(score)} · ${lines} baris · level ${level}. Tekan P atau Escape untuk melanjutkan.`,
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
    releaseInputs();
    last = performance.now();
    shell.hideOverlay();
    shell.setStatus("MAIN");
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  // Input ----------------------------------------------------------------------

  function releaseInputs() {
    holdLeft = false;
    holdRight = false;
    holdDown = false;
    moveDir = 0;
    moveTimer = 0;
    movePhase = "first";
    if (padEl) padEl.querySelectorAll(".bd-btn.pressed").forEach((btn) => btn.classList.remove("pressed"));
  }

  function effectiveDir() {
    return (holdRight ? 1 : 0) - (holdLeft ? 1 : 0);
  }

  function beginMove() {
    const eff = effectiveDir();
    if (eff === 0) {
      moveDir = 0;
      moveTimer = 0;
      return;
    }
    moveDir = eff;
    moveTimer = 0;
    movePhase = "first";
    if (state === "playing") tryMove(eff);
  }

  function pressLeft() {
    if (holdLeft) return;
    holdLeft = true;
    beginMove();
  }

  function releaseLeft() {
    if (!holdLeft) return;
    holdLeft = false;
    moveDir = effectiveDir();
    moveTimer = 0;
    movePhase = "first";
  }

  function pressRight() {
    if (holdRight) return;
    holdRight = true;
    beginMove();
  }

  function releaseRight() {
    if (!holdRight) return;
    holdRight = false;
    moveDir = effectiveDir();
    moveTimer = 0;
    movePhase = "first";
  }

  function pressDown() {
    if (holdDown) return;
    holdDown = true;
    if (state === "playing" && active) {
      tryStepDown(true);
      gravityTimer = 0;
    }
  }

  function releaseDown() {
    holdDown = false;
  }

  function bindPad(btn) {
    const act = btn.dataset.act;
    const fireDiscrete = () => {
      if (state !== "playing") return;
      if (act === "rotate") rotate(1);
      else if (act === "drop") hardDrop();
      else if (act === "hold") doHold();
    };
    const onDown = (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      event.preventDefault();
      btn.classList.add("pressed");
      try { btn.setPointerCapture(event.pointerId); } catch { /* opsional */ }
      if (act === "left") pressLeft();
      else if (act === "right") pressRight();
      else if (act === "down") pressDown();
      else fireDiscrete();
    };
    const onUp = () => {
      btn.classList.remove("pressed");
      if (act === "left") releaseLeft();
      else if (act === "right") releaseRight();
      else if (act === "down") releaseDown();
    };
    btn.addEventListener("pointerdown", onDown);
    btn.addEventListener("pointerup", onUp);
    btn.addEventListener("pointercancel", onUp);
    btn.addEventListener("lostpointercapture", onUp);
    btn.addEventListener("click", (event) => {
      if (event.detail !== 0) return;
      if (act === "left") { pressLeft(); releaseLeft(); }
      else if (act === "right") { pressRight(); releaseRight(); }
      else if (act === "down") { pressDown(); releaseDown(); }
      else fireDiscrete();
    });
  }

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement || event.target instanceof HTMLTextAreaElement) return;
    const code = event.code;
    if (code === "KeyR") {
      if (state === "playing" || state === "paused" || state === "over") {
        event.preventDefault();
        startGame();
      }
      return;
    }
    if (state !== "playing") return;
    switch (code) {
      case "KeyA":
      case "ArrowLeft":
        event.preventDefault();
        if (!event.repeat) pressLeft();
        break;
      case "KeyD":
      case "ArrowRight":
        event.preventDefault();
        if (!event.repeat) pressRight();
        break;
      case "KeyS":
      case "ArrowDown":
        event.preventDefault();
        if (!event.repeat) pressDown();
        break;
      case "Space":
        event.preventDefault();
        if (!event.repeat) hardDrop();
        break;
      case "KeyW":
      case "ArrowUp":
      case "KeyX":
        event.preventDefault();
        if (!event.repeat) rotate(1);
        break;
      case "KeyZ":
        event.preventDefault();
        if (!event.repeat) rotate(-1);
        break;
      case "KeyC":
      case "ShiftLeft":
      case "ShiftRight":
        event.preventDefault();
        if (!event.repeat) doHold();
        break;
      default:
        break;
    }
  }, { passive: false });

  window.addEventListener("keyup", (event) => {
    switch (event.code) {
      case "KeyA":
      case "ArrowLeft":
        releaseLeft();
        break;
      case "KeyD":
      case "ArrowRight":
        releaseRight();
        break;
      case "KeyS":
      case "ArrowDown":
        releaseDown();
        break;
      default:
        break;
    }
  });

  // Debug hook -----------------------------------------------------------------

  window.__blockDropDebug = {
    get state() { return state; },
    get board() { return board.map((row) => row.slice()); },
    get active() {
      return active ? { type: active.type, x: active.x, y: active.y, rot: active.rot, cells: activeCells(active) } : null;
    },
    get next() { return queue.slice(0, NEXT_COUNT); },
    get queue() { return queue.slice(); },
    get hold() { return hold; },
    get canHold() { return canHold; },
    get score() { return score; },
    get lines() { return lines; },
    get level() { return level; },
    get combo() { return combo; },
    get bestScore() { return bestScore; },
    get bestLines() { return bestLines; },
    get cell() { return cellPx; },
    get timers() {
      return {
        gravity: Math.round(gravityTimer),
        lock: Math.round(lockTimer),
        lockDelay: LOCK_DELAY,
        gravityMs: gravityMs(level),
        grounded: active ? !canMove(active, 0, 1) : false
      };
    },
    start: startGame,
    menu: showMenu,
    pause: togglePause,
    resume: resumeGame,
    tick(ms) {
      let left = Math.max(0, Number(ms) || 0);
      while (left > 0 && state === "playing") {
        const step = Math.min(20, left);
        simulate(step);
        left -= step;
      }
      return state;
    },
    move(dx) { return tryMove(dx > 0 ? 1 : -1); },
    rotate(dir = 1) { return rotate(dir >= 0 ? 1 : -1); },
    softDrop() {
      const ok = tryStepDown(true);
      if (ok) gravityTimer = 0;
      return ok;
    },
    hardDrop() { hardDrop(); return state; },
    holdPiece: doHold,
    lockNow() {
      if (state === "playing" && active) lockPiece();
      return state;
    },
    setBoard(rows) {
      for (let y = 0; y < ROWS; y += 1) {
        const row = rows && rows[y] !== undefined ? rows[y] : "";
        for (let x = 0; x < COLS; x += 1) {
          const ch = typeof row === "string" ? row[x] : row[x];
          const value = ch ? String(ch).toUpperCase() : "";
          board[y][x] = TYPES.includes(value) ? value : null;
        }
      }
      renderBoard();
    },
    setActive(type, x = 3, y = 0, rot = 0) {
      if (!type) {
        active = null;
        renderBoard();
        return false;
      }
      const t = String(type).toUpperCase();
      if (!TYPES.includes(t)) return false;
      active = { type: t, x, y, rot: ((rot % 4) + 4) % 4 };
      gravityTimer = 0;
      lockTimer = 0;
      lockResets = 0;
      renderBoard();
      return !collidesAt(active.type, active.x, active.y, active.rot);
    },
    setQueue(types) {
      queue = (types || []).map((t) => String(t).toUpperCase()).filter((t) => TYPES.includes(t));
      fillQueue();
      renderPreviews();
      return queue.slice();
    },
    setHold(type) {
      const t = type ? String(type).toUpperCase() : "";
      hold = TYPES.includes(t) ? t : null;
      canHold = true;
      renderPreviews();
      return hold;
    },
    spawn(type) {
      const t = String(type || "T").toUpperCase();
      if (!TYPES.includes(t)) return false;
      return spawnPiece(t);
    }
  };

  showMenu();
  requestAnimationFrame(frame);
})();
