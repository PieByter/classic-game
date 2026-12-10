(() => {
  "use strict";

  const { clamp, num, storeSet } = Arcade;

  const PATTERN_SIZE = 512;
  const MAX_LEVEL = 12;
  const PROGRESS_KEY = "classicGame.batikPattern.progress";

  const PALETTES = [
    { bg1: "#1d0b10", bg2: "#2a1208", colors: ["#ff8c42", "#ffd166", "#ff5c6c"], line: "#ffd166" },
    { bg1: "#08131f", bg2: "#0d1b2b", colors: ["#5ee7ff", "#4fffb0", "#b388ff"], line: "#5ee7ff" },
    { bg1: "#1a0a22", bg2: "#241030", colors: ["#ff5bd8", "#ffd166", "#b388ff"], line: "#ff5bd8" },
    { bg1: "#081a12", bg2: "#10241a", colors: ["#4fffb0", "#ffd166", "#5ee7ff"], line: "#4fffb0" },
    { bg1: "#201207", bg2: "#2c1a0a", colors: ["#ffd166", "#ff8c42", "#ffe8b0"], line: "#ffd166" }
  ];

  const LEVELS = [
    { size: 3, motif: "parang", palette: 0 },
    { size: 3, motif: "kawung", palette: 1 },
    { size: 3, motif: "mega", palette: 2 },
    { size: 3, motif: "ceplok", palette: 3 },
    { size: 4, motif: "parang", palette: 4 },
    { size: 4, motif: "kawung", palette: 2 },
    { size: 4, motif: "mega", palette: 0 },
    { size: 4, motif: "ceplok", palette: 1 },
    { size: 5, motif: "parang", palette: 3 },
    { size: 5, motif: "kawung", palette: 0 },
    { size: 5, motif: "mega", palette: 1 },
    { size: 5, motif: "ceplok", palette: 4 }
  ];

  let shell;
  let state = "menu";
  let levelIndex = clamp(num(PROGRESS_KEY, 1), 1, MAX_LEVEL);
  let progress = levelIndex;

  let N = 3;
  let order = [];
  let selected = null;
  let moves = 0;
  let hintLeft = 3;

  let timerStarted = false;
  let timerRunning = false;
  let elapsed = 0;
  let runStart = 0;

  let patternCache = [];
  let boardEl;
  let targetEl;
  let frameEl;
  let badgeEl;
  let menuEl;
  let recordEl;
  let levelBtns = [];
  let nextBtn;
  let hintBtn;
  let previewBtn;

  shell = Arcade.createShell({
    game: "batikPattern",
    brand: "BATIK<span>PATTERN</span>",
    title: "BATIK PATTERN",
    footer: "BATIK PATTERN · POLA / 17",
    accent: "#ffd166",
    status: "SIAP",
    hint: "klik dua potongan untuk menukar · klik kanan atau <kbd>HINT</kbd> untuk petunjuk · <kbd>R</kbd> acak ulang · <kbd>P</kbd> pause",
    stats: [
      { key: "level", label: "LEVEL", value: "1" },
      { key: "moves", label: "LANGKAH", value: "0", className: "accent-cyan" },
      { key: "time", label: "WAKTU", value: "0.0s", className: "accent-mint" },
      { key: "hint", label: "HINT", value: "3" }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  // Papan ----------------------------------------------------------------------
  const wrap = document.createElement("div");
  wrap.className = "bp-wrap";
  frameEl = document.createElement("div");
  frameEl.className = "bp-frame";
  boardEl = document.createElement("div");
  boardEl.className = "bp-board";
  targetEl = document.createElement("div");
  targetEl.className = "bp-target";
  frameEl.appendChild(boardEl);
  frameEl.appendChild(targetEl);
  wrap.appendChild(frameEl);
  shell.ui.appendChild(wrap);

  badgeEl = document.createElement("div");
  badgeEl.className = "bp-level-badge";
  shell.ui.appendChild(badgeEl);

  const tools = document.createElement("div");
  tools.className = "bp-tools";
  previewBtn = document.createElement("button");
  previewBtn.type = "button";
  previewBtn.className = "bp-tool";
  previewBtn.textContent = "PRATINJAU";
  hintBtn = document.createElement("button");
  hintBtn.type = "button";
  hintBtn.className = "bp-tool hint-btn";
  hintBtn.textContent = "HINT 3";
  tools.appendChild(previewBtn);
  tools.appendChild(hintBtn);
  shell.ui.appendChild(tools);

  boardEl.addEventListener("click", (event) => {
    const tile = event.target.closest(".bp-tile");
    if (!tile) return;
    onTile(Number(tile.dataset.index));
  });
  boardEl.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    useHint();
  });
  previewBtn.addEventListener("click", showPreview);
  hintBtn.addEventListener("click", useHint);

  // Menu -----------------------------------------------------------------------
  const panel = shell.overlay.querySelector(".arcade-panel");
  panel.classList.add("bp-panel");
  menuEl = document.createElement("div");
  menuEl.className = "bp-menu";
  menuEl.innerHTML = `
    <p class="bp-label">PILIH LEVEL</p>
    <div class="bp-levels"></div>
    <div class="bp-record"></div>
  `;
  panel.insertBefore(menuEl, shell.startBtn);

  nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "bp-overlay-btn";
  nextBtn.textContent = "PILIH LEVEL";
  nextBtn.hidden = true;
  shell.startBtn.insertAdjacentElement("afterend", nextBtn);

  const levelGrid = menuEl.querySelector(".bp-levels");
  const lockIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
  LEVELS.forEach((_, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "bp-level";
    button.dataset.level = String(index + 1);
    button.innerHTML = `<b>${String(index + 1).padStart(2, "0")}</b><span class="bp-done">✓</span><span class="bp-lock">${lockIcon}</span>`;
    button.addEventListener("click", () => selectLevel(index + 1));
    levelGrid.appendChild(button);
    levelBtns.push(button);
  });
  recordEl = menuEl.querySelector(".bp-record");

  // ---------------------------------------------------------------------------
  // Pola prosedural
  // ---------------------------------------------------------------------------

  function mulberry32(seed) {
    return function random() {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makePattern(levelNumber, size) {
    const config = LEVELS[levelNumber - 1];
    const palette = PALETTES[config.palette];
    const rng = mulberry32(7000 + levelNumber * 137);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const c = canvas.getContext("2d");
    const S = size;

    const bg = c.createLinearGradient(0, 0, S, S);
    bg.addColorStop(0, palette.bg1);
    bg.addColorStop(1, palette.bg2);
    c.fillStyle = bg;
    c.fillRect(0, 0, S, S);

    const glow = c.createRadialGradient(S * 0.5, S * 0.42, S * 0.05, S * 0.5, S * 0.5, S * 0.8);
    glow.addColorStop(0, "rgba(255, 255, 255, .06)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    c.fillStyle = glow;
    c.fillRect(0, 0, S, S);

    c.lineCap = "round";
    c.lineJoin = "round";
    if (config.motif === "parang") drawParang(c, S, palette);
    else if (config.motif === "kawung") drawKawung(c, S, palette);
    else if (config.motif === "mega") drawMega(c, S, palette);
    else drawCeplok(c, S, palette);

    // Tekstur kain
    c.save();
    for (let y = 0; y < S; y += 5) {
      c.globalAlpha = 0.035;
      c.strokeStyle = palette.line;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(S, y + 1.5);
      c.stroke();
    }
    for (let i = 0; i < 260; i += 1) {
      c.globalAlpha = 0.02 + (i % 7) * 0.006;
      c.fillStyle = i % 3 ? palette.line : "#ffffff";
      c.fillRect(rng() * S, rng() * S, 1.4, 1.4);
    }
    c.restore();

    // Bingkai pola
    c.globalAlpha = 0.5;
    c.strokeStyle = palette.line;
    c.lineWidth = 5;
    c.strokeRect(4, 4, S - 8, S - 8);
    c.globalAlpha = 0.85;
    c.lineWidth = 1.4;
    c.strokeRect(12, 12, S - 24, S - 24);
    c.globalAlpha = 1;

    return canvas;
  }

  function drawParang(c, S, palette) {
    const band = S * 0.14;
    const span = S * 3;
    c.save();
    c.translate(S / 2, S / 2);
    c.rotate(-Math.PI / 4);
    c.translate(-S * 1.5, -S * 1.5);
    for (let x = 0; x < span; x += band * 1.9) {
      c.globalAlpha = 0.4;
      c.fillStyle = palette.colors[0];
      c.fillRect(x, 0, band, span);
      c.globalAlpha = 0.9;
      c.fillStyle = palette.colors[1];
      c.fillRect(x + band * 0.8, 0, band * 0.16, span);
      c.globalAlpha = 0.85;
      c.strokeStyle = palette.colors[2];
      c.lineWidth = S * 0.007;
      c.beginPath();
      c.moveTo(x + band * 0.36, 0);
      c.lineTo(x + band * 0.36, span);
      c.stroke();
      c.fillStyle = palette.colors[2];
      for (let y = S * 0.03; y < span; y += S * 0.085) {
        c.beginPath();
        c.arc(x + band * 0.58, y, S * 0.008, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.arc(x + band * 0.22, y + S * 0.043, S * 0.005, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
  }

  function drawKawung(c, S, palette) {
    const step = S / 4;
    for (let row = -1; row < 5; row += 1) {
      for (let col = -1; col < 5; col += 1) {
        const cx = col * step + step / 2;
        const cy = row * step + step / 2;
        const radius = step * 0.32;
        for (let petal = 0; petal < 4; petal += 1) {
          c.save();
          c.translate(cx, cy);
          c.rotate(petal * Math.PI / 2);
          c.globalAlpha = 0.34;
          c.fillStyle = palette.colors[(petal + row + col) % 3];
          c.beginPath();
          c.ellipse(radius * 0.62, 0, radius * 0.62, radius * 0.3, 0, 0, Math.PI * 2);
          c.fill();
          c.globalAlpha = 0.85;
          c.strokeStyle = palette.line;
          c.lineWidth = S * 0.005;
          c.stroke();
          c.restore();
        }
        c.globalAlpha = 0.9;
        c.strokeStyle = palette.colors[2];
        c.lineWidth = S * 0.006;
        c.beginPath();
        c.arc(cx, cy, radius * 0.24, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = palette.colors[1];
        c.beginPath();
        c.arc(cx, cy, radius * 0.1, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  function drawMega(c, S, palette) {
    for (let row = -1; row < 7; row += 1) {
      for (let col = -1; col < 5; col += 1) {
        const cx = col * S * 0.24 + (row % 2 ? S * 0.12 : 0);
        const cy = row * S * 0.16;
        for (let k = 0; k < 4; k += 1) {
          const radius = S * 0.095 - k * S * 0.017;
          c.globalAlpha = 0.78;
          c.strokeStyle = palette.colors[(k + row + col + 3) % 3];
          c.lineWidth = S * 0.009;
          c.beginPath();
          c.arc(cx, cy, radius, Math.PI * 1.02, Math.PI * 1.98);
          c.stroke();
        }
        c.globalAlpha = 0.8;
        c.fillStyle = palette.colors[1];
        c.beginPath();
        c.arc(cx - S * 0.095, cy, S * 0.007, 0, Math.PI * 2);
        c.arc(cx + S * 0.095, cy, S * 0.007, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  function drawCeplok(c, S, palette) {
    const step = S / 5;
    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        const cx = (col + 0.5) * step;
        const cy = (row + 0.5) * step;
        const radius = step * 0.36;
        for (let petal = 0; petal < 8; petal += 1) {
          c.save();
          c.translate(cx, cy);
          c.rotate(petal * Math.PI / 4);
          c.globalAlpha = 0.28;
          c.fillStyle = palette.colors[(petal + row + col) % 3];
          c.beginPath();
          c.ellipse(0, -radius * 0.62, radius * 0.24, radius * 0.42, 0, 0, Math.PI * 2);
          c.fill();
          c.globalAlpha = 0.72;
          c.strokeStyle = palette.line;
          c.lineWidth = S * 0.0045;
          c.stroke();
          c.restore();
        }
        c.globalAlpha = 0.9;
        c.strokeStyle = palette.colors[1];
        c.lineWidth = S * 0.008;
        c.beginPath();
        c.arc(cx, cy, radius * 0.24, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = palette.colors[2];
        c.beginPath();
        c.arc(cx, cy, radius * 0.09, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Rekor dan format
  // ---------------------------------------------------------------------------

  function bestMoves(level = levelIndex) {
    return num(`classicGame.batikPattern.level.${level}.bestMoves`, 0);
  }

  function bestTime(level = levelIndex) {
    return num(`classicGame.batikPattern.level.${level}.bestTime`, 0);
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

  function refreshMenu() {
    levelBtns.forEach((button, index) => {
      const level = index + 1;
      button.style.backgroundImage = `url(${patternCache[index]})`;
      button.classList.toggle("active", level === levelIndex);
      button.classList.toggle("locked", level > progress);
      button.classList.toggle("completed", level <= progress && bestMoves(level) > 0);
    });
    const bm = bestMoves();
    const bt = bestTime();
    recordEl.innerHTML = bm && bt
      ? `LEVEL ${levelIndex} · REKOR: <b>${bm} langkah</b> · <b>${fmt(bt)}</b>`
      : `LEVEL ${levelIndex} · BELUM ADA REKOR`;
    shell.setStat("level", levelIndex);
    shell.setStat("moves", 0);
    shell.setStat("time", "0.0s");
    shell.setStat("hint", 3);
    hintBtn.textContent = "HINT 3";
    if (state === "menu") shell.startBtn.textContent = `MAIN LEVEL ${levelIndex}`;
    badgeEl.textContent = `LEVEL ${levelIndex} · ${LEVELS[levelIndex - 1].size}×${LEVELS[levelIndex - 1].size}`;
  }

  // ---------------------------------------------------------------------------
  // Level
  // ---------------------------------------------------------------------------

  function shuffledPieces(count) {
    const array = Array.from({ length: count }, (_, index) => index);
    for (let i = array.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    if (array.every((value, index) => value === index)) {
      [array[0], array[1]] = [array[1], array[0]];
    }
    let misplaced = array.filter((value, index) => value !== index).length;
    if (misplaced < Math.ceil(count / 2)) {
      array.push(array.shift());
    }
    return array;
  }

  function buildTiles() {
    boardEl.style.gridTemplateColumns = `repeat(${N}, 1fr)`;
    boardEl.style.gridTemplateRows = `repeat(${N}, 1fr)`;
    boardEl.innerHTML = "";
    boardEl.classList.remove("solved");
    const url = patternCache[levelIndex - 1];
    for (let index = 0; index < N * N; index += 1) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "bp-tile";
      tile.dataset.index = String(index);
      tile.setAttribute("aria-label", `Potongan ${index + 1}`);
      tile.style.backgroundImage = `url(${url})`;
      tile.style.backgroundSize = `${N * 100}% ${N * 100}%`;
      boardEl.appendChild(tile);
    }
  }

  function applyPieces() {
    const tiles = boardEl.querySelectorAll(".bp-tile");
    tiles.forEach((tile, index) => {
      const piece = order[index];
      const row = Math.floor(piece / N);
      const col = piece % N;
      const x = N > 1 ? (col / (N - 1)) * 100 : 0;
      const y = N > 1 ? (row / (N - 1)) * 100 : 0;
      tile.style.backgroundPosition = `${x}% ${y}%`;
    });
  }

  function startLevel(level) {
    levelIndex = clamp(level, 1, MAX_LEVEL);
    N = LEVELS[levelIndex - 1].size;
    order = shuffledPieces(N * N);
    selected = null;
    moves = 0;
    hintLeft = 3;
    timerStarted = false;
    timerRunning = false;
    elapsed = 0;
    runStart = 0;
    state = "playing";
    menuEl.hidden = true;
    nextBtn.hidden = true;
    targetEl.classList.remove("show");
    buildTiles();
    applyPieces();
    targetEl.style.backgroundImage = `url(${patternCache[levelIndex - 1]})`;
    resizeBoard();
    shell.hideOverlay();
    shell.setStatus("SUSUN");
    hintBtn.disabled = false;
    updateHud();
    refreshMenu();
    menuEl.hidden = true;
    shell.audio.ensure();
    shell.toast(`LEVEL ${levelIndex} · TUKAR POTONGAN`, 1400);
  }

  function showMenu() {
    state = "menu";
    timerRunning = false;
    timerStarted = false;
    elapsed = 0;
    moves = 0;
    hintLeft = 3;
    selected = null;
    menuEl.hidden = false;
    nextBtn.hidden = true;
    targetEl.classList.remove("show");
    refreshMenu();
    hintBtn.disabled = true;
    shell.showOverlay({
      mode: "start",
      eyebrow: "POLA / 17",
      title: "BATIK PATTERN",
      text: "Susun kembali pola batik dengan menukar dua potongan. Selesaikan dengan langkah sesedikit mungkin. Pola dibuat original secara prosedural.",
      button: `MAIN LEVEL ${levelIndex}`,
      onClick: () => startLevel(levelIndex)
    });
    shell.setStatus("SIAP");
  }

  function selectLevel(level) {
    if (level > progress) {
      shell.toast("SELESAIKAN LEVEL SEBELUMNYA DULU", 1400);
      shell.audio.tone(200, 0.08, "square", 0.02);
      return;
    }
    levelIndex = level;
    refreshMenu();
    shell.audio.tone(520 + level * 20, 0.05, "sine", 0.018);
  }

  function onTile(index) {
    if (state !== "playing") return;
    if (selected === index) {
      const tile = boardEl.querySelector(`[data-index="${index}"]`);
      tile.classList.remove("selected");
      selected = null;
      return;
    }
    if (selected === null) {
      selected = index;
      boardEl.querySelector(`[data-index="${index}"]`).classList.add("selected");
      shell.audio.tone(460, 0.04, "sine", 0.015);
      return;
    }

    const first = selected;
    const second = index;
    selected = null;
    [order[first], order[second]] = [order[second], order[first]];
    moves += 1;
    if (!timerStarted) {
      timerStarted = true;
      timerRunning = true;
      runStart = performance.now();
    }
    const firstEl = boardEl.querySelector(`[data-index="${first}"]`);
    const secondEl = boardEl.querySelector(`[data-index="${second}"]`);
    firstEl.classList.remove("selected");
    firstEl.classList.add("swap");
    secondEl.classList.add("swap");
    setTimeout(() => {
      firstEl.classList.remove("swap");
      secondEl.classList.remove("swap");
    }, 230);
    applyPieces();
    updateHud();
    shell.audio.tone(360 + (moves % 5) * 50, 0.05, "triangle", 0.018);

    if (order.every((piece, index2) => piece === index2)) {
      state = "solving";
      stopTimer();
      boardEl.classList.add("solved");
      shell.audio.sweep(600, 1400, 0.45, "triangle", 0.035);
      setTimeout(finishLevel, 700);
    }
  }

  function finishLevel() {
    state = "over";
    const time = elapsed;
    const prevMoves = bestMoves();
    const prevTime = bestTime();
    const newMoves = !prevMoves || moves < prevMoves;
    const newTime = !prevTime || time < prevTime;
    if (newMoves) storeSet(`classicGame.batikPattern.level.${levelIndex}.bestMoves`, moves);
    if (newTime) storeSet(`classicGame.batikPattern.level.${levelIndex}.bestTime`, Math.round(time));
    if (levelIndex < MAX_LEVEL && levelIndex + 1 > progress) {
      progress = levelIndex + 1;
      storeSet(PROGRESS_KEY, progress);
    }
    if (levelIndex === MAX_LEVEL) progress = MAX_LEVEL;
    refreshMenu();
    updateHud();
    shell.setStatus("SELESAI");
    nextBtn.hidden = false;
    if (levelIndex < MAX_LEVEL) {
      nextBtn.textContent = "LEVEL BERIKUTNYA";
      nextBtn.onclick = () => startLevel(levelIndex + 1);
    } else {
      nextBtn.textContent = "PILIH LEVEL";
      nextBtn.onclick = showMenu;
    }
    const title = levelIndex === MAX_LEVEL ? "SEMUA POLA UTUH!" : "POLA UTUH!";
    shell.showOverlay({
      mode: "over",
      eyebrow: newMoves || newTime ? "REKOR BARU" : "POLA SELESAI",
      title,
      text: `Level ${levelIndex} selesai dalam ${moves} langkah dan ${fmt(time)}.\nRekor level ini: ${bestMoves()} langkah · ${fmt(bestTime())}.`,
      button: "ULANGI",
      onClick: () => startLevel(levelIndex)
    });
    shell.audio.tone(1560, 0.2, "sine", 0.02, 0.2);
  }

  // ---------------------------------------------------------------------------
  // HUD, hint, pratinjau
  // ---------------------------------------------------------------------------

  function updateHud() {
    shell.setStat("level", levelIndex);
    shell.setStat("moves", moves);
    shell.setStat("time", fmt(currentTime()));
    shell.setStat("hint", hintLeft);
    hintBtn.textContent = `HINT ${hintLeft}`;
    hintBtn.disabled = hintLeft <= 0 || state !== "playing";
  }

  function stopTimer() {
    if (timerRunning) {
      elapsed += performance.now() - runStart;
      timerRunning = false;
    }
  }

  function useHint() {
    if (state !== "playing" || hintLeft <= 0) return;
    const wrong = order.findIndex((piece, index) => piece !== index);
    if (wrong < 0) return;
    hintLeft -= 1;
    const tile = boardEl.querySelector(`[data-index="${wrong}"]`);
    if (tile) {
      tile.classList.add("hint");
      setTimeout(() => tile.classList.remove("hint"), 2000);
    }
    updateHud();
    shell.audio.sweep(780, 1180, 0.2, "sine", 0.025);
    shell.toast(`HINT · ${hintLeft} TERSISA`, 1100);
  }

  function showPreview() {
    if (state !== "playing" && state !== "paused") return;
    targetEl.classList.add("show");
    setTimeout(() => targetEl.classList.remove("show"), 1800);
    shell.audio.tone(880, 0.06, "sine", 0.018);
  }

  // ---------------------------------------------------------------------------
  // Pause dan input
  // ---------------------------------------------------------------------------

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      stopTimer();
      menuEl.hidden = true;
      nextBtn.hidden = false;
      nextBtn.textContent = "PILIH LEVEL";
      nextBtn.onclick = showMenu;
      targetEl.classList.remove("show");
      updateHud();
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `Level ${levelIndex} · ${moves} langkah · ${fmt(elapsed)}. Tekan P atau Escape untuk melanjutkan.`,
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
    nextBtn.hidden = true;
    updateHud();
    shell.hideOverlay();
    shell.setStatus("SUSUN");
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  function resizeBoard() {
    const rect = shell.stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const width = Math.max(180, Math.min(rect.width * 0.86, rect.height * 0.7, 560));
    frameEl.style.width = `${width}px`;
  }

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
    if (event.code === "KeyR" && (state === "playing" || state === "paused" || state === "over")) {
      event.preventDefault();
      startLevel(levelIndex);
    }
  });

  window.addEventListener("resize", resizeBoard);

  setInterval(() => {
    if (state === "playing") shell.setStat("time", fmt(currentTime()));
  }, 120);

  patternCache = LEVELS.map((_, index) => makePattern(index + 1, PATTERN_SIZE).toDataURL("image/png"));
  progress = Math.max(progress, clamp(num(PROGRESS_KEY, 1), 1, MAX_LEVEL));
  for (let level = 1; level < MAX_LEVEL; level += 1) {
    if (bestMoves(level) > 0) progress = Math.max(progress, level + 1);
  }
  progress = clamp(progress, 1, MAX_LEVEL);
  levelIndex = clamp(levelIndex, 1, MAX_LEVEL);
  resizeBoard();
  refreshMenu();
  showMenu();

  window.__batikDebug = () => ({
    state,
    level: levelIndex,
    size: N,
    moves,
    hintLeft,
    misplaced: order.filter((piece, index) => piece !== index).length,
    solved: order.every((piece, index) => piece === index),
    time: Math.round(currentTime())
  });
})();
