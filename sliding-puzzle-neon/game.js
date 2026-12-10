(() => {
  "use strict";

  const { num, storeSet } = Arcade;

  const SIZES = {
    "3": { label: "3×3", cells: 9, steps: 140, suffix: "3" },
    "4": { label: "4×4", cells: 16, steps: 240, suffix: "4" }
  };

  let shell;
  let sizeKey = "3";
  let state = "menu";

  let deck = [];
  let blankIndex = 0;
  let tiles = new Map();
  let moves = 0;
  let lock = false;
  let swipeAt = 0;

  let timerStarted = false;
  let timerRunning = false;
  let elapsed = 0;
  let runStart = 0;

  let frameEl;
  let boardEl;
  let targetEl;
  let sizeBadge;
  let menuEl;
  let menuBtn;
  let recordEl;
  let sizeBtns = [];
  let previewTimer = null;

  shell = Arcade.createShell({
    game: "slidingPuzzle",
    brand: "SLIDING<span>PUZZLE</span>",
    title: "SLIDING PUZZLE NEON",
    footer: "SLIDING PUZZLE · PUZZLE / 15",
    accent: "#ff8c42",
    status: "SIAP",
    hint: "klik ubin di samping ruang kosong · panah atau usap untuk menggeser · <kbd>R</kbd> acak ulang · <kbd>P</kbd> pause",
    stats: [
      { key: "moves", label: "LANGKAH", value: "0" },
      { key: "time", label: "WAKTU", value: "0.0s", className: "accent-cyan" },
      { key: "bestMoves", label: "TERBAIK", value: "—", className: "accent-mint" },
      { key: "bestTime", label: "TERCEPAT", value: "—" }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  // Papan ----------------------------------------------------------------------
  const wrap = document.createElement("div");
  wrap.className = "sp-wrap";
  frameEl = document.createElement("div");
  frameEl.className = "sp-frame";
  boardEl = document.createElement("div");
  boardEl.className = "sp-board";
  targetEl = document.createElement("div");
  targetEl.className = "sp-target";
  boardEl.setAttribute("role", "grid");
  frameEl.appendChild(boardEl);
  frameEl.appendChild(targetEl);
  wrap.appendChild(frameEl);
  shell.ui.appendChild(wrap);

  sizeBadge = document.createElement("div");
  sizeBadge.className = "sp-size";
  shell.ui.appendChild(sizeBadge);

  const previewBtn = document.createElement("button");
  previewBtn.type = "button";
  previewBtn.className = "sp-preview";
  previewBtn.textContent = "PRATINJAU";
  shell.ui.appendChild(previewBtn);

  boardEl.addEventListener("click", (event) => {
    if (performance.now() - swipeAt < 350) return;
    const tileEl = event.target.closest(".sp-tile");
    if (!tileEl) return;
    const tile = Number(tileEl.dataset.tile);
    const index = deck.indexOf(tile);
    if (index >= 0) moveIndex(index);
  });

  // Menu -----------------------------------------------------------------------
  const panel = shell.overlay.querySelector(".arcade-panel");
  panel.classList.add("sp-panel");
  menuEl = document.createElement("div");
  menuEl.className = "sp-menu";
  menuEl.innerHTML = `
    <p class="sp-label">UKURAN PAPAN</p>
    <div class="sp-sizes">
      <button type="button" class="sp-size-btn" data-size="3"><b>3 × 3</b><span>8 ubin · santai</span></button>
      <button type="button" class="sp-size-btn" data-size="4"><b>4 × 4</b><span>15 ubin · tantangan</span></button>
    </div>
    <div class="sp-record"></div>
  `;
  panel.insertBefore(menuEl, shell.startBtn);

  menuBtn = document.createElement("button");
  menuBtn.type = "button";
  menuBtn.className = "sp-overlay-btn";
  menuBtn.textContent = "PILIH UKURAN";
  menuBtn.hidden = true;
  shell.startBtn.insertAdjacentElement("afterend", menuBtn);

  recordEl = menuEl.querySelector(".sp-record");
  sizeBtns = [...menuEl.querySelectorAll(".sp-size-btn")];
  sizeBtns.forEach((button) => {
    button.addEventListener("click", () => {
      sizeKey = button.dataset.size;
      refreshMenu();
      shell.audio.tone(sizeKey === "3" ? 460 : 560, 0.06, "triangle", 0.02);
    });
  });
  menuBtn.addEventListener("click", showMenu);

  previewBtn.addEventListener("click", () => {
    if (state !== "playing" && state !== "paused") return;
    targetEl.classList.add("show");
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => targetEl.classList.remove("show"), 1800);
    shell.audio.tone(880, 0.06, "sine", 0.018);
  });

  Arcade.attachSwipe(boardEl, (direction) => {
    swipeAt = performance.now();
    const map = {
      up: [0, -1],
      down: [0, 1],
      left: [-1, 0],
      right: [1, 0]
    };
    const [dx, dy] = map[direction];
    moveDirection(dx, dy);
  });

  // ---------------------------------------------------------------------------
  // Rekor dan format
  // ---------------------------------------------------------------------------

  function bestMoves(size = sizeKey) {
    return num(`classicGame.slidingPuzzle.bestMoves${SIZES[size].suffix}`, 0);
  }

  function bestTime(size = sizeKey) {
    return num(`classicGame.slidingPuzzle.bestTime${SIZES[size].suffix}`, 0);
  }

  function fmt(ms) {
    const seconds = ms / 1000;
    if (seconds < 60) return `${seconds.toFixed(1)}s`;
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function currentTime() {
    return elapsed + (timerRunning ? performance.now() - runStart : 0);
  }

  function updateHud() {
    shell.setStat("moves", moves);
    shell.setStat("time", fmt(currentTime()));
  }

  function refreshMenu() {
    sizeBtns.forEach((button) => button.classList.toggle("active", button.dataset.size === sizeKey));
    sizeBadge.textContent = `PAPAN ${SIZES[sizeKey].label}`;
    const bm = bestMoves();
    const bt = bestTime();
    recordEl.innerHTML = bm && bt
      ? `REKOR ${SIZES[sizeKey].label}: <b>${bm} langkah</b> · <b>${fmt(bt)}</b>`
      : `REKOR ${SIZES[sizeKey].label}: <b>—</b>`;
    shell.setStat("bestMoves", bm ? String(bm) : "—");
    shell.setStat("bestTime", bt ? fmt(bt) : "—");
  }

  // ---------------------------------------------------------------------------
  // Papan
  // ---------------------------------------------------------------------------

  function isSolved(candidate) {
    const cells = candidate.length;
    for (let i = 0; i < cells - 1; i += 1) {
      if (candidate[i] !== i + 1) return false;
    }
    return candidate[cells - 1] === 0;
  }

  function shuffledDeck(size) {
    const cells = size * size;
    const result = [];
    for (let i = 1; i < cells; i += 1) result.push(i);
    result.push(0);
    let blank = cells - 1;
    let previous = -1;
    const steps = SIZES[String(size)].steps;
    for (let step = 0; step < steps; step += 1) {
      const row = Math.floor(blank / size);
      const col = blank % size;
      const neighbors = [];
      if (row > 0) neighbors.push(blank - size);
      if (row < size - 1) neighbors.push(blank + size);
      if (col > 0) neighbors.push(blank - 1);
      if (col < size - 1) neighbors.push(blank + 1);
      const options = neighbors.filter((index) => index !== previous);
      const pick = options.length
        ? options[Math.floor(Math.random() * options.length)]
        : neighbors[Math.floor(Math.random() * neighbors.length)];
      result[blank] = result[pick];
      result[pick] = 0;
      previous = blank;
      blank = pick;
    }
    if (isSolved(result)) {
      const row = Math.floor(blank / size);
      const col = blank % size;
      const pick = row > 0 ? blank - size : blank + size;
      result[blank] = result[pick];
      result[pick] = 0;
      blank = pick;
    }
    return { result, blank };
  }

  function buildBoard() {
    const size = Number(sizeKey);
    const { result, blank } = shuffledDeck(size);
    deck = result;
    blankIndex = blank;
    moves = 0;
    lock = false;

    boardEl.style.setProperty("--n", size);
    boardEl.classList.add("no-anim");
    boardEl.innerHTML = "";
    tiles = new Map();

    for (let tile = 1; tile < size * size; tile += 1) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "sp-tile";
      button.dataset.tile = String(tile);
      button.setAttribute("aria-label", `Ubin ${tile}`);
      button.innerHTML = `<span class="sp-face">${tile}</span>`;
      boardEl.appendChild(button);
      tiles.set(tile, button);
    }

    targetEl.style.setProperty("--n", size);
    targetEl.innerHTML = Array.from({ length: size * size }, (_, index) => {
      if (index === size * size - 1) return '<span class="blank"></span>';
      return `<span>${index + 1}</span>`;
    }).join("");

    layout();
    resizeBoard();
    requestAnimationFrame(() => boardEl.classList.remove("no-anim"));
  }

  function layout() {
    const size = Number(sizeKey);
    deck.forEach((tile, index) => {
      if (!tile) return;
      const element = tiles.get(tile);
      if (!element) return;
      const row = Math.floor(index / size);
      const col = index % size;
      element.style.transform = `translate(${col * 100}%, ${row * 100}%)`;
    });
  }

  function resizeBoard() {
    const rect = shell.stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const width = Math.max(180, Math.min(rect.width * 0.9, rect.height * 0.84, 560));
    frameEl.style.width = `${width}px`;
    const size = Number(sizeKey);
    frameEl.style.setProperty("--tile-font", `${Math.round((width / size) * 0.38)}px`);
  }

  // ---------------------------------------------------------------------------
  // Alur permainan
  // ---------------------------------------------------------------------------

  function startGame() {
    state = "playing";
    timerStarted = false;
    timerRunning = false;
    elapsed = 0;
    runStart = 0;
    menuEl.hidden = true;
    menuBtn.hidden = true;
    targetEl.classList.remove("show");
    buildBoard();
    shell.hideOverlay();
    shell.setStatus("MAIN");
    updateHud();
    refreshMenu();
    shell.audio.ensure();
    shell.toast(`SUSUN 1–${Number(sizeKey) ** 2 - 1} · KOSONG DI KANAN BAWAH`, 1700);
  }

  function showMenu() {
    state = "menu";
    timerRunning = false;
    timerStarted = false;
    elapsed = 0;
    moves = 0;
    menuEl.hidden = false;
    menuBtn.hidden = true;
    targetEl.classList.remove("show");
    buildBoard();
    refreshMenu();
    updateHud();
    shell.showOverlay({
      mode: "start",
      eyebrow: "PUZZLE / 15",
      title: "SLIDING PUZZLE NEON",
      text: "Geser ubin ke ruang kosong hingga angka tersusun dari 1 di kiri atas sampai ruang kosong di kanan bawah. Gunakan pratinjau untuk melihat susunan tujuan.",
      button: "MULAI",
      onClick: startGame
    });
    shell.setStatus("SIAP");
  }

  function moveIndex(index) {
    if (state !== "playing" || lock) return;
    const size = Number(sizeKey);
    const blankRow = Math.floor(blankIndex / size);
    const blankCol = blankIndex % size;
    const row = Math.floor(index / size);
    const col = index % size;
    if (Math.abs(row - blankRow) + Math.abs(col - blankCol) !== 1) return;

    if (!timerStarted) {
      timerStarted = true;
      timerRunning = true;
      runStart = performance.now();
    }

    const tile = deck[index];
    deck[blankIndex] = tile;
    deck[index] = 0;
    blankIndex = index;
    layout();
    moves += 1;
    updateHud();
    shell.audio.tone(360 + (tile % 6) * 40, 0.045, "triangle", 0.015);

    lock = true;
    setTimeout(() => { lock = false; }, 120);

    if (isSolved(deck)) {
      lock = true;
      setTimeout(() => {
        if (state === "playing" && isSolved(deck)) finishGame();
      }, 260);
    }
  }

  function moveDirection(dx, dy) {
    if (state !== "playing") return;
    const size = Number(sizeKey);
    const blankRow = Math.floor(blankIndex / size);
    const blankCol = blankIndex % size;
    const targetRow = blankRow - dy;
    const targetCol = blankCol - dx;
    if (targetRow < 0 || targetRow >= size || targetCol < 0 || targetCol >= size) return;
    moveIndex(targetRow * size + targetCol);
  }

  function finishGame() {
    state = "over";
    timerRunning = false;
    const time = elapsed;
    const size = SIZES[sizeKey];
    const prevMoves = bestMoves();
    const prevTime = bestTime();
    const newMoves = !prevMoves || moves < prevMoves;
    const newTime = !prevTime || time < prevTime;
    if (newMoves) storeSet(`classicGame.slidingPuzzle.bestMoves${size.suffix}`, moves);
    if (newTime) storeSet(`classicGame.slidingPuzzle.bestTime${size.suffix}`, Math.round(time));
    refreshMenu();
    updateHud();
    shell.setStatus("SELESAI");
    menuBtn.hidden = false;
    shell.audio.sweep(520, 1320, 0.5, "triangle", 0.035);
    shell.audio.tone(1560, 0.2, "sine", 0.02, 0.28);
    shell.showOverlay({
      mode: "over",
      eyebrow: newMoves || newTime ? "REKOR BARU" : "SELESAI",
      title: "TERSUSUN!",
      text: `Papan ${size.label} selesai dalam ${moves} langkah dan ${fmt(time)}.\nRekor: ${bestMoves()} langkah · ${fmt(bestTime())}.`,
      button: "MAIN LAGI",
      onClick: startGame
    });
  }

  // ---------------------------------------------------------------------------
  // Pause
  // ---------------------------------------------------------------------------

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      if (timerRunning) {
        elapsed += performance.now() - runStart;
        timerRunning = false;
      }
      menuEl.hidden = true;
      menuBtn.hidden = false;
      targetEl.classList.remove("show");
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `Papan ${SIZES[sizeKey].label} · ${moves} langkah · ${fmt(elapsed)}. Tekan P atau Escape untuk melanjutkan.`,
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
    if (timerStarted) {
      runStart = performance.now();
      timerRunning = true;
    }
    menuBtn.hidden = true;
    shell.hideOverlay();
    shell.setStatus("MAIN");
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  // ---------------------------------------------------------------------------
  // Input dan init
  // ---------------------------------------------------------------------------

  window.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement) return;
    if (state === "playing" || state === "paused") {
      if (event.code === "KeyR") {
        event.preventDefault();
        if (window.confirm("Acak ulang papan sekarang?")) startGame();
        return;
      }
    }
    if (state !== "playing") return;
    const map = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0]
    };
    const dir = map[event.code];
    if (!dir) return;
    event.preventDefault();
    moveDirection(dir[0], dir[1]);
  }, { passive: false });

  window.addEventListener("resize", resizeBoard);

  setInterval(() => {
    if (state === "playing") updateHud();
  }, 120);

  buildBoard();
  refreshMenu();
  showMenu();

  window.__puzzleDebug = () => ({
    state,
    size: sizeKey,
    moves,
    blank: blankIndex,
    solved: isSolved(deck),
    locked: lock,
    time: Math.round(currentTime())
  });
})();
