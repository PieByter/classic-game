(() => {
  "use strict";

  const { clamp, num, storeSet } = Arcade;

  const DIFFS = {
    easy: { label: "MUDAH", suffix: "Easy", clues: 40 },
    medium: { label: "SEDANG", suffix: "Medium", clues: 32 },
    hard: { label: "SULIT", suffix: "Hard", clues: 27 }
  };
  const DIFF_ORDER = ["easy", "medium", "hard"];
  const MAX_HINT = 3;
  const ALL_DIGITS = 0x3fe; // bit 1..9

  let shell;
  let state = "menu";
  let difficulty = "easy";
  let puzzle = new Uint8Array(81);
  let solution = new Uint8Array(81);
  let board = new Uint8Array(81);
  let notes = new Uint16Array(81);
  let undoStack = [];
  let selected = -1;
  let notesMode = false;
  let mistakes = 0;
  let hintLeft = MAX_HINT;
  let timerStarted = false;
  let timerRunning = false;
  let elapsed = 0;
  let runStart = 0;
  let lastGenMs = 0;
  let last = performance.now();

  let frameEl;
  let boardEl;
  let badgeEl;
  let menuEl;
  let recordEl;
  let nextBtn;
  let notesBtn;
  let hintBtn;
  let undoBtn;
  let cells = [];
  let diffBtns = [];

  shell = Arcade.createShell({
    game: "sudokuNeon",
    brand: "SUDOKU<span>NEON</span>",
    title: "SUDOKU NEON",
    footer: "SUDOKU NEON · LOGIKA / 35",
    accent: "#5ee7ff",
    status: "SIAP",
    hint: "panah pindah sel · <kbd>1</kbd>–<kbd>9</kbd> isi · <kbd>N</kbd> catatan · <kbd>Backspace</kbd> hapus · <kbd>H</kbd> hint · <kbd>P</kbd> pause",
    stats: [
      { key: "level", label: "LEVEL", value: "MUDAH" },
      { key: "time", label: "WAKTU", value: "0:00", className: "accent-cyan" },
      { key: "wrong", label: "SALAH", value: "0", className: "accent-orange" },
      { key: "hint", label: "HINT", value: "3", className: "accent-mint" }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  // ---------------------------------------------------------------------------
  // Elemen
  // ---------------------------------------------------------------------------

  const wrap = document.createElement("div");
  wrap.className = "sd-wrap";
  badgeEl = document.createElement("div");
  badgeEl.className = "sd-badge";
  frameEl = document.createElement("div");
  frameEl.className = "sd-frame";
  boardEl = document.createElement("div");
  boardEl.className = "sd-board";
  boardEl.setAttribute("role", "grid");
  boardEl.setAttribute("aria-label", "Papan Sudoku 9 kali 9");
  frameEl.appendChild(boardEl);
  wrap.appendChild(badgeEl);
  wrap.appendChild(frameEl);

  const pad = document.createElement("div");
  pad.className = "sd-pad";
  for (let n = 1; n <= 9; n += 1) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sd-key";
    btn.textContent = String(n);
    btn.dataset.num = String(n);
    btn.setAttribute("aria-label", `Isi angka ${n}`);
    btn.addEventListener("click", () => enter(n));
    pad.appendChild(btn);
  }
  const eraseBtn = document.createElement("button");
  eraseBtn.type = "button";
  eraseBtn.className = "sd-key erase";
  eraseBtn.textContent = "HAPUS";
  eraseBtn.addEventListener("click", erase);
  pad.appendChild(eraseBtn);
  wrap.appendChild(pad);

  const tools = document.createElement("div");
  tools.className = "sd-tools";
  notesBtn = document.createElement("button");
  notesBtn.type = "button";
  notesBtn.className = "sd-tool";
  notesBtn.textContent = "NOTES";
  notesBtn.setAttribute("aria-pressed", "false");
  hintBtn = document.createElement("button");
  hintBtn.type = "button";
  hintBtn.className = "sd-tool hint-btn";
  hintBtn.textContent = `HINT ${MAX_HINT}`;
  undoBtn = document.createElement("button");
  undoBtn.type = "button";
  undoBtn.className = "sd-tool";
  undoBtn.textContent = "UNDO";
  tools.appendChild(notesBtn);
  tools.appendChild(hintBtn);
  tools.appendChild(undoBtn);
  wrap.appendChild(tools);
  shell.ui.appendChild(wrap);

  notesBtn.addEventListener("click", toggleNotes);
  hintBtn.addEventListener("click", useHint);
  undoBtn.addEventListener("click", undo);

  boardEl.addEventListener("pointerdown", (event) => {
    const cell = event.target.closest(".sd-cell");
    if (!cell) return;
    event.preventDefault();
    selectCell(Number(cell.dataset.index), true);
  });

  // Menu overlay
  const panel = shell.overlay.querySelector(".arcade-panel");
  panel.classList.add("sd-panel");
  menuEl = document.createElement("div");
  menuEl.className = "sd-menu";
  menuEl.innerHTML = `
    <p class="sd-label">PILIH KESULITAN</p>
    <div class="sd-diffs"></div>
    <div class="sd-record"></div>
  `;
  panel.insertBefore(menuEl, shell.startBtn);
  nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "sd-overlay-btn";
  nextBtn.textContent = "PILIH LEVEL";
  nextBtn.hidden = true;
  shell.startBtn.insertAdjacentElement("afterend", nextBtn);
  nextBtn.addEventListener("click", showMenu);

  const diffGrid = menuEl.querySelector(".sd-diffs");
  DIFF_ORDER.forEach((key) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sd-diff";
    btn.dataset.diff = key;
    btn.innerHTML = `<b>${DIFFS[key].label}</b><span>${DIFFS[key].clues} petunjuk</span>`;
    btn.addEventListener("click", () => {
      difficulty = key;
      refreshMenu();
      shell.audio.tone(key === "easy" ? 460 : key === "medium" ? 540 : 620, 0.06, "triangle", 0.02);
    });
    diffGrid.appendChild(btn);
    diffBtns.push(btn);
  });
  recordEl = menuEl.querySelector(".sd-record");

  // ---------------------------------------------------------------------------
  // Generator Sudoku
  // ---------------------------------------------------------------------------

  function popcount(mask) {
    let value = mask;
    let count = 0;
    while (value) {
      value &= value - 1;
      count += 1;
    }
    return count;
  }

  function bitIndex(bit) {
    return 31 - Math.clz32(bit);
  }

  function shuffled(list) {
    const array = [...list];
    for (let i = array.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  function boxOf(index) {
    const r = (index / 9) | 0;
    const c = index % 9;
    return ((r / 3) | 0) * 3 + ((c / 3) | 0);
  }

  function generateSolved() {
    const grid = new Uint8Array(81);
    const rows = new Uint16Array(9);
    const cols = new Uint16Array(9);
    const boxes = new Uint16Array(9);

    function fill(pos) {
      if (pos === 81) return true;
      const r = (pos / 9) | 0;
      const c = pos % 9;
      const b = boxOf(pos);
      const used = rows[r] | cols[c] | boxes[b];
      const options = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9]).filter((n) => !(used & (1 << n)));
      for (const n of options) {
        const bit = 1 << n;
        rows[r] |= bit;
        cols[c] |= bit;
        boxes[b] |= bit;
        grid[pos] = n;
        if (fill(pos + 1)) return true;
        rows[r] &= ~bit;
        cols[c] &= ~bit;
        boxes[b] &= ~bit;
        grid[pos] = 0;
      }
      return false;
    }

    fill(0);
    return grid;
  }

  function countSolutions(source, limit = 2) {
    const cells = new Uint8Array(source);
    const rows = new Uint16Array(9);
    const cols = new Uint16Array(9);
    const boxes = new Uint16Array(9);
    for (let i = 0; i < 81; i += 1) {
      const n = cells[i];
      if (!n) continue;
      const bit = 1 << n;
      const r = (i / 9) | 0;
      const c = i % 9;
      const b = boxOf(i);
      if ((rows[r] | cols[c] | boxes[b]) & bit) return 0;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
    }
    let count = 0;

    function search() {
      let best = -1;
      let bestMask = 0;
      let bestCount = 10;
      for (let i = 0; i < 81; i += 1) {
        if (cells[i]) continue;
        const r = (i / 9) | 0;
        const c = i % 9;
        const b = boxOf(i);
        const mask = ~(rows[r] | cols[c] | boxes[b]) & ALL_DIGITS;
        const options = popcount(mask);
        if (options === 0) return;
        if (options < bestCount) {
          bestCount = options;
          best = i;
          bestMask = mask;
          if (options === 1) break;
        }
      }
      if (best === -1) {
        count += 1;
        return;
      }
      const r = (best / 9) | 0;
      const c = best % 9;
      const b = boxOf(best);
      let mask = bestMask;
      while (mask) {
        const bit = mask & -mask;
        mask ^= bit;
        cells[best] = bitIndex(bit);
        rows[r] |= bit;
        cols[c] |= bit;
        boxes[b] |= bit;
        search();
        rows[r] &= ~bit;
        cols[c] &= ~bit;
        boxes[b] &= ~bit;
        cells[best] = 0;
        if (count >= limit) return;
      }
    }

    search();
    return count;
  }

  function generatePuzzle(level) {
    const targetClues = DIFFS[level].clues;
    const solved = generateSolved();
    const puzzleGrid = new Uint8Array(solved);
    let clues = 81;
    const positions = shuffled(Array.from({ length: 81 }, (_, i) => i));
    for (const pos of positions) {
      if (clues <= targetClues) break;
      const backup = puzzleGrid[pos];
      if (!backup) continue;
      puzzleGrid[pos] = 0;
      if (countSolutions(puzzleGrid, 2) === 1) {
        clues -= 1;
      } else {
        puzzleGrid[pos] = backup;
      }
    }
    return { puzzle: puzzleGrid, solution: solved, clues };
  }

  // ---------------------------------------------------------------------------
  // Papan dan render
  // ---------------------------------------------------------------------------

  function buildBoard() {
    boardEl.innerHTML = "";
    cells = [];
    for (let i = 0; i < 81; i += 1) {
      const cell = document.createElement("div");
      cell.className = "sd-cell";
      cell.dataset.index = String(i);
      cell.setAttribute("role", "gridcell");
      const r = (i / 9) | 0;
      const c = i % 9;
      if (c % 3 === 2 && c < 8) cell.classList.add("bx-right");
      if (r % 3 === 2 && r < 8) cell.classList.add("by-bottom");
      const val = document.createElement("span");
      val.className = "sd-val";
      const noteBox = document.createElement("div");
      noteBox.className = "sd-notes";
      for (let n = 1; n <= 9; n += 1) {
        const span = document.createElement("span");
        span.dataset.n = String(n);
        noteBox.appendChild(span);
      }
      cell.appendChild(val);
      cell.appendChild(noteBox);
      boardEl.appendChild(cell);
      cells.push({ el: cell, val, notes: [...noteBox.children] });
    }
  }

  function renderBoard() {
    if (!cells.length) return;
    const selRow = selected >= 0 ? (selected / 9) | 0 : -1;
    const selCol = selected >= 0 ? selected % 9 : -1;
    const selBox = selected >= 0 ? boxOf(selected) : -1;
    const selValue = selected >= 0 ? (board[selected] || puzzle[selected]) : 0;
    for (let i = 0; i < 81; i += 1) {
      const cell = cells[i];
      const given = puzzle[i] !== 0;
      const value = given ? puzzle[i] : board[i];
      const r = (i / 9) | 0;
      const c = i % 9;
      const el = cell.el;
      el.classList.toggle("given", given);
      el.classList.toggle("user", !given && value !== 0);
      el.classList.toggle("wrong", !given && value !== 0 && value !== solution[i]);
      el.classList.toggle("selected", i === selected);
      el.classList.toggle("peer", selected >= 0 && i !== selected && (r === selRow || c === selCol || boxOf(i) === selBox));
      el.classList.toggle("same", selected >= 0 && value !== 0 && value === selValue && i !== selected);
      cell.val.textContent = value ? String(value) : "";
      const mask = value ? 0 : notes[i];
      for (let n = 1; n <= 9; n += 1) {
        const span = cell.notes[n - 1];
        const text = mask & (1 << n) ? String(n) : "";
        if (span.textContent !== text) span.textContent = text;
      }
    }
  }

  function clearMarks(index) {
    const r = (index / 9) | 0;
    const c = index % 9;
    const b = boxOf(index);
    const bit = 1 << (board[index] || puzzle[index] || 0);
    for (let i = 0; i < 81; i += 1) {
      if (i === index) continue;
      const peer = ((i / 9) | 0) === r || i % 9 === c || boxOf(i) === b;
      if (peer) notes[i] &= ~bit;
    }
  }

  function fmtTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function currentTime() {
    return elapsed + (timerRunning ? performance.now() - runStart : 0);
  }

  function startTimer() {
    if (!timerStarted) {
      timerStarted = true;
      timerRunning = true;
      runStart = performance.now();
    }
  }

  function stopTimer() {
    if (timerRunning) {
      elapsed += performance.now() - runStart;
      timerRunning = false;
    }
  }

  function bestTimeKey(level = difficulty) {
    return `classicGame.sudokuNeon.bestTime${DIFFS[level].suffix}`;
  }

  function bestTime(level = difficulty) {
    return num(bestTimeKey(level), 0);
  }

  function isSolved() {
    for (let i = 0; i < 81; i += 1) {
      if (puzzle[i]) continue;
      if (board[i] !== solution[i]) return false;
    }
    return true;
  }

  function updateHud() {
    shell.setStat("level", DIFFS[difficulty].label);
    shell.setStat("time", fmtTime(currentTime()));
    shell.setStat("wrong", mistakes);
    shell.setStat("hint", hintLeft);
    hintBtn.textContent = `HINT ${hintLeft}`;
    hintBtn.disabled = hintLeft <= 0 || state !== "playing";
    undoBtn.disabled = state !== "playing" || undoStack.length === 0;
    notesBtn.classList.toggle("active", notesMode);
    notesBtn.setAttribute("aria-pressed", String(notesMode));
  }

  function refreshMenu() {
    diffBtns.forEach((btn) => btn.classList.toggle("active", btn.dataset.diff === difficulty));
    const best = bestTime(difficulty);
    recordEl.innerHTML = best
      ? `REKOR ${DIFFS[difficulty].label}: <b>${fmtTime(best)}</b>`
      : `REKOR ${DIFFS[difficulty].label}: <b>—</b>`;
    shell.setStat("level", DIFFS[difficulty].label);
    shell.setStat("time", "0:00");
    shell.setStat("wrong", 0);
    shell.setStat("hint", MAX_HINT);
    if (state === "menu") shell.startBtn.textContent = `MAIN · ${DIFFS[difficulty].label}`;
    badgeEl.textContent = `SUDOKU ${DIFFS[difficulty].label} · ${DIFFS[difficulty].clues} PETUNJUK`;
  }

  // ---------------------------------------------------------------------------
  // Aksi
  // ---------------------------------------------------------------------------

  function pushUndo(index) {
    undoStack.push({
      index,
      board: board[index],
      notes: notes[index],
      mistakes
    });
    if (undoStack.length > 200) undoStack.shift();
  }

  function popCell(index) {
    const el = cells[index].el;
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
  }

  function selectCell(index, user = false) {
    if (state !== "playing") return;
    selected = clamp(index, 0, 80);
    if (user) startTimer();
    renderBoard();
    updateHud();
  }

  function enter(n) {
    if (state !== "playing" || selected < 0) return;
    const index = selected;
    if (puzzle[index]) return;
    startTimer();
    if (notesMode) {
      if (board[index]) return;
      pushUndo(index);
      notes[index] ^= 1 << n;
      shell.audio.tone(420 + n * 30, 0.03, "sine", 0.012);
    } else {
      if (board[index] === n) return;
      pushUndo(index);
      board[index] = n;
      notes[index] = 0;
      clearMarks(index);
      if (n !== solution[index]) {
        mistakes += 1;
        shell.audio.tone(180, 0.08, "square", 0.02);
      } else {
        shell.audio.tone(520 + n * 25, 0.05, "triangle", 0.018);
      }
      popCell(index);
    }
    renderBoard();
    updateHud();
    if (isSolved()) finishGame();
  }

  function erase() {
    if (state !== "playing" || selected < 0) return;
    const index = selected;
    if (puzzle[index]) return;
    if (!board[index] && !notes[index]) return;
    startTimer();
    pushUndo(index);
    board[index] = 0;
    notes[index] = 0;
    renderBoard();
    updateHud();
    shell.audio.tone(300, 0.04, "sine", 0.012);
  }

  function toggleNotes() {
    if (state !== "playing") return;
    notesMode = !notesMode;
    updateHud();
    shell.audio.tone(notesMode ? 640 : 460, 0.04, "sine", 0.014);
  }

  function undo() {
    if (state !== "playing" || !undoStack.length) return;
    const record = undoStack.pop();
    board[record.index] = record.board;
    notes[record.index] = record.notes;
    mistakes = record.mistakes;
    selected = record.index;
    renderBoard();
    updateHud();
    shell.audio.tone(340, 0.04, "sine", 0.014);
  }

  function useHint() {
    if (state !== "playing" || hintLeft <= 0) return;
    let index = -1;
    if (selected >= 0 && !puzzle[selected] && !board[selected]) index = selected;
    if (index < 0) {
      for (let i = 0; i < 81; i += 1) {
        if (!puzzle[i] && !board[i]) {
          index = i;
          break;
        }
      }
    }
    if (index < 0) return;
    startTimer();
    pushUndo(index);
    board[index] = solution[index];
    notes[index] = 0;
    clearMarks(index);
    hintLeft -= 1;
    selected = index;
    renderBoard();
    updateHud();
    const el = cells[index].el;
    el.classList.remove("hinted");
    void el.offsetWidth;
    el.classList.add("hinted");
    shell.audio.sweep(780, 1180, 0.2, "sine", 0.025);
    shell.toast(`HINT · ${hintLeft} TERSISA`, 1100);
    if (isSolved()) finishGame();
  }

  // ---------------------------------------------------------------------------
  // Alur game
  // ---------------------------------------------------------------------------

  function startGame(level = difficulty) {
    difficulty = DIFFS[level] ? level : difficulty;
    shell.audio.ensure();
    const begin = performance.now();
    const generated = generatePuzzle(difficulty);
    lastGenMs = Math.round(performance.now() - begin);
    puzzle = generated.puzzle;
    solution = generated.solution;
    board = new Uint8Array(81);
    notes = new Uint16Array(81);
    undoStack = [];
    selected = -1;
    notesMode = false;
    mistakes = 0;
    hintLeft = MAX_HINT;
    timerStarted = false;
    timerRunning = false;
    elapsed = 0;
    runStart = 0;
    state = "playing";
    menuEl.hidden = true;
    nextBtn.hidden = true;
    buildBoard();
    renderBoard();
    badgeEl.hidden = false;
    refreshMenu();
    updateHud();
    shell.hideOverlay();
    shell.setStatus("SUSUN");
    shell.toast(`SUDOKU ${DIFFS[difficulty].label} · ISILAH 1–9`, 1500);
    last = performance.now();
  }

  function showMenu() {
    state = "menu";
    timerRunning = false;
    timerStarted = false;
    elapsed = 0;
    selected = -1;
    menuEl.hidden = false;
    nextBtn.hidden = true;
    refreshMenu();
    renderBoard();
    shell.showOverlay({
      mode: "start",
      eyebrow: "LOGIKA / 35",
      title: "SUDOKU NEON",
      text: "Isi setiap baris, kolom, dan kotak 3×3 dengan angka 1–9 tanpa pengulangan. Gunakan catatan untuk menandai kemungkinan dan hint bila tersesat.",
      button: `MAIN · ${DIFFS[difficulty].label}`,
      onClick: () => startGame(difficulty)
    });
    shell.setStatus("SIAP");
  }

  function finishGame() {
    if (state !== "playing") return;
    state = "over";
    stopTimer();
    const time = elapsed;
    const prev = bestTime(difficulty);
    const isRecord = !prev || time < prev;
    if (isRecord) storeSet(bestTimeKey(difficulty), Math.round(time));
    shell.setStat("time", fmtTime(time));
    refreshMenu();
    updateHud();
    shell.setStatus("SELESAI");
    shell.audio.sweep(600, 1500, 0.5, "triangle", 0.04);
    nextBtn.hidden = false;
    nextBtn.textContent = "PILIH LEVEL";
    shell.showOverlay({
      mode: "over",
      eyebrow: isRecord ? "REKOR BARU" : "PUZZLE SELESAI",
      title: "SUDOKU SELESAI!",
      text: `Tingkat ${DIFFS[difficulty].label} selesai dalam ${fmtTime(time)} dengan ${mistakes} kesalahan dan ${MAX_HINT - hintLeft} hint.\nRekor tingkat ini: ${fmtTime(bestTime(difficulty))}.`,
      button: "MAIN LAGI",
      onClick: () => startGame(difficulty)
    });
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      stopTimer();
      menuEl.hidden = true;
      nextBtn.hidden = false;
      nextBtn.textContent = "PILIH LEVEL";
      updateHud();
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `Sudoku ${DIFFS[difficulty].label} · ${fmtTime(elapsed)} · ${mistakes} kesalahan. Tekan P atau Escape untuk melanjutkan.`,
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
    last = performance.now();
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  function resize() {
    const rect = shell.stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const size = Math.max(180, Math.min(rect.width - 22, rect.height - 214, 560));
    frameEl.style.width = `${Math.floor(size)}px`;
    const inner = Math.min(Math.floor(size), Math.floor(rect.width - 22));
    pad.style.width = `${inner}px`;
    tools.style.width = `${inner}px`;
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  function moveSelection(dr, dc) {
    if (state !== "playing") return;
    if (selected < 0) {
      selectCell(0, true);
      return;
    }
    let r = ((selected / 9) | 0) + dr;
    let c = (selected % 9) + dc;
    r = (r + 9) % 9;
    c = (c + 9) % 9;
    selectCell(r * 9 + c, true);
  }

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if (state !== "playing") return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "ArrowUp") { event.preventDefault(); moveSelection(-1, 0); return; }
    if (event.code === "ArrowDown") { event.preventDefault(); moveSelection(1, 0); return; }
    if (event.code === "ArrowLeft") { event.preventDefault(); moveSelection(0, -1); return; }
    if (event.code === "ArrowRight") { event.preventDefault(); moveSelection(0, 1); return; }
    if (event.code === "Backspace" || event.code === "Delete") { event.preventDefault(); erase(); return; }
    if (event.code === "KeyN") { event.preventDefault(); toggleNotes(); return; }
    if (event.code === "KeyH") { event.preventDefault(); useHint(); return; }
    if (event.code === "KeyU") { event.preventDefault(); undo(); return; }
    const match = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
    if (match) {
      event.preventDefault();
      enter(Number(match[1]));
    }
  });

  window.addEventListener("resize", resize);

  setInterval(() => {
    if (state === "playing") shell.setStat("time", fmtTime(currentTime()));
  }, 200);

  // ---------------------------------------------------------------------------
  // Debug
  // ---------------------------------------------------------------------------

  const snapshot = () => ({
    state,
    difficulty,
    time: Math.round(currentTime()),
    mistakes,
    hintLeft,
    solved: isSolved(),
    solution: [...solution].join(""),
    puzzle: [...puzzle].join(""),
    clues: [...puzzle].filter((n) => n !== 0).length,
    lastGenMs
  });

  const debug = () => snapshot();
  debug.select = (index) => {
    if (state === "playing") selectCell(Number(index) || 0, true);
    return snapshot();
  };
  debug.enter = (n) => {
    enter(Number(n));
    return snapshot();
  };
  debug.erase = () => {
    erase();
    return snapshot();
  };
  debug.notes = () => {
    toggleNotes();
    return snapshot();
  };
  debug.hint = () => {
    useHint();
    return snapshot();
  };
  debug.undo = () => {
    undo();
    return snapshot();
  };
  debug.solve = () => {
    if (state === "playing") {
      for (let i = 0; i < 81; i += 1) {
        if (!puzzle[i]) board[i] = solution[i];
      }
      renderBoard();
      finishGame();
    }
    return snapshot();
  };
  debug.setTime = (ms) => {
    elapsed = Math.max(0, Number(ms) || 0);
    runStart = performance.now();
    return snapshot();
  };
  debug.newPuzzle = (level) => {
    const key = typeof level === "string" ? level.toLowerCase() : "";
    startGame(DIFFS[key] ? key : difficulty);
    return snapshot();
  };
  for (const key of ["state", "difficulty", "time", "mistakes", "hintLeft", "solved", "clues", "lastGenMs"]) {
    Object.defineProperty(debug, key, { get: () => snapshot()[key] });
  }
  window.__sudokuDebug = debug;

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------

  // Papan kosong di belakang overlay awal.
  puzzle = new Uint8Array(81);
  solution = new Uint8Array(81);
  buildBoard();
  renderBoard();
  resize();
  refreshMenu();
  showMenu();
  last = performance.now();
})();
